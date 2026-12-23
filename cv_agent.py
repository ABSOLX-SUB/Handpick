"""Local CV extraction and evidence matching. One isolated worker per batch."""
import base64
import io
import json
import logging
import re
import sqlite3
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
logging.disable(logging.CRITICAL)
MAX_CHARS = 60000
MAX_BYTES = 5 * 1024 * 1024


def clean(text):
    return " ".join(str(text or "").split())


def read_doc(raw, kind):
    if len(raw) > MAX_BYTES:
        raise ValueError("size")
    if kind == "pdf":
        from pypdf import PdfReader
        if not raw.startswith(b"%PDF-"):
            raise ValueError("format")
        pdf = PdfReader(io.BytesIO(raw))
        if pdf.is_encrypted:
            raise ValueError("encrypted")
        count = len(pdf.pages)
        pages = []
        for i in range(min(count, 40)):
            page = pdf.pages[i]
            pages.append((f"PDF p. {i + 1}", page.extract_text() or ""))
            if sum(len(p[1]) for p in pages) > MAX_CHARS:
                break
        return pages, "PDF" if count <= 40 else "PDF · first 40 pages"
    if kind == "docx":
        from defusedxml.ElementTree import fromstring
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            info = archive.getinfo("word/document.xml")
            if info.file_size > 8 * MAX_BYTES:
                raise ValueError("size")
            root = fromstring(archive.read(info))
        ns = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
        text = "\n".join("".join(n.text or "" for n in p.iter(ns+"t")) for p in root.iter(ns+"p"))
        return [("DOCX", text)], "DOCX"
    if kind != "txt" or b"\x00" in raw:
        raise ValueError("format")
    return [("Text", raw.decode("utf-8-sig"))], "Text"


def parse_record(record):
    blocks = []
    status = "Profile only"
    if record.get("file"):
        try:
            pages, status = read_doc(base64.b64decode(record["file"], validate=True), record.get("kind", "pdf"))
            if not any(clean(s) for _, s in pages):
                raise ValueError("empty")
            remaining = MAX_CHARS
            for page, text in pages:
                if len(text) > remaining:
                    status += " · truncated"
                blocks.append([page, text[:remaining]])
                remaining -= len(text)
                if remaining <= 0:
                    break
        except Exception:
            status = "Manual review needed"
    if record.get("text"):
        blocks.append([record.get("origin", "Profile"), record["text"][:MAX_CHARS]])
        if not record.get("file"):
            status = record.get("origin", status)
    return {"blocks": blocks, "status": status}


def database(config):
    query = "SELECT candidate_id, display_name, resume_text FROM handpick_cvs ORDER BY candidate_id LIMIT 101"
    if config["type"] == "sample":
        db = sqlite3.connect(":memory:")
        db.execute("CREATE TABLE handpick_cvs(candidate_id INTEGER PRIMARY KEY,display_name TEXT,resume_text TEXT)")
        db.executemany("INSERT INTO handpick_cvs VALUES (?,?,?)", config["rows"])
    elif config["type"] == "sqlite":
        path = Path(config["path"]).resolve(strict=True)
        db = sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=5)
        db.execute("PRAGMA trusted_schema=OFF")
        db.execute("PRAGMA query_only=ON")
    elif config["type"] == "postgres":
        import psycopg
        db = psycopg.connect(config["dsn"], connect_timeout=8, sslmode="verify-full",
                             options="-c default_transaction_read_only=on -c statement_timeout=15000")
    else:
        raise ValueError("database")
    try:
        rows = db.execute(query).fetchall()
        records = []
        for key, name, text in rows[:100]:
            content = str(text or "")
            records.append({"label": clean(name)[:100] or "Record "+str(key)[:40],
                            "blocks": [["Database", content[:MAX_CHARS]]],
                            "status": "Database" + (" · truncated" if len(content)>MAX_CHARS else "") if clean(content) else "Manual review needed"})
        return {"records": records, "more": len(rows)>100}
    finally:
        db.close()


def vectors(terms):
    import numpy as np
    import onnxruntime as ort
    from tokenizers import Tokenizer
    folder = ROOT / "models" / "minilm"
    tokenizer = Tokenizer.from_file(str(folder/"tokenizer.json"))
    tokenizer.enable_truncation(max_length=48)
    tokenizer.enable_padding()
    options = ort.SessionOptions()
    options.intra_op_num_threads = 2
    session = ort.InferenceSession(str(folder/"onnx"/"model_quantized.onnx"), options, providers=["CPUExecutionProvider"])
    results = {}
    for i in range(0, len(terms), 32):
        batch = terms[i:i+32]
        seq = tokenizer.encode_batch([t.lower() for t in batch])
        ids = np.array([s.ids for s in seq], dtype=np.int64)
        mask = np.array([s.attention_mask for s in seq], dtype=np.int64)
        hidden = session.run(None, {"input_ids": ids, "attention_mask": mask, "token_type_ids": np.zeros_like(ids)})[0]
        pooled = (hidden * mask[:, :, None]).sum(1) / mask.sum(1, keepdims=True).clip(1)
        pooled /= np.linalg.norm(pooled, axis=1, keepdims=True).clip(1e-9)
        results.update(zip(batch, pooled))
    return results



# Extract only explicit, job-related statements. Don't infer tenure from dates,
# home location from former employers, or expectations from past salaries.
YEARS = re.compile(
    r"(?:(?:total |professional |work |relevant )*experience(?: in years)?\s*[:\-]\s*"
    r"(?P<label>\d{1,2}(?:\.\d)?)\s*(?P<labelplus>\+)?\s*(?:years?|yrs?)\b"
    r"|(?<![\w.\-–])(?P<count>\d{1,2}(?:\.\d)?)\s*(?P<plus>\+)?\s*(?:years?|yrs?)(?:'s?|’s?)?"
    r"\s+(?:of\s+)?(?:(?:total|professional|industry|relevant|work|working|overall)\s+){0,2}experience\b)", re.I)
LOCATION = re.compile(
    r"^(?:(?:current |home |residential )?(?:city|location)\s*[:\-]\s*|(?:currently )?based in\s+)"
    r"([^\d@:/;|]{2,85})$", re.I)
CITY_COUNTRY = re.compile(
    r"^([a-zA-Z .'-]{2,45},\s*(?:Sri Lanka|India|UAE|United Arab Emirates|Saudi Arabia|Kuwait|Oman|Qatar|Bahrain))$", re.I)
PAY = re.compile(
    r"^(?:expected|desired|target|preferred)\s+(?P<monthly>monthly\s+)?(?:salary|pay|compensation)"
    r"(?:\s*\(?(?P<period>per month|monthly)\)?)?\s*[:\-]\s*"
    r"(?P<code>[a-z]{3})\s*(?P<amount>\d{1,10}|\d{1,3}(?:,\d{3}){1,3})"
    r"(?:\s*(?P<suffix>per month|monthly|/\s*(?:mo|month)|p\.?m\.?))?[.]?$", re.I)
POSITION = re.compile(r"^(?:current (?:job )?(?:role|title|position)|job title|professional title)\s*[:\-]\s*([^@|]{2,80})$", re.I)
NOTICE = re.compile(r"^(?:notice period|availability|available)\s*[:\-]\s*(immediate(?:ly)?|(?:in )?\d{1,3}\s*(?:days?|weeks?|months?))\.?$", re.I)


def stated_details(blocks):
    facts, conflicts = {}, set()

    def record(key, value, quote, source):
        if key in facts and facts[key]["value"] != value:
            conflicts.add(key)
        if key not in facts:
            facts[key] = {"value": value, "quote": quote, "source": source}

    for page, (source, block) in enumerate(blocks):
        for index, raw in enumerate(re.split(r"[\n\r•|;]+", block)):
            text = clean(raw)
            if not text or len(text) > 600:
                continue
            for m in YEARS.finditer(text):
                prefix = text[:m.start()]
                if re.search(r"(?:\b(?:no|not|without|under|less than|seeking|requires?|minimum|at least|needs?|looking for)\b[^.;]{0,45}|\d\s*(?:[-–]|to)\s*)$", prefix, re.I):
                    continue
                if re.match(r"\s+(?:(?:is |are )?(?:required|preferred|necessary)|minimum)\b", text[m.end():], re.I):
                    continue
                n = float(m["label"] or m["count"])
                if n <= 80:
                    record("years", n, m[0], source)
            location = LOCATION.fullmatch(text)
            if not location and page == 0 and index < 4 and source not in ("Profile", "Sample CV"):
                location = CITY_COUNTRY.fullmatch(text)
            if location:
                city = location[1].strip(" .")
                if city and len(city.split(",")) <= 3 and not re.search(r"\b(?:remote|relocate|preferred|hybrid|willing|street|road|lane|avenue)\b",city,re.I):
                    record("location", city, text, source)
            pay = PAY.fullmatch(text)
            if pay and (pay["monthly"] or pay["period"] or pay["suffix"]):
                amount = int(pay["amount"].replace(",", ""))
                if 0 < amount <= 10**9:
                    record("pay", {"expected": amount, "currency": pay["code"].upper()}, text, source)
            for key, pattern in (("position", POSITION), ("notice", NOTICE)):
                match = pattern.fullmatch(text)
                if match:
                    record(key, match[1], text, source)

    return {k:v for k,v in facts.items() if k not in conflicts}, sorted(conflicts)


def analyze(data):
    labels = data["labels"]
    required, preferred = data["required"], data["preferred"]
    wanted = required + preferred
    matcher = re.compile(r"(?<!\w)(?:"+"|".join(map(re.escape, sorted(labels, key=len, reverse=True)))+r")(?!\w)", re.I)
    docs = []
    terms = set(wanted)
    for record in data["records"]:
        parsed = record if "blocks" in record else parse_record(record)
        found = {}
        for source, block in parsed["blocks"]:
            for line in re.split(r"[\n\r•]+|(?<=[.!?])\s+", block):
                line = clean(re.sub(r"https?://\S+|\S+@\S+|\+?[\d ()-]{9,}", " ", line))
                for m in matcher.finditer(line):
                    key = labels.get(m[0].lower())
                    if not key or key in found:
                        continue
                    prefix = line[max(0,m.start()-65):m.start()]
                    if re.search(r"\b(no|not|without|never|lack|lacking|unfamiliar)\b[^.;:]{0,55}$", prefix, re.I):
                        continue
                    start = max(0, m.start()-70)
                    quote = ("…" if start else "")+line[start:start+175]+("…" if len(line)>start+175 else "")
                    found[key] = {"skill":key, "source":source, "quote":quote}
        terms.update(found)
        facts, conflicts = stated_details(parsed["blocks"])
        docs.append((record["id"], parsed["status"], found, facts, conflicts, parsed["blocks"]))
    embedding = vectors(sorted(terms)) if docs else {}
    rows = []
    for uid, status, found, facts, conflicts, blocks in docs:
        matches = [t for t in required if t in found]
        extras = [t for t in preferred if t in found]
        missing = [t for t in required if t not in found]
        related = []
        available = [s for s in found if s not in wanted]
        for term in missing:
            if not available:
                break
            sim, best = max((float(embedding[term] @ embedding[s]), s) for s in available)
            if sim >= .58:
                related.append({"skill":term, "evidence":best, "quote":found[best]["quote"], "source":found[best]["source"]})
                available.remove(best)
        rows.append({"id":uid,"status":status,"matches":matches,"missing":missing,"extras":extras,
                     "proof":[found[t] for t in matches+extras],"related":related,
                     "otherSkills":[s for s in found if s not in wanted][:15],
                     "facts":facts, "conflicts":conflicts,
                     **({"blocks":blocks} if data.get("blocks") else {})})
    return {"rows":rows, "requirements":required, "preferred":preferred}


def main(data):
    if data["action"] == "database":
        return database(data["config"])
    if data["action"] == "extract":
        return {"records":[{"label":r["label"], **parse_record(r)} for r in data["records"]]}
    return analyze(data)


if __name__ == "__main__":
    output = main(json.load(sys.stdin))
    print(json.dumps(output, ensure_ascii=True))

import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

// Pin the model so a running interview never has to contact a model host.
const revision = "79fb389fc764e7c395bd330e9531d9d32ada7049";
const base =
  "https://huggingface.co/Xenova/whisper-tiny.en/resolve/" + revision + "/";
const folder = "models/whisper-en/";
const weights = {
  "onnx/encoder_model_quantized.onnx":
    "8cc3c6f8563d1b3fbd2c5af9f64c2bed8b020bc593c402d1ef53b9f08fbf1b90",
  "onnx/decoder_model_merged_quantized.onnx":
    "dbb2e063b7fbc41d9803b9698f93ecb035c50cbb3fb87b56cb131e4a5eb99059",
};
await mkdir(folder + "onnx", { recursive: true });
for (const file of [
  "config.json",
  "tokenizer.json",
  "tokenizer_config.json",
  "preprocessor_config.json",
  "generation_config.json",
  "special_tokens_map.json",
  "README.md",
  ...Object.keys(weights),
]) {
  if (existsSync(folder + file)) continue;
  const response = await fetch(base + file);
  if (!response.ok)
    throw Error(
      "Speech model download failed for " + file + " (" + response.status + ")",
    );
  const bytes = Buffer.from(await response.arrayBuffer());
  if (
    weights[file] &&
    createHash("sha256").update(bytes).digest("hex") !== weights[file]
  )
    throw Error("Unexpected model file: " + file);
  if (file.endsWith(".json")) JSON.parse(bytes.toString());
  await writeFile(folder + file, bytes, { flag: "wx" });
  console.log("Installed", file);
}

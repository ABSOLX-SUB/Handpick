import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ExternalHyperlink,
  ImageRun,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import {
  templates,
  resumeSnapshot,
  resumeSizes,
  resumeSpacing,
} from "./resume.js";
import { linkedinProfile } from "./profile-details.js";
import { validPhoto } from "./reference-resume.js";

// Word uses native text, headings and list paragraphs. Keep the content editable
// in a single reading order even for designs with a sidebar in the PDF.
export async function resumeWord(data) {
  const d = resumeSnapshot(data);
  const { layout, color } = templates[d.template] || templates[0];
  const ink = color.slice(1);
  const font =
    d.font || ([1, 3, 5, 9, 10, 13].includes(layout) ? "Georgia" : "Arial");
  const size = (resumeSizes[d.size] || 10.5) * 2;
  const line = Math.round((resumeSpacing[d.spacing] || 1.04) * 240);
  const align = [1, 6, 9, 10, 36].includes(layout)
    ? AlignmentType.CENTER
    : AlignmentType.LEFT;
  const children = [];
  const text = (value, options = {}) =>
    new TextRun({
      text: value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ""),
      font,
      size,
      color: "20252B",
      ...options,
    });
  function add(runs, options = {}) {
    const { before = 0, after = 28, ...rest } = options;
    children.push(
      new Paragraph({
        children: runs,
        spacing: { before, after, line },
        ...rest,
      }),
    );
  }
  function section(name, value, mode) {
    if (!value?.trim()) return;
    add(
      [text(name.toUpperCase(), { bold: true, color: ink, size: size + 1 })],
      {
        heading: HeadingLevel.HEADING_1,
        keepNext: true,
        before: 115,
        after: 50,
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 5, color: ink, space: 1 },
        },
      },
    );
    for (const [index, block] of value
      .trim()
      .split(/\n\s*\n/)
      .entries()) {
      const rows = block
        .split(/\r?\n/)
        .map((r) => r.trim())
        .filter(Boolean);
      const titled =
        mode === "entries" &&
        rows.length > 1 &&
        rows[0].length < 145 &&
        !/^[-•]/.test(rows[0]);
      if (titled) {
        const [role, ...parts] = rows.shift().split(" · ");
        add(
          [
            text(role, { bold: true }),
            ...(parts.length ? [text(" | " + parts.join(" | "))] : []),
          ],
          { keepNext: true, before: index ? 68 : 0 },
        );
      }
      for (const row of rows) {
        const bullet = titled || /^[-•]\s*/.test(row);
        const [group, ...values] = row.split(" | ");
        const runs =
          mode === "skills" && values.length
            ? [text(group, { bold: true }), text(" – " + values.join(" | "))]
            : [text(bullet ? row.replace(/^[-•]\s*/, "") : row)];
        add(
          runs,
          bullet
            ? {
                bullet: { level: 0 },
                indent: { left: 270, hanging: 240 },
                after: 34,
              }
            : {},
        );
      }
    }
  }
  if (validPhoto(d.photo)) {
    add(
      [
        new ImageRun({
          data: Buffer.from(d.photo.split(",")[1], "base64"),
          type: "jpg",
          transformation: { width: 84, height: 84 },
        }),
      ],
      { alignment: align, keepNext: true },
    );
  }
  add([text(d.name || "", { size: 44, bold: true, color: "111111" })], {
    heading: HeadingLevel.TITLE,
    alignment: align,
    keepNext: true,
  });
  if (d.role)
    add([text(d.role, { size: 26, bold: true, color: ink })], {
      alignment: align,
      keepNext: true,
    });
  const contact = [
    d.location,
    d.phone,
    d.email,
    d.website?.replace(/^Portfolio · /, ""),
  ]
    .filter(Boolean)
    .join(" | ");
  const social = linkedinProfile(d.linkedin);
  const contactItems = contact ? [text(contact, { size: 20 })] : [];
  if (social) {
    if (contact) contactItems.push(text(" | ", { size: 20 }));
    contactItems.push(
      new ExternalHyperlink({
        link: social.url,
        children: [
          text("linkedin.com/in/" + social.username, {
            size: 20,
            underline: {},
            color: ink,
          }),
        ],
      }),
    );
  }
  if (contactItems.length) add(contactItems, { alignment: align });
  section("Professional summary", d.summary);
  section("Skills", d.skills, "skills");
  section(
    /^Course project/i.test(d.experience)
      ? "Project and volunteer experience"
      : "Work experience",
    d.experience,
    "entries",
  );
  section("Projects", d.projects, "entries");
  section("Education", d.education);
  section("Certifications and training", d.training);
  section("Languages", d.languages);
  const doc = new Document({
    creator: d.name,
    title: [d.name, d.role].filter(Boolean).join(" – "),
    styles: {
      default: {
        document: { run: { font, size } },
        title: { run: { font, color: "111111" } },
        heading1: { run: { font, color: ink } },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 660, right: 780, bottom: 660, left: 780 },
          },
        },
        children,
      },
    ],
  });
  return Packer.toBuffer(doc);
}

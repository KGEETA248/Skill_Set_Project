import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { env } from "../../config/env.js";
const date = (d) => new Date(d).toISOString().slice(0, 10);
export async function render({ settings: s, details, number, token, issued }) {
  const url = env.APP_ORIGIN + "/verify-certificate#" + token;
  const qr = await QRCode.toBuffer(url, {
    width: 360,
    margin: 4,
    errorCorrectionLevel: "M",
  });
  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 0 });
  const chunks = [];
  const result = new Promise((resolve, reject) => {
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  const font = join(process.env.WINDIR || "", "Fonts", "arial.ttf");
  const regular =
    process.platform === "win32" && existsSync(font) ? font : "Helvetica";
  const ink = "#182f40";
  function line(text, y, size, h, color = ink, x = 60, width = 722) {
    doc.font(regular).fontSize(size).fillColor(color);
    const opts = { align: "center", width, lineGap: 1 };
    while (doc.heightOfString(text, opts) > h && size > 6) doc.fontSize(--size);
    if (doc.heightOfString(text, opts) > h) throw Error("Text overflow");
    doc.text(text, x, y, opts);
  }
  doc
    .rect(16, 16, 810, 563)
    .lineWidth(3)
    .stroke(s.color)
    .rect(24, 24, 794, 547)
    .lineWidth(1)
    .stroke("#c09a53");
  if (s.logo) doc.circle(345, 55, 9).fill(s.color);
  line("Skill Set", 43, 21, 28, s.color);
  line(s.heading, 82, 36, 52);
  line(s.wording, 141, 16, 40);
  line(details.name, 187, 32, 72, s.color);
  line(details.course, 266, 27, 74);
  line(
    "Completed " +
      date(details.earned) +
      "     /     Issued " +
      date(issued) +
      " UTC",
    351,
    14,
    32,
  );
  doc.moveTo(85, 391).lineTo(757, 391).stroke("#c09a53");
  doc.image(qr, 659, 400, { width: 120 });
  line(number, 411, 17, 28, ink, 55, 595);
  line(url, 448, 11, 40, ink, 55, 595);
  if (s.signer)
    line(s.signer + " · " + s.designation, 490, 12, 32, s.color, 55, 595);
  line("DEVELOPMENT — TEST CERTIFICATE", 532, 18, 30, "#9b301b");
  doc.end();
  return result;
}

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";

// Explicitly labelled local test documents, never presented as genuine credentials.
export async function demonstrationPdf(
  id,
  caption = "Original local demonstration document",
) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([842, 595]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const draw = (text, x, y, size = 14) =>
    page.drawText(text, { x, y, size, font, color: rgb(0.15, 0.3, 0.23) });
  draw("LOCAL BLOCKCHAIN DEMONSTRATION", 55, 500, 26);
  draw("NOT AN ACTUAL INTERNSHIP CREDENTIAL", 55, 460, 15);
  draw(`Certificate ID: ${id}`, 55, 390);
  draw(caption, 55, 350);
  draw(
    "Used to test PDF integrity, revocation and correction workflows.",
    55,
    305,
    13,
  );
  draw(
    "QR lookup locates the record; upload the PDF to verify its bytes.",
    55,
    265,
    11,
  );
  const url = `http://127.0.0.1:5173/?certificate=${encodeURIComponent(id)}`;
  const qr = await doc.embedPng(
    await QRCode.toDataURL(url, { width: 160, margin: 1 }),
  );
  page.drawImage(qr, { x: 650, y: 60, width: 120, height: 120 });
  return new Uint8Array(await doc.save());
}

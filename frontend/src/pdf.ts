export async function sha256File(file: Blob): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return (
    "0x" +
    Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("")
  );
}
export async function requirePdf(file: File) {
  if (file.size > 20 * 1024 * 1024)
    throw new Error("Please use a PDF smaller than 20 MB.");
  const header = new TextDecoder().decode(await file.slice(0, 5).arrayBuffer());
  if (header !== "%PDF-")
    throw new Error("This file does not have a PDF header.");
}
export async function createCertificatePdf(details: {
  id: string;
  name: string;
  organisation: string;
  role: string;
  duration: string;
  url: string;
}) {
  // Pasting from tables or messages can introduce tabs/non-breaking spaces.
  // Normalise only display fields; certificate IDs and QR URLs keep their exact identity.
  const cleanDisplayText = (value: string) =>
    value.replace(/\s+/gu, " ").trim();
  const display = {
    name: cleanDisplayText(details.name),
    organisation: cleanDisplayText(details.organisation),
    role: cleanDisplayText(details.role),
    duration: cleanDisplayText(details.duration),
  };
  if (Object.values(display).some((value) => !value)) {
    throw new Error(
      "Complete all certificate text fields with more than whitespace.",
    );
  }
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const { default: QRCode } = await import("qrcode");
  const doc = await PDFDocument.create();
  const page = doc.addPage([842, 595]);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  page.drawRectangle({
    x: 22,
    y: 22,
    width: 798,
    height: 551,
    borderColor: rgb(0.17, 0.32, 0.27),
    borderWidth: 2,
  });
  const text = (
    value: string,
    x: number,
    y: number,
    size = 14,
    strong = false,
  ) => {
    const font = strong ? bold : regular;
    let width: number;
    try {
      width = font.widthOfTextAtSize(value, 1);
    } catch {
      throw new Error(
        "The built-in PDF font cannot display a character in these details. Use supported Latin text, or upload your own final PDF for other scripts. Certificate IDs must also use characters supported by this template.",
      );
    }
    page.drawText(value, {
      x,
      y,
      size: Math.min(size, 710 / width),
      font,
      color: rgb(0.13, 0.25, 0.21),
      maxWidth: 710,
    });
  };
  text("INTERNSHIP CERTIFICATE", 60, 490, 30, true);
  text(display.organisation, 60, 453, 18, true);
  text("This certifies that", 60, 400);
  text(display.name, 60, 365, 25, true);
  text(`completed an internship as ${display.role}`, 60, 322, 15);
  text(`Duration: ${display.duration}`, 60, 291, 15);
  text(`Certificate ID: ${details.id}`, 60, 222, 12);
  text(
    "Scan to locate the registry record; upload this PDF to verify its bytes.",
    60,
    196,
    10,
  );
  const qr = await doc.embedPng(
    await QRCode.toDataURL(details.url, { width: 180, margin: 1 }),
  );
  page.drawImage(qr, { x: 655, y: 65, width: 115, height: 115 });
  text(
    "Issued through the Internship Certificate Verifier local project",
    60,
    112,
    10,
  );
  text(
    "Registration verifies the issuer's attestation, not attendance or work quality.",
    60,
    92,
    9,
  );
  // The QR is already embedded before these final bytes are hashed by the caller.
  return doc.save();
}

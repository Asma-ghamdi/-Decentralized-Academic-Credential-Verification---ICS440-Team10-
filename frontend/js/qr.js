
// frontend/js/qr.js
// Shared QR code generation and scanning helpers.
// Only the credential ID is encoded, not academic data.

/**
 * Generate a QR code containing the credential ID.
 */
export function generateCredentialQR(container, credentialID) {
  const id = String(credentialID ?? "").trim();

  if (!id) {
    throw new Error("Credential ID is required.");
  }

  if (typeof window.QRCode !== "function") {
    throw new Error("QR generator library unavailable.");
  }

  container.replaceChildren();

  new window.QRCode(container, {
    text: id,
    width: 220,
    height: 220,
    colorDark: "#000000",
    colorLight: "#ffffff",
    correctLevel: window.QRCode.CorrectLevel.M,
  });
}

/**
 * Download the generated QR code as a PNG image.
 */
export function downloadCredentialQR(container, credentialID) {
  const canvas = container.querySelector("canvas");

  if (!canvas) {
    throw new Error("Generate a QR code first.");
  }

  // Include a white quiet zone in the downloaded image.
  const padding = 40;
  const output = document.createElement("canvas");

  output.width = canvas.width + padding * 2;
  output.height = canvas.height + padding * 2;

  const ctx = output.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, output.width, output.height);

  ctx.drawImage(canvas, padding, padding);

  const link = document.createElement("a");
  link.href = output.toDataURL("image/png");
  link.download = `${credentialID}-QR.png`;
  link.click();
}

/**
 * Decode a QR code from an uploaded image.
 */
export async function scanCredentialQR(scanner, file) {
  if (!file) {
    throw new Error("Select a QR code image.");
  }

  const decoded = await scanner.scanFile(file, false);
  return validateScannedID(decoded);
}

/**
 * Validate the scanned credential ID.
 * This does not establish credential authenticity.
 */
export function validateScannedID(value) {
  const id = String(value ?? "").trim();

  if (!id || id.length > 256 || /[\x00-\x1F\x7F]/.test(id)) {
    throw new Error("Invalid credential ID in QR code.");
  }

  return id;
}

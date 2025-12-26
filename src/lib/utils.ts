export function base64ToFile(
  base64String: string,
  filename: string,
  mimeType: string
) {
  // Remove data URI prefix if present to get raw Base64 string
  const raw = base64String.replace(/^data:[^;]+;base64,/, "");

  // Decode the Base64 string into binary data
  const binaryString = atob(raw);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);

  // Convert binary string to a typed array
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  // Create a Blob object
  const blob = new Blob([bytes], { type: mimeType });

  // Create a File object from the Blob
  const file = new File([blob], filename, { type: mimeType });

  return file;
}

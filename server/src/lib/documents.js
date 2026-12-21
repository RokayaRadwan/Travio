// Rules for trip documents (UC-21): JPG, PNG or PDF, at most 5 MB.
const MAX_BYTES = 5 * 1024 * 1024;
const FILE_ERROR = "File must be a JPG, PNG or PDF up to 5 MB";

const TYPES = [
  { mimeType: "image/jpeg", extensions: ["jpg", "jpeg"], starts: [0xff, 0xd8, 0xff] },
  { mimeType: "image/png", extensions: ["png"], starts: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mimeType: "application/pdf", extensions: ["pdf"], starts: [0x25, 0x50, 0x44, 0x46, 0x2d] }, // %PDF-
];

// Goes by the file's first bytes, not by its name or what the browser claims.
function detectType(buffer) {
  return TYPES.find((t) => t.starts.every((byte, i) => buffer[i] === byte)) || null;
}

// The name to show and download as: no folders or control characters, at most 150
// characters, and always an extension that matches what the file really is.
function cleanName(original, type) {
  const name = String(original || "")
    .split(/[\\/]/).pop()
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
    .trim();
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  const matches = type.extensions.includes(extension);
  const base = (matches ? name.slice(0, dot) : name) || "document";
  return `${[...base].slice(0, 150).join("")}.${matches ? extension : type.extensions[0]}`;
}

module.exports = { MAX_BYTES, FILE_ERROR, detectType, cleanName };

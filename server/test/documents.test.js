// Trip documents (UC-21): which files are accepted and what they're called.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { detectType, cleanName } = require("../src/lib/documents");

const pdf = detectType(Buffer.from("%PDF-1.7 ..."));
const jpg = detectType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0]));

test("documents: the type comes from the file's content, not its name", () => {
  assert.equal(pdf.mimeType, "application/pdf");
  assert.equal(jpg.mimeType, "image/jpeg");
  assert.equal(detectType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])).mimeType, "image/png");
  for (const other of ["<html><script>", "MZ program", "", "%PD"]) {
    assert.equal(detectType(Buffer.from(other)), null);
  }
});

test("documents: names keep Arabic text and lose folders and control characters", () => {
  assert.equal(cleanName("تذكرة القطار.pdf", pdf), "تذكرة القطار.pdf");
  assert.equal(cleanName("C:\\tickets\\train.pdf", pdf), "train.pdf");
  assert.equal(cleanName("../../etc/a\r\nb.pdf", pdf), "ab.pdf");
});

test("documents: the extension always matches the content", () => {
  assert.equal(cleanName("photo.JPEG", jpg), "photo.jpeg");
  assert.equal(cleanName("setup.exe", pdf), "setup.exe.pdf");
  assert.equal(cleanName("", jpg), "document.jpg");
  assert.equal(cleanName("a".repeat(400) + ".pdf", pdf).length, 154);
});

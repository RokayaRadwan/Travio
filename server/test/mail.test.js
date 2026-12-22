// UC-31 system health: the email service check.
const test = require("node:test");
const assert = require("node:assert/strict");

function freshMail() {
  delete require.cache[require.resolve("../src/lib/mail")];
  return require("../src/lib/mail");
}

test("checkMail: without SMTP_URL the email service is not set up", async () => {
  const before = process.env.SMTP_URL;
  delete process.env.SMTP_URL;
  assert.deepEqual(await freshMail().checkMail(), { status: "not_connected" });
  if (before !== undefined) process.env.SMTP_URL = before;
});

test("checkMail: an SMTP server that can't be reached is down", async () => {
  const before = process.env.SMTP_URL;
  process.env.SMTP_URL = "smtp://nobody:nothing@127.0.0.1:1"; // nothing listens on port 1
  assert.deepEqual(await freshMail().checkMail(), { status: "down" });
  if (before === undefined) delete process.env.SMTP_URL; else process.env.SMTP_URL = before;
});

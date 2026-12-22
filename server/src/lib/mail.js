// Sends an email (UC-03 password reset links, UC-09 invitations). With SMTP_URL set in .env, mail goes
// out through that server, e.g. smtps://user:app-password@smtp.gmail.com:465. Without it
// (the default for local runs and marking), the email is printed in the server's terminal.
const nodemailer = require("nodemailer");

let transport = null;
const sent = []; // what was printed instead of sent: unit tests read it

async function sendMail({ to, subject, text }) {
  if (!process.env.SMTP_URL) {
    sent.push({ to, subject, text });
    if (process.env.NODE_ENV !== "test") {
      console.log(`\n--- Email to ${to} (set SMTP_URL in .env to really send it) ---\nSubject: ${subject}\n\n${text}\n---\n`);
    }
    return;
  }
  transport ??= nodemailer.createTransport(process.env.SMTP_URL);
  await transport.sendMail({ from: process.env.MAIL_FROM || "Travio <no-reply@travio.app>", to, subject, text });
}

// UC-31: is the email service working? Without SMTP_URL it isn't set up (emails are
// printed instead); with it, nodemailer logs in to the SMTP server, for at most 5 seconds.
async function checkMail() {
  if (!process.env.SMTP_URL) return { status: "not_connected" };
  const started = Date.now();
  transport ??= nodemailer.createTransport(process.env.SMTP_URL);
  try {
    await Promise.race([
      transport.verify(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timed out")), 5000)),
    ]);
    return { status: "operational", ms: Date.now() - started };
  } catch {
    return { status: "down" };
  }
}

module.exports = { sendMail, checkMail, sent };

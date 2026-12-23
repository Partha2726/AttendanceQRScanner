import nodemailer from "nodemailer";

export type PassEmail = { to: string; name: string; regNumber: string; eventName: string; eventDetails: string; png: Buffer };
export type Mailer = { send(email: PassEmail): Promise<void>; close(): void };

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The message a participant receives. The pass is attached inline (CID), so it shows without loading remote images. */
export function buildMessage(email: PassEmail) {
  const [name, reg, event, details] = [email.name, email.regNumber, email.eventName, email.eventDetails].map(escape);
  const font = "font-family:Arial,Helvetica,sans-serif;";
  return {
    to: { name: email.name, address: email.to },
    subject: `Your pass for ${email.eventName}`,
    text: [
      `Hi ${email.name},`, "",
      `You're registered for ${email.eventName}.`, ...(email.eventDetails ? [email.eventDetails] : []), "",
      "Your QR pass is attached to this email. Show it at the entrance, and again whenever a check-in round is announced.",
      `If it won't open, tell the desk your registration number: ${email.regNumber}`, "",
      "This pass is only for you, so please don't forward it.", "", "Nexus",
    ].join("\n"),
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Your pass for ${event}</title></head>
<body style="margin:0;padding:0;background:#eef2f6;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f6;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:4px;">
<tr><td style="${font}background:#001220;color:#ffffff;padding:16px 24px;font-size:18px;font-weight:bold;border-radius:4px 4px 0 0;">Nexus</td></tr>
<tr><td style="${font}padding:24px 24px 8px;color:#001220;">
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;">Your pass for ${event}</h1>
<p style="margin:0;font-size:16px;line-height:1.5;">Hi ${name}, you're registered. Show this pass at the entrance, and again whenever a check-in round is announced.</p>
${details ? `<p style="margin:12px 0 0;font-size:16px;line-height:1.5;font-weight:bold;">${details}</p>` : ""}
</td></tr>
<tr><td align="center" style="padding:8px 24px;background:#ffffff;"><img src="cid:pass" width="300" height="300" alt="Your QR pass. If you can't see it, tell the desk your registration number: ${reg}" style="display:block;width:300px;max-width:100%;height:auto;border:0;"></td></tr>
<tr><td align="center" style="${font}padding:0 24px 16px;color:#001220;font-size:16px;line-height:1.5;"><strong>${name}</strong><br>${reg}</td></tr>
<tr><td style="${font}padding:16px 24px 24px;color:#3d4f60;font-size:14px;line-height:1.5;border-top:1px solid #d9e1e8;">If the pass won't scan, tell the desk your registration number. This pass is only for you, so please don't forward it.</td></tr>
</table></td></tr></table></body></html>`,
    attachments: [{ filename: "nexus-pass.png", content: email.png, contentType: "image/png", cid: "pass", contentDisposition: "inline" as const }],
  };
}

export type SendProblem =
  | { kind: "ADDRESS"; reason: string } // this person's address is wrong: mark FAILED, carry on
  | { kind: "ACCOUNT"; reason: string } // Gmail won't let us send at all: pause the whole queue
  | { kind: "BUSY"; reason: string } // Gmail asked us to try this one later
  | { kind: "OFFLINE"; reason: string }; // couldn't reach Gmail: nobody's fault, try again soon

/** Decides what a failed send means. When unsure it pauses, because carrying on can get the account blocked. */
export function sortProblem(error: unknown): SendProblem {
  const e = error as { code?: string; responseCode?: number; response?: string; message?: string };
  const text = `${e.response ?? ""} ${e.message ?? ""}`;
  if (/5\.4\.5|sending limit|daily user sending|quota exceeded/i.test(text))
    return { kind: "ACCOUNT", reason: "Gmail's daily sending limit has been reached. Wait 24 hours, then resume." };
  if (e.code === "EAUTH" || e.code === "ENOAUTH" || /too many login|5\.7\.[89]\b|4\.7\.0/i.test(text) || [530, 534, 535].includes(e.responseCode ?? 0))
    return { kind: "ACCOUNT", reason: "Gmail refused the sign-in. Check the Gmail address and App Password in the settings, then resume." };
  if (e.code === "EENVELOPE") {
    if (!e.responseCode || e.responseCode >= 500) return { kind: "ADDRESS", reason: "Gmail couldn't deliver to this address. Check the spelling, then retry." };
    return { kind: "BUSY", reason: "Gmail asked us to try this address again later." };
  }
  if (e.responseCode) {
    if (e.responseCode >= 500) return { kind: "ACCOUNT", reason: "Gmail rejected the message. Check the sending account's inbox for a notice from Google before resuming." };
    return { kind: "BUSY", reason: "Gmail asked us to try this address again later." };
  }
  if (["ECONNECTION", "ETIMEDOUT", "ESOCKET", "EDNS", "ETLS", "ECONNRESET", "ECONNREFUSED"].includes(e.code ?? ""))
    return { kind: "OFFLINE", reason: "We couldn't reach Gmail. Sending will try again shortly." };
  return { kind: "ACCOUNT", reason: "Something unexpected stopped the sending. Resume to try again." };
}

export type EmailMode = "GMAIL" | "TEST" | "NOT_SET_UP";

/** TEST mode goes through every step but never contacts a mail server. */
export function emailMode(): EmailMode {
  if (process.env.EMAIL_TRANSPORT === "test") return "TEST";
  return process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD ? "GMAIL" : "NOT_SET_UP";
}

export function smtpMailer(options: { host: string; port: number; secure: boolean; user: string; pass: string; requireTLS?: boolean }): Mailer {
  const transport = nodemailer.createTransport({
    host: options.host, port: options.port, secure: options.secure, requireTLS: options.requireTLS,
    auth: { user: options.user, pass: options.pass },
    pool: true, maxConnections: 1, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  });
  return {
    send: async (email) => { await transport.sendMail({ from: { name: "Nexus", address: options.user }, ...buildMessage(email) }); },
    close: () => transport.close(),
  };
}

export function getMailer(): Mailer {
  if (emailMode() === "TEST") return { send: async () => {}, close: () => {} };
  return smtpMailer({
    host: "smtp.gmail.com", port: 465, secure: true,
    user: process.env.GMAIL_USER!, pass: process.env.GMAIL_APP_PASSWORD!.replace(/\s/g, ""),
  });
}

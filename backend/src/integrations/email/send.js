import nodemailer from "nodemailer";
import { env } from "../../config/env.js";
import { logger } from "../../common/logger.js";
const transport =
  env.SMTP_USER &&
  env.SMTP_PASSWORD &&
  nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE === "true",
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 15000,
    logger: false,
    debug: false,
  });
export function sendLink(to, token, reset) {
  if (!transport) {
    logger.warn("SMTP unavailable. Configure mail and request another link.");
    return;
  }
  const action = reset ? "Reset your password" : "Verify your email";
  const url =
    env.APP_ORIGIN +
    (reset ? "/reset-password" : "/verify-email") +
    "#token=" +
    token;
  void transport
    .sendMail({
      from: { name: "Skill Set", address: env.SMTP_USER },
      to,
      subject: "Skill Set · " + action,
      text:
        action +
        " using this private link.\n" +
        url +
        "\nExpires in " +
        (reset ? env.RESET_MINUTES : env.VERIFY_MINUTES) +
        " minutes. Ignore unexpected messages.",
    })
    .catch((error) => {
      // SMTP responses can contain private addresses and provider diagnostics.
      if (error?.code === "EAUTH") {
        logger.warn(
          "Gmail authentication failed. Check the account and app password.",
        );
      } else if (
        ["ETIMEDOUT", "ECONNECTION", "EDNS", "ESOCKET"].includes(error?.code)
      ) {
        logger.warn(
          "Gmail connection failed. Check DNS, network access and TLS on port 465.",
        );
      } else {
        logger.warn(
          "Gmail delivery failed. Check mail settings and request another link.",
        );
      }
    });
}
export async function confirmation({ email, title, amount, payment_id }) {
  if (!transport) throw Error("Mail unavailable");
  await transport.sendMail({
    from: { name: "Skill Set", address: env.SMTP_USER },
    to: email,
    subject: "Skill Set · Test Mode payment confirmed",
    text:
      "Test Mode · No real funds\n" +
      title +
      "\nINR " +
      (Number(amount) / 100).toFixed(2) +
      " · " +
      payment_id +
      "\nSee My Courses and Payment History in your account.",
  });
}

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export async function sendNotice({ email, event, notice, link }) {
  if (
    !transport ||
    /[\r\n,;]/.test(email) ||
    !/^\/(admin|faculty|student)\/[a-z0-9/-]+$/.test(link)
  )
    throw Object.assign(new Error("Unavailable"), { code: "CONFIG" });
  const url = env.APP_ORIGIN + link;
  await transport.sendMail({
    from: { name: "Skill Set", address: env.SMTP_USER },
    to: { address: email, name: "" },
    subject: "Skill Set · Account activity",
    messageId: "<notice-" + notice + "@skill-set.local>",
    text:
      event +
      "\nSign in to view the update.\n" +
      url +
      "\nManage optional alerts in Notifications.",
    html:
      "<h2>Skill Set</h2><p>" +
      escapeHtml(event) +
      '</p><p><a href="' +
      escapeHtml(url) +
      '">Sign in to view the update</a></p><small>Manage optional alerts in Notifications.</small>',
  });
}

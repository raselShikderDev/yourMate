import nodemailer from "nodemailer";
import { env } from "../../config/env.js";
import {
  buildOrderConfirmation,
  buildOrderStatusChange,
  type EmailMessage,
  type OrderConfirmationInput,
  type OrderStatusChangeInput,
} from "./templates.js";

/**
 * Transactional email seam.
 *
 * The `console` provider logs the message (no credentials, safe in dev/tests);
 * the `smtp` provider sends through a real SMTP server when configured. Order
 * confirmations and status-change notifications are sent through whichever
 * provider is active; a send failure must never fail the checkout or
 * transition that triggered it, so callers wrap sends in a best-effort guard.
 */
export interface Mailer {
  readonly name: string;
  sendOrderConfirmation(input: OrderConfirmationInput): Promise<void>;
  sendOrderStatusChange(input: OrderStatusChangeInput): Promise<void>;
}

async function deliver(message: EmailMessage): Promise<void> {
  console.info(
    `[email:console] to=${message.to} subject="${message.subject}"\n${message.text}`,
  );
}

const consoleMailer: Mailer = {
  name: "console",
  async sendOrderConfirmation(input) {
    await deliver(buildOrderConfirmation(input));
  },
  async sendOrderStatusChange(input) {
    await deliver(buildOrderStatusChange(input));
  },
};

function createSmtpMailer(from: string): Mailer {
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER && env.SMTP_PASSWORD
      ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD }
      : undefined,
  });

  async function send(message: EmailMessage): Promise<void> {
    await transport.sendMail({
      from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  }

  return {
    name: "smtp",
    async sendOrderConfirmation(input) {
      await send(buildOrderConfirmation(input));
    },
    async sendOrderStatusChange(input) {
      await send(buildOrderStatusChange(input));
    },
  };
}

/** Select the configured mailer; falls back to the console logger. */
export function createMailer(): Mailer {
  if (env.SMTP_HOST && env.MAIL_FROM) {
    return createSmtpMailer(env.MAIL_FROM);
  }
  return consoleMailer;
}

export const mailer = createMailer();

/**
 * Best-effort send: a transactional email must never break the business
 * operation that triggered it. Logs the failure and resolves.
 */
export async function trySend(operation: () => Promise<void>): Promise<void> {
  try {
    await operation();
  } catch (error) {
    console.error({ err: error }, "email:send failed");
  }
}

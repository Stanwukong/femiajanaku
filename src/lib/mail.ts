/*
 * Sender for portfolio email (contact form, Ask notes, the weekly digest).
 * Resend's test sender only delivers to the account owner, so this uses the
 * apperio.dev domain verified on the same Resend account. RESEND_FROM overrides it.
 */
export const MAIL_FROM = process.env.RESEND_FROM ?? "Femi's portfolio <notifications@apperio.dev>";

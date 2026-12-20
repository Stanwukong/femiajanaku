import { Resend } from "resend";
import { SITE } from "@/data/site";
import { MAIL_FROM } from "@/lib/mail";

/*
 * When the Ask agent can't answer a question about Femi from his profile, he
 * gets a short email with the question, so he knows what to add to the site.
 * The same question is sent once a day at most, and there's a daily cap.
 * Counters are per server instance (no store), which is fine for a nudge.
 */

const DAILY_CAP = 20;
let day = { date: "", sent: new Set<string>() };

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function reportGap(question: string, answer: string, gap: string): Promise<void> {
  if (!process.env.RESEND_API_KEY) return;
  const today = new Date().toISOString().slice(0, 10);
  if (day.date !== today) day = { date: today, sent: new Set() };
  const key = question.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (day.sent.has(key) || day.sent.size >= DAILY_CAP) return;
  day.sent.add(key);

  try {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: MAIL_FROM,
      to: SITE.email,
      subject: `[Portfolio] Ask couldn't answer: ${gap.slice(0, 80)}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #f59e0b;">A visitor asked something your profile doesn't cover</h2>
          <p><strong>Question:</strong> ${escape(question)}</p>
          <p><strong>Missing:</strong> ${escape(gap)}</p>
          <div style="background: #f9fafb; border-radius: 8px; padding: 16px; color: #374151;">
            <p style="margin: 0 0 6px; font-size: 12px; color: #6b7280;">What the agent said</p>
            <p style="margin: 0; white-space: pre-wrap; line-height: 1.6;">${escape(answer)}</p>
          </div>
          <p style="color: #9ca3af; font-size: 12px; margin-top: 20px;">
            Add the answer to src/data (experience, projects or skills) and the agent will know it next time.
          </p>
        </div>`,
    });
    if (error) throw new Error(error.message);
  } catch (err) {
    day.sent.delete(key);
    console.error("ask: gap email failed", err instanceof Error ? err.message : "");
  }
}

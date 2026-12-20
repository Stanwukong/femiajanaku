import { Resend } from "resend";
import { SITE } from "@/data/site";
import { MAIL_FROM } from "@/lib/mail";

export const dynamic = "force-dynamic";

/*
 * POST /api/note { email, name?, message, conversation?, website? }
 * Sends a visitor's note (drafted by the Ask agent, edited by them) to Femi,
 * with the conversation that led to it. 503 without RESEND_API_KEY, so the
 * client can offer a mailto link instead.
 */

const PER_VISITOR = 3; // notes per visitor per hour
const WINDOW_MS = 60 * 60_000;
const DAILY_CAP = 50;
const visitors = new Map<string, number[]>();
let day = { date: "", count: 0 };

function limited(ip: string): boolean {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  if (day.date !== today) day = { date: today, count: 0 };
  if (day.count >= DAILY_CAP) return true;
  const hits = (visitors.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= PER_VISITOR) return true;
  visitors.set(ip, [...hits, now]);
  day.count++;
  if (visitors.size > 2000) visitors.clear();
  return false;
}

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(req: Request) {
  if (!process.env.RESEND_API_KEY) return new Response("not configured", { status: 503 });

  let body: { email?: string; name?: string; message?: string; conversation?: string; website?: string };
  try {
    body = await req.json();
  } catch {
    return new Response("bad request", { status: 400 });
  }
  // Honeypot: people never see this field, bots fill it in. Pretend it worked.
  if (body.website) return Response.json({ ok: true });

  const email = body.email?.trim() ?? "";
  const name = body.name?.trim().slice(0, 80) ?? "";
  const message = body.message?.trim() ?? "";
  const conversation = body.conversation?.trim().slice(0, 6000) ?? "";
  if (!EMAIL_RE.test(email) || email.length > 200 || !message || message.length > 2000) {
    return new Response("bad input", { status: 400 });
  }

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (limited(ip)) return new Response("slow down", { status: 429 });

  const from = name ? `${name} (${email})` : email;
  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: MAIL_FROM,
      to: SITE.email,
      replyTo: email,
      subject: `[Portfolio] Note from ${name || email} via Ask`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #f59e0b;">A note from the Ask panel</h2>
          <p style="color: #6b7280;">From ${escape(from)}</p>
          <div style="background: #f9fafb; border-radius: 8px; padding: 16px;">
            <p style="margin: 0; white-space: pre-wrap; line-height: 1.6;">${escape(message)}</p>
          </div>
          ${
            conversation
              ? `<h3 style="margin-top: 24px; font-size: 14px;">The conversation</h3>
                 <pre style="white-space: pre-wrap; font-family: inherit; font-size: 13px; color: #374151;">${escape(conversation)}</pre>`
              : ""
          }
        </div>`,
    });
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("note: send failed", err instanceof Error ? err.message : "");
    return new Response("send failed", { status: 502 });
  }
}

import Anthropic from "@anthropic-ai/sdk";
import {
  buildCvContext,
  DRAFT_PROMPT,
  INTERVIEW_PROMPT,
  INTERVIEW_WRAP,
  PITCH_PROMPT,
  SYSTEM_PROMPT,
} from "@/lib/ask/context";
import { splitShow } from "@/lib/ask/show";
import { reportGap } from "@/lib/ask/gaps";

export const dynamic = "force-dynamic";

/*
 * POST /api/ask, one of:
 *   { mode: "ask", question }            a question about Femi
 *   { mode: "fit", jd }                  role fit check
 *   { mode: "pitch", jd }                one-page brief to forward
 *   { mode: "interview", turns }         the visitor describes their team
 *   { mode: "draft", conversation }      a note from the visitor to Femi
 * Streams plain text. Any non-200 tells the client to fall back to the
 * scripted answers, so the panel keeps working without a key or over a limit.
 */

const MODEL = "claude-sonnet-5-5";
const MAX_QUESTION = 500;
const MAX_JD = 8000;
const MAX_TURN = 600;
const MAX_CONVERSATION = 4000;
/** Interview: the role, then three answers. The fourth visitor turn gets the wrap-up. */
const INTERVIEW_ANSWERS = 4;

type Turn = { role: "user" | "assistant"; text: string };
type Body = { mode?: string; question?: string; jd?: string; turns?: Turn[]; conversation?: string };

/** Builds the request for a mode, or null if the input isn't valid. */
function buildRequest(body: Body): { task?: string; messages: Anthropic.Beta.BetaMessageParam[] } | null {
  const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() && v.length <= max ? v.trim() : null);
  switch (body.mode) {
    case "ask": {
      const q = text(body.question, MAX_QUESTION);
      return q ? { messages: [{ role: "user", content: q }] } : null;
    }
    case "fit":
    case "pitch": {
      const jd = text(body.jd, MAX_JD);
      if (!jd) return null;
      const ask = body.mode === "fit" ? "Is Femi a fit for this role?" : "Write the brief for this role.";
      return {
        task: body.mode === "pitch" ? PITCH_PROMPT : undefined,
        messages: [{ role: "user", content: `${ask}\n\n<job_description>\n${jd}\n</job_description>` }],
      };
    }
    case "interview": {
      const turns = body.turns;
      if (!Array.isArray(turns) || !turns.length || turns.length > INTERVIEW_ANSWERS * 2 - 1) return null;
      const messages: Anthropic.Beta.BetaMessageParam[] = [];
      for (let i = 0; i < turns.length; i++) {
        const t = turns[i];
        const content = text(t?.text, MAX_TURN);
        // Must alternate, starting and ending with the visitor.
        if (!content || t.role !== (i % 2 === 0 ? "user" : "assistant")) return null;
        messages.push({ role: t.role, content });
      }
      if (turns[turns.length - 1].role !== "user") return null;
      const answers = turns.filter((t) => t.role === "user").length;
      return { task: answers >= INTERVIEW_ANSWERS ? `${INTERVIEW_PROMPT}\n\n${INTERVIEW_WRAP}` : INTERVIEW_PROMPT, messages };
    }
    case "draft": {
      const c = text(body.conversation, MAX_CONVERSATION);
      return c
        ? { task: DRAFT_PROMPT, messages: [{ role: "user", content: `<conversation>\n${c}\n</conversation>\n\nWrite the note.` }] }
        : null;
    }
    default:
      return null;
  }
}

// Built-in limits, no external store. Serverless instances don't share these
// counters, so they're soft, but they stop casual abuse and cap spend.
const PER_VISITOR = 15; // requests per visitor per window (an interview and a note take about six)
const WINDOW_MS = 10 * 60_000;
const DAILY_CAP = 300; // requests per instance per day
const visitors = new Map<string, number[]>();
let day = { date: "", count: 0 };

function limited(ip: string): boolean {
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  if (day.date !== today) day = { date: today, count: 0 };
  if (day.count >= DAILY_CAP) return true;

  const hits = (visitors.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= PER_VISITOR) {
    visitors.set(ip, hits);
    return true;
  }
  hits.push(now);
  visitors.set(ip, hits);
  day.count++;
  if (visitors.size > 5000) visitors.clear(); // keep memory bounded
  return false;
}

const CV = buildCvContext();
let client: Anthropic | null = null;

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return new Response("not configured", { status: 503 });

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return new Response("bad request", { status: 400 });
  }

  const request = buildRequest(body);
  if (!request) return new Response("bad input", { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (limited(ip)) return new Response("slow down", { status: 429 });

  client ??= new Anthropic();
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 2000,
    // Short, factual answers: low effort keeps them fast and cheap.
    output_config: { effort: "low" },
    // If the model declines, the API retries on a fallback model in the same call.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [
      { type: "text", text: SYSTEM_PROMPT },
      // The profile is identical on every request, so it's cached.
      { type: "text", text: `<profile>\n${CV}\n</profile>`, cache_control: { type: "ephemeral" } },
      // Mode instructions go after the cached prefix, so every mode shares the cache.
      ...(request.task ? [{ type: "text" as const, text: request.task }] : []),
    ],
    messages: request.messages,
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      let full = "";
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            full += event.delta.text;
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          controller.enqueue(encoder.encode("\n\nI can only answer questions about Femi and his work."));
        } else if (body.mode === "ask") {
          // A question the profile couldn't answer: tell Femi, so he can add it.
          const { body: answer, gap } = splitShow(full);
          if (gap) await reportGap(String(body.question), answer, gap);
        }
      } catch (err) {
        if (err instanceof Anthropic.RateLimitError) {
          controller.enqueue(encoder.encode("\n\nThat's a lot of questions at once. Try again in a minute."));
        } else if (err instanceof Anthropic.APIError) {
          console.error("ask: API error", err.status);
          controller.enqueue(encoder.encode("\n\nSomething went wrong on my side. Email Femi instead."));
        } else {
          console.error("ask: stream failed");
        }
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(readable, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

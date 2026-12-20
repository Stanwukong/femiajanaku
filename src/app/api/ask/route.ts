import Anthropic from "@anthropic-ai/sdk";
import { buildCvContext, SYSTEM_PROMPT } from "@/lib/ask/context";

export const dynamic = "force-dynamic";

/*
 * POST /api/ask { mode: "ask", question } or { mode: "fit", jd }
 * Streams plain text. Any non-200 tells the client to fall back to the
 * scripted answers, so the panel keeps working without a key or over a limit.
 */

const MODEL = "claude-sonnet-5-5";
const MAX_QUESTION = 500;
const MAX_JD = 8000;

// Built-in limits, no external store. Serverless instances don't share these
// counters, so they're soft, but they stop casual abuse and cap spend.
const PER_VISITOR = 8; // requests per visitor per window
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

  let body: { mode?: string; question?: string; jd?: string };
  try {
    body = await req.json();
  } catch {
    return new Response("bad request", { status: 400 });
  }

  const fit = body.mode === "fit";
  const input = (fit ? body.jd : body.question)?.trim() ?? "";
  if (!input || input.length > (fit ? MAX_JD : MAX_QUESTION)) return new Response("bad input", { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (limited(ip)) return new Response("slow down", { status: 429 });

  client ??= new Anthropic();
  const content = fit
    ? `Is Femi a fit for this role?\n\n<job_description>\n${input}\n</job_description>`
    : input;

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
    ],
    messages: [{ role: "user", content }],
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") {
          controller.enqueue(encoder.encode("\n\nI can only answer questions about Femi and his work."));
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

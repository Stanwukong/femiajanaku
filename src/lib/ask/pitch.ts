import { SITE } from "@/data/site";

/*
 * Sharing a pitch: as an email body on the clipboard, or as a printable page
 * the browser can save as PDF (no PDF library needed).
 */

const absolute = (text: string) => text.replace(/(^|\s)\/(projects\/[a-z0-9-]+|resume)\b/g, `$1${SITE.url}/$2`);

export function pitchAsEmail(paragraphs: string[]): string {
  const [title, ...rest] = paragraphs;
  return `Subject: ${title}\n\n${absolute(rest.join("\n\n"))}\n\nPortfolio: ${SITE.url}`;
}

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Opens the pitch as a clean page and the print dialog. Returns false if a popup blocker stopped it. */
export function printPitch(paragraphs: string[]): boolean {
  const w = window.open("", "_blank", "width=820,height=1000");
  if (!w) return false;
  const [title, ...rest] = paragraphs;
  const body = rest
    .map((p) => {
      const m = p.match(/^(In short|Proof|Worth discussing|Next step):\s*/);
      const text = escape(absolute(m ? p.slice(m[0].length) : p));
      return m ? `<h2>${escape(m[1])}</h2><p>${text}</p>` : `<p>${text}</p>`;
    })
    .join("");
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escape(title)}</title>
<style>
  body { font: 15px/1.6 Inter, system-ui, sans-serif; color: #171717; max-width: 640px; margin: 48px auto; padding: 0 24px; }
  h1 { font-size: 24px; margin: 0 0 4px; }
  .meta { color: #6b7280; font-size: 13px; margin-bottom: 28px; }
  h2 { font-size: 12px; text-transform: uppercase; letter-spacing: .08em; color: #b45309; margin: 22px 0 4px; }
  p { margin: 0 0 8px; }
  footer { margin-top: 36px; color: #6b7280; font-size: 12px; border-top: 1px solid #e5e7eb; padding-top: 12px; }
</style></head><body>
<h1>${escape(title)}</h1>
<p class="meta">${escape(SITE.name ?? "Femi Ajanaku")} · ${escape(SITE.email)} · ${escape(SITE.url)}</p>
${body}
<footer>Written by Claude from Femi's CV and projects at ${escape(SITE.url)}. Worth checking against the links.</footer>
<script>window.onload = () => { window.print(); };</script>
</body></html>`);
  w.document.close();
  return true;
}

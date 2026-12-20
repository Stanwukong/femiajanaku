// One-time helper to get a Spotify refresh token for /api/now-playing and
// /api/spotify/stats. Re-run it whenever the scope list below changes.
//
// 1. In the Spotify developer dashboard, add http://127.0.0.1:8888/callback as
//    a Redirect URI for your app.
// 2. Put SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in .env.local (or the
//    environment).
// 3. Run: node scripts/spotify-auth.mjs
//    It opens Spotify in your browser. Approve, and the refresh token is
//    written to .env.local as SPOTIFY_REFRESH_TOKEN.
import http from "node:http";
import { exec } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const ENV_FILE = new URL("../.env.local", import.meta.url);

function readEnvFile() {
  if (!existsSync(ENV_FILE)) return {};
  const out = {};
  for (const line of readFileSync(ENV_FILE, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

function saveToEnvFile(key, value) {
  const text = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, "utf8") : "";
  const line = `${key}=${value}`;
  const re = new RegExp(`^${key}=.*$`, "m");
  const next = re.test(text) ? text.replace(re, line) : text.replace(/\n?$/, "\n") + line + "\n";
  writeFileSync(ENV_FILE, next);
}

const fileEnv = readEnvFile();
const id = process.env.SPOTIFY_CLIENT_ID || fileEnv.SPOTIFY_CLIENT_ID;
const secret = process.env.SPOTIFY_CLIENT_SECRET || fileEnv.SPOTIFY_CLIENT_SECRET;
if (!id || !secret) {
  console.error("Add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET to .env.local first.");
  process.exit(1);
}

const redirect = "http://127.0.0.1:8888/callback";
const scope = "user-read-currently-playing user-read-recently-played user-top-read";
const authUrl =
  "https://accounts.spotify.com/authorize?" +
  new URLSearchParams({ client_id: id, response_type: "code", redirect_uri: redirect, scope });

function openBrowser(url) {
  const cmd =
    process.platform === "win32"
      ? `start "" "${url}"`
      : process.platform === "darwin"
        ? `open "${url}"`
        : `xdg-open "${url}"`;
  exec(cmd, () => {});
}

let handled = false;
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, redirect);
  // Only the first callback counts; a code can be exchanged once.
  if (url.pathname !== "/callback" || handled) return res.end();
  handled = true;
  const code = url.searchParams.get("code");
  if (!code) {
    res.end("Spotify didn't send a code. Check the terminal.");
    console.error("No code in the callback:", url.searchParams.get("error") ?? "unknown error");
    server.close();
    return;
  }
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirect }),
  });
  const data = await r.json();
  if (data.refresh_token) {
    saveToEnvFile("SPOTIFY_REFRESH_TOKEN", data.refresh_token);
    res.end("Done. The token is saved in .env.local. You can close this tab.");
    console.log("\nSaved SPOTIFY_REFRESH_TOKEN to .env.local. Add the same value in Vercel.\n");
  } else {
    res.end("That didn't work. Check the terminal.");
    console.error("Spotify said:", data.error, data.error_description ?? "");
  }
  server.close();
});

server.listen(8888, "127.0.0.1", () => {
  console.log("Opening Spotify to approve access. If nothing opens, visit:\n\n" + authUrl + "\n");
  openBrowser(authUrl);
});

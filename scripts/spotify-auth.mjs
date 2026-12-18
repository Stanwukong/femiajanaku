// One-time helper to get a Spotify refresh token for /api/now-playing and
// /api/spotify/stats. Re-run it whenever the scope list below changes.
// Usage:  SPOTIFY_CLIENT_ID=... SPOTIFY_CLIENT_SECRET=... node scripts/spotify-auth.mjs
// Add http://127.0.0.1:8888/callback as a Redirect URI in your Spotify app first.
import http from "node:http";

const id = process.env.SPOTIFY_CLIENT_ID;
const secret = process.env.SPOTIFY_CLIENT_SECRET;
if (!id || !secret) {
  console.error("Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET first.");
  process.exit(1);
}
const redirect = "http://127.0.0.1:8888/callback";
const scope = "user-read-currently-playing user-read-recently-played user-top-read";
const authUrl =
  "https://accounts.spotify.com/authorize?" +
  new URLSearchParams({ client_id: id, response_type: "code", redirect_uri: redirect, scope });

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, redirect);
  if (url.pathname !== "/callback") return res.end();
  const code = url.searchParams.get("code");
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirect }),
  });
  const data = await r.json();
  res.end(data.refresh_token ? "Done - check your terminal. You can close this tab." : "Failed - check terminal.");
  if (data.refresh_token) console.log("\nSPOTIFY_REFRESH_TOKEN=" + data.refresh_token + "\n");
  else console.error(data);
  server.close();
});
server.listen(8888, () => console.log("Open this URL and approve:\n\n" + authUrl + "\n"));

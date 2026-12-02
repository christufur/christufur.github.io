// now playing proxy: keeps the spotify refresh token server-side, returns {live, name, artist, url}
// secrets (wrangler secret put): CLIENT_ID, CLIENT_SECRET, REFRESH_TOKEN
let token, tokenExp = 0;
async function access(env) {
  if (Date.now() < tokenExp) return token;
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + btoa(`${env.CLIENT_ID}:${env.CLIENT_SECRET}`) },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: env.REFRESH_TOKEN }),
  });
  if (!r.ok) throw new Error(`token ${r.status}`);
  const j = await r.json();
  token = j.access_token; tokenExp = Date.now() + (j.expires_in - 60) * 1000;
  return token;
}
const pick = t => ({ name: t.name, artist: t.artists.map(a => a.name).join(', '), url: t.external_urls.spotify });
const headers = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json', 'Cache-Control': 'max-age=5' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers });

export default {
  async fetch(req, env) {
    try {
      const auth = { headers: { Authorization: `Bearer ${await access(env)}` } };
      const now = await fetch('https://api.spotify.com/v1/me/player/currently-playing', auth);
      if (now.status === 200) {
        const j = await now.json();
        if (j.item?.type === 'track') return json({ live: j.is_playing, ...pick(j.item) });
      }
      // nothing playing (204), or a podcast: fall back to the last finished track
      const rec = await fetch('https://api.spotify.com/v1/me/player/recently-played?limit=1', auth);
      return json({ live: false, ...pick((await rec.json()).items[0].track) });
    } catch (e) {
      return json({ error: 'unavailable' }, 502);
    }
  },
};

// one-time: node get-token.mjs <client_id_file> <client_secret_file> <out_file>
// opens a spotify login, catches the redirect on 127.0.0.1:8888, writes the refresh token to out_file
import http from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
const [id, secret] = [process.argv[2], process.argv[3]].map(f => readFileSync(f, 'utf8').trim());
const out = process.argv[4];
const redirect = 'http://127.0.0.1:8888/callback';
const url = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
  client_id: id, response_type: 'code', redirect_uri: redirect,
  scope: 'user-read-currently-playing user-read-recently-played',
});
http.createServer(async (req, res) => {
  const code = new URL(req.url, redirect).searchParams.get('code');
  if (!code) { res.end('no code'); return; }
  const r = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64') },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirect }),
  });
  const j = await r.json();
  if (!j.refresh_token) { res.end('failed: ' + (j.error_description || j.error)); console.error('failed', j.error); process.exit(1); }
  writeFileSync(out, j.refresh_token, { mode: 0o600 });
  res.end('done, you can close this tab');
  console.log('refresh token saved');
  process.exit(0);
}).listen(8888, '127.0.0.1', () => { console.log('login url:', url); execFile('open', [url]); });

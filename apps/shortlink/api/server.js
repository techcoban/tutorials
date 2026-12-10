// shortlink API: create short links, redirect, and count clicks. Storage: PostgreSQL.
const http = require('http');
const crypto = require('crypto');
const { pool, migrate } = require('./db');

const PORT = process.env.PORT || 3000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

const send = (res, code, body, headers = {}) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', ...headers });
  res.end(body === undefined ? '' : JSON.stringify(body));
};

const readJson = (req) => new Promise((resolve, reject) => {
  let data = '';
  req.on('data', (c) => { data += c; if (data.length > 10_000) req.destroy(); });
  req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch { reject(new Error('bad json')); } });
});

const newCode = () => crypto.randomBytes(6).toString('base64url').slice(0, 6);

async function main() {
  await migrate();

  http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    try {
      if (req.method === 'GET' && url.pathname === '/healthz') {
        await pool.query('SELECT 1');
        return send(res, 200, { ok: true });
      }

      if (req.method === 'POST' && url.pathname === '/api/links') {
        const { url: target } = await readJson(req);
        if (!/^https?:\/\/\S+$/.test(target || '')) return send(res, 400, { error: 'url must start with http:// or https://' });
        const code = newCode();
        await pool.query('INSERT INTO links (code, url) VALUES ($1, $2)', [code, target]);
        return send(res, 201, { code, short: `${BASE_URL}/${code}`, url: target });
      }

      const stats = url.pathname.match(/^\/api\/links\/([\w-]{6})\/stats$/);
      if (req.method === 'GET' && stats) {
        const { rows } = await pool.query('SELECT code, url, clicks::int AS clicks, created_at FROM links WHERE code = $1', [stats[1]]);
        return rows[0] ? send(res, 200, rows[0]) : send(res, 404, { error: 'link not found' });
      }

      const go = url.pathname.match(/^\/([\w-]{6})$/);
      if ((req.method === 'GET' || req.method === 'HEAD') && go) {
        const { rows } = await pool.query('UPDATE links SET clicks = clicks + 1 WHERE code = $1 RETURNING url', [go[1]]);
        if (!rows[0]) return send(res, 404, { error: 'link not found' });
        return send(res, 302, undefined, { location: rows[0].url });
      }

      send(res, 404, { error: 'not found' });
    } catch (e) {
      console.error(e);
      const bad = e.message === 'bad json';
      send(res, bad ? 400 : 500, { error: bad ? 'invalid JSON' : 'server error' });
    }
  }).listen(PORT, () => console.log(`shortlink api listening on ${PORT}`));
}

main().catch((e) => { console.error(e); process.exit(1); });

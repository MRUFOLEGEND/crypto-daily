// Local web server for the Crypto Daily pages (stand-in while the GitHub Pages site is down).
// Start: node server.js   (or double-click "Start Crypto Daily.bat")   -> http://localhost:8080
// Only this PC can open it. To open it on your phone over home Wi-Fi, start it with: node server.js --lan
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 8080;
const DIR = __dirname;
const HOST = process.argv.includes('--lan') ? '0.0.0.0' : '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css',
  '.js':   'text/javascript',
  '.json': 'application/json',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif':  'image/gif',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
};

// ForexFactory calendar for the "red folder" banner. The feed blocks browsers (no CORS) and rate-limits,
// so the server fetches it at most once every 3 hours and keeps a copy on disk.
const FF_FEED = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json';
const FF_CACHE = path.join(DIR, 'ff-calendar.cache.json');
const FF_MAX_AGE = 3 * 3600e3;

async function ffCalendar() {
  let cached = null;
  try { cached = JSON.parse(fs.readFileSync(FF_CACHE, 'utf8')); } catch (e) {}
  if (cached && Date.now() - Date.parse(cached.fetched) < FF_MAX_AGE) return cached;
  try {
    const r = await fetch(FF_FEED, { headers: { 'User-Agent': 'crypto-daily-local' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const events = await r.json();
    if (!Array.isArray(events) || !events.length || !('impact' in events[0])) throw new Error('bad feed');
    const out = { fetched: new Date().toISOString(), source: 'ForexFactory (nfs.faireconomy.media)', events };
    fs.writeFileSync(FF_CACHE, JSON.stringify(out));
    return out;
  } catch (e) {
    if (cached) return cached; // stale copy beats nothing
    throw e;
  }
}

http.createServer(async (req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0]);

  if (urlPath === '/ff-calendar.json') {
    try {
      const body = JSON.stringify(await ffCalendar());
      res.writeHead(200, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
      res.end(body);
    } catch (e) {
      res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end('Calendar feed unavailable: ' + e.message);
    }
    return;
  }

  const filePath = path.resolve(DIR, urlPath === '/' ? 'index.html' : urlPath.slice(1));

  // Only serve files inside this folder, and never hidden ones (.git, .claude, .env ...)
  const rel = path.relative(DIR, filePath);
  if (rel.startsWith('..') || path.isAbsolute(rel) || rel.split(path.sep).some(p => p.startsWith('.'))) {
    res.writeHead(403, { 'Content-Type': 'text/plain' });
    res.end('Forbidden');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}).listen(PORT, HOST, () => {
  console.log(`\n  Crypto Daily running at: http://localhost:${PORT}`);
  if (HOST === '0.0.0.0') console.log('  Also open on your home Wi-Fi via this PC\'s IP address, port ' + PORT);
  console.log('  Keep this window open. Close it (or press Ctrl+C) to stop.\n');
});

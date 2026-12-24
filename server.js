'use strict';

const express = require('express');
const path = require('path');
const { Readable } = require('stream');
const archiverMod = require('archiver');
const archiver = archiverMod.default || archiverMod;
const { spawn } = require('child_process');

const app = express();
const PORT = process.env.PORT || 8096;
const DEFAULT_HOST = 'https://detik.watch';
const HOST_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+(:\d{1,5})?$/i;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '10m',
  setHeaders: (res, filePath) => {
    // html must never be cached: a stale shell points at stale asset versions
    if (filePath.endsWith('.html')) res.setHeader('cache-control', 'no-store');
  },
}));

/* ------------------------------------------------------------------ *
 * fetch helpers
 * ------------------------------------------------------------------ */

async function fetchText(url, { referer, timeout = 15000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: {
        'user-agent': UA,
        'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'accept-language': 'id-ID,id;q=0.9,en;q=0.8',
        ...(referer ? { referer } : {}),
      },
    });
    if (!res.ok) throw new Error(`upstream ${res.status} untuk ${url.slice(0, 80)}`);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

function firstMatch(re, text) {
  const m = re.exec(text);
  return m ? m[1] : null;
}

function unescapeSlash(s) {
  return s.replace(/\\u0026/g, '&').replace(/\\\//g, '/').replace(/&amp;/g, '&');
}

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&larr;/g, '\u2190');
}

/* ------------------------------------------------------------------ *
 * resolver
 * ------------------------------------------------------------------ */

/**
 * Full chain for a single file:
 *   /d/<id>  ->  /ip129jk?...  (signed player token)  ->  stream.php  ->  mp4 (signed, hotlink-protected)
 */
async function resolveFile(id, host = DEFAULT_HOST) {
  const pageUrl = `${host}/d/${encodeURIComponent(id)}`;
  const html = await fetchText(pageUrl, { referer: host + '/' });

  const title = (firstMatch(/<title>([\s\S]*?)<\/title>/i, html) || id).trim();
  const thumbnail = firstMatch(/class="thumbnail"\s+src="([^"]+)"/i, html)
    || firstMatch(/<img\s+src="([^"]+)"[^>]*class="thumbnail"/i, html);
  const playerSrc = firstMatch(/var\s+SRC\s*=\s*'([^']+)'/, html)
    || firstMatch(/var\s+SRC\s*=\s*"([^"]+)"/, html);
  if (!playerSrc) throw new Error('token player tidak ditemukan di halaman /d/');

  const playerUrl = playerSrc.startsWith('http') ? playerSrc : host + playerSrc;
  const playerHtml = await fetchText(playerUrl, { referer: pageUrl });

  let playerPath = firstMatch(/const\s+playerPath\s*=\s*"([^"]+)"/, playerHtml);
  if (!playerPath) playerPath = firstMatch(/const\s+playerPath\s*=\s*'([^']+)'/, playerHtml);
  if (!playerPath) throw new Error('playerPath (stream.php) tidak ditemukan');
  playerPath = unescapeSlash(playerPath);

  const streamHtml = await fetchText(playerPath, { referer: pageUrl });

  const mp4 = firstMatch(/<source\s+src="([^"]+)"/i, streamHtml);
  if (!mp4) throw new Error('URL video tidak ditemukan di halaman player');

  const streamTitle = firstMatch(/title:\s*"((?:[^"\\]|\\.)*)"/, streamHtml);
  const shareUrl = firstMatch(/shareUrl:\s*"((?:[^"\\]|\\.)*)"/, streamHtml);
  const poster = firstMatch(/poster="([^"]+)"/i, streamHtml);

  const exp = (() => {
    const m = /\/(\d{10})\//.exec(mp4);
    return m ? Number(m[1]) * 1000 : null;
  })();

  return {
    kind: 'file',
    host,
    hls: /\.m3u8(\?|$)/i.test(mp4),
    id,
    title: streamTitle ? unescapeSlash(streamTitle) : title,
    thumbnail: poster || thumbnail || null,
    shareUrl: shareUrl ? unescapeSlash(shareUrl) : `${host}/e/${id}`,
    source: mp4,
    sourceExpiresAt: exp,
    pageUrl,
  };
}

/** Folder listing: /f/<id> (supports ?page=N). */
async function resolveFolder(id, page = 1, host = DEFAULT_HOST) {
  const qs = page > 1 ? `?page=${page}` : '';
  const url = `${host}/f/${encodeURIComponent(id)}${qs}`;
  const html = await fetchText(url, { referer: host + '/' });

  const title = decodeEntities((firstMatch(/<h1[^>]*class="drive-title"[^>]*>([\s\S]*?)<\/h1>/i, html) || id).trim());

  const items = [];
  const cardRe = /<a href="\/d\/([A-Za-z0-9]+)" class="thumb-link"[\s\S]*?<img src="([^"]+)"[\s\S]*?<\/a>\s*<a href="\/d\/\1" class="file-name" title="([^"]*)"/g;
  let m;
  while ((m = cardRe.exec(html)) !== null) {
    items.push({ id: m[1], thumbnail: m[2], title: decodeEntities(m[3]) });
  }
  if (!items.length) {
    // fallback: id + title only
    const loose = /<a href="\/d\/([A-Za-z0-9]+)" class="file-name" title="([^"]*)"/g;
    while ((m = loose.exec(html)) !== null) {
      items.push({ id: m[1], thumbnail: null, title: decodeEntities(m[2]) });
    }
  }

  const folders = [];
  const folderRe = /<a href="\/f\/([A-Za-z0-9]+)" class="folder-chip">[\s\S]*?<span>([^<]*)<\/span>/g;
  while ((m = folderRe.exec(html)) !== null) {
    folders.push({ id: m[1], name: decodeEntities(m[2].trim()) });
  }

  const parent = firstMatch(/<a href="\/f\/([A-Za-z0-9]+)" class="back-btn"/, html);
  const pageNums = [...html.matchAll(/class="page-btn[^"]*"[^>]*>(\d+)</g)].map((x) => Number(x[1]));

  return {
    kind: 'folder',
    id,
    host,
    title,
    page,
    pageUrl: url,
    parentId: parent,
    items,
    folders,
    pages: pageNums.length ? Math.max(...pageNums) : 1,
  };
}

/**
 * Accept any share host: these clone sites move to a new domain every few
 * weeks and there is no list to keep. If no host is present, fall back to
 * detik.watch for bare ids and /d/... paths.
 */
function parseTarget(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('link kosong');

  let host = DEFAULT_HOST;
  let rest = raw;

  const abs = /^https?:\/\/([^/?#]+)(.*)$/i.exec(raw);
  if (abs) {
    const h = abs[1];
    if (!HOST_RE.test(h)) throw new Error('host tidak valid: ' + h);
    host = 'https://' + h;
    rest = abs[2];
  }

  const m = /(?:^|\/)(d|e|f)\/([A-Za-z0-9]+)/i.exec(rest);
  if (m) return { type: m[1].toLowerCase() === 'f' ? 'folder' : 'file', id: m[2], host };
  if (/^[A-Za-z0-9]{6,}$/.test(rest)) return { type: 'file', id: rest, host };
  throw new Error('format link tidak dikenali (contoh: https://serverhoss.com/f/8sfh0vnsouq)');
}

/* small TTL cache: signed mp4 URLs expire, so keep it short */
const CACHE_TTL = 20 * 60 * 1000;
const cache = new Map();
const pending = new Map();

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > CACHE_TTL) { cache.delete(key); return null; }
  if (hit.data.sourceExpiresAt && Date.now() > hit.data.sourceExpiresAt - 60_000) { cache.delete(key); return null; }
  return hit.data;
}

function cacheSet(key, data) {
  cache.set(key, { ts: Date.now(), data });
  if (cache.size > 300) cache.delete(cache.keys().next().value);
}

async function resolve(id, { fresh = false, host = DEFAULT_HOST } = {}) {
  const key = `${host}|f:${id}`;
  if (!fresh) {
    const hit = cacheGet(key);
    if (hit) return hit;
  }

  // Single-flight: a seeking player fires 6 range requests at once, and when
  // the cache expires they all used to scrape detik.watch in parallel. That
  // burst is what gets the page rate-limited, and the failed scrapes then
  // reach the <video> as a 502 page.
  const inflight = pending.get(key);
  if (inflight) return inflight;

  const job = (async () => {
    try {
      const data = await resolveFile(id, host);
      cacheSet(key, data);
      return data;
    } finally {
      pending.delete(key);
    }
  })();

  pending.set(key, job);
  return job;
}

/* ------------------------------------------------------------------ *
 * routes
 * ------------------------------------------------------------------ */

app.get('/api/resolve', async (req, res) => {
  try {
    const target = parseTarget(req.query.url);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    if (target.type === 'folder') {
      const key = `${target.host}|d:${target.id}:${page}`;
      let data = cacheGet(key);
      if (!data) {
        data = await resolveFolder(target.id, page, target.host);
        cacheSet(key, data);
      }
      return res.json({ ok: true, ...data });
    }

    const data = await resolve(target.id, { host: target.host });
    res.json({ ok: true, ...data });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

/* ------------------------------------------------------------------ *
 * stream proxy
 *
 * Video players open and abandon range requests constantly (seek, pause,
 * preload, tab switch). Every abandoned socket used to raise an unhandled
 * 'error' on the piped stream and kill the process, so the video died and
 * the next requests hit a restarting server. Everything below exists to
 * make one request's failure stay inside that request.
 * ------------------------------------------------------------------ */

const UPSTREAM_HEADERS_TIMEOUT = 20000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function openUpstream(meta, range) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), UPSTREAM_HEADERS_TIMEOUT);
  try {
    const res = await fetch(meta.source, {
      signal: ctrl.signal,
      headers: {
        'user-agent': UA,
        referer: (meta.host || DEFAULT_HOST) + '/',
        accept: 'video/mp4,video/*;q=0.9,*/*;q=0.5',
        ...(range ? { range } : {}),
      },
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * A single CDN hop failing is routine: the edge drops a connection, answers
 * 429, or times out. Each of those used to reach the <video> as a 502 page,
 * which the browser reports as "no video with supported format". Retry what is
 * retryable here, so the player only ever sees a real failure.
 */
async function openUpstreamWithRetry(meta, range, { attempts = 3 } = {}) {
  let last = null;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await openUpstream(meta, range);
      if (res.status === 206 || res.status === 200) return res;
      // expired / forbidden: a fresh resolve may hand out a new signature
      if ((res.status === 403 || res.status === 410) && i === 0) {
        try { res.body && res.body.cancel(); } catch (_) {}
        meta = await resolve(meta.id, { fresh: true, host: meta.host });
        continue;
      }
      if (res.status < 500 && res.status !== 429) return res;
      last = res;
      try { res.body && res.body.cancel(); } catch (_) {}
    } catch (err) {
      last = null;
    }
    await sleep(250 * (i + 1));
  }
  return last;
}

/** Hand the upstream bytes to the client without ever throwing out of the route. */
function pipeSafely(upstreamRes, res) {
  const body = upstreamRes.body;
  if (!body) { try { res.end(); } catch (_) {} return; }

  const reader = body.getReader();
  let closed = false;

  const cleanup = () => {
    if (closed) return;
    closed = true;
    try { reader.cancel().catch(() => {}); } catch (_) {}
  };

  // client went away (seek, stop, tab closed): drop the upstream socket quietly
  res.on('close', cleanup);
  res.on('error', cleanup);

  const pump = async () => {
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (closed || res.writableEnded) { cleanup(); return; }
        if (!res.write(Buffer.from(value.buffer, value.byteOffset, value.byteLength))) {
          await new Promise((resolve) => {
            const onDrain = () => { res.off('close', onClose); resolve(); };
            const onClose = () => { res.off('drain', onDrain); resolve(); };
            res.once('drain', onDrain);
            res.once('close', onClose);
          });
        }
      }
      if (!closed) res.end();
    } catch (_) {
      // upstream died mid-stream or client aborted: end what we can, never rethrow
      cleanup();
      try { if (!res.writableEnded) res.end(); } catch (_) {}
    }
  };

  pump();
}

function hostParam(req) {
  const raw = String(req.query.host || '').trim();
  if (!raw) return DEFAULT_HOST;
  const h = raw.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (!HOST_RE.test(h)) throw new Error('host tidak valid');
  return 'https://' + h;
}

/**
 * HLS share hosts hand out master.m3u8 with relative variant and segment
 * URLs. Playlists are rewritten to this proxy so every request carries the
 * site's Referer, and any URL the playlist names must stay on the CDN host
 * the resolver gave us (no open-proxy).
 */
app.get('/api/hls', async (req, res) => {
  const id = String(req.query.id || '').replace(/[^A-Za-z0-9]/g, '');
  let host;
  try { host = hostParam(req); } catch (e) { return res.status(400).send(e.message); }
  if (!id) return res.status(400).send('id wajib');

  let meta;
  try { meta = await resolve(id, { host }); } catch (e) {
    return res.status(502).send('gagal resolve: ' + e.message);
  }

  const master = new URL(meta.source);
  const target = req.query.u ? String(req.query.u) : meta.source;
  let u;
  try { u = new URL(target); } catch (_) { return res.status(400).send('url tidak valid'); }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return res.status(400).send('protokol tidak didukung');
  if (u.hostname !== master.hostname && !u.hostname.endsWith('.' + master.hostname.split('.').slice(-2).join('.'))) {
    return res.status(403).send('host di luar CDN');
  }

  let upstream;
  try {
    upstream = await fetch(u.toString(), {
      headers: {
        'user-agent': UA,
        referer: host + '/',
        accept: '*/*',
        ...(req.headers.range ? { range: req.headers.range } : {}),
      },
    });
  } catch (e) {
    return res.status(502).send('upstream tidak merespons');
  }
  if (!upstream.ok && upstream.status !== 206) {
    try { upstream.body && upstream.body.cancel(); } catch (_) {}
    return res.status(502).send('upstream menolak: ' + upstream.status);
  }

  const type = (upstream.headers.get('content-type') || '').toLowerCase();
  const isPlaylist = type.includes('mpegurl') || /\.m3u8(\?|$)/i.test(u.pathname);
  if (!isPlaylist) {
    res.status(upstream.status === 206 ? 206 : 200);
    res.setHeader('content-type', 'video/mp2t');
    res.setHeader('cache-control', 'no-store');
    res.setHeader('x-content-type-options', 'nosniff');
    for (const h of ['content-length', 'content-range']) {
      const v = upstream.headers.get(h);
      if (v) res.setHeader(h, v);
    }
    if (req.method === 'HEAD') { try { upstream.body && upstream.body.cancel(); } catch (_) {} return res.end(); }
    return pipeSafely(upstream, res);
  }

  const text = await upstream.text();
  const proxify = (uri) => {
    const abs = new URL(uri, u).toString();
    return `/api/hls?id=${encodeURIComponent(id)}&host=${encodeURIComponent(host)}&u=${encodeURIComponent(abs)}`;
  };
  const out = text.split(/\r?\n/).map((line) => {
    if (!line.trim()) return line;
    if (line.startsWith('#')) {
      return line.replace(/URI="([^"]+)"/g, (m, uri) => `URI="${proxify(uri)}"`);
    }
    return proxify(line.trim());
  }).join('\n');

  res.setHeader('content-type', 'application/vnd.apple.mpegurl');
  res.setHeader('cache-control', 'no-store');
  res.status(200).send(out);
});

/** ffmpeg remux of an HLS source to fragmented MP4 on stdout. */
function hlsRemux(meta) {
  const args = [
    '-hide_banner', '-loglevel', 'error',
    '-user_agent', UA,
    '-headers', `Referer: ${meta.host}/\r\n`,
    '-i', meta.source,
    '-c', 'copy', '-bsf:a', 'aac_adtstoasc',
    '-movflags', 'frag_keyframe+empty_moov',
    '-f', 'mp4', 'pipe:1',
  ];
  const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'ignore'] });
  proc.on('error', () => {});
  return proc;
}

function hlsToResponse(meta, res, name) {
  res.setHeader('content-type', 'video/mp4');
  res.setHeader('content-disposition', `attachment; filename="${name}"; filename*=UTF-8''${encodeURIComponent(name)}`);
  res.setHeader('cache-control', 'no-store');
  const proc = hlsRemux(meta);
  const kill = () => { try { proc.kill('SIGKILL'); } catch (_) {} };
  res.on('close', kill);
  proc.stdout.on('data', (chunk) => { if (!res.writableEnded) res.write(chunk); });
  proc.stdout.on('end', () => { if (!res.writableEnded) res.end(); });
  proc.on('close', (code) => {
    if (code !== 0 && !res.writableEnded) res.end();
  });
}

app.get('/api/stream', async (req, res) => {
  const id = String(req.query.id || '').replace(/[^A-Za-z0-9]/g, '');
  const download = req.query.dl === '1';
  let host;
  try { host = hostParam(req); } catch (e) { return res.status(400).send(e.message); }
  if (!id) return res.status(400).send('id wajib');

  let meta;
  try {
    // `r` is a cache-buster for the BROWSER only (a retried <video> must not
    // reuse a dead response). It must never trigger a fresh scrape by itself:
    // three rapid scrapes of the share page is how the retry loop used to get
    // itself rate-limited and turn one blip into "video gagal dimuat".
    meta = await resolve(id, { host });
  } catch (err) {
    return res.status(502).send('gagal resolve: ' + err.message);
  }

  const base = (meta.title || id).replace(/\.mp4$/i, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120);
  if (meta.hls) {
    if (req.method === 'HEAD') return res.status(200).end();
    return hlsToResponse(meta, res, base + '.mp4');
  }
  const name = base + '.mp4';
  const range = req.headers.range;

  let upstream = await openUpstreamWithRetry(meta, range);

  if (!upstream) return res.status(502).send('upstream tidak merespons');

  if (!upstream.ok && upstream.status !== 206) {
    try { upstream.body && upstream.body.cancel(); } catch (_) {}
    return res.status(502).send(`upstream menolak: ${upstream.status}`);
  }

  // The CDN occasionally answers with an HTML challenge/error page and a 200.
  // Passing that through as video/mp4 is what produced "mimetype tidak sesuai".
  const upstreamType = (upstream.headers.get('content-type') || '').toLowerCase();
  const looksVideo = upstreamType.startsWith('video/') || upstreamType === 'application/octet-stream' || upstreamType === '';
  if (!looksVideo) {
    try { upstream.body && upstream.body.cancel(); } catch (_) {}
    return res.status(502).send('upstream mengirim halaman, bukan video');
  }

  res.status(upstream.status === 206 ? 206 : 200);
  res.setHeader('content-type', upstreamType.startsWith('video/') ? upstreamType : 'video/mp4');
  res.setHeader('accept-ranges', 'bytes');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  for (const h of ['content-length', 'content-range']) {
    const v = upstream.headers.get(h);
    if (v) res.setHeader(h, v);
  }
  res.setHeader(
    'content-disposition',
    `${download ? 'attachment' : 'inline'}; filename="${name}"; filename*=UTF-8''${encodeURIComponent(name)}`
  );

  // HEAD: headers are the whole answer, there is no body to send.
  if (req.method === 'HEAD') {
    try { upstream.body && upstream.body.cancel(); } catch (_) {}
    return res.end();
  }

  pipeSafely(upstream, res);
});

/** Zip a batch of files from the same folder. */
app.get('/api/zip', async (req, res) => {
  const ids = String(req.query.ids || '')
    .split(',')
    .map((s) => s.replace(/[^A-Za-z0-9]/g, ''))
    .filter(Boolean)
    .slice(0, 40);

  if (!ids.length) return res.status(400).send('ids kosong');

  let host;
  try { host = hostParam(req); } catch (e) { return res.status(400).send(e.message); }

  let metas;
  try {
    metas = await Promise.all(ids.map((id) => resolve(id, { host })));
  } catch (err) {
    return res.status(502).send('gagal resolve: ' + err.message);
  }

  const zipName = `grab-${ids[0]}.zip`;
  res.setHeader('content-type', 'application/zip');
  res.setHeader('content-disposition', `attachment; filename="${zipName}"`);

  const archive = archiver('zip', { store: true });
  archive.on('warning', () => {});
  archive.on('error', () => { try { res.end(); } catch (_) {} });
  archive.pipe(res);

  for (const meta of metas) {
    try {
      const name = (meta.title || meta.id).replace(/\.mp4$/i, '').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120) + '.mp4';
      if (meta.hls) {
        // remux to mp4 so the zip still holds playable files
        const proc = hlsRemux(meta);
        proc.stdout.on('error', () => {});
        archive.append(proc.stdout, { name });
        continue;
      }
      const upstream = await fetch(meta.source, { headers: { 'user-agent': UA, referer: (meta.host || DEFAULT_HOST) + '/' } });
      if (!upstream.ok || !upstream.body) continue;
      const nodeStream = Readable.fromWeb(upstream.body);
      // an upstream socket error inside a zip must not escape into the process
      nodeStream.on('error', () => { try { nodeStream.destroy(); } catch (_) {} });
      archive.append(nodeStream, { name });
    } catch (_) { /* skip broken item */ }
  }
  archive.finalize();
});

app.get('/health', (_req, res) => res.json({ ok: true, uptime: process.uptime() }));

app.use((err, req, res, next) => {
  console.error('[api]', req.method, req.originalUrl, '->', err.message);
  if (res.headersSent) return res.destroy();
  res.status(err.status || 500).json({ ok: false, error: err.message });
});

process.on('unhandledRejection', (e) => console.error('unhandledRejection', e));
process.on('uncaughtException', (e) => console.error('uncaughtException', e));

app.listen(PORT, () => {
  console.log(`detik.watch downloader jalan di http://127.0.0.1:${PORT}`);
});

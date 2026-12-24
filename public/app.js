const $ = (sel, root = document) => root.querySelector(sel);

const elView = $('#view');
const elStatus = $('#status');
const elStatusText = $('#status-text');
const elError = $('#error');
const elErrorText = $('#error-text');
const form = $('#grab-form');
const input = $('#url');
const btn = $('#grab-btn');

const tplFile = $('#tpl-file');
const tplFolder = $('#tpl-folder');

let busy = false;

/* ---------- helpers ---------- */

function humanSize(bytes) {
  if (!bytes || Number.isNaN(bytes)) return '-';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(n >= 100 || i === 0 ? 0 : 1)} ${units[i]}`;
}

function setStatus(text) {
  if (!text) { elStatus.hidden = true; return; }
  elStatusText.textContent = text;
  elStatus.hidden = false;
}

function setError(msg) {
  elError.hidden = false;
  elErrorText.textContent = msg;
  elView.hidden = true;
  elView.replaceChildren();
}

function clearError() { elError.hidden = true; }

let statusTimer = null;

function lockUi(locked, text) {
  busy = locked;
  btn.disabled = locked;
  btn.textContent = locked ? 'Memuat…' : 'Ambil video';

  clearInterval(statusTimer);
  if (!locked) { setStatus(''); return; }

  const started = Date.now();
  const paint = () => {
    const secs = Math.floor((Date.now() - started) / 1000);
    setStatus(secs >= 1 ? `${text} (${secs}s)` : text);
  };
  paint();
  statusTimer = setInterval(paint, 1000);
}

/* ---------- network ---------- */

async function api(path) {
  const res = await fetch(path, { headers: { accept: 'application/json' } });
  let data;
  try { data = await res.json(); } catch (_) { data = { ok: false, error: `HTTP ${res.status}` }; }
  if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function probeSize(id, host) {
  const url = `/api/stream?id=${encodeURIComponent(id)}${host ? `&host=${encodeURIComponent(host)}` : ''}`;
  try {
    const res = await fetch(url, { method: 'HEAD' });
    const len = Number(res.headers.get('content-length') || 0);
    if (len) return len;
  } catch (_) { /* fall through to range probe */ }
  try {
    // HEAD can come back without a length; a 1-byte range always reports the total.
    const res = await fetch(url, { headers: { range: 'bytes=0-0' } });
    const cr = res.headers.get('content-range') || '';
    const total = Number(cr.split('/')[1] || 0);
    if (res.body) res.body.cancel().catch(() => {});
    return total || null;
  } catch (_) { return null; }
}

/* ---------- single file ---------- */

async function showFile(data) {
  const node = tplFile.content.firstElementChild.cloneNode(true);
  const video = $('#player', node);
  const stageOpen = $('.stage-open', node);

  $('#file-id', node).textContent = `/d/${data.id}`;
  $('#file-title', node).textContent = data.title || '(tanpa judul)';

  let host = '-';
  try { host = new URL(data.source).hostname; } catch (_) {}
  $('#file-host', node).textContent = host;

  const dl = $('#file-dl', node);
  const hostQ = data.host ? `&host=${encodeURIComponent(data.host)}` : '';
  dl.href = `/api/stream?id=${encodeURIComponent(data.id)}${hostQ}&dl=1`;

  if (data.thumbnail) video.poster = data.thumbnail;

  // Play only when asked: the upstream page behaves the same way, and it keeps
  // the first paint light on mobile data.
  stageOpen.hidden = false;

  let retries = 0;
  let resumeAt = 0;
  let wantPlay = false;
  let hls = null;

  const destroyHls = () => {
    if (hls) { try { hls.destroy(); } catch (_) {} hls = null; }
  };

  let hlsLoader = null;
  const loadHlsJs = () => {
    if (window.Hls) return Promise.resolve(true);
    if (!hlsLoader) {
      hlsLoader = new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = '/vendor/hls.min.js';
        s.onload = () => resolve(true);
        s.onerror = () => resolve(false);
        document.head.appendChild(s);
      });
    }
    return hlsLoader;
  };

  const hlsSrc = (attempt) =>
    `/api/hls?id=${encodeURIComponent(data.id)}${hostQ}${attempt ? `&r=${attempt}` : ''}`;

  /**
   * A <video> that receives an HTML error page reports it as "No video with
   * supported format and MIME type found", which tells the viewer nothing and
   * cannot be recovered from inside the element. Check the response is really
   * a video (one byte is enough) before handing the URL over.
   */
  const looksPlayable = async (url) => {
    try {
      const r = await fetch(url, { headers: { range: 'bytes=0-1' } });
      const type = (r.headers.get('content-type') || '').toLowerCase();
      try { r.body && r.body.cancel(); } catch (_) {}
      return r.ok || r.status === 206 ? type.startsWith('video/') || type === 'application/octet-stream' : false;
    } catch (_) {
      return false;
    }
  };

  const attachVerified = async (attempt = 0) => {
    if (data.hls) {
      const okScript = await loadHlsJs();
      if (!okScript) return false;
      if (window.Hls && window.Hls.isSupported()) {
        destroyHls();
        const src = hlsSrc(attempt);
        hls = new window.Hls({ startPosition: resumeAt > 0.5 ? resumeAt : -1 });
        hls.on(window.Hls.Events.ERROR, (_evt, d) => { if (d && d.fatal) retry(); });
        hls.loadSource(src);
        hls.attachMedia(video);
        return true;
      }
      // Safari plays HLS natively
      video.src = hlsSrc(attempt);
      video.load();
      return true;
    }

    const qs = `?id=${encodeURIComponent(data.id)}${hostQ}${attempt ? `&r=${attempt}` : ''}`;
    const url = `/api/stream${qs}`;
    const ok = await looksPlayable(url);
    if (!ok && attempt < 3) {
      await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
      return attachVerified(attempt + 1);
    }
    if (!ok) return false;
    video.src = url;
    video.load();
    return true;
  };

  const retry = () => {
    if (retries >= 3) {
      stageOpen.hidden = false;
      stageOpen.textContent = 'Video gagal dimuat. Coba lagi';
      return;
    }
    retries += 1;
    const wait = 400 * retries;
    stageOpen.hidden = false;
    stageOpen.textContent = `Menyambung ulang (${retries}/3)…`;
    setTimeout(async () => {
      const ok = await attachVerified(retries);
      if (!ok) {
        stageOpen.hidden = false;
        stageOpen.textContent = retries >= 3 ? 'Video gagal dimuat. Coba lagi' : `Menyambung ulang (${retries}/3)…`;
        if (retries < 3) retry();
        return;
      }
      stageOpen.hidden = true;
      video.play().catch(() => {});
    }, wait);
  };

  stageOpen.addEventListener('click', async (e) => {
    e.preventDefault();
    retries = 0;
    stageOpen.disabled = true;
    const ok = await attachVerified(0);
    stageOpen.disabled = false;
    if (!ok) {
      stageOpen.hidden = false;
      stageOpen.textContent = 'Video gagal dimuat. Coba lagi';
      return;
    }
    wantPlay = true;
    stageOpen.hidden = true;
    video.play().catch(() => {});
  });

  // Metadata may arrive before play() is granted; nudge once it is ready.
  video.addEventListener('canplay', () => {
    if (wantPlay && video.paused) video.play().catch(() => {});
  });

  video.addEventListener('playing', () => {
    wantPlay = false;
    retries = 0;
    stageOpen.textContent = 'Putar video';
    stageOpen.hidden = true;
  });

  video.addEventListener('loadedmetadata', () => {
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (w && h) $('#file-res', node).textContent = `${w}×${h}`;
    // land back where the viewer was before the drop
    if (resumeAt > 0.5 && Math.abs(video.currentTime - resumeAt) > 1) {
      try { video.currentTime = Math.min(resumeAt, (video.duration || resumeAt) - 0.2); } catch (_) {}
    }
  });

  // A dropped range request is normal (CDN hiccup, expired token, phone waking
  // up). Heal it in place instead of dumping the user back to a dead button.
  // currentTime can already be reset by the time 'error' fires, so remember the
  // last position the player actually reported.
  video.addEventListener('timeupdate', () => {
    if (!video.error && video.currentTime > 0.5) resumeAt = video.currentTime;
  });
  // timeupdate is throttled (~4/s) and can miss a jump right before a failure
  video.addEventListener('seeked', () => {
    if (!video.error && video.currentTime > 0.5) resumeAt = video.currentTime;
  });

  video.addEventListener('error', () => {
    // hls.js reports a fatal error through its own event and owns recovery;
    // a second retry from the element would double-count the attempts.
    if (data.hls && hls) return;
    retry();
  });

  const copyBtn = $('#file-copy', node);
  const note = $('#file-note', node);
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(data.source);
      copyBtn.textContent = 'Tersalin';
      setTimeout(() => { copyBtn.textContent = 'Salin link langsung'; }, 1600);
    } catch (_) {
      note.textContent = 'Clipboard diblokir browser. Link: ' + data.source;
    }
  });

  elView.replaceChildren(node);
  elView.hidden = false;

  const size = data.hls ? null : await probeSize(data.id, data.host);
  $('#file-size', node).textContent = data.hls ? 'streaming' : humanSize(size);
}

/* ---------- folder ---------- */

async function showFolder(data, url) {
  const node = tplFolder.content.firstElementChild.cloneNode(true);
  $('#folder-id', node).textContent = `/f/${data.id}`;
  $('#folder-title', node).textContent = data.title || '(folder tanpa nama)';

  const total = data.items.length;
  $('#folder-count', node).textContent =
    `${total} video di halaman ini` + (data.pages > 1 ? ` · halaman ${data.page} dari ${data.pages}` : '');

  const grid = $('#folder-grid', node);

  data.items.forEach((item) => {
    const li = document.createElement('li');
    li.className = 'card';

    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'card-open';
    open.setAttribute('aria-label', `Putar ${item.title}`);
    if (item.thumbnail) {
      const img = document.createElement('img');
      img.src = item.thumbnail;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.onerror = () => { img.remove(); };
      open.appendChild(img);
    }

    const title = document.createElement('p');
    title.className = 'card-title';
    title.textContent = item.title || item.id;

    const actions = document.createElement('div');
    actions.className = 'card-actions';

    const hostQ = data.host ? `&host=${encodeURIComponent(data.host)}` : '';

    const playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.textContent = 'Putar';
    playBtn.addEventListener('click', () => openFile(item.id, data.host));

    const dl = document.createElement('a');
    dl.href = `/api/stream?id=${encodeURIComponent(item.id)}${hostQ}&dl=1`;
    dl.textContent = 'Unduh';

    actions.append(playBtn, dl);
    li.append(open, title, actions);
    grid.appendChild(li);

    open.addEventListener('click', () => openFile(item.id, data.host));
  });

  const zipBtn = $('#folder-zip', node);
  zipBtn.textContent = `Unduh semua (${total} file, ZIP)`;
  zipBtn.addEventListener('click', () => {
    const ids = data.items.map((i) => i.id).join(',');
    window.location.href = `/api/zip?ids=${encodeURIComponent(ids)}${data.host ? `&host=${encodeURIComponent(data.host)}` : ''}`;
  });

  const pager = $('#folder-pager', node);
  if (data.pages > 1) {
    pager.hidden = false;
    for (let p = 1; p <= data.pages; p++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'page';
      b.textContent = p;
      b.setAttribute('aria-current', p === data.page ? 'true' : 'false');
      b.addEventListener('click', () => load(withPage(url, p)));
      pager.appendChild(b);
    }
  }

  elView.replaceChildren(node);
  elView.hidden = false;
}

function withPage(url, page) {
  try {
    const u = new URL(url);
    u.searchParams.set('page', String(page));
    return u.toString();
  } catch (_) { return url; }
}

/* ---------- flow ---------- */

async function openFile(id, host) {
  if (busy) return;
  lockUi(true, 'Menyiapkan player…');
  clearError();
  try {
    const link = host ? `${host}/d/${id}` : id;
    const data = await api(`/api/resolve?url=${encodeURIComponent(link)}`);
    await showFile(data);
    input.value = data.pageUrl;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    setError(err.message);
  } finally {
    lockUi(false);
  }
}

async function load(rawUrl) {
  if (busy) return;
  const url = String(rawUrl || '').trim();
  if (!url) return;

  lockUi(true, 'Membaca halaman…');
  clearError();
  elView.hidden = true;

  try {
    const data = await api(`/api/resolve?url=${encodeURIComponent(url)}`);
    if (data.kind === 'folder') {
      await showFolder(data, url);
    } else {
      await showFile(data);
    }
    input.value = url;
    const next = new URL(window.location.href);
    next.searchParams.set('url', url);
    window.history.replaceState({}, '', next);
  } catch (err) {
    setError(err.message);
  } finally {
    lockUi(false);
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  load(input.value);
});

const initial = new URL(window.location.href).searchParams.get('url');
if (initial) {
  input.value = initial;
  load(initial);
}

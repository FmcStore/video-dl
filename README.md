# video-dl

Downloader + pemutar untuk link share video. Tempel link, video langsung bisa diputar di halaman sendiri atau diunduh sebagai MP4. Link folder (`/f/`) otomatis jadi daftar, lengkap dengan unduh massal dalam satu ZIP.

Live: https://grab.marxg.us.ci

## Stack

Node 22 + Express + vanilla JS (tanpa build step). Dipilih karena inti kerjanya cuma tiga hal: fetch HTML upstream, parsing, lalu proxy byte-range ke browser. Nggak ada state yang perlu di-render di server, jadi Next.js/React cuma nambah build + cold start tanpa manfaat.

- `server.js` - resolver multi-host + proxy stream/zip + proxy HLS
- `public/` - `index.html`, `style.css`, `app.js`
- `public/vendor/hls.min.js` - hls.js 1.5.17 (di-vendor biar nggak tergantung CDN pihak ketiga)
- `test/` - probe API, click-through headless, cek kontras

## Host apa saja

Host nggak di-hardcode. Diambil dari link yang lo tempel:

```
https://<host>/d/<id>   -> satu file
https://<host>/f/<id>   -> folder
```

Yang divalidasi cuma bentuk host-nya (bukan allowlist domain), lalu host itu dibawa terus ke resolve, stream, unduh, ZIP, dan cache (`host|id`). Jadi kalau situsnya pindah domain, tinggal tempel link barunya.

## Rantai resolusi

Ada dua bentuk sumber yang ditangani:

**1. MP4 progresif** (contoh: detik.watch dulu)

```
GET /d/<id>                          -> token player (/ip129jk?id=..&t=..)
GET  /ip129jk?id=..&t=..             -> playerPath (stream.php?bucket=..&t=..)
GET  /stream.php?bucket=..&t=..      -> <source src="https://mp4-0x.overfetch.video/...">
```

**2. HLS** (contoh: serverhoss.com)

```
... hop yang sama ...                -> <source src="https://hls-01.overfetch.video/.../master.m3u8">
master.m3u8                          -> 480p/index.m3u8, 720p/index.m3u8
variant m3u8                         -> segment_00000.ts, ...
```

URL CDN dilindungi hotlink: wajib kirim `Referer: https://<host>/`, kalau tidak dapat 403. Signed URL-nya juga punya masa berlaku, jadi resolver menyimpan cache 20 menit dan otomatis resolve ulang sekali kalau upstream balas 403/410.

Untuk HLS:

- **Putar di halaman**: hls.js di-load lazy, playlist + tiap segmen diproksi lewat `/api/hls` (relatif URL di-rewrite ke proxy kita, host dibatasi ke CDN turunan dari resolver supaya bukan open proxy).
- **Unduh / ZIP**: ffmpeg remux `-c copy -bsf:a aac_adtstoasc -movflags frag_keyframe+empty_moov -f mp4` ke pipe, jadi hasilnya tetap `.mp4` yang bisa diputar, bukan `.ts`.

## Endpoint

| Endpoint | Fungsi |
|---|---|
| `GET /api/resolve?url=<link\|id>[&page=N]` | metadata file atau isi folder |
| `GET /api/stream?id=<id>&host=<host>[&dl=1]` | proxy MP4, dukung `Range` (seek); untuk HLS dialirkan hasil remux; `dl=1` = attachment |
| `GET /api/hls?id=<id>&host=<host>&u=<url>` | proxy playlist / segmen HLS (rewrite URI relatif) |
| `GET /api/zip?ids=a,b,c&host=<host>` | zip streaming beberapa file (HLS di-remux dulu) |
| `GET /health` | cek hidup |

## Jalankan

```bash
npm install
PORT=8096 node server.js
```

Atau sebagai service:

```bash
systemctl --user restart detikwatch   # port 8096
journalctl --user -u detikwatch -f
```

Tunnel: `grab.marxg.us.ci` -> `http://localhost:8096` (named tunnel cloudflared).

## Catatan

- Ukuran file diambil dari `Content-Length` upstream (fallback `Content-Range`), resolusi dari metadata `<video>`. Untuk HLS ukuran tidak dihitung di awal (tampil `streaming`). Nggak ada angka karangan.
- Folder lebih dari satu halaman: `?page=N` diteruskan ke upstream, pager di UI memanggil ulang resolver.
- Retry browser (`&r=N`) cuma cache-buster; retry CDN hop dilakukan di server (3 kali, backoff) + single-flight `resolve()` supaya request paralel dari player nggak memicu scrape berkali-kali.

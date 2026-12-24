const base = 'http://127.0.0.1:8096';
const target = process.argv[2] || '/api/resolve?url=' + encodeURIComponent('https://detik.watch/d/nxkazqpddflc');

(async () => {
  const res = await fetch(base + target);
  const text = await res.text();
  console.log('STATUS', res.status);
  console.log(text.slice(0, 4000));
})();

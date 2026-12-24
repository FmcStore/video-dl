function lin(c) {
  c /= 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
function lum(hex) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function ratio(a, b) {
  const la = lum(a), lb = lum(b);
  const hi = Math.max(la, lb), lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

const pairs = [
  ['muted (96959e) on bg 0a0a0c', '#96959e', '#0a0a0c'],
  ['muted on surface 131316', '#96959e', '#131316'],
  ['muted-2 OLD 6d6c76 on bg', '#6d6c76', '#0a0a0c'],
  ['muted-2 OLD on surface', '#6d6c76', '#131316'],
  ['muted-2 NEW 8b8b95 on bg', '#8b8b95', '#0a0a0c'],
  ['muted-2 NEW on surface', '#8b8b95', '#131316'],
  ['accent ff5c38 on bg', '#ff5c38', '#0a0a0c'],
  ['accent on surface', '#ff5c38', '#131316'],
  ['btn text 180703 on accent', '#180703', '#ff5c38'],
  ['text f4f3ef on bg', '#f4f3ef', '#0a0a0c'],
  ['card-actions muted on surface', '#96959e', '#131316'],
];

for (const [label, fg, bg] of pairs) {
  const r = ratio(fg, bg);
  console.log(r.toFixed(2).padStart(6), r >= 4.5 ? 'AA ' : (r >= 3 ? 'AA-large' : 'FAIL'), label);
}

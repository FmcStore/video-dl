const fs = require('fs');
const t = fs.readFileSync('/root/.hermes/cache/scratch/shost-folder.html', 'utf8');
const i = t.indexOf('<a href="/d/');
console.log('idx', i);
console.log(t.slice(i, i + 700));
console.log('==== folder chip ====');
const j = t.indexOf('folder-chip');
console.log(t.slice(j - 120, j + 260));

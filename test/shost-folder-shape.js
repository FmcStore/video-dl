const fs = require('fs');
const t = fs.readFileSync('/root/.hermes/cache/scratch/shost-folder.html', 'utf8');
const show = (label, re, span = 260) => {
  const m = re.exec(t);
  console.log('---', label, m ? '' : '(none)');
  if (m) console.log(t.slice(m.index, m.index + span).replace(/\s+/g, ' '));
};
show('h1/drive-title', /<h1/);
show('folder-chip anchor', /<a[^>]*class="folder-chip"/);
show('back-btn', /class="back-btn"/);
show('pager', /page-btn|pagination/);
show('section-title', /section-title/);

const a = require('archiver');
console.log('typeof', typeof a);
console.log('keys', Object.keys(a).slice(0, 12));
console.log('version', require('./node_modules/archiver/package.json').version);
console.log('default', typeof a.default);

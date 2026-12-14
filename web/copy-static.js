const fs = require('fs'); const path = require('path');
const out = path.join(__dirname, '../android/app/src/main/assets/www');
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(path.join(__dirname, 'static'))) fs.copyFileSync(path.join(__dirname, 'static', f), path.join(out, f));
console.log('static copied');

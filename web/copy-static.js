const fs = require('fs'); const path = require('path');
const out = path.join(__dirname, '../android/app/src/main/assets/www');
fs.mkdirSync(out, { recursive: true });
fs.cpSync(path.join(__dirname, 'static'), out, { recursive: true });
console.log('static copied');

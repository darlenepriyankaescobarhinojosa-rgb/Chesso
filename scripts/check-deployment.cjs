const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const config = require('../vercel.json');
const publicDirectory = path.join(root, config.outputDirectory);
for (const name of ['index.html', 'style.css', 'app.js', 'guest-order.js', 'guest-order.css', 'favicon.ico', 'data/ubigeo.js',
  'assets/logo-clean.webp', 'assets/logo-new-original.webp', 'assets/cheese-front-texture.webp', 'assets/cheese-side-rind.webp']) {
  if (!fs.existsSync(path.join(publicDirectory, name))) throw new Error(`Falta el archivo público ${name}`);
}
const forbidden = /^(?:\.|db\.json$|node_modules$)|\.(?:bak|backup|db|dump|sqlite\w*|sql|key|pem|tmp|log)$/i;
function verifyPublicDirectory(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink() || forbidden.test(entry.name)) {
      throw new Error('El directorio público contiene archivos privados, temporales o enlaces simbólicos.');
    }
    if (entry.isDirectory()) verifyPublicDirectory(path.join(directory, entry.name));
  }
}
verifyPublicDirectory(publicDirectory);
console.log('CHEESO: archivos públicos y funciones preparados para Vercel.');

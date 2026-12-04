// Génère les icônes PNG de l'app à partir du SVG (npm run icons)
import sharp from "sharp";
const mark = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" fill="#141519"/>
<g transform="translate(${pad} ${pad}) scale(${(512 - 2 * pad) / 512})">
<circle cx="256" cy="256" r="168" fill="none" stroke="#2c2e39" stroke-width="22"/>
<circle cx="256" cy="256" r="88" fill="none" stroke="#2c2e39" stroke-width="22"/>
<path d="M256 88a168 168 0 0 1 161 214" fill="none" stroke="url(#g)" stroke-width="34" stroke-linecap="round"/>
<circle cx="256" cy="256" r="26" fill="#eeecf5"/></g>
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9d8cff"/><stop offset="1" stop-color="#4d8dff"/></linearGradient></defs></svg>`;
const out = [
  ["public/icons/icon-192.png", 192, 20],
  ["public/icons/icon-512.png", 512, 20],
  ["public/icons/maskable-512.png", 512, 90],
  ["public/icons/apple-touch-icon.png", 180, 40],
];
for (const [file, size, pad] of out) await sharp(Buffer.from(mark(pad))).resize(size, size).png().toFile(file);
console.log("icônes générées");

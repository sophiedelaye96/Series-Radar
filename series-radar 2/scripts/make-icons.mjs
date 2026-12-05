// Génère les icônes PNG de l'app (télé rétro + balayage radar). Lancé automatiquement au déploiement.
import { createRequire } from "node:module";
const sharp = createRequire(import.meta.url)("sharp");

const art = (scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs>
<linearGradient id="vb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9d8cff"/><stop offset="1" stop-color="#4d8dff"/></linearGradient>
<radialGradient id="glow" cx="0.5" cy="0.45" r="0.6"><stop offset="0" stop-color="#2a2350"/><stop offset="1" stop-color="#141519"/></radialGradient>
<linearGradient id="sweep" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9d8cff" stop-opacity="0"/><stop offset="1" stop-color="#9d8cff" stop-opacity="0.75"/></linearGradient>
<clipPath id="scr"><rect x="128" y="200" width="256" height="172" rx="34"/></clipPath>
</defs>
<rect width="512" height="512" fill="url(#glow)"/>
<g transform="translate(256 261) scale(${scale}) translate(-256 -261)">
<path d="M200 118 L256 168 L312 118" fill="none" stroke="#eeecf5" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="96" y="168" width="320" height="236" rx="56" fill="#1b1c22" stroke="#eeecf5" stroke-width="16"/>
<g clip-path="url(#scr)">
<rect x="128" y="200" width="256" height="172" fill="#141519"/>
<circle cx="256" cy="286" r="118" fill="none" stroke="#2c2e39" stroke-width="6"/>
<circle cx="256" cy="286" r="70" fill="none" stroke="#2c2e39" stroke-width="6"/>
<path d="M256 286 L374 286 A118 118 0 0 0 339 202 Z" fill="url(#sweep)"/>
<line x1="256" y1="286" x2="374" y2="286" stroke="url(#vb)" stroke-width="8" stroke-linecap="round"/>
<circle cx="318" cy="244" r="11" fill="#4d8dff"/>
<circle cx="256" cy="286" r="9" fill="#eeecf5"/>
</g>
</g>
</svg>`;

const out = [
  ["public/icons/icon-192.png", 192, 1],
  ["public/icons/icon-512.png", 512, 1],
  ["public/icons/maskable-512.png", 512, 0.78], // zone de sécurité Android
  ["public/icons/apple-touch-icon.png", 180, 1],
];
for (const [file, size, scale] of out) await sharp(Buffer.from(art(scale))).resize(size, size).png().toFile(file);
console.log("icônes générées");

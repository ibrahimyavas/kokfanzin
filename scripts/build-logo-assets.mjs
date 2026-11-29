// components/logo-path.json içindeki logodan public/ altındaki SVG dosyalarını üretir.
// Logo değişirse: node scripts/build-logo-assets.mjs
import { readFileSync, writeFileSync } from "node:fs";

const { viewBox, d } = JSON.parse(readFileSync("components/logo-path.json", "utf8"));
const [, , w, h] = viewBox.split(" ").map(Number);

const KOK = "#2b7b84";
const KREM = "#e6e5e0";
const path = (c) => `<path fill="${c}" fill-rule="evenodd" d="${d}"/>`;

// Favicon: kare turkuaz zemin, ortalanmış krem logo
const side = Math.round(w * 1.22);
const ox = Math.round((side - w) / 2);
const oy = Math.round((side - h) / 2);
writeFileSync(
  "public/icon.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}"><rect width="${side}" height="${side}" fill="${KOK}"/><g transform="translate(${ox} ${oy})">${path(KREM)}</g></svg>\n`,
);
writeFileSync("public/logo.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${path(KOK)}</svg>\n`);
writeFileSync("public/logo-krem.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${path(KREM)}</svg>\n`);
console.log("logo dosyaları üretildi");

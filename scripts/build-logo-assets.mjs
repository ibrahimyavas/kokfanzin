// components/Logo.tsx içindeki yollardan public/ altındaki logo dosyalarını üretir.
// Logo değişirse: node scripts/build-logo-assets.mjs
import { readFileSync, writeFileSync } from "node:fs";

const src = readFileSync("components/Logo.tsx", "utf8").replace(/\r\n/g, "\n");
const get = (name) => {
  const m = src.match(new RegExp(`const ${name} =([\\s\\S]*?);\\n`));
  if (!m) throw new Error(`${name} bulunamadı`);
  return Function(`return (${m[1].trim()})`)();
};
const STEM = get("STEM");
const LIMBS = get("LIMBS");
const O_RING = get("O_RING");

const k = (x, sx, c) => `<g transform="translate(${x} 0) scale(${sx} 1)" fill="${c}"><path d="${STEM}"/><path d="${LIMBS}"/></g>`;
const glyph = (c) =>
  k(0, 1, c) +
  `<path fill="${c}" fill-rule="evenodd" d="${O_RING}"/>` +
  `<circle fill="${c}" cx="180" cy="9" r="8.5"/><circle fill="${c}" cx="205" cy="9" r="8.5"/>` +
  k(262, 1.05, c);

const KOK = "#2b7b84";
const KREM = "#e6e3dd";
writeFileSync("public/icon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-40 -114 460 460"><rect x="-40" y="-114" width="460" height="460" fill="${KOK}"/>${glyph(KREM)}</svg>\n`);
writeFileSync("public/logo.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 232">${glyph(KOK)}</svg>\n`);
writeFileSync("public/logo-krem.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 232">${glyph(KREM)}</svg>\n`);
console.log("logo dosyaları üretildi");

// pdf.js kütüphanesini ve çalışan dosyasını public/ altına kopyalar (PDF okuyucu bunları kullanır)
import { copyFileSync, existsSync } from "node:fs";
const dir = "node_modules/pdfjs-dist/legacy/build";
for (const f of ["pdf.min.mjs", "pdf.worker.min.mjs"]) {
  if (existsSync(`${dir}/${f}`)) copyFileSync(`${dir}/${f}`, `public/${f}`);
}

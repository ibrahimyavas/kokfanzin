/**
 * Kapak görseli olmayan yazılar/sayılar için halı-kilim desenli yer tutucu görseller.
 * Seçim yazının kimliğinden türetilir: aynı yazı her yerde ve her seferinde aynı deseni alır,
 * farklı yazılar farklı desenler alır (6 renk düzeni × 18 kilim motifi + tamgalar × 3 kompozisyon × 2 ölçek).
 */

import KILIM_MOTIFS from "./kilim-motifs.json";

/**
 * Anadolu kilim motifleri — motif tablosundan (Eli Belinde, Koç Boynuzu, Bereket, Saçbağı, Sandıklı,
 * Bukağı, Yıldız, İnsan, Tarak, Muska, Göz, Çengel, Pıtrak, Akrep, Hayat Ağacı) potrace ile izlendi.
 * Her biri 24×24 kutuya ortalanmış tek bir dolgu yolu (evenodd). Ad ve anlamı ile birlikte.
 */
export const MOTIF_PATHS: Record<string, { name: string; meaning: string; d: string }> = KILIM_MOTIFS;

/**
 * Oğuz boy tamgaları — 24×24 ızgarada çizgi (stroke) olarak.
 * Yalnızca biçiminden emin olunanlar eklenir; yeni tamga eklemek için buraya bir satır yeterli,
 * desen üreticisi listedeki her tamgayı kendiliğinden kullanır.
 * Kaynak: Kaşgarlı Mahmud, Divanü Lügati't-Türk'teki boy tamgaları tablosu.
 */
export const TAMGAS: Record<string, { name: string; d: string }> = {
  // Kayı: iki yan çizgi arasında yukarı açılan bir "Y"
  kayi: { name: "Kayı", d: "M3 3 V21 M21 3 V21 M12 21 V13 M12 13 L8 5 M12 13 L16 5" },
};

/** Sitenin renkleri: zemin, motif, vurgu */
export const PALETTES = [
  { bg: "#2b7b84", fg: "#f3efe3", accent: "#2b2b2b" },
  { bg: "#2b2b2b", fg: "#2b7b84", accent: "#f3efe3" },
  { bg: "#f3efe3", fg: "#2b7b84", accent: "#2b2b2b" },
  { bg: "#1f5c63", fg: "#7fb3b8", accent: "#f3efe3" },
  { bg: "#2b2b2b", fg: "#e7e2d3", accent: "#7fb3b8" },
  { bg: "#e7e2d3", fg: "#2b2b2b", accent: "#2b7b84" },
] as const;

export const LAYOUTS = ["grid", "medallion", "lattice"] as const;

export type KilimVariant = {
  key: string;
  palette: (typeof PALETTES)[number];
  /** Desende tekrar eden işaret: halı motifi ya da "tamga:<ad>" */
  motif: string;
  layout: (typeof LAYOUTS)[number];
  scale: 1 | 2;
  /** Köşede mühür gibi duran tek büyük tamga (yoksa null) */
  seal: string | null;
};

export const isTamga = (motif: string) => motif.startsWith("tamga:");
export const tamgaOf = (motif: string) => TAMGAS[motif.slice("tamga:".length)];

/** FNV-1a: kısa, kararlı metin özeti */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function kilimVariant(seed: string): KilimVariant {
  const h = hash(seed);
  const tamgas = Object.keys(TAMGAS).map((t) => `tamga:${t}`);
  const motifs = [...Object.keys(MOTIF_PATHS), ...tamgas];
  const palette = PALETTES[h % PALETTES.length];
  const motif = motifs[Math.floor(h / 7) % motifs.length];
  const layout = LAYOUTS[Math.floor(h / 53) % LAYOUTS.length];
  const scale = (Math.floor(h / 211) % 2 ? 2 : 1) as 1 | 2;
  // Yaklaşık her üç görselden birinde köşede tamga mührü; desen zaten tamgaysa mühür eklenmez
  const seal = tamgas.length && !isTamga(motif) && Math.floor(h / 997) % 3 === 0 ? tamgas[Math.floor(h / 4999) % tamgas.length] : null;
  return { key: `ka${h.toString(36)}`, palette, motif, layout, scale, seal };
}

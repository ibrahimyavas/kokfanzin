/**
 * Kapak görseli olmayan yazılar/sayılar için halı-kilim desenli yer tutucu görseller.
 * Seçim yazının kimliğinden türetilir: aynı yazı her yerde ve her seferinde aynı deseni alır,
 * farklı yazılar farklı desenler alır (6 renk düzeni × 6 motif × 3 kompozisyon × 2 ölçek = 216 çeşit).
 */

/** Motiflerin 24×24 ızgaradaki yolları (components/motifs ile aynı çizimler) */
export const MOTIF_PATHS: Record<string, { d: string; evenodd?: boolean }[]> = {
  elibelinde: [
    { d: "M12 1 L15 4 L12 7 L9 4 Z" },
    { d: "M11 7 H13 V10 H17 V8 H19 V12 H13 V13 L18 18 V22 H16 V19 L12 15 L8 19 V22 H6 V18 L11 13 V12 H5 V8 H7 V10 H11 Z" },
  ],
  kocboynuzu: [{ d: "M11 22 V12 H4 V4 H10 V8 H8 V6 H6 V10 H11 V2 H13 V10 H18 V6 H16 V8 H14 V4 H20 V12 H13 V22 Z" }],
  goz: [
    { d: "M12 1 L23 12 L12 23 L1 12 Z M12 5 L5 12 L12 19 L19 12 Z", evenodd: true },
    { d: "M12 9 L15 12 L12 15 L9 12 Z" },
  ],
  yildiz: [{ d: "M12 0 L14.5 6 L20.5 3.5 L18 9.5 L24 12 L18 14.5 L20.5 20.5 L14.5 18 L12 24 L9.5 18 L3.5 20.5 L6 14.5 L0 12 L6 9.5 L3.5 3.5 L9.5 6 Z" }],
  bereket: [
    { d: "M12 3 L21 12 L12 21 L3 12 Z M12 8 L8 12 L12 16 L16 12 Z", evenodd: true },
    { d: "M11 0 H13 V3 H11 Z M11 21 H13 V24 H11 Z M0 11 H3 V13 H0 Z M21 11 H24 V13 H21 Z" },
  ],
  muska: [
    { d: "M12 2 L22 22 H2 Z M12 9 L7 19 H17 Z", evenodd: true },
    { d: "M11 0 H13 V2 H11 Z" },
  ],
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
  motif: keyof typeof MOTIF_PATHS;
  layout: (typeof LAYOUTS)[number];
  scale: 1 | 2;
};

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
  const motifs = Object.keys(MOTIF_PATHS);
  const palette = PALETTES[h % PALETTES.length];
  const motif = motifs[Math.floor(h / 7) % motifs.length];
  const layout = LAYOUTS[Math.floor(h / 53) % LAYOUTS.length];
  const scale = (Math.floor(h / 211) % 2 ? 2 : 1) as 1 | 2;
  return { key: `ka${h.toString(36)}`, palette, motif, layout, scale };
}

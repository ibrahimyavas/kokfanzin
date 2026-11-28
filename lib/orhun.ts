/**
 * Orhun (Göktürk) yazıtlarından sözler. Metinler Unicode "Old Turkic" bloğunda (U+10C00–U+10C4F),
 * sağdan sola yazılır. Sözcük ayıracı olarak iki nokta (⁚) kullanılır.
 * `latin` ve `tr` yalnızca erişilebilirlik (ekran okuyucu) ve başlık ipucu içindir.
 */
export type OrhunSaying = { orhun: string; latin: string; tr: string; source: string };

const SEP = "⁚";
const j = (...words: string[]) => words.join(SEP);

export const ORHUN_SAYINGS: OrhunSaying[] = [
  {
    orhun: j("𐰇𐰔𐰀", "𐰚𐰇𐰚", "𐱅𐰭𐰼𐰃", "𐰀𐰽𐰺𐰀", "𐰖𐰍𐰔", "𐰘𐰼", "𐰶𐰞𐰣𐱃𐰸𐰑𐰀"),
    latin: "Üze kök teŋri asra yagız yer kılıntukda",
    tr: "Üstte mavi gök, altta yağız yer yaratıldığında",
    source: "Kül Tigin Yazıtı, Doğu 1",
  },
  {
    orhun: j("𐱅𐰭𐰼𐰃", "𐰖𐰺𐰞𐰴𐰑𐰸", "𐰇𐰲𐰇𐰤"),
    latin: "Teŋri yarlıkaduk üçün",
    tr: "Tanrı buyurduğu için",
    source: "Kül Tigin Yazıtı",
  },
  {
    orhun: j("𐱅𐰇𐰼𐰜", "𐰉𐰆𐰑𐰣", "𐰇𐰜𐰤"),
    latin: "Türük bodun, ökün!",
    tr: "Ey Türk milleti, kendine gel!",
    source: "Kül Tigin Yazıtı, Doğu 22",
  },
  {
    orhun: j("𐰋𐰭𐰏𐰇", "𐱃𐱁", "𐱃𐰸𐰃𐱃𐰑𐰢"),
    latin: "Beŋgü taš tokıtdım",
    tr: "Ebedî taşı diktirdim",
    source: "Kül Tigin Yazıtı",
  },
  {
    orhun: j("𐰇𐱅𐰜𐰤", "𐰖𐰃𐱁", "𐰆𐰞𐰺𐰽𐰺", "𐰋𐰭𐰏𐰇", "𐰃𐰠", "𐱃𐱃𐰀", "𐰆𐰞𐰺𐱃𐰲𐰃", "𐰽𐰤"),
    latin: "Ötüken yış olursar beŋgü il tuta olurtačı sen",
    tr: "Ötüken ormanında oturursan ebedî devlet tutacaksın",
    source: "Kül Tigin Yazıtı, Güney 8",
  },
];

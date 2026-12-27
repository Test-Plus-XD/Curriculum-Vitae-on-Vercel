/// What the head says. Its word stands in giant letters before its mouth, and again on the sign beside the sun. Tristan Tzara made poems by drawing words
/// from a bag, so chance picks one for each visit, and never the same twice running.

export interface Saying {
  word: string;
  // What follows it: on the sign, and in an upright window below the word.
  then: string;
}

// The sayings for a page in English or in Chinese. `year` is the present one, for those that carry a date.
export function sayingsFor(chinese: boolean, year: string): readonly Saying[] {
  return [
    // Merz, the word that Kurt Schwitters tore out of "Kommerzbank" and gave to all his work, in Lissitzky's letters.
    { word: 'МЕРЦ', then: year },
    // Dada, which is also "yes, yes" in Russian.
    { word: 'ДАДА', then: 'ДА!ДА!' },
    // "Launch", for what comes next. It is also what the Start button of a Russian Windows says.
    { word: 'ПУСК', then: '3·2·1' },
    ...(chinese
      ? [
          // "To work!", as Hong Kong says it, and Dada again, which sounds like hoofs.
          { word: '開工', then: year },
          { word: '達達', then: '主義' },
        ]
      : [
          // "Code", and the letters that Raoul Hausmann, who made the first of these heads, had before his own mouth in a self-portrait.
          { word: 'КОД', then: year },
          { word: 'ABCD', then: year },
        ]),
  ];
}

// Draws one of so many lots: any but the last one, if that is known. `chance` lies between 0 and 1.
export function drawLot(count: number, last: number, chance: number): number {
  const known = last >= 0 && last < count;
  const lot = Math.floor(chance * (known ? count - 1 : count));
  return known && lot >= last ? lot + 1 : lot;
}

// Under this name the browser keeps which saying it had last.
const LAST = 'opening-saying';

// The saying for this visit. An address with `?intro=1&word=2` asks for the second one.
export function pickSaying(chinese: boolean, year: string): Saying {
  const sayings = sayingsFor(chinese, year);
  const asked = Number(new URLSearchParams(window.location.search).get('word'));
  if (sayings[asked - 1]) return sayings[asked - 1];
  // A browser that keeps nothing simply does not know the last one.
  let last = -1;
  try {
    last = Number(window.localStorage.getItem(LAST) ?? -1);
  } catch {}
  const lot = drawLot(sayings.length, last, Math.random());
  try {
    window.localStorage.setItem(LAST, String(lot));
  } catch {}
  return sayings[lot];
}

/// Case-study titles run from one word to six, in two languages, and each is set as large as the page allows. The size is
/// worked out here, on the server, from the shape of the words, so nothing has to be measured (or jump) in the browser.

// Rough widths in the headline face, where a lower-case letter is 1: enough to choose line breaks and a size that fits.
function unitsOf(character: string): number {
  if (/[\u2e80-\u9fff\uff00-\uffef]/.test(character)) return 2.1;
  if (/[iljtfr.,:'’·!|]/.test(character)) return 0.72;
  if (/[MW]/.test(character)) return 1.75;
  if (/[A-ZØm@w]/.test(character)) return 1.4;
  if (/\s/.test(character)) return 0.5;
  return 1;
}

const widthOf = (text: string) => [...text].reduce((sum, character) => sum + unitsOf(character), 0);

// The pieces a line may break between: whole words, a pair of Chinese characters that stands alone, and otherwise every Chinese
// character by itself. The headline is split in the same way when it is drawn (see `segmentText`).
function pieces(title: string): string[] {
  return title.match(/(?<![\u3400-\u9fff])[\u3400-\u9fff]{2}(?![\u3400-\u9fff])|[\u2e80-\u9fff\uff00-\uffef]|[^\s\u2e80-\u9fff\uff00-\uffef]+|\s+/g) ?? [];
}

// The widest line when the title is broken as evenly as possible into at most this many lines.
export function widestLine(title: string, lines: number): number {
  const parts = pieces(title).map((text) => ({ blank: !text.trim(), width: widthOf(text) }));
  const fits = (limit: number) => {
    let used = 1;
    let line = 0;
    for (const { blank, width } of parts) {
      if (width > limit) return false;
      if (line + width > limit && !blank) {
        used += 1;
        line = width;
      } else if (!blank || line > 0) {
        line += width;
      }
    }
    return used <= lines;
  };
  // The answer is always the width of some run of pieces, so stepping finely from the longest piece finds it.
  const longest = Math.max(...parts.map((part) => part.width), 1);
  const whole = parts.reduce((sum, part) => sum + part.width, 0);
  for (let limit = longest; limit < whole; limit += 0.1) if (fits(limit)) return limit;
  return Math.max(longest, whole);
}

// One unit is about this much of the type size, with a little to spare so the longest line never touches the edge.
export const UNIT = 0.52;

// The width of the widest line, in units, for the largest type that fits a box: `width` by `height` in pixels, and no larger
// than `largest`. The style sheet turns it back into a size with `100cqw / (units * UNIT)`.
export function fitTitle(title: string, box: { width: number; height: number; largest: number }): number {
  let best = { size: 0, units: widthOf(title) };
  for (let lines = 1; lines <= 6; lines += 1) {
    const units = widestLine(title, lines);
    const size = Math.min(box.largest, box.width / (units * UNIT));
    if (size * lines * 0.86 <= box.height && size > best.size + 1) best = { size, units };
  }
  return Math.round(best.units * 100) / 100;
}

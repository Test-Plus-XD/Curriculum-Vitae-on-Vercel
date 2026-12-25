/// A small writer for plain Markdown. A page is a list of blocks with one blank line between them. A block is finished text,
/// except for a heading, which keeps its level apart from its words: the one-file edition sets every page a level deeper, and
/// looking for hash signs afterwards would also catch the comments inside code samples.

// A heading that has not been written out yet.
export interface Heading {
  level: number;
  text: string;
}

// One block of a page.
export type Block = Heading | string;

// A page before it is written out. `what` is the sentence that tells a reader what the page is.
export interface PlainPage {
  title: string;
  what: string;
  body: Block[];
}

// Makes one line of prose safe to print as Markdown. Only the marks that Markdown would act on are escaped, so that the raw text
// stays easy to read: an asterisk between two spaces and an underscore inside a word mean nothing, and are left alone. The last three
// rules are for marks that only count at the start of a line, or at the end of a heading.
export function escapeText(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\\`[\]<~]/g, '\\$&')
    .replace(/(?<=\S)\*|\*(?=\S)/g, '\\*')
    .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '\\_')
    .replace(/&(?=#?[a-z0-9]+;)/gi, '\\&')
    .replace(/^(?:>|(?:#{1,6}|[-+*]+)(?=\s|$))/, '\\$&')
    .replace(/^(\d{1,9})([.)])(?=\s|$)/, '$1\\$2')
    .replace(/(?<= )#+$/, '\\$&');
}

// A link. Spaces and brackets in the address are percent-encoded, because either would end it early.
export function link(text: string, address: string): string {
  const safe = address.replace(/[ ()<>]/g, (mark) => `%${mark.charCodeAt(0).toString(16).toUpperCase()}`);
  return `[${escapeText(text)}](${safe})`;
}

// A picture, with its description for readers who cannot see it.
export function image(description: string, address: string): string {
  return `!${link(description, address)}`;
}

// A bulleted list, or nothing when there are no items.
export function list(items: string[]): Block[] {
  return items.length > 0 ? [items.map((item) => `- ${item}`).join('\n')] : [];
}

// A numbered list, or nothing when there are no items. A second line inside an item is indented so that it stays in the item.
export function steps(items: string[]): Block[] {
  const lines = items.map((item, index) => {
    const marker = `${index + 1}. `;
    return marker + item.replace(/\n/g, `\n${' '.repeat(marker.length)}`);
  });
  return lines.length > 0 ? [lines.join('\n')] : [];
}

// A code sample, unchanged except for Windows line endings and empty lines at the end. The fence is always longer than any run of
// backticks in the code, so nothing inside can close it.
export function fence(code: string, language: string): string {
  const longest = Math.max(2, ...Array.from(code.matchAll(/`+/g), (run) => run[0].length));
  const marks = '`'.repeat(longest + 1);
  return `${marks}${language}\n${code.replace(/\r\n?/g, '\n').trimEnd()}\n${marks}`;
}

// A section under its heading, or nothing at all when it has no content, so that no page carries an empty heading.
export function section(text: string, content: Block[], level = 2): Block[] {
  return content.length > 0 ? [{ level, text }, ...content] : [];
}

// Writes the blocks out as one text. `deeper` pushes every heading down by that many levels.
export function write(blocks: Block[], deeper = 0): string {
  const written = blocks.map((block) => (typeof block === 'string' ? block : `${'#'.repeat(block.level + deeper)} ${block.text}`));
  return `${written.join('\n\n')}\n`;
}

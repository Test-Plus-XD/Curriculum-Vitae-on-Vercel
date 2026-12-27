/// The name as it is pasted together from cut-out letters, on the landing poster and in the opening. Both take the same scraps, because the one opens
/// onto the other. The family name comes first, as it does in Hong Kong, and is the largest part of it.

export interface NameStrip {
  text: string;
  // How wide its letters are in their own type size (measured), which sets how large they can be.
  fit: number;
  // Which papers and faces they are cut from.
  seed: number;
  // How many letters at its beginning are the family name.
  lead: number;
}

// How much larger the family name is than what stands beside it.
export const LEAD = 1.3;

// Three strips for the English pages, one under the other or side by side: the family name, the given names and the chosen one.
const FAMILY: NameStrip = { text: 'NG', fit: 2, seed: 17419, lead: 2 };
const GIVEN: NameStrip = { text: 'YU HAM', fit: 5.5, seed: 5279, lead: 0 };
const CHOSEN: NameStrip = { text: 'BALDWIN', fit: 6.6, seed: 4617, lead: 0 };
// All three, in the order in which they are read.
export const LATIN_NAME = [FAMILY, GIVEN, CHOSEN] as const;
// The Latin name in smaller letters under the Chinese one, where the family name shares its strip with the given names.
export const LATIN_UNDER = [{ text: 'NG YU HAM', fit: 8.3, seed: 17419, lead: 2 }, CHOSEN] as const satisfies readonly NameStrip[];
// The one strip of the Chinese pages.
export const CHINESE_NAME: NameStrip = { text: '吳宇涵', fit: 4.2, seed: 16915, lead: 1 };

import type { Locale } from '@/i18n/routing';
import en from '@/messages/en.json';
import zh from '@/messages/zh-hk.json';
import { pick, type Bilingual } from '../i18n-text';
import { escapeText, link } from './markdown';

/// How each language is set in plain text: its labels, and the punctuation that holds labels, lists and sentences together.

// The interface labels of the designed pages, which are reused here wherever one fits.
const WORDS = { en, 'zh-hk': zh };

// The marks that differ between the languages. Chinese has one comma between clauses and another between the items of a list,
// and its full-width marks already include their own space.
const MARKS = {
  en: { colon: ': ', clause: ', ', item: ', ', stop: '.', gap: ' ', open: ' (', close: ')' },
  'zh-hk': { colon: '：', clause: '，', item: '、', stop: '。', gap: '', open: '（', close: '）' },
};

// Everything a page needs to speak one language. Text from the records goes through `say` or `linkTo`, which escape it.
export function voice(locale: Locale) {
  const marks = MARKS[locale];
  // Ends a phrase as a sentence, unless it already ends as one.
  const sentence = (text: string) => (/[.!?。！？]$/.test(text) ? text : `${text}${marks.stop}`);
  return {
    words: WORDS[locale],
    // A text from the records in this language, safe to print.
    say: (text: Bilingual) => escapeText(pick(text, locale)),
    // A link whose words come from the records.
    linkTo: (text: Bilingual, address: string) => link(pick(text, locale), address),
    // Words written for this edition, in this language. They may already hold links, so they are not escaped.
    either: (english: string, chinese: string) => (locale === 'zh-hk' ? chinese : english),
    // A label and what it stands for, as in "Period: Sept 2024 – May 2026".
    label: (name: string, value: string) => `${name}${marks.colon}${value}`,
    // The items of a list in one line.
    series: (items: string[]) => items.join(marks.item),
    // The clauses of one sentence.
    phrase: (...clauses: string[]) => clauses.join(marks.clause),
    // Several sentences in a row.
    prose: (...sentences: string[]) => sentences.map(sentence).join(marks.gap),
    // A remark in brackets after the text it belongs to.
    aside: (text: string, remark: string) => `${text}${marks.open}${remark}${marks.close}`,
  };
}

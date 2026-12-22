import { ALL_WORDS } from './wordsData';
import { A1_WORDS, A2_WORDS, B1_WORDS, B2_WORDS, C1_WORDS, C2_WORDS } from './wordsDataCategorized';

const clean = (arr: string[]) =>
  Array.from(new Set(arr.map(w => w.trim().toUpperCase())))
    .filter(w => w.replace(/-/g, '').length >= 4);

export const ALL_CLEAN_WORDS = clean(ALL_WORDS.split('\n'));
export const WORDS = ALL_CLEAN_WORDS;

const letterLength = (w: string) => w.replace(/-/g, '').length;

export const LENGTH_UP_TO_4 = ALL_CLEAN_WORDS.filter(w => letterLength(w) <= 4);
export const LENGTH_5_7 = ALL_CLEAN_WORDS.filter(w => letterLength(w) >= 5 && letterLength(w) <= 7);
export const LENGTH_8_10 = ALL_CLEAN_WORDS.filter(w => letterLength(w) >= 8 && letterLength(w) <= 10);
export const LENGTH_11_PLUS = ALL_CLEAN_WORDS.filter(w => letterLength(w) >= 11);

export const LEVEL_A1_A2 = clean([...A1_WORDS, ...A2_WORDS]);
export const LEVEL_B1_B2 = clean([...B1_WORDS, ...B2_WORDS]);
export const LEVEL_C1_C2 = clean([...C1_WORDS, ...C2_WORDS]);
import {
  WORDS,
  LENGTH_UP_TO_4,
  LENGTH_5_7,
  LENGTH_8_10,
  LENGTH_11_PLUS,
  LEVEL_A1_A2,
  LEVEL_B1_B2,
  LEVEL_C1_C2,
} from '../data/words';

export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export type Modifiers = {
  easy: { a1a2: boolean; micro: boolean };
  medium: { b1b2: boolean; len5_7: boolean; len8_10: boolean };
  hard: { c1c2: boolean; len11: boolean };
};

export const DEFAULT_MODIFIERS: Modifiers = {
  easy: { a1a2: false, micro: false },
  medium: { b1b2: false, len5_7: false, len8_10: false },
  hard: { c1c2: false, len11: false },
};

const intersect = (a: string[], b: string[]) => {
  const setB = new Set(b);
  return a.filter(w => setB.has(w));
};

const union = (...arrays: string[][]) => {
  const set = new Set<string>();
  arrays.forEach(arr => arr.forEach(w => set.add(w)));
  return Array.from(set);
};

export function getWordsForModifiers(level: DifficultyLevel, mods: Modifiers): string[] {
  if (level === 'easy') {
    const { a1a2, micro } = mods.easy;
    if (!a1a2 && !micro) return WORDS;
    if (a1a2 && micro) return intersect(LEVEL_A1_A2, LENGTH_UP_TO_4);
    if (a1a2) return LEVEL_A1_A2;
    return LENGTH_UP_TO_4;
  }

  if (level === 'medium') {
    const { b1b2, len5_7, len8_10 } = mods.medium;
    const lengthUnion = union(
      len5_7 ? LENGTH_5_7 : [],
      len8_10 ? LENGTH_8_10 : []
    );
    const hasLength = len5_7 || len8_10;

    if (!b1b2 && !hasLength) return WORDS;
    if (b1b2 && hasLength) return intersect(LEVEL_B1_B2, lengthUnion);
    if (b1b2) return LEVEL_B1_B2;
    return lengthUnion;
  }

  const { c1c2, len11 } = mods.hard;
  if (!c1c2 && !len11) return WORDS;
  if (c1c2 && len11) return intersect(LEVEL_C1_C2, LENGTH_11_PLUS);
  if (c1c2) return LEVEL_C1_C2;
  return LENGTH_11_PLUS;
}

export function getModeKeyFor(level: DifficultyLevel | null, mods: Modifiers): string {
  if (!level) return 'normal';
  const active = Object.keys(mods[level] as Record<string, boolean>)
    .filter(k => (mods[level] as Record<string, boolean>)[k])
    .sort();
  if (active.length === 0) return 'normal';
  return `${level}_${active.join('_')}`;
}

export function getModeLabelFor(level: DifficultyLevel | null, mods: Modifiers): string {
  if (!level) return 'Обычный';
  const m = mods[level] as Record<string, boolean>;
  const active = Object.keys(m).filter(k => m[k]);
  if (active.length === 0) return 'Обычный';

  const levelName =
    level === 'easy' ? 'Лёгкий' :
    level === 'medium' ? 'Средний' : 'Сложный';

  const parts: string[] = [];
  if (active.includes('a1a2')) parts.push('A1–A2');
  if (active.includes('micro')) parts.push('≤4');
  if (active.includes('b1b2')) parts.push('B1–B2');
  if (active.includes('len5_7')) parts.push('5–7');
  if (active.includes('len8_10')) parts.push('8–10');
  if (active.includes('c1c2')) parts.push('C1–C2');
  if (active.includes('len11')) parts.push('≥11');

  return `${levelName} (${parts.join(', ')})`;
}

export async function getUsedWordsCountForMode(
  level: DifficultyLevel | null,
  mods: Modifiers,
  AsyncStorage: any
): Promise<{ used: number; total: number }> {
  const modeKey = getModeKeyFor(level, mods);
  const raw = await AsyncStorage.getItem(`@used_words_${modeKey}`);
  const usedArr: string[] = raw ? JSON.parse(raw) : [];
  const pool = level ? getWordsForModifiers(level, mods) : WORDS;
  return { used: usedArr.length, total: pool.length };
}
import React, { createContext, useState, useContext, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DifficultyLevel,
  Modifiers,
  DEFAULT_MODIFIERS,
  getWordsForModifiers,
  getModeKeyFor,
  getModeLabelFor,
} from '../utils/difficulty';
import { WORDS } from '../data/words';

type DifficultyContextType = {
  activeLevel: DifficultyLevel;
  setActiveLevel: (l: DifficultyLevel) => void;
  modifiers: Modifiers;
  toggleModifier: (level: DifficultyLevel, key: string) => void;
  resetModifiers: (level: DifficultyLevel) => void;
  currentDifficulty: DifficultyLevel | null;
  applyDifficulty: () => Promise<void>;
  clearDifficulty: () => Promise<void>;
  getCurrentWords: () => string[];
  snapshotModifiers: () => void;
  restoreModifiers: () => Promise<void>;
  getModeKey: () => string;
  getModeLabel: () => string;
  resetUsedWordsForCurrentMode: () => Promise<void>;
};

const DifficultyContext = createContext<DifficultyContextType | undefined>(undefined);

export const DifficultyProvider = ({ children }: { children: React.ReactNode }) => {
  const [activeLevel, setActiveLevelState] = useState<DifficultyLevel>('easy');
  const [modifiers, setModifiers] = useState<Modifiers>(DEFAULT_MODIFIERS);
  const [currentDifficulty, setCurrentDifficulty] = useState<DifficultyLevel | null>(null);
  const [snapshot, setSnapshot] = useState<{ modifiers: Modifiers; activeLevel: DifficultyLevel } | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const savedLevel = await AsyncStorage.getItem('@diff_active_level');
        const savedMods = await AsyncStorage.getItem('@diff_modifiers');
        const savedCurrent = await AsyncStorage.getItem('@diff_current');

        let loadedMods: Modifiers = DEFAULT_MODIFIERS;
        if (savedMods) {
          const parsed = JSON.parse(savedMods);
          const isValid =
            parsed &&
            typeof parsed.easy?.a1a2 === 'boolean' &&
            typeof parsed.easy?.micro === 'boolean' &&
            typeof parsed.medium?.b1b2 === 'boolean' &&
            typeof parsed.medium?.len5_7 === 'boolean' &&
            typeof parsed.medium?.len8_10 === 'boolean' &&
            typeof parsed.hard?.c1c2 === 'boolean' &&
            typeof parsed.hard?.len11 === 'boolean';
          if (isValid) {
            loadedMods = parsed;
          } else {
            await AsyncStorage.setItem('@diff_modifiers', JSON.stringify(DEFAULT_MODIFIERS));
          }
        }
        setModifiers(loadedMods);

        if (savedLevel && ['easy', 'medium', 'hard'].includes(savedLevel)) {
          setActiveLevelState(savedLevel as DifficultyLevel);
        }

        if (savedCurrent && ['easy', 'medium', 'hard'].includes(savedCurrent)) {
          const diff = savedCurrent as DifficultyLevel;
          const levelMods = loadedMods[diff] as unknown as Record<string, boolean>;
          const hasAny = Object.values(levelMods).some(Boolean);
          if (hasAny) {
            setCurrentDifficulty(diff);
          } else {
            setCurrentDifficulty(null);
            await AsyncStorage.removeItem('@diff_current');
          }
        } else {
          setCurrentDifficulty(null);
        }
      } catch (e) {
        console.log(e);
        setModifiers(DEFAULT_MODIFIERS);
        setCurrentDifficulty(null);
      }
    };
    load();
  }, []);

  const setActiveLevel = async (l: DifficultyLevel) => {
    if (l === activeLevel) return;
    setActiveLevelState(l);
    await AsyncStorage.setItem('@diff_active_level', l);
  };

  const toggleModifier = (level: DifficultyLevel, key: string) => {
    setModifiers(prev => {
      const next: Modifiers = {
        easy: level === 'easy' ? { ...prev.easy } : { ...DEFAULT_MODIFIERS.easy },
        medium: level === 'medium' ? { ...prev.medium } : { ...DEFAULT_MODIFIERS.medium },
        hard: level === 'hard' ? { ...prev.hard } : { ...DEFAULT_MODIFIERS.hard },
      };
      const levelMods = next[level] as Record<string, boolean>;
      levelMods[key] = !levelMods[key];
      AsyncStorage.setItem('@diff_modifiers', JSON.stringify(next));
      return next;
    });
  };

  const resetModifiers = (level: DifficultyLevel) => {
    setModifiers(prev => {
      const next: Modifiers = {
        ...prev,
        [level]: { ...DEFAULT_MODIFIERS[level] },
      };
      AsyncStorage.setItem('@diff_modifiers', JSON.stringify(next));
      return next;
    });
  };

  const applyDifficulty = async () => {
    const levelMods = modifiers[activeLevel] as unknown as Record<string, boolean>;
    const hasAny = Object.values(levelMods).some(Boolean);
    const nextCurrent = hasAny ? activeLevel : null;

    const oldKey = getModeKeyFor(currentDifficulty, modifiers);
    const newKey = getModeKeyFor(nextCurrent, modifiers);

    if (oldKey !== newKey) {
      const streakStr = await AsyncStorage.getItem('@win_streak');
      const streak = streakStr ? parseInt(streakStr) : 0;
      if (streak > 0) {
        const historyData = await AsyncStorage.getItem('@game_history');
        let history = historyData ? JSON.parse(historyData) : [];
        const date = new Date().toLocaleDateString('ru-RU');
        const modeLabel = getModeLabelFor(currentDifficulty, modifiers);
        history.push({ id: Date.now().toString(), word: 'Серия', score: streak, date, mode: modeLabel });
        history.sort((a: any, b: any) => b.score - a.score);
        history = history.slice(0, 3);
        await AsyncStorage.setItem('@game_history', JSON.stringify(history));
      }
      await AsyncStorage.setItem('@win_streak', '0');
      await AsyncStorage.removeItem('@saved_game');
    }

    setCurrentDifficulty(nextCurrent);
    if (nextCurrent) await AsyncStorage.setItem('@diff_current', nextCurrent);
    else await AsyncStorage.removeItem('@diff_current');
  };

  const clearDifficulty = async () => {
    setCurrentDifficulty(null);
    await AsyncStorage.removeItem('@diff_current');
  };

  const getCurrentWords = (): string[] => {
    if (!currentDifficulty) return WORDS;
    return getWordsForModifiers(currentDifficulty, modifiers);
  };

  const snapshotModifiers = () => {
    setSnapshot({
      modifiers: JSON.parse(JSON.stringify(modifiers)),
      activeLevel,
    });
  };

  const restoreModifiers = async () => {
    if (!snapshot) return;
    setModifiers(snapshot.modifiers);
    setActiveLevelState(snapshot.activeLevel);
    await AsyncStorage.setItem('@diff_modifiers', JSON.stringify(snapshot.modifiers));
    await AsyncStorage.setItem('@diff_active_level', snapshot.activeLevel);
    setSnapshot(null);
  };

  const getModeKey = (): string => getModeKeyFor(currentDifficulty, modifiers);
  const getModeLabel = (): string => getModeLabelFor(currentDifficulty, modifiers);

  const resetUsedWordsForCurrentMode = async () => {
    const key = getModeKey();
    await AsyncStorage.removeItem(`@used_words_${key}`);
  };

  return (
    <DifficultyContext.Provider value={{
      activeLevel, setActiveLevel,
      modifiers, toggleModifier, resetModifiers,
      currentDifficulty, applyDifficulty, clearDifficulty,
      getCurrentWords,
      snapshotModifiers, restoreModifiers,
      getModeKey, getModeLabel,
      resetUsedWordsForCurrentMode,
    }}>
      {children}
    </DifficultyContext.Provider>
  );
};

export const useDifficulty = () => {
  const ctx = useContext(DifficultyContext);
  if (!ctx) throw new Error('useDifficulty must be used within DifficultyProvider');
  return ctx;
};
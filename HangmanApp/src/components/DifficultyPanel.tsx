import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, StyleSheet, Pressable, Modal, FlatList,
  useWindowDimensions, SafeAreaView,
} from 'react-native';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, runOnJS,
} from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { useDifficulty } from '../context/DifficultyContext';
import {
  DifficultyLevel,
  getWordsForModifiers,
  getModeKeyFor,
} from '../utils/difficulty';

type Props = {
  visible: boolean;
  onClose: () => void;
};

const LEVELS: {
  key: DifficultyLevel;
  title: string;
  emoji: string;
  buttons: { key: string; label: string }[];
}[] = [
  {
    key: 'easy',
    title: 'Лёгкий',
    emoji: '👶',
    buttons: [
      { key: 'a1a2', label: 'A1–A2' },
      { key: 'micro', label: 'Длина ≤ 4' },
    ],
  },
  {
    key: 'medium',
    title: 'Средний',
    emoji: '💀',
    buttons: [
      { key: 'b1b2', label: 'B1–B2' },
      { key: 'len5_7', label: 'Длина 5–7' },
      { key: 'len8_10', label: 'Длина 8–10' },
    ],
  },
  {
    key: 'hard',
    title: 'Сложный',
    emoji: '👹',
    buttons: [
      { key: 'c1c2', label: 'C1–C2' },
      { key: 'len11', label: 'Длина ≥ 11' },
    ],
  },
];

function buildDescription(level: DifficultyLevel, mods: Record<string, boolean>): string {
  const selected = Object.keys(mods).filter(k => mods[k]);
  if (selected.length === 0) return 'Выберите один или несколько модификаторов';

  const hasLevel =
    (level === 'easy' && mods.a1a2) ||
    (level === 'medium' && mods.b1b2) ||
    (level === 'hard' && mods.c1c2);

  const hasLen5_7 = level === 'medium' && mods.len5_7;
  const hasLen8_10 = level === 'medium' && mods.len8_10;
  const hasMicro = level === 'easy' && mods.micro;
  const hasLen11 = level === 'hard' && mods.len11;

  const levelStr =
    level === 'easy' ? 'уровня A1–A2' :
    level === 'medium' ? 'уровня B1–B2' : 'уровня C1–C2';

  if (level === 'medium' && hasLen5_7 && hasLen8_10) {
    if (hasLevel) {
      return `В игре будут попадаться слова ${levelStr} длиной от 5 до 10 символов`;
    }
    return 'В игре будут попадаться слова длиной от 5 до 10 символов';
  }

  const parts: string[] = [];
  if (hasLevel) parts.push(levelStr);
  if (hasMicro) parts.push('длиной до 4 символов');
  if (hasLen5_7) parts.push('длиной от 5 до 7 символов');
  if (hasLen8_10) parts.push('длиной от 8 до 10 символов');
  if (hasLen11) parts.push('длиной от 11 символов');

  if (parts.length === 1) {
    return `В игре будут попадаться слова ${parts[0]}`;
  }

  if (hasLevel && parts.length === 2) {
    return `В игре будут попадаться слова ${parts[0]}, ${parts[1]}`;
  }

  return `В игре будут попадаться слова ${parts.join(' и ')}`;
}

export default function DifficultyPanel({ visible, onClose }: Props) {
  const { theme } = useTheme();
  const {
    activeLevel, setActiveLevel, modifiers, toggleModifier,
    resetModifiers, applyDifficulty, snapshotModifiers, restoreModifiers,
  } = useDifficulty();
  const { width, height } = useWindowDimensions();

  const translateY = useSharedValue(height);
  const [modalVisible, setModalVisible] = useState(false);
  const [completedLevels, setCompletedLevels] = useState<Record<string, boolean>>({});
  const flatListRef = useRef<FlatList>(null);
  const pageWidth = width - 24;

  useEffect(() => {
    if (visible) {
      snapshotModifiers();
      setModalVisible(true);
      translateY.value = height;
      translateY.value = withTiming(0, { duration: 300 });

      const idx = LEVELS.findIndex(l => l.key === activeLevel);
      if (idx >= 0) {
        setTimeout(() => {
          flatListRef.current?.scrollToIndex({ index: idx, animated: false });
        }, 50);
      }
    } else {
      translateY.value = withTiming(height, { duration: 250 }, (finished) => {
        if (finished) runOnJS(setModalVisible)(false);
      });
    }
  }, [visible, height]);

  useEffect(() => {
    if (visible) {
      checkCompleted();
    }
  }, [modifiers, activeLevel, visible]);

  const checkCompleted = async () => {
    const result: Record<string, boolean> = {};
    for (const l of LEVELS) {
      const mods = modifiers[l.key] as unknown as Record<string, boolean>;
      const active = Object.keys(mods).filter(k => mods[k]);
      if (active.length === 0) {
        result[l.key] = false;
        continue;
      }
      const key = getModeKeyFor(l.key, modifiers);
      const raw = await AsyncStorage.getItem(`@used_words_${key}`);
      const usedArr: string[] = raw ? JSON.parse(raw) : [];
      const pool = getWordsForModifiers(l.key, modifiers);
      result[l.key] = pool.length > 0 && usedArr.length >= pool.length;
    }
    setCompletedLevels(result);
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const handleApply = async () => {
    await applyDifficulty();
    onClose();
  };

  const handleCancel = async () => {
    await restoreModifiers();
    onClose();
  };

  const goToLevel = (index: number) => {
    setActiveLevel(LEVELS[index].key);
    flatListRef.current?.scrollToIndex({ index, animated: true });
  };

  const renderPage = ({ item }: { item: typeof LEVELS[0] }) => {
    const levelMods = (modifiers[item.key] ?? {}) as unknown as Record<string, boolean>;
    const description = buildDescription(item.key, levelMods);
    const isCompleted = !!completedLevels[item.key];

    return (
      <View style={[styles.page, { width: pageWidth }]}>
        <Text style={[styles.pageTitle, { color: theme.primary }]}>
          {item.emoji} {item.title}
        </Text>

        <View style={styles.buttonsRow}>
          {item.buttons.map(btn => {
            const selected = !!levelMods[btn.key];
            return (
              <Pressable
                key={btn.key}
                style={[
                  styles.modButton,
                  {
                    backgroundColor: selected ? theme.primary : theme.card,
                    borderColor: selected ? theme.primary : 'transparent',
                  },
                ]}
                onPress={() => toggleModifier(item.key, btn.key)}
              >
                <Text
                  style={{
                    color: selected ? '#25292e' : theme.text,
                    fontWeight: 'bold',
                    fontSize: 16,
                  }}
                >
                  {btn.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.description, { color: theme.textMuted }]}>
          {description}
        </Text>

        {isCompleted && (
          <Text style={[styles.completedWarning, { color: '#f29b38' }]}>
            Вы уже отгадали все слова в этом режиме. Если нажмёте «Применить», начнёте с начала.
          </Text>
        )}

        <Pressable
          style={[styles.resetButton, { backgroundColor: theme.card }]}
          onPress={() => resetModifiers(item.key)}
        >
          <Text style={{ color: theme.textMuted, fontSize: 13 }}>Сбросить</Text>
        </Pressable>
      </View>
    );
  };

  if (!modalVisible) return null;

  return (
    <Modal visible={modalVisible} transparent animationType="none" onRequestClose={handleCancel}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleCancel} />

        <Animated.View
          style={[
            styles.sheet,
            { backgroundColor: theme.bg, height: height * 0.5 },
            animatedStyle,
          ]}
        >
          <SafeAreaView style={{ flex: 1 }}>
            <View style={styles.header}>
              <Text style={[styles.headerTitle, { color: theme.text }]}>
                Выбор сложности
              </Text>
              <Pressable onPress={handleCancel} hitSlop={10}>
                <Ionicons name="close" size={28} color={theme.text} />
              </Pressable>
            </View>

            <View style={styles.tabsRow}>
              {LEVELS.map((l, i) => (
                <Pressable
                  key={l.key}
                  onPress={() => goToLevel(i)}
                  style={[
                    styles.tab,
                    { borderBottomColor: activeLevel === l.key ? theme.primary : 'transparent' },
                  ]}
                >
                  <Text
                    style={{
                      color: activeLevel === l.key ? theme.primary : theme.textMuted,
                      fontWeight: 'bold',
                      fontSize: 14,
                    }}
                  >
                    {l.emoji} {l.title}
                  </Text>
                </Pressable>
              ))}
            </View>

            <FlatList
              ref={flatListRef}
              data={LEVELS}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={item => item.key}
              renderItem={renderPage}
              getItemLayout={(_, index) => ({
                length: pageWidth,
                offset: pageWidth * index,
                index,
              })}
              onScroll={(e) => {
                const index = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
                if (index >= 0 && index < LEVELS.length) {
                  setActiveLevel(LEVELS[index].key);
                }
              }}
              scrollEventThrottle={16}
              style={{ flexGrow: 1 }}
            />

            <Pressable
              style={[styles.applyButton, { backgroundColor: theme.primary }]}
              onPress={handleApply}
            >
              <Text style={styles.applyButtonText}>Применить</Text>
            </Pressable>
          </SafeAreaView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  sheet: {
    borderRadius: 24,
    overflow: 'hidden',
    paddingTop: 6,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  tabsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginBottom: 4,
    width: '100%',
  },
  tab: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderBottomWidth: 3,
  },
  page: {
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 8,
    justifyContent: 'center',
    flex: 1,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 18,
  },
  buttonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 18,
  },
  modButton: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 16,
    borderWidth: 2,
    minWidth: 130,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  description: {
    fontSize: 14,
    textAlign: 'center',
    minHeight: 40,
    marginBottom: 12,
    paddingHorizontal: 10,
    lineHeight: 20,
  },
  completedWarning: {
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '600',
    marginBottom: 12,
    paddingHorizontal: 10,
  },
  resetButton: {
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  applyButton: {
    marginHorizontal: 18,
    marginBottom: 10,
    paddingVertical: 15,
    borderRadius: 20,
    alignItems: 'center',
  },
  applyButtonText: {
    color: '#25292e',
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
});
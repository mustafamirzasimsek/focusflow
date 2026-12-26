import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  CursorTriangleIcon,
  MemoryCardIcon,
} from '@/components/icons/RetroIcons';
import { BevelButton } from '@/components/ui/BevelBox';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { InteractiveBottomSheet } from '@/components/ui/InteractiveBottomSheet';
import { getCategoryLabel } from '@/i18n/core';
import { useI18n } from '@/i18n/useI18n';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { useGel } from '@/theme/openAir/gel';
import { airRadius, FONTS, NUMERIC_TEXT_STYLE, RADIUS, SPACING, tracking } from '@/theme/tokens';
import { CATEGORY_MAP, type TodoItem } from '@/types/todo';
import { triggerSelectHaptic } from '@/utils/haptics';

interface TaskPickerModalProps {
  visible: boolean;
  todos: TodoItem[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onClose: () => void;
}

export function TaskPickerModal({
  visible,
  todos,
  selectedId: linkedId,
  onSelect,
  onClose,
}: TaskPickerModalProps) {
  const { palette, settings } = useAppTheme();
  const material = useMaterial();
  const gel = useGel();
  const { lang, t } = useI18n();
  // Seçim yapılınca sayfa kapanırken içeriği değişmez; alt düğme belirip sayfayı zıplatmaz.
  const [selectedId, setSelectedId] = useState(linkedId);
  if (visible && selectedId !== linkedId) setSelectedId(linkedId);
  const activeTodos = todos.filter((item) => !item.completed);

  return (
    <InteractiveBottomSheet
      visible={visible}
      onClose={onClose}
      title={t('Görev bağla', 'Link a task')}
      headerIcon={<MemoryCardIcon size={15} color={palette.inkMuted} />}
      maxWidth={460}
      maxHeightRatio={0.78}
    >
      <ScrollView
        accessibilityRole={activeTodos.length > 0 ? 'radiogroup' : undefined}
        accessibilityLabel={activeTodos.length > 0 ? t('Açık görevler', 'Open tasks') : undefined}
        style={styles.listScroll}
        contentContainerStyle={styles.listBody}
        showsVerticalScrollIndicator={false}
      >
        {activeTodos.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              {
                backgroundColor: palette.bgSecondary,
                borderColor: palette.borderSubtle,
              },
            ]}
          >
            <Text style={[styles.emptyText, { color: palette.inkMuted, fontFamily: FONTS.mono }]}>
              {t(
                'Açık görev yok. Sayacı görevsiz de başlatabilirsin.',
                'No open tasks. You can start the timer without one.'
              )}
            </Text>
          </View>
        ) : (
          activeTodos.map((item) => {
            const isSelected = item.id === selectedId;
            const cat = CATEGORY_MAP[item.category];
            const accent = palette[cat.colorKey];

            return (
              <TactilePressable
                key={item.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }} aria-checked={isSelected}
                accessibilityLabel={t(`Görev seç: ${item.title}`, `Select task: ${item.title}`)}
                onPress={() => {
                  void triggerSelectHaptic(settings.hapticsEnabled);
                  onSelect(item.id);
                  onClose();
                }}
                sink={0.015}
                backgroundColor={isSelected ? palette.brand.primarySoft : palette.surface}
                pressedBackgroundColor={palette.surfaceInteractive}
                style={[styles.itemRow, material.row, {
                  borderColor: isSelected ? palette.brand.primary : palette.borderSubtle,
                  borderWidth: isSelected ? 1.5 : 1,
                }]}
              >
                <View style={styles.itemLeft}>
                  {isSelected ? (
                    <CursorTriangleIcon size={9} color={palette.brand.primary} />
                  ) : (
                    <View style={[styles.dot, gel.dot, { backgroundColor: gel.tint(accent) }]} />
                  )}
                  <View style={styles.itemTextWrap}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.itemTitle,
                        { color: palette.ink, fontFamily: FONTS.uiSemiBold, fontWeight: '600' },
                      ]}
                    >
                      {item.title}
                    </Text>
                    <View style={styles.itemMetaRow}>
                      <Text
                        style={[
                          styles.itemMeta,
                          { color: palette.inkMuted, fontFamily: FONTS.uiMedium },
                        ]}
                      >
                        {getCategoryLabel(cat.id, lang)}
                      </Text>
                      {typeof item.pomodoroCount === 'number' && item.pomodoroCount > 0 ? (
                        <View
                          style={[
                            styles.countPill,
                            {
                              backgroundColor: palette.warningSoft,
                              borderColor: palette.warning,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.countPillText,
                              NUMERIC_TEXT_STYLE,
                              { color: palette.text.warning, fontFamily: FONTS.numeric },
                            ]}
                          >
                            {item.pomodoroCount}×
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </View>
              </TactilePressable>
            );
          })
        )}
      </ScrollView>

      {selectedId ? (
        <View style={[styles.footer, { borderTopColor: palette.borderSubtle }]}>
          <BevelButton
            accessibilityRole="button"
            accessibilityLabel={t('Görevi ayır', 'Unlink task')}
            onPress={() => {
              void triggerSelectHaptic(settings.hapticsEnabled);
              onSelect(null);
              onClose();
            }}
            backgroundColor={palette.surfaceSecondary}
            pressedBackgroundColor={palette.surfaceInteractive}
            contentStyle={styles.clearBtn}
          >
            <Text style={[styles.clearText, { color: palette.inkMuted, fontFamily: FONTS.displayBold }]}>
              {t('Görevi ayır', 'Unlink task')}
            </Text>
          </BevelButton>
        </View>
      ) : null}
    </InteractiveBottomSheet>
  );
}

const styles = StyleSheet.create({
  listScroll: {
    maxHeight: 420,
  },
  listBody: {
    padding: SPACING.lg,
    gap: 8,
  },
  emptyBox: {
    padding: SPACING.lg,
    borderWidth: 1,
    borderRadius: RADIUS.md,
  },
  emptyText: {
    fontSize: 12,
    lineHeight: 19,
    textAlign: 'center',
  },
  itemRow: {
    borderRadius: RADIUS.md,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 2,
  },
  itemTextWrap: {
    flex: 1,
    gap: 3,
  },
  itemTitle: {
    fontSize: 15,
    lineHeight: 19,
  },
  itemMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemMeta: {
    fontSize: 12.5,
  },
  countPill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1,
    borderRadius: airRadius('key'),
  },
  countPillText: {
    fontSize: 12,
  },
  footer: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderTopWidth: 1,
  },
  clearBtn: {
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearText: {
    fontSize: 12,
    letterSpacing: tracking(0.5),
  },
});

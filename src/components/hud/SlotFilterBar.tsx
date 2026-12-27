import { ultraSurface } from '@/theme/ultraMaterial';
import { useTourAnchor } from '@/components/onboarding/tourAnchor';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { ClosePixelIcon, SearchPixelIcon } from '@/components/icons/RetroIcons';
import { Collapsible } from '@/components/ui/Collapsible';
import { DisclosureGlyph } from '@/components/ui/DisclosureGlyph';
import { RollingText } from '@/components/ui/RollingText';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { SelectChip } from '@/components/ui/SelectChip';
import { FRAMED_FIELD } from '@/components/ui/framedField';
import { TactilePressable } from '@/components/ui/TactilePressable';
import { getCategoryLabel } from '@/i18n/core';
import { useI18n } from '@/i18n/useI18n';
import { useMaterial } from '@/theme/material';
import { useAppTheme } from '@/theme/ThemeContext';
import { FONTS, NUMERIC_TEXT_STYLE, RADIUS, SPACING } from '@/theme/tokens';
import { CATEGORY_LIST, isOpenAir, type CategoryId, type SortOrder, type StatusFilter } from '@/types/todo';
import { triggerSelectHaptic } from '@/utils/haptics';

interface SlotFilterBarProps {
  searchOpen: boolean;
  query: string;
  onChangeQuery: (value: string) => void;
  selectedSchedule: 'hepsi' | 'today';
  onToggleTodaySchedule: () => void;
  selectedCategory: CategoryId | 'hepsi';
  onSelectCategory: (category: CategoryId | 'hepsi') => void;
  selectedStatus: StatusFilter;
  onSelectStatus: (status: StatusFilter) => void;
  sortOrder: SortOrder;
  onToggleSortOrder: () => void;
  counts: {
    tumu: number;
    aktif: number;
    tamamlanan: number;
  };
  /** Yan yatırılmış telefonda süzgeçler dar bir sütunda durur. */
  narrow?: boolean;
}

const STATUS_TABS: { id: StatusFilter; labelTr: string; labelEn: string }[] = [
  { id: 'tumu', labelTr: 'Tümü', labelEn: 'All' },
  { id: 'aktif', labelTr: 'Açık', labelEn: 'Open' },
  { id: 'tamamlanan', labelTr: 'Biten', labelEn: 'Done' },
];

export function SlotFilterBar({
  searchOpen,
  query,
  onChangeQuery,
  selectedSchedule,
  onToggleTodaySchedule,
  selectedCategory,
  onSelectCategory,
  selectedStatus,
  onSelectStatus,
  sortOrder,
  onToggleSortOrder,
  counts,
  narrow = false,
}: SlotFilterBarProps) {
  const { palette, settings } = useAppTheme();
  const { lang, t } = useI18n();
  const [searchFocused, setSearchFocused] = useState(false);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const compactCategories = narrow || width < 480 || fontScale > 1.2;
  const categoryLabel = selectedCategory === 'hepsi' ? '' : getCategoryLabel(selectedCategory, lang);
  const handleTodayPress = () => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    onToggleTodaySchedule();
  };

  const handleCategoryPress = (category: CategoryId | 'hepsi') => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    onSelectCategory(category);
    if (compactCategories) setCategoriesExpanded(false);
  };

  const handleStatusPress = (status: StatusFilter) => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    onSelectStatus(status);
  };

  const handleSortPress = () => {
    void triggerSelectHaptic(settings.hapticsEnabled);
    onToggleSortOrder();
  };

  const material = useMaterial();
  const showSearchRow = searchOpen || query.length > 0;

  const filtersAnchor = useTourAnchor('filters');
  const categories = (
    <>
        <SelectChip label={t('Hepsi', 'All')} selected={selectedCategory === 'hepsi'} onPress={() => handleCategoryPress('hepsi')} />

        {CATEGORY_LIST.map((cat) => {
          const primary = cat.colorKey === 'primary';
          const accent = primary ? palette.brand.primary : palette[cat.colorKey];
          return (
            <SelectChip
              key={cat.id}
              label={getCategoryLabel(cat.id, lang)}
              selected={selectedCategory === cat.id}
              onPress={() => handleCategoryPress(cat.id)}
              accent={palette.text[cat.colorKey]}
              accentSoft={primary ? palette.brand.primarySoft : (palette[`${cat.colorKey}Soft` as keyof typeof palette] as string)}
              accentBorder={primary ? palette.brand.primaryBorder : accent}
              dotColor={accent}
            />
          );
        })}
    </>
  );
  return (
    <View ref={filtersAnchor} collapsable={false} style={styles.wrapper}>
      {/* İhtiyaç halinde açılan arama ve sıralama satırı */}
      <Collapsible open={showSearchRow} style={styles.topSearchRow}>
          <View
            {...ultraSurface(palette.mode, 'recessed')}
            style={[
              styles.searchRow,
              material.well,
              {
                backgroundColor: palette.bgSecondary,
                borderColor: searchFocused ? palette.brand.primary : palette.borderSubtle,
              },
            ]}
          >
            <SearchPixelIcon
              size={15}
              color={searchFocused ? palette.brand.primary : palette.inkMuted}
            />
            <TextInput {...FRAMED_FIELD}
              value={query}
              onChangeText={onChangeQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              accessibilityLabel={t('Görevlerde ara', 'Search tasks')}
              placeholder={t('Ara…', 'Search…')}
              placeholderTextColor={palette.inkSubtle}
              autoFocus={searchOpen}
              style={[styles.searchInput, { color: palette.ink, fontFamily: FONTS.mono }]}
              returnKeyType="search"
            />
            {query.length > 0 ? (
              <TactilePressable
                accessibilityRole="button"
                accessibilityLabel={t('Aramayı temizle', 'Clear search')}
                sink={0.12}
                onPress={() => onChangeQuery('')}
                style={styles.clearBtn}
              >
                <ClosePixelIcon size={12} color={palette.inkMuted} />
              </TactilePressable>
            ) : null}
          </View>

          <TactilePressable
            accessibilityRole="button"
            accessibilityLabel={sortOrder === 'oncelik'
              ? t('Sıralamayı değiştir. Şu an: Öncelik', 'Change sort order. Current: Priority')
              : t('Sıralamayı değiştir. Şu an: Yeni', 'Change sort order. Current: Newest')}
            onPress={handleSortPress}
            backgroundColor={palette.surface}
            pressedBackgroundColor={palette.surfaceInteractive}
            style={[styles.sortBtn, material.key, { borderColor: palette.borderSubtle }]}
          >
            <Text style={[styles.sortText, { color: palette.inkMuted, fontFamily: FONTS.uiSemiBold }]}>
              {sortOrder === 'oncelik' ? t('Öncelik', 'Priority') : t('Yeni', 'Newest')}
            </Text>
          </TactilePressable>
      </Collapsible>

      {/* Durum sekmeleri (mat zemin + yükseltilmiş aktif kapsül + tabular sayılar) */}
      <SegmentedControl
        value={selectedStatus}
        onChange={handleStatusPress}
        items={STATUS_TABS.map((tab) => {
          const count = counts[tab.id];
          const label = t(tab.labelTr, tab.labelEn);
          return {
            id: tab.id,
            label,
            accessibilityLabel: count > 0
              ? t(`${label}, ${count} görev`, `${label}, ${count} ${count === 1 ? 'task' : 'tasks'}`)
              : label,
            trailing: count > 0 ? (
              <RollingText silent value={String(count)} height={16}
                textStyle={[styles.tabCount, NUMERIC_TEXT_STYLE, isOpenAir(palette.mode) && styles.seated, {
                  color: selectedStatus !== tab.id ? palette.inkMuted : palette.isDark ? palette.brand.primaryMuted : palette.text.primary, fontFamily: FONTS.numeric,
                }]} />
            ) : null,
          };
        })}
      />

      {/* Keep Today and the current category visible rather than clipping the choices. */}
      <View style={styles.filterLine}>
        <SelectChip
          label={t('Bugün', 'Today')}
          selected={selectedSchedule === 'today'}
          accessibilityLabel={t('Yalnızca bugünkü görevleri göster', 'Show today tasks only')}
          onPress={handleTodayPress}
          accentBorder={palette.brand.primary}
          dotColor={selectedSchedule === 'today' ? palette.brand.primary : palette.inkSubtle}
        />

        {compactCategories ? (
          <SelectChip
            label={categoryLabel ? t(`Kategori: ${categoryLabel}`, `Category: ${categoryLabel}`) : t('Kategoriler', 'Categories')}
            selected={Boolean(categoryLabel)}
            accessibilityState={{ expanded: categoriesExpanded }} aria-expanded={categoriesExpanded}
            onPress={() => {
              void triggerSelectHaptic(settings.hapticsEnabled);
              setCategoriesExpanded((expanded) => !expanded);
            }}
            trailing={<DisclosureGlyph open={categoriesExpanded} color={categoryLabel ? palette.brand.primary : palette.inkMuted} />}
            style={[styles.categoryDisclosure, isOpenAir(palette.mode) && styles.roomy]}
          />
        ) : null}
        {!compactCategories ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.inlineCategories}
          contentContainerStyle={styles.categoryScroll}>{categories}</ScrollView> : null}
      </View>
      {compactCategories ? <Collapsible open={categoriesExpanded} style={styles.wrappedCategories}>{categories}</Collapsible> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Açılan satırlar kendi boşluğunu taşır; açılıp kapanırken sabit aralık bir anda belirip kaybolmaz.
  wrapper: {
    marginBottom: SPACING.sm,
  },
  topSearchRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
    paddingBottom: SPACING.sm,
  },
  sortBtn: {
    paddingHorizontal: 10,
    minWidth: 44,
    minHeight: 44,
    maxWidth: '38%',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  searchRow: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: 8,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    paddingVertical: 2,
    outlineWidth: 0,
    outlineColor: 'transparent',
  },
  clearBtn: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Yuvarlak yazıda rakam, adın taban çizgisine bir piksel aşağıda oturur.
  seated: { transform: [{ translateY: 1 }] },
  tabCount: {
    fontSize: 12,
    letterSpacing: 0.2,
  },
  categoryScroll: {
    gap: 6,
    paddingVertical: 1,
    alignItems: 'center',
  },
  filterLine: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: SPACING.sm },
  // Tam yuvarlak uçta yazı düz bölgede başlar.
  roomy: { paddingHorizontal: 18 },
  categoryDisclosure: { minWidth: 0, flex: 1, justifyContent: 'space-between' },
  inlineCategories: { flex: 1, minWidth: 0 },
  wrappedCategories: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: SPACING.sm },
});

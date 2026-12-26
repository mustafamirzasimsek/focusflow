import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { BevelButton } from '@/components/ui/BevelBox';
import { Collapsible } from '@/components/ui/Collapsible';
import { DisclosureGlyph } from '@/components/ui/DisclosureGlyph';
import { useAppData } from '@/context/AppDataContext';
import { useI18n } from '@/i18n/useI18n';
import { countdownList } from '@/storage/countdownStorage';
import { useMaterial } from '@/theme/material';
import { MOTION_DURATIONS, useMotionPreference } from '@/theme/motion';
import { useAppTheme } from '@/theme/ThemeContext';
import { airRadius, FONTS, MIN_TOUCH_TARGET, NUMERIC_TEXT_STYLE, RADIUS, SPACING } from '@/theme/tokens';
import { ultraSurface } from '@/theme/ultraMaterial';
import { feel } from '@/utils/feel';
import { getLocalDateKey } from '@/utils/pomodoroHelpers';
import {
  describeFailure, describePlan, describeSkipped, MAX_BACKUP_SIZE, planRestore, readBackup,
  type Backup, type BackupProblem, type RestorePart, type RestorePlan,
} from '@/utils/restoreBackup';

const WEB = Platform.OS === 'web';

interface Found { run: number; backup: Backup; plan: RestorePlan }

/** Web'de her okunan dosyada odağı alır; ekran okuyucu özeti okur, klavye düğmelerin hemen önünde durur. */
function Summary({ run, label, children }: { run: number; label: string; children: ReactNode }) {
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const { reducedMotion } = useMotionPreference();
  useEffect(() => {
    const node = box.current as unknown as HTMLElement | null;
    if (!WEB || !node) return;
    node.focus({ preventScroll: true });
    // Bölüm tam açılınca düğmeleri de ekranda olsun.
    const timer = setTimeout(() => node.scrollIntoView({ block: 'nearest', behavior: reducedMotion ? 'auto' : 'smooth' }),
      reducedMotion ? 0 : MOTION_DURATIONS.expand);
    return () => clearTimeout(timer);
  }, [run, reducedMotion]);
  return (
    <View ref={box} role="group" tabIndex={-1} accessibilityLabel={label} style={styles.body}>
      {children}
    </View>
  );
}

/**
 * Yedek dosyasını okur ve içindekileri buradakilere ekler. Web'de dosya seçilir; telefonda dosya
 * seçici olmadığından yedeğin metni yapıştırılır.
 */
export function RestoreBackup({ onAdded }: { onAdded: () => void }) {
  const { palette, settings } = useAppTheme();
  const material = useMaterial();
  const { lang, t } = useI18n();
  const { todos, focusHistory, dailyStats, sessionLog, restoreBackup, showToast } = useAppData();

  const row = useRef<React.ComponentRef<typeof Pressable>>(null);
  const picker = useRef<HTMLInputElement>(null);
  const pasted = useRef('');
  const runs = useRef(0);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [hasText, setHasText] = useState(false);
  const [problem, setProblem] = useState<BackupProblem | null>(null);
  const [failed, setFailed] = useState<RestorePart[]>([]);
  const [found, setFound] = useState<Found | null>(null);
  const [busy, setBusy] = useState(false);

  const limit = `${MAX_BACKUP_SIZE / 1024 / 1024} MB`;
  const notice = failed.length ? describeFailure(failed, lang)
    : problem === 'newer' ? t('Bu yedek daha yeni bir Butino’dan. Önce uygulamayı güncelle.', 'This backup is from a newer Butino. Update the app first.')
    : problem === 'tooLarge' ? WEB
      ? t(`Bu dosya çok büyük. Butino en fazla ${limit} okur.`, `This file is too large. Butino reads up to ${limit}.`)
      : t(`Bu metin çok uzun. Butino en fazla ${limit} okur.`, `This text is too long. Butino reads up to ${limit}.`)
    : problem === 'notBackup' ? WEB
      ? t('Bu bir Butino yedeği değil. Başka dosya seç.', 'This isn’t a Butino backup. Choose another file.')
      : t('Bu bir Butino yedeği değil. Başka metin yapıştır.', 'This isn’t a Butino backup. Paste another text.')
    : problem === 'damaged' ? WEB
      ? t('Dosya bozuk, okunamadı. Buradaki kayıtlar değişmedi.', 'The file is damaged and couldn’t be read. Nothing here changed.')
      : t('Metin eksik ya da bozuk, okunamadı. Buradaki kayıtlar değişmedi.', 'The text is incomplete or damaged and couldn’t be read. Nothing here changed.')
    : null;
  // Bölüm kapanırken yazısı değişmesin diye son hâli tutulur.
  const [lastNotice, setLastNotice] = useState(notice);
  if (notice && notice !== lastNotice) setLastNotice(notice);
  const [lastFound, setLastFound] = useState(found);
  if (found && found !== lastFound) setLastFound(found);

  const text = lastFound ? describePlan(lastFound.plan, lang) : null;
  const skipped = lastFound ? describeSkipped(lastFound.backup.skipped, lang) : null;
  const outcome = text ? [text.added, text.rest].filter(Boolean).join(' ') : '';
  const summary = [text?.found.replace(/\.?$/, '.'), outcome, skipped].filter(Boolean).join(' ');

  const spoken = notice ?? (found ? summary : null);
  useEffect(() => {
    if (Platform.OS === 'ios' && spoken) AccessibilityInfo.announceForAccessibility(spoken);
  }, [spoken]);

  const reset = () => {
    runs.current += 1; // Süren bir okuma artık bir şey açmasın.
    setProblem(null);
    setFailed([]);
    setFound(null);
  };

  const refuse = (reason: BackupProblem) => {
    setFound(null);
    setProblem(reason);
  };

  const read = async (source: string | Promise<string>) => {
    reset();
    const run = runs.current;
    let backup: Backup | BackupProblem;
    try {
      backup = readBackup(await source);
    } catch {
      backup = 'damaged';
    }
    // Açılamayan bir liste burada boş sayılır; ekleme adımı onu ayrıca söyler.
    const countdowns = await countdownList.update((items) => items).catch(() => []);
    if (run !== runs.current) return;
    if (typeof backup === 'string') {
      refuse(backup);
      return;
    }
    const here = { todos, countdowns, history: focusHistory, daily: dailyStats, log: sessionLog };
    setFound({ run, backup, plan: planRestore(backup, here, getLocalDateKey()) });
    setPasteOpen(false);
  };

  const handleRow = () => {
    if (busy) return;
    if (WEB) {
      picker.current?.click();
      return;
    }
    reset();
    pasted.current = '';
    setHasText(false);
    setPasteOpen((open) => !open);
  };

  const handleClose = () => {
    reset();
    if (WEB) (row.current as unknown as HTMLElement | null)?.focus();
  };

  const handleAdd = async () => {
    if (!found || busy) return;
    setBusy(true);
    setFailed([]);
    const missing = await restoreBackup(found.backup);
    setBusy(false);
    setFailed(missing);
    if (missing.length) return;
    feel('saved', settings);
    showToast(t('Yedek eklendi', 'Backup added'));
    onAdded();
  };

  const title = t('Yedekten geri yükle', 'Restore from backup');
  const description = t('Dosyadakiler eklenir, buradan hiçbir şey silinmez.', 'Adds what’s in the file. Nothing here is deleted.');
  const pasteLabel = t('Yedek metnini buraya yapıştır', 'Paste the backup text here');

  return (
    <>
      <Pressable
        ref={row}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityHint={description}
        accessibilityState={WEB ? { disabled: busy } : { expanded: pasteOpen, disabled: busy }}
        aria-expanded={WEB ? undefined : pasteOpen}
        disabled={busy}
        onPress={handleRow}
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: palette.surfaceInteractive }]}
      >
        <View style={styles.meta}>
          <Text style={[styles.title, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>{title}</Text>
          <Text style={[styles.note, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>{description}</Text>
        </View>
        {WEB ? (
          <View style={[styles.badge, { backgroundColor: palette.brand.primarySoft, borderColor: palette.brand.primaryBorder }]}>
            <Text style={[styles.badgeText, { color: palette.text.primary, fontFamily: FONTS.monoSemiBold }]}>
              {t('DOSYA SEÇ', 'PICK FILE')}
            </Text>
          </View>
        ) : <DisclosureGlyph open={pasteOpen} color={palette.inkMuted} />}
      </Pressable>

      {WEB ? (
        <input
          ref={picker}
          type="file"
          accept="application/json,.json"
          aria-label={title}
          data-testid="restore-backup-file"
          tabIndex={-1}
          style={{ display: 'none' }}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = ''; // Aynı dosya bir daha seçilebilsin.
            if (!file) return;
            if (file.size > MAX_BACKUP_SIZE) {
              reset();
              refuse('tooLarge');
            } else void read(file.text());
          }}
        />
      ) : (
        <Collapsible open={pasteOpen}>
          <View style={styles.body}>
            <TextInput
              {...ultraSurface(palette.mode, 'recessed')}
              multiline
              editable={!busy}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              accessibilityLabel={pasteLabel}
              placeholder={pasteLabel}
              placeholderTextColor={palette.inkMuted}
              onChangeText={(value) => {
                pasted.current = value;
                setHasText(value.trim().length > 0);
              }}
              style={[styles.field, material.well, {
                backgroundColor: palette.bgSecondary, borderColor: palette.borderSubtle, color: palette.ink, fontFamily: FONTS.mono,
              }]}
            />
            <BevelButton
              accessibilityState={{ disabled: !hasText }}
              disabled={!hasText}
              onPress={() => {
                Keyboard.dismiss();
                void read(pasted.current);
              }}
              variant="flat"
              backgroundColor={palette.surface}
              style={!hasText && styles.waiting}
              contentStyle={styles.action}
            >
              <Text style={[styles.actionText, { color: palette.ink }]}>{t('Yedeği oku', 'Read backup')}</Text>
            </BevelButton>
          </View>
        </Collapsible>
      )}

      <View accessibilityLiveRegion="polite">
        <Collapsible open={notice !== null}>
          <Text style={[styles.note, styles.notice, { color: palette.text.danger, fontFamily: FONTS.ui }]}>{lastNotice}</Text>
        </Collapsible>
      </View>

      <Collapsible open={found !== null}>
        {lastFound && text ? (
          <Summary run={lastFound.run} label={summary}>
            <View accessibilityLiveRegion={Platform.OS === 'android' ? 'polite' : undefined} style={styles.lines}>
              <Text style={[styles.title, NUMERIC_TEXT_STYLE, { color: palette.ink, fontFamily: FONTS.uiSemiBold }]}>{text.found}</Text>
              {outcome && !failed.length ? (
                <Text style={[styles.note, NUMERIC_TEXT_STYLE, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>{outcome}</Text>
              ) : null}
              {skipped ? <Text style={[styles.note, NUMERIC_TEXT_STYLE, { color: palette.inkMuted, fontFamily: FONTS.ui }]}>{skipped}</Text> : null}
            </View>
            <View style={styles.actions}>
              {text.added ? (
                <BevelButton
                  ownSound
                  accessibilityState={{ busy }}
                  aria-busy={busy}
                  onPress={() => void handleAdd()}
                  backgroundColor={palette.brand.primary}
                  pressedBackgroundColor={palette.brand.primaryPressed}
                  style={[styles.actionFrame, busy && styles.waiting]}
                  contentStyle={styles.action}
                >
                  <Text style={[styles.actionText, { color: palette.brand.onPrimary }]}>{t('Yedeği ekle', 'Add backup')}</Text>
                </BevelButton>
              ) : null}
              <BevelButton
                disabled={busy}
                onPress={handleClose}
                variant="flat"
                backgroundColor={palette.surface}
                style={[styles.actionFrame, busy && styles.waiting]}
                contentStyle={styles.action}
              >
                <Text style={[styles.actionText, { color: palette.ink }]}>{text.added ? t('Vazgeç', 'Cancel') : t('Kapat', 'Close')}</Text>
              </BevelButton>
            </View>
          </Summary>
        ) : null}
      </Collapsible>
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 13,
    paddingVertical: 11,
    minHeight: 54,
    gap: 10,
  },
  meta: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  note: { fontSize: 12, lineHeight: 17 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderRadius: airRadius('key'), alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 12, letterSpacing: 0.3 },
  body: { paddingHorizontal: 13, paddingTop: 2, paddingBottom: 13, gap: SPACING.md },
  notice: { fontSize: 13, lineHeight: 18, paddingHorizontal: 13, paddingBottom: 13 },
  lines: { gap: 3 },
  field: {
    minHeight: 88, maxHeight: 132, borderWidth: 1, borderRadius: RADIUS.sm, paddingHorizontal: 11, paddingVertical: 9,
    fontSize: 13, textAlignVertical: 'top',
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  actionFrame: { flexGrow: 1, minWidth: 120 },
  action: { minHeight: MIN_TOUCH_TARGET, paddingHorizontal: 11, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontFamily: FONTS.uiSemiBold, fontWeight: '600', fontSize: 14 },
  waiting: { opacity: 0.58 },
});

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { shieldTaps } from '@/components/ui/TapShield';
import { useAppData } from '@/context/AppDataContext';
import { useI18n } from '@/i18n/useI18n';
import { useAppTheme } from '@/theme/ThemeContext';
import { breakRunning, gameAvailable, gameEnd, type GameEnd, type TimerMoment } from '@/utils/breakGame';
import { GAME_NOTE_MS } from '@/utils/dialLine';
import { triggerImpactHaptic } from '@/utils/haptics';

/**
 * 2048 molanın oyunudur: odak işlerken açılmaz, mola bitince ya da odak başlayınca kendiliğinden kapanır.
 * Tahta kaybolmaz; oyun penceresi kapalıyken de ekranda kurulu durur.
 */
export function useBreakGame({ phase, isRunning, dialShown }: TimerMoment & {
  /** Kadran ekranda mı. Kronometre açıkken "Molada açılır" yazısı bildirimde çıkar. */
  dialShown: boolean;
}) {
  const { settings } = useAppTheme();
  const { t } = useI18n();
  const { showToast, showPassiveToast } = useAppData();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(false);
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (noteTimer.current) clearTimeout(noteTimer.current);
  }, []);

  const now: TimerMoment = { phase, isRunning };
  const locked = !gameAvailable(now);
  const [seen, setSeen] = useState(now);
  const [closed, setClosed] = useState<{ by: GameEnd } | null>(null);
  if (seen.phase !== phase || seen.isRunning !== isRunning) {
    setSeen(now);
    if (!locked) setNote(false);
    const by = open ? gameEnd(seen, now) : null;
    if (by) {
      setOpen(false);
      setClosed({ by });
    }
  }
  const told = useRef<{ by: GameEnd } | null>(null);
  // Boyanmadan önce: sayacın kendi "Mola bitti" bildirimi görünmeden yerini buna bırakır.
  useLayoutEffect(() => {
    if (!closed || told.current === closed) return;
    told.current = closed;
    // Oyunda süren dokunuş, altından çıkan ekrana düşmez.
    shieldTaps();
    if (closed.by === 'breakOver') showToast(t('Mola bitti. Oyunun yerinde duruyor.', 'Break’s over. Your game is right where you left it.'));
    else showPassiveToast(t('Odak başladı. Oyunun yerinde duruyor.', 'Focus started. Your game is right where you left it.'));
  }, [closed, showPassiveToast, showToast, t]);

  const press = useCallback(() => {
    if (!locked) {
      setOpen(true);
      return;
    }
    void triggerImpactHaptic(settings.hapticsEnabled);
    if (!dialShown) {
      showPassiveToast(t('2048 molada açılır', '2048 opens on break'));
      return;
    }
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(t('2048 oyunu molada açılır.', 'The 2048 game opens on your break.'));
    if (noteTimer.current) clearTimeout(noteTimer.current);
    setNote(true);
    noteTimer.current = setTimeout(() => setNote(false), GAME_NOTE_MS);
  }, [dialShown, locked, settings.hapticsEnabled, showPassiveToast, t]);
  const close = useCallback(() => setOpen(false), []);

  return { open, locked, note, onBreak: breakRunning(now), press, close };
}

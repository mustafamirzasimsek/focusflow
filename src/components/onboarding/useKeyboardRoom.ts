import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';
import { heightAboveKeyboard } from './firstFocus';

export interface KeyboardRoom {
  open: boolean;
  /** Klavyenin üstünde kalan yükseklik. Klavye inerken bir an daha durur: alttaki pay sayfa yerine kaymadan kalkarsa içerik sıçrar. */
  room: number | null;
  /** iPhone tarayıcısı yazı alanını göstermek için sayfayı kendi de iter; sayfa o kadar geri alınır. */
  shift: number;
}

const CLOSED: KeyboardRoom = { open: false, room: null, shift: 0 };
const SETTLE_MS = 420;

const readRoom = () => {
  const view = window.visualViewport;
  return view ? heightAboveKeyboard(document.documentElement.clientHeight, view) : null;
};

/** Ekran klavyesinin sayfadan ne kadar yer aldığı. */
export function useKeyboardRoom(): KeyboardRoom {
  const [state, setState] = useState(CLOSED);
  useEffect(() => {
    let settle: ReturnType<typeof setTimeout> | undefined;
    let open = false;
    const rise = (room: number, shift: number) => {
      clearTimeout(settle);
      open = true;
      setState((was) => (was.open && was.room === room && was.shift === shift ? was : { open: true, room, shift }));
    };
    const fall = () => {
      if (!open) return;
      open = false;
      setState((was) => ({ open: false, room: was.room, shift: 0 }));
      settle = setTimeout(() => setState(CLOSED), SETTLE_MS);
    };

    if (Platform.OS === 'web') {
      const view = window.visualViewport;
      const look = () => {
        const room = readRoom();
        if (room === null || !view) fall();
        else rise(room, Math.max(0, view.pageTop));
      };
      view?.addEventListener('resize', look);
      view?.addEventListener('scroll', look);
      return () => {
        clearTimeout(settle);
        view?.removeEventListener('resize', look);
        view?.removeEventListener('scroll', look);
      };
    }
    const ios = Platform.OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (event) => rise(event.endCoordinates.screenY, 0));
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', fall);
    return () => {
      clearTimeout(settle);
      shown.remove();
      hidden.remove();
    };
  }, []);
  return state;
}

/**
 * Tarayıcıda klavye tam inene kadar bekler. Odak ekranı kadranını görünen yüksekliğe göre çizer; klavye
 * açıkken gösterilirse kadran önce küçük çıkar, sonra büyür.
 */
export function keyboardGone(): Promise<void> {
  const view = Platform.OS === 'web' ? window.visualViewport : null;
  if (!view || readRoom() === null) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(limit);
      view.removeEventListener('resize', look);
      resolve();
    };
    const look = () => { if (readRoom() === null) done(); };
    const limit = setTimeout(done, SETTLE_MS);
    view.addEventListener('resize', look);
  });
}

import { toastMs } from './toastLayout.ts';

/** Bildirimin düğmesi. Sesini ve titreşimini `run` verir; genel tuş sesi üstüne binmez. */
export interface ToastAction {
  label: string;
  run: () => void;
  /** Bir şeyi geri alır: düğmede geri al oku durur. */
  undo?: boolean;
  /** Başka bir düğme araya girerse kaybolmaz, sırası gelince yeniden sorulur. */
  keep?: boolean;
}

/** `true`, silinen görevi geri getiren düğmedir. */
export type ToastButton = boolean | ToastAction;

export interface ToastNews { message: string; button: ToastButton }

/** Sırada en çok bu kadar bildirim bekler; daha eskisi artık haber değildir. */
const WAITING = 3;

/**
 * Tek bildirim yeri. Düğmesi olan bildirim, kişi karar verene kadar durur: arada gelen haber sırasını bekler,
 * yalnız olanı tekrarlayan söz (`passing`) hiç gösterilmez.
 */
export function createToastDeck({ show, undoGone }: {
  show: (news: ToastNews | null) => void;
  /** Silinenleri geri getiren düğme ekrandan kalktı. */
  undoGone: () => void;
}) {
  let shown: ToastNews | null = null;
  let waiting: ToastNews[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;

  const present = (news: ToastNews) => {
    clearTimeout(timer);
    if (news.button !== true) undoGone();
    const { button } = news;
    shown = news;
    if (typeof button === 'object') {
      const run = () => {
        // Basılan düğmenin sözü bitmiştir; kendi cevabı onun yerine geçebilir.
        const asked = shown === news;
        if (asked) news.button = false;
        button.run();
        if (asked && shown === news) finish();
      };
      show({ message: news.message, button: { ...button, run } });
    } else show(news);
    timer = setTimeout(finish, toastMs(button !== false));
  };
  const wait = (news: ToastNews) => {
    if (waiting.some(({ message }) => message === news.message)) return;
    waiting = [...waiting, news].slice(-WAITING);
  };
  function finish() {
    clearTimeout(timer);
    const [next, ...rest] = waiting;
    waiting = rest;
    if (next) { present(next); return; }
    shown = null;
    undoGone();
    show(null);
  }

  return {
    say(message: string, button: ToastButton = false, passing = false) {
      const up = shown?.button ?? false;
      if (button === false && up !== false) {
        if (!passing) wait({ message, button });
        return;
      }
      if (shown && typeof up === 'object' && up.keep && button !== false) waiting = [shown, ...waiting].slice(0, WAITING);
      present({ message, button });
    },
    /** Sırası gelince söylenir; ekrandaki hiçbir bildirimin yerine geçmez. */
    later(message: string) {
      if (shown) wait({ message, button: false });
      else present({ message, button: false });
    },
    finish,
    /** Teklif geçerliliğini yitirdi: ekrandaysa kalkar, sıradaysa çıkar. */
    withdraw(action: ToastAction | null) {
      if (!action) return;
      waiting = waiting.filter(({ button }) => button !== action);
      if (shown?.button === action) finish();
    },
    busy: () => shown !== null,
    stop() { clearTimeout(timer); },
  };
}

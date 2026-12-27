import { isRecentPomodoroDeadline } from './pomodoroAlarmPolicy.ts';

/**
 * Telefon bildiriminin kararları. Bir bitişte tek ses çıkar: uygulama ekrandaysa kendi zili, değilse
 * telefonun bildirimi. Emin olunamayan her durumda sessiz kalmak yerine çalmak seçilir.
 */

/** Bitişe bu kadar kala bildirim yeniden kurulmaz: kurulu olan yolda, telefon geçmiş bir anı kabul etmez. */
const LEAD_MS = 500;

/**
 * Kurulu bildirime ne yapılacağı. `deadline`, sayaç işlemiyorsa `null`. `finishing`: süre kendi doldu ama
 * henüz kimse duyurmadı. Süresi dolmuş, turu kapanmamış sayaç da bildirimine dokunmaz.
 */
export function alertStep({ deadline, now, finishing }: {
  deadline: number | null; now: number; finishing: boolean;
}): 'schedule' | 'keep' | 'cancel' {
  if (deadline === null) return finishing ? 'keep' : 'cancel';
  return deadline - now > LEAD_MS ? 'schedule' : 'keep';
}

/**
 * Uygulama ekrandayken kapanan turda zil kimin. `activeSince` uygulamanın ekrana son geldiği an: süre dolarken
 * ekrandaysa bildirim susturulmuştur, zil uygulamanındır. Sonradan geldiyse önce telefona bakılır.
 */
export function finishBell({ deadline, now, activeSince }: {
  deadline: number; now: number; activeSince: number;
}): 'ring' | 'check' | 'late' {
  if (!isRecentPomodoroDeadline(deadline, now)) return 'late';
  return activeSince <= deadline ? 'ring' : 'check';
}

/** Telefon bu bitişi duyurdu mu. İzin yoksa ya da bilinmiyorsa duyurmamıştır. */
export function phoneRang({ allowed, shown, waiting, hushed, missed }: {
  allowed: boolean;
  /** Bildirim hâlâ telefonun listesinde. */
  shown: boolean;
  /** Bildirim daha gelmedi; kesin alarm izni yoksa Android dakikalarca geç kalabilir. */
  waiting: boolean;
  /** Bildirim geldi ama uygulama ekranda diye susturuldu. */
  hushed: boolean;
  /** Bu bitiş için bildirim kurulamadı. */
  missed: boolean;
}): boolean {
  if (!allowed) return false;
  // Listede yok, beklemiyor da: kişi dokunmuş ya da kaydırıp atmıştır.
  return shown || (!waiting && !hushed && !missed);
}

const MAX_ASKS = 2;
/** İlk soru yanıtsız kalırsa ikincisi bu başlangıçta gelir. */
const SECOND_ASK_AT = 3;

/** İzin sorusunun kaydı: ilk sorudan bu yana başlayan odaklar ve kaç kez sorulduğu. */
export interface AlertAsk { starts: number; asks: number }

const count = (value: unknown) => (Number.isSafeInteger(value) && Number(value) > 0 ? Number(value) : 0);

/** Yeni bir odak başladı. Saklanacak kaydı ve şimdi sorulup sorulmayacağını verir; soru hakkı bittiyse `null`. */
export function countFocusStart(saved: unknown): { record: AlertAsk; ask: boolean } | null {
  const { starts, asks } = (saved ?? {}) as Partial<Record<keyof AlertAsk, unknown>>;
  if (count(asks) >= MAX_ASKS) return null;
  if (count(asks) === 0) return { record: { starts: 1, asks: 1 }, ask: true };
  const started = count(starts) + 1;
  const ask = started >= SECOND_ASK_AT;
  return { record: { starts: started, asks: ask ? MAX_ASKS : 1 }, ask };
}

/** Kişi soruya yanıt verdi: telefonun kendi penceresinde ne derse desin bir daha sorulmaz. */
export const ANSWERED: AlertAsk = { starts: 0, asks: MAX_ASKS };

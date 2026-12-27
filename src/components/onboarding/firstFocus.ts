import { shouldShowOnboardingOnBoot, type OnboardingPersistedState } from '../../storage/onboardingStorage.ts';
import { POMODORO_PRESETS, type PomodoroPreset } from '../../types/todo.ts';

/** `first`: yeni kişinin tek sayfası. `story`: dört sayfalık tanıtım. `tour`: tema seçimi ve kısa tur. */
export type OnboardingFlow = 'first' | 'story' | 'tour';

/** Rehberin nereden açıldığı, neyin gösterileceğini belirler. */
export const FLOW_FOR = { launch: 'first', preview: 'story', replay: 'story', tour: 'tour' } as const satisfies Record<string, OnboardingFlow>;

/** Uygulama açılırken ne gösterilir. Tanıtımı bitirmiş kişiye hiçbir şey. */
export function flowOnLaunch(state: OnboardingPersistedState, devTools: boolean): OnboardingFlow | null {
  return shouldShowOnboardingOnBoot(state, devTools) ? FLOW_FOR.launch : null;
}

export const FIRST_TASK_MAX = 80;

/** Yazılan işin kaydedilecek adı: aradaki boşluklar teke iner, en çok 80 harf. Boş dönerse yazı yok demektir. */
export function firstTaskTitle(typed: string): string {
  const letters = [...typed.replace(/\s+/g, ' ').trim()];
  return letters.slice(0, FIRST_TASK_MAX).join('').trimEnd();
}

/** Kısadan uzuna hazır süreler; ilk seçili olan her zamanki 25 dakikadır. */
export const FIRST_DURATIONS: readonly PomodoroPreset[] = [...POMODORO_PRESETS].sort((a, b) => a.focusMinutes - b.focusMinutes);
export const FIRST_CHOICE: PomodoroPreset = POMODORO_PRESETS.find((preset) => preset.focusMinutes === 25) ?? POMODORO_PRESETS[0];

export function startLabel({ focusMinutes }: Pick<PomodoroPreset, 'focusMinutes'>): readonly [tr: string, en: string] {
  return [`${focusMinutes} dakika odaklan`, `Focus for ${focusMinutes} minutes`];
}

/** Tarayıcının adres çubuğu da ekranı biraz kısaltır; klavye bundan hep uzundur. */
const SHORTEST_KEYBOARD = 120;

/**
 * Ekran klavyesi açıksa sayfadan geriye kalan yükseklik, değilse null. Tarayıcı klavyeyi ayrıca söylemez,
 * yalnız görünen alanı kısaltır. İki parmakla büyütünce de alan kısalır; o klavye sayılmaz.
 */
export function heightAboveKeyboard(page: number, view: { height: number; scale: number }): number | null {
  if (Math.abs(view.scale - 1) > 0.02 || page - view.height < SHORTEST_KEYBOARD) return null;
  return view.height;
}

/** Aynı genişlikte en uzun hâl: klavye açılınca sayfa yeniden dizilmez, telefon çevrilince yeniden ölçülür. */
export function steadyHeight(before: { width: number; tall: number }, now: { width: number; height: number }): number {
  return before.width === now.width ? Math.max(before.tall, now.height) : now.height;
}

/**
 * Klavye açılınca sayfanın ne kadar yukarı kayacağı: ana tuş görünene kadar, ama başlık ekrandan çıkmadan.
 * Zaten sığıyorsa sayfa yerinden oynamaz.
 */
export function liftForKeyboard({ top, bottom, room }: { top: number; bottom: number; room: number }): number {
  return Math.max(0, Math.min(top, bottom - room));
}

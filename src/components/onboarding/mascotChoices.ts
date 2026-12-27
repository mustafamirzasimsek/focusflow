export const MASCOT_OPTIONS = [
  { id: 'buti', name: { tr: 'Buti', en: 'Buti' }, description: { tr: 'Orijinal robot', en: 'The original robot' } },
  { id: 'luma', name: { tr: 'Luma', en: 'Luma' }, description: { tr: 'Işık tilkisi', en: 'A little fox' } },
  { id: 'miso', name: { tr: 'Miso', en: 'Miso' }, description: { tr: 'Minik filiz', en: 'A tiny sprout' } },
  { id: 'orbit', name: { tr: 'Orbit', en: 'Orbit' }, description: { tr: 'Cep gezegeni', en: 'A pocket planet' } },
] as const;

export type MascotId = typeof MASCOT_OPTIONS[number]['id'];

/** Açık Hava'nın kendi yol arkadaşı. Seçilmez ve saklanmaz: o dünyaya girince gelir, çıkınca seçilen maskot yerindedir. */
export const PUF = { id: 'puf', name: { tr: 'Puf', en: 'Puf' } } as const;
export type CompanionId = MascotId | typeof PUF.id;

/** Ekranda eşlik eden maskot: Açık Hava'da Puf, öbür temalarda kişinin seçtiği. */
export function companionFor(mascot: MascotId | null, openAir: boolean): CompanionId {
  return openAir ? PUF.id : mascot ?? 'buti';
}

export function companionName(id: CompanionId, language: 'tr' | 'en'): string {
  return (id === PUF.id ? PUF : MASCOT_OPTIONS.find(option => option.id === id) ?? MASCOT_OPTIONS[0]).name[language];
}

export const MASCOT_STORAGE_KEY = '@butino/mascot_v1';

export function parseMascotId(value: unknown): MascotId | null {
  return MASCOT_OPTIONS.find(option => option.id === value)?.id ?? null;
}

export function needsFirstMascot(completedOnboarding: boolean, mascot: MascotId | null): boolean {
  return !completedOnboarding && mascot === null;
}

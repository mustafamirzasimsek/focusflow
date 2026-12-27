import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { companionFor, companionName, MASCOT_STORAGE_KEY, parseMascotId, type CompanionId, type MascotId } from '@/components/onboarding/mascotChoices';
import { useAppTheme } from '@/theme/ThemeContext';
import { isOpenAir } from '@/types/todo';

interface MascotState {
  mascot: MascotId | null;
  mascotHydrated: boolean;
  editingMascot: boolean;
  openMascotPicker: () => void;
  cancelMascotPicker: () => void;
  chooseMascot: (id: string) => void;
}

const MascotContext = createContext<MascotState | null>(null);

export function MascotProvider({ children }: { children: React.ReactNode }) {
  const [mascot, setMascot] = useState<MascotId | null>(null);
  const [mascotHydrated, setMascotHydrated] = useState(false);
  const [editingMascot, setEditingMascot] = useState(false);
  const saving = useRef(false);
  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(MASCOT_STORAGE_KEY)
      .then((raw) => { if (active) setMascot(parseMascotId(raw)); })
      .catch(() => {})
      .finally(() => { if (active) setMascotHydrated(true); });
    return () => { active = false; };
  }, []);
  const openMascotPicker = useCallback(() => setEditingMascot(true), []);
  const cancelMascotPicker = useCallback(() => { if (!saving.current) setEditingMascot(false); }, []);
  const chooseMascot = useCallback((value: string) => {
    const id = parseMascotId(value);
    if (!id || saving.current) return;
    saving.current = true;
    void AsyncStorage.setItem(MASCOT_STORAGE_KEY, id).catch(() => {}).finally(() => {
      setMascot(id);
      setEditingMascot(false);
      saving.current = false;
    });
  }, []);
  const state = useMemo(() => ({ mascot, mascotHydrated, editingMascot, openMascotPicker, cancelMascotPicker, chooseMascot }),
    [mascot, mascotHydrated, editingMascot, openMascotPicker, cancelMascotPicker, chooseMascot]);
  return <MascotContext.Provider value={state}>{children}</MascotContext.Provider>;
}

export function useMascot(): MascotState {
  const context = useContext(MascotContext);
  if (!context) throw new Error('useMascot requires MascotProvider');
  return context;
}

/** Ekranda eşlik eden maskot. Açık Hava'nın kendi arkadaşı vardır; seçilen maskot orada değişmeden bekler. */
export function useCompanion(): CompanionId {
  const { mascot } = useMascot();
  return companionFor(mascot, isOpenAir(useAppTheme().palette.mode));
}

export function useMascotName() {
  return companionName(useCompanion(), 'tr');
}

export function withMascotName(text: string, name: string) {
  return text.replace(/\bButi\b/g, name);
}

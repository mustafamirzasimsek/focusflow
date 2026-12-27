import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { KeyValueStore } from './guardedJson';

/** A running timer belongs to one browser tab on the web, and to the device everywhere else. */
export const timerStorage: KeyValueStore = Platform.OS === 'web' ? {
  getItem: async (key) => window.sessionStorage.getItem(key),
  setItem: async (key, value) => { window.sessionStorage.setItem(key, value); },
} : AsyncStorage;

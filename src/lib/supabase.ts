/* eslint @typescript-eslint/no-require-imports: "off" */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import type * as SupabaseClientModule from './supabaseClient';
import { createWebAuthStorage } from './webAuthStorage';

export const emailWebRedirect = 'https://mustafamirzasimsek.github.io/focusflow/profile';
const wantsFirstPartyEmail = Platform.OS === 'web' && process.env.EXPO_PUBLIC_BUTINO_EMAIL_AUTH === 'true';
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

const hasPublishableKey = /^sb_publishable_[A-Za-z0-9_-]+$/.test(supabasePublishableKey);

export const emailWebAccounts = wantsFirstPartyEmail &&
  supabaseUrl === 'https://cxfccpmgdxycfsgsolti.supabase.co' &&
  hasPublishableKey;
/** Native builds that talk to the same Supabase project can reset passwords on the web page. */
export const sharesWebAccountProject = supabaseUrl === 'https://cxfccpmgdxycfsgsolti.supabase.co';
export const isSupabaseConfigured = wantsFirstPartyEmail
  ? emailWebAccounts
  : supabaseUrl.length > 0 && hasPublishableKey;

// Builds without an account server leave the package out: Metro resolves this comparison while bundling and
// drops the branch, so the guest site does not download it. Every configured build has the address, and it
// still loads synchronously: the client must read an email link before anything else changes the URL.
const createClient = supabaseUrl !== ''
  ? (require('./supabaseClient') as typeof SupabaseClientModule).createClient
  : null;

const ExpoStorageAdapter = {
  getItem: (key: string) => {
    if (typeof window === 'undefined') return Promise.resolve(null);
    return AsyncStorage.getItem(key);
  },
  setItem: (key: string, value: string) => {
    if (typeof window === 'undefined') return Promise.resolve();
    return AsyncStorage.setItem(key, value);
  },
  removeItem: (key: string) => {
    if (typeof window === 'undefined') return Promise.resolve();
    return AsyncStorage.removeItem(key);
  },
};

const webStorage = isSupabaseConfigured && Platform.OS === 'web' && typeof window !== 'undefined'
  ? createWebAuthStorage(
      window,
      `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`,
      Array.from(window.crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join(''),
    )
  : null;

export const supabase: SupabaseClient | null = isSupabaseConfigured && createClient
  ? createClient(supabaseUrl, supabasePublishableKey, {
      auth: {
        storage: webStorage?.storage ?? ExpoStorageAdapter,
        ...(webStorage ? { storageKey: webStorage.storageKey } : {}),
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: emailWebAccounts,
        flowType: emailWebAccounts ? 'pkce' : 'implicit',
      },
    })
  : null;

// The SDK can exchange the email link before fonts and the React provider
// have loaded. Capture its verified event at client creation, not from the URL.
let capturedRecoveryUserId: string | null = null;
if (emailWebAccounts && supabase) {
  supabase.auth.onAuthStateChange((event, session) => {
    const id = session?.user.id ?? null;
    if (event === 'PASSWORD_RECOVERY') {
      capturedRecoveryUserId = id;
    } else if (event === 'SIGNED_OUT' || (id && id !== capturedRecoveryUserId)) {
      capturedRecoveryUserId = null;
    }
  });
}
export const readCapturedRecoveryUserId = () => capturedRecoveryUserId;
export const clearCapturedRecoveryUserId = () => { capturedRecoveryUserId = null; };

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { privacyPath } from '../scripts/assemble-public-site.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

test('local app-data sync stays disabled until a consent design exists', () => {
  const provider = read('src/context/AppDataContext.tsx');
  assert.match(provider, /export const appDataSyncEnabled: boolean = false;/);
  assert.match(provider, /const syncNow: \(\) => Promise<void> = \(\) => Promise\.resolve\(\);/);
  const runtime = new URL('src/', root);
  for (const path of readdirSync(runtime, { recursive: true })) {
    if (!/\.tsx?$/.test(path) || path === 'storage/cloudSync.ts') continue;
    const source = readFileSync(new URL(path, runtime), 'utf8');
    assert.doesNotMatch(source, /(?:import|export)[^;]*?['"][^'"]*cloudSync['"]/s, path);
    assert.doesNotMatch(source, /\.from\(\s*['"](?:todos|pomodoro_sessions)['"]\s*\)/, path);
  }
});

test('guest configuration does not create an auth client when credentials are absent', () => {
  const source = read('src/lib/supabase.ts');
  assert.match(source, /EXPO_PUBLIC_BUTINO_EMAIL_AUTH === 'true'/);
  assert.match(source, /const hasPublishableKey = .*sb_publishable_.*\.test\(supabasePublishableKey\)/);
  assert.match(source, /const isSupabaseConfigured = wantsFirstPartyEmail\s*\? emailWebAccounts\s*:\s*supabaseUrl\.length > 0 && hasPublishableKey/);
  assert.match(source, /const supabase: SupabaseClient \| null = isSupabaseConfigured && createClient\s*\? createClient\([\s\S]*?\)\s*:\s*null;/);
});

test('the account package is bundled only with an account server, and then starts synchronously', () => {
  const source = read('src/lib/supabase.ts');
  // Metro can drop the package only while the condition is a plain comparison of the build's own value.
  assert.match(source, /const supabaseUrl = process\.env\.EXPO_PUBLIC_SUPABASE_URL \?\? '';/);
  assert.match(source, /const createClient = supabaseUrl !== ''\s*\? \(require\('\.\/supabaseClient'\) as [^)]+\)\.createClient\s*: null;/);
  // Email links carry a one-time code in the URL. The client and its recovery listener exist before the module ends.
  assert.doesNotMatch(source, /import\(|\bawait\b|setTimeout/);
  const created = source.indexOf('? createClient(');
  const listening = source.indexOf('supabase.auth.onAuthStateChange(');
  assert.ok(created > 0 && listening > created);
  const runtime = new URL('src/', root);
  for (const path of readdirSync(runtime, { recursive: true })) {
    if (!/\.tsx?$/.test(path) || path === 'lib/supabaseClient.ts') continue;
    assert.doesNotMatch(readFileSync(new URL(path, runtime), 'utf8'), /^(?:import(?! type\b)|export)[^;]*?['"]@supabase\//m, path);
  }
});

test('tracked SQL scopes authenticated account rows and writes to their owner', () => {
  const sql = read('supabase/schema.sql').toLowerCase();
  const policies = [...sql.matchAll(/create policy (\w+) on public\.(\w+)\s+(.*?);/gs)];
  for (const [table, owner, commands] of [
    ['profiles', 'id', ['select', 'insert', 'update']],
    ['todos', 'user_id', ['select', 'insert', 'update', 'delete']],
    ['pomodoro_sessions', 'user_id', ['select', 'insert', 'delete']],
  ]) {
    assert.ok(sql.includes(`alter table public.${table} enable row level security;`));
    const tablePolicies = policies.filter(([, , target]) => target === table);
    assert.equal(tablePolicies.length, commands.length, table);
    for (const command of commands) {
      const [, , , policy] = tablePolicies.find(([, , , statement]) => statement.startsWith(`for ${command} to authenticated`)) ?? [];
      assert.ok(policy, `${table}:${command}`);
      const guard = `((select auth.uid()) = ${owner})`;
      if (command !== 'insert') assert.ok(policy.includes(`using ${guard}`), policy);
      if (command !== 'select' && command !== 'delete') assert.ok(policy.includes(`with check ${guard}`), policy);
    }
  }
});

test('accounts can be deleted in-app, only by their owner, without touching device data', () => {
  for (const path of ['supabase/schema.sql']) {
    const sql = read(path).toLowerCase();
    const fn = sql.match(/create or replace function public\.delete_own_account\(\)([\s\S]*?)\$\$;/)?.[1] ?? '';
    assert.ok(fn.includes('security definer'), path);
    assert.ok(fn.includes("set search_path = ''"), path);
    assert.match(fn, /caller uuid := \(select auth\.uid\(\)\)/, path);
    assert.match(fn, /if caller is null then\s+raise exception/, path);
    assert.match(fn, /delete from auth\.users where id = caller;/, path);
    assert.ok(sql.includes('revoke execute on function public.delete_own_account() from public, anon, authenticated;'), path);
    assert.ok(sql.includes('grant execute on function public.delete_own_account() to authenticated;'), path);
  }
  const auth = read('src/context/AuthContext.tsx');
  const body = auth.slice(auth.indexOf('const deleteAccount'), auth.indexOf('const updateProfile'));
  assert.match(body, /supabase\.rpc\('delete_own_account'\)/);
  assert.doesNotMatch(body, /AsyncStorage|removeItem|clear\(/);
  assert.match(read('src/app/(tabs)/profile.tsx'), /<DeleteAccountCard /);
});

test('native sign-in copy does not promise cloud sync while data stays on the device', () => {
  const card = read('src/components/auth/AuthTerminalCard.tsx');
  assert.doesNotMatch(card, /Cloud synced|sync securely|across all your devices|sync your local tasks/i);
  assert.doesNotMatch(card, /bulutla eşitlen|güvenle eşitlen|senkronize et|Bulut bağlı/);
});

test('a KVKK privacy notice exists and is reachable where data is collected and from Settings', () => {
  const notice = read('docs/aydinlatma-metni.md');
  for (const part of ['Veri sorumlusu', 'amaçlarla', 'Toplama yöntemi ve hukuki sebep', 'Kimlere ve hangi amaçla aktarılır', '11. maddesi', 'Butino Privacy Notice']) {
    assert.ok(notice.includes(part), part);
  }
  // The source is private, so the app opens the page that every web build makes from this text.
  assert.ok(read('src/utils/legalLinks.ts').includes(`'https://mustafamirzasimsek.github.io${privacyPath}'`));
  // The controller and contact address come from the owner; keep them in both languages.
  assert.match(notice, /geliştiricisi Mustafa Mirza Şimşek'tir/);
  assert.match(notice, /The data controller is Mustafa Mirza Şimşek/);
  assert.ok(notice.split('mailto:Butinnooo@gmail.com').length - 1 >= 4);
  assert.match(read('docs/web-account-privacy.md'), /mailto:Butinnooo@gmail\.com/);
  for (const path of ['src/components/auth/AuthTerminalCard.tsx', 'src/components/auth/EmailWebCard.tsx', 'src/components/hud/SettingsModal.tsx']) {
    assert.match(read(path), /onPress=\{openPrivacyNotice\}/, path);
  }
});

test('deleting an account on a server without the function explains it instead of failing silently', () => {
  const helper = read('src/utils/accountDeletion.ts');
  assert.match(helper, /'PGRST202'/);
  const auth = read('src/context/AuthContext.tsx');
  assert.match(auth, /isMissingDeleteAccountFunction\(error\)/);
  assert.match(auth, /henüz etkin değil\. Hesabın ve kayıtların değişmedi/);
});

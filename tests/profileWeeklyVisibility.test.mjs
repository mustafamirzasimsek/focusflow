import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const get = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
test('weekly card is independent of auth and recent sessions expansion', () => {
  const profile = get('../src/app/(tabs)/profile.tsx');
  assert.equal(profile.match(/<FocusInsightsCard\b/g)?.length, 1);
  assert.match(profile, /<FocusInsightsCard[\s\S]*?\{authLoading \? \(/);
  const insights = get('../src/components/profile/FocusInsightsCard.tsx');
  assert.match(insights, /testID="weekly-focus-chart"[\s\S]*?series\.map/);
  assert.match(insights, /\{isPro \? \([\s\S]*?<Collapsible open=\{showSessions\}/);
  assert.match(get('../src/components/ui/Collapsible.tsx'), /if \(!mounted\) return null;/);
  assert.doesNotMatch(insights, /activeTab|aria-hidden=\{!showSessions/);
});

test('private account link is explicitly gated, separate from the actual credential card', () => {
  const profile = get('../src/app/(tabs)/profile.tsx');
  assert.match(profile, /EXPO_PUBLIC_BUTINO_PRIVATE_PREVIEW === 'true'[\s\S]*?<Link href=\{emailWebRedirect\} target="_blank" rel="noopener noreferrer"/);
  assert.match(profile, /emailWebAccounts \? <EmailWebCard \/> : null/);
});

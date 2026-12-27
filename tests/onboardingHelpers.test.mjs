import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FLOW_FOR, flowOnLaunch } from '../src/components/onboarding/firstFocus.ts';
import { getOnboardingScenes } from '../src/components/onboarding/onboardingData.ts';
import {
  DEFAULT_ONBOARDING_STATE,
  isOnboardingDevToolsEnabled,
  shouldShowOnboardingOnBoot,
} from '../src/storage/onboardingStorage.ts';

test('shouldShowOnboardingOnBoot shows onboarding on first launch in both dev and prod', () => {
  assert.equal(shouldShowOnboardingOnBoot(DEFAULT_ONBOARDING_STATE, false), true);
  assert.equal(shouldShowOnboardingOnBoot(DEFAULT_ONBOARDING_STATE, true), true);
});

test('shouldShowOnboardingOnBoot hides onboarding when completed without devForceShow', () => {
  const completedState = { completed: true, devForceShow: false };
  assert.equal(shouldShowOnboardingOnBoot(completedState, false), false);
  assert.equal(shouldShowOnboardingOnBoot(completedState, true), false);
});

test('shouldShowOnboardingOnBoot honors devForceShow in dev but ignores it in prod', () => {
  const forcedCompletedState = { completed: true, devForceShow: true };
  assert.equal(shouldShowOnboardingOnBoot(forcedCompletedState, true), true);
  assert.equal(shouldShowOnboardingOnBoot(forcedCompletedState, false), false);
});

test('shouldShowOnboardingOnBoot shows onboarding again after completion is reset', () => {
  const resetState = { completed: false, devForceShow: false };
  assert.equal(shouldShowOnboardingOnBoot(resetState, false), true);
  assert.equal(shouldShowOnboardingOnBoot(resetState, true), true);
});

test('a first launch opens the one page, a person who finished it sees nothing', () => {
  assert.equal(flowOnLaunch(DEFAULT_ONBOARDING_STATE, false), 'first');
  assert.equal(flowOnLaunch({ completed: true, devForceShow: false }, false), null);
  assert.equal(flowOnLaunch({ completed: true, devForceShow: false }, true), null);
  assert.equal(flowOnLaunch({ completed: true, devForceShow: true }, false), null);
  assert.equal(flowOnLaunch({ completed: true, devForceShow: true }, true), 'first');
});

test('replay and preview keep the whole story, the tour keeps its own way in', () => {
  assert.deepEqual(FLOW_FOR, { launch: 'first', preview: 'story', replay: 'story', tour: 'tour' });
  assert.equal(getOnboardingScenes('tr').length, 4);
  assert.equal(getOnboardingScenes('en').length, 4);
});

test('Settings opens the introduction and the quick tour outside the developer tools', () => {
  const settings = readFileSync(new URL('../src/components/hud/SettingsModal.tsx', import.meta.url), 'utf8');
  const everyone = settings.slice(0, settings.indexOf('{isDevToolsEnabled ? ('));
  assert.match(everyone, /renderOnboardingEntry\('story', t\('Tanıtımı izle', 'Watch the introduction'\)/);
  assert.match(everyone, /renderOnboardingEntry\('tour', t\('Kısa tur', 'Quick tour'\)/);
});

test('isOnboardingDevToolsEnabled returns false in non-dev Node environment', () => {
  assert.equal(isOnboardingDevToolsEnabled(), false);
});

test('onboarding has a distinct, matching final scene in Turkish and English', () => {
  const tr = getOnboardingScenes('tr');
  const en = getOnboardingScenes('en');
  assert.deepEqual(tr.map((scene) => scene.id), en.map((scene) => scene.id));
  assert.equal(new Set(tr.map((scene) => scene.id)).size, tr.length);
  assert.deepEqual(tr.map(({ id }) => id), ['tasks', 'focus', 'dates', 'launch']);
  assert.match(tr[2].title, /tarih/);
  assert.match(en[2].title, /dates/);
  assert.equal(tr.at(-1).id, 'launch');
  assert.equal(tr.at(-1).primaryLabel, 'Başlayalım');
  assert.equal(en.at(-1).primaryLabel, "Let's get started");
});

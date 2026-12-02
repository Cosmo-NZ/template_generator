// The generator remembers its whole form in this browser, so nothing is lost on a trip to the
// layout editor. localStorage is stood in for by a Map.

import { test } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k)
};
const { loadGeneratorSettings, saveGeneratorSettings, loadViewChoices, saveViewChoices, resetSettings, restoreSettings } = await import('../src/app/storage.js');
const { normalizeOptions, DEFAULT_OPTIONS } = await import('../src/core/settings.js');

test('generator settings come back as they were saved', () => {
  assert.deepEqual(loadGeneratorSettings(), {}, 'nothing saved yet');
  const o = normalizeOptions({ name: 'Garden Planner', year: 2027, weekStart: 0, font: 'bitter', schedStart: 420, schedEnd: 1140,
    interval: 60, notesPages: 3, cover: false });
  saveGeneratorSettings({ ...o, layout: 'classic', previewType: 'month', fileName: 'garden-2027' });
  const back = loadGeneratorSettings();
  assert.deepEqual(back, { name: 'Garden Planner', year: 2027, weekStart: 0, font: 'bitter', schedStart: 420, schedEnd: 1140,
    interval: 60, notesPages: 3, cover: false, layout: 'classic', fileName: 'garden-2027', previewType: 'month' });
  // The view choices are kept apart (the editor shares them), so they aren't duplicated here.
  assert.ok(!('pageShape' in back) && !('theme' in back));

  saveViewChoices({ ...o, pageShape: '16x10' });
  const restored = normalizeOptions({ ...DEFAULT_OPTIONS, ...back, ...loadViewChoices() });
  assert.equal(restored.name, 'Garden Planner');
  assert.equal(restored.pageShape, '16x10', 'a page shape chosen in the editor wins');
});

test('broken or foreign saved data is ignored', () => {
  store.set('plannerTemplate.settings', '{not json');
  assert.deepEqual(loadGeneratorSettings(), {});
  store.set('plannerTemplate.settings', JSON.stringify({ name: 'X', evil: '<script>' }));
  assert.deepEqual(loadGeneratorSettings(), { name: 'X' }, 'only known fields are read');
  store.set('plannerTemplate.settings', JSON.stringify({ font: 'comic-sans', year: 'soon' }));
  const o = normalizeOptions({ ...DEFAULT_OPTIONS, ...loadGeneratorSettings() });
  assert.equal(o.font, DEFAULT_OPTIONS.font, 'an unknown font falls back to the default');
});

test('reset forgets the settings (but not the saved layout), and undo puts them back', () => {
  store.clear();
  saveGeneratorSettings({ name: 'Garden Planner', year: 2027 });
  saveViewChoices({ pageShape: 'a4', leftHanded: true, tabPosition: 'left', weekNumber: true });
  store.set('plannerTemplate.theme', 'sage');
  store.set('plannerTemplate.holidays', '{"country":"AU","region":"*"}');
  store.set('plannerTemplate.custom.v1', '{"my":"layout"}');
  const saved = new Map(store);

  const before = resetSettings();
  assert.deepEqual(loadGeneratorSettings(), {});
  assert.deepEqual(loadViewChoices(), {});
  assert.equal(store.get('plannerTemplate.theme'), undefined);
  assert.equal(store.get('plannerTemplate.holidays'), undefined);
  assert.equal(store.get('plannerTemplate.custom.v1'), '{"my":"layout"}', 'the custom layout is kept');

  restoreSettings(JSON.parse(JSON.stringify(before)));      // as it comes back from sessionStorage
  assert.deepEqual(new Map(store), saved, 'everything exactly as before');

  // Undo after a reset when nothing had been saved leaves nothing saved.
  store.clear();
  restoreSettings(resetSettings());
  assert.equal(store.size, 0);
});

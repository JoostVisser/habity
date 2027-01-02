// The complication (src/plugin/index.js), run as the phone app does: fresh for each request.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { plugin } = require('../package.json').pebble;

const SCRIPT = fs.readFileSync(path.join(__dirname, '..', plugin.script), 'utf8');
const FOUR = Date.UTC(2026, 11, 19, 3) / 1000; // 04:00 in the winter of the Netherlands
const COUNT = JSON.stringify({ done: 2, total: 6, until: FOUR });

test('the count is there as short text, long text and a number with its range', () => {
  assert.deepEqual(ask(COUNT, FOUR - 1).instances, [{
    instanceId: 'today',
    properties: {
      name: { shortText: { text: 'Habits' } },
      done: {
        shortText: { text: '2/6' },
        longText: { text: '2 of 6 habits' },
        numericValue: { value: 2, min: 0, max: 6 }
      }
    }
  }]);
});

test('which habits are full, kept for the reminders, is never told', () => {
  const withSlots = JSON.stringify({ ...JSON.parse(COUNT), slots: 48 });
  assert.deepEqual(ask(withSlots, FOUR - 1), ask(COUNT, FOUR - 1));
});

test('the count is valid until 04:00', () => {
  assert.equal(ask(COUNT, FOUR - 1).validUntilMs, FOUR * 1000);
});

test('from 04:00 on, nothing is done, also days later', () => {
  for (const now of [FOUR, FOUR + 3 * 86400]) {
    const answer = ask(COUNT, now);
    const { done } = answer.instances[0].properties;
    assert.deepEqual([done.shortText.text, done.longText.text, done.numericValue.value], ['0/6', '0 of 6 habits', 0]);
    assert.equal('validUntilMs' in answer, false); // true until the watch sends another one
  }
});

test('no reading before the first count, without habits, or from a text that can\'t be read', () => {
  for (const stored of [null, JSON.stringify({ done: 0, total: 0, until: FOUR }), '{']) {
    assert.deepEqual(ask(stored, FOUR - 1), { instances: [] });
  }
});

test('the manifest declares each property and shape that is answered', () => {
  const [source] = plugin.sources;
  const { properties } = ask(COUNT, FOUR - 1).instances[0];
  assert.deepEqual([source.category, source.items], ['habits', ['progress_today']]);
  assert.deepEqual(Object.fromEntries(Object.entries(properties).map(([name, shapes]) => [name, Object.keys(shapes)])),
    source.properties);
});

test('another source is refused', () => {
  for (const request of [{ category: 'habits', item: 'today' }, { category: 'other', item: 'progress_today' }]) {
    assert.equal(ask(COUNT, FOUR - 1, request), 'PLUGIN_UNAVAILABLE');
  }
});

// What it answers at this time, in s, with this text stored: data, or an error's code.
function ask(stored, now, request = { category: 'habits', item: 'progress_today' }) {
  let handle;
  let answer;
  vm.runInNewContext(SCRIPT, {
    Pebble: { registerSourceHandler: (handler) => { handle = handler; } },
    localStorage: { getItem: (key) => (key === 'habity-count' ? stored : null) },
    Date: { now: () => now * 1000 },
    console: { log() {} }
  });
  handle(request, { data: (data) => { answer = data; }, error: (code) => { answer = code; } });
  return typeof answer === 'string' ? answer : JSON.parse(JSON.stringify(answer));
}

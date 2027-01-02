// The reminders (src/pkjs/reminders.js): which pins a phone has after each step, and which it touches for it.
process.env.TZ = 'Europe/Amsterdam';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createReminders } = require('../src/pkjs/reminders');
const { messageKeys } = require('../package.json').pebble;

const KEY = 'habity-reminders';
const MORNING = '2026-12-18T10:00'; // a Friday
const READ = { slot: 0, name: 'Read', time: '20:00' };
const SWIM = { slot: 1, name: 'Swim', time: '07:30' };

test('a reminder turned on: a pin for today and each of the next 7 days, each with a reminder at its time', async () => {
  const phone = start();
  await phone.save([READ]);
  assert.deepEqual(phone.ids(), days(18, 25).map((day) => `reminder-0-${day}`));
  for (const [i, pin] of phone.pins().entries()) {
    const time = new Date(2026, 11, 18 + i, 20).toISOString();
    assert.deepEqual(pin, {
      id: `reminder-0-2026-12-${18 + i}`,
      time,
      layout: {
        type: 'genericPin', title: 'Read', subtitle: 'Habit reminder', tinyIcon: 'system://images/NOTIFICATION_REMINDER'
      },
      reminders: [{
        time,
        layout: {
          type: 'genericReminder', title: 'Read', body: 'Habit reminder', tinyIcon: 'system://images/NOTIFICATION_REMINDER'
        }
      }]
    });
  }
});

test('each start adds only the days that are new, and none that has passed', async () => {
  const phone = await withRead();
  assert.deepEqual(await phone.startAt(MORNING), none());
  assert.deepEqual(await phone.startAt('2026-12-18T23:00'), none());
  assert.deepEqual(await phone.startAt('2026-12-19T10:00'), { added: ['reminder-0-2026-12-26'], deleted: [] });
  assert.deepEqual(await phone.startAt('2027-01-10T10:00'),
    { added: [10, 11, 12, 13, 14, 15, 16, 17].map((day) => `reminder-0-2027-01-${day}`), deleted: [] });
  assert.equal(Object.keys(phone.stored().pins).length, 8); // those that have passed are off the list
});

test('a time that has passed today, to the minute, starts tomorrow', async () => {
  for (const time of ['2026-12-18T20:30', '2026-12-18T20:00']) {
    const phone = start({ at: time });
    await phone.save([READ]);
    assert.deepEqual(phone.ids(), days(19, 25).map((day) => `reminder-0-${day}`));
  }
});

test('another time deletes today\'s if that has passed, and moves the others under the same ids', async () => {
  const phone = await withRead();
  assert.deepEqual(await phone.save([{ ...READ, time: '07:30' }]),
    { added: days(19, 25).map((day) => `reminder-0-${day}`), deleted: ['reminder-0-2026-12-18'] });
  assert.ok(phone.pins().every(({ time, reminders }) => time.endsWith('T06:30:00.000Z') && reminders[0].time === time));
});

test('a later time after today\'s popped up: today it comes again', async () => {
  const phone = await withRead();
  phone.clock('2026-12-18T20:30');
  await phone.save([{ ...READ, time: '21:00' }]);
  assert.equal(phone.app.get('reminder-0-2026-12-18').time, new Date(2026, 11, 18, 21).toISOString());
});

test('another name goes on every pin; the same Save again touches nothing', async () => {
  const phone = await withRead();
  assert.deepEqual(await phone.save([{ ...READ, name: 'Books' }]),
    { added: days(18, 25).map((day) => `reminder-0-${day}`), deleted: [] });
  assert.ok(phone.pins().every(({ layout, reminders }) => layout.title === 'Books' && reminders[0].layout.title === 'Books'));
  assert.deepEqual(await phone.save([{ ...READ, name: 'Books' }]), none());
});

test('turned off, or the habit removed: every pin to come is deleted, and today\'s that has passed stays', async () => {
  for (const change of [{ isOn: false }, { name: '' }]) {
    const phone = await withRead();
    phone.clock('2026-12-18T20:30');
    assert.deepEqual(await phone.save([{ ...READ, ...change }]),
      { added: [], deleted: days(19, 25).map((day) => `reminder-0-${day}`) });
    assert.deepEqual(phone.ids(), ['reminder-0-2026-12-18']);
    assert.deepEqual(phone.stored(), { choices: [], pins: {} });
  }
});

test('a Save that leaves a habit out, or says nothing of its reminder, leaves that alone', async () => {
  const phone = await withRead();
  assert.deepEqual(await phone.save([SWIM]).then(({ deleted }) => deleted), []);
  assert.deepEqual(phone.stored().choices, [READ, SWIM]);
  phone.reminders.saved({}, { [messageKeys.Name]: 'Read' }, [0, 1]);
  assert.deepEqual(phone.stored().choices, [READ, SWIM]);
});

test('a habit that the watch no longer has: a Save removes its reminder, though it leaves the slot out', async () => {
  const phone = await withRead();
  phone.choose([SWIM], [1]);
  await phone.settle();
  assert.deepEqual(phone.stored().choices, [SWIM]);
  assert.ok(phone.ids().every((id) => id.startsWith('reminder-1-')));
});

test('an empty or odd time becomes 20:00', async () => {
  for (const time of ['', undefined, '24:00', '8:00', 'soon']) {
    const phone = start();
    await phone.save([{ ...READ, time }]);
    assert.deepEqual(phone.stored().choices, [READ]);
  }
});

test('a full habit: only today\'s pin is deleted, at once; cleared before its time it is back', async () => {
  const phone = await withRead();
  await phone.save([SWIM]);
  phone.forget();
  phone.counted([0], '2026-12-19T04:00');
  assert.deepEqual(phone.touched(), { added: [], deleted: ['reminder-0-2026-12-18'] }); // nothing ran after it
  await phone.settle();
  assert.deepEqual(phone.touched().added, []);
  assert.deepEqual(await phone.startAt('2026-12-18T11:00'), none());

  phone.clock('2026-12-18T15:00');
  phone.counted([], '2026-12-19T04:00');
  await phone.settle();
  assert.deepEqual(phone.touched(), { added: ['reminder-0-2026-12-18'], deleted: [] });

  phone.counted([0], '2026-12-19T04:00');
  await phone.settle();
  phone.forget();
  phone.clock('2026-12-18T20:30');
  phone.counted([], '2026-12-19T04:00');
  await phone.settle();
  assert.deepEqual(phone.touched(), none());
});

test('the habit is full while its pins are still being added: today\'s is deleted at once and stays away', async () => {
  const phone = start();
  phone.choose([READ]);
  await microtasks(); // today's is in, the other days wait
  assert.deepEqual(phone.ids(), ['reminder-0-2026-12-18']);
  phone.counted([0], '2026-12-19T04:00');
  assert.deepEqual(phone.ids(), []);
  await phone.settle();
  assert.deepEqual(phone.ids(), days(19, 25).map((day) => `reminder-0-${day}`));
});

test('until 04:00 a reminder belongs to the day before', async () => {
  const phone = start({ at: '2026-12-19T01:00' });
  await phone.save([{ ...READ, time: '03:00' }]);
  phone.forget();
  phone.clock('2026-12-19T02:00');
  phone.counted([0], '2026-12-19T04:00');
  await phone.settle();
  assert.deepEqual(phone.touched(), { added: [], deleted: ['reminder-0-2026-12-19'] });
  assert.ok(phone.app.has('reminder-0-2026-12-20'));
});

test('a count from an earlier day, or one without the habits, holds nothing back', async () => {
  const phone = start();
  phone.counted([0], '2026-12-18T04:00');
  await phone.save([READ]);
  assert.equal(phone.pins().length, 8);
  phone.count = { done: 1, total: 1, until: seconds('2026-12-19T04:00') }; // from before the update
  assert.deepEqual(await phone.startAt('2026-12-18T11:00'), none());
});

test('when the clock changes, and in another time zone, the time on the clock stays', async () => {
  const phone = start({ at: '2027-03-27T10:00' });
  await phone.save([READ]);
  assert.deepEqual(phone.pins().slice(0, 2).map(({ time }) => time), ['2027-03-27T19:00:00.000Z', '2027-03-28T18:00:00.000Z']);
  try {
    process.env.TZ = 'Europe/London';
    const { added, deleted } = await phone.startAt('2027-03-27T11:00');
    assert.deepEqual([added.length, deleted.length], [8, 0]);
    assert.deepEqual(phone.pins().slice(0, 2).map(({ time }) => time), ['2027-03-27T20:00:00.000Z', '2027-03-28T19:00:00.000Z']);
  } finally {
    process.env.TZ = 'Europe/Amsterdam';
  }
});

test('the user hasn\'t answered yet: one insert makes the app ask, and the pins come after Allow', async () => {
  const phone = start({ permission: 'prompt' });
  await phone.save([READ]);
  assert.deepEqual([phone.asked, phone.ids(), phone.stored().pins], [1, [], {}]);
  assert.equal(phone.reminders.state(), 'prompt');
  await phone.wait(5000);
  phone.permission = 'granted';
  await phone.wait(5000);
  assert.deepEqual([phone.asked, phone.pins().length], [1, 8]);
  assert.equal(phone.reminders.state(), 'granted');
  assert.deepEqual(await phone.startAt(MORNING), none());
});

test('another Save while it waits for an answer makes the app ask again', async () => {
  const phone = start({ permission: 'prompt' });
  await phone.save([READ]);
  await phone.wait(5000);
  phone.counted([], '2026-12-19T04:00'); // not a Save
  assert.equal(phone.asked, 1);
  await phone.save([READ]);
  assert.equal(phone.asked, 2);
  phone.permission = 'granted'; // since the last look
  await phone.save([READ]);
  assert.deepEqual(phone.ids(), []); // or it is there and not listed
  await phone.wait(5000);
  assert.equal(phone.pins().length, 8);
});

test('no answer within 2 minutes: it looks again at the next start; nothing to add asks nothing', async () => {
  const phone = start({ permission: 'prompt' });
  await phone.reminders.sync();
  await phone.wait(300000);
  assert.deepEqual([phone.asked, phone.queries], [0, 1]);
  await phone.save([READ]);
  await phone.wait(300000);
  assert.deepEqual([phone.asked, phone.queries], [1, 26]);
  phone.permission = 'granted';
  await phone.startAt('2026-12-18T11:00');
  assert.equal(phone.pins().length, 8);
});

test('refused: nothing is added, and the pins to come are deleted', async () => {
  const phone = start({ permission: 'denied' });
  await phone.save([READ]);
  assert.deepEqual([phone.touched(), phone.stored().choices], [none(), [READ]]);

  const later = await withRead();
  later.permission = 'denied';
  assert.deepEqual(await later.startAt('2026-12-18T20:30'), { added: [], deleted: days(19, 25).map((day) => `reminder-0-${day}`) });
  assert.equal(later.reminders.state(), 'denied');
  later.permission = 'granted';
  await later.startAt('2026-12-18T21:00');
  assert.equal(later.pins().length, 8); // today's, and the next 7 days
});

test('without an answer about the permission nothing is added, and the next sync asks again', async () => {
  const phone = start({ permission: null });
  await phone.save([READ]);
  assert.deepEqual([phone.touched(), phone.logged.length], [none(), 1]);
  phone.permission = 'granted';
  phone.reminders.sync();
  await phone.settle();
  assert.equal(phone.pins().length, 8);
});

test('a Pebble app that never asks gets the pins; one without pins does nothing, and the choice is kept', async () => {
  const old = start({ hasPermissions: false });
  await old.save([READ]);
  assert.deepEqual([old.pins().length, old.reminders.state()], [8, 'granted']);
  const older = start({ hasPins: false });
  await older.save([READ]);
  assert.deepEqual([older.touched(), older.reminders.state(), older.stored().choices], [none(), 'unsupported', [READ]]);
});

test('a restore: a reminder follows its habit\'s name, the others go, and a second time changes nothing', async () => {
  const phone = await withRead();
  await phone.save([SWIM]);
  phone.forget();
  const habits = [{ slot: 0, name: 'Stretch' }, { slot: 1, name: 'Water' }, { slot: 2, name: 'Read' }];
  phone.reminders.restored(habits);
  await phone.settle();
  assert.deepEqual(phone.stored().choices, [{ ...READ, slot: 2 }]);
  assert.deepEqual(phone.ids(), days(18, 25).map((day) => `reminder-2-${day}`));
  phone.forget();
  phone.reminders.restored(habits);
  await phone.settle();
  assert.deepEqual(phone.touched(), none());
});

test('a restore with two habits of one name: each slot\'s own first, then in order', async () => {
  const two = [{ slot: 0, name: 'Walk', time: '08:00' }, { slot: 2, name: 'Walk', time: '18:00' }];
  const after = async (slots) => {
    const phone = start();
    await phone.save(two);
    for (let i = 0; i < 2; i++) phone.reminders.restored(slots.map((slot) => ({ slot, name: 'Walk' })));
    await phone.settle();
    return phone.stored().choices.map(({ slot, time }) => [slot, time]).sort();
  };
  assert.deepEqual(await after([1, 2]), [[1, '08:00'], [2, '18:00']]);
  assert.deepEqual(await after([3, 4]), [[3, '08:00'], [4, '18:00']]);
  assert.deepEqual(await after([2]), [[2, '18:00']]);
});

test('a pin that the user removed stays away', async () => {
  const phone = await withRead();
  phone.app.delete('reminder-0-2026-12-19');
  assert.deepEqual(await phone.startAt('2026-12-18T11:00'), none());
  await phone.startAt('2026-12-19T10:00');
  assert.equal(phone.app.has('reminder-0-2026-12-19'), false);
});

test('the nearest day goes first, a day at a time, and the next start goes on where it stopped', async () => {
  const phone = start();
  phone.choose([READ, SWIM]);
  await microtasks();
  assert.deepEqual(phone.ids(), ['reminder-0-2026-12-18']); // Swim's 07:30 has passed
  phone.tick();
  assert.deepEqual(phone.ids(), ['reminder-0-2026-12-18', 'reminder-0-2026-12-19', 'reminder-1-2026-12-19']);
  const { added } = await phone.startAt(MORNING);
  assert.equal(added.length, 12);
  assert.equal(phone.pins().length, 15);
});

test('a phone without room: a Save goes on, and no pin is left that could never be deleted', async () => {
  const phone = start();
  phone.isFull = true;
  await phone.save([READ]);
  assert.deepEqual(phone.ids(), []);

  const later = start({ stored: { [KEY]: JSON.stringify({ choices: [READ], pins: {} }) } });
  later.isFull = true;
  later.reminders.sync();
  await later.settle();
  assert.deepEqual(later.ids(), []);
  assert.ok(later.logged.every((line) => !line.includes('Read')));
});

test('a list that can\'t be read counts as none', () => {
  for (const text of ['{', 'null', '{}', '[]', '{"choices":{}}']) {
    const phone = start({ stored: { [KEY]: text } });
    phone.reminders.sync();
    assert.equal(phone.reminders.pageValues([{ slot: 0, name: 'Read' }])['Reminder[0]'], false);
  }
});

test('the page shows a reminder only for the habit that it was for', async () => {
  const phone = await withRead();
  const values = phone.reminders.pageValues([{ slot: 0, name: 'Read' }, { slot: 1, name: 'Swim' }]);
  assert.equal(Object.keys(values).length, 20);
  assert.deepEqual([values['Reminder[0]'], values['ReminderTime[0]']], [true, '20:00']);
  assert.deepEqual([values['Reminder[1]'], values['ReminderTime[1]'], values['Reminder[9]']], [false, '20:00', false]);
  for (const other of [[{ slot: 0, name: 'Books' }], []]) {
    assert.equal(phone.reminders.pageValues(other)['Reminder[0]'], false);
  }
});

async function withRead() {
  const phone = start();
  await phone.save([READ]);
  phone.forget();
  return phone;
}

function none() {
  return { added: [], deleted: [] };
}

function days(from, to) {
  return Array.from({ length: to - from + 1 }, (_, i) => `2026-12-${from + i}`);
}

function seconds(time) {
  return new Date(time).getTime() / 1000;
}

function microtasks() {
  return new Promise((resolve) => { setImmediate(resolve); });
}

// A phone whose Pebble app has the pins in `app`, by id. Without the permission it drops a pin in silence and
// counts it in `asked`, and with null it can't tell. save(list) saves the page with these reminders and no
// other habits, choose(list) does so without waiting for what follows, counted(slots, until) is the watch's count
// with those habits full, startAt(time) starts the app again. touched() are the ids added and deleted
// since forget(), which each of save and startAt begins with and answers. settle() runs what is due at once,
// tick() one of those, wait(ms) everything until then.
function start({ at = MORNING, permission = 'granted', stored = {}, hasPins = true, hasPermissions = true } = {}) {
  const store = new Map(Object.entries(stored));
  let time = new Date(at).getTime();
  let timers = [];
  let added = [];
  let deleted = [];

  const phone = {
    app: new Map(),
    asked: 0,
    queries: 0,
    logged: [],
    permission,
    count: null,
    isFull: false,
    ids: () => [...phone.app.keys()].sort((a, b) => a.slice(-10).localeCompare(b.slice(-10)) || a.localeCompare(b)),
    pins: () => phone.ids().map((id) => phone.app.get(id)),
    stored: () => JSON.parse(store.get(KEY)),
    clock: (next) => { time = new Date(next).getTime(); },
    forget: () => { added = []; deleted = []; },
    touched: () => ({ added, deleted }),
    counted(slots, until) {
      phone.count = { done: slots.length, total: 6, until: seconds(until), slots: slots.reduce((mask, slot) => mask | (1 << slot), 0) };
      phone.reminders.sync();
    },
    choose(list, inUse = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) {
      const answer = {};
      const msg = {};
      for (const { slot, name, time: clock, isOn = true } of list) {
        answer[`Reminder[${slot}]`] = { value: isOn };
        answer[`ReminderTime[${slot}]`] = { value: clock };
        msg[messageKeys.Name + slot] = name;
      }
      phone.reminders.saved(answer, msg, inUse);
    },
    async save(list) {
      phone.forget();
      phone.choose(list);
      await phone.settle();
      return phone.touched();
    },
    async startAt(next) {
      phone.clock(next);
      phone.forget();
      timers = [];
      phone.reminders = create();
      phone.reminders.sync();
      await phone.settle();
      return phone.touched();
    },
    tick: () => timers.shift().run(),
    settle: () => phone.wait(0),
    async wait(ms) {
      const end = time + ms;
      for (;;) {
        await microtasks();
        timers.sort((a, b) => a.due - b.due);
        if (timers.length === 0 || timers[0].due > end) break;
        const timer = timers.shift();
        time = timer.due;
        timer.run();
      }
      time = end;
    }
  };

  const timeline = {};
  if (hasPins) {
    timeline.insertTimelinePin = (pin) => {
      if (hasPermissions && phone.permission !== 'granted') return phone.asked++;
      assert.ok(new Date(pin.time) > time, 'a pin in the past would pop up at once');
      const listed = phone.stored().pins[pin.id];
      assert.ok(!listed || listed.at !== new Date(pin.time).getTime() || listed.title !== pin.layout.title,
        'listed before it is there: a stop in between would lose it');
      added.push(pin.id);
      phone.app.set(pin.id, pin);
    };
    timeline.deleteTimelinePin = (id) => {
      deleted.push(id);
      phone.app.delete(id);
    };
  }
  if (hasPermissions) {
    timeline.permissions = {
      query(name) {
        assert.equal(name, 'Timeline');
        phone.queries++;
        return phone.permission ? Promise.resolve(phone.permission) : Promise.reject(new Error('gone'));
      }
    };
  }

  function create() {
    return createReminders({
      timeline,
      schedule: (run, ms) => timers.push({ run, due: time + ms }),
      storage: {
        getItem: (key) => (store.has(key) ? store.get(key) : null),
        setItem(key, value) {
          if (phone.isFull) throw new Error('no room');
          store.set(key, value);
        }
      },
      now: () => new Date(time),
      keys: messageKeys,
      count: () => phone.count,
      log: (line) => phone.logged.push(line)
    });
  }

  phone.reminders = create();
  return phone;
}

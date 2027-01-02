// The settings page (src/pkjs/habits-page.js, page-frame.js): its decisions, such as which slot Add
// takes and what counts as a change, and the page itself on a stand-in for the browser (fake-page.js).
// Runs the functions as the page does, from their source text.
const test = require('node:test');
const assert = require('node:assert/strict');
const page = require('../src/pkjs/habits-page');
const frame = require('../src/pkjs/page-frame');
const { PAGE_CSS, HUES } = require('../src/pkjs/page-style');
const { readBackup, writeBackup, missingLines } = require('../src/pkjs/backup-text');
const { buildConfig } = require('../src/pkjs/clay-config');
const { SLOT_COLORS, PALETTE, LEAVE_OUT, toMessage } = require('../src/pkjs/settings');
const { fakePage, fromSource, linesOf, SAMPLE_NAMES } = require('./fake-page');
const { messageKeys } = require('../package.json').pebble;

const createHabitSlots = fromSource(page.createHabitSlots);
const describeBackup = fromSource(page.describeBackup);
const createChanges = fromSource(frame.createChanges);
const weekStrip = fromSource(frame.weekStrip);
const TEN = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

test('only slots with a habit show, each headed by its name', () => {
  const slots = open(SAMPLE_NAMES);
  assert.deepEqual(shown(slots), [0, 1, 2, 3, 4, 5]);
  assert.equal(slots.heading(0, 'Read'), 'Read');
  assert.equal(slots.heading(0, 'Read more'), 'Read more'); // follows the field
  assert.equal(slots.heading(0, ' '), 'Read'); // until it has another name
  slots.add();
  assert.equal(slots.heading(6, ''), 'New habit');
});

test('Add shows an empty slot below the last habit, up to ten', () => {
  const slots = open(SAMPLE_NAMES);
  assert.equal(slots.addState(), 'add');
  for (const slot of [6, 7, 8, 9]) {
    assert.equal(slots.addState(), 'add');
    assert.equal(slots.add(), slot);
  }
  assert.equal(slots.addState(), 'full');
  assert.equal(slots.add(), -1);
});

test('Add takes a gap higher up only when nothing is free below the last habit', () => {
  const slots = open(['A', '', '', 'D', '', 'F', '', 'H']);
  assert.deepEqual([slots.add(), slots.add(), slots.add(), slots.add()], [1, 2, 4, 6]);
  assert.equal(open(['A', '', 'C', '', '', '', '', '']).add(), 3);
});

test('the habits stand in the watch\'s order, or in that of the slots when there is none', () => {
  const slots = open(SAMPLE_NAMES, [], '2013456789');
  assert.deepEqual(slots.shown(), [2, 0, 1, 3, 4, 5]);
  assert.deepEqual(slots.order(), [2, 0, 1, 3, 4, 5, 6, 7, 8, 9]);
  for (const order of ['', undefined]) assert.deepEqual(open(SAMPLE_NAMES, [], order).shown(), [0, 1, 2, 3, 4, 5]);
});

test('a move swaps two habits that show, also past a slot between them, and stops at the ends', () => {
  const slots = open(['A', '', 'C', 'D', '', '', '', '', '', ''], [], '0123456789');
  assert.equal(slots.move(2, -1), 0);
  assert.deepEqual(slots.order(), [2, 1, 0, 3, 4, 5, 6, 7, 8, 9]);
  assert.equal(slots.move(2, -1), -1);
  assert.equal(slots.move(3, 1), -1); // only empty slots below it
  assert.deepEqual(slots.shown(), [2, 0, 3]);
  assert.equal(slots.move(2, 1), 0);
  assert.deepEqual(slots.order(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  slots.remove(2);
  assert.equal(slots.move(3, -1), 0);
  assert.deepEqual(slots.shown(), [3, 0]);
});

test('Add shows the new habit last in the order: the next free slot in it, or else a free one from higher up', () => {
  const slots = open(['A', '', 'C', '', 'E', 'F', '', 'H', 'I', 'J'], [], '5378920416');
  assert.equal(slots.add(), 1); // the next in the order, though 3 is a lower slot
  assert.deepEqual(slots.order(), [5, 3, 7, 8, 9, 2, 0, 4, 1, 6]);
  assert.equal(slots.add(), 6);
  assert.equal(slots.add(), 3);
  assert.deepEqual(slots.order(), [5, 7, 8, 9, 2, 0, 4, 1, 6, 3]);
});

test('Remove hides the habit and saves its slot empty, whatever its field holds', () => {
  const slots = open(SAMPLE_NAMES);
  slots.remove(1);
  assert.deepEqual(shown(slots), [0, 2, 3, 4, 5]);
  assert.equal(slots.namesToSave(SAMPLE_NAMES)[1], '');
});

test('Add never takes a slot removed on this page: that would inherit its history', () => {
  const slots = open(TEN);
  slots.remove(2);
  assert.equal(slots.addState(), 'saveFirst');
  assert.equal(slots.add(), -1);

  const seeded = open(SAMPLE_NAMES);
  seeded.remove(5);
  assert.deepEqual([6, 7, 8, 9, 5].map(() => seeded.add()), [6, 7, 8, 9, -1]);
  assert.equal(seeded.addState(), 'saveFirst');
});

test('Add never takes a slot whose removal has not reached the watch', () => {
  const names = ['', ...TEN.slice(1)];
  assert.equal(open(names, [0]).addState(), 'saveFirst');
  assert.equal(open(names, [0]).add(), -1);
  assert.equal(open(names).add(), 0); // the watch has nothing there: free again
});

test('a new habit removed again leaves its slot free', () => {
  const slots = open(['A', 'B', 'C', 'D', 'E', 'F', 'G', '']);
  assert.equal(slots.add(), 7);
  assert.equal(slots.isNew(7), true);
  assert.equal(slots.isNew(0), false);
  slots.remove(7);
  assert.equal(slots.add(), 7);
});

test('a habit that shows needs a name, also one that had a name', () => {
  const slots = open(SAMPLE_NAMES);
  assert.equal(slots.firstNameless(SAMPLE_NAMES), -1); // the slots that don't show need none
  const typed = [...SAMPLE_NAMES];
  slots.add();
  assert.equal(slots.firstNameless(typed), 6);
  typed[6] = '   ';
  assert.equal(slots.firstNameless(typed), 6);
  typed[1] = '';
  assert.equal(slots.firstNameless(typed), 1);
  slots.remove(1);
  typed[6] = ' Swim ';
  assert.equal(slots.firstNameless(typed), -1);
  assert.deepEqual(slots.namesToSave(typed),
    ['Read', '', 'Stretch', 'Journal', 'No social media', 'Water', 'Swim', LEAVE_OUT, LEAVE_OUT, LEAVE_OUT]);
});

test('the first habit without a name is the first in the order', () => {
  const slots = open(SAMPLE_NAMES, [], '2013456789');
  assert.equal(slots.firstNameless(['', '', '', 'D', 'E', 'F', '', '', '', '']), 2);
  assert.equal(slots.firstNameless(['', '', 'C', 'D', 'E', 'F', '', '', '', '']), 0);
});

test('two habits removed and two added in one save all reach the message', () => {
  const slots = open(SAMPLE_NAMES);
  slots.remove(0);
  slots.remove(3);
  slots.add();
  slots.add();
  const names = slots.namesToSave([...SAMPLE_NAMES.slice(0, 6), 'Swim', 'Draw', '', '']);

  const values = Object.fromEntries(names.map((value, i) => [`Name[${i}]`, { value }]));
  const msg = toMessage(values, messageKeys);
  assert.deepEqual(names.slice(0, 8).map((_, i) => msg[messageKeys.Name + i]),
    ['', 'Meditate', 'Stretch', '', 'No social media', 'Water', 'Swim', 'Draw']);

});

test('page: Remove asks once more; a tap elsewhere takes the question back', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading0');
  env.tap('Remove0');
  assert.equal(env.items.Remove0.get(), 'Remove, with its history?');
  assert.equal(env.isHidden(0), false);
  env.openRow('Heading3');
  assert.equal(env.items.Remove0.get(), 'Remove habit');
  env.openRow('Heading0');
  env.tap('Remove0');
  env.tap('Remove0');
  assert.equal(env.isHidden(0), true);
});

test('page: the first tap on Remove says that all its days go', () => {
  const env = fakePage(['Read', '<b>x', '']);
  assert.deepEqual([env.removeNote(0), env.removeNote(1), env.removeNote(2)], ['', '', '']);
  env.openRow('Heading0');
  env.tap('Remove0');
  assert.equal(env.removeNote(0),
    'Remove "Read"? All its days go, also those of earlier years. After Save this can\'t be undone.');
  assert.equal(env.removeNote(1), '');
  assert.deepEqual(env.scrolled, ['RemoveNote0']);
  env.openRow('Heading1');
  assert.equal(env.removeNote(0), '');

  // As typed, not as HTML; and it follows the field.
  env.tap('Remove1');
  assert.match(env.removeNote(1), /^Remove "<b>x"\? /);
  env.type(1, 'Run');
  assert.match(env.removeNote(1), /^Remove "Run"\? /);
  env.tap('Remove1');
  assert.equal(env.isHidden(1), true);
  assert.equal(env.removeNote(1), '');
  assert.deepEqual(env.scrolled, ['RemoveNote0', 'RemoveNote1']);
});

test('page: a new habit, which has no days, gets no such line', () => {
  const env = fakePage(['Read', '']);
  env.tap('AddHabit');
  env.scrolled.length = 0;
  env.type(1, 'Run');
  env.tap('Remove1');
  assert.equal(env.items.Remove1.get(), 'Remove this new habit?');
  assert.equal(env.removeNote(1), '');
  assert.deepEqual(env.scrolled, []);
});

test('page: a section\'s heading follows the name as it is typed', () => {
  const env = fakePage(SAMPLE_NAMES);
  assert.equal(env.heading(0), 'Read');
  env.type(0, 'Read more');
  assert.equal(env.heading(0), 'Read more');
});

test('page: the rows stand in the watch\'s order', () => {
  const env = fakePage(SAMPLE_NAMES, '', undefined, {}, {}, { order: [2, 0, 1, 3, 4, 5, 6, 7, 8, 9] });
  assert.deepEqual(env.slotsShown(), [2, 0, 1, 3, 4, 5]);
  assert.deepEqual(seenRows(env).slice(0, 3), ['Stretch', 'Read', 'Meditate']);
  assert.equal(env.status(), 'No changes');
  assert.equal(env.save(), true);
  assert.deepEqual(sentBy(env)[messageKeys.Order], [2, 0, 1, 3, 4, 5, 6, 7, 8, 9]);
});

test('page: Move up puts a habit above the one before it, Move down puts it back', () => {
  const env = fakePage(['Read', 'Meditate', 'Stretch']);
  env.openRow('Heading1');
  assert.equal(env.shownText('PlaceNote1'), 'Place 2 of 3');
  env.tap('MoveUp1');
  assert.deepEqual(env.slotsShown(), [1, 0, 2]);
  assert.deepEqual([env.shownText('PlaceNote1'), env.status()], ['Place 1 of 3', 'Unsaved changes']);
  assert.deepEqual(env.openRows(), ['Heading1']);
  env.tap('MoveDown1');
  assert.deepEqual(env.slotsShown(), [0, 1, 2]);
  assert.deepEqual([env.shownText('PlaceNote1'), env.status()], ['Place 2 of 3', 'No changes']);
  env.tap('MoveUp1');
  assert.equal(env.save(), true);
  const msg = sentBy(env);
  assert.deepEqual(msg[messageKeys.Order], [1, 0, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual([0, 1, 2].map((i) => msg[messageKeys.Name + i]), ['Read', 'Meditate', 'Stretch']); // in their slots
});

test('page: the last of four goes to the top with three taps, its row open and the focus on the button', () => {
  const env = fakePage(['Read', 'Meditate', 'Stretch', 'Journal']);
  env.openRow('Heading3');
  const orders = [[0, 1, 3, 2], [0, 3, 1, 2], [3, 0, 1, 2]];
  orders.forEach((order, i) => {
    env.tap('MoveUp3');
    assert.deepEqual(env.slotsShown(), order);
    assert.deepEqual(env.openRows(), ['Heading3']);
    assert.equal(env.document.activeElement, env.items.MoveUp3.$manipulatorTarget[0]);
    assert.equal(env.shownText('PlaceNote3'), `Place ${3 - i} of 4`);
  });
  for (const order of [[0, 3, 1, 2], [0, 1, 3, 2], [0, 1, 2, 3]]) {
    env.tap('MoveDown3');
    assert.deepEqual(env.slotsShown(), order);
    assert.deepEqual(env.openRows(), ['Heading3']);
    assert.equal(env.document.activeElement, env.items.MoveDown3.$manipulatorTarget[0]);
  }
});

test('page: a habit that moves stays where it is on the screen', () => {
  const env = fakePage(['Read', 'Meditate', 'Stretch']);
  const scroller = env.all('.middle')[0];
  scroller.scrollTop = 250;
  env.row('Heading2').getBoundingClientRect = () => ({ top: env.slotsShown().indexOf(2) * 50 - scroller.scrollTop });
  env.openRow('Heading2');
  scroller.scrollTop = 250;
  env.tap('MoveUp2');
  assert.equal(scroller.scrollTop, 200);
  env.tap('MoveDown2');
  assert.equal(scroller.scrollTop, 250);
});

test('page: also where the page can\'t scroll any further, with empty space until a row opens or closes, or another tab', () => {
  const env = fakePage(['Read', 'Meditate', 'Stretch', 'Journal']);
  const scroller = env.all('.middle')[0];
  const space = (at) => parseFloat(scroller.children.at(at).style.height) || 0;
  let scrolled = 0; // 100 px at most, and what the space below adds
  const clamped = (value) => Math.min(Math.max(value, 0), 100 + space(0) + space(-1));
  Object.defineProperty(scroller, 'scrollTop', { get: () => clamped(scrolled), set: (value) => { scrolled = clamped(value); } });
  for (const i of [0, 3]) {
    env.row(`Heading${i}`).getBoundingClientRect = () => ({ top: space(0) + env.slotsShown().indexOf(i) * 50 - scroller.scrollTop });
  }
  const topOf = (i) => env.row(`Heading${i}`).getBoundingClientRect().top;

  env.openRow('Heading3');
  scroller.scrollTop = 0;
  for (let tap = 0; tap < 3; tap++) {
    env.tap('MoveUp3');
    assert.equal(topOf(3), 150);
  }
  assert.deepEqual([space(0), space(-1)], [150, 0]);
  env.showTab(1);
  env.showTab(0);
  assert.deepEqual([space(0), space(-1)], [0, 0]);

  env.openRow('Heading0'); // below Journal now
  scroller.scrollTop = 100;
  for (let tap = 0; tap < 2; tap++) {
    env.tap('MoveDown0');
    assert.equal(topOf(0), -50);
  }
  assert.deepEqual([space(0), space(-1)], [0, 100]);
  env.openRow('Heading0');
  assert.deepEqual([space(0), space(-1)], [0, 0]);

  env.openRow('Heading3');
  scroller.scrollTop = 0;
  env.tap('MoveDown3');
  scroller.scrollTop = 0;
  env.tap('MoveUp3');
  assert.deepEqual([space(0), space(-1)], [50, 0]);
  remove(env, 3);
  assert.deepEqual([space(0), space(-1)], [0, 0]);
});

test('page: a tap on Move that takes the question of Remove back finds its row in the same place', () => {
  const env = fakePage(['Read', 'Meditate', 'Stretch']);
  const scroller = env.all('.middle')[0];
  const below = scroller.children.at(-1);
  let scrolled = 0; // 100 px at most, 47 more while the line below Remove shows, and what the space below adds
  const top = () => Math.min(scrolled, 100 + (env.removeNote(1) ? 47 : 0) + (parseFloat(below.style.height) || 0));
  Object.defineProperty(scroller, 'scrollTop', { get: top, set: (value) => { scrolled = Math.max(value, 0); scrolled = top(); } });
  env.row('Heading1').getBoundingClientRect = () => ({ top: env.slotsShown().indexOf(1) * 50 - scroller.scrollTop });
  env.openRow('Heading1');
  env.tap('Remove1');
  scroller.scrollTop = 147;
  env.tap('MoveDown1');
  assert.equal(env.removeNote(1), '');
  assert.equal(env.row('Heading1').getBoundingClientRect().top, 50 - 147);
});

test('page: at the ends a Move button is dimmed and does nothing, and keeps the focus', () => {
  const env = fakePage(['Read', 'Meditate', 'Stretch']);
  const dimmed = (id) => env.items[id].$manipulatorTarget[0].getAttribute('aria-disabled');
  for (const [i, end, other] of [[0, 'MoveUp0', 'MoveDown0'], [2, 'MoveDown2', 'MoveUp2']]) {
    env.openRow(`Heading${i}`);
    assert.deepEqual([dimmed(end), dimmed(other)], ['true', 'false']);
    env.tap(end);
    assert.deepEqual(env.slotsShown(), [0, 1, 2]);
    assert.deepEqual([env.status(), env.openRows()], ['No changes', [`Heading${i}`]]);
    assert.equal(env.document.activeElement, env.items[end].$manipulatorTarget[0]);
  }
  env.tap('MoveUp2');
  assert.deepEqual([dimmed('MoveUp2'), dimmed('MoveDown2'), dimmed('MoveDown1')], ['false', 'false', 'true']);
});

test('page: a single habit has no Move buttons and no place', () => {
  const env = fakePage(['Read', 'Meditate']);
  const MOVE = ['MoveUp0', 'MoveDown0', 'PlaceNote0'];
  const seen = () => MOVE.filter((id) => env.isSeen(env.items[id].$element[0]));
  env.openRow('Heading0');
  assert.deepEqual(seen(), MOVE);
  remove(env, 1);
  env.openRow('Heading0');
  assert.deepEqual(seen(), []);
  env.tap('AddHabit');
  env.openRow('Heading0');
  assert.deepEqual(seen(), MOVE);
});

test('page: a tap on Move takes the question of Remove back', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading1');
  env.tap('Remove1');
  env.tap('MoveUp1');
  assert.equal(env.items.Remove1.get(), 'Remove habit');
  assert.deepEqual(env.slotsShown(), [1, 0, 2, 3, 4, 5]);
});

test('page: the place is written only when it changes, as a screen reader says it each time', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading1');
  const note = env.items.PlaceNote1.$manipulatorTarget[0];
  assert.equal(env.items.PlaceNote1.$element[0].parentNode.getAttribute('role'), 'status');
  const { writes } = note;
  env.type(1, 'Sit');
  env.choose('WeekStart', '5');
  assert.equal(note.writes, writes);
});

test('page: Add shows the new habit last, also in a slot above the others', () => {
  const env = fakePage(TEN.map((name, i) => (i === 1 ? '' : name)));
  env.tap('AddHabit');
  assert.deepEqual(env.slotsShown(), [0, 2, 3, 4, 5, 6, 7, 8, 9, 1]);
  assert.deepEqual(env.openRows(), ['Heading1']);
  assert.equal(env.document.activeElement, env.nameField(1));
  assert.equal(env.shownText('PlaceNote1'), 'Place 10 of 10');
  env.type(1, 'Swim');
  assert.equal(env.save(), true);
  assert.deepEqual(sentBy(env)[messageKeys.Order], [0, 2, 3, 4, 5, 6, 7, 8, 9, 1]);
});

test('page: Save opens the first nameless habit in the order, and Remove goes to the next row that shows', () => {
  const env = fakePage(SAMPLE_NAMES, '', undefined, {}, {}, { order: [2, 0, 1, 5, 3, 4, 6, 7, 8, 9] });
  env.type(0, '');
  env.type(5, '');
  env.type(2, '');
  assert.equal(env.save(), false);
  assert.deepEqual(env.openRows(), ['Heading2']);
  remove(env, 1);
  assert.equal(env.document.activeElement, env.row('Heading5'));
  remove(env, 4); // the last one
  assert.equal(env.document.activeElement, env.items.AddHabit.$manipulatorTarget[0]);
});

test('page: Save writes the names to save into the fields before Clay reads them', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading0');
  env.tap('Remove0');
  env.tap('Remove0');
  env.tap('AddHabit');
  env.type(6, ' Swim ');
  assert.equal(env.items['Name[0]'].get(), 'Read'); // nothing changes until Save
  assert.equal(env.save(), true);
  assert.deepEqual(SAMPLE_NAMES.map((_, i) => env.items[`Name[${i}]`].get()),
    ['', 'Meditate', 'Stretch', 'Journal', 'No social media', 'Water', 'Swim', LEAVE_OUT, LEAVE_OUT, LEAVE_OUT]);
});

test('page: a ninth and a tenth habit can be added, then Add gives way to a line', () => {
  const env = fakePage(TEN.map((name, i) => (i < 8 ? name : '')));
  assert.deepEqual([env.items.AddHabit.hidden, env.items.AddNote.hidden], [false, true]);
  env.tap('AddHabit');
  env.tap('AddHabit');
  assert.deepEqual([env.items.AddHabit.hidden, env.items.AddNote.hidden], [true, false]);
  assert.deepEqual([env.isHidden(8), env.isHidden(9)], [false, false]);
  assert.equal(env.items.AddNote.get(), 'Ten habits is the most.');
});

test('page: any name shows and is saved as the watch has it', () => {
  const names = ["a$'b", 'a$$b', '$$META$$', '</script>x', '<b>x', '100%'];
  const env = fakePage(names);
  assert.deepEqual(names.map((_, i) => env.items[`Name[${i}]`].get()), names);
  assert.equal(env.heading(0), "a$'b");
  assert.equal(env.heading(3), '</script>x');
  assert.equal(env.status(), 'No changes');
  assert.equal(env.save(), true);
  assert.deepEqual(names.map((_, i) => env.items[`Name[${i}]`].get()), names);
});

test('page: it opens on Habits, with a closed row for each habit', () => {
  const env = fakePage(SAMPLE_NAMES, 'text');
  assert.deepEqual(env.tabs().map((tab) => [tab.textContent, tab.getAttribute('aria-selected')]),
    [['Habits', 'true'], ['Settings', 'false']]);
  assert.deepEqual(seenRows(env), [...SAMPLE_NAMES.filter(Boolean), 'Habity controls']);
  assert.deepEqual(env.openRows(), []);
  assert.equal(env.isSeen(env.nameField(0)), false);
  assert.equal(env.shownText('AddHabit'), 'Add habit');
  assert.equal(env.shownText('WatchHeading'), '');

  env.showTab(1);
  assert.deepEqual(seenRows(env), ['Make a backup', 'Saved backups', 'Restore a backup', 'Support Habity']);
  assert.deepEqual(env.openRows(), []);
  assert.deepEqual([env.shownText('WatchHeading'), env.shownText('BackupsHeading')], ['Watch', 'Backup']);
  for (const key of ['Header', 'TextSize', 'WeekStart', 'ListDays']) {
    assert.equal(env.isSeen(env.items[key].$element[0]), true);
  }
  assert.deepEqual([env.shownText('AddHabit'), env.shownText('BackupAbout')], ['', '']);
  assert.equal(env.shownText('Save'), 'Save'); // on both tabs
});

test('page: it has its own look, and marks the chosen button of each group', () => {
  const env = fakePage(SAMPLE_NAMES, 'text', undefined, { css: '.row {}' });
  assert.deepEqual(env.document.head.children.map((element) => [element.tagName, element.textContent]),
    [['STYLE', '.row {}']]);
  const marked = () => env.items.WatchHeading.$element[0].parentNode.querySelectorAll('.segments')
    .flatMap((group) => group.querySelectorAll('label').filter((label) => label.classList.contains('on')))
    .map((label) => label.querySelector('input').getAttribute('value'));
  assert.deepEqual(marked(), ['0', '0', '0', '0']);
  env.choose('WeekStart', '6');
  assert.deepEqual(marked(), ['0', '0', '6', '0']);
});

test('page: one habit is open at a time, and a second tap closes it', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading0');
  assert.deepEqual(env.openRows(), ['Heading0']);
  assert.equal(env.isSeen(env.nameField(0)), true);
  env.openRow('Heading1');
  assert.deepEqual(env.openRows(), ['Heading1']);
  assert.deepEqual([0, 1].map((i) => env.isSeen(env.nameField(i))), [false, true]);
  env.openRow('Heading1');
  assert.deepEqual(env.openRows(), []);
  assert.equal(env.isSeen(env.nameField(1)), false);
});

test('page: a row that opens or closes above the tapped one doesn\'t move that one away', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading0');
  // Read's 300 px go when Meditate opens below it. The middle part shows 0 to 600.
  const scroller = env.all('.middle')[0];
  scroller.scrollTop = 250;
  scroller.getBoundingClientRect = () => ({ top: 0, bottom: 600 });
  const top = () => (env.isOpen('Heading0') ? 350 : 50) - scroller.scrollTop;
  env.row('Heading1').getBoundingClientRect = () => ({ top: top() });
  env.section(1).getBoundingClientRect = () => ({ top: top(), bottom: top() + 300 });
  assert.equal(top(), 100);
  env.openRow('Heading1');
  assert.equal(top(), 100);
});

test('page: a row that opens at the bottom is scrolled into view, its title never out of it', () => {
  for (const [height, scrolledBy] of [[200, 50], [400, 250], [900, 450]]) {
    const env = fakePage(SAMPLE_NAMES);
    const scroller = env.all('.middle')[0];
    scroller.getBoundingClientRect = () => ({ top: 0, bottom: 600 });
    const top = () => 450 - scroller.scrollTop;
    env.row('Heading5').getBoundingClientRect = () => ({ top: top() });
    env.section(5).getBoundingClientRect = () => ({ top: top(), bottom: top() + (env.isOpen('Heading5') ? height : 50) });
    env.openRow('Heading5');
    assert.equal(scroller.scrollTop, scrolledBy);
  }
});

test('page: the three backup rows are open one at a time, apart from the habits', () => {
  const env = fakePage(SAMPLE_NAMES, 'text');
  env.openRow('Heading2');
  openBackup(env);
  assert.deepEqual(env.openRows(), ['Heading2', 'BackupHeading']);
  env.openRow('SavedHeading');
  assert.deepEqual(env.openRows(), ['Heading2', 'SavedHeading']);
  env.openRow('RestoreHeading');
  assert.deepEqual(env.openRows(), ['Heading2', 'RestoreHeading']);
  env.openRow('RestoreHeading');
  assert.deepEqual(env.openRows(), ['Heading2']);
});

test('page: another tab starts at its top; what was typed and the open row stay', () => {
  const env = fakePage(SAMPLE_NAMES);
  const scroller = env.all('.middle')[0];
  env.openRow('Heading1');
  env.type(1, 'Meditate more');
  scroller.scrollTop = 80;
  env.showTab(0); // the one that shows
  assert.equal(scroller.scrollTop, 80);
  env.showTab(1);
  assert.equal(scroller.scrollTop, 0);
  scroller.scrollTop = 80;
  env.showTab(0);
  assert.equal(scroller.scrollTop, 0);
  assert.deepEqual(env.openRows(), ['Heading1']);
  assert.equal(env.nameField(1).value, 'Meditate more');
});

test('page: a row has the colour of the chosen dot at once', () => {
  assert.deepEqual(Object.keys(HUES), PALETTE);
  const env = fakePage(SAMPLE_NAMES);
  const hue = () => env.section(0).className.split(' ').filter((name) => name.startsWith('hue-'));
  assert.deepEqual(hue(), ['hue-purple']);
  env.openRow('Heading0');
  env.choose('Color[0]', 'green');
  assert.deepEqual(hue(), ['hue-green']);
});

test('page: Add opens a new row with "Done", the first unused colour, and its name focused', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading0');
  env.tap('AddHabit');
  assert.equal(seenRows(env).at(-2), 'New habit');
  assert.deepEqual(env.openRows(), ['Heading6']);
  assert.deepEqual(env.valuesOf(6), ['', 'red', '1']);
  assert.equal(env.document.activeElement, env.nameField(6));
  env.tap('AddHabit');
  assert.deepEqual(env.valuesOf(7), ['', 'green', '1']);
  env.tap('AddHabit'); // all eight are in use
  assert.deepEqual(env.valuesOf(8), ['', 'purple', '1']);
  env.tap('AddHabit');
  assert.deepEqual(env.valuesOf(9), ['', 'teal', '1']);
});

test('page: from no habits, Add goes through the slot colours, and the picker keeps the rainbow', () => {
  const env = fakePage([]);
  const added = TEN.map((_, i) => {
    env.tap('AddHabit');
    return env.valuesOf(i)[1];
  });
  assert.deepEqual(added, SLOT_COLORS);
  assert.deepEqual([added[3], added[5]], ['yellow', 'blue']);
  assert.deepEqual(env.items['Color[0]'].$element[0].querySelectorAll('input').map((input) => input.getAttribute('value')), PALETTE);
});

test('page: a colour that comes free is used again, in the slot colours\' order', () => {
  // Eight habits, with purple and teal twice: red and green are free.
  const env = fakePage(TEN.slice(0, 8), '', undefined, {}, { 'Color[6]': 'purple', 'Color[7]': 'teal' });
  env.tap('AddHabit');
  assert.equal(env.valuesOf(8)[1], 'red');
  env.tap('AddHabit');
  assert.equal(env.valuesOf(9)[1], 'green');
  env.openRow('Heading2'); // orange
  env.tap('Remove2');
  env.tap('Remove2');
  env.openRow('Heading9'); // green
  env.tap('Remove9');
  env.tap('Remove9');
  env.openRow('Heading8');
  env.choose('Color[8]', 'purple'); // red is free too
  env.tap('AddHabit'); // orange is before red in the slot colours
  assert.equal(env.valuesOf(9)[1], 'orange');
  assert.deepEqual([0, 1, 8].map((i) => env.valuesOf(i)[1]), ['purple', 'teal', 'purple']); // they keep theirs
});

test('page: with every colour in use, a colour that fewer habits have wins over the slot\'s own', () => {
  // All eight colours, orange twice: purple is the first that one habit has, teal is the tenth slot's own.
  const colors = ['purple', 'teal', 'orange', 'yellow', 'pink', 'blue', 'red', 'green', 'orange'];
  const env = fakePage(TEN.slice(0, 9), '', undefined, {},
    Object.fromEntries(colors.map((color, i) => [`Color[${i}]`, color])));
  env.tap('AddHabit');
  assert.equal(env.valuesOf(9)[1], 'purple');
});

test('page: a free slot\'s old values don\'t come back with a new habit', () => {
  const env = fakePage(SAMPLE_NAMES, '', undefined, {}, { 'Color[6]': 'teal', 'MaxLevel[6]': '2' });
  env.tap('AddHabit');
  assert.deepEqual(env.valuesOf(6), ['', 'red', '1']);
  // Nor what was typed in a new habit that was removed again.
  env.type(6, 'Swim');
  env.choose('MaxLevel[6]', '2');
  env.tap('Remove6');
  env.tap('Remove6');
  env.tap('AddHabit');
  assert.deepEqual(env.valuesOf(6), ['', 'red', '1']);
  assert.equal(env.heading(6), 'New habit');
});

test('page: a colour is unused when no habit that shows has it', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading5');
  env.tap('Remove5');
  env.tap('Remove5');
  env.tap('AddHabit');
  assert.equal(env.valuesOf(6)[1], 'blue');
});

test('page: on a watch without habits it has none, only Add and Habity controls, and an untouched Save adds none', () => {
  const env = fakePage([]);
  assert.ok(TEN.every((_, i) => env.isHidden(i)));
  assert.ok(env.isSeen(env.items.AddHabit.$element[0]));
  assert.ok(env.isSeen(env.items.HelpHeading.$element[0]));
  assert.equal(env.save(), true);
  assert.deepEqual(Object.keys(sentBy(env)).map(Number), [10148, 10149, 10158, 10159, 10160, 10161]);
});

test('page: the first habit goes to the watch\'s first slot, purple and with one step', () => {
  const env = fakePage([]);
  env.tap('AddHabit');
  env.type(0, 'Run');
  assert.equal(env.save(), true);
  const msg = sentBy(env);
  assert.deepEqual([msg[10100], msg[10116], msg[10132]], ['Run', 'purple', 1]);
  assert.equal(Object.keys(msg).length, 9);
});

test('page: with only removed slots left, it says to save first', () => {
  const env = fakePage(TEN);
  assert.equal(env.shownText('AddNote'), 'Ten habits is the most.');
  env.openRow('Heading2');
  env.tap('Remove2');
  env.tap('Remove2');
  assert.match(env.shownText('AddNote'), /^To add another habit, save first/);
  assert.equal(env.shownText('AddHabit'), '');
});

test('page: after Remove the focus goes to the next habit, else to Add, else to the line in its place', () => {
  const remove = (env, i) => {
    env.openRow(`Heading${i}`);
    env.tap(`Remove${i}`);
    env.tap(`Remove${i}`);
    return env.document.activeElement;
  };
  const env = fakePage(SAMPLE_NAMES);
  assert.equal(remove(env, 2), env.row('Heading3'));
  assert.equal(remove(env, 1), env.row('Heading3')); // Stretch is gone
  assert.deepEqual(env.openRows(), []);
  assert.equal(remove(env, 5), env.items.AddHabit.$manipulatorTarget[0]);
  const full = fakePage(TEN);
  assert.equal(remove(full, 9), full.items.AddNote.$manipulatorTarget[0]);
});

test('page: a line says how a day is marked, for "Done" and for "Half or fully done"', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading0');
  assert.equal(env.shownText('StepsNote0'),
    'Press Select once for half, twice for full. Half counts for the streak.');
  env.choose('MaxLevel[0]', '1');
  assert.equal(env.shownText('StepsNote0'), 'Press Select once when it\'s done.');
});

test('page: two habits may have the same name', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.type(1, 'Read');
  assert.equal(env.save(), true);
  assert.deepEqual([env.valuesOf(0), env.valuesOf(1)], [['Read', 'purple', '2'], ['Read', 'teal', '2']]);
});

test('page: Save with a nameless habit sends nothing and goes to its name', () => {
  for (const [name, start] of [['', 0], ['  ', 0], ['', 1]]) {
    const env = fakePage(SAMPLE_NAMES, 'text');
    env.type(3, name);
    env.type(1, name);
    env.showTab(start);
    assert.equal(env.save(), false);
    assert.equal(env.tabs()[0].getAttribute('aria-selected'), 'true');
    assert.deepEqual(env.openRows(), ['Heading1']);
    assert.equal(env.document.activeElement, env.nameField(1));
    assert.equal(env.shownText('NameNote1'), 'Give this habit a name.');
    assert.equal(env.nameField(1).getAttribute('aria-invalid'), 'true');
    env.type(1, 'Sit');
    assert.equal(env.shownText('NameNote1'), 'Short names fit best on the watch.');
    assert.equal(env.nameField(1).getAttribute('aria-invalid'), 'false');
    assert.equal(env.save(), false);
    assert.deepEqual(env.openRows(), ['Heading3']);
    env.type(3, 'Write');
    assert.equal(env.save(), true);
    assert.deepEqual([env.valuesOf(1)[0], env.valuesOf(3)[0]], ['Sit', 'Write']);
  }
});

test('page: a new habit in the place of a nameless one that was removed starts without its warning', () => {
  const env = fakePage(['Read']);
  env.tap('AddHabit');
  assert.equal(env.save(), false);
  env.tap('Remove1');
  env.tap('Remove1');
  env.tap('AddHabit');
  assert.equal(env.shownText('NameNote1'), 'Short names fit best on the watch.');
  assert.equal(env.nameField(1).getAttribute('aria-invalid'), 'false');
});

test('page: a Save that is stopped doesn\'t reach Clay, one without changes does', () => {
  const env = fakePage(SAMPLE_NAMES);
  let read = 0;
  env.form.addEventListener('submit', () => { read++; });
  env.type(0, '');
  env.save();
  assert.equal(read, 0);
  env.type(0, 'Read');
  assert.equal(env.status(), 'No changes');
  env.save();
  assert.equal(read, 1);
});

test('page: Enter closes the keyboard and doesn\'t save', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading0');
  const field = env.nameField(0);
  field.focus();
  assert.equal(env.press(field, 'a', 65).defaultPrevented, false);
  assert.equal(env.press(field, 'Enter', 229).defaultPrevented, false); // it only picks a word
  assert.equal(env.document.activeElement, field);
  assert.equal(env.press(field, 'Enter', 13).defaultPrevented, true); // a browser would submit
  assert.notEqual(env.document.activeElement, field);
  // A radio button submits too.
  const radio = env.items['Color[0]'].$element[0].querySelector('input');
  assert.equal(env.press(radio, 'Enter', 13).defaultPrevented, true);
  assert.equal(env.press(env.items.AddHabit.$manipulatorTarget[0], 'Enter', 13).defaultPrevented, false);
  assert.equal(env.press(env.area() || env.all('textarea')[0], 'Enter', 13).defaultPrevented, false);
});

test('page: no button but Save submits', () => {
  const env = fakePage(SAMPLE_NAMES, 'text');
  const submits = env.all('button').filter((button) => button.getAttribute('type') !== 'button');
  assert.deepEqual(submits.map((button) => [button.getAttribute('type'), button.textContent]), [['submit', 'Save']]);
});

test('page: the bar and a dot on the tab tell of unsaved changes, and stop when they are undone', () => {
  const env = fakePage(SAMPLE_NAMES);
  const told = () => [env.status(), ...env.tabs().map((tab) => tab.textContent)];
  const NONE = ['No changes', 'Habits', 'Settings'];
  assert.deepEqual(told(), NONE);
  env.type(0, 'Reading');
  assert.deepEqual(told(), ['Unsaved changes', 'Habits, Unsaved changes', 'Settings']);
  env.type(0, 'Read ');
  assert.deepEqual(told(), NONE);
  env.showTab(1);
  env.choose('WeekStart', '6');
  assert.deepEqual(told(), ['Unsaved changes', 'Habits', 'Settings, Unsaved changes']);
  env.showTab(0);
  env.tap('AddHabit');
  assert.deepEqual(told(), ['Unsaved changes', 'Habits, Unsaved changes', 'Settings, Unsaved changes']);
  env.choose('WeekStart', '0');
  env.tap('Remove6');
  env.tap('Remove6');
  assert.deepEqual(told(), NONE);
  env.choose('Color[0]', 'red');
  assert.equal(env.status(), 'Unsaved changes');
  env.choose('Color[0]', 'purple');
  env.choose('MaxLevel[0]', '1');
  assert.equal(env.status(), 'Unsaved changes');
  env.choose('MaxLevel[0]', '2');
  assert.deepEqual(told(), NONE);
});

test('page: the bar\'s text is written only when it changes, as a screen reader says it each time', () => {
  const env = fakePage(SAMPLE_NAMES);
  const bar = env.document.body.querySelector('.status');
  const before = bar.writes;
  env.type(0, 'Readi');
  env.type(0, 'Readin');
  env.type(0, 'Reading');
  assert.equal(env.status(), 'Unsaved changes');
  assert.equal(bar.writes, before + 1);
});

test('page: a checked backup changes nothing in the bar, on both tabs', () => {
  const env = fakePage(SAMPLE_NAMES, 'text');
  openRestore(env);
  env.paste(textOf({}));
  env.tap('Restore');
  assert.match(env.restoreNote(), /^Backup of /); // the text was accepted
  assert.equal(env.status(), 'No changes');
  env.showTab(0);
  assert.equal(env.status(), 'No changes');
  env.type(0, 'Reading');
  assert.equal(env.status(), 'Unsaved changes');
  env.showTab(1);
  assert.equal(env.status(), 'Unsaved changes');
  env.tap('Restore'); // the question, not the restore
  assert.equal(env.status(), 'Unsaved changes');
});

test('page: a text that is refused changes nothing in the bar', () => {
  for (const text of ['', 'Hello', textOf({ habits: [] }), textOf({}).replace('.2', '.3')]) {
    const env = fakePage(SAMPLE_NAMES, 'text');
    openRestore(env);
    env.paste(text);
    env.tap('Restore');
    assert.notEqual(env.restoreNote(), '');
    assert.equal(env.status(), 'No changes');
    env.choose('WeekStart', '6');
    assert.equal(env.status(), 'Unsaved changes');
  }
});

test('page: Save with a checked backup still sends the settings, and restores nothing', () => {
  const env = fakePage(SAMPLE_NAMES, 'text');
  const habits = () => SAMPLE_NAMES.filter(Boolean).map((_, i) => env.valuesOf(i));
  const settings = () => ['Header', 'TextSize', 'WeekStart', 'ListDays'].map((key) => env.items[key].get());
  const before = habits();
  openRestore(env);
  env.choose('WeekStart', '6');
  env.paste(textOf({ name: 'Walk' }));
  env.tap('Restore');
  assert.equal(env.save(), true);
  assert.deepEqual(habits(), before);
  assert.deepEqual(settings(), ['0', '0', '6', '0']); // the choice made here, not the backup's
  assert.equal(env.location.href, 'page');
});

test('what counts as a change: a habit without a name and a removed one do, a space around a name doesn\'t', () => {
  const read = { slot: 0, name: 'Read', color: 'purple', steps: '2', reminder: false, time: '20:00' };
  const sit = { slot: 1, name: 'Sit', color: 'teal', steps: '1' };
  const settings = { Header: '0', TextSize: '0', WeekStart: '0', ListDays: '0' };
  const changes = createChanges({ habits: [read, sit], settings });
  const NONE = { habits: false, settings: false };
  const HABITS = { habits: true, settings: false };
  assert.deepEqual(changes({ habits: [read, sit], settings: { ...settings } }), NONE);
  assert.deepEqual(changes({ habits: [{ ...read, name: ' Read ' }, sit], settings }), NONE);
  assert.deepEqual(changes({ habits: [{ ...read, name: 'Reading' }, sit], settings }), HABITS);
  assert.deepEqual(changes({ habits: [{ ...read, name: '' }, sit], settings }), HABITS);
  assert.deepEqual(changes({ habits: [{ ...read, color: 'red' }, sit], settings }), HABITS);
  assert.deepEqual(changes({ habits: [{ ...read, steps: '1' }, sit], settings }), HABITS);
  assert.deepEqual(changes({ habits: [sit], settings }), HABITS);
  assert.deepEqual(changes({ habits: [read, sit, { slot: 2, name: '', color: 'red', steps: '1' }], settings }), HABITS);
  assert.deepEqual(changes({ habits: [sit, read], settings }), HABITS);
  assert.deepEqual(changes({ habits: [read, { ...sit, slot: 2 }], settings }), HABITS); // one like it in another slot
  assert.deepEqual(changes({ habits: [{ ...read, reminder: true, time: '20:00' }, sit], settings }), HABITS);
  assert.deepEqual(changes({ habits: [{ ...read, reminder: false, time: '07:30' }, sit], settings }), NONE);
  for (const [key, value] of [['Header', '1'], ['TextSize', '3'], ['WeekStart', '6'], ['ListDays', '1']]) {
    assert.deepEqual(changes({ habits: [read, sit], settings: { ...settings, [key]: value } }),
      { habits: false, settings: true });
  }
});

test('page: tabs, rows and choices have the roles and names that a screen reader needs', () => {
  const env = fakePage(SAMPLE_NAMES, 'text');
  const byId = (id) => env.all('div').concat(env.all('p'), env.all('button')).find((element) => element.id === id);
  const [habits, settings] = env.tabs();
  assert.equal(habits.parentNode.getAttribute('role'), 'tablist');
  for (const tab of [habits, settings]) {
    const panel = byId(tab.getAttribute('aria-controls'));
    assert.equal(panel.getAttribute('role'), 'tabpanel');
    assert.equal(panel.getAttribute('aria-labelledby'), tab.id);
  }
  const tabIndexes = () => env.tabs().map((tab) => tab.getAttribute('tabindex'));
  assert.deepEqual(tabIndexes(), ['0', '-1']);
  const chosen = () => env.tabs().findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
  for (const [key, keyCode, expected] of [['ArrowRight', 39, 1], ['ArrowRight', 39, 0], ['ArrowLeft', 37, 1], ['ArrowLeft', 37, 0]]) {
    env.press(env.tabs()[chosen()], key, keyCode);
    assert.equal(chosen(), expected);
    assert.equal(env.document.activeElement, env.tabs()[expected]);
  }
  env.press(settings, 'ArrowRight', 39);

  const ids = [];
  for (const id of ['Heading0', 'Heading9', 'BackupHeading', 'RestoreHeading']) {
    const row = env.row(id);
    assert.equal(row.getAttribute('aria-expanded'), 'false');
    const panel = byId(row.getAttribute('aria-controls'));
    assert.equal(panel.parentNode, env.items[id].$element[0].parentNode);
    ids.push(panel.id);
  }
  assert.equal(new Set(ids).size, 4);

  for (const [key, name] of [['Color[0]', 'Colour'], ['MaxLevel[0]', 'A day can be'], ['Header', 'Header'], ['TextSize', 'Text size'],
    ['WeekStart', 'Week starts on'], ['ListDays', 'Days in the list']]) {
    const group = env.items[key].$element[0].querySelector('.radio-group');
    assert.deepEqual([group.getAttribute('role'), group.getAttribute('aria-label')], ['radiogroup', name]);
  }
  assert.equal(byId(env.nameField(0).getAttribute('aria-describedby')), env.items.NameNote0.$manipulatorTarget[0]);
  assert.deepEqual(env.all('textarea').map((area) => area.getAttribute('aria-label')),
    Array(3).fill('Text of the backup'));
  assert.equal(env.all('.status')[0].getAttribute('role'), 'status');
});

test('page: the backup\'s text is shown to read, and Copy copies all of it', () => {
  const env = fakePage(SAMPLE_NAMES, 'Habity backup 1\n100% $\' \u{1F3C3}');
  openBackup(env);
  assert.equal(env.area().value, 'Habity backup 1\n100% $\' \u{1F3C3}');
  assert.equal(env.area().readOnly, true);
  assert.equal(env.items.BackupNote.hidden, true);
  env.tap('CopyBackup');
  assert.deepEqual(env.copied, [env.area().value]);
  assert.deepEqual([env.items.BackupNote.hidden, env.items.BackupNote.get()], [false, 'Copied']);
  assert.deepEqual(env.scrolled, ['BackupNote']);
});

test('page: what a backup lacks stands above Copy, a line each, and it isn\'t called whole', () => {
  const lines = ['Habit 3 can\'t be read.', '2 days can\'t be read.'];
  const env = fakePage(SAMPLE_NAMES, 'text', undefined, { backupMissing: lines });
  openBackup(env);
  const missing = env.items.BackupMissing;
  assert.equal(missing.hidden, false);
  assert.deepEqual(linesOf(missing), lines);
  assert.doesNotMatch(env.items.BackupAbout.get(), /\ball\b/i);
  assert.match(env.items.BackupAbout.get(), /Copy this text and keep it somewhere safe/);
  env.tap('CopyBackup');
  assert.deepEqual([env.copied, env.items.BackupNote.get()], [['text'], 'Copied']);
  assert.equal(missing.hidden, false);
});

test('page: a whole backup has no such lines, and its introduction stays', () => {
  const env = fakePage(SAMPLE_NAMES, 'text');
  assert.equal(env.items.BackupMissing.hidden, true);
  assert.equal(env.items.BackupAbout.get(), defaultOf('BackupAbout'));
});

test('page: the closed backup row says when the backup is not available or incomplete', () => {
  const lines = ['Habit 3 can\'t be read.'];
  for (const [backup, backupMissing, word] of [['', [], 'Not available'], ['text', lines, 'Incomplete'], ['text', [], null]]) {
    const env = fakePage(SAMPLE_NAMES, backup, undefined, { backupMissing });
    env.showTab(1);
    assert.equal(env.isOpen('BackupHeading'), false);
    const note = env.row('BackupHeading').querySelector('.note');
    assert.equal(note && env.isSeen(note) ? note.textContent : null, word);
    if (note) assert.equal(env.row('BackupHeading').querySelector('.unseen').textContent, ', '); // not for the eye
    // The button's name, for a screen reader.
    assert.equal(env.row('BackupHeading').textContent, word ? `Make a backup, ${word}` : 'Make a backup');
    assert.equal(env.row('RestoreHeading').textContent, 'Restore a backup');
  }
});

test('page: when it can\'t copy, it says how to', () => {
  for (const copy of [() => false, () => { throw new Error('not allowed'); }]) {
    const env = fakePage(SAMPLE_NAMES, 'text', copy);
    openBackup(env);
    env.tap('CopyBackup');
    assert.equal(env.items.BackupNote.get(), 'Hold the text to copy it.');
  }
});

test('page: without a backup it says so, and there is nothing to copy', () => {
  const env = fakePage(SAMPLE_NAMES, '');
  for (const id of ['BackupAbout', 'BackupText', 'BackupMissing', 'CopyBackup']) assert.equal(env.items[id].hidden, true);
  assert.equal(env.items.BackupNote.hidden, false);
  assert.equal(env.items.BackupNote.get(),
    'The watch didn\'t send the backup in time. Close this page and open it again.');
  assert.equal(env.area(), null);
});

test('page: a text that isn\'t a backup is refused, with its line when it has one', () => {
  const env = fakePage(SAMPLE_NAMES);
  openRestore(env);
  assert.equal(env.items.RestoreNote.hidden, true);
  assert.equal(env.items.Restore.get(), 'Check backup');
  env.tap('Restore');
  assert.equal(env.restoreNote(), 'This isn\'t a Habity backup. Paste a text from "Copy backup".');
  env.paste(textOf({}).replace('.2', '.3'));
  assert.equal(env.items.RestoreNote.hidden, true); // until it is checked
  env.tap('Restore');
  assert.equal(env.restoreNote(), 'Line 13: A day is 0, 1, 2, . or ?.\nCorrect it, or paste another backup.');
  assert.equal(env.items.Restore.get(), 'Check backup');
  env.paste(textOf({ habits: [] }));
  env.tap('Restore');
  assert.equal(env.restoreNote(), 'This backup has no habits. Paste another one.');
  env.tap('Restore');
  env.tap('Restore');
  assert.equal(env.location.href, 'page');
});

test('page: before a paste it says that a restore can\'t be undone, and to keep the current backup first', () => {
  const env = fakePage(SAMPLE_NAMES, textOf({}));
  assert.equal(env.items.RestoreAbout.get(), aboutRestore());
  assert.match(aboutRestore(), /can't be undone, so first copy the current backup above, and keep it in a note/);
});

test('page: without a current backup it doesn\'t point at one', () => {
  const about = fakePage(SAMPLE_NAMES, '').items.RestoreAbout.get();
  assert.equal(about, 'Paste the text of a backup here. It replaces every habit and day on the watch. ' +
    'This can\'t be undone.');
});

test('page: the second tap says that it can\'t be undone, below the button', () => {
  const env = fakePage(SAMPLE_NAMES);
  openRestore(env);
  const undone = () => (env.items.RestoreAskNote.hidden ? '' : env.items.RestoreAskNote.get());
  env.paste(textOf({}));
  env.tap('Restore');
  assert.equal(undone(), '');
  assert.deepEqual(env.scrolled, ['Restore']); // what it told pushes the button down
  env.tap('Restore');
  assert.equal(undone(), 'This can\'t be undone.');
  assert.deepEqual(env.scrolled, ['Restore', 'RestoreAskNote']);
  env.tap('WatchHeading');
  assert.equal(undone(), '');
  env.tap('Restore');
  env.paste(textOf({}));
  assert.equal(undone(), '');
});

test('page: a backup is told, and replaces everything after a second tap', () => {
  const env = fakePage(SAMPLE_NAMES);
  openRestore(env);
  const text = textOf({ name: "100% $' é" });
  env.paste(text);
  env.tap('Restore');
  assert.equal(env.restoreNote(), 'Backup of 28 December 2026: 1 habit, 2 days done, the last on 18 December 2026.');
  assert.equal(env.items.Restore.get(), 'Replace everything on the watch');
  env.tap('Restore');
  assert.equal(env.items.Restore.get(), 'Replace all habits and days?');
  assert.equal(env.location.href, 'page');
  env.tap('Restore');
  const [, response] = env.location.href.match(/^back#(.*)$/);
  assert.deepEqual(JSON.parse(decodeURIComponent(response)), { Import: text });
});

test('page: a tap elsewhere takes the question back, and another text has to be checked again', () => {
  const env = fakePage(SAMPLE_NAMES);
  openRestore(env);
  env.paste(textOf({}));
  env.tap('Restore');
  env.tap('Restore');
  env.showTab(0);
  env.showTab(1);
  assert.equal(env.items.Restore.get(), 'Replace everything on the watch');
  env.tap('Restore');
  env.paste('Habity backup 1');
  assert.equal(env.items.Restore.get(), 'Check backup');
  env.tap('Restore');
  assert.equal(env.restoreNote(), 'This text isn\'t complete. Copy all of it.');
  assert.equal(env.location.href, 'page');
});

test('page: a backup can be put back when the watch didn\'t send its habits', () => {
  const env = fakePage(SAMPLE_NAMES, '');
  openRestore(env);
  env.paste(textOf({}));
  env.tap('Restore');
  assert.equal(env.items.Restore.get(), 'Replace everything on the watch');
});

test('page: no answer from the watch: only what to do, the saved backups and Restore', () => {
  const copies = [{ title: '28 December 2026', kind: 'Newest', text: encodeURIComponent(textOf({})) }];
  const env = fakePage(SAMPLE_NAMES, '', undefined, { habits: '', copies });
  const SEEN = ['TopNote', 'BackupsHeading', 'SavedHeading', 'RestoreHeading'];
  assert.deepEqual(Object.keys(env.items).filter((id) => env.isSeen(env.items[id].$element[0])), SEEN);
  assert.equal(env.shownText('TopNote'),
    'Your watch didn\'t answer. Close Habity on your watch and open it again, then reopen this page.');
  assert.equal(env.isSeen(env.all('.tabs')[0]), false);
  assert.equal(env.isSeen(env.all('.save-bar')[0]), false);
  env.openRow('SavedHeading');
  assert.equal(env.savedCopies().length, 1);
  env.openRow('RestoreHeading');
  env.paste(textOf({}));
  env.tap('Restore');
  env.tap('Restore');
  env.tap('Restore');
  assert.match(env.location.href, /^back#/);
});

test('page: a reminder shows its time and a note only when it is on', () => {
  const env = fakePage(SAMPLE_NAMES, '', undefined, {}, { 'Reminder[0]': true, 'ReminderTime[0]': '07:30' });
  env.openRow('Heading0');
  assert.deepEqual([env.reminderOf(0), seenReminder(env, 0)], [[true, '07:30'], [true, true, true]]);
  assert.equal(env.shownText('ReminderNote0'), REMINDER_NOTE);
  env.openRow('Heading1');
  assert.deepEqual([env.reminderOf(1), seenReminder(env, 1)], [[false, '20:00'], [true, false, false]]);
  assert.equal(env.status(), 'No changes');
  env.flip(1);
  assert.deepEqual([env.reminderOf(1), seenReminder(env, 1)], [[true, '20:00'], [true, true, true]]);
  assert.equal(env.shownText('ReminderNote1'), REMINDER_NOTE);
  assert.equal(env.status(), 'Unsaved changes');
  env.setTime(1, '21:15');
  env.flip(1); // its time doesn't count now
  assert.deepEqual(seenReminder(env, 1), [true, false, false]);
  assert.equal(env.status(), 'No changes');
});

test('page: turning a reminder on scrolls its note into view, turning it off scrolls nothing', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading0');
  env.flip(0);
  assert.deepEqual(env.scrolled, ['ReminderNote0']);
  env.flip(0);
  assert.deepEqual(env.scrolled, ['ReminderNote0']);
});

test('page: another time is an unsaved change', () => {
  const env = fakePage(SAMPLE_NAMES, '', undefined, {}, { 'Reminder[0]': true, 'ReminderTime[0]': '07:30' });
  env.openRow('Heading0');
  env.setTime(0, '07:31');
  assert.equal(env.status(), 'Unsaved changes');
  env.setTime(0, '07:30');
  assert.equal(env.status(), 'No changes');
});

test('page: an emptied time becomes 20:00, when the field is left and at Save', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading0');
  env.flip(0);
  env.setTime(0, '');
  env.items['ReminderTime[0]'].$manipulatorTarget[0].blur();
  assert.deepEqual(env.reminderOf(0), [true, '20:00']);
  env.setTime(0, '');
  assert.deepEqual(env.reminderOf(0), [true, '']); // not while it is being filled in
  const submit = env.form.dispatch('submit'); // as Enter in a field, which doesn't leave it
  assert.equal(submit.defaultPrevented, false);
  assert.deepEqual(env.reminderOf(0), [true, '20:00']);
});

test('page: the note says what to do when the reminders can\'t come yet, or not at all', () => {
  const noteOf = (reminders) => {
    const env = fakePage(SAMPLE_NAMES, '', undefined, { reminders }, { 'Reminder[0]': true });
    env.openRow('Heading0');
    return [env.shownText('ReminderNote0'), env.items.ReminderNote0.$element[0].classList.contains('warn')];
  };
  assert.deepEqual(noteOf('granted'), [REMINDER_NOTE, false]);
  assert.deepEqual(noteOf(''), [REMINDER_NOTE, false]); // no answer yet
  assert.deepEqual(noteOf('prompt'), [REMINDER_NOTE +
    'The Pebble app asks if Habity may use your timeline. Choose Allow, or no reminders come.', false]);
  assert.deepEqual(noteOf('denied'), ['Reminders can\'t come: Habity may not use your timeline. In the Pebble app, ' +
    'open Habity\'s page and allow Timeline under Permissions.', true]);
  assert.deepEqual(noteOf('unsupported'), ['Update the Pebble app to get reminders.', true]);
});

test('page: a screen reader hears the note when the reminder is turned on, once', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading0');
  const note = env.items.ReminderNote0;
  assert.equal(note.$element[0].parentNode.getAttribute('role'), 'status');
  env.flip(0);
  const writes = note.$manipulatorTarget[0].writes;
  env.type(0, 'Reading');
  env.setTime(0, '21:00');
  assert.equal(note.$manipulatorTarget[0].writes, writes);
});

test('page: a new habit starts without a reminder, also in the slot of one that had it', () => {
  const env = fakePage(SAMPLE_NAMES, '', undefined, {}, { 'Reminder[6]': true, 'ReminderTime[6]': '07:30' });
  env.tap('AddHabit');
  assert.deepEqual([env.reminderOf(6), seenReminder(env, 6)], [[false, '20:00'], [true, false, false]]);
  env.flip(6);
  env.setTime(6, '09:00');
  remove(env, 6);
  env.tap('AddHabit');
  assert.deepEqual([env.reminderOf(6), seenReminder(env, 6)], [[false, '20:00'], [true, false, false]]);
});

test('page: Enter on the switch doesn\'t save and keeps the focus', () => {
  const env = fakePage(SAMPLE_NAMES);
  env.openRow('Heading0');
  const input = env.items['Reminder[0]'].$manipulatorTarget[0];
  input.focus();
  assert.equal(env.press(input, 'Enter', 13).defaultPrevented, true);
  assert.equal(env.document.activeElement, input);
});

test('page: a habit that can\'t be read has a row that says so, with only its Remove button', () => {
  const env = fakePage(SAMPLE_NAMES, 'text', undefined, {}, {}, { unreadable: [6] });
  assert.equal(env.heading(6), 'Habit 7, Can\'t be read');
  env.openRow('Heading6');
  const inRow = ['Name[6]', 'NameNote6', 'Color[6]', 'MaxLevel[6]', 'StepsNote6',
    ...REMINDER_ROWS(6), 'MoveUp6', 'MoveDown6', 'PlaceNote6', 'Remove6', 'RemoveNote6'];
  assert.deepEqual(inRow.filter((id) => env.isSeen(env.items[id].$element[0])), ['NameNote6', 'Remove6']);
  assert.equal(env.shownText('NameNote6'), 'The watch can\'t read this habit. Close Habity on your watch, open it ' +
    'again, then reopen this page. If that doesn\'t help, restore a backup or remove the habit.');
  assert.equal(env.status(), 'No changes');
  env.tap('AddHabit');
  assert.equal(env.isHidden(7), false); // never its place
  env.type(7, 'Swim');
  assert.equal(env.heading(6), 'Habit 7, Can\'t be read');
  assert.equal(env.save(), true);
  const msg = sentBy(env);
  assert.ok(!(messageKeys.Name + 6 in msg) && !(messageKeys.Color + 6 in msg));
  assert.equal(msg[messageKeys.Name + 7], 'Swim');
});

test('page: a habit that can\'t be read has the place it opened with, no Move buttons, and lets others past', () => {
  const env = fakePage(SAMPLE_NAMES, 'text', undefined, {}, {}, { unreadable: [6], order: [0, 6, 1, 2, 3, 4, 5, 7, 8, 9] });
  assert.equal(env.heading(6), 'Habit 2, Can\'t be read');
  env.openRow('Heading6');
  for (const id of ['MoveUp6', 'MoveDown6', 'PlaceNote6']) assert.equal(env.isSeen(env.items[id].$element[0]), false, id);
  env.openRow('Heading1');
  assert.equal(env.shownText('PlaceNote1'), 'Place 3 of 7');
  env.tap('MoveUp1');
  assert.deepEqual(env.slotsShown(), [0, 1, 6, 2, 3, 4, 5]);
  assert.equal(env.heading(6), 'Habit 2, Can\'t be read');
});

test('page: a habit that can\'t be read is removed like any other, after a question', () => {
  const env = fakePage(SAMPLE_NAMES, 'text', undefined, {}, {}, { unreadable: [6] });
  env.openRow('Heading6');
  env.tap('Remove6');
  assert.equal(env.shownText('RemoveNote6'),
    'Remove "Habit 7"? All its days go, also those of earlier years. After Save this can\'t be undone.');
  env.tap('Remove6');
  assert.equal(env.isHidden(6), true);
  assert.equal(env.status(), 'Unsaved changes');
  assert.equal(env.save(), true);
  assert.equal(sentBy(env)[messageKeys.Name + 6], '');
});

test('page: while a backup is being restored there is only that message', () => {
  const env = fakePage(SAMPLE_NAMES, '', undefined, { restoring: true });
  assert.equal(env.items.TopNote.get(), 'A backup is being restored. Close this page and open it again in a moment.');
  const shown = env.form.children.filter((element) => !element.classList.contains('hide'));
  assert.deepEqual(shown, [env.items.TopNote.$element[0]]); // no tabs, no rows and no Save
  assert.deepEqual(env.tabs(), []);
});

test('page: a restore that failed opens its own row, with what to do next at the top', () => {
  for (const [restoreFailed, line] of [
    ['late', 'The last restore didn\'t reach the watch. Nothing was changed. Restore the backup again to retry.'],
    ['refused', 'The last restore failed. Nothing was changed. Restore the backup again to retry.']
  ]) {
    const env = fakePage(SAMPLE_NAMES, textOf({}), undefined, { restoreFailed });
    assert.equal(chosenTab(env), 'Settings');
    assert.deepEqual(env.openRows(), ['RestoreHeading']);
    assert.equal(env.shownText('TopNote'), line);
    const panel = env.items.TopNote.$element[0].parentNode;
    assert.equal(panel.children[0], env.items.TopNote.$element[0]);
    assert.ok(panel.contains(env.items.RestoreText.$element[0]));
    assert.equal(env.document.activeElement, null); // no keyboard before a tap
    assert.equal(env.status(), 'No changes');
    env.paste(textOf({}));
    env.tap('Restore');
    assert.equal(env.items.Restore.get(), 'Replace everything on the watch');
  }
});

test('page: without a failed restore it opens on Habits, and the restore row has no such line', () => {
  const env = fakePage(SAMPLE_NAMES);
  assert.equal(chosenTab(env), 'Habits');
  assert.deepEqual(env.openRows(), []);
  openRestore(env);
  assert.equal(env.items.TopNote.hidden, true);
});

test('page: a restore that failed is scrolled to its row\'s title', () => {
  const env = fakePage(SAMPLE_NAMES, '', undefined, { restoreFailed: 'late' }, {}, { restoreRowAt: 400 });
  assert.equal(env.all('.middle')[0].scrollTop, 400);
});

test('page: with unsaved changes on either tab, the backup row says that they aren\'t in it', () => {
  const env = fakePage(SAMPLE_NAMES, 'text');
  const line = () => env.shownText('BackupUnsaved');
  openBackup(env);
  assert.equal(line(), '');
  env.choose('ListDays', '1');
  assert.equal(line(), 'Your unsaved changes aren\'t in it.');
  env.choose('ListDays', '0');
  assert.equal(line(), '');
  env.type(0, 'Reading');
  assert.equal(line(), 'Your unsaved changes aren\'t in it.');
  env.type(0, 'Read');
  assert.equal(line(), '');
});

test('page: without a backup, that row says only so, also with unsaved changes', () => {
  const env = fakePage(SAMPLE_NAMES, '');
  openBackup(env);
  env.choose('ListDays', '1');
  const shown = env.row('BackupHeading').parentNode.parentNode.parentNode.querySelector('.panel').children.filter(env.isSeen);
  assert.deepEqual(shown, [env.items.BackupNote.$element[0]]);
});

test('page: a checked backup says that unsaved changes will be lost, and replaces all the same', () => {
  const env = fakePage(SAMPLE_NAMES, 'text');
  const line = () => env.shownText('RestoreUnsaved');
  const LOST = 'Your unsaved changes will be lost.';
  const takesRoom = () => !env.items.RestoreUnsaved.hidden; // also when it is empty
  openRestore(env);
  assert.equal(takesRoom(), false);
  env.choose('WeekStart', '6');
  assert.equal(line(), '');
  env.paste('Hello');
  env.tap('Restore');
  assert.equal(line(), ''); // nothing to replace them with
  env.paste(textOf({}));
  assert.equal(line(), '');
  env.tap('Restore');
  assert.equal(line(), LOST);
  assert.equal(takesRoom(), true);
  env.choose('WeekStart', '0');
  assert.equal(line(), '');
  assert.equal(takesRoom(), false);
  env.type(0, 'Reading');
  assert.equal(line(), LOST);
  env.tap('Restore');
  assert.equal(line(), LOST);
  env.tap('Restore');
  const [, response] = env.location.href.match(/^back#(.*)$/);
  assert.deepEqual(JSON.parse(decodeURIComponent(response)), { Import: textOf({}) });
});

test('page: a screen reader hears what the check found, from a region that is there before it', () => {
  const env = fakePage(SAMPLE_NAMES, 'text');
  const REFUSED = 'This isn\'t a Habity backup. Paste a text from "Copy backup".';
  openRestore(env);
  env.choose('WeekStart', '6');
  const panel = env.items.Restore.$element[0].parentNode;
  const region = panel.children.find((child) => child.getAttribute('role') === 'status');
  const heard = () => [env.isSeen(region), region.textContent];
  assert.deepEqual(heard(), [true, '']);
  assert.equal(region.getAttribute('aria-atomic'), 'false'); // a changed setting doesn't repeat the result
  env.tap('Restore');
  assert.deepEqual(heard(), [true, REFUSED]);
  env.paste(textOf({}));
  assert.deepEqual(heard(), [true, '']);
  env.tap('Restore');
  assert.deepEqual(heard(), [true, 'Backup of 28 December 2026: 1 habit, 2 days done, the last on 18 December 2026.' +
    'Your unsaved changes will be lost.']);
});

test('page: the check\'s result is written only when it changes, as a screen reader says it each time', () => {
  const env = fakePage(SAMPLE_NAMES, 'text');
  const writes = () => ['RestoreNote', 'RestoreUnsaved'].map((id) => env.items[id].$manipulatorTarget[0].writes);
  openRestore(env);
  env.paste('Hello');
  env.tap('Restore');
  let before = writes();
  env.tap('Restore'); // the same result
  assert.deepEqual(writes(), before);
  env.paste(textOf({}));
  before = writes();
  env.paste(textOf({}) + ' ');
  env.paste(textOf({}));
  assert.deepEqual(writes(), before);
  env.type(0, 'R');
  env.tap('Restore');
  before = writes();
  env.type(0, 'Re');
  env.type(0, 'Rea');
  env.tap('Restore'); // the question
  assert.deepEqual(writes(), before);
});

test('page: Habity controls is a closed row below Add, open apart from the habits', () => {
  const env = fakePage(SAMPLE_NAMES);
  assert.deepEqual(seenRows(env), [...SAMPLE_NAMES.filter(Boolean), 'Habity controls']);
  const help = env.items.HelpHeading.$element[0].parentNode;
  const below = help.parentNode.children;
  assert.equal(below.indexOf(help), below.length - 1);
  assert.equal(below[below.length - 2], env.items.AddNote.$element[0]);
  env.openRow('Heading2');
  assert.equal(env.isSeen(env.items.HelpText.$element[0]), false);
  env.openRow('HelpHeading');
  assert.deepEqual(env.openRows(), ['Heading2', 'HelpHeading']);
  assert.equal(env.isSeen(env.items.HelpText.$element[0]), true); // in the tap itself, not after it
  env.openRow('HelpHeading');
  assert.deepEqual(env.openRows(), ['Heading2']);
});

test('Habity controls says how to open a month and change an earlier day, with buttons and by touch', () => {
  assert.equal(defaultOf('HelpHeading'), 'Habity controls');
  const lines = defaultOf('HelpText').split(/<\/?(?:h5|div|dl|dt|dd)[^>]*>/).filter(Boolean);
  assert.deepEqual(lines, [
    'Open a habit\'s month', 'Buttons', 'Choose a habit → hold Select', 'Touch', 'Hold a habit',
    'Change an earlier day', 'Open the habit\'s month, then:',
    'Buttons', 'Select → pick a day → Select', 'Touch', 'Tap a day → hold anywhere'
  ]);
});

test('page: the strip, the help and the lines that warn have their look', () => {
  const { items } = fakePage(SAMPLE_NAMES);
  for (const id of ['TopNote', 'BackupUnsaved', 'RestoreUnsaved']) {
    assert.equal(items[id].$element[0].classList.contains('warn'), true);
  }
  assert.equal(items.WeekStrip.$manipulatorTarget[0].classList.contains('strip'), true);
  assert.equal(items.HelpHeading.$element[0].parentNode.classList.contains('help'), true);
  for (const name of ['warn', 'strip', 'help', 'day', 'mark', 'on', 'today', 'later']) {
    assert.match(PAGE_CSS, new RegExp(`\\.${name}[ :]`));
  }
  assert.match(PAGE_CSS, /\.day u \{[^}]*height: 3px/);
  assert.match(PAGE_CSS, /\.today u \{ background: #111; \}/);
  assert.equal(styleOf('#main-form .note').color, styleOf('#main-form .warn p').color);
});

// Today counted from 0, on a Tuesday.
for (const [listDays, starts, letters, today] of [['0', ['0', '5', '6'], 'WTFSSMT', 6], ['1', ['0'], 'MTWTFSS', 1],
  ['1', ['5'], 'SSMTWTF', 3], ['1', ['6'], 'SMTWTFS', 2]]) {
  test(`the example strip: ${letters}, with today at ${today}`, () => {
    for (const start of starts) {
      const days = weekStrip(start, listDays);
      assert.equal(days.map((day) => day.letter).join(''), letters);
      days.forEach((day, i) => {
        if (i < today) assert.match(day.kind, /^(on|off)$/);
        else assert.equal(day.kind, i === today ? 'today' : 'later');
      });
    }
  });
}

test('page: the example strip follows the week settings at once', () => {
  const env = fakePage(SAMPLE_NAMES, '', undefined, {}, { WeekStart: '6', ListDays: '1' });
  const strip = env.items.WeekStrip.$manipulatorTarget[0];
  const drawn = () => [strip.textContent, strip.children.findIndex((day) => day.classList.contains('today')),
    strip.children.filter((day) => day.classList.contains('later')).length, strip.getAttribute('aria-label')];
  const LABEL = 'How the list shows the days on a Tuesday: ';
  assert.equal(strip.getAttribute('role'), 'img');
  assert.deepEqual(drawn(), ['SMTWTFS', 2, 4, `${LABEL}This week, from Sunday`]);
  assert.ok(strip.children.every((day) => day.querySelectorAll('b').length === 1)); // its circle
  assert.ok(strip.children.every((day) => day.querySelectorAll('u').length === 1)); // shows as a bar under today
  env.choose('WeekStart', '5');
  assert.deepEqual(drawn(), ['SSMTWTF', 3, 3, `${LABEL}This week, from Saturday`]);
  env.choose('WeekStart', '0');
  assert.deepEqual(drawn(), ['MTWTFSS', 1, 5, `${LABEL}This week, from Monday`]);
  env.choose('ListDays', '0');
  assert.deepEqual(drawn(), ['WTFSSMT', 6, 0, `${LABEL}Last 7 days`]);
});

test('page: the text size starts on Auto, with a note right below it', () => {
  const env = fakePage(SAMPLE_NAMES);
  const card = env.items.TextSize.$element[0].parentNode;
  const place = (key) => card.children.indexOf(env.items[key].$element[0]);
  env.showTab(1);
  assert.equal(env.items.TextSize.get(), '0');
  assert.deepEqual([place('TextSize'), place('TextSizeNote')], [place('Header') + 1, place('Header') + 2]);
  assert.equal(env.items.TextSizeNote.$element[0].classList.contains('hint'), true); // small and grey
  assert.equal(env.shownText('TextSizeNote'), 'Follows your watch\'s own Text Size.');
});

test('page: the note is about the chosen text size, with the header chosen too', () => {
  const AUTO = 'Follows your watch\'s own Text Size.';
  const upTo = (count) => `Up to ${count} habits on the screen.`;
  const round2 = { 0: [AUTO, upTo(5), upTo(4), upTo(3)], 1: [AUTO, upTo(6), upTo(5), upTo(4)] };
  const time2 = { 0: [AUTO, upTo(6), upTo(5), upTo(4)], 1: [AUTO, upTo(7), upTo(6), upTo(5)] };
  // Without a known watch the smaller numbers: never more than fits.
  for (const [watch, fits] of [['gabbro', round2], ['emery', time2], ['', round2], ['basalt', round2]]) {
    for (const Header of ['0', '1']) check(watch, Header, fits[Header]);
  }

  function check(watch, Header, notes) {
    const env = fakePage(SAMPLE_NAMES, '', undefined, { watch });
    env.showTab(1);
    notes.forEach((note, size) => {
      const TextSize = String(size);
      env.choose('Header', Header === '0' ? '1' : '0');
      env.choose('TextSize', TextSize);
      env.choose('Header', Header);
      assert.equal(env.shownText('TextSizeNote'), note); // on a tap on the header
      env.choose('TextSize', TextSize === '0' ? '1' : '0');
      env.choose('TextSize', TextSize);
      assert.equal(env.shownText('TextSizeNote'), note); // and on the size
      const saved = fakePage(SAMPLE_NAMES, '', undefined, { watch }, { Header, TextSize });
      saved.showTab(1);
      assert.equal(saved.shownText('TextSizeNote'), note);
    });
  }
});

test('page: another text size alone is an unsaved change of the settings', () => {
  const env = fakePage(SAMPLE_NAMES);
  assert.equal(env.status(), 'No changes');
  env.choose('TextSize', '1');
  assert.equal(env.status(), 'Unsaved changes');
  env.choose('TextSize', '0');
  assert.equal(env.status(), 'No changes');
});

test('page: a line under the strip says that it is an example, once for a screen reader', () => {
  const env = fakePage(SAMPLE_NAMES);
  const card = env.items.WeekStrip.$element[0].parentNode;
  const line = env.items.WeekStripNote.$element[0];
  const shown = () => [card.children.indexOf(line) - card.children.indexOf(env.items.WeekStrip.$element[0]),
    env.items.WeekStripNote.$manipulatorTarget[0].textContent];
  env.showTab(1);
  assert.equal(env.isSeen(line), true);
  assert.equal(card.children[card.children.length - 1], line);
  assert.equal(line.classList.contains('hint'), true); // small and grey
  assert.equal(line.getAttribute('aria-hidden'), 'true'); // the strip's label says "on a Tuesday"
  assert.deepEqual(shown(), [1, 'Example, on a Tuesday']);
  for (const [key, value] of [['WeekStart', '5'], ['ListDays', '1'], ['WeekStart', '6']]) {
    env.choose(key, value);
    assert.deepEqual(shown(), [1, 'Example, on a Tuesday']);
  }
});

test('page: a pasted backup says what it lacks in the words above Copy', () => {
  for (const [fields, lines] of [
    [{ missing: [2] }, ['Habit 3 can\'t be read and isn\'t in this backup.']],
    [{ missing: [2, 5] }, ['Habits 3 and 6 can\'t be read and aren\'t in this backup.']],
    [{ marks: '?1' }, ['1 day can\'t be read and is empty in this backup.']],
    [{ marks: '?2?1' }, ['2 days can\'t be read and are empty in this backup.']],
    [{ unsaved: true }, ['The last changes couldn\'t be saved and may be missing from this backup.']],
    [{ marks: '?1', unsaved: true, missing: [2] }, [
      'Habit 3 can\'t be read and isn\'t in this backup.',
      '1 day can\'t be read and is empty in this backup.',
      'The last changes couldn\'t be saved and may be missing from this backup.'
    ]],
    [{}, []]
  ]) {
    const text = textOf(fields);
    const env = fakePage(SAMPLE_NAMES, text, undefined, { backupMissing: missingLines(readBackup(text).backup) });
    openRestore(env);
    env.paste(text);
    env.tap('Restore');
    const [summary, ...lacks] = env.restoreNote().split('\n');
    assert.match(summary, /^Backup of 28 December 2026: 1 habit, /);
    assert.deepEqual(lacks, lines);
    assert.deepEqual(linesOf(env.items.BackupMissing), lines);
    const gaps = (id) => env.items[id].$manipulatorTarget[0].children.map((line) => line.style.marginTop || '');
    assert.deepEqual(gaps('RestoreNote'), ['', ...lines.map(() => '.5rem')]);
    assert.deepEqual(gaps('BackupMissing'), lines.map((_, i) => (i > 0 ? '.5rem' : '')));
    assert.equal(env.items.Restore.get(), 'Replace everything on the watch');
  }
});

test('page: a pasted backup is told by what it lacks itself, not by what the watch\'s lacks', () => {
  const told = (watch, pasted) => {
    const env = fakePage(SAMPLE_NAMES, watch, undefined, { backupMissing: missingLines(readBackup(watch).backup) });
    openRestore(env);
    env.paste(pasted);
    env.tap('Restore');
    return env.restoreNote().split('\n').slice(1);
  };
  const lacking = textOf({ missing: [2] });
  assert.deepEqual(told(textOf({}), lacking), ['Habit 3 can\'t be read and isn\'t in this backup.']);
  assert.deepEqual(told(lacking, textOf({})), []);
});

test('what is in a backup: its habits and days, what it lacks, and days after today', () => {
  const told = (fields, today = 20805, lacks = []) => // 18 December
    describeBackup(readBackup(textOf(fields)).backup, lacks, today);
  assert.deepEqual(told({ marks: '0' }), ['Backup of 28 December 2026: 1 habit, no days done.']);
  assert.deepEqual(told({ marks: '1' }), ['Backup of 28 December 2026: 1 habit, 1 day done, the last on 18 December 2026.']);
  assert.deepEqual(told({ marks: '?2?1' }, 20804, ['No habit 3.', 'No 2 days.']), [
    'Backup of 28 December 2026: 1 habit, 2 days done, the last on 18 December 2026.',
    'No habit 3.',
    'No 2 days.',
    'It has days after today.'
  ]);
});

test('the look: what is tapped goes straight to its new state; only Save shows that it is pressed', () => {
  const pressed = cssRules().filter((rule) => /:(active|hover)/.test(rule.selector)); // a phone keeps both after a tap
  assert.deepEqual(pressed.map((rule) => [rule.selector, rule.style]), [
    ['#main-form label:active', { background: 'none' }], // undoes Clay's
    ['#main-form .save-bar button:active', { opacity: '.8' }]
  ]);
  // Clay's own rules for these are grey, and red for Save.
  for (const selector of ['#main-form', '#main-form button', '#main-form label']) {
    assert.equal(styleOf(selector)['-webkit-tap-highlight-color'], 'transparent', selector);
  }
  const highlights = cssRules().map((rule) => rule.style['-webkit-tap-highlight-color']).filter(Boolean);
  assert.deepEqual([...new Set(highlights)], ['transparent']); // no other rule sets one again
  assert.doesNotMatch(PAGE_CSS, /transition|animation/);
});

test('the look: the tab bar and the Save bar have the page\'s colour, and a line towards what scrolls', () => {
  assert.equal(styleOf('body').background, '#1d1d1d');
  for (const [bar, line] of [['.tabs', '0 -1px #4a4a4a'], ['.save-bar', '0 1px #4a4a4a']]) {
    const style = styleOf(`#main-form ${bar}`);
    assert.equal(style.background, undefined, bar); // the body's shows
    assert.equal(style['box-shadow'], `inset ${line}`);
    const others = cssRules().filter((rule) => rule.selector.endsWith(bar) && rule.style.background);
    assert.deepEqual(others, []); // nor from another selector
  }
});

test('the sources copied into the page survive Clay\'s String.replace', () => {
  const sources = [page.habitsPage, page.createHabitSlots, page.describeBackup, frame.createFrame,
    frame.createChanges, frame.weekStrip, readBackup, missingLines, PAGE_CSS].map(String);
  for (const source of sources) {
    assert.doesNotMatch(source, /\$[$&`'"]/);
    assert.doesNotMatch(source, /<\/script/i);
  }
});

test('page: the saved backups are listed with what they are, and other places are hidden', () => {
  const env = openSaved([copyOf(28, 'Newest, incomplete')]);
  assert.deepEqual(env.savedCopies(), [['28 December 2026, 09:14', 'Newest, incomplete']]);
  for (const id of ['SavedCopy1', 'CopySaved1', 'RestoreSaved1', 'SavedNote1', 'SavedText']) {
    assert.equal(env.isSeen(env.items[id].$element[0]), false, id);
  }

  const both = openSaved([copyOf(28, 'Newest, incomplete'), copyOf(27, PREVIOUS)]);
  assert.deepEqual(both.savedCopies(), [
    ['28 December 2026, 09:14', 'Newest, incomplete'],
    ['27 December 2026, 09:14', PREVIOUS]
  ]);
  assert.equal(both.isSeen(both.items.CopySaved1.$element[0]), true);
  assert.equal(both.shownText('SavedAbout'), 'Habity saves a backup once a day, when you open it on your watch. ' +
    'Habity keeps them on this phone only, and they go when you remove Habity.');
  assert.equal(both.items.CopySaved1.$manipulatorTarget[0].getAttribute('aria-label'), 'Copy, 27 December 2026, 09:14');
  assert.equal(both.items.RestoreSaved0.$manipulatorTarget[0].getAttribute('aria-label'), 'Restore, 28 December 2026, 09:14');
});

test('page: when today\'s backup isn\'t saved, the closed row says so, and the open one what happens next', () => {
  const again = 'Today\'s backup isn\'t saved. Habity tries again the next time you open it on your watch.';
  const byHand = ' To keep one now, use "Copy backup" under "Make a backup".';
  for (const copies of [[], [copyOf(28, 'Newest, complete')]]) {
    for (const [backup, line] of [['text', again + byHand], ['', again]]) {
      const env = openSaved(copies, undefined, backup, { notSavedToday: true });
      assert.equal(env.shownText('NotSaved'), line);
      env.openRow('SavedHeading'); // closes it
      assert.equal(env.shownText('NotSaved'), '');
      const note = env.row('SavedHeading').querySelector('.note');
      assert.deepEqual([note.textContent, env.isSeen(note)], ['Not saved today', true]);
    }
  }
  const saved = openSaved([copyOf(28, 'Newest, complete')]);
  assert.equal(saved.shownText('NotSaved'), '');
  assert.equal(saved.row('SavedHeading').querySelector('.note'), null);
});

test('page: without saved backups it says when one is made, and has no buttons', () => {
  const env = openSaved([]);
  assert.deepEqual(env.savedCopies(), []);
  assert.equal(env.shownText('SavedAbout'), 'There are no saved backups yet. One is made once a day, when you ' +
    'open Habity on your watch with the phone connected.');
  const panel = env.items.SavedAbout.$element[0].parentNode;
  assert.deepEqual(panel.querySelectorAll('button').filter(env.isSeen), []);
});

test('page: Copy on a saved backup copies that text and hides it again', () => {
  const copies = [copyOf(28, 'Newest, complete'), copyOf(27, PREVIOUS, "100% $' \u{1F3C3}")];
  const env = openSaved(copies);
  env.tap('CopySaved1');
  assert.deepEqual(env.copied, [copies[1].text]);
  assert.deepEqual([env.shownText('SavedNote0'), env.shownText('SavedNote1')], ['', 'Copied']);
  assert.equal(env.isSeen(env.savedArea()), false);
  assert.equal(env.document.activeElement, env.items.CopySaved1.$manipulatorTarget[0]);
  env.tap('CopySaved0');
  assert.equal(env.copied[1], copies[0].text);
  assert.deepEqual([env.shownText('SavedNote0'), env.shownText('SavedNote1')], ['Copied', '']);
  assert.equal(env.status(), 'No changes');
});

test('page: when a saved backup can\'t be copied, its text stays, right below how to copy it', () => {
  for (const copy of [() => false, () => { throw new Error('not allowed'); }]) {
    const copies = [copyOf(28, 'Newest, incomplete'), copyOf(27, PREVIOUS)];
    const env = openSaved(copies, copy);
    env.tap('CopySaved0');
    assert.equal(env.shownText('SavedNote0'), 'Hold the text below to copy it.');
    assert.equal(env.isSeen(env.savedArea()), true);
    assert.equal(env.savedArea().value, copies[0].text);
    assert.equal(env.savedArea().readOnly, true);
    const panel = env.items.SavedText.$element[0].parentNode;
    const order = panel.querySelectorAll('p');
    const at = (id) => order.indexOf(env.items[id].$manipulatorTarget[0]);
    assert.equal(at('SavedText'), at('SavedNote0') + 1);
    env.tap('CopySaved1');
    assert.equal(env.savedArea().value, copies[1].text);
    assert.equal(panel.querySelectorAll('p').indexOf(env.items.SavedText.$manipulatorTarget[0]),
      panel.querySelectorAll('p').indexOf(env.items.SavedNote1.$manipulatorTarget[0]) + 1);
    assert.equal(env.shownText('SavedNote0'), '');
  }
});

test('page: Restore on a saved backup fills the restore row and checks it, and asks before it replaces', () => {
  const env = openSaved([copyOf(28, 'Newest, complete'), copyOf(27, PREVIOUS, "100% $' x")]);
  env.tap('RestoreSaved1');
  assert.deepEqual(env.openRows(), ['RestoreHeading']);
  assert.equal(env.restoreArea().value, copyOf(27, '', "100% $' x").text);
  assert.equal(env.restoreNote(), 'Backup of 27 December 2026: 1 habit, 2 days done, the last on 18 December 2026.');
  assert.equal(env.items.Restore.get(), 'Replace everything on the watch');
  assert.equal(env.document.activeElement, env.row('RestoreHeading'));
  assert.equal(env.scrolled.at(-1), 'Restore');
  env.tap('Restore');
  assert.equal(env.items.Restore.get(), 'Replace all habits and days?');
  assert.equal(env.location.href, 'page');
  env.tap('Restore');
  const [, response] = env.location.href.match(/^back#(.*)$/);
  assert.deepEqual(JSON.parse(decodeURIComponent(response)), { Import: copyOf(27, '', "100% $' x").text });
});

test('page: Restore on another saved backup takes the first one\'s question back', () => {
  const env = openSaved([copyOf(28, 'Newest, incomplete'), copyOf(27, PREVIOUS)]);
  env.tap('RestoreSaved0');
  env.tap('Restore');
  env.openRow('SavedHeading');
  env.tap('RestoreSaved1');
  assert.equal(env.items.Restore.get(), 'Replace everything on the watch');
  assert.match(env.restoreNote(), /^Backup of 27 December/);
  assert.equal(env.shownText('RestoreAskNote'), '');
});

test('page: a saved backup that fails its check doesn\'t leave the one before it to be put back', () => {
  const env = openSaved([copyOf(28, 'Newest, incomplete'), { ...copyOf(27, PREVIOUS), text: 'Hello' }]);
  env.tap('RestoreSaved0');
  env.openRow('SavedHeading');
  env.tap('RestoreSaved1');
  assert.equal(env.items.Restore.get(), 'Check backup');
  assert.match(env.restoreNote(), /^This isn't a Habity backup/);
});

test('page: Restore on a saved backup is no unsaved change, and says when those will be lost', () => {
  const env = openSaved([copyOf(28, 'Newest, complete')]);
  env.tap('RestoreSaved0');
  assert.equal(env.status(), 'No changes');
  assert.equal(env.shownText('RestoreUnsaved'), '');

  const changed = openSaved([copyOf(28, 'Newest, complete')]);
  changed.type(0, 'Reading');
  changed.tap('RestoreSaved0');
  assert.equal(changed.status(), 'Unsaved changes');
  assert.equal(changed.shownText('RestoreUnsaved'), 'Your unsaved changes will be lost.');
  assert.equal(changed.save(), true);
  assert.equal(changed.valuesOf(0)[0], 'Reading');
  assert.equal(changed.location.href, 'page');
});

test('page: the saved backups are there when the watch didn\'t send its habits', () => {
  const env = openSaved([copyOf(28, 'Newest, complete')], undefined, '');
  assert.equal(env.savedCopies().length, 1);
  env.tap('RestoreSaved0');
  assert.equal(env.items.Restore.get(), 'Replace everything on the watch');
});

test('page: Support Habity is a closed row at the bottom of Settings only, open apart from the backups', () => {
  const env = openSupport(() => Promise.resolve(true));
  assert.equal(seenRows(env).pop(), 'Support Habity');
  const support = env.items.SupportHeading.$element[0].parentNode;
  assert.equal(support.parentNode.children.indexOf(support), support.parentNode.children.length - 1);
  assert.equal(env.shownText('SupportText'),
    'Habity is free and open source. If it helps you keep a habit going, you can buy me a coffee.');
  assert.equal(env.shownText('OpenKofi'), 'Open Ko-fi');
  assert.equal(env.shownText('KofiAddress'), '');
  env.openRow('RestoreHeading');
  assert.deepEqual(env.openRows(), ['RestoreHeading', 'SupportHeading']);
  assert.equal(fakePage(SAMPLE_NAMES).isOpen('SupportHeading'), false);
  env.showTab(0);
  assert.equal(env.shownText('SupportText'), '');
});

for (const opened of [true, false]) {
  test(`page: Open Ko-fi asks the Pebble app once, and the page stays as it is when it is ${opened ? 'opened' : 'cancelled'}`, async () => {
    const asked = [];
    const env = openSupport((url) => { asked.push(url); return Promise.resolve(opened); });
    env.type(0, 'Read more');
    env.choose('Header', '1');
    env.all('.middle')[0].scrollTop = 300;
    env.tap('OpenKofi');
    await settled();
    assert.deepEqual(asked, ['https://ko-fi.com/joostvisser']);
    assert.equal(env.location.href, 'page');
    assert.equal(env.valuesOf(0)[0], 'Read more');
    assert.equal(env.items.Header.get(), '1');
    assert.equal(env.status(), 'Unsaved changes');
    assert.match(chosenTab(env), /^Settings/);
    assert.equal(env.all('.middle')[0].scrollTop, 300);
    assert.equal(env.shownText('OpenKofi'), 'Open Ko-fi');
    assert.equal(env.shownText('KofiAddress'), '');
  });
}

test('page: without openUrl the Ko-fi address stands there as text, and no button', () => {
  for (const pebble of [undefined, {}]) {
    const env = fakePage(SAMPLE_NAMES, '', undefined, {}, {}, { pebble });
    env.showTab(1);
    env.openRow('SupportHeading');
    assert.equal(env.shownText('OpenKofi'), '');
    assert.equal(env.shownText('KofiAddress'), 'ko-fi.com/joostvisser');
  }
  assert.equal(styleOf('#main-form .address p')['user-select'], 'text');
  assert.equal(styleOf('#main-form .address p')['-webkit-user-select'], 'text');
});

test('page: when openUrl fails the address takes the button\'s place, and the focus', async () => {
  for (const openUrl of [() => Promise.reject(new Error('no')), () => { throw new Error('no'); }]) {
    const env = openSupport(openUrl);
    env.tap('OpenKofi');
    await settled();
    assert.equal(env.shownText('OpenKofi'), '');
    assert.equal(env.shownText('KofiAddress'), 'ko-fi.com/joostvisser');
    assert.equal(env.document.activeElement, env.items.KofiAddress.$manipulatorTarget[0]);
  }
});

test('page: Open Ko-fi is no change and nothing of it is sent', async () => {
  const env = openSupport(() => Promise.resolve(true));
  const before = sentBy(env);
  env.tap('OpenKofi');
  await settled();
  assert.equal(env.status(), 'No changes');
  assert.deepEqual(sentBy(env), before);
  assert.doesNotMatch(JSON.stringify(env.answer()), /ko-?fi/i);
});

test('the page loads nothing from Ko-fi: its address is only in the script, not in a link or an image', () => {
  assert.doesNotMatch(JSON.stringify(buildConfig(SLOT_COLORS, PALETTE)) + PAGE_CSS, /https?:|<a |<img|<script|<iframe/i);
  const script = String(page.habitsPage);
  assert.deepEqual(script.match(/https?:[^']*/g), ['https://ko-fi.com/joostvisser']);
  assert.equal(script.match(/\bKOFI\b/g).length, 2); // where it is set, and openUrl
});

const REMINDER_ROWS = (i) => [`Reminder[${i}]`, `ReminderTime[${i}]`, `ReminderNote${i}`];
const REMINDER_NOTE = 'Pops up on your watch each day, unless the habit is already done. Open Habity at least once a ' +
  'week to keep them coming.';

function seenReminder(env, i) {
  return REMINDER_ROWS(i).map((id) => env.isSeen(env.items[id].$element[0]));
}

function openSupport(openUrl) {
  const env = fakePage(SAMPLE_NAMES, '', undefined, {}, {}, { pebble: { openUrl } });
  env.showTab(1);
  env.openRow('SupportHeading');
  return env;
}

// After what a promise of the page does.
function settled() {
  return new Promise((resolve) => { setImmediate(resolve); });
}

// Every rule of the page's look, a selector at a time: {selector, style: {property: value}}.
function cssRules() {
  return [...PAGE_CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, declarations]) => {
    const style = Object.fromEntries(declarations.split(';').filter((one) => one.trim())
      .map((one) => [one.slice(0, one.indexOf(':')).trim(), one.slice(one.indexOf(':') + 1).trim()]));
    return selectors.split(',').map((selector) => ({ selector: selector.trim(), style }));
  });
}

function styleOf(selector) {
  return Object.assign({}, ...cssRules().filter((rule) => rule.selector === selector).map((rule) => rule.style));
}

// The page opened on these habits. used: the slots that are taken without one.
// order: the slot at each place in the list, as digits.
function open(names, used = [], order) {
  return createHabitSlots(names, names.map((name, i) => name !== '' || used.includes(i)), [], LEAVE_OUT, order);
}

// The two taps on Remove, in the row of this slot.
function remove(env, i) {
  if (!env.isOpen(`Heading${i}`)) env.openRow(`Heading${i}`);
  env.tap(`Remove${i}`);
  env.tap(`Remove${i}`);
}

// A backup of one habit, unless `habits` says otherwise, whose last day is 18 December 2026.
function textOf({ name = 'Read', marks = '2001', unsaved = false, missing = [], habits }) {
  const first = 20805 - marks.length + 1;
  const habit = { slot: 0, name, color: 'purple', maxLevel: 2, start: first, first, marks,
    window: 20805 - 364, carry: 0, best: 0 };
  return writeBackup({ made: '2026-12-28 09:14', header: 'dots', weekStart: 0, listDays: 0, textSize: 0, habits: habits || [habit], missing, unsaved });
}

function chosenTab(env) {
  return env.tabs().find((tab) => tab.getAttribute('aria-selected') === 'true').textContent;
}

function openBackup(env) {
  env.showTab(1);
  env.openRow('BackupHeading');
}

const PREVIOUS = 'Previous, complete: from before a reset, a restore or missing days';

// A saved backup as the phone gives it, its text not yet encoded.
function copyOf(day, kind, name = 'Read') {
  return { title: `${day} December 2026, 09:14`, kind, text: textOf({ name }).replace('2026-12-28 09:14', `2026-12-${day} 09:14`) };
}

function openSaved(copies, copy, backup = 'text', userData = {}) {
  const encoded = copies.map((one) => ({ ...one, text: encodeURIComponent(one.text) }));
  const env = fakePage(SAMPLE_NAMES, backup, copy, { copies: encoded, ...userData });
  env.showTab(1);
  env.openRow('SavedHeading');
  return env;
}

function openRestore(env) {
  env.showTab(1);
  env.openRow('RestoreHeading');
}

function aboutRestore() {
  return defaultOf('RestoreAbout');
}

// What clay-config.js gives an item to start with.
function defaultOf(id) {
  const items = buildConfig(SLOT_COLORS, PALETTE).flatMap((part) => part.items || [part]);
  return items.find((item) => item.id === id).defaultValue;
}

function shown(slots) {
  return TEN.map((_, i) => i).filter(slots.isShown);
}

// The titles of the rows that show, on the open tab.
function seenRows(env) {
  return env.all('button').filter((button) => button.getAttribute('aria-expanded') !== null && env.isSeen(button))
    .map((button) => button.textContent);
}

// The message that Save makes of the page.
function sentBy(env) {
  return toMessage(env.answer(), messageKeys);
}

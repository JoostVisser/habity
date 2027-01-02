// A reminder per habit: a pin on the watch's timeline for today and each of the next 7 days, which the Pebble
// app keeps and sends to the watch, also while Habity is closed. What the user chose and the pins that are
// there are stored here, and only the difference is added or deleted. Pure CommonJS with no Pebble globals,
// like settings.js. The rules are in docs/architecture.md, Reminders.
var REMINDERS_KEY = 'habity-reminders'; // {choices: [{slot, name, time: "20:00"}], pins: {id: {at: in ms, title}}}
var SLOTS = require('./settings').SLOT_COLORS.length;
var DEFAULT_TIME = '20:00';
var DAYS_AHEAD = 7;
var PERMISSION = 'Timeline';
var ICON = 'system://images/NOTIFICATION_REMINDER';
var LOOK_MS = 5000; // between two looks at whether the user has answered
var LOOKS = 24; // 2 minutes of them

// timeline: the Pebble object, of which only insertTimelinePin, deleteTimelinePin and permissions are used.
// keys: the build's message_keys. count(): today's count (count.js, stored), or null. now(): a Date.
function createReminders(deps) {
  var permission = hasPins() ? '' : 'unsupported'; // or 'granted', 'prompt' or 'denied'; '' before the first answer
  var isAdding = false; // also while it waits for an answer about the permission
  var looksLeft = 0;

  // Deletes at once: Habity can be closed the next moment, and then nothing that waits runs any more.
  function sync() {
    if (!hasPins()) return;
    removeUnwanted();
    looksLeft = LOOKS;
    if (isAdding) return; // each step there looks again at what is missing
    isAdding = true;
    queryPermission(function () {
      if (permission === 'prompt') askUser();
      goOn();
    });
  }

  function goOn() {
    if (permission === 'granted') return addNextDay();
    if (permission === 'denied') remove(Object.keys(read().pins));
    if (permission !== 'prompt' || looksLeft === 0 || missingPins().length === 0) {
      isAdding = false;
      return;
    }
    looksLeft--;
    deps.schedule(function () { queryPermission(goOn); }, LOOK_MS);
  }

  // A query doesn't ask the user, an insert does. The Pebble app drops that pin without a word, so it isn't
  // listed. It is one that belongs there, as the user may have allowed it a moment before.
  function askUser() {
    missingPins().slice(0, 1).forEach(insert);
  }

  // The nearest first. A day at a time, as each insert holds up everything else here for about 30 ms.
  function addNextDay() {
    var missing = missingPins();
    var added = missing.filter(function (pin) { return pin.day === missing[0].day; });
    added.forEach(insert);
    if (added.length === 0 || !list(added)) {
      isAdding = false;
      return;
    }
    deps.schedule(addNextDay, 0);
  }

  // After the insert: when the app stops in between, the next start only does it again. Without room for
  // the list they go again, as nothing could delete them later.
  function list(added) {
    var stored = read();
    added.forEach(function (pin) { stored.pins[pin.id] = { at: pin.at, title: pin.title }; });
    if (write(stored)) return true;
    added.forEach(function (pin) { deps.timeline.deleteTimelinePin(pin.id); });
    return false;
  }

  function insert(pin) {
    var time = new Date(pin.at).toISOString();
    deps.timeline.insertTimelinePin({
      id: pin.id,
      time: time,
      // The timeline shows a subtitle and no body, the reminder that pops up the other way round.
      layout: { type: 'genericPin', title: pin.title, subtitle: 'Habit reminder', tinyIcon: ICON },
      reminders: [{
        time: time,
        layout: { type: 'genericReminder', title: pin.title, body: 'Habit reminder', tinyIcon: ICON }
      }]
    });
  }

  function missingPins() {
    var pins = read().pins;
    return wantedPins().filter(function (pin) {
      var there = pins[pin.id];
      return !there || there.at !== pin.at || there.title !== pin.title;
    });
  }

  function removeUnwanted() {
    var wanted = wantedPins().map(function (pin) { return pin.id; });
    remove(Object.keys(read().pins).filter(function (id) { return wanted.indexOf(id) < 0; }));
  }

  // One whose time has passed is only taken off the list: it is the timeline's past.
  function remove(ids) {
    if (ids.length === 0) return;
    var stored = read();
    var now = deps.now().getTime();
    ids.forEach(function (id) {
      if (stored.pins[id].at > now) deps.timeline.deleteTimelinePin(id);
      delete stored.pins[id];
    });
    write(stored);
  }

  // [{id, day, at, title}], the nearest day first: every pin that should still come. By the calendar and
  // not in steps of 24 hours, so that the time stays right when the clock changes.
  function wantedPins() {
    var now = deps.now();
    var choices = read().choices;
    var pins = [];
    for (var n = 0; n <= DAYS_AHEAD; n++) {
      choices.forEach(function (choice) {
        var time = choice.time.split(':').map(Number);
        var at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, time[0], time[1]).getTime();
        if (at <= now.getTime() || isDone(choice.slot, at)) return;
        var day = dateText(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
        pins.push({ id: 'reminder-' + choice.slot + '-' + day, day: day, at: at, title: choice.name });
      });
    }
    return pins;
  }

  // Full on the habit day that this moment belongs to: that one ends at 04:00, as on the watch.
  function isDone(slot, at) {
    var count = deps.count();
    return Boolean(count) && at < count.until * 1000 && (count.slots & (1 << slot)) !== 0;
  }

  function queryPermission(answered) {
    if (!deps.timeline.permissions) { // a Pebble app from before it asked
      permission = 'granted';
      return answered();
    }
    deps.timeline.permissions.query(PERMISSION).then(function (state) {
      permission = state;
      answered();
    }, function (e) {
      isAdding = false; // until the next sync
      deps.log('Reminders: no answer about the permission: ' + e);
    });
  }

  function hasPins() {
    return Boolean(deps.timeline.insertTimelinePin);
  }

  // A Save. answer: the page's (settings.js, readAnswer), msg: what the watch gets of it (toMessage), with
  // the names as they are stored. A slot that one of them leaves out keeps its reminder, unless the watch
  // has no habit there, as after a reset. inUse: the slots that do have one, also one that can't be read.
  function saved(answer, msg, inUse) {
    var before = read().choices;
    var choices = [];
    for (var slot = 0; slot < SLOTS; slot++) {
      var name = msg[deps.keys.Name + slot];
      var isOn = valueOf(answer, 'Reminder[' + slot + ']');
      if (name === undefined ? inUse.indexOf(slot) >= 0 : name !== '' && isOn === undefined) {
        choices = choices.concat(before.filter(isIn(slot)));
      } else if (name && isOn === true) {
        choices.push({ slot: slot, name: name, time: cleanTime(valueOf(answer, 'ReminderTime[' + slot + ']')) });
      }
    }
    choose(choices);
  }

  // A backup took the place of all habits: a reminder follows its habit's name, in its own slot if it can.
  // Doing this twice changes nothing more. habits: [{slot, name}, ...], as they are on the watch now.
  function restored(habits) {
    var left = read().choices;
    var choices = [];
    function take(habit, isSame) {
      var choice = left.filter(function (each) { return each.name === habit.name && isSame(each); })[0];
      if (!choice) return false;
      left = left.filter(function (each) { return each !== choice; });
      choices.push({ slot: habit.slot, name: habit.name, time: choice.time });
      return true;
    }
    habits.filter(function (habit) {
      return !take(habit, isIn(habit.slot));
    }).forEach(function (habit) {
      take(habit, function () { return true; });
    });
    choose(choices);
  }

  function choose(choices) {
    var stored = read();
    stored.choices = choices;
    write(stored);
    if (isAdding && permission === 'prompt') askAgain();
    sync();
  }

  // The user may have closed the question. Not after an Allow that isn't known here yet: that insert would
  // add a pin that isn't listed.
  function askAgain() {
    queryPermission(function () {
      if (permission === 'prompt') askUser();
    });
  }

  // The page's values. habits: what it shows, [{slot, name}, ...]. Another habit in the slot than the one that
  // the reminder was for, as on a second watch, has none.
  function pageValues(habits) {
    var choices = read().choices;
    var values = {};
    for (var slot = 0; slot < SLOTS; slot++) {
      var habit = habits.filter(isIn(slot))[0];
      var choice = choices.filter(isIn(slot))[0];
      var isOn = Boolean(habit && choice) && habit.name === choice.name;
      values['Reminder[' + slot + ']'] = isOn;
      values['ReminderTime[' + slot + ']'] = isOn ? choice.time : DEFAULT_TIME;
    }
    return values;
  }

  function read() {
    try {
      var stored = JSON.parse(deps.storage.getItem(REMINDERS_KEY));
      if (Array.isArray(stored.choices) && stored.pins) return stored;
    } catch (e) {
      // As without any.
    }
    return { choices: [], pins: {} };
  }

  // False when there is no room. That may not stop a Save, so it is only logged.
  function write(stored) {
    try {
      deps.storage.setItem(REMINDERS_KEY, JSON.stringify(stored));
      return true;
    } catch (e) {
      deps.log('Reminders: not stored: ' + e.message);
      return false;
    }
  }

  return {
    sync: sync,
    saved: saved,
    restored: restored,
    pageValues: pageValues,
    // Whether pins may be added, as last heard: 'granted', 'prompt' (the user hasn't answered), 'denied',
    // 'unsupported' (the Pebble app is too old for pins), or '' when nothing was heard yet.
    state: function () { return permission; }
  };
}

function isIn(slot) {
  return function (each) { return each.slot === slot; };
}

function valueOf(answer, key) {
  var value = answer[key];
  return value !== null && typeof value === 'object' ? value.value : value;
}

function cleanTime(time) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : DEFAULT_TIME;
}

function dateText(date) {
  return [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())].join('-');
}

function twoDigits(number) {
  return (number < 10 ? '0' : '') + number;
}

module.exports = { createReminders: createReminders };

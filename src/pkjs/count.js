// Today's count, which the watch sends when asked and after each change: stored for the complication
// (src/plugin/index.js), which runs apart from this, and for the reminders (reminders.js). Pure
// CommonJS with no Pebble globals, like settings.js.
// {done, total, until: in s since 1970, slots: a bit for each full one}; also in src/plugin/index.js
var COUNT_KEY = 'habity-count';
var TRIES = 3;
var RETRY_MS = 1000;

// changed(): called after each count.
function createCount(deps) {
  function ask() {
    trySend(1);
  }

  function trySend(attempt) {
    var message = {};
    message[deps.keys.CountAsk] = 1;
    deps.send(message, function () {}, function () {
      if (attempt < TRIES) deps.schedule(function () { trySend(attempt + 1); }, RETRY_MS);
      else deps.log('Count: the watch can\'t be asked');
    });
  }

  // False for any other message.
  function received(payload) {
    var count = { done: field(payload, 'CountDone'), total: field(payload, 'CountTotal'), until: field(payload, 'CountUntil') };
    if (count.total === undefined) return false;
    count.slots = field(payload, 'CountSlots') || 0;
    try {
      deps.storage.setItem(COUNT_KEY, JSON.stringify(count));
    } catch (e) {
      deps.log('Count: not stored: ' + e.message);
    }
    deps.changed();
    return true;
  }

  // The last one, or null.
  function stored() {
    try {
      return JSON.parse(deps.storage.getItem(COUNT_KEY));
    } catch (e) {
      return null;
    }
  }

  // By name or by number: phone apps differ in what they give.
  function field(payload, name) {
    return name in payload ? payload[name] : payload[deps.keys[name]];
  }

  return { ask: ask, received: received, stored: stored };
}

module.exports = { createCount: createCount };

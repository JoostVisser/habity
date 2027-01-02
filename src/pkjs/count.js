// Today's count, which the watch sends when asked and after each change: stored for the complication
// (src/plugin/index.js), which runs apart from this. Pure CommonJS with no Pebble globals, like settings.js.
var COUNT_KEY = 'habity-count'; // {done, total, until: in s since 1970}; also in src/plugin/index.js
var TRIES = 3;
var RETRY_MS = 1000;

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
    try {
      deps.storage.setItem(COUNT_KEY, JSON.stringify(count));
    } catch (e) {
      deps.log('Count: not stored: ' + e.message);
    }
    return true;
  }

  // By name or by number: phone apps differ in what they give.
  function field(payload, name) {
    return name in payload ? payload[name] : payload[deps.keys[name]];
  }

  return { ask: ask, received: received };
}

module.exports = { createCount: createCount };

// The complication: today's count, for watchfaces. The phone app starts this script for each request, apart
// from src/pkjs, without `require` or timers; what the two share is localStorage (src/pkjs/count.js).
var COUNT_KEY = 'habity-count';

Pebble.registerSourceHandler(function (request, respond) {
  if (request.category !== 'habits' || request.item !== 'progress_today') return respond.error('PLUGIN_UNAVAILABLE');
  respond.data(answer(storedCount(), Date.now()));
});

// From 04:00 on, nothing is done until the watch says so, however long that takes.
function answer(count, now) {
  if (!count || !(count.total > 0)) return { instances: [] };
  var untilMs = count.until * 1000;
  if (now >= untilMs) return { instances: [reading(0, count.total)] };
  return { instances: [reading(count.done, count.total)], validUntilMs: untilMs };
}

// Or null: the watch hasn't sent one yet.
function storedCount() {
  try {
    return JSON.parse(localStorage.getItem(COUNT_KEY));
  } catch (e) {
    return null;
  }
}

function reading(done, total) {
  return {
    instanceId: 'today',
    properties: {
      name: { shortText: { text: 'Habits' } },
      done: {
        shortText: { text: done + '/' + total },
        longText: { text: done + ' of ' + total + ' habits' },
        numericValue: { value: done, min: 0, max: total }
      }
    }
  };
}

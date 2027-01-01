// The complication: today's count, for watchfaces. The phone app starts this script for each request, apart
// from src/pkjs, without `require` or timers; what the two share is localStorage (src/pkjs/count.js).
var COUNT_KEY = 'habity-count';

Pebble.registerSourceHandler(function (request, respond) {
  console.log('Count: asked for ' + request.category + '/' + request.item);
  if (request.category !== 'habits' || request.item !== 'today') return respond.error('PLUGIN_UNAVAILABLE');
  var count = storedCount();
  var instances = count && count.total > 0 ? [reading(doneNow(count), count.total)] : [];
  console.log('Count: answered ' + JSON.stringify(instances));
  respond.data({ instances: instances });
});

// Or null: the watch hasn't sent one yet.
function storedCount() {
  try {
    return JSON.parse(localStorage.getItem(COUNT_KEY));
  } catch (e) {
    return null;
  }
}

// From 04:00 on, nothing is done until the watch says so.
function doneNow(count) {
  return Date.now() < count.until * 1000 ? count.done : 0;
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

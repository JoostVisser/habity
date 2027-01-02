// Today's count for the phone, which keeps it for the complication (src/plugin): sent when the phone
// asks, and after each change. It waits while another message is on its way, and then the newest goes.
#pragma once
#include <pebble.h>

typedef struct {
  int done;     // the full habits
  int total;    // 0: nothing to show
  time_t until; // the next 04:00, when `done` is 0 again
  uint16_t slots; // the full habits, a bit for each slot
} Count;

// At the start, before the phone asks: sends nothing, and after it only another count goes by itself.
void count_start(Count count);
void count_update(Count count);
// The phone asks for it. False for any other message.
bool count_asked(DictionaryIterator *message);
void count_send_again(void);
// Sends the count that waits, if any and if it can.
void count_send_waiting(void);
// A message has left the outbox, this one or another.
void count_outbox_done(bool delivered);

#include "count_message.h"

#include "settings_message.h"

static Count s_newest;
static bool s_waits;      // the newest must still go out
static bool s_on_its_way; // the message in the outbox is a count

static bool send_count(const Count *count);

void count_start(Count count) {
  s_newest = count;
}

void count_update(Count count) {
  if (count.done == s_newest.done && count.total == s_newest.total && count.until == s_newest.until &&
      count.slots == s_newest.slots) {
    return;
  }
  s_newest = count;
  count_send_again();
}

bool count_asked(DictionaryIterator *message) {
  int32_t asked;
  return message_int(message, MESSAGE_KEY_CountAsk, &asked);
}

void count_send_again(void) {
  s_waits = true;
  count_send_waiting();
}

void count_send_waiting(void) {
  if (!s_waits || !send_count(&s_newest)) return;
  s_waits = false;
  s_on_its_way = true;
}

void count_outbox_done(bool delivered) {
  if (s_on_its_way && !delivered) s_waits = true;
  s_on_its_way = false;
}

static bool send_count(const Count *count) {
  DictionaryIterator *message;
  if (app_message_outbox_begin(&message) != APP_MSG_OK) return false;
  dict_write_int32(message, MESSAGE_KEY_CountDone, count->done);
  dict_write_int32(message, MESSAGE_KEY_CountTotal, count->total);
  dict_write_int32(message, MESSAGE_KEY_CountUntil, (int32_t)count->until);
  dict_write_int32(message, MESSAGE_KEY_CountSlots, count->slots);
  return app_message_outbox_send() == APP_MSG_OK;
}

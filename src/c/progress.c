#include "progress.h"

#include <stdio.h>

static bool is_full(const OverviewHabit *habit);

Buzz buzz_for_level(int level, int max_level, bool saved) {
  if (!saved) return BUZZ_NOT_SAVED;
  if (level == 0) return BUZZ_NONE;
  return level >= max_level ? BUZZ_FULL : BUZZ_HALF;
}

bool glance_texts(const Overview *overview, bool stored, GlanceTexts *texts) {
  if (!stored || overview->count == 0) return false;
  snprintf(texts->now, sizeof(texts->now), "%d of %d", full_habits(overview), overview->count);
  snprintf(texts->reset, sizeof(texts->reset), "0 of %d", overview->count);
  return true;
}

bool all_full(const Overview *overview) {
  return overview->count > 0 && full_habits(overview) == overview->count;
}

int full_habits(const Overview *overview) {
  int full = 0;
  for (int i = 0; i < overview->count; i++) full += is_full(&overview->habits[i]);
  return full;
}

uint16_t full_slots(const Overview *overview) {
  uint16_t slots = 0;
  for (int i = 0; i < overview->count; i++) {
    const OverviewHabit *habit = &overview->habits[i];
    if (is_full(habit)) slots |= (uint16_t)(1u << habit->id);
  }
  return slots;
}

static bool is_full(const OverviewHabit *habit) {
  return habit->level == habit->max_level;
}

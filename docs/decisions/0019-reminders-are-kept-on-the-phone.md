# 0019: Reminders are kept on the phone

- Status: accepted
- Date: 2027-01-02

## Decision

A habit's reminder is a pin on the watch's timeline, which the phone's script gives to the Pebble app, for today and
each of the next 7 days. Which habits have one, and at what time, is stored on the phone only: not on the watch, and
not in a backup.

## Why

- Only the phone can add pins. The reminder then also comes while Habity is closed.
- The backup's text stays readable for older versions of Habity.
- A week ahead is enough for who opens Habity once a week. Who doesn't open it at all isn't reminded for long.

## Rejected

- An alarm of the watch app: it would open Habity, over whatever the user is doing.
- A field in the backup: every new one raises the text's version, and an older app then refuses it. For now a new phone
  starts without reminders.
- Topping up from the script for the complication, which also runs while Habity is closed: it has no `require`, so it
  would need a second copy of all this.

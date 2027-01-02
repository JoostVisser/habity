# 0018: Today's count is open to other Pebble apps

- Status: accepted
- Date: 2027-01-02

## Decision

Habity offers one reading to watchfaces and other Pebble apps: today's count, such as 2 of 6. It is
`habits/progress_today`, with the property `done`, and it asks for no permission.

The category, the item, the properties and the `instanceId` (`today`) never change.

The watch sends the count while Habity runs: when the phone asks, and after each change.

## Why

- Any watchface can show the count without asking first.
- It is two numbers. It has no habit's name and no days.
- Watchfaces and the user's own choice in the Pebble app refer to the names. Another name would empty the place on
  the watchface, without a word about why.
- Nothing can be sent after the app has closed.

## Rejected

- A permission: a question to the user, for two numbers.
- A reading per habit: it would share the habits' names.
- Keeping Habity open until the phone has confirmed the count: closing would wait for the phone, or for a timeout
  when it is away. Now a mark made just before closing can be missed until Habity is opened again.

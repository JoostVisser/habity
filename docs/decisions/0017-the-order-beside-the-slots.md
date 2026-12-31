# 0017: The order of the habits beside their slots

- Status: accepted
- Date: 2026-12-31

## Decision

The watch stores the order of the list as ten slot numbers in its meta record. Moving a habit changes only that: a
habit stays in its slot, with its record and its archive.

The backup's text has the habits in the order of the list, `Habit 1` first. A restore puts `Habit 1` in the first
slot, and so on, and starts from slot order. So the text needs no line for the order, and stays version 1.

## Why

- It is one write, so it is stored or it isn't. No day can get lost or end up with another habit.
- A Save that still waits on the phone goes by slot. It stays right, whatever was moved since.
- In a text that people read and change by hand, the order of the habits is the order they see.

## Rejected

- Moving the records: a swap rewrites two habits and every block of their archives, whose keys go by slot, in
  many writes. The app can close between any two of them.
- A place in each habit's own record: a move is then two writes, and between them two habits have the same place.
- An `Order` line in the text: a second truth beside the order of the habits, to keep right by hand.

# Decision records

Decision records (ADRs) keep the significant choices: what was decided, why, and what was
rejected. They stay short and are not rewritten once accepted.

## Index

- [0002](0002-alloy-on-pebble.md): Alloy on the Pebble. Superseded by 0012.
- [0012](0012-c-for-the-watch.md): C on the Pebble, after a spike of both. Accepted.
- [0014](0014-backup-is-readable-text.md): The watch's backup is readable text, made and read on the phone. Accepted.
- [0015](0015-restore-on-a-second-place.md): A restored backup goes to a second place in the watch's storage, and one write switches to it. Accepted.
- [0016](0016-touch-from-raw-events.md): The watch app reads raw touch events, not the firmware's touch navigation or recognizers. Accepted.
- [0017](0017-the-order-beside-the-slots.md): The order of the habits is stored beside their slots, and the backup's text has them in that order. Accepted.
- [0018](0018-todays-count-is-open.md): Today's count is open to other Pebble apps, under names that never change. Accepted.
- [0019](0019-reminders-are-kept-on-the-phone.md): Reminders are timeline pins that the phone makes a week ahead, and the choice is stored on the phone only. Accepted.

Habity started in [habit-tracker](https://github.com/JoostVisser/habit-tracker), which holds the
[other numbers](https://github.com/JoostVisser/habit-tracker/blob/main/docs/decisions/README.md).
The next one here is 0020.

## When to write one

Write one only for a choice that:
- is hard to undo,
- affects several parts of the app, or
- someone (or an agent) might reasonably propose the opposite of later.

Everything else goes elsewhere: how the app works now in `docs/architecture.md`, rules for agents in
`CLAUDE.md`, small choices in a commit message or a code comment.

## Rules

- **Numbers** go up by one from the highest in the index. File name: `NNNN-short-title.md`.
- **Short by default:** a title, a status and date line, then the decision, why, and the options rejected,
  in a few lines. Add context and consequences only for decisions that are big and hard to undo.
- **Accepted ones are not rewritten.** To change a decision, write a new one, and set the old one's status
  to `superseded by NNNN`; the status line is the only edit allowed.
- **Statuses:** `proposed`, `accepted`, `superseded by NNNN`, or `deprecated` (no longer relevant, nothing
  replaces it).
- **Keep this index up to date** when adding one or changing a status.

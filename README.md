# Habity

**Habity** is a habit tracker for Pebble watches. Mark your habits on your wrist, and see your streaks and your months.

![Six habits on the Pebble Round 2: the chosen one with its streak and last seven days, the others below it](docs/images/list-round-2.png)

**Watches.** Pebble Round 2 and Pebble Time 2. The Time 2 version was only tried on the emulator, not on a real watch. Reports are welcome.

**Install.** Get it from the Pebble store: [store link].

**Set up your habits**
1. Open Habity's settings in the Pebble app on your phone. Your watch must be connected.
2. Tap **Add habit**. Give it a name and a colour, and choose "Done" or "Half or fully done".
3. Tap **Save**. Your habits appear on the watch. You can have up to ten.

After that, you don't need your phone nearby to mark a habit.

**On the watch**

| To do this | Buttons | Touch |
|---|---|---|
| Choose a habit | Up and Down | Tap it |
| Mark today | Select | Tap the chosen habit |
| Open a habit's month | Hold Select | Hold the habit |
| See another month | Up and Down | Swipe up or down |
| Change an earlier day | In the month: Select, pick a day with Up and Down, Select | In the month: tap a day, then hold anywhere |
| Go back | Back | Swipe right |

Marking a full day again clears it. A new day starts at 4:00 in the morning, so a late evening still counts. Days over a year old stay visible, but you can't change them.

**Back up and restore.** All of this is in Habity's settings, on the **Settings** tab.
- **Make a backup** shows all your habits and days as text. Tap **Copy backup** and paste it somewhere safe, such as a note or an email to yourself.
- **Saved backups** has up to two that your phone made by itself, once a day when you open Habity. Habity keeps them on this phone only, and they are lost when you remove Habity. So copy one yourself now and then.
- **Restore a backup**: paste a text and tap **Check backup**. It tells you what is in it. Then confirm twice. This replaces every habit and day on the watch and can't be undone, so copy your current backup first.

**Privacy.** No account, and Habity sends nothing over the internet. See the [privacy policy](PRIVACY.md).

**Licences.** Habity: [MIT](LICENSE). The title font is Silkscreen, under the SIL Open Font License 1.1 ([its licence](resources/fonts/silkscreen/OFL.txt)). The settings page uses Clay (`@rebble/clay`), under the MIT licence.

**AI disclaimer.** I'm a professional software engineer, and I used AI to build Habity the way I use it at work: everything is heavily reviewed.

**Building it yourself, or helping.** See [CONTRIBUTING.md](CONTRIBUTING.md). [Ko-fi link, if wanted]

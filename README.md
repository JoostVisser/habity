# Habity

**Habity** is a stylish habit tracker for Pebble watches. Mark your habits on your wrist, and see
your streaks and your months.

<p align="center">
  <img src="docs/images/dot-dance-and-month-round-2.gif" alt="Six habits on the Pebble Round 2: the last one open today is marked as done, and the dots at the top hop one after another, then all together. Beside it, the month view of the habit Read: every day of December, empty, half or full, and its streak">
</p>

Supports both Pebble Round 2 and Pebble Time 2.

Get it from the [Pebble store](https://apps.repebble.com/0fbe21dc02cb44948c76b9ef).

## Features

- **Half counts too.** Optionally, give a habit two steps. Set the first mark very low, so it's easy
  to start. Inspired by [CGP Grey's Theme Journal](https://youtu.be/fSwpe8r50_o?t=95).
- **Reminders.** Give a habit a time, and your watch reminds you each day, unless it's already done. Open Habity at
  least once a week to keep them coming.
- **Month view.** Look back at your months, and fill in a day you forgot.
- **Export and import** your habit data as text, in case you move phones or watches.
- **Today's count on your watchface**, such as 2/6, if the watchface supports complications. In the Pebble app, go to
  Settings → Plugins → Complications and pick **Habits: progress today**.
- Supports **touch controls**.
- Works locally **without a phone** after setup.

It's also very adjustable to your needs:

- **Text size** can be changed to balance readability vs number of habits on screen.
- Show either the **last 7 days**, or **this week**.
- Don't want the _slick dot dance_ on completion? You can turn it off, which makes room for an extra habit.

| Smaller text | Larger text | Regular text, without the dots |
| :---: | :---: | :---: |
| ![The list with smaller text: five habits on the screen](docs/images/text-smaller-round-2.png) | ![The list with larger text: three habits on the screen](docs/images/text-larger-round-2.png) | ![The list without the row of dots at the top: five habits on the screen](docs/images/no-dots-round-2.png) |

## Getting started

1. Open Habity's settings in the Pebble app on your phone, with your watch connected.
2. Tap **Add habit** to add a habit.
3. Tap **Save**, and your habits appear on your watch. There's room for ten.

<p align="center">
  <img src="docs/images/first-habits-round-2.png" alt="Two new habits below the title Habity, with today's circles still empty">
</p>

(The big title makes room for your habits once you add more. Otherwise the screen looked so empty.)

Then, on the watch, press Select or tap the chosen habit to mark today. Do it again on a full
day to clear it. Hold Select to go to the month view of that habit.
For more controls, check the settings, under **Habity controls**.

A new day starts at 4:00 in the morning, so a late evening still counts.

## Building from source

You need the [Pebble SDK](https://developer.repebble.com), Node and [just](https://github.com/casey/just).

```sh
git clone https://github.com/JoostVisser/habity.git
cd habity
just build                 # one app file for both watches, in build/
just phone 192.168.1.20    # build, then install through the Pebble app: use your phone's IP address
```

For `just phone`, first turn on the
[developer connection](https://developer.repebble.com/guides/tools-and-resources/developer-connection/)
in the Pebble app.

The SDK version, the emulators and the tests are in [CONTRIBUTING.md](CONTRIBUTING.md).

## Contributing

Found a bug, or have an idea? Feel free to open an
[issue](https://github.com/JoostVisser/habity/issues).
Pull requests are welcome as well! See [CONTRIBUTING.md](CONTRIBUTING.md).

I’m a professional software engineer, and I used AI to build Habity the way I use it at work: I
review all (architectural) decisions, and focus on both manual tests and AI reviews. Pull requests
made with AI are welcome too, under the same rule.

## Privacy

Habity itself sends nothing over the internet. Other Pebble apps can read today's count, but not your habits' names or
days. The Pebble app keeps your reminders, with the habit's name, on your phone and watch. The details, also about the
Pebble app, are in the [privacy policy](PRIVACY.md).

## Support

Habity is free and open source. If it helps you keep a habit going, you can [buy me a coffee on Ko-fi](https://ko-fi.com/joostvisser). :)

## Licence

Habity is under the [MIT licence](LICENSE). The title font is [Silkscreen](resources/fonts/silkscreen/OFL.txt), under the SIL Open Font License 1.1. The settings page is made with [Clay](https://www.npmjs.com/package/@rebble/clay), under the MIT licence.

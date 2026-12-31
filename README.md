# Chords 🎸

A guitar chord visualizer and practice tool. Live at [chords.vumble.dev](https://chords.vumble.dev).

Built with Vite, React, and TypeScript.

[How it works](docs/how-it-works.md): the parts, what happens when you practise or change the gear, what happens when
something is down, and where to look when something looks wrong.

## Screenshots

**Songs:** play along with a chord progression, with the strum pattern, tempo and a next-up chord.

![Songs tab on desktop](docs/screenshots/songs-desktop.png)

**Practice:** tabs for riffs and exercises, with finger colours, a rhythm lane and a play button with adjustable tempo.

![Practice tab on desktop](docs/screenshots/practice-desktop.png)

**Scales and Tuner on a phone:** scale boxes with French note names, and a microphone tuner with a cents meter.

|                                        Scales                                         |                                                         Tuner                                                          |
| :-----------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/scales-phone.png" alt="Scales tab on a phone" width="300"> | <img src="docs/screenshots/tuner-phone.png" alt="Tuner tab on a phone" width="300"> |

## Features

**Songs**

- 11 songs grouped by difficulty, each with its own tempo, strum pattern (including two-bar patterns) or fingerpicking, 6/8 where needed, and the capo shown with the song
- Looping play-along: the chord diagram follows the current bar, a next-up card shows the coming chord, and a sweeping marker follows the strum pattern
- Drag across the bar chips to loop a section; turn the tempo knob (a double tap goes back to the song's own), pick the sound and set the level with the other two, and follow the beat lamps and the level meter
- Chord library of 32 chords (open majors and minors, barre shapes, 7ths, sus and add chords) with filters, finger-coloured diagrams, open/muted string markers and barre indicators
- French chord names (Do, Ré, Mi…) next to the English ones

**Practice**

- Tabs for riffs and exercises: She's Lost Control, Someday, Polly, Miss You, Dust in the Wind, Stairway to Heaven, A Forest, Peter Gunn, plus hammer-on and pull-off routines and chromatic, staircase, dexterity and spider drills
- Finger colours on every note, slurs for hammer-ons and pull-offs, a rhythm lane with beamed note values, and play/stop with an adjustable tempo per tab
- Practice tools on every tab: a count-in, a loop over chosen bars, and a speed trainer (+5 bpm each loop)
- A practice log: time today, total and streak per card and overall, saved even if the app is closed mid-play; kept on the device and, once the owner key is set (Practice's "Turn on sync" or `/#owner=<key>`), in Redis (`api/practice.ts`) so every device adds to one log; a light says whether it is syncing, and why not
- Cards fold away and remember it; a row of chips pinned above them follows the card being read and jumps straight to one; `/practice#<card>` links to a single card

**Scales**

- Minor and major pentatonic, major, natural minor and blues, in any key, shown one box position at a time with French note names
- Slide the box along the neck, tap a note to hear it, or play the whole scale

**Tuner**

- Microphone tuner: picks the nearest string, shows how many cents sharp or flat you are, and tells you to tighten or loosen
- Tap a string to lock onto it and hear its reference note; a level meter shows the mic is hearing you

**Gear**

- The owner's guitars and other gear: photos, specs, prices, how old the strings are, a key to log a new set, and a form to add, change or remove a piece
- Private: the list and photos are in Redis (`api/gear.ts`), and the tab only shows on a device with the owner key

**Everywhere**

- Real guitar sound via [soundfont-player](https://github.com/danigb/soundfont-player) with 8 sounds (steel and nylon acoustic, clean, jazz, muted, overdriven and distorted electric, harmonics) and a Web Audio fallback while samples load
- Looks like a Teenage Engineering machine (after the EP/BC-1): a cast grey case, square keys with lights, knobs, red digits and a black screen for diagrams, tabs, the scale board and the tuner; light and dark (its main dark colours come from the author's Usage page, shared with Tillroll, HK and Flightdown (the script in `index.html`, remove it to keep your own)); phones get a liquid glass dock (the only glass); built for iPhone in portrait and landscape, with a home screen icon
- Keyboard shortcuts: `←` / `→` to change chord (or jump bars while a song plays), `space` to play or pause, `s` to strum, `a` for an arpeggio
- Choices are saved in the browser (chord, song, tempo, sound, folded cards, scale), so they survive a reload
- Opens at once and works offline once visited: the app and every guitar sound played once are kept by a service worker (`sw/sw.js`); a new deploy installs in the background and the app reloads into it
- Each tab has its own address (`/practice`, `/scales`, `/tuner`, `/gear`)

## Development

```sh
npm install
npm run dev     # dev server on :5180
npm run build   # type-check + production build to dist/
npm test        # vitest (pure logic: chord names, note math, tab helpers, practice log, gear, checks on every tab)
```

The app icon is drawn in `design/app-icon.svg`; `sh design/render-icon.sh` renders it to `public/`.

## Deployment

Deployed on Vercel (framework preset: Vite). Pushes to `main` auto-deploy via the Vercel git integration.

The two routes (practice log and gear) need `KV_REST_API_URL`, `KV_REST_API_TOKEN` (the shared Upstash Redis, keys `chords:*`) and `OWNER_KEY` in the Vercel project, kept in `~/dev/papyrus/chords/.env.local`. `npm run dev` has no `/api`: the log stays on the device there, and Gear has nothing to show.

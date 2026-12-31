# How Chords works

Chords is a page that runs on its own: the songs, the tabs, the scales and the tuner need no server. Only two things
leave the device, and only the owner's: the practice log and the gear list. What the app can do is in the
[README](../README.md); this page is about how its parts fit together.

## The parts

```
 A computer or a phone                              Vercel (London)
 ┌──────────────────────────────────┐              ┌────────────────────┐      ┌──────────────────┐
 │ the page (src/)                  │──owner key──▶│ /api/practice      │─────▶│ the shared Redis │
 │   songs, tabs, scales, tuner     │              │ /api/gear          │      │ (chords:*)       │
 │ localStorage: choices, log, gear │              └────────────────────┘      └──────────────────┘
 │ service worker (sw/sw.js):       │──the first time a sound plays──▶ gleitz.github.io, the guitar samples
 │   the app, the samples           │
 │                                  │──on opening and coming back────▶ usage.vumble.dev, the dark colours
 └──────────────────────────────────┘
```

- **The page** (`src/`) holds every song (`songs.ts`), chord (`chords.ts`) and Practice card (`data/exercises/`) in its
  code. A new one is a commit.
- **The sound** (`audio.ts`) comes from recorded guitar notes, one file per guitar sound. Until that file is there, a
  simple synthesized note stands in.
- **The tuner** (`pitch.ts`) works out the note on the device. What the microphone hears goes nowhere.
- **The two routes** (`api/`) answer only to the owner's key. `api/_lib/server.ts` holds what they share.
- **The service worker** (`sw/sw.js`) keeps the app on the device, so it opens at once and without a network.
- **The colours**: a small script in `index.html` asks the author's Usage page for the dark colours shared by four of his
  apps. The page's own are in `src/theme.css`.

## The owner's key

A visitor needs none, and sees no Gear tab. The owner gives it once per browser, with Practice's "Turn on sync" or a
`/#owner=<key>` link, which is taken out of the address bar at once. It stays in localStorage (`owner-key`).

A key the server refuses is forgotten. The gear list and its photos are then deleted from the device; the practice log
stays on it.

## What happens when you practise

1. Play on a Practice card starts a clock, Stop ends it. Under 3 seconds is not counted, and neither is the Songs tab.
   Hiding or closing the page saves the time so far.
2. The seconds are added to the log on the device (`practice:log`) and to a queue (`practice:pending`), under the card's
   id and the day where you are.
3. With a key, the queue goes to `/api/practice`, which adds each entry to its day in Redis (`chords:practice`). Devices
   add to the log, they never replace it, so two of them can play the same day.
4. The page then reads the whole log back, and shows it plus whatever is still queued.

The same happens on opening the app, on coming back to it and when the network returns. The first time a device syncs, it
sends the history it had kept alone.

## What happens when the gear changes

1. The Gear page shows the list kept on the device (`gear:list`), then asks `/api/gear` for the current one.
2. The form sends one piece. A photo is made small on the device first (600 pixels, its plain background cleared if
   asked), and goes with it.
3. The server saves the list (`chords:gear`) and the photo apart (`chords:gear:photo:<id>`), drops a photo no piece shows
   any more, and answers the new list.
4. The page shows that list and keeps it. A photo's id comes from the picture itself, so each one is read once per device.

"Restrung today" moves the day of the last set to "the set before", and only that one is remembered. Removing a piece
deletes it: there is no "sold" and no undo.

## When something is down

| Case                                | What happens                                                                   |
| ----------------------------------- | ------------------------------------------------------------------------------ |
| No network                          | The app opens and plays, with the sounds already used on that device           |
| No network, after some practice     | The time waits in the queue. Practice says how much is not sent yet            |
| No network, on Gear                 | The kept list shows, with a line that says so. A change is refused, not queued |
| Redis or a route is down            | The same as no network, but Practice says "server error"                       |
| The samples' site is down           | Sounds played before still work. The others are synthesized                    |
| Usage is down                       | The last colours it gave, else the app's own                                   |
| The browser keeps nothing (private) | Everything plays, nothing is remembered                                        |

## Where each part runs, and how it is updated

| Part               | Runs on         | Updated by                                                                         |
| ------------------ | --------------- | ---------------------------------------------------------------------------------- |
| Page and functions | Vercel          | A push to `main`. The build checks the types, not the tests: run `npm test` before |
| An open page       | The device      | By itself (below)                                                                  |
| Songs and tabs     | The page's code | The same push                                                                      |
| Gear               | Redis           | The form on the Gear page. Nothing to push                                         |
| The app icon       | `public/`       | `sh design/render-icon.sh`, after a change to `design/app-icon.svg`                |

Each build has its own service worker. The browser installs it in the background, and the page reloads into it: at once if
nothing was tapped yet, else the next time you come back to the app, never under an open form. An app left open looks for
a new version when you come back to it, at most once a minute.

## When something looks wrong

| What you see                               | Where to look                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| Practice time is missing on another device | The light on Practice: it says whether this device syncs, and why not                             |
| No Gear tab                                | This browser has no key, or it was refused. Safari and the home-screen app each need their own    |
| Every device lost its key                  | `OWNER_KEY` on Vercel: missing or changed, every key is refused                                   |
| A day counts a little too much             | The server added the time, but its answer got lost: the queue is then sent again                  |
| No sound on an iPhone                      | iOS only starts sound in a real tap. `useAudioUnlock.ts` wakes it on every tap and on coming back |
| An old version stays                       | Go to another app and come back, twice: once to find the new version, once to load it             |
| A card lost its practice time              | Its `id` changed: the log is kept under it                                                        |

`https://chords.vumble.dev/api/practice` and `/api/gear` answer `{"error":"Not allowed"}` without a key: the routes are up.

## Changing it

- **A Practice card** is a file in `src/data/exercises/`, then its import and its place in the list of
  `src/data/practice.ts`: the page follows that order. A test checks every tab: six strings, real frets, no note longer
  than the space before the next.
- **A tab's default tempo** only reaches a device that never opened it: change its `storageKey` too.
- **Nothing real about the gear goes in the code**: this repo is public. Tests and examples use made-up pieces.
- **`npm run dev` has no `/api`.** Practice stays on the device there, and Gear has nothing to show.
- **An import inside `api/` ends in `.js`**, or it works in the tests and fails on Vercel.
- **The photos' cache name** (`chords-gear`) is in `src/gear.ts` and `sw/sw.js`: change both, or each deploy drops them.
- **`api/_lib/traffic.ts`** counts the bytes sent to and read from the shared Redis. The same file is in the author's other apps.

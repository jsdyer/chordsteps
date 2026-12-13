# Chord Steps

By Jeffrey Dyer · [Open Chord Steps](https://coolcode.ca/chordsteps/)

Use the fretboards to compare any two standard-tuning guitar chord shapes. Tap a string, play one shape or alternate both at a selected tempo. Switch between finger numbers and notes, mirror the necks for left-handed playing and copy a link to any exercise.

<!-- coolcode:guide -->
Try C to Am. Your index stays on the B string at fret 1 and your middle finger stays on D at fret 2. Move only your ring finger from the A string at fret 3 to G at fret 2. Switch to Notes to hear how the chord changes, or loop the pair at 50 bpm.
<!-- /coolcode:guide -->

## Reading the result

- Across the chart, E A D G B e represent strings from low E to high E. Mirroring reverses the drawing and preserves the actual pitches. A cross skips a string and a circle means to play it open. Frets use absolute numbers.
- Finger numbers 1 to 4 mean index through pinky. A strip connects the contacts of a barre. A ring marks a finger on the same string and fret in both shapes. A barre can keep one contact and still require adjusting its span.
- The first and last pressed strings per finger determine its span. **Find the closest shape** considers all available positions for the second chord. It minimizes the number of changed spans, then the total distance of the two ends of each moved span across strings and frets. Adding or lifting a finger costs two distance units. A tie keeps the earlier listed shape. Comfort depends on the guitar and player.
- Standard tuning uses MIDI pitches 40, 45, 50, 55, 59 and 64. One fret raises a string by one semitone. Chord names use the source spellings. The pitch table reports what the actual voicing plays. Some voicings omit the fifth. Playback uses a damped delay line with a noise burst and an A4 reference of 440 Hz. It approximates plucked guitar sound and is intended for practice.
- The tempo control sets beats per minute. Each strum starts a new group of beats. Loop switches chords repeatedly until Stop, Escape or leaving the tab. Click Hear change to play the pair once.

## Source, privacy and release

[Open Guitar Chords](https://openguitarchords.com/data) publishes the [chord reference](https://openguitarchords.com/data/chords.json) and [alternative positions](https://openguitarchords.com/data/fretboard-explorer.json) for free reuse. Chord Steps imports the chord facts only. It draws its own diagrams and synthesizes the sound. The retrieval date appears beside the live counts. Dm and Daug use alternate fingerings that keep the index finger on the lowest fretted position. The first A♭m shape removes a finger on an open string and uses adjacent fingers for the two first-fret notes. These exact corrections are conditional on the matching source entry in scripts/import_chords.py.

The published app reads the bundled reference. Choosing a chord or playing a note does not contact a music service. The URL fragment records the current pair and view locally, so the visitor can copy it. No microphone, account, local storage or third-party audio player is needed. The shared CoolCode header and aggregate page counter follow [CoolCode commitments](https://coolcode.ca/about/#our-commitments).

## Expand or customize

Edit the presets array in web/model.mjs to set the initial pair and practice shortcuts. For example, append an array containing 'G7' and 'C'. Symbols match the keys in web/shapes.json. The app derives every chord menu, voicing count and finger comparison from the bundled records. To add a custom entry, copy a record in web/shapes.json, use the correct root, name and source URL, then set the six frets, fingers and notes in low-to-high order and run the shape tests. Keep custom additions under version control and reconcile with any import before publishing.

There is no rotating data series and no scheduled job. For a reviewed edition update, run `python3 scripts/import_chords.py`. It downloads the two public files without keys, checks pitch membership, finger spans and completeness, then replaces the reference atomically. Inspect the diff, confirm any new edition still permits reuse, review the three adjustments and preserve link positions before committing.

## Build and publish

Use Python 3.12 and Node 24. Only the browser checks require test dependencies.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

The GitHub Pages workflow tests pull requests and publishes dist on successful pushes to main. Select GitHub Actions as the Pages source. Verify the live app and shared search after deployment. Follow the [tool lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) to synchronize the catalogue, guide and service registrations. Never commit dist or browser screenshots.

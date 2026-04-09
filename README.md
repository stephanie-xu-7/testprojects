# Reaction Rush

Reaction Rush is a browser-based reaction-time game where players wait for a visual stimulus and tap/click as quickly as possible.

## Game spec

### Core gameplay

- The session contains a configurable number of trials (5, 8, 10, or 12).
- Each trial has a random delay before the stimulus appears (between 1200 ms and 3200 ms).
- The stimulus is a glowing circle that appears at a random position within the playfield.
- The player must tap/click as soon as the stimulus appears.
- Reaction time is measured per trial using `performance.now()`.

### Rules and scoring

- **Valid hit:** tap while the stimulus is visible; records reaction time in milliseconds.
- **False start:** tap before the stimulus appears; counted and shown in results.
- **Miss:** no tap within the response window; trial is marked missed.
- At session end, the game displays:
  - Average reaction time (across valid hits)
  - Best (fastest) reaction time
  - False starts
  - Trial-by-trial outcomes

### User guidance and feedback

- Inline instructions explain how to play.
- Live state prompts: ready, waiting, react, and complete.
- Trial feedback messages celebrate fast reactions and warn on false starts/misses.

### Visual and UX design

- High-contrast neon style with animated stimulus and progress bar.
- Responsive layout for desktop and mobile screens.
- Touch, mouse, and keyboard input support (`Enter` / `Space` on focused playfield).
- Accessible labels, live regions for status updates, and focus-visible states.

### Privacy and data handling

- Session history is stored locally in browser `localStorage`.
- No network calls are made and no data is sent to any servers.
- Users can clear local history at any time with a dedicated button.

### Platform and browser support

- Built with standard HTML, CSS, and vanilla JavaScript.
- Compatible with modern major browsers and platforms:
  - Chrome / Edge / Firefox / Safari
  - Windows / macOS / Linux / Android / iOS

## Run locally

Open `index.html` directly in a browser, or serve the folder with any static server.

Example:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

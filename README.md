# RoyalChess — Classic Club Chess

A clean, full-rule, offline-ready **Chess Web & Android (Play Store / Capacitor)** app with a built-in AI opponent, 2-player pass-and-play mode, sound effects, move history, clocks, and board themes.

## Features
- **Full Official Chess Rules:** Castling (`O-O` / `O-O-O`), En Passant, Pawn Promotion picker, Check highlight, Checkmate, Stalemate, Threefold Repetition, 50-Move Rule, and Insufficient Material draw.
- **Game Modes:**
  - **vs Computer (AI):** Easy, Medium, and Hard (alpha-beta minimax + piece-square tables), play as White or Black.
  - **2 Players:** Local pass-and-play on the same device.
- **Tactile Controls:** Click-to-move and Drag-and-Drop, legal move dots & capture rings, last-move highlight, Board Flip, Undo (`Ctrl+Z`), and Smart Hint.
- **Clocks & Evaluation:** Optional clocks (`Untimed`, `3m`, `5m`, `10m`), live Evaluation Bar, captured pieces & material advantage (`+3`, `+5`), and Move History in Standard Algebraic Notation (SAN).
- **3 Board Themes & Sound FX:** Classic Wood, Tournament Green, and Midnight Slate, plus synthesized Web Audio sound effects (zero external audio files).
- **Offline & Play Store Ready:** Includes `manifest.json`, `sw.js`, `privacy-policy.html`, Capacitor Android config, `512×512` App Icon, `1024×500` Feature Graphic, and Play Store listing guide.

## Run Locally
Double-click `index.html`, or run a quick local server:
```bash
python -m http.server 8000
```
Then open `http://localhost:8000` in your browser.

## Run Automated Chess Engine Tests
```bash
npm run test:engine
```

## Sync Web Build & Build for Play Store (Android / Capacitor)
See [PLAYSTORE_GUIDE.md](./PLAYSTORE_GUIDE.md) and [PLAYSTORE_LISTING.md](./PLAYSTORE_LISTING.md).
```bash
npm install
npm run cap:add
npm run cap:open
```

## Privacy Policy
See [privacy-policy.html](./privacy-policy.html) — RoyalChess works completely offline with zero ads or personal data collection.

# 💣 MINEPATH

> *One chicken. One minefield. No second chances.*

MINEPATH is a Play Store–style 2D cartoon minesweeper survival game for browsers and Android. Lead your plump little chicken across carved stone minefields, read real neighbor mine counts, gather golden seeds and power-ups, build up your Sanctuary farm, hatch companion pets, and survive both Campaign levels and the endless scrolling gauntlet.

---

## Play Now

🌐 **[Play in Browser — No install needed](https://DeVenLucaz.github.io/minepath/)**

📲 **[Download APK — MINEPATH V4 Release](https://github.com/DeVenLucaz/minepath/releases/download/V4/Minepath.V4.apk)** *(Latest debug APKs from `main` are also attached to the **Build MINEPATH APK** workflow runs in GitHub Actions.)*

Works offline in both mobile browsers and Capacitor Android builds — all cartoon WebP spritesheets and stylesheets bundle directly into a self-contained web build.

---

## How to Play

- **Tap or swipe adjacent tiles** (up, down, left, right, or use the D-pad) to step onto them
- **Read real Minesweeper numbers** (`1–8`) revealed on safe tiles showing how many adjacent neighbors contain TNT mines
- **Peek safely** by long-pressing (mobile) or right-clicking (desktop) an adjacent hidden tile before stepping
- **Reach the Checkered Flag** in the top-right corner before the timer hits zero
- **Collect Seeds & Power-ups** (`Shield`, `Slow-Mo`, `Reveal`, `Magnet`, `2x Score`, and `Golden Seed`)
- Watch out for **fake-safe warning tiles**, **timed obstacles**, and **biome hazards**!

---

## Key Features

### 🎨 Play Store 2D Cartoon Art & Offline Spritesheets
- Custom 2D cartoon spritesheets (`hero`, `skins`, `pets`, `eggs`, `buildings`, `tiles`, `items`) crafted to match the Twilight Indigo & Forest Meadow style of the app icon
- Beveled 3D cartoon UI buttons, carved stone tiles, Web Audio API synthesizer SFX + music loops, and haptic vibration feedback (with toggle controls in Settings)

### 🏡 The Sanctuary & Hatchery
- **Seed Silo** *(max Lv.10)* — Gathers passive seeds while you're away and increases level completion loot (`+10%/lvl`)
- **Training Nest** *(max Lv.6)* — Speeds up egg incubation (`-15%/lvl`, up to `-90%`), boosts clear XP (`+20%/lvl`), and slows timer drain
- **Pet Playground** *(max Lv.10)* — Amplifies companion abilities (`+25%/lvl`), adds tile seed bonuses, and adds a chance to start stages with a bonus power-up
- **Hatchery Eggs** — Discover **Brown**, **Blue**, and **Golden** eggs on level clears (`40%` drop rate) and incubate them in real time to unlock seeds, pet upgrades, feathers, and new companions

### 🌿 Skill Tree (21 Skills across Core & Skin Paths)
Earn **XP** to level up and earn **Feathers**:
- **Scout Path** — *Quick Eyes* (`-50%` peek cost), *Wider Vision* (`+2` Reveal radius), *Hazard Sense* (faint pulse warning on adjacent mines)
- **Tank Path** — *Shield Master* (`2`-hit shields), *Tough Feathers* (`5%` mine survive chance), *Blast Resistance* (survive one mine per run at half timer cost)
- **Merchant Path** — *Seed Finder* (`+10%` clear seeds), *Bargain Hunter* (`10%` shop discount), *Golden Touch* (`5%` Golden Seed spawn)
- **Skin-Exclusive Trees** — Unlockable 3-tier passives for **Astro Cluck** (`Space`), **Shadow Ninja** (`Ninja`), **King Cluck** (`Royal`), and **Phantom Chick** (`Ghost`)

### 🔁 Endless Mode & 5 Biomes
- **5 Biomes**: *Green Meadows* (Safe), *Glacial Tundra* (Slippery ice slides), *Volcanic Forge* (Fire scorches), *Midnight Swamp* (Dense fog mist), and *Windswept Plains* (Wind gusts re-hide visited tiles)
- **Endless Runner**: Auto-scrolling lane challenge rotating across *Classic*, *Lava* (move within 4s), *Glacier* (icy slides), *Swamp* (tappable misty tiles), and *Galaxy* (gravity shifts), with Safe Floors every 5th floor

### 🛒 Shop, Daily Challenge, Feats & Champions
- **Shop**: 5 Chicken Skins, 5 Carved Tile Styles, 6 Hop Trails, and 5 Pet Companions (*Yeller*, *Bluey*, *Shadow*, *Sparky*, *Bunn-Bunn*)
- **Daily Challenge**: Deterministically seeded daily run with active mutators and locked companion loadout
- **16 Chicken Feats**: Persistent milestones including Feather rewards on *Mine Master* & *Deep Digger*
- **Leaderboard**: Podium rankings plus local top-10 best runs across Campaign, Daily, and Endless modes

---

## Development

```bash
npm install
npm run dev        # Start Vite dev server
npm run lint       # Run ESLint 9 across src/
npm run typecheck  # Check JS/JSX/TS/TSX types
npm run build      # Bundle self-contained single-file dist/index.html
```

---

## Other Projects by DeVenLucaz

| Project | What it does |
|---|---|
| 🦙 **[llamdrop](https://github.com/DeVenLucaz/llamdrop)** | Run local AI on any device — Android, Linux, or Raspberry Pi. Detects your hardware, picks a matching model, and runs cleanly without a PC. |
| 🟢 **[Vernux](https://github.com/DeVenLucaz/Vernux)** | Natural-language terminal assistant for Termux & Linux with 2,499+ built-in offline tasks, safe preview/confirm workflows, and optional AI fallback. |

---

## Built With

- **React 19 + Vite 7 + Tailwind CSS v4** — Component UI, single-file asset bundling, and custom `@theme` tokens
- **Framer Motion** — Smooth modal transitions and HUD motion
- **Capacitor 8** — Android APK packaging (`com.devenlucaz.minepath`)
- **Web Audio API** — Procedural synthesized soundtrack and arcade sound effects
- **GitHub Actions** — Automated linting, typechecking, GitHub Pages deployment, and debug APK builds

---

## Built By

**DeVen — [DeVenLucaz](https://github.com/DeVenLucaz)**  
Independent creator · Pune, India.  
Building games, tools, and experiments on Android.

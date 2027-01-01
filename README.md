# ParkPilot

**Build your dream theme park in the browser.**

ParkPilot is a small, original 3D park-building game. Lay paths, open rides and snack stalls, add scenery, set your prices and watch guests explore **Maple Meadows**. It runs fully in the browser with no backend and no external art or audio files.

> ParkPilot is an original game inspired by classic theme-park builder games. All code, names, graphics and sounds are original.

## Play

```bash
npm install
npm run dev
```

Open the printed local URL (usually `http://localhost:5173`).

To make a production build:

```bash
npm run build     # writes static files to dist/
npm run preview   # serves the production build
```

The build uses relative asset paths, so `dist/` can be hosted on GitHub Pages, Cloudflare Pages, Netlify or any static web server.

## Features

- **3D tile building** on a 22 × 22 island. Fast path drag-painting, building rotation and ghost previews show where an item can go.
- **7 rides** – Teacups, Carousel, Mini Coaster, Ferris Wheel, Wave Swinger, Thunder Loop and Drop Tower.
- **5 shops** – Burger Bar, Lemonade, Ice Cream, Gift Shop and Restroom.
- **Scenery** – Shade Trees, Flower Beds, Park Benches, Glow Lamps, Balloon Bunches and a Fountain that boosts nearby paths.
- **Two paths** – Cobble Path and Plaza Path.
- **Living guests** – Guests arrive through the entrance, walk your paths, pick rides and shops, pay your price or complain if it is too high, show thought bubbles, and leave when they are tired.
- **Pricing and inspection** – Click any ride or shop to see visits, earnings and status. Change ticket or item prices with − / +.
- **Park rating and unlocks** – Grow from 0.5 to 5 stars. Higher ratings unlock Ferris Wheel, Wave Swinger, Thunder Loop, Drop Tower, Gift Shop and Fountain. Unlocks stay unlocked.
- **Opening-day goals** – Complete five goals for cash rewards and a full opening day.
- **Day cycle** – A day runs from 8:00 to 22:00, and the sky and light shift from morning through dusk to night.
- **Time controls** – Pause, 1×, 2× and 3× speed.
- **Build and manage** – Bulldoze paths and buildings for a 50 % refund. Guests whose path is cut are rescued and walk out safely.
- **Quality of life** – Autosave in browser storage, manual save, collapse the build menu, reset the view, a help window and a new-park button.

## Controls

| Input | Action |
| --- | --- |
| Click an item card, then click the park | Place it |
| Drag with a path or Bulldoze tool | Paint or remove paths in a line |
| Left-click (Inspect mode) | Inspect a ride, shop or scenery item |
| Left-drag on the park | Orbit the camera |
| Right-drag or middle-drag | Pan the camera |
| Mouse wheel | Zoom |
| `W` `A` `S` `D` / arrow keys | Move the camera |
| `R` | Rotate the building being placed |
| `B` | Toggle Bulldoze |
| `Space` | Pause or resume time |
| `C` | Reset the camera view |
| `Esc` | Cancel the current tool or selection |

On phones and small screens, the build menu moves to the bottom of the screen.

## Tech

- [Three.js](https://threejs.org/) for 3D rendering
- [Vite](https://vite.dev/) for development and the production build
- Fredoka and Nunito fonts, bundled locally through `@fontsource`
- All textures, models, icons and sound effects are generated in code (Canvas textures, procedural meshes and Web Audio)

## Project layout

```
index.html          UI shell
src/main.js         DOM bindings, UI rendering, animation loop
src/game.js         World, simulation, input, camera, pricing, saving
src/models.js       Procedural Three.js models and textures
src/guest.js        Guest behaviour and needs
src/catalog.js      Items, goals and unlock tiers
src/icons.js        SVG icons
src/audio.js        Web Audio sound effects
src/style.css       UI styles
public/favicon.svg  App icon
```

## Save data

Progress is saved in your browser's `localStorage` under the key `parkpilot.save.v1`. Use **Menu → New park** to start again. No data leaves your device.

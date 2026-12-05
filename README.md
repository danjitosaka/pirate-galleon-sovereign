# The Sovereign of Cinders — 3D Pirate Galleon

**100% pure-code interactive 3D pirate galleon in Three.js — custom Gerstner ocean waves, volumetric sky, broadside cannons, and zero external assets.**

👉 **[Open Live Demo](https://danjitosaka.github.io/pirate-galleon-sovereign/)**

![The Sovereign of Cinders — Hero Sunset](docs/screenshots/01.jpg)

---

## Highlights

- **Zero External Assets:** Every plank, mast, rigging rope, billowing sail, lantern, wave crest, and cannon blast is generated procedurally in [`src/`](src/).
- **Custom Gerstner Ocean & Volumetric Sky:** Dynamic multi-wave buoyancy pitching/rolling the hull in real time with atmospheric horizon lighting.
- **Interactive Sailing & Broadside Combat:** Trim the sails, steer the helm, and fire synchronized broadside cannon volleys with smoke, embers, and recoil.
- **4 Atmosphere Presets & 5 Camera Views:** Instant switching between `Sunset`, `Blood Moon`, `Storm`, and `Dawn`, plus `Hero`, `Bow Skim`, `Helm`, `Aerial`, `Stern`, and `Cinema Tour`.
- **Works Offline & Online:** Bundled into a standalone [`index.html`](index.html) via [`build_bundle.py`](build_bundle.py) using a data-URL importmap.

---

## Screenshots

| | |
| :---: | :---: |
| ![The Sovereign of Cinders — Bow Skim](docs/screenshots/02.jpg) | ![The Sovereign of Cinders — Aerial Orbit](docs/screenshots/03.jpg) |
| ![The Sovereign of Cinders — Stern & Broadside](docs/screenshots/04.jpg) | |

---

## Controls

| Action | Input |
| :--- | :--- |
| Orbit / Zoom Camera | Click & Drag / Scroll Wheel |
| Trim Sails | `W` / `S` or Sail Trim Slider |
| Steer Helm | `A` / `D` |
| Fire Broadside Cannons | `Space` or **Fire Broadside** button |
| Switch Camera Presets | `1` – `5` (`Hero`, `Bow Skim`, `Helm`, `Aerial`, `Stern`) |
| Toggle Cinema Tour | `C` |
| Lighting Moods | `Sunset`, `Blood Moon`, `Storm`, `Dawn` buttons |
| Toggle Procedural Ocean Audio | `M` |
| Hide / Show HUD | `H` |

---

## Run Locally

Open [`index.html`](index.html) directly in your browser (works over `file://`), or run a local server:

```bash
python -m http.server 8000
```

To rebuild the standalone [`index.html`](index.html) bundle after editing [`src/`](src/):

```bash
python build_bundle.py
```

---

## Project Structure

- [`index.html`](index.html) — Self-contained standalone build
- [`src/`](src/) — Modular Three.js source (`main.js`, `ship.js`, `ocean_sky.js`, `combat_vfx.js`, `textures.js`, `audio.js`, `index.template.html`)
- [`lib/`](lib/) — Bundled Three.js & post-processing addons
- [`build_bundle.py`](build_bundle.py) — Standalone HTML bundler

---

## License

MIT License — see [LICENSE](LICENSE).

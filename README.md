[Live Demo](https://aaminahhkhan.github.io/hci-graphics-demo/)

# SoleStudio: Interactive 3D Sneaker Configurator

HCI & Computer Graphics, Assignment No. 02
Amina Khan (232655), BS Software Engineering, 7th semester, GCUF

SoleStudio lets you design a sneaker in 3D. Pick a part of the shoe, give it a colour and a finish,
then turn, tilt, resize and light the shoe and look at it from any angle.
The shoe model is built in code (no downloaded 3D model).

## How to run

1. Unzip the folder.
2. Double-click `index.html`. It opens in Chrome, Edge or Firefox.

That's it. It works offline because Three.js is already built into `app.bundle.js`.

If the page shows nothing (some school computers block local files), run a tiny local server instead:

```
python -m http.server 8000
```

then open http://localhost:8000 in the browser.

## Controls

| Action | Mouse | Keyboard |
| --- | --- | --- |
| Orbit around the shoe | Left-drag | |
| Zoom | Scroll | |
| Pan | Right-drag | |
| Select a part | Click it on the shoe, or use step 1 in the panel | |
| Turn (rotate) | "Rotate" slider | Left / Right arrows |
| Tilt | "Tilt" slider | Up / Down arrows |
| Size (scale) | "Size" slider | `+` / `-` |
| Move / lift (translate) | "Move left / right", "Lift up" sliders | `A` `D` / `W` `S` |
| Reset position | "Reset" button | `R` |
| Undo colour or finish change | "Undo" button | `Ctrl+Z` |
| Camera views | 3/4, Front, Side, Back, Top, Auto-orbit buttons | |

## What it covers (Part 2)

- **Transformations:** rotate, tilt, scale and translate from sliders and keyboard, eased smoothly.
- **Lighting and shading:** ambient light, directional "sun" light with shadows, warm point light (bulb)
  that can circle the shoe. Physically based material (diffuse colour + specular highlight from
  roughness / metalness / clearcoat) with 4 finishes: matte, satin, glossy, metallic.
- **Camera:** orbit, zoom and pan with damping, 5 preset views with smooth 0.85 s moves, auto-orbit.
- **Feedback:** hover highlight + tooltip + hand cursor, click to select, smooth colour change,
  toast messages, undo, live FPS counter.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Page layout (3D view + control panel) |
| `style.css` | All styling (light theme, 44 px targets, responsive under 900 px) |
| `src/main.js` | Scene, lights, camera, picking, UI, transformations, undo (commented) |
| `src/shoe.js` | Builds the sneaker from maths: parametric upper, extruded soles, laces (commented) |
| `app.bundle.js` | Built file that the page loads (src + Three.js in one file) |
| `package.json` | Only needed to rebuild the bundle |

## Rebuilding after changing the code

Needs Node.js.

```
npm install
npm run build
```

This turns `src/main.js` and `src/shoe.js` into `app.bundle.js`.

## Credits

- [Three.js](https://threejs.org) r170 (MIT licence) for WebGL rendering, OrbitControls and RoomEnvironment.
- Everything else (shoe geometry, scene, lights, controls, UI) written for this assignment.


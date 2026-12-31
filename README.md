<img src="assets/icon.svg" width="48" alt="">

# Phase 4D

[Play Phase 4D](https://harlantwood.github.io/4d-tetris/) · Updated after each push to `main` passes CI.

A spatial puzzle played across three wells. Each well is a 3 × 3 × 10 slice of a four-dimensional board. Fill all 27 cells at one height to clear that plane. Leave room at the top of the middle well for the next piece.

**Try Z, then Space.** The opening piece turns through the fourth dimension, placing a cube in each well. The outline shows where it will land. Gravity starts with the first legal move and accelerates every three planes.

| Input | Action |
| --- | --- |
| ← → / ↑ ↓ | Move across or in depth |
| Q / E | Shift between wells |
| W / A / S | Rotate in XY, YZ or XZ |
| D / Z / X | Rotate in YW, XW or ZW |
| Space | Drop immediately |
| Drag | Orbit the wells |
| P / R | Pause or restart |
| ? / F | Help or fullscreen |

The keycaps also work as touch controls.

## Run locally

Install [Blood 0.0.28](https://github.com/anomalyco/blood/releases/tag/v0.0.28), Node.js 24+, pnpm 12.24.0 (pinned for mise), and LLVM's `wasm-ld` (the build also detects Rust's bundled linker). Set `BLOOD_WASM_LD` if your linker has a version suffix.

```sh
pnpm install --frozen-lockfile
mkdir -p tmp/log
# macOS
script -F -q tmp/log/dev.log pnpm run dev
# Linux
script -qefc 'pnpm run dev' tmp/log/dev.log
```

Open the printed URL in a browser with WebGL 2 and WebAssembly SIMD. Restart the dev server or run `pnpm run wasm` after changing Blood files.

## Build and test

```sh
pnpm exec playwright install chromium --only-shell
pnpm run lint
pnpm test
```

`pnpm run lint` checks Blood types and lint rules, TypeScript and formatting. `pnpm test` runs Blood tests, builds the production site and plays the compiled game in Chromium. `pnpm run build` creates a standalone static site in `dist/`.

[engine/main.blood](engine/main.blood) owns the board, collision checks, rotation, spawning and scoring. The build runs the native Blood compiler and converts its output to WebAssembly text with WABT. The browser compiles that text to a WASM binary using Watr and instantiates it using the WebAssembly API. The game and renderer share one fixed block of linear memory. Three.js renders the wells with instanced beveled blocks, custom shaders and additive light effects.

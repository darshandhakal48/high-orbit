# High Orbit

An interactive, scroll-driven 3D cosmic WebGL experience built with Next.js 16, React 19, Three.js, GSAP ScrollTrigger, Lenis, and synthesized Web Audio.

Created by [biramichu](https://www.instagram.com/muktinath_darsan/).

## Features

- **Procedural 3D Solar System**: Custom GLSL shaders for the Sun, corona, planetary surfaces, atmospheres, rings, Earth clouds, and starfield parallax.
- **6-Chapter Scroll Choreography**: Smooth Lenis + GSAP ScrollTrigger timeline progressing from `Scene 01` (*Easy Orbit*) through `Scene 06` (*Good Vibes Out*), with a **Restart Animation** control upon completion.
- **Rigged Celestial Being & IK**: Loaded `celestial-being.glb` mesh with procedural two-bone arm IK, 10-finger articulation, eye/head tracking, and eye-laser ignition.
- **Synthesized Web Audio Engine**: Real-time `432 Hz` / `528 Hz` harmonic drone, directional scroll audio cues, and live frequency spectrum & oscilloscope telemetry.
- **Planet Lock & Telemetry HUD**: Interactive controls for Orbital Scale, Smoke Turbulence, Gravity speed, Celestial Harmonics, Light Emission, and Planet Lock focus.
- **Cinematic Video Export**: In-browser `MediaRecorder` capture of the WebGL canvas and Web Audio stream into a downloadable `.webm` video.

## Tech Stack

- **Framework**: Next.js `16.4.6` (App Router, Turbopack, Cache Components, React Compiler)
- **UI**: React 19, TypeScript (strict), Tailwind CSS v4, Motion, Lucide Icons
- **3D & Motion**: Three.js, GSAP (`ScrollTrigger`), Lenis
- **Testing & Quality**: Vitest, ESLint 9 (strict architectural boundaries & `kebab-case` rules), Prettier

## Quick Start

### 1. Clone & install dependencies

```bash
git clone https://github.com/kalobiralo48/high-orbit.git
cd high-orbit
pnpm install
```

### 2. Configure environment variables (optional)

```bash
cp .env.example .env
```

Set `NEXT_PUBLIC_APP_URL` if deploying to a custom domain (defaults to `http://localhost:3000`).

### 3. Start the development server

```bash
pnpm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Available Scripts

| Command | Description |
| --- | --- |
| `pnpm run dev` | Start Next.js development server |
| `pnpm run build` | Build production bundle (Turbopack + Cache Components) |
| `pnpm run start` | Start production server |
| `pnpm run lint` | Run ESLint with architectural & complexity checks |
| `pnpm run test` | Run Vitest unit test suite |

## Verification

```bash
pnpm exec tsc --noEmit && pnpm run lint && pnpm run test && pnpm run build
```

## License

[MIT](./LICENSE) © biramichu

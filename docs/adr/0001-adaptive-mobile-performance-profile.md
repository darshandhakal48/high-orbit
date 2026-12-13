# ADR 0001: Quality Mode & Mobile Performance Profile

- **Status**: Accepted
- **Date**: 2026-12-13

## Context

High Orbit renders a full-screen Three.js scene with 5-octave GLSL procedural noise shaders, `MeshPhysicalMaterial` glass transmission, `EffectComposer` + `UnrealBloomPass` + `ShaderPass`, a rigged GLTF character with 10-finger IK, and ~8,600 GPU particles. On mobile GPUs, transmission and bloom can saturate pixel fillrate.

## Decision

Default to **High Quality** (`high`) on all devices so every visitor sees the full original shader fidelity on load, while providing a main-screen **Quality Toggle** (`High Quality` / `Low Quality`) and a dismissible mobile recommendation pill when coarse-pointer or narrow-screen hardware is detected:

- **High Quality**: 1.5× DPR cap, `UnrealBloomPass` + `ShaderPass` (bypassed when `uIntensity === 0`), physical glass `transmission`, and full particle/segment counts.
- **Low Quality**: 1.0× DPR cap, direct rendering without post-processing, Fresnel alpha-blended glass without a second transmission pass, and ~50% scaled particle/segment counts.
- **Shared CPU & React optimizations**: batched `InstancedMesh` prayer beads, reduced `updateMatrixWorld(true)` traversals, GLTF shader pre-compilation on load, `visibilitychange` loop pause, and ref-driven scroll progress bar updates.

## Consequences

- **Positive**: Preserves 100% of the original shader artistry by default while giving mobile users an immediate, discoverable one-tap path to smooth framerates.
- **Trade-off**: Toggling quality recreates the WebGL scene at the current scroll position and HUD state.

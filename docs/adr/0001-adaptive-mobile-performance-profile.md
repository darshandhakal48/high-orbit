# ADR 0001: Adaptive Mobile Performance Profile

- **Status**: Accepted
- **Date**: 2026-12-13

## Context

High Orbit renders a full-screen Three.js scene featuring custom GLSL procedural noise shaders, `MeshPhysicalMaterial` glass transmission, an `EffectComposer` with `UnrealBloomPass` + `ShaderPass`, a rigged GLTF character with 10-finger IK, and ~8,600 GPU particles. On mobile GPUs (2×–3× DPR, tile-based deferred rendering), physical transmission doubles the scene render pass, multi-mip bloom and 5-octave `fbm3` fragment shaders saturate pixel fillrate, and `discard` statements defeat Early-Z culling.

## Decision

Introduce a **Render Profile** (`mobile`, `desktop`, `software`) resolved at scene initialization:

- **Mobile / coarse-pointer / low-core devices**: cap DPR at `1.0`, render directly without `EffectComposer`/`UnrealBloomPass`, replace physical glass `transmission` with fast Fresnel alpha-blended glass, and scale particle counts, max sprite sizes, and sphere/hair segment counts by ~50%.
- **Desktop**: preserve full bloom, transmission, and `1.5×` DPR cap, while bypassing the post `ShaderPass` whenever its intensity uniform is `0`.
- **Shared shader & CPU optimizations**: use 3-octave `fbm3` on heavy fragment shaders, eliminate unnecessary `discard` branches for mobile Early-Z, batch the 24 prayer beads into one `InstancedMesh`, remove redundant `updateMatrixWorld(true)` traversals, pre-compile GLTF shaders on load, and drive scroll progress DOM bars via refs instead of mid-scroll React state updates.

## Consequences

- **Positive**: Eliminates multi-pass transmission & bloom fillrate bottlenecks on mobile while keeping full visual fidelity on desktop.
- **Trade-off**: Mobile devices render crisp direct WebGL without post-process bloom halo or refractive glass distortion.


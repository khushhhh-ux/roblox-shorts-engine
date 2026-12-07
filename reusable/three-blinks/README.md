# Three Blinks reusable sources

Preserved during user-requested cleanup on December 7, 2026. These are source examples, not an installed render runtime. No shared engine file was replaced.

- Red lamp lenses, real point/ground lighting, persistent crushed housings and actual-object camera aliases: custom/schoolyard-hub.js and hub-* components.
- Procedural indigo star field and animated portal: custom/shared/night-sky.js and portal-light.js.
- Approved Static Bloom creature and connected hand, claw, foot and lever motion: custom/static-bloom.js and shared/creature-story-motion.js.
- Town geometry, doors, shutters and warning actions: custom/three-blinks-town.js, town-warning.js and shared/town-* helpers.
- Original scene configuration, forced-alignment cue fixture and source-only assembly/caption/audio tools are retained for deliberate adaptation.
- The approved concept sheet is under references/. Paid narration remains in ../../../story-work/2026-12-06-three-blinks/voice/.

For reuse, copy selected components into a freshly configured project custom/ folder together with their local dependencies. Imports of ../lib/blocky and Three.js require the existing shared engine and local dependencies. The archived bundle intentionally has no lib or node_modules links. Do not run the project-coupled tools from this directory unchanged: they expect story.json, approved-script.txt, voice/ and out/ in a configured project working directory. The hub geometry verifier expects fixtures/directed-cues.json to be installed as out/directed-cues.json in that project. Absolute narration-aligned cues must be recalibrated for a new story.

The final export passed full technical decoding and sampled encoded-frame review. Subjective listening and browser playback had not been completed when the user reported downloading the video and requested cleanup. Source preservation does not assert that these components have been newly integrated or revalidated in the shared template.

An additional CPU-only verifier was created concurrently after the main cleanup and preserved as tools/animation-verify-motion.mjs. This is unfinished source only: it expects animation-revision/before and baseline.json in a configured project. Those temporary fixtures were removed during cleanup, and this verifier was not run or approved. Its original hash and provenance are recorded in source-manifest.json.

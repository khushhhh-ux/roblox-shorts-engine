# Roblox Shorts story engine

The shared engine and skill instructions used to create vertical stories in a blocky game world. The reusable template contains the Three.js scene engine, story planner, character and motion systems, captions, voice tools, renderer, bundled runtime assets, and regression tests.

## What this repository contains

- `SKILL.md` and the accompanying guides describe the story workflow and saved production preferences.
- `template/` contains the reusable engine, setup tools, example stories, scenes, and custom components.
- `template/lib/` contains the shared rendering, character, camera, lighting, material, and animation code.
- `template/tests/` contains the existing maintenance and regression checks.
- Bundled fonts, textures, faces, models, music, sound effects, and their existing source/license records remain with the engine.

Finished videos, paid narration, project render folders, installed packages, downloaded browser binaries, credentials, and source archives are excluded from Git. The separate ForgeGUI clipping workflow and individual video-production folders are outside this repository.

## Run the engine

Use a separate working copy for production so the shared example and engine remain reusable. With Node.js and npm available, run the existing setup from the template directory:

```powershell
cd template
node setup.mjs
```

Follow `SKILL.md` to choose a story, approve narration, plan the scenes, inspect stills, and render. Setup installs the dependencies and performs its own readiness check; it does not supply API credentials.

For a paid voice provider, copy `.env.example` to `.env` inside the working template and fill in the keys locally. Keep `.env` out of Git. Saved or generated narration belongs in the ignored `voice/` directory.

## Existing checks

From `template/`, after dependencies are available:

```powershell
node --test --test-concurrency=1 tests/*.test.mjs
```

These tests do not replace the normal story, frame, visual, motion, or final-audio review described in the skill.

## Optional Kenney library

The local installation uses `template/kits/kenney` as a directory junction to a separate approved asset library. That machine-specific junction and the external library are not uploaded. Keep the existing engine integrations and index entries; restore the approved library and recreate the junction before using those models in another checkout. See `kenney-assets.md` for pack names, layout, normalization, palette controls, and existing license records.

## Preserved production work

This repository is the shared engine. Existing finished videos and retained projects stay in their original folders. `drawing-town-reuse.md` records additional project components that have not been migrated into this template; it is a preservation record, not a claim that those project files are included here.

Keep third-party asset and font license/source files with the material they describe. This repository does not replace those individual terms with a new blanket license.

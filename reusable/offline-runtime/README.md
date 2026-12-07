# Offline runtime source templates

These seven maintenance sources and `runtime-setup.json` are preserved from
`C:\Users\HP\Documents\roblox skills\story-work\2026-12-06-town-short`.
They are project-coupled source templates, not installed commands. None was run
from this library during preservation. Historical commands in source comments
describe the original production layout.

Preserved files:

- `bootstrap-runtime.mjs`
- `run-planner-offline.mjs`
- `planner-offline-guard.mjs`
- `.runtime-checks/verify-runtime.mjs`
- `.runtime-checks/guard-harness.mjs`
- `.runtime-checks/sentinel-preload.mjs`
- `.runtime-checks/audit-plan.mjs`
- `runtime-setup.json`, retained exactly as original configuration/provenance.

The manifest and tests are at
`C:\Users\HP\Documents\roblox skills\roblox-shorts\reusable\town-stone\preservation-manifest.json`.

## Required adaptation before use

Bootstrap assumes it lives at a production root, with a particular relative
template and dependency location. It also reads `script-draft.txt`,
`production-brief.md`, and `reference-study.md` before setup. The wrapper expects
the planner and guard at that same project root, the manifest's local directories
and junctions, and a local story. The runtime verifier expects all copied engine
files and original hashes. The audit currently selects `scenes/story.js` and an
optional `out/planner.log`.

Parameterize these locations and planning-file expectations for a new project.
Do not run them in this source library, manufacture missing assets, or duplicate
the engine merely to satisfy historical paths. No engine/dependency files,
planning files, credentials, or junctions were copied here.

The guard blocks common Node network/subprocess APIs and writes outside the
local project or through shared links. It is containment for trusted scripts,
not an operating-system network sandbox. Junctions are writable outside the
guard. Preserve the sentinel preload with its harness so a regression cannot
launch real fetchers. This preservation task does not rerun that harness.

Any future extraction must refuse to overwrite differing existing files and
must treat shared library/asset/dependency junctions as read-only, without
recursive cleanup, formatting, installation or staging through them.

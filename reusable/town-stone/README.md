# Town stone source library

Bounded reusable source preserved from the accepted `2026-12-06-town-short`
production before its disposable code is removed. This library is not registered
automatically with the shared template. It contains no engine copy, downloaded
model, rendered picture, audio, or narration.

## Preserved implementation

- Sixteen unique files under `custom/`, including `shared/stone-actor.js`, the
  stage/cart, the real-object camera aliases, and `memory-grade.js`.
- The pure calibrated sampler at `.runtime-checks/jax-contact.mjs` and its
  `jax-contact-contract.json`. Their original relative layout is retained.
- The two existing geometry suites under `component-tests/`. The stage suite is
  copied exactly. The contact suite changes only two data-file paths: production
  `story.json` becomes `fixtures/cast.json`, and production `out/cue-sheet.json`
  becomes `fixtures/contact-cues.json`. No assertions or module imports change.
- The cast and cue fixtures contain only fields consumed by those existing tests,
  extracted from the real production files. They contain no narration.

`preservation-manifest.json` records absolute source/destination paths, SHA256
hashes, exact-copy verification, fixture extraction, test adaptations, external
dependencies, and the once-run test outcomes. It also inventories the adjacent
`offline-runtime` and `audio-remux` libraries. The manifest excludes its own hash
to avoid a circular self-reference; its file hash is reported at handoff.

## Tests and existing shared prerequisites

From this directory, the existing suites can be checked with:

```text
node --preserve-symlinks --test component-tests/stone-stage.test.mjs
node --preserve-symlinks --test component-tests/jax-contact.test.mjs
```

The preservation task runs each suite once, with inherited `FK_RUNTIME`,
`FK_BASE`, and `JAX_CONTACT_CALIBRATE` removed and `NODE_OPTIONS` empty. Results are
recorded in `test-results.json`. These tests use actual native geometry and inert
texture canvases; they do not launch a renderer, planner, voice provider or network.

Exactly two junctions provide shared inputs without duplicating them:

| Local junction | Existing shared target |
|---|---|
| `lib` | `C:\Users\HP\Documents\roblox skills\roblox-shorts\template\lib` |
| `node_modules` | `C:\Users\HP\Documents\roblox skills\motion-work\dependencies\node_modules` |

Treat both links and everything behind them as read-only. Windows junctions do
not enforce read-only access. Never recursively clean, delete, format, install,
or stage through either link. Any later cleanup must skip junction traversal;
unlink only an explicitly inspected link when removing this library.

The suites still read the existing saved character looks, without changing them:

- `C:\Users\HP\.config\roblox-shorts\characters\drawing-town-sol.json`
- `C:\Users\HP\.config\roblox-shorts\characters\drawing-town-jax.json`

Those saved looks and the shared native Classic, collision, animation, identity,
Three.js, and font resources remain external prerequisites. No test reads the
production story or generated cue sheet after the fixture adaptation.

## Reuse boundaries

`stoneActor` is calibrated for the native normal body and current shader chunks.
The stage/cart embeds the existing Milo look and a founder look; its actors are
component-owned, not registered cast. Camera aliases return the actual objects
and require the owning component to update first. Preserve its collision checks.

Contact sampling is calibrated choreography, with production-specific cue times:
normal body at scale 1, global 30-fps sampling, component/place rotation zero,
matching measured corner bars, and negative 1.2-stud local-X travel. Other bodies,
scales, rotations, timings or geometry require deliberate adaptation and checking.
Read the source comments and contract before reuse. Passing these geometry suites
does not establish encoded motion, framing or audio quality.

Do not overwrite differing existing files during a later migration. Copy only
the required custom additions and resolve dependencies deliberately; do not copy
an old project engine over the shared template.

# Retained Drawing Town source

Storage cleanup, 2026-12-05: the user requested removal of disposable production work while preserving the finished video and important reusable files. `../drawing-town/` contains unique code and art, so it is not an expendable copy of the template. Its source was retained while generated render intermediates, failed preview clips and individual stills were removed.

## Reusable material to preserve

- `custom/` contains 27 files: the paper-town variants, pencil/eraser props, drawing effects, trap/pit/boundary effects, homework room and notebook. Preserve `custom/shared/` with the components; helpers import other project helpers and the project's model loader.
- `character-detail.mjs`, `story-diversity.mjs`, `lib/blocky/camera-intel.js` and `lib/blocky/detail.js` are examples of project additions absent from the current shared template. Several project engine files differ from the template and reference these additions. Do not replace or delete them based only on a matching VERSION.
- `faces/` includes 12 Face2 PNGs absent from the template. Preserve these along with any related face metadata before considering deduplication.
- Approved character looks and their supplied-sheet mapping are preserved in `../references/characters/drawing-town-looks.json` and `drawing-town-character-mapping.md`.
- Final narration, original Fish narration, timing/lip-sync data and cached paid takes remain in `../drawing-town/voice/`. Preserve original recording assets to avoid regeneration costs.

These components are retained for deliberate reuse; retention does not mean they have been migrated into or tested as part of the shared template. For future use, inspect their imports and project assumptions, extract a bounded reusable component, and verify it in an isolated preview. Do not blindly copy the older project engine over the improved template.

## Existing dependencies and evidence

`../motion-work/prepare-motion-preview.mjs` reads `../drawing-town/story.json` for the supplied cast. The completed reference comparison also links selected decoded Drawing Town frames under `out/encoded-review/`; those frames remain. Keep `out/drawing-town.mp4`, `out/review.html`, the compact audit records, current motion-review clips and `stills/sheet.jpg`.

The existing `kenney-preview/node_modules` junction points through `drawing-town/node_modules` to the missing historical `fourth-footstep/node_modules`. This was already broken before this cleanup. Neither junction was removed or changed as part of storage cleanup. The motion preview instead uses the retained cached packages under `../motion-work/dependencies/`.

Before any later removal of the retained project source, migrate the reusable additions and art, update the cast/reference dependencies, and handle directory junctions explicitly. Credentials, shared asset-library files, engine improvements and the accepted export must remain protected.

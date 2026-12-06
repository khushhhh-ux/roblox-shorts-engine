# Kenney town assets — local setup

The user approved downloading and setting up these four packs on 2026-12-05. They explicitly rejected Downtown City MegaKit. No other pack is authorized by that approval.

| Pack | Included version | GLBs actually found | Download bytes |
|---|---|---:|---:|
| City Kit Suburban | 2.0 | 40 | 3,038,740 |
| City Kit Commercial | 2.1 | 41 | 4,096,974 |
| City Kit Roads | 2.2 | 95 | 2,852,289 |
| Building Kit | 1.0 | 79 | 1,598,905 |
| Total | | 255 | 11,586,908 |

These counts describe actual GLB files, not the storefront's approximate asset counts. Original ZIPs, original textures/models, verified CC0 license text, SHA-256 provenance, and extraction integrity records live in `../asset-library/kenney/`. The source files remain unchanged. `catalog.json` lists every model, bounds, texture dependencies, animation names, license, and source.

## How the assets load

The local template's `kits/index.json` includes IDs beginning with `kenney-city-kit-suburban-`, `kenney-city-kit-commercial-`, `kenney-city-kit-roads-`, and `kenney-building-kit-`. The `template/kits/kenney` directory is a junction to the retained local library; do not replace it with a broken or machine-specific link when moving this workspace to another computer. Include the library or rebuild that junction on the destination.

Use the engine's `loadModels()` and `model()` APIs. These assets request `materialMode: "preserve"` so the loader retains their source material/texture properties. The legacy matte treatment remains the default for existing assets. Preserved models opt out of the current batching optimization because that optimizer drops some material and UV details.

City Kit models use miniature authoring units. Their index metadata includes `sourceScale = 20 / 2.9`; a road tile therefore becomes 20 studs wide, while normalized `size_m` remains compatible with native placement code. Building Kit uses `sourceScale = 1`; its 2.4-metre wall becomes 6.96 studs high. Do not apply the City Kit scale again in a scene. An explicit `height` still controls final size.

## Recolor and make variations

`model(id, { recolor })` provides private material/texture changes for that instance. Originals and other instances keep their colors. Whole-material tinting is inappropriate for Kenney's single-atlas buildings because it colors windows and trim together with walls.

The atlas API supports exact source-color replacements and explicit image regions. Region rectangles use normalized image coordinates with a top-left origin and retain the source's shading gradient. Select a swatch region based on the actual pack's texture and model UVs; the same coordinates are not guaranteed across packs.

Use `kenneyWallPalette(exterior, interior = exterior)` for Building Kit 1.0 wall colors. Actual triangle UVs establish two wall strips: exterior `[0.25, 0.75, 0.375, 1]`, interior `[0.5, 0.75, 0.625, 1]`. Window-frame trim samples near `[0.71875, 0.875]`, outside both strips. The isolated benchmark checks both wall regions change, trim does not, and a new unpainted instance retains the original palette. This is an explicit pack-specific atlas selection, not automatic wall/roof semantic recognition. Target colors supply hue/saturation; source lightness and alpha remain, so darker exterior and lighter interior shading remain distinct.

`loadKenneyBuilding()` and `kenneyBuilding({ width, depth, cutaway, recolor })` assemble a reusable Building Kit shell from actual floor, wall, window, doorway, and roof pieces. Width/depth count 2-metre modules; width is odd to center a real doorway. `cutaway` removes front/roof for an interior view. Front is +z. Add story-specific furniture, doors/hinges, stairs, trim, practical lights and street connections as needed. This shell does not register a full native building or its indoor reflection volumes automatically. Source animated-door clips are cataloged; the normal `model()` path does not automatically play them.

Vary footprints, heights, wall/roof palettes, window rhythm, street dressing, and camera-facing detail according to the next story. Check character clearance and openings after assembly. Do not simply stack identical houses without a street layout or assume the packs alone reproduce reference quality.

## Color and lighting

Use `taste: "clean-town"` as the starting point for future colorful daylight towns unless the person requests another look. It opts into a neutral `look.grade: "clean-daylight"` baseline and noon light, then applies restrained saturation/contrast and low bloom. It does not replace the existing `reference-town`, `reference-tower`, legacy, or natural modes. Existing projects stay unchanged.

Start by selecting actual surface colors and placing lights: distinct red/blue/green accents, neutral pale surfaces, appropriate shadow fill, and deliberate warm lamps. Global grading cannot correct cream walls plus tan floors plus warm lighting by itself. Review an exterior, interior and face with the supplied cast. Keep mood-specific treatments when the story calls for them.

`FK_RENDER_DIAGNOSTICS` records the effective GPU grade, exposure, tone mapper, and whether the scene has an environment. `environmentLoaded` means an environment map exists; it does not specifically prove an HDR image loaded. Keep the existing duplicate-grade guard intact.

The isolated `../kenney-preview/` benchmark uses the normal skill renderer, no generated narration, and no production files. Its comparison pairs use identical cameras, source colors, lighting and exposure; only the grade baseline changes. This isolates that baseline and does not validate general story direction, motion, audio, or every possible lighting setup.

## Verified setup — 2026-12-05

All four retained ZIP hashes and all 255 model hashes match their recorded provenance/catalog values. Four external image dependencies exist, included CC0 license files match extraction records, and all 255 pre-existing kit index entries remain unchanged. The material, scale, grading and visual-settings regression run passes 27 tests; the clean-town preset validates as `good`. Run `../asset-research/verify-kenney-setup.mjs` to repeat these checks with the installed workspace dependencies.

`../kenney-preview/comparison.html` displays six renderer stills at 540 × 960 on Intel Iris Xe/D3D11: previous/clean pairs for street, modular room and supplied character. The paired grade uses the same scene lighting and exposure 0.92. Actual UV inspection corrected two initial benchmark assumptions: interior wall colors occupy a different strip from exterior walls, and u=0.59375 is interior wall rather than window-frame trim. The final preview also rotates roads to their travel direction, makes exterior wall faces point outward on all four sides, and reserves the cross-street corridor.

Runtime checks confirm a 20-stud road tile; both wall strips recolor privately; frame sample `[219,219,232,255]` and the separate glass material remain unchanged; and a fresh wall instance retains its source pixel. Real-geometry ray samples validate floor/roof coverage, side/back walls and a centered open doorway for 1×1, 3×2 and 5×3 shells. Shoulder/head samples for the supplied 3.99-stud-wide, 5.59-stud-high character fit the wide doorway. Footprint checks cover 10 buildings and 18 road tiles with no building-road or building-building overlaps. An independent read-only review found no further actionable issues in that reviewed scope after the cross-street correction.

This is a static maintenance benchmark, not a production story: 12 standard shot-plan warnings remain for two-second static views and unnamed scenery subjects. The normal production checks have not been disabled or relaxed. Not all 255 models were individually rendered; animated-door clips, movement, narration and a final sound mix were not reviewed. Indoor reflection-volume registration remains separate future work. The accepted `drawing-town/out/drawing-town.mp4` still matches SHA-256 `7eecd044bd59c7dc606b9b6bbb2947f870417486eb3d7a966de4514e21145b91`.

Full evidence is saved in `../asset-research/kenney-setup-verification.json`, `../asset-research/kenney-geometry-inspection.json`, and `../kenney-preview/out/benchmark-validation.json`. Repeat the six-view normal-renderer test with `../asset-research/run-kenney-benchmark.mjs`, one renderer at a time.

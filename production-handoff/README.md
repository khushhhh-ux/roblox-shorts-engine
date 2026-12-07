# Dravo V1 production handoff

Installed on 2026-12-06 from the user-supplied `InstructionsForAI-By Dravo-V1.zip`.

The original five Markdown documents and 18 reference images are preserved byte-for-byte in `dravo-v1/`. The source ZIP remains in the user's Downloads folder. Local installation and verification records live under `.git/`, outside the shared source files.

## Start here

Read the [workspace instructions](../AGENTS.md), then these original documents:

- [Directing instructions](dravo-v1/AGENTS.md)
- [Production guide](dravo-v1/Production-Guide.md)
- [Casting and delivery preferences](dravo-v1/Workspace-Preferences.md)
- [Reference index](dravo-v1/Reference-Index.md)
- [Original handoff introduction](dravo-v1/START-HERE.md)

Use [the Roblox Shorts skill](../SKILL.md) and [the directed-mode engine guide](../template/DIRECTING.md) to carry out the plan in this engine.

## Included references

- `dravo-v1/References/Character-Sheets/`: eight roster images and one facial-expression sheet. These are casting and expression references, not nine individual characters.
- `dravo-v1/References/Production-Examples/`: five previous-production planning or frame sheets.
- `dravo-v1/References/User-Art-Direction/`: four references for environments, props, creatures, and suspense lighting.

Images are visual guidance. Matching 3D models, rigged characters, and individual face textures must already exist or be prepared for a particular project. No new runtime models or character presets were registered by installing this pack.

The four YouTube links and sampled-frame notes are in the original directing document. Installation does not mean those videos have been watched or that their motion and sound have been reviewed. Use actual playback or frame evidence for future reference claims, and identify anything unavailable.

## Engine integration

- The current project brief and supplied script take priority. The handoff supplies the directing and continuity requirements. Keep the saved [seven-part story formula](../story-formula.md) and slightly slower future narration unless the user changes them.
- For new handoff-based scenes, use `"directed": true` and the structured fields in `template/DIRECTING.md`. A prose `does` description alone does not animate a directed shot.
- Keep shot `talk` absent during voiceover or silent action; set it to the visible speaking character only for actual dialogue. Split the shot at speech boundaries. Existing directed mode already supports this distinction.
- An expression can have a static open mouth even with no lip-sync. Select a closed-mouth expression when required and inspect it in the rendered shot.
- Cast from the sheets when the brief calls for the existing roster; preserve that character's design. A request for original characters can use original casting. Do not silently replace an unavailable reference character with an unrelated preset.
- Keep [motion and grip guidance](../motion-quality.md), [visual-review guidance](../reference-quality.md), and [approved Kenney asset handling](../kenney-assets.md) in force. Preserve the user's existing productions and download-approval limits.
- Verify room-furniture and prop models are already local before invoking the planner. `plan-scene.mjs` can download missing assets even in directed mode. Obtain approval for the concrete additional assets before a plan would trigger those downloads; only the four already-approved Kenney packs have standing approval.
- Follow the requested approval checkpoints. Check important actions before contact, at contact, and after release, then review motion and final audio before describing a result as final.
- Default delivery is vertical 9:16, 1080 x 1920 MP4, 30 fps when practical. Keep review cuts, revisions, and watermarked exports separate when requested.

This setup adds directing guidance and reference images to the shared skill. It does not render a new story or establish that every pictured asset has been implemented. Project-specific Drawing Town additions remain separately preserved as recorded in [the reuse inventory](../drawing-town-reuse.md).

## Existing validator and motion limits

The saved seven-part formula ends on the final reveal and excludes an appended engagement request or extra joke. Some generic directing guidance asks for a callback gag and comment question; the planner also emits a missing-question note for some genres, and `--strict` can promote that note to an error. Preserve the saved ending and accurate genre. Treat that specific note as a known validator mismatch, report it if encountered, and resolve it with a targeted maintenance change when needed. Do not add an unwanted CTA or bypass physical/readability checks to satisfy it.

For transfers and catches, the handoff's visible contact/release requirement takes priority over generic advice to omit contact frames. The shared grip attachment helper remains opt-in, and some Drawing Town attachment paths are still project-specific. Follow `motion-quality.md` and verify the actual moving output.

# Roblox Shorts workspace instructions

## Read before production

The Dravo V1 production handoff is installed at `production-handoff/dravo-v1/`. Before developing a story or changing its scenes, read:

1. `production-handoff/dravo-v1/AGENTS.md` for directing and continuity requirements.
2. `production-handoff/dravo-v1/Production-Guide.md` for production and review.
3. `production-handoff/dravo-v1/Workspace-Preferences.md` and `production-handoff/dravo-v1/Reference-Index.md` for casting and visual references.
4. `production-handoff/README.md` for the integration notes and reference locations.
5. `SKILL.md`, then the task-specific guides it names. For new scenes using this handoff, also read `template/DIRECTING.md`.

Treat setup, maintenance, and instruction updates as those tasks. Begin the story-production flow only when a story is requested.

## Apply the instructions together

- Follow the current user brief and supplied script first. Preserve supplied wording and voiceovers unless the user authorizes edits.
- Use the installed handoff for directing, casting, continuity, lighting, animation, sound, and requested review checkpoints. Its specific directions take priority over generic skill examples, automatic narrator lip-sync, or a generic suggestion to invent a new cast for every story.
- Retain the saved seven-part formula in `story-formula.md`: rule, world, odd one out, escalation, discovery, clever move, twist. Keep future narration slightly slower and clearer, with room for ideas and reveals. Follow a later explicit brief when it changes these defaults.
- End on the formula's final reveal. Do not append a callback gag or engagement question to satisfy generic directing examples or the planner's genre-specific question note. See the validator limitation in `production-handoff/README.md`; keep the correct genre and all physical/readability checks.
- Use the supplied roster when the brief calls for the existing cast. A request for original casting can use new characters. Keep an approved character's hairstyle, outfit, palette, accessories, proportions, and facial identity consistent across shots.
- The included PNG/JPG sheets are visual references. They do not register new engine presets, meshes, rigs, expression textures, or 3D assets. Match available assets to the reference and verify the result; if a needed model cannot be matched, explain the missing asset and request the model or permission to substitute it.

## Direct new scenes explicitly

- Use top-level `"directed": true` in a new handoff-based `story.json`. Follow `template/DIRECTING.md` for `see`, `how`, blocking, subject, camera, faces, actions, and prop ownership. In this mode, `does` is a human note; use the supported structured fields to make the action happen.
- Tag the shot plan as voiceover, dialogue, or silent action, with the actual speaker and spoken cue. In directed mode, omit shot `talk` during voiceover and silent action; set `"talk": "<cast name>"` only during that character's in-scene dialogue. The named speaker must be in the shot. Split shots where dialogue starts or stops so mouth movement follows the actual speaking interval.
- Omitting `talk` prevents speech animation, but a static open-mouth expression can still stay open. Choose and inspect a closed-mouth face when the scene calls for one.
- Keep frame, collision, seating, and readability checks enabled. Use supported story fields, moves, make parts, registered models, and project-local custom components. Maintenance fixes need a demonstrated limitation and verification.
- Read `motion-quality.md` before hand/prop work and `reference-quality.md` for the saved visual comparison process. Check connected shoulders, stable grips, release/catch, planted feet, expressions, camera continuity, and readable reveals.
- Show contact, release, and catch when a handoff or physical action needs them, even if a generic directing example suggests cutting around contact. The existing grip helper is opt-in; verify the chosen component and final encoded motion.
- Use the handoff's scene-by-scene approval loop when the user asks for it. Review stills, moving footage, and final audio separately. Report which reviews were possible; passing tests or sampled frames do not establish final motion or audio quality.

## Preserve the workspace

- Keep accepted productions, original narration, credentials, reusable additions, and external asset libraries in place. See `drawing-town-reuse.md` before touching the retained Drawing Town source.
- Only Kenney City Kit Suburban, Commercial, Roads, and Building Kit have standing download approval. Ask before downloading additional model, texture, toolkit, or asset packs. Installing the user-supplied handoff does not expand that approval.
- Before running `plan-scene.mjs`, verify that the chosen room furniture and props are available locally. The planner can download missing models automatically, including in directed mode. If additional assets are needed, identify the actual selection and obtain download approval before planning with them.
- Keep `.env`, paid/generated narration, videos, caches, and dependencies outside Git. Never display API key values in chat, logs, or receipts.
- The original handoff documents and images are preserved under `production-handoff/dravo-v1/`. Put engine-specific integration notes in `production-handoff/README.md` so the source remains traceable.
- Give accessible absolute file paths for delivered results, and actual viewing/download links when available. State any rendering or review work that remains.

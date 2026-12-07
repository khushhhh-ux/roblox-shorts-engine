# Audio remux maintenance sources

Two exact source copies are retained under `.runtime-checks/` from
`C:\Users\HP\Documents\roblox skills\story-work\2026-12-06-town-short`:

- `refine-final-sfx.mjs`
- `promote-reviewed-audio.mjs`

These are historical, project-coupled maintenance sources, not installed commands.
Do not execute either helper from this library. Neither was run during source
preservation. No audio, narration, video, soundtrack base, native SFX plan, backup,
or shared audio/dependency directory was copied here. Exact hashes are recorded
in the adjacent `town-stone/preservation-manifest.json`.

## Preserved technique and correction

The first helper removes only native SFX entries marked `cut === true`, uses the
existing native mixer, and copies the encoded video stream while checking its
payload hash, metadata, duration and full decode. It contains a production voice
hash, exact filenames, exclusive output/backup guards, and a strict 0.002-second
audio-duration equality tolerance.

That initial 2 ms audio tolerance rejected an inspected valid candidate because
AAC packet rounding changed the track end. The second helper preserves the
reviewed recovery: the original native AAC track ended 18.866 ms before the
picture; the candidate reached the unchanged picture end, with the difference
below one AAC packet (`1024 / sampleRate`, plus its documented small tolerance).
It also verifies unchanged container/video durations, video metadata, encoded
picture payload, approved narration hash and full candidate decode before
promotion. This recovery evidence is historical; preservation does not perform
new playback/listening or revalidate the production media.

Do not reuse the initial helper's 2 ms audio equality check without accounting
for the documented AAC packet correction. Consolidate and parameterize the two
sources deliberately before making a future utility, retaining all actual video
payload and input-integrity checks. Never treat this project-specific recovery
as permission to replace media or relax unrelated validation. Refuse overwriting
differing existing files when migrating this source.

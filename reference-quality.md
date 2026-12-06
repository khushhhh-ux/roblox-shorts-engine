# Quality references: tower, nested town and upside-down town

Use this guide when the person asks for the quality of the two reels supplied on 2026-12-03. Read it alongside `look.md` and `playbook.md` before choosing the look or planning shots.

The user supplied a third reference on 2026-12-05 for future production quality: [jexarioo, “In This Town, Another Town Hangs UPSIDE DOWN!”](https://www.instagram.com/reel/DgiMBPFg24s/). Read the latest comparison section below as well. The user explicitly accepts the completed Drawing Town video and does not want it remade. They want slightly slower narration in future videos; that preference takes priority over generic pace targets.

## Sources and evidence

| Reference | Source | Browser metadata | Visually reviewed samples |
|---|---|---|---|
| Tower | https://www.instagram.com/reel/DemLbftvhtU/ — craftee_films, “Everyone Lives In One Tower” | 1080 × 1920; approximately 147.57 seconds | 00:02, 00:14, 00:45, 01:25 |
| Nested town | https://www.instagram.com/reel/DfuHiEztGQz/ — goopie.yt, “In this town, everyone has a town in their town” | 1080 × 1920; approximately 121.30 seconds | 00:02, 00:14, 00:45, 01:25 |

These are observations from actual browser video frames, not descriptions inferred from the links. The samples establish composition, environments, captions, and broad lighting choices. A still cannot establish smooth movement or convincing speech.

Both reels were also downloaded through their public pages and inspected with FFprobe/FFmpeg. Both delivered video streams are 1080 × 1920 at 30 fps. The existing `taste.mjs` analysis, sampling color twice per second at width 270 and reading the final EBU R128 integrated loudness, reported:

| Whole-video measurement | Tower | Nested town |
|---|---|---|
| Mean luma, signalstats YAVG | 44.69 | 123.67 |
| Mean chroma magnitude, signalstats SATAVG | 12.29 | 29.72 |
| Mean YHIGH minus YLOW | 60.72 | 122.42 |
| Integrated mixed-audio loudness | −14.1 LUFS | −14.2 LUFS |
| Large scene changes detected at threshold 0.32 | 20 | 56 |

The color figures are whole-video signal statistics, not exposure or saturation sliders. Scene detection misses similar-looking cuts, especially in a dark corridor, and is affected by camera movement. Do not turn its cut count into a definitive shot count or prescribe a seven-second shot from the tower average. The loudness figures describe the delivered mix, not the isolated narrator. Voice identity, narration word rate, intelligibility, and exact animation curves remain unverified. The automatic grade ratios derived from an older engine baseline are approximate; do not use them to darken every face until a global average matches.

## Two looks, chosen for the story

**Tower:** the opening looks up through a tall enclosed shaft at a bright opening. At 00:14 a warm orange head stands against a dark corridor with ceiling strip lights. At 00:45 stairs, a guard, and a readable red “NO ASCENT” sign explain the restriction in one picture. Darkness is shaped by visible lights and silhouette separation. White lowercase captions have a dark edge. At 01:25 the camera shows a board carrying story information.

**Nested town:** at 00:02 the camera looks down over a colorful suburb, bright red roofs, pale buildings, green ground, and a deep blue clouded sky. At 00:14 a high view makes the room and stairwell readable. At 00:45 the miniature town occupies the foreground while a giant character fills the background: scale is communicated by an actual size relationship. Yellow lowercase captions have a black edge. At 01:25 the scene is dark blue, showing that even this bright reference changes its lighting with the scene.

Do not average these into one universal color treatment. A dark hallway should keep its pools of light; a sunlit suburb should keep clean whites and distinct red, blue, and green. Choose the bright town treatment for colorful everyday stories and the tower treatment for an enclosed mystery. The person's selection takes priority over the genre's usual `look: "natural"` default.

The engine ships two named starting presets: `"taste": "reference-town"` and `"taste": "reference-tower"`. They are available without a separate learn or save command. Their values are approximate engineering choices based on the reviewed frames. They are not fitted measurements. Validate with `node taste.mjs check styles/reference-town.json` (or `reference-tower.json`). A saved user taste with the same name takes priority. Use an object such as `"taste": { "from": "reference-town", "look": { "saturation": 1.1 } }` for a one-story adjustment. A story's explicit `look: "natural"` continues to request the natural appearance; remove that default when the person has chosen one of these treatments, or replace it with their explicit look object.

The town preset uses yellow for every caption word through `caption.color`, while the tower uses white. `caption.keyColors` can still give keywords their own color; a story's explicit caption object takes priority over the preset.

## Color and light

- Start with the environment, key light, sky, and character palette. Use saturation as a finishing adjustment after faces and highlights are exposed correctly.
- Put one strong identifying color on the main character. Separate their head, hair, and clothes from the background at phone size.
- Use restrained bloom around actual bright lights. Increasing bloom across the whole picture can destroy the white furniture and skin detail.
- Preserve dark detail in a corridor while keeping the face readable. A whole-video brightness average is not a valid failure criterion for an intentionally dark shot.
- Keep the action and its prop sharp. Add background blur only when the depth helps the viewer understand the shot; wide views and scale reveals need readable scenery.
- Review a daylight exterior, an interior, and a close-up before declaring a preset finished. A good single image does not prove a good default.

## Animation and camera

- Plan the visible cause, the action, and the consequence. A gesture is not a substitute for manipulating the story prop.
- For a short action, use a small anticipation, a fast readable action, and a brief settle. Hold the pose long enough to read instead of constantly repeating the gesture.
- A walk must travel across the ground in proportion to the strides, face its travel direction, slow at the destination, and stop swinging its legs after arrival.
- Keep a carried object's relationship to the hand through the whole action. A handover has one owner at a time and an identifiable transfer moment.
- Continue motion through cuts in the same event. Do not restart a jump, turn, or reaction when the camera changes.
- Use a wide or a high/low angle when it explains geography or size. Follow with a medium or an insert that shows the cause of the event. Reserve close-ups for an expression that carries new information.
- A giant and a miniature town must occupy consistent world space; enlarging a character for one still is insufficient.
- Verify movement in a short rendered clip. Sampled stills can establish positions and framing, but do not prove smoothness or timing.

## Narration and editing

The voice of these references has not been identified or auditioned in this review. Do not claim that the skill's default voice is the same voice. Choose a voice with the person using an actual sample.

- Write each breath around one idea: premise, visible proof, new obstacle, response, consequence. Vary emphasis through sentence construction and punctuation that the selected provider supports.
- Split at natural phrases. Do not generate every word separately, and do not solve flat delivery by accelerating the entire recording until consonants become unclear.
- Cut to the action on the word that triggers it. Use measured word times for captions and shot changes whenever available; disclose estimated alignment. Fish works without an ElevenLabs key; successful optional Forced Alignment supplies word timings. If alignment is unavailable or fails, word timings are estimated. If the timing source cannot be established, report it as unknown.
- Time lip-sync from the final sped-up recording. After any change to speed or pauses, regenerate timings and mouth data together.
- Keep dialogue in front of the music and effects. Check a rendered sample containing both a quiet phrase and an impact; a loudness number alone does not establish intelligibility.
- Use a deliberate pause before a reveal when the story needs it. This reference request does not require every gap to be shorter than 0.15 seconds. Use the selected shape's script pace as a starting target (240–270 words a minute for family comedy); these references have no verified narration word rate. Pace-check thresholds are validation limits. Audition only provider-supported speed changes and check the effective speed, even if a renderer message suggests a higher value.
- An exported video must be checked with its final sound mix. A line preview without final music/effects includes narration but cannot validate the final mix's intelligibility. Report any playback or listening review that is unavailable.

## A repeatable improvement loop

1. Inspect the current story and working engine first. Preserve custom channel profiles, saved characters, voice files, and ongoing projects. Compare affected source files even when VERSION matches, back them up, and merge customized files before applying an update.
2. Save the reference links, evidence timestamps, and any measurements with their source and method. Keep reviewed observations separate from engineering targets and approximations.
3. Pick the intended look. Validate the preset with `taste.mjs check` and ensure explicit story choices still win.
4. Use an isolated benchmark project or an approved existing story. Keep its camera, cast, audio, and random seed fixed between comparisons. Render with this skill's `render.mjs`, one render at a time.
5. Review a few representative stills for color and composition, then a short clip for motion and voice. Compare decoded export frames with the stills at the same timestamps: a clear still does not certify an export if furniture visibility, framing, or acting changes after preflight. Use full-quality settings for the final sharpness judgment; label reduced resolution and software rendering clearly.
6. Record the real failures: clipped hands, foot sliding, repeated gestures, late captions, blown highlights, weak light separation, or inaudible dialogue. Fix the relevant system and repeat only the affected comparison.
7. Save useful rules into the skill and validated defaults into a named preset. Report what actually changed, what was checked, and what still needs a listening or playback review. Never promise an identical production result from a preset alone.

Changing the skill's instructions and code is workflow improvement, not model fine-tuning. The reference stories, dialogue, and character identities remain reference material rather than templates to copy.

## Production lessons: school science project, 2026-12-03

The completed 27.97-second production and its final audit are recorded in `../school-video-work/production-review.md` and `../school-video-work/final-media-audit/final-review.md`. Apply these observations when planning another video in this workspace:

- Review each separately framed ending shot. Moving Maya inward fixed the pointing shot, but a separate final shot retained slight arm cropping. Check the full gesture across the shot and through its settle, with visible space around essential hands and props.
- Give a story prop a dedicated insert when its motion carries the proof. The solo robot occupied only about 23% of image height despite the requested close framing. Judge its actual size in the encoded picture at phone scale before rendering the full video.
- Test the hardest interaction early. Leo's button press initially missed the physical button, and the corrected pose needed wider framing and lower captions. A short action sample should establish contact, a readable face, and a clear caption area together.
- Compare the exported frames with current source stills at matching times. Retire obsolete camera stills from the comparison, and identify the final file by its current hash after an incremental export.
- Review warnings independently of preflight success. Five anonymous scenery warnings had no obvious whole-object flash in sampled frame triplets; their mesh identities remained unresolved. Retain the finding and its limits rather than reporting a warning-free export.
- Distinguish frame review, actual motion observation, browser completion, and listening. The last browser replay reached the end without a media error and reported six dropped frames. Full-file decode and audio measurements passed; subjective listening remained unavailable.

Measured timing baseline: the first complete 1080 × 1920, nominal 30 fps export reported about 4.2 drawn frames per second on Intel Iris Xe/D3D11. This supports a provisional 4–6 minute render allowance for a similar 30-second scene, including overhead. Total script-to-delivery time was not measured, so future overall estimates must be labeled planning allowances and compared with an actual run log. Record time spent on voice, staging, corrections, rendering, and final review separately; include a revision allowance in the total.

## Latest comparison: upside-down town, 2026-12-05

The user supplied reel `DgiMBPFg24s` and explicitly clarified that it is a quality target for future work, not permission to remake the reference or revise the accepted Drawing Town export. Detailed comparison, decoded samples and source identity are saved under `../drawing-town-work/reference-dgimbpfg24s/`, especially `comparison.md`, `reference-evidence.json` and `ours-review.md`.

The reference was opened on its actual public page. A public video-only DASH representation was downloaded and decoded for nine sample times: 2, 8, 14, 30, 45, 65, 85, 105 and 122 seconds. FFmpeg reports 1080 × 1920, nominal 60 fps and about 129.40 seconds; the browser reports 129.518049 seconds. Video-only source SHA-256 is `39a6a1b2c69dd8113ebfec4e884e1271ee343701b7a76165bca2a3cad15144b9`, 86,825,760 bytes. These measurements do not establish unique-frame motion, narration word rate, voice identity, intelligibility or audible mix quality. This review inspected sampled poses/composition, not complete continuous motion or subjective listening.

Observed reference qualities:

- At 2/8 seconds, neighborhoods occupy foreground and distance in both worlds, with haze separating the layers. At 14 seconds, facades, people, lamps, cars and a wet reflective street form a clear receding perspective.
- At 45 seconds, both arms and the red prop form a readable pose attached to a complete body. At 65 seconds, a reclined character, supported legs and raised cup form one connected physical action. At 105 seconds, both raised hands remain connected to the torso.
- At 85 seconds, eyes, brows, cheeks and mouth remain visible. Hoodies and suits carry drawstrings, seams, pockets or cuff details. These are observable differences in surface/face readability, not a reason to replace user-approved characters.
- Rain and road reflections at 14 seconds and blue glazing/warm decking at 65 seconds create distinct scene treatments. Use them only when the next story calls for them.

Observed Drawing Town gaps and rules for future productions:

1. **Physical contact has priority.** The baker's pencil at 0.99 seconds has no visible grip, and the pencil at 28.79 seconds carries an isolated purple arm without a torso. Show a complete connected interaction, or make a deliberate insert that hides the cropped limb's open end. Verify grip, ownership and anticipation/action/settle in a short motion sample before committing to a full export.
2. **Make faces readable.** Sol's hair obscures the eye area at 10.16/11.718/25.80 seconds. Preserve supplied designs, but adjust framing, head angle, hair clearance and face lighting so the eyes/brows carry the intended emotion. A check that the head is on screen is insufficient.
3. **Compose depth and action together.** The school at 18.032 seconds is identifiable, but the event occupies a narrow band amid empty sky/page. Frame a foreground, main action and background; avoid solving empty composition only with more tiny props. A paper-world story may retain deliberate blankness while giving the event more of the frame.
4. **Let the twist read on a phone.** The notebook at 36.41/38.12 seconds contains a small schematic town that is hard to connect immediately to the earlier world. Give the final evidence a closer view and unmistakable matching landmarks before a wider context shot. Do not rely on the narrator to explain an unreadable visual.
5. **Use a slightly slower narration pace.** The user accepts Drawing Town but finds the speech too fast. For future videos, slow the delivery modestly and add short breathing spaces between ideas and before key discoveries/reveals. No specific speed or word-rate target is approved. Audition a sample; do not merely add silence around phrases that are still rushed. Refresh alignment and mouth data after final timing changes.
6. **Treat technical checks as a floor.** Correct decoding, no intersections and readable captions do not establish good acting or direction. Existing warnings about small crown fades are lower priority than disconnected hands, hidden expressions and weak reveal framing. Keep diagnostic evidence and make a separate aesthetic review.

The reference source has a 60 fps representation; Drawing Town is 30 fps. The visual gaps above are already visible in stills. Raising frame rate alone cannot fix them, and no blanket frame-rate change is authorized by this comparison. Preserve existing projects, credentials, supplied character sheets and accepted exports when applying the lessons to a new isolated production.

### Buildings, surroundings and color: user follow-up

The user specifically requested a closer comparison of buildings and surroundings, then said “also the color grading find your mistake in the video re checck it.” The accepted video is still unchanged. Detailed findings and source evidence are in `../drawing-town-work/reference-dgimbpfg24s/environment-and-color-review.md`; `environment-comparison.html` shows actual decoded samples together.

Reinspection confirms an art-direction mistake: the homework room combines cream walls, a tan floor, warm wood, morning sunlight and local warm light sources. A cool window fill was added, but the encoded room still reads mostly beige/brown. The story also requests global warmth 0.14; tracing the real shader shows its resulting white-balance multipliers still favor blue over red, so that value alone cannot explain the warm cast. Preserve warm accents while keeping the intended pale surfaces and cool shadow/fill areas distinct. Review the palette and effective illumination first; saturation, contrast and global warmth are finishing adjustments. Do not treat different scenes' average brightness or color as an exact grading target.

Drawing Town's custom set explicitly disables automatic texturing, marks its boxes `tex: none`, uses mostly solid-color materials, builds flat road/sidewalk overlays and adds only three shallow rear buildings in one row. Those are production choices, not proof that every engine world has the same limitations. Compare stock building/city/material capabilities before proposing renderer work.

For future surroundings, review street continuity and building silhouettes, foreground/middle/distance layers, curb and pavement structure, visible facade depth and material response. More small planters or trim cannot compensate for an empty composition or missing neighborhood depth. A notebook premise can retain deliberate blank paper while framing its important event clearly.

The architecture source audit confirms that real wall openings, projecting window frames/sills, thick gable roofs, raised curbs, tiled pavements, street furniture, traffic and surrounding road/lot networks already exist. Use those capabilities or suitable existing model pools for conventional streets. The reusable gaps are consistent facade/roof detail across the different generators, district density and skyline-height planning, and story-level access to low-level layout controls. `director.js` currently does not pass the street generator's filler/walker/car count options. Do not describe the accepted custom set's sparse appearance as proof that the whole engine lacks neighborhoods or recessed windows.

The rendering audit identified implementation issues for future maintenance: the normal story model loader replaces imported materials, discarding original normal/roughness/metalness/AO maps; custom rooms run through the outdoor daylight path and do not automatically register for indoor reflection captures; custom hemisphere/fog/sun color requests are partially overwritten; and custom non-terrain mesh shadow flags are re-enabled. Standard albedo/normal maps, GTAO, environment lighting and cached room reflections already exist. A coherent wet-road/rain/puddle/reflection facility is absent from the integrated path. Keep these findings separate from the artistic color mistakes and from features merely disabled in this project.

The normal render uses one GPU grade after tone mapping; the later CPU overlay detects that flag and skips a duplicate grade. Do not diagnose double grading from the presence of both functions. For this export, normal effective saturation is 1.1092, contrast 1.166 and bloom strength 0.024. These are derived from resolved style settings; exact shot exposure and successful HDR loading were not logged. Record those runtime values in future evidence. The `reference-town` preset targets the earlier nested-town reference approximately; its name does not establish a match to the new reel.

### Connected motion follow-up, 2026-12-05

The user reported that moving hands travel too far from the body. A source/encoded-frame audit separated the shared shoulder translation defect from the accepted production's independently animated pencil palms/sleeves. The reusable template now reduces outward shoulder separation, accounts for the normal Classic arm's rounded upper corner, and provides explicit real-hand sockets plus an optional `attachToGrip()` helper. Existing inward/cross-body clearance was retained after an existing seeking regression caught its removal. No gesture amplitudes, writing loop speeds, voice settings or accepted production components were changed.

`../motion-preview/comparison.html` contains a 10-second silent comparison using the supplied Sol design. Matched sweep/wave pairs retain the same timing, arm angles, camera and lighting. A separate pencil beat uses native hand parenting. All 300 rendered frames passed the existing collision preflight; the renderer found no flicker. Six decoded encoded frames match their stills with SSIM 0.9954–0.9971. In-app playback completed; visual review inspected the stills and decoded motion samples, rather than claiming continuous human viewing or audio review.

Actual benchmark update verification compares 300 sequential frames with all 300 sought in shuffled order: maximum transform difference 0 and maximum grip-point error approximately `4.44e-16` studs. The old normal-body sideways AABB shoulder gap is 0.56 studs; the updated peak pose has a deliberate 0.015-stud bounding overlap. Bounding overlap is not a surface-contact measurement: independent actual-triangle sampling separately found normal-body surface distance no larger than its approximately 0.005-stud resting seam. Keep collision and visual checks alongside geometry measurements.

Read `motion-quality.md` for the precise API and scope. Exact surface contact on tapered/separate-hand body variants, automatic attachment-path migration, named reachable contact targets, and the accepted production's custom floating pencil sleeves remain separate work. Evidence and repeatable checks are saved in `../motion-work/`. The accepted export remains SHA-256 `7eecd044bd59c7dc606b9b6bbb2947f870417486eb3d7a966de4514e21145b91` (23,952,387 bytes).

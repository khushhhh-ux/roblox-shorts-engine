---
name: roblox-shorts
description: Use when someone asks to make a Roblox short, a Roblox story video (family comedy like "My sister can UNDO anything", a town-rule "In this town" story, scary, school drama, or their own script), a blocky game-world story short for YouTube Shorts, TikTok or Reels, or says "make me a roblox story". Also use to set up, voice, preview, fix or re-render one of these videos, improve its quality from references, or help get a Fish Audio or ElevenLabs key for the voice. Version 3.8.1.
---

# Roblox shorts (version 3.8.1)

A vertical story short in a blocky game world: block avatars with pixel faces that lip-sync, a world that is different every time (suburb, meadow, town square, shop street, rooms, or a place built from a free 3D kit), people walking and cars driving, word captions, a kid's voice, music and sound effects. Everything is drawn in code by the three.js engine in `template/`. The person needs no Roblox Studio, no Blender and no coding.

This skill is complete on its own: it sets up everything it needs, it does the voice itself (`voice.mjs`) and it renders itself (`render.mjs`). Never search a marketplace, install other skills or use the computer's built-in voices for it.

The person only makes choices. You run every command and write every file. Explain in plain words, never show code unless asked. Never ask the person to paste a key into the chat.

## Installed production handoff

The user installed the Dravo V1 handoff on 2026-12-06. Before new story production, read `AGENTS.md`, `production-handoff/dravo-v1/AGENTS.md`, `production-handoff/dravo-v1/Production-Guide.md`, `production-handoff/dravo-v1/Workspace-Preferences.md`, `production-handoff/dravo-v1/Reference-Index.md`, and `production-handoff/README.md`. The original pack includes eight cast-roster sheets, one expression sheet, five production examples, and four art-direction references. Their paths are relative to `production-handoff/dravo-v1/`.

Follow the current user brief first, then the handoff's specific directing and continuity requirements alongside the saved preferences below. Use the existing roster when requested and keep its visual identity, even where a generic example below suggests inventing a new cast. Treat the images as references; matching 3D models and engine presets are not automatically installed with them. Follow requested scene approval checkpoints without starting a story during a setup or maintenance request.

For new stories using this handoff, read `template/DIRECTING.md` and use `"directed": true` with its structured blocking, camera, actions, and facial directions. In directed mode, `does` is a note and supported structured fields drive the action. Keep shot `talk` absent during voiceover; use `"talk": "<cast name>"` only during that visible character's actual dialogue, splitting shots at speech boundaries. The handoff's explicit voiceover and casting directions take priority over the generic inferred-mode descriptions below. Preserve the seven-part story formula, slightly slower future narration, motion/contact fixes, accepted projects, and existing asset-download approval limits.

Before invoking the planner, check that required room-furniture and prop models are local: directed mode does not prevent automatic model downloads. Follow `AGENTS.md` for download approval, visible handoff contact, static-mouth expression checks, and the known conflict between the saved twist ending and generic engagement-question validation.

## This user's default story formula

The user requested on 2026-12-05 that every newly written story use the seven-part formula in `story-formula.md`: rule, world, odd one out, escalation, discovery, clever move, twist. Read that file before drafting a new story. This preference takes priority over the default genre, alternative story shapes, and additional plot requirements elsewhere in this skill. A later explicit request can change the format. Preserve any script the user supplies verbatim unless they authorize edits.

The user also said on 2026-12-05 that the narration in “In This Town, Every Drawing Comes Alive” speaks too fast. They accept that finished video. For future videos, use a slightly slower delivery and more breathing room between ideas and before reveals, while keeping the story lively. Treat this preference as higher priority than the generic pace targets below. Choose the exact speed after checking a real voice sample; no specific speed or word-rate target has been approved. Do not change the accepted video's narration or export for this feedback.

The user explicitly authorized internet research for free building/town resources on 2026-12-05 and asked to be consulted **before downloading assets**. Read-only product/license/format research is authorized; show a concrete selection and obtain approval before downloading new asset archives, model/texture files, toolkits or skills. This overrides the generic marketplace-search restriction for that research. Preserve existing resources and accepted projects. The current research and candidate list are in `../asset-research/free-town-shortlist-2026-12-05.md`.

The user subsequently approved downloading and setting up **Kenney City Kit Suburban, Commercial, Roads, and Building Kit**, and asked for editable colors, reusable variations and future color-grading work. These four packs are retained in `../asset-library/kenney/` and registered in the local template (255 GLBs). Read `kenney-assets.md` before using them: it explains normalized scale, selective atlas recoloring, modular building assembly, license/source preservation and the isolated preview. Downtown City MegaKit remains excluded. This approval does not extend to other downloads. For new colorful daylight towns, start with `taste: "clean-town"`, then review the actual surface palette and lighting; preserve other explicit looks and scene-specific moods. Do not apply these changes to the accepted Drawing Town production.

## Improving this skill from references

The user reported on 2026-12-05 that moving hands in the accepted video travel too far from the body. For future work, prioritize visibly connected shoulders, real hands and stable prop grips through the entire action, with restrained task-specific motion and a readable settle. Read `motion-quality.md` before authoring hand/prop motion: it describes the verified Classic shoulder improvement, explicit hand sockets, the optional attachment helper and remaining limitations. Automatic attachment paths and custom floating pencil sleeves have not been migrated. Preserve the accepted production and supplied designs.

When the person asks to improve or train the skill, review its instructions and engine as a maintenance task. Do not start the new-story flow or replace their current project. Read `reference-quality.md` for the tower, nested-town and upside-down-town reels supplied by the person: it records observed frames, scene-specific lighting treatments, the latest comparison with Drawing Town, and review limits. Follow its comparison loop. The latest priorities are connected hand/prop contact, visible eyes and expressions, readable action and final reveals, environment depth, and the user's slightly slower future narration preference. Inspect any existing working copy for customizations before applying a targeted patch; matching VERSION files alone do not establish that the files match. Engine changes are appropriate for this maintenance task when they fix a demonstrated limitation; preserve the frame checks and verify the behavior. Normal video production still follows the flow and engine restrictions below.

Reusable production implementations are indexed in `reusable/README.md`: stone stage/cart and contact choreography, Three Blinks red lamps, stars, portal and creature motion, offline planner guards, and audio-remux techniques. Read the selected bundle's prerequisites and limits before adapting its components into a configured project. Preserve local imports and contact checks, recalibrate story-specific timing, and review the resulting motion. These bundles are source examples; their documentation identifies external dependencies and unfinished tools.

## Storage and cleanup after completed videos

User preference, 2026-12-05: avoid accumulating a full code copy, temporary tools and render intermediates for every finished video. This cleanup preference overrides the generic instruction to archive every project file. Clean up automatically after the final video has been delivered and accepted, once its final file has been verified. Keep an unfinished project and any requested revision work intact.

- Preserve the final video, a compact approved-script/cast/settings record, and the final narration master so paid speech does not need to be regenerated. Keep a small final verification summary rather than every diagnostic image and log.
- Preserve the shared engine and improvements, reusable custom components, character/look definitions, supplied references, licensed assets and license/source records, fonts, reusable music/SFX, saved tastes, channel settings, credentials and shared dependencies.
- Before deleting video-specific scene code, one-off scripts or copied engine files, retain any unique reusable implementation in the shared library and check incoming file references and directory junctions. A file still used by another project, preview or engine check is required until that dependency is removed safely.
- The current Drawing Town source includes reusable code and art that are absent from the main template. Read `drawing-town-reuse.md` before cleaning that retained project; its unique components and existing dependencies must be preserved or deliberately migrated.
- Delete disposable project-only code, obsolete previews, per-line test clips, render pieces, stills, duplicate exports, temporary audio/mix files, speech-analysis environments/models/package caches, and old correction backups once the preserved deliverables and reusable files are verified. Remove only the exact inspected project paths; never follow a directory junction into a shared asset or dependency folder.
- Do not download or regenerate assets, narration or a finished video just to perform cleanup. Do not delete credentials or the user's original reference material. If the user explicitly asks to keep a project or source file, preserve it.
- Keep a small cleanup record listing removed paths, retained important files and reclaimed file bytes. Verify the final video and retained references after deletion. Do not make an automatic duplicate archive of everything being removed.

## The flow

Do the steps in order. A step marked **STOP** ends your turn: show the thing, ask, and wait. If the person already gave a rule, a story or a script, skip to the step after it. If they say "just make it", pick your top idea and the default voice, and stop only at step 6.

| # | Step | The person gets | Stop? |
|---|---|---|---|
| 1 | Set up (first time only) | "Ready" | no |
| 2 | Story ideas | 10 ideas, your top 3 | **STOP: they pick one** |
| 3 | Script | the full script and its length | **STOP: they approve or edit** |
| 4 | Voice | one sample clip | **STOP: they approve the voice** |
| 5 | Plan | cast, places, moods in 5–8 lines | no |
| 6 | Build and check | a sheet of stills | **STOP: they approve the look** |
| 7 | Render | the video file | **STOP: what to change?** |

## Hard rules (read first)

- **The person's reference quality:** for the tower or nested-town look, read `reference-quality.md` before choosing lighting and planning shots. Select `"taste": "reference-town"` for colorful daylight or `"taste": "reference-tower"` for the enclosed mystery treatment. These are starting presets; the shot plan still supplies the physical actions and lighting. Do not add the genre's automatic `"look": "natural"` on top of a requested reference treatment. Keep any look the person explicitly chose.
- **Plan the shots before the scene** (step 5): every beat gets a `place` and `shots` in story.json. The video is refused without them.
- **Only this skill's `render.mjs` makes pictures and video.** Never use Blender, any other 3D program, image generators or your own drawing code instead, not even for a preview. If you can't get our render to work, stop and tell the person the exact error; a picture from another tool is never acceptable.
- **Keep the person posted, at least every 5 minutes.** While anything long runs (setup, the voice, stills, the video), never go quiet for more than 5 minutes: send one short line with the step you're on and what the last progress line says (`rendering 62% (18s of 30s, about 4 min left)`). When the video starts, tell them its `ESTIMATE:` line (it comes after the first 3 seconds are drawn, measured on this computer).
- **Few stills, small.** Check about 3 stills per line (the default `node render.mjs stills` does that), never one every half second: each still costs seconds, a minute on a slow PC. Stills are drawn at 540 (enough to judge a shot); `--full` only if the person wants a full-size picture.
- **One render at a time, ever.** Never start `render.mjs` (check, stills, video, preview) while another is running, not even in the background: two or three drawing browsers at once can freeze the person's computer. render.mjs itself waits for a running one (`WAIT:` line); wait for it, never kill it, never start a second.
- **A render that times out is not broken: run the same command again.** `render.mjs video` carries on from the last finished 10 seconds. Stills: ask for fewer at a time (`node render.mjs stills 1,4,8`).
- **Long commands and your time limit:** `node render.mjs video` (and `stills` for a long story) can take longer than one command is allowed to run. Start it in the background with its output in a log, `node render.mjs video > out/render.log 2>&1`, then read the end of `out/render.log` every 2 minutes until it shows `The video is here:` or `REFUSED`/`FAIL`, **and tell the person the `ESTIMATE:` line and the latest `rendering N%` each time you check.** Never start a second render while one is running. **Never end your turn while the render is running** ("I'll post it when it's done" does not work: you only act again when the person writes). Keep checking until it finishes. If your app forces your turn to end, say exactly: "It's still rendering (N%, about M min left). Type *check the render* and I'll look again."
- **A long story** (over 60 s or 20 lines) takes a long time on a normal PC: tell the person the `ESTIMATE:` line and offer `--res 720` or `--draft` before the full render.

### 1. Set up (first time only)

The workspace is the folder `roblox-shorts` in the person's home folder (`~/roblox-shorts` on Mac, `%USERPROFILE%\roblox-shorts` on Windows). If it already has `node_modules` and `setup.mjs`, **compare its `VERSION` file with this skill's `template/VERSION`**. For ordinary production only, matching versions let you skip setup and continue to story ideas (step 2). For any requested update or reference-improvement task, compare affected source files even when VERSION matches; a missing or different VERSION also requires inspection before updating. Back up affected source files, copy new template files, and merge changes into customized scripts rather than replacing them wholesale. Matching version numbers do not establish matching source files. Preserve `story.json`, `.env`, `history.json`, saved tastes and characters, channel profiles, custom components, and the folders `scenes/`, `voice/`, `out/`, `stills/` and `models/`. A known unchanged template file can be replaced directly; preserve all unrelated changes in customized files. After the targeted update and checks succeed, write the new VERSION, run `node setup.mjs` only if dependencies need setup, and continue. Say "Updated your workspace to the new version". Without updating the actual working code, the old engine stays and none of the fixes apply.

1. **Node.js.** Run this skill's Node check, which installs Node.js for this user only when the computer has none (no admin needed):
   - Mac or Linux: `bash <this skill>/template/install/node.sh`
   - Windows: `powershell -NoProfile -ExecutionPolicy Bypass -File <this skill>\template\install\node.ps1`

   Its last line is `NODE=<path>`. Use that path as `node` (and the `npm` next to it) for every command in this skill. A line starting with `FAILED:` says what to tell the person.
2. Copy everything inside this skill's `template/` folder into the workspace. Never copy over a file that is already there (the person's `.env`, `history.json` and finished videos stay).
3. In the workspace run `node setup.mjs`. It installs three.js, a browser for drawing the frames, ffmpeg and the free voice (a few minutes and about 400 MB the first time), draws one test picture and prints `READY`. A line starting with `FAIL` says what to do. **Run it in the foreground and wait for it** (give the command a 20-minute limit); never start it in the background and tell the person you will notify them: you would never see it finish. Tell the person first: "Installing now. This takes 5 to 15 minutes depending on your internet." If nothing new is printed for 5 minutes, stop it and run `node setup.mjs` again: it is safe to repeat and carries on with what is already downloaded.
4. **The voice key.** Ask which voice they'll use: ElevenLabs (free plan, its own voices), Fish Audio's "Roblox rant" (by hand on a free account, or automatic with an API key that has credit), or both. ElevenLabs speech needs `ELEVENLABS_API_KEY`; automatic Fish speech needs `FISH_AUDIO_API_KEY`. Fish by hand and the plain free voice need no API key. For either Fish route, an ElevenLabs key with Forced Alignment access is optional: successful alignment supplies word timings; otherwise they are estimated, which you must disclose. If `node voice.mjs check` shows a required key for their selected route is missing: create `.env` in the workspace and open it for them (Mac: `touch ~/roblox-shorts/.env && open -e ~/roblox-shorts/.env`; Windows: `notepad %USERPROFILE%\roblox-shorts\.env`), tell them to add the needed line (`ELEVENLABS_API_KEY=<their key>` or `FISH_AUDIO_API_KEY=<their key>`), save, and say "done". Add the optional alignment key only if they choose it. Never ask for the key in the chat. If they need a key, walk them through **Getting a voice key** below. Run `check` again and confirm any required keys say `set`.
5. Tell the person "Ready".

**One video at a time.** The video is built in the workspace itself (`story.json`, `voice/`, `scenes/<name>.js`, `stills/`, `out/`). Before starting a new story when the workspace already has an accepted video, apply the storage/cleanup preference above: retain its compact final deliverables in `done/<its short name>/`, preserve reusable files, remove inspected disposable project files, and put back the template's example `story.json`. Preserve an unfinished or explicitly retained project instead of overwriting it.

### 2. Story ideas (STOP)

**First ask which kind of story, unless they already said** (they named a kind, gave an idea or brought a script). Ask it in one message, as a numbered list they can answer with a number:

1. **Family comedy** (recommended: the most viral kind, "My sister can UNDO anything!")
2. **Town rule** ("In this town, every compliment makes you taller")
3. **Scary or mystery**
4. **School drama**
5. **Chant trend** ("My grandma won't stop hussing. Huss! Huss! Huss!": a move everyone does on the beat)
6. **My own idea or script**

Also ask the length in the same message (15, 30, 45 or 60 seconds; 45 is the default). **The look, in story.json `"look"`:** `"natural"` for town-rule, mystery, scary and school stories (the top "In this town" channels: photo sky and trees, soft real light, muted colour, one lowercase caption word low in the frame); leave it out for family comedy and chant (the bright game look). Every look keeps the same pacing. **Write their pick into story.json as `"kind"`:** `comedy` (1), `town` (2), `scary` (3), `school` (4), `chant` (5), `own` (6). The render's pace and places checks follow it. **Plan the places with the script:** the playbook moves around. A comedy or school story over 15 s needs at least 2 places (3 over 30 s), a chant story 3 (one per proof), a town story 2 different spots in town. Put each place far apart (rooms at `at: [300, 0, 0]`, `[400, 0, 0]`, … the town at 0) and cut on the change. Then: 1 → shape F in `script.md`. 2 → `town-story.md`. 3 and 4 → the matching shapes in `script.md`. 5 → shape G in `script.md` and "Chant sync" in `api.md`. 6 → their words, section 0 of `script.md`. The 10 ideas you show next are all of the kind they picked.

For a town-rule story ("In this town…", shape A), follow `town-story.md` here for steps 2 and 3 (its finished scripts are in `town-story-examples.md`). For everything else (shape F, family comedy, is the default) read `script.md` here (section 0 decides whose story it is). **A script the person brought is voiced word for word**: only split it into lines, suggest at most 3 changes and make none without a yes. With nothing given, show 10 ideas as a table (the opening line, what you see, who it is about, the last line, which shape) across at least 3 of the seven shapes in `script.md` (lead with shape F, family comedy), mark your top 3 with one line each on why, and ask which one. Offer "or tell me your own story". `examples.md` has finished scripts; never reuse them.

### 3. Script (STOP)

Write it for the length they want (default 45 s). Estimate the word count as seconds × the selected shape's words per minute ÷ 60; start family comedy at 240–270 words per minute and adjust after the voice sample. For a short one (15–25 s) use the premise + two proofs + one encounter with a roast + the twist: 5–9 lines. Show plain lines with the title and the word count, and ask: "Change anything, or shall I voice it?"

### 4. Voice (STOP)

Write `story.json` in the workspace: copy the shape of the template's `story.json`, one beat per sentence or phrase, every beat `"style": "town"`, without the `"example"` and `"seconds"` fields.

1. Run `node voice.mjs check`. It says which voices are ready (it never prints keys).
2. **Pick the voice:**
   - **Fish Audio key set:** Fish, with the "Roblox Rant" kid voice (the voice these shorts are known for; it is the default).
   - **Else ElevenLabs key set:** ElevenLabs, with the voice in `story.json` `"voice"` or the skill's default.
   - **Fish by hand (a free Fish account, no API credit):** the person wants the "Roblox Rant" voice but has no Fish credit. Run `node voice.mjs chunks`: it splits the script into pieces of 500 characters or less (whole lines) and prints them. Walk the person through it: open https://fish.audio/m/e0fbbf9e5123434fb77c7a7eeaacb312 (the "Roblox rant" voice) → **Use Voice** → paste piece 1 exactly as printed (the `[long pause]` tags make the gaps between lines) → **Generate Speech** → **Download** (an upgrade pop-up may appear: close it, the file still downloads); then piece 2, and so on, in order. The files land in their Downloads folder: leave them there. Right after showing the pieces, run `node voice.mjs import --wait` (add `--speed 1.1` if it sounds slow) and let it run: it watches Downloads and carries on by itself once every piece is downloaded, so the person never has to say "done". It cuts every piece into its lines and writes the same files as `make`. **Word timing:** Fish gives none. With an optional ElevenLabs key that has "Forced Alignment" access, `import` can align words to the recording (free plan works). If alignment is unavailable or fails, the lines are cut at the long pauses and word times are estimated; disclose that captions can drift inside a line. Skip steps 3–4 below; give them `voice/voice.mp3` to listen to. If a line starts in the wrong place, have them generate that piece again.
   - **Else the free voice** (no account, no key). Say once: "The free voice works right now. If you want the voice these shorts are known for, I can help you get a Fish Audio key (or an ElevenLabs key) in two minutes." If they want a key, walk them through **Getting a voice key** below, one step at a time, then run `check` again.
3. `node voice.mjs sample --text "<the first two sentences>"` and give them the file to listen to. For a beat with its own voice or Fish emotion, use `node voice.mjs sample --beat <n>` (a 1-based beat number) to audition its actual text, voice, and emotion. Choose either `--text` or `--beat`; the text option uses the story's narrator configuration. Wait for an OK. (If they said "just make it", skip the sample: it spends voice credit for nothing.)
4. `node voice.mjs make --pause 0.08`, then read the words a minute it prints. The starting target is the story shape's pace in `script.md` (240–270 for the default shape); pace-check thresholds are validation limits, not script targets. Use a beat's `pause` for a deliberate reveal that needs longer. Too slow: try a small speed adjustment and audition it; ElevenLabs supports 0.7–1.2 in this pipeline, Fish's speed is applied afterward to the audio (keep adjustments modest, usually no more than 1.3), and the free voice starts at 1.5. Check the printed effective speed; a clamped request does not give extra acceleration. Prefer clear delivery over reaching a number. Too fast: lower it. In range, leave it. Fish takes vary, so check every time. Read each line's printed timing source and disclose estimates or an unknown legacy source; fresh and cached lines also record it in `voice/timing.json`. `make` also writes `voice/mouth.json` (the lip-sync); after any re-voice run `node mouth.mjs` too. Use the same provider, voice, model, effective speed, and any beat emotion for the approved sample and the finished recording. Store approved provider/voice/model/speed values in `story.voice` or repeat the same CLI overrides. A description of a character's voice is not a provider control.

### 5. Plan the shots (no stop)

**This step is what makes the video good. Do it on paper before any scene code.** Read `playbook.md` first (how the most-viewed shorts in this look are directed: what each kind of line gets as face, pose and framing; places; pace).

**The shot plan goes into story.json, on every beat:** a `"place"` (one of the `"places"` names) and `"shots"`: one shot per clause, about one a second, each with the spoken word it starts on, a framing, and what visibly happens:
```json
{ "line": "Grandma hit mute. Dad kept yelling.", "scene": "grandma", "place": "the garden",
  "shots": [ { "on": 0,         "frame": "medium", "who": ["grandma", "dad"], "face": { "grandma": "determined", "dad": "shout" }, "does": "Grandma aims the remote at Dad and presses it hard" },
             { "on": "yelling", "frame": "low",    "who": ["dad"], "face": "mad", "does": "Dad stomps at the camera, arms waving, mouth open, no sound" },
             { "on": "yelling", "frame": "insert", "who": "thing", "text": "MUTE", "does": "the red MUTE light blinking on the remote" } ] }
```
`frame` is `medium` (the default), `face` (close-up: only for shock, fear, defeat), `low` (anger, power, cool), `wide` (arriving somewhere, a crowd), `top` or `insert` (the thing alone: give it `"thing": "gold star"` and `"owner": "dad"`, a real prop from api.md "Things, not words"; `"text"` only for a sign or note the story says someone holds up), `ots` (over the listener's shoulder at the speaker, `who: [speaker, listener]`: the OG channel uses it in every conversation) or `two` (both side by side). `who` names the characters in the shot exactly as you name them in `Classic({ name })` (`"thing"` for an insert): the render checks they are really on screen, and refuses the video if a planned person never appears. `does` names an action you can see; "stands and talks" is never a shot. `face` is the expression (one for everyone named, or one per person): pick it from the line like playbook.md section 3, and change it from shot to shot as the feeling changes. The face pack has 49: neutral smile smirk frown sad angry determined oh talk scream shout scared freezing cry happy sleep grin cute wink love cool worried teeth dizzy epic laugh squint bored tongue stare star spiral fang shy xd shock sweat tear shine mad blank. Never the same smile on everyone. Plan a new place every 2–4 lines, places that look different, the first shot in each place wide, the punchline's longest hold with its proof.

A complete worked example: `template/scenes/example-comedy.plan.json` (every line of the baby-sister story planned). Run `node render.mjs check`: it prints a `PLAN:` line for everything the plan gets wrong (too few shots, idle shots, one place, all close-ups, no wide...). Fix the plan until there are none; the video is refused while any remain. Then tell the person the plan in 5–8 lines and build without waiting:
- **The cast:** each character's look in a few words (skin, top, trousers, hair, size). Every character gets one strong colour. Never the example's kids or outfits.
- **The places:** run `node render.mjs history` to see recent videos. Give every line a place the story asks for. Build each one, in this order:
  0. **A room of a real building** (`building:<type>:<room>`, the first choice for anything indoors): types house,
     apartment, school, high school, university, cinema, office, tower, hospital, police station, fire station, town hall, church, mall, store,
     cafe, diner, gym, museum, club, party hall, library, gallery. Rooms by name (living room, kitchen, hall, bedroom, kids
     room, bathroom, classroom, cafeteria, ward, operating room, waiting room, cell, nave, shop, food court...). Every room is
     furnished procedurally; consecutive lines in rooms of the same building make the person walk in through the door; a
     shot whose `does` says sleeps / eats / showers / on the toilet / cooks / plays games / watches TV / works at the desk /
     brushes teeth / at the fridge uses the real furniture for it.
     Outside those buildings: `city:street` (the street) or `city:<building type>` (outside its front door, e.g. `city:house`,
     `city:hospital`). They are all on one street with traffic and people; going from a room to its own front door (or back)
     is a real walk through the door.
  **Pick the outside from the story, never by habit.** The street (`city:...`) is for a story that happens on a town street
  among shops and the story's buildings. Anything else gets the place it is about: a home neighbourhood → `world:suburb`; a park,
  a square → `world:plaza`; a market street → `world:market`; downtown, offices, big city → `world:downtown`; an old town → `world:oldtown`;
  fields, a farm → `world:meadow` or the farm kit; the countryside, a hike, a view → `world:hills`; the woods, a cabin, a campfire → `world:forest`;
  the beach, the sea, a pier → `world:beach` (or the coast kit); a match, a race, PE, a game → `world:sports`; a park, a playground, a picnic → `world:park`; college, university → `world:campus`; space, the moon, astronauts → `world:space`; camping, a lake → the campground kit; a skatepark, a stadium, an airport, Christmas, the Wild West,
  Tokyo, New York... → that kit. Two stories in a row never get the same kind of outside. Be inventive: the place is half the
  joke (a rule that only works at the beach, a chase through a market).
  1. **A kit** (`kit:<kit-id>`): `node pf.mjs kits <words>` lists Polyfork's ~55 free themed kits (hospital, cafe, school, farm, campground, coast, airport, stadium, pirate cove, medieval village, little tokyo, new york city...). `node pf.mjs place <kit-id>` fetches it; `kitPlace({ kit, mode: 'room' | 'yard', seed })` builds it (api.md, "Places from kits").
  2. **A world** (`world:<kind>`): `suburb`, `meadow`, `plaza`, `city`, `downtown`, `oldtown`, `market`, `forest`, `hills`, `beach`, `sports`, `park`, `campus` or `space`, with the story's own houses and cars.
  3. **A single room** (`room:<kind>`): `living`, `bedroom`, `kitchen`, `classroom`, `hallway`, `cafeteria`, `bathroom`, `office`, `diner`, `library`.
  4. **By hand** (`hand`, with a `why`): only for what nothing else has.
  Write the plan into `story.json` `"places"` (api.md, "The place plan"). Pick a theme (`sunny`, `pastel`, `autumn`, `snow`, `night`) and a seed the history doesn't show.
- **What happens, line by line:** write each shot's `does` with the words the engine acts out (step 6): who moves where, what they use, what they do, how they feel. Something appearing or vanishing: `appears`, `vanishes`, `poofs`. A note, a sign, a clock, a phone the story mentions: an `insert` shot with its `thing`. Every line should have something happening; never add an event the story doesn't have.
- **Moods:** which shots go `night`, `danger`, `memory`, `warm` or `cold`.
- **The models:** every thing a line names (a sheep, a bus, a locker) is a real free model: from the place's kit, or `node pf.mjs search <words>` then `node pf.mjs get <id>...` (api.md, "Real models"). List them in the place's `"models"`.

**Your own look** (optional): `"look"` in story.json tunes the engine's light, shading and colour; 1 is the engine's own taste and every knob has a safe range (plan-scene refuses outside it):
```json
"look": { "time": "golden", "saturation": 1.2, "contrast": 1.05, "warmth": 0.5, "brightness": 1.0, "bloom": 1.4, "ambient": 1.0, "bounce": 1.2, "sun": 1.1, "blur": 1.0 }
```
`time` morning | noon | golden (the sun's angle and colour outdoors); `saturation` 0.6-1.4; `contrast` 0.85-1.3; `warmth` -1 (cool) to 1 (warm); `brightness` 0.8-1.2 (exposure-meter target, not an extra light); `bloom` 0-2.2 (glow on lights and whites); `ambient` 0-2 (shadow darkness in creases and under feet); `bounce` 0-2 (room reflection strength); `sun` 0.5-1.6 (sun strength); `blur` 0-2.5 (background blur on close shots). Leave it out for the default look. Light an underexposed subject before raising grading values. The camera's framing, angles and speed are not knobs: they stay the engine's.

**For a series people comment on, write it as the engagement loop: read `engagement-loop.md`** (premise in 2 seconds, claim then proof every second, a rival and the rule of three, the deadpan line, the family gag, a comment call that feeds the next part, the game overlays that ship in `custom/`).

**Every shot is one visible action from its line.** The most-viewed shorts never show someone standing and talking: about every second there is a cut, and the new shot shows the line's own verb (she knocks, he holds up a sign, dad lifts the house, the husband peeks out the window) while the other person reacts. Write each `does` with the verb the engine acts out: walks to / runs to / storms off / leaves, knocks, yells, argues, carries, holds up, lifts, peeks / looks out, jumps, recoils / steps back, points, laughs, cries, cheers, shrugs, facepalms, stomps, claps, waves, dances, faints, trips, hides, sits / eats / cooks / sleeps / works (with the room's furniture). Never "stands", "talks", "nods at the camera". A gesture the engine lacks: add it in `"moves"` (Extras).

**Sound and lip-sync follow the directing mode.** For new handoff-based stories, use directed mode: mouths stay still during voiceover, and a shot's `"talk": "<name>"` selects the visible dialogue speaker. Use shot `sfx` for requested action sounds. The older inferred mode can automatically animate the narrator's mouth, infer a quoted speaker, and derive sound effects from `does`; do not rely on that behavior for the installed handoff. Supported shot sounds include whoosh, whoosh2, swoosh, click, tick, pop, ting, camera, snap, break, hit, and drop. Review actual mouth movement and the final mix.

### Extras: when the engine doesn't have it

The engine's rules decide everything (where people stand, the camera, timing, light). When a story needs something the engine doesn't have yet, **add it yourself; never drop it from the story and never edit lib/**:

- **A gesture** (tap the mouth, knock, salute with two fingers, bark): define it in story.json `"moves"` as keyframes. A shot's `does` that says its name or one of its `words` plays it.
  ```json
  "moves": { "tap mouth": { "words": ["taps", "tapping"], "repeat": 2,
    "keys": [ { "t": 0.25, "armR": [138, -24], "head": [4, 0, 0] }, { "t": 0.4, "armR": [126, -24] } ] } }
  ```
  Degrees per channel: `armL`/`armR`/`legL`/`legR` = [forward, out] (forward 150 = arm up at the face, 90 = straight ahead; out negative = across the body), `head`/`torso` = [down or lean, turn, tilt], `lift` = studs off the ground. `t` in seconds (0-8). Rest keys at the start and end are added; `repeat` plays the keys again (taps, knocks); `loop: true` keeps it going. Built in already: wave point cheer laugh dance dance2 shrug facepalm clap nod no think cry stomp flex bow scratch salute jacks look.
- **A thing** (a balloon, a duck, a trophy): a free model (`node sk.mjs search <words>`), or parts in `"make"`.
  **Every thing a line names must be on screen** (the shovel she digs with, the hole, the chest, what is inside it): list it in the shot's `"has"`.
  The first thing listed goes into the hands when the shot's `does` says they carry it, lift it, hold it up, dig / sweep with it
  (one thing in the hands at a time; `"hold": false` keeps it on the ground). `{ "thing": "sand hole", "at": "front", "hold": false }`
  puts a thing on the ground right in front of its person (several stand side by side). Digging throws up sand by itself.
- **Anything else**: a speech bubble, a phone chat, a TV screen, ducks raining, a glowing portal. Write one file `custom/<name>.js` in the project; any shot lists it in `"has"` by name (spaces = dashes). Two kinds:
  ```js
  // custom/raining-ducks.js: a 3D thing, placed and lit by the engine like any thing; it animates itself
  export default { kind: 'thing',
    build({ T }) { const g = new T.Group(); /* three.js meshes */ return g },
    update(g, { te }) { /* te = seconds since the shot showed it */ } }
  // custom/speech-bubble.js: drawn over the picture, next to the shot's first person (at = their head on screen, null off screen)
  export default { kind: 'screen', draw(ctx, { W, H, te, at, text }) { /* 2D canvas */ } }
  ```
  Timing: `te` = seconds since the thing first appeared, `shotTe` = seconds into the current shot. A thing stays once it has
  appeared; list it again on a later shot with new fields (`{ "thing": "fridge box rocket", "launch": true }`) and the component
  gets them from that shot on: trigger an event that way (on the shot of the word), never with fixed seconds. Any frame can be
  drawn alone (stills): draw something visible at `te = 0`, no fade-in from nothing.
  Moves: a move returns to rest after its last key (+0.3 s). To hold a pose, give `"dur"` longer than the last key; `"loop": true` repeats it.
  A third kind builds a whole outdoor place the engine doesn't have (Mars, under the sea, a candy land): `custom/mars.js` with
  `export default { kind: 'place', sky: ['#c8693a', '#f2b48a'], sun: ['#ffd9b0', 1.6], people: 0, build({ T, seed, rng, theme, box, mat }) { /* ground + scenery */ return group } }`,
  used as `"build": "world:mars"`. Keep the middle (about 25 studs round the origin) flat and clear: the actors stand there; put
  scenery around it. Mark the ground mesh `userData.terrain = true`. The engine adds the sky, sun, fog, colour moods and surface textures, and films it by its rules.
  Extra fields of a `"has"` entry go to the component: `"has": [{ "thing": "speech bubble", "text": "I'm on fire today!" }]`. A `screen` shows only in the shot that lists it; a `thing` stays at its place once it has appeared, like props. Keep the game look (bold outlines, solid colours, Lilita One for text). Two examples ship in `custom/` (speech-bubble, raining-ducks): copy one to start.

- **Your own main character** (a mascot, a brand): look at the person's reference pictures, write the look, save it once:
  `node character.mjs save <name> look.json [logo.png]`, then in story.json `{ "name": "max", "character": "<name>", "why": "..." }`.
  look.json fields (all optional, the rest comes from the preset): `preset`, `skin`, `body`, `scale`, `hair {style, color}`, `face`,
  `top {kind, color, text, ink}`, `pants {kind, color}`, `wear` (e.g. `["cap", ["shades", "#2f9df0"]]`), `logo {size, y}`.
  `node character.mjs save` lists the valid values when one is wrong. The saved look is the same in every video.

### 6. Build and check (STOP)

**You write only `story.json`. The engine makes the video.** Never write or edit code in `scenes/`: `node plan-scene.mjs <name>` turns the story into a plan the engine plays (`scenes/<name>.js` is one line; anything added there is lost and breaks the look). The engine decides the places (built fresh and different for every video), where everyone stands, the camera for every shot (the playbook's framing and movement), the light, the acting and the reactions.

In `story.json`:
- `"cast"`: `[{ "name": "rosa", "preset": "lunch lady", "why": "the lunch lady who secretly runs the school" }, ...]`. Every person needs a `why` (who they are in the story). Pick presets that belong at the story's places: `node -e "import('./lib/blocky/roles.js').then(m => console.log(m.belongsAt('hospital')))"`.
- `"places"`: every place a `build`: `world:suburb|meadow|plaza|city|downtown|oldtown|market|forest|hills|beach|sports|park|campus|space`, `city:street` or `city:<building>` (outside it on the town street), `world:park:<kind>` for one kind of park (`playground`, `plaza` with a fountain, `pond` with ducks and a footbridge, `garden` with koi and a red bridge, `sports` with a skate park, `fair` with market tents; plain `world:park` picks one by the story's seed, so parks differ between videos), `building:<type>:<room>` (inside, e.g. `building:high school:cafeteria`, `building:diner:kitchen`), `room:living|classroom|diner|library|bedroom`. Add `"time": "night"` for a place at night. Several worlds in one story are fine.
- every line: its `place` and its `shots` (`on` = the spoken word it cuts on, `frame` = wide|medium|face|low|top|ots|two|insert, `who`, `does`).

**Write `does` in plain words the engine acts out** (the main person first, then `while` for what the others do):
- moving: `walks up to <name>`, `runs over to <name>`, `walks in`, `storms off`, `walks away`, `leaves`. Arriving in a new room of the same building walks them in through the door by itself.
- using things: `cooks at the stove`, `eats`, `sits`, `sleeps`, `plays games`, `watches TV`, `works at the desk`, `brushes teeth`, `showers`.
- gestures: `waves`, `points at <name>`, `cheers`, `laughs`, `claps`, `dances`, `shrugs`, `facepalms`, `nods`, `shakes his head`, `thinks`, `cries`, `stomps`, `flexes`, `bows`, `salutes`, `looks around`.
- to someone else (name them, put both in `who`): `pushes <name>`, `hits <name> with the <thing>` (also slaps, smacks, whacks), `gives <name> the <thing>`, `hugs <name>`, `high-fives <name>`. They step up to arm's length; the other one reacts by themselves: pushed or hit, they recoil and slide back (a hit makes its sound); given a thing, they take it and it is theirs from the next shot; hugged or high-fived, they do it back. The thing goes in the working hand, the one the camera sees.
- feelings set the face and the reactions: `shocked`, `scared`, `angry`, `furious`, `sad`, `smirks`, `proud`, `bored`, `sly`, `nervous`.
- magic: `appears`, `vanishes`, `poofs`, `turns into`. A thing: `"frame": "insert", "thing": "<prop>"`.

Everyone else in a shot reacts by themselves (a beat after the cut), people dealing with each other face each other, and a reaction shot gets whoever caused it in the picture. You don't write any of that.

Then `node plan-scene.mjs <name>`: it fits the cuts to the voice (about one a second) and lists anything it can't do (a room a building doesn't have, a name not in the cast). Fix those in `story.json` and run it again.

1. `node render.mjs check` lists the lines and their timing.
2. `node render.mjs stills <t1,t2,...>` with 3 times per line (near the start, middle and end, in seconds of the whole video). Read `stills/sheet.jpg` yourself and fix what's wrong before showing it:
   - every face readable, nothing cut off, nobody hidden behind a prop or a caption (the bottom third is for captions)
   - the thing each line talks about is in the picture, and every action it names is visible
   - a `CLIP` line means something passes through something: change the pose or move people at least 4.4 studs apart
   - nobody walks backward or on the spot, nobody stands inside a hedge, fence, wall or prop, no car touches a car or a person, nothing stands between the camera and the subject
   - **nobody is stuck:** compare stills a second apart; a falling, flying or walking character must be somewhere else in each one (look.md, "Falls, jumps, flights"). Sample 3–4 stills inside every action, not only one per line.
3. **The taste review:** look at the sheet against the plan and `playbook.md` section 9. For every shot ask: is the planned action visible, is it the planned framing, does the place read, would it be funny with the sound off? Redo every shot that fails before showing anything.
4. Show the person the sheet and ask what to change. Change only what they name, then make stills for those lines again.

For reference-quality work, include a representative short motion sample made by `node render.mjs line <n>` after the stills are usable. This command includes the existing narration, but not the final music/effects mix. Review gait, hand/prop contact, facial changes, and camera continuity in playback. Check the final mix separately in a short `video --until <seconds>` export. Compare actual encoded frames with the stills at matching timestamps; investigate a chair, pose, or camera that changes after preflight before approving the result. Report any aspect you cannot see or hear; stills alone never establish animation or narration quality.

### 7. Render (STOP)

`node render.mjs video`. It first checks every frame without drawing (seconds), refuses while any frame has a `CLIP` problem and prints `CLIP at <time> (beat N): …`: fix those and run it again. Then it prints `ESTIMATE: about N minutes from now to finish this video on this computer` and draws, printing the time left. **Tell the person that estimate before you wait.** Over 15 minutes, offer the choice in one message: 1. full quality (1080, as estimated); 2. **faster: `--res 720`** (the whole video at 720×1280, about a third faster, looks almost the same on a phone); 3. a quick look first with `--draft` (half the frames). `--res 540` is the fastest and visibly softer. Stop the running render, then run again with their choice. **If the render is stopped for any reason** (your command timed out, the session restarted, the computer slept), run the same command again: it carries on from the last finished 10 seconds, it never starts over. Never tell the person a render was lost. It ends with `The video is here: <full path>`: give the person that exact path and ask what to change. For a quick look first, `node render.mjs video --draft` draws half the frames. To change one part, edit only that line's block and render again. Report whether you reviewed motion in playback and listened to the final mix. If either is unavailable, state that limitation and ask the person to watch and listen once.

Optional live view: `node render.mjs preview` (start it in the background); the person opens the printed address and clicks to play with sound.

## Getting a voice key

Keys live in a file named `.env` in the workspace folder, one per line. Create the file for the person (`touch ~/roblox-shorts/.env` then `open -e ~/roblox-shorts/.env` on Mac; on Windows `notepad %USERPROFILE%\roblox-shorts\.env`), and tell them to paste the line, save and close it. **Never ask them to paste a key into the chat.** Then run `node voice.mjs check` to confirm it says `set`.

**Fish Audio** (the "Roblox Rant" voice these shorts are known for). A free Fish account works **by hand** (step 4, "Fish by hand": about 7 minutes of speech a month, personal use). For the skill to do it automatically, the API needs credit:
1. Go to https://fish.audio and sign up (Google sign-in works).
2. Open https://fish.audio/app/api-keys and click **Create** (or **New API Key**). Copy the key.
3. Fish charges per use: add a little credit on the billing page if the account has none (a short costs cents).
4. In `.env` add: `FISH_AUDIO_API_KEY=<the key>`

**ElevenLabs:**
1. Go to https://elevenlabs.io and sign up (the free plan works for testing).
2. In the left menu, **Developers** → **API Keys** → **Create Key**. Name it, then set **Text to Speech: Access**, **Voices: Write**, **Voice Generation: Access** and **Forced Alignment: Access** (the exact word times for a Fish voice made by hand). Everything else stays No Access. **Create Key**, then **Copy**.
3. In `.env` add: `ELEVENLABS_API_KEY=<the key>`

If both are set, Fish is used unless `story.json` says `"voice": { "provider": "elevenlabs", "id": "<voice id>" }`.

**The "Roblox Rant" voice on ElevenLabs (a clone):** the free ElevenLabs plan can't use shared voices, so the raw voice
file is in the Discord (#free-skills). With an ElevenLabs plan that allows Instant Voice Clone:
1. ElevenLabs → **Voices** → **Create a voice** → **Instant Voice Clone**, upload the raw voice file, tick that you have the
   right to use it (the voice's maker allows it), name it "Roblox Rant", save.
2. Open the new voice, copy its **Voice ID**.
3. Put it in `story.json`: `"voice": { "provider": "elevenlabs", "id": "<that id>" }`.

**Voice errors:** `NO_KEY` or `AUTH_FAILED`: the key is missing or wrong; make a new one. `OUT_OF_CREDITS` (or HTTP 402/429 about quota): the plan is out of characters or credit; say so plainly and offer the free voice or the other provider.

## Rules that don't bend

- **Stop at every STOP.** No voice credits and no build time on a story the person hasn't approved.
- **The person's own script is never rewritten** without their yes.
- **Every video is new:** new rule, new names, new cast, new places, a new theme or seed. The place plan and `history.json` enforce it; never work round a refusal by renaming a place or faking `"repeat"`.
- **Never turn off the frame check** or edit engine or scene code to get a render through. Change the story: a different place, a different `does`, people apart.
- **Nothing passes through anything.** Parked cars stay in the parking lanes (x 5.3 and 15.7, away from z 0); driven cars use the middle lanes (one lane at x 10.5 with Polyfork cars; otherwise x 9 and 12.2). Two people side by side stand 4.4 studs apart or more. People stand on open ground; someone meant to lean on or sit in something sets `c.touching = true` for that frame.
- **Extras and traffic come from `life()`** (NPCs walk clear lanes, cars drive spaced in one lane). Never hand-place extras on lawns or by hedges.
- **Things move like things:** a door swings on its hinge, a car drives or brakes to a stop, nothing appears out of nowhere inside a shot.
- **Sound effects** follow look.md (Sound): one sound per thing that appears, a whoosh only on a change of place, never louder than the voice. Read `out/sfx-plan.json` after every render.
- **Safe for kids:** no one is hurt on screen, no swearing, no real brands or real people on signs or in captions.
- **Say what you checked.** Distinguish still review, motion playback, and listening to the final mix. State any unavailable review plainly; stills alone do not establish motion or sound quality.

## Settings in story.json

`"captions": false` (the scene draws the captions in this look), `"keys": [...]` (coloured key words: the rule's thing, names, counted numbers), `"caption"` for another caption style (api.md). Music: `"music": "audio/bg.mp3"`, `"musicVolume": 0.12`, `"sound": { "bed": "none", "music": -14 }`; no music: `"music": null` and `"sound": { "bed": "none", "music": false }`. Sound effects are automatic; `"sfx": false` turns them off. Voice: `"voice": { "provider": "fish" | "elevenlabs" | "free", "id": "<voice id>", "speed": 1.0 }`, with optional `"model"` for Fish or ElevenLabs. CLI provider/voice/speed options override those values in both sample and make. Read the printed effective configuration before generating; a provider change uses that provider's own default ID unless a voice override is supplied.

## Files

- `AGENTS.md` and `production-handoff/README.md`: installed Dravo V1 directing instructions, original documents, reference-image locations, and integration with saved preferences and directed mode.
- `playbook.md`: how the most-viewed shorts are directed (faces, poses, framing per kind of line, places, pace). Read it before planning shots.
- `script.md`: how to write the story (seven shapes; F, family comedy, is the default; G is the chant trend). `examples.md`: finished scripts.
- `town-story.md`, `town-story-examples.md`: the town-rule story method ("In this town…"), built in: no second skill to install.
- `look.md`: pacing, shots, acting, captions and sound, measured from viral shorts.
- `reference-quality.md`: the person's tower and nested-town quality references, evidence timestamps, color choices, animation and narration review, and a repeatable improvement loop.
- `api.md`: characters, faces, lip-sync, worlds, kits, models, light, camera, captions, the frame check.
- `template/`: the workspace: `setup.mjs`, `voice.mjs`, `mouth.mjs`, `render.mjs`, `pf.mjs`, the engine, `lib/blocky/`, music and sound effects, textures, fonts, the example `scenes/balloons.js` + `story.json`, `install/node.sh|ps1`.

## When something fails

- `Missing packages` or a module not found: run `node setup.mjs` again in the workspace.
- `voice/timing.json has N lines but story.json has M beats`: the lines changed after voicing; run `node voice.mjs make` again.
- `Failed to fetch dynamically imported module`: a beat names a scene file that doesn't exist.
- **Slow render:** every command prints `drawing with: …`. A graphics card's name there means it is in use (a 30 s video takes minutes). `drawing with: software` means no usable graphics card was found: the render then draws the 3D picture at 60 % size with lighter shadows by itself (about 3-4 times faster than full size, nearly the same look, captions stay sharp), and still takes much longer than with a card. Read the `ESTIMATE:` line to the person, offer `--draft` and a shorter video, and suggest updating the graphics driver. `--full` forces full size (several times slower). `FK_GL=d3d11` (Windows), `FK_GL=gl` or `FK_GL=vulkan` before the command tries one backend first; `FK_GL=software` forces the slow safe one if frames come out black or wrong.
- **`npm install did not finish` / `ENOTFOUND` / `ECONNRESET`:** a dropped connection. `setup.mjs` already retries 3 times; if it still fails, check the internet and run `node setup.mjs` again.
- **The rendering browser times out while starting** (no `drawing with:` line, or `did not answer`): you are probably running inside a sandbox (Codex's default in the ChatGPT app, or a workspace-write mode). The render needs full access to start its browser. Tell the person exactly: "Switch me to Full access (the permission menu under the message box), then say *try the render again*." If it still hangs with full access, run it with `FK_GL=software` (Windows PowerShell: `$env:FK_GL='software'; node render.mjs video`), which skips the graphics card.
- **`FAIL: the rendering browser could not start`:** run `node setup.mjs` (it installs the browser), then the same command again.
- **`net::ERR_ABORTED` or `FAIL: the renderer could not open its local page`** (Windows): a firewall or antivirus is blocking Node.js from talking to this computer. The render already retries 3 times. Tell the person: allow Node.js through Windows Firewall / their antivirus (it only talks to 127.0.0.1), then run the same command again.
- **`REFUSED: slower or flatter than the playbook`** with `PACE:` or `PLACES:` lines: inspect the named shots and places and fix the reported issue. Pace-check thresholds are validation limits; use the selected shape's starting target in `script.md` when judging narration. Renderer messages may still quote a generic pace or suggest a speed outside the provider's range. Before re-voicing, choose a modest supported change, check its printed effective speed, and audition it; repeating an already-clamped request cannot make the voice faster. Keep deliberate reveal pauses. Then render again. Only when the person asked for a slow, calm video: add `"pace": "<their reason>"` to story.json.
- **Stills work but the video doesn't:** read the `CLIP`, `FRAME`, `BIG` and `ISSUE` lines it prints, fix those shots, make stills of them again, then the video.
- **`ElevenLabs alignment not used: HTTP 401`:** the ElevenLabs key has no "Forced Alignment" access. The voice still works (lines are cut at the pauses); for exact word times, make a key with Forced Alignment on (Getting a voice key).
- **`OUT_OF_CREDITS`, an upgrade pop-up on fish.audio, or HTTP 402/429:** the voice account is out of credit or free minutes. Say so plainly and offer: the other provider, Fish by hand on another free account, or the free voice.
- **`NO_FILES` (Fish by hand):** the pieces weren't downloaded yet, or the browser saves somewhere else: put them in `voice/fish/` (any names, any order of download is fine as long as piece 1 was downloaded first), then run `node voice.mjs import`.
- **`PLACES: ... same as` / `REFUSED: fix the place plan`:** this video repeats a recent one. Pick another world kind, theme, seed or kit (never rename to dodge it).
- **The agent tool says "Our servers are experiencing high traffic" (Antigravity):** that is the tool's server, not this skill. Wait a minute and say "continue"; nothing is lost.
- **Windows: "Do you want to create this file?" when the `.env` opens in Notepad:** click Yes.

# The playbook (how the most-viewed shorts in this look are directed)

Measured shot by shot on the 15 most-viewed shorts of the biggest channel in this look (16–42 million views each).
Read this before you plan the shots (SKILL.md step 5). It is what makes a video feel right, more than any engine check.
Learn the structure. Never reuse a joke, a line or a character from someone else's video.

## 1. The three things every shot needs
1. **Something is happening.** A person does the thing the words say (walks off, points, grabs, falls, hides, hands
   something over), or a thing appears, breaks, flies or changes. "Someone stands and talks" is not a shot.
2. **One clear picture.** One main person or thing, big enough to read on a phone, the face toward the camera.
3. **A reason for this framing** (section 3). If you can't say why this shot is a close-up, it isn't one.

## 2. Pace
- About one cut a second. One clause (about 4 words) per shot. A line of 3 seconds is 2–3 shots.
- Hold longer (1.2–2.7 s) only on a payoff: the reveal, the punchline, a sign, a crash.
- A list of three ("First… Then… Next…") = one cut per item, each shot tighter and each face bigger than the last.
- A new gag every 2–3 seconds. Earlier corpus observations span 3.8–5 words a second; start family comedy at 240–270 words a minute (4–4.5 a second), then adjust after an actual voice audition. Use the selected shape's pace in `script.md` for other stories.
- Keep ordinary gaps brief and let a reveal breathe when it needs a deliberate pause over 0.15 s. The tower and nested-town references do not establish a universal pause limit; read `reference-quality.md` for their evidence and review limits.
- Pace-check thresholds are validation limits, not script starting targets. Audition speed changes within the selected provider's supported range and read the effective speed; a clamped request adds no extra acceleration.

## 3. The line decides the face, the pose and the framing
| The line | Face | Pose | Framing |
|---|---|---|---|
| Setup, plotting, "watch this" | `smirk` or `cool` | arms crossed, or a hand behind the head | medium |
| The narrator's comeback ("I said, 'Bro…'") | `cool`, `smirk` or `neutral` (deadpan) | ONE arm straight out at the target | medium; on the punch word cut to an insert that proves the joke |
| Someone sees the impossible | `oh` or `stare` | still, or arms flung up in a V | their own reaction shot, 0.5–1 s |
| Shock, the big reveal | `shock` or `scream` | arms flung up and out | close-up (`face`) |
| Anger, a threat | `angry`, `mad` or `teeth` | an arm thrust at the camera, walking at the lens | low angle, closer as the anger climbs |
| A crowd panics | everyone `scream` | hands on head | wide |
| A lie, caught, scared | `sweat` or `worried` | stiff | close |
| Defeat ("went silent", "the smile dropped") | `sad` or `frown` | arms down | close-up, slow push |
| Love, sweet | `love` or `cute` | hands together | hearts rising (`d.burst('sparkle')`) |
| A win, joy | `happy` or `grin` | arms up | medium |
| Being cool, a flex | `cool` | arms crossed | low angle |

- **One face per line**, changed on the cut or on the word that causes it. Almost never `neutral`.
- **One gesture per line**, on the stressed word (an arm out, a point, a raise), then hold it. No constant waving.
- Poses are big and snap in: arms at 90–150°, reached in 0.2 s, then held.

## 4. Who does what
- **The power character** (a silent dad, the strong one): barely moves. A stare, a still body, one snap action. The
  world reacts around them. Film them from a low angle.
- **The one who is wrong** (bully, braggart): climbs a ladder, one step per appearance: `frown` → `teeth` → `shout` →
  `scream` → `sweat` → `cry`. The camera gets closer each step.
- **The narrator / hero**: wins calm. Smug or deadpan, almost never yells.
- **Bystanders**: frozen with wide eyes (`oh`). A scared crowd shares one face. They get 0.5–1 s reaction shots.
- **The listener** a line hits gets their own reaction shot right after it.

## 5. Places
- A short moves: **a new place every 2–4 lines**, each one somewhere the story names (the kitchen, the bus stop, the
  principal's office, the roof). The first shot in a place is wider so we see where we are.
- Places are small and full: props the story uses, a sign that names the place, 2–6 extras frozen in poses.
- The last line often returns to the first place (the video loops).
- Never two places that look the same. A different room kind, a different wall colour, or outside.

## 6. Things carry the story
- "X happened to an object" → an insert shot of the object alone, 0.6–1.5 s (`d.allowEmpty()`).
- The punch word of a comeback → a literal insert that proves it (`d.insert('clock' | 'phone' | 'note' | 'sign')`).
- A silent character "speaks" with a held sign. Phone calls, test papers and name tags are cards.
- Every thing a line names is in the picture when it is named.

## 7. Effects come from the words, only when the words call for them
| Words | Effect |
|---|---|
| something appears or transforms | `d.appear` / `d.vanish` (a cloud, then it is there) |
| hit, slap, crash, "Boom!" | `d.knock` + `d.shake` (dust and debris come by themselves) |
| jumped, fell, flew | `d.jump` / `d.fall` (a real arc, dust on landing) |
| ran, chased, walked off | `d.walkTo` / `d.walk` (the body really goes there) |
| music, singing | `d.burst('notes')` |
| magic, love, a compliment | `d.burst('sparkle')` |
| a party, a win | `d.burst('confetti')` |
| drove, braked | `d.drive` |
No effect on a line that doesn't have an event.

## 8. The script shape that works (family comedy)
1. **Premise in the first second**: the title, restated. "My brother can't feel pain."
2. **Two or three quick proofs**: [ordinary action] → [the object suffers instead].
3. **Three to six encounters that escalate** (by scale, by authority, or by count): setup → the premise hits → a
   reaction → the narrator's one-line roast.
4. **Sound lines** on impacts, one word each: "Crack!" "Boom!"
5. **The twist**: the premise used one last time, or the strongest one loses to something ordinary. End on it.
About half the words are quoted speech. Sentences of 3–10 words.

## 9. Before you call a shot plan done, check it against this
- Does every shot answer "what is happening?" with a verb that can be seen?
- Is there a new place every 2–4 lines, and do the places look different?
- Are close-ups kept for shock, fear and defeat, and is the default medium?
- Does each list of three get three shots that tighten?
- Does the punchline get the longest hold and its own proof (an insert, a sign, a reaction)?
- Could someone follow the story with the sound off?

## 10. Long videos (45 s and more) and series
Measured on a 70-second "In this town" story (59 shots, a 7-place mystery that ends on "Part 2"):
- **The pace never sags in the middle:** about 10 cuts every 10 seconds from the first second to about 50 s.
- **A new place about every 10 seconds** (street, track, wedding hall, laundromat, alley, tunnel, back to the track).
- **The ending slows down on purpose:** the last 15–20 s have fewer, longer shots, and the reveal is held 5–10 s.
- **Series hook:** a title card for the first 2–3 s (`d.title('THE FINISH LINE', 'PART 1')`) and an end card in the
  last 1.5 s (`d.end('PART 2', "FOLLOW SO YOU DON'T MISS IT")`). Put `"title"`, `"part"` and `"next"` in story.json and
  the scene generator adds them.
- **Cards carry facts:** a name tag when someone is introduced (`d.tag(c, 'MRS. PIKE', 'since 1994')`, or `"tag":
  "MRS. PIKE | since 1994"` on the cast entry), glowing labels for times and counts (`d.label('EVERY NIGHT AT',
  '11:58')`, `d.label('PILES', '212')`), and an insert of the thing that proves the story (a plaque, a number).
- **Lit night is fine for a mystery:** streetlights, warm windows, a sunset. Never a flat dark picture.

## 11. Characters that look real
- Every character looks like the OG channel's cast: classic pale peach skin (the engine sets it), solid-colour clothes
  (black tees, pastel sweaters, jeans; never plaid), a hat or glasses when it fits, one colour nobody else wears.
  Use the cast presets; don't pick skin tones by hand. Use the cast presets (`kid`, `grandma`, `teacher`, `bully`, `janitor`...) and their `wear`.
- The mysterious lead gets one strange detail everyone notices (pale skin, no shadow, a red cap) and keeps it in every shot.
- Crowds: 10–20 extras in a line or on a street (`someone(seed)`), frozen in poses, for "everyone in town" lines.

## 12. The OG channel's method (measured on 4 of its videos, 0.9–3.3 million views)
**Script**
- Line 1 is the whole premise, said like a fact: "Everyone knows my dad, the biggest man in the world." / "A Karen moved in behind our house."
- A cast that comes back every video, each with one fixed habit: the giant silent dad who only holds up signs, the mom
  with the slipper everyone fears, the deadpan narrator kid ("I said, 'Ma'am, it's a house, not a chair.'").
- The sign IS the joke: the line says "Dad held up a sign." and the next shot is the sign ("WHO EATS 5?", "OKAY", "THE END").
- Lists of three that escalate, one shot each: "Behind his ear, under his chin, in his shoe. Nothing." "His sandwich. Then
  his tray. Then the whole lunch tank."
- An authority (teacher, Karen, gangster) pushes, the narrator answers in one calm line, the consequence goes absurd and
  physical (Dad carries the house to the beach; Dad goes to school and sits on the floor).
- The ending pays off the premise once more, then a "Comment …" question (yes/no, "part two", "robot").
- Sentences of 2–8 words, about 4 words a second, no line longer than one breath.

**Scene planning**
- The story travels: a new place every 5–8 s (yard → doorstep → road → beach → living room → bathroom → night).
- Conversations are shot over the listener's shoulder (`ots`), reactions get their own 0.5 s shot.
- Props and signs carry the facts on screen: a whiteboard sum, a calculator, a clock, a thought bubble, a battery icon.
- Rooms are full: classmates at desks, people in the hall, extras frozen in reactions.

**Camera** (all four videos measured with feature tracking)
- One cut every 0.8–1.0 s, and it stays there: the 5-minute video averages 0.9–1.2 s in every 30 s, longest shot 2.7 s.
- Nearly every shot moves: zoom in ~4–6 % (about 1 in 10 punches in 15 %+, 1 in 10 pulls out), a small pan whose
  direction flips between shots, roll of 2–9° on about a third of shots. Smooth, never shaky. The engine does this by itself.

**Look**: bright clean daylight, white furniture, lilac / white / blue walls, checker or tiled floors, sharp everywhere.

## 12. The OG channel (measured on four of its videos, 1-3 million views each)
**Camera (the engine does this by itself, keep it):** almost every shot creeps in 3-10 % and eases out, about one in ten
punches in hard on the payoff, one in ten pulls out; a third of the shots sit on a slight Dutch tilt; pans are small and
flip direction. `d.noDrift()` only for a deliberate locked shot.
**Angles:** every conversation gets over-the-shoulder shots (`"frame": "ots"`, `who: [speaker, listener]`), the power
character a low angle, papers and screens a top-down or an insert, reactions a close-up.
**Scene planning:** the story travels, a new place every 5-8 s (the line says where: the hallway, the classroom, the
corner, the cafeteria). Every place is full: extras, the props the line names, a sign that names the place.
**Script shape:**
- Line 1 restates the title as the premise ("My brother can't feel pain, so now everyone thinks he's a robot.").
- Recurring characters with fixed traits (the silent giant who only answers with held signs, the tiny mum everyone fears,
  the brother who eats anything). Give your own family a few traits and keep them in every video of the series.
- Literal absurd logic: take a question or a rule literally and push it to the extreme, one step per line.
- Dialogue: "I said, 'Ma'am, ...'" / "She said, '...'" / "Dad held up a sign. [the sign's words]".
- Lists of three that escalate; one-word sound lines.
- A twist that flips the premise, then a comment line that asks something ("Comment ... if ...", "Does he deserve this?").
**Long videos (3-5 min):** the cut rate never drops (26-34 shots in every 30 s, none over 2.7 s). Shape: a 10-second hook
(who the hero is + a mystery) → a frame story in the present → a flashback where the hero is the opposite of now → meets
the goal, fails once → stakes rise → a montage with counts (day 1, day 10, day 100) → return and win with a callback →
a new obstacle that escalates by days or places → the ending back in the present → a cliffhanger and "Comment part two".
Callbacks (the same sign, the same prop) tie it together.

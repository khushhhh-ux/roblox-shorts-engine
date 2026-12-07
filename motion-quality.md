# Connected arm and hand motion

User feedback, 2026-12-05: the last video's moving hands travel too far from the body. Apply improvements to future productions and the reusable template. The accepted Drawing Town export remains unchanged.

## Production rules

- Keep the shoulder, real arm/hand, grip and prop visibly connected throughout anticipation, action and settle. Check motion, not just one held pose.
- Use one owner and a stable working hand for a held action. Do not move the prop alone to clear the face; adjust the pose, blocking, camera or prop scale while preserving the grip.
- Prefer restrained task-specific motion and readable settles. A writing action needs a connected grip/nib trajectory; the existing whole-arm `scribble` loop is not proof of writing contact.
- Preserve supplied character designs, resting proportions and intended gesture angles. Keep collision checks active.
- Review a short encoded sample before a full production. Compare matching stills and encoded frames; check contact position and orientation, framing, late corrections, and arbitrary-time seeking.
- A deliberate hand-only insert must keep the cropped sleeve's open end outside the frame for its entire path. An independent imitation hand/sleeve on a pencil does not connect it to an actor.
- Check both sides of every movement cue. Changing a route phase must not instantly replace root heading, hand position or the whole pose. Use absolute-time anticipation, a stepping turn, acceleration, braking and a readable settle; frame-history interpolation cannot establish deterministic seeking.
- Verify horizontal stance contact as well as floor height. A sole touching y=0 can still slide along the ground. Inspect an identifiable material point or sole corner during support, and check that the swing foot visibly lifts while the body travels.
- Keep contact only for the task's actual interval. Show the hand leave a radio control or lever after the task, then allow a restrained reaction. Stable broken props and a settled control do not require the actor's whole body to freeze.
- Keep a full-body action view through at least one complete step and landing before cutting to a detail. Review the motion with matched timing, cast, camera and lighting when comparing a revision.

## Implemented template changes

`Classic.pose()` uses a tighter outward shoulder fit instead of the former `0.56 * armWidth * abs(sin(out))` translation. For Classic bodies without the separate-hand rounding flag, the calculation accounts for the 0.12-stud rounded upper corner. It preserves rest width, arm angles, existing smoothing and the collision checker. This is an adaptive fitted shoulder position, not a fixed shoulder pivot or a new skeleton.

The prior inward/cross-body clearance is retained. Removing it caused an existing near-cut smoothing regression through collision correction; the compatibility branch restores that behavior. A proper contact-aware reach solver remains separate work.

All Classic characters expose `character.grips.L` and `.R`. On normal bodies a socket is a child of the actual arm mesh, at arm-local `[0, -0.85, 0]`, corresponding to the block fist. Separate-hand variants parent the socket to the actual tilted hand mesh.

The public `attachToGrip(character, prop, { side, point, rotation })` helper is available from `lib/blocky/index.js`:

- `side` is an explicit `L` or `R`, default `R`, and stays selected until explicitly changed.
- `point` is the prop-local grip point before the prop's scale and rotation; default `[0, 0, 0]`.
- Optional `rotation` contains three radians relative to the socket. Without it, the prop's existing local rotation is retained. Local prop scale is retained.
- Native parenting makes the prop follow later arm smoothing, torso movement, root turns and collision corrections, including orientation.
- Props must use automatic local and world transforms. Manual-matrix objects and hierarchy cycles are rejected before mutation.
- To release while preserving its current world transform, update world matrices, call the destination parent's native `attach(prop)`, and set `prop.userData.carried = false` when it should become an ordinary scene object. Nonuniformly scaled ancestor chains can introduce shear; prefer uniform character/root scale.

The helper is opt-in. It does not migrate `director.js`, `direct.js`, `wear()`, arbitrary imported animations, or custom production components automatically.

## Evidence and limits

The isolated preview is `../motion-preview/comparison.html`; the 10-second silent clip is `../motion-preview/out/shoulder-motion.mp4`. It uses the original supplied Sol look, matching before/after arm sweeps and waves, and a real hand-parented pencil. Images/video were made only with the skill's normal `render.mjs`.

- 300 frames passed the unchanged collision preflight; the renderer reported no flicker.
- Actual benchmark update checks compare all 300 sequential frames with a permutation of 300 arbitrary seeks. Transforms and paired camera settings match; grip-point error stays below `1e-15` studs.
- Existing acting, seeking, smoothing and camera regressions pass alongside the focused shoulder/socket/helper tests.
- Independent actual-triangle checks on the normal body found the largest sampled surface gap is the existing approximately 0.005-stud resting seam. Surface intersection under the deliberate contact inset is not by itself a penetration-quality certification; retain collision and visual checks.
- Tapered/separate-hand body variants use a conservative box envelope because their large rounding conflicts with the current box-based collision check. Reduced separation does not guarantee exact surface contact for those variants.
- Existing automatic prop attachment paths, the rigid-arm reach solver, and Drawing Town's custom floating pencil sleeves remain unchanged. Do not describe them as fixed by the explicit socket helper.
- The benchmark is a motion diagnostic, not a story or audio-quality test. It intentionally holds fixed camera views and has documented plan/pacing warnings. There is no narration, music or voice generation.

Measurements, encoded-frame comparisons, verification scripts, geometry evidence and the accepted export hash are retained under `../motion-work/`.

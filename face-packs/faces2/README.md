# faces2 optional expression assets

This is a private, user-supplied add-on archive, preserved byte-for-byte as `faces2-source.zip`.

- SHA-256: `c1f4a1666e67f06fc4ae94e7ffa5f912570c3642e5ddeca66c2507a05281475f`
- Archive contains transparent 1024×1024 RGBA PNG artwork in `E_*`, `M_*`, and `S_*` groups.
- No README, license, or attribution statement was present in the supplied archive. Keep this copy local and do not redistribute it; verify the asset owner's permission and credit before any external sharing.

## Compatibility notes

The installed face renderer expects named eye/mouth pieces in `faces/catalog.json` (or composed expressions in `faces/pack.json`) and maps talking mouths through four viseme states. This archive is not a drop-in replacement:

- `E_*` and `M_*` are candidate eye/brow and mouth layers. Their transparent artwork sits lower on the canvas than the installed components and needs measured alignment before use.
- `M_*` speaking shapes need an explicit mapping to the renderer's closed/open/wide/round states.
- `S_*` are composed expressions; they are useful as visual references or static overlays but should not be used as a talking face without a compatible mouth replacement.
- Keep the existing face pack and its code intact. Integrate this add-on through a separate manifest/catalog and validate a neutral face, blink, fear expression, and speech on light and dark skin before using it in a rendered scene.

The original ZIP is retained unchanged. Project-specific aligned copies and mappings belong in that isolated video's local `faces/` directory, not in the shared live runtime.

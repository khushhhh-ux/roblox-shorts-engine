// Pure grade resolution shared by the GPU renderer and maintenance checks.
// Existing stories retain their previous baselines unless they opt into clean-daylight.
export function resolveColorGrade(style = {}, natural = false, overrides = {}) {
  const clean = !natural && style.grade === 'clean-daylight';
  const warmth = style.warmth ?? 0;
  const white = overrides.wb ?? (natural || clean ? [1, 1, 1] : [0.97, 1, 1.04]);
  return {
    profile: natural ? 'natural' : clean ? 'clean-daylight' : 'legacy',
    sat: (overrides.sat ?? (clean ? 1 : natural ? 1.04 : 0.94)) * (style.saturation ?? 1),
    lift: overrides.lift ?? (clean ? 1 : natural ? 0.98 : 0.95),
    contrast: (overrides.contrast ?? (clean ? 1 : natural ? 1.08 : 1.1)) * (style.contrast ?? 1),
    wb: [white[0] * (1 + 0.07 * warmth), white[1] * (1 + 0.015 * warmth), white[2] * (1 - 0.08 * warmth)],
  };
}

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

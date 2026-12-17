/**
 * Collision-free ids. The prototype used `${prefix}-${Date.now()}`, which
 * collides when two records are created in the same millisecond.
 */
let counter = 0;

export function createId(prefix: string): string {
  counter = (counter + 1) % 1_000_000;
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}-${random}`;
}

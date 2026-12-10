/** Escapes user input so it can be used safely inside a RegExp (prevents ReDoS / invalid patterns). */
export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').slice(0, 100);
}

export function containsRegex(value) {
  return new RegExp(escapeRegex(value), 'i');
}

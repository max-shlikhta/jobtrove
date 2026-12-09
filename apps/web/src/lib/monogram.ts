const TILE_COUNT = 12;

// Two letters and a steady gradient for a company, so it is recognised on the board at a glance.
export const monogram = (name: string) => {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const letters =
    words.length >= 2
      ? `${words[0]?.[0] ?? ''}${words[1]?.[0] ?? ''}`
      : (words[0] ?? '?').slice(0, 2);
  let hash = 7;

  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) % 1_000_003;
  }

  return { letters: letters.toUpperCase(), tint: `tile-${String(hash % TILE_COUNT)}` };
};

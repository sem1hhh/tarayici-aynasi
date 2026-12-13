export type Variants<T> = readonly [T, T, T, T, ...T[]];

const pageSeed = Math.floor(Math.random() * 2 ** 32);

/** Bir sayfa açık kaldığı sürece aynı durum aynı üslubu kullanır. */
export function choose<T>(key: string, variants: Variants<T>): T {
  let hash = pageSeed;
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 0x01000193);
  return variants[Math.floor(((hash >>> 0) / 2 ** 32) * variants.length)];
}

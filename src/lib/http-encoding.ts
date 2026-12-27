export function encodings(value: string | undefined, available: boolean) {
  const weights = new Map<string, number>();
  for (const part of value?.toLowerCase().split(',') ?? []) {
    const [name, quality] = part.trim().split(/\s*;\s*q\s*=\s*/);
    const weight = quality === undefined ? 1 : Number(quality);
    weights.set(name, weight >= 0 && weight <= 1 ? weight : 0);
  }
  const br = available ? weights.get('br') ?? weights.get('*') ?? 0 : 0;
  const raw = weights.get('identity') ?? (weights.get('*') === 0 ? 0 : 1);
  return { br: br > 0 && br >= raw, raw: raw > 0 };
}

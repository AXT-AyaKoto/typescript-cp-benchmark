// Deterministic worst-case generator for AtCoder abc444_e (Sparse Range)
// N = 400,000, D = 100,000, values designed to keep sliding window large and trigger frequent set ops

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
  };
}

function main(): void {
  const N = 400_000;
  const D = 100_000;
  const MAX_VAL = 1_000_000_000;
  const rng = createRng(20260444);

  const chunks: string[] = [`${N} ${D}\n`];
  const parts: string[] = [];

  for (let i = 0; i < N; i++) {
    // Spread across [0, 10^9] with occasional clustered values so window grows large before shrinking
    const base = (i % 4096) * 200_000 + (rng() % 150_000);
    const val = (base % MAX_VAL) + 1;
    parts.push(`${val}`);
    if (parts.length >= 8192) {
      chunks.push(parts.join(" ") + (i === N - 1 ? "\n" : " "));
      parts.length = 0;
    }
  }
  if (parts.length > 0) {
    chunks.push(parts.join(" ") + "\n");
  }

  process.stdout.write(chunks.join(""));
}

main();

// Deterministic worst-case generator for AtCoder abc457_d (Raise Minimum)
// N = 200,000, K = 10^18, A_i up to 10^18 forcing 64-bit BigInt binary search

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
  };
}

function nextBig60(rng: () => number): bigint {
  const hi = BigInt(rng() & 0x0fffffff);
  const lo = BigInt(rng());
  const raw = (hi << 32n) | lo;
  return (raw % 1_000_000_000_000_000_000n) + 1n;
}

function main(): void {
  const N = 200_000;
  const K = 1_000_000_000_000_000_000n;
  const rng = createRng(20260457);

  const chunks: string[] = [`${N} ${K}\n`];
  const parts: string[] = [];

  for (let i = 0; i < N; i++) {
    parts.push(`${nextBig60(rng)}`);
    if (parts.length >= 4096) {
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

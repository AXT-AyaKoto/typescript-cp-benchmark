// Deterministic worst-case generator for AtCoder abc438_e (Heavy Buckets)
// N = 200,000, Q = 200,000, T_j up to 10^9 (functional graph doubling)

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
  const N = 200_000;
  const Q = 200_000;
  const rng = createRng(20260438);

  const chunks: string[] = [`${N} ${Q}\n`];
  const parts: string[] = [];

  for (let i = 1; i <= N; i++) {
    const a = (rng() % N) + 1;
    parts.push(`${a}`);
    if (parts.length >= 8192) {
      chunks.push(parts.join(" ") + (i === N ? "\n" : " "));
      parts.length = 0;
    }
  }
  if (parts.length > 0) {
    chunks.push(parts.join(" ") + "\n");
    parts.length = 0;
  }

  for (let j = 0; j < Q; j++) {
    const t = (rng() % 1_000_000_000) + 1;
    const b = (rng() % N) + 1;
    parts.push(`${t} ${b}\n`);
    if (parts.length >= 4096) {
      chunks.push(parts.join(""));
      parts.length = 0;
    }
  }
  if (parts.length > 0) {
    chunks.push(parts.join(""));
  }

  process.stdout.write(chunks.join(""));
}

main();

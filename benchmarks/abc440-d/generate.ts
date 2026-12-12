// Deterministic worst-case generator for AtCoder abc440_d (Forbidden List 2)
// N = 300,000, Q = 200,000, clustered forbidden numbers + queries forcing deep binary search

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
  const N = 300_000;
  const Q = 200_000;
  const rng = createRng(20260440);

  // Build dense clusters of forbidden numbers mixed with spread values, then shuffle
  const a = new Int32Array(N);
  let idx = 0;
  let cur = 1;
  while (idx < N) {
    const clusterLen = Math.min(N - idx, 50 + (rng() % 200));
    for (let k = 0; k < clusterLen; k++) {
      a[idx++] = cur + k;
    }
    cur += clusterLen + 1 + (rng() % 1000);
  }
  for (let i = N - 1; i > 0; i--) {
    const j = rng() % (i + 1);
    const tmp = a[i];
    a[i] = a[j];
    a[j] = tmp;
  }

  const chunks: string[] = [`${N} ${Q}\n`];
  const parts: string[] = [];
  for (let i = 0; i < N; i++) {
    parts.push(`${a[i]}`);
    if (parts.length >= 8192) {
      chunks.push(parts.join(" ") + (i === N - 1 ? "\n" : " "));
      parts.length = 0;
    }
  }
  if (parts.length > 0) {
    chunks.push(parts.join(" ") + "\n");
    parts.length = 0;
  }

  for (let i = 0; i < Q; i++) {
    const x = (rng() % cur) + 1;
    const y = (rng() % 1_000_000_000) + 1;
    parts.push(`${x} ${y}\n`);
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

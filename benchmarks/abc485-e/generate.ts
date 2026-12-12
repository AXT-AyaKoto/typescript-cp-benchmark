// Deterministic worst-case generator for AtCoder abc485_e (Colorful Route)
// N = 200,000 vertices, M = 400,000 directed colored roads (U_i V_i C_i)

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
  const M = 400_000;
  const COLORS = 1000;
  const rng = createRng(20260485);

  const chunks: string[] = [`${N} ${M}\n`];
  const parts: string[] = [];
  let edgeCount = 0;

  // Guaranteed alternating-color path 1 -> 2 -> ... -> N
  for (let u = 1; u < N; u++) {
    const c = (u & 1) + 1;
    parts.push(`${u} ${u + 1} ${c}\n`);
    edgeCount++;
    if (parts.length >= 4096) {
      chunks.push(parts.join(""));
      parts.length = 0;
    }
  }

  // Additional directed colored edges
  while (edgeCount < M) {
    const u = (rng() % N) + 1;
    let v = (rng() % N) + 1;
    if (u === v) {
      v = (v % N) + 1;
    }
    const c = (rng() % COLORS) + 1;
    parts.push(`${u} ${v} ${c}\n`);
    edgeCount++;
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

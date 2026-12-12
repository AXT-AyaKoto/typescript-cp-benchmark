// Deterministic worst-case generator for AtCoder abc448_d (Integer-duplicated Path)
// N = 200,000, deep tree (depth ~100,000) to stress recursive DFS call stack (ulimit -s)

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
  const rng = createRng(20260448);

  const chunks: string[] = [`${N}\n`];
  const parts: string[] = [];

  for (let i = 0; i < N; i++) {
    const a = (rng() % 50_000) + 1;
    parts.push(`${a}`);
    if (parts.length >= 8192) {
      chunks.push(parts.join(" ") + (i === N - 1 ? "\n" : " "));
      parts.length = 0;
    }
  }
  if (parts.length > 0) {
    chunks.push(parts.join(" ") + "\n");
    parts.length = 0;
  }

  // Long spine of 100,000 vertices + random branches to stress both recursion depth and Map ops
  const spineLen = 100_000;
  for (let v = 2; v <= N; v++) {
    const u = v <= spineLen ? v - 1 : (rng() % (v - 1)) + 1;
    parts.push(`${u} ${v}\n`);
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

// Deterministic generator for sample-io-heavy
// N = 500,000 pairs (a_i, b_i), Q = 50,000 range sum queries [l, r]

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
  const N = 500_000;
  const Q = 50_000;
  const rng = createRng(20251001);

  const chunks: string[] = [];
  let buffer = `${N} ${Q}\n`;

  for (let i = 0; i < N; i++) {
    const a = (rng() % 100_000_000) + 1;
    const b = (rng() % 100_000_000) + 1;
    buffer += `${a} ${b}\n`;
    if ((i & 4095) === 4095) {
      chunks.push(buffer);
      buffer = "";
    }
  }

  for (let j = 0; j < Q; j++) {
    let l = (rng() % N) + 1;
    let r = (rng() % N) + 1;
    if (l > r) {
      const tmp = l;
      l = r;
      r = tmp;
    }
    buffer += `${l} ${r}\n`;
    if ((j & 4095) === 4095) {
      chunks.push(buffer);
      buffer = "";
    }
  }

  if (buffer.length > 0) {
    chunks.push(buffer);
  }

  process.stdout.write(chunks.join(""));
}

main();

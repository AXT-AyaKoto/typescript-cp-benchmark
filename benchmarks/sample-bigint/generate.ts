// Deterministic generator for sample-bigint
// Q = 35,000 queries of (a_i, b_i, e_i) up to ~10^18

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
  return (hi << 32n) | lo | 1n;
}

function main(): void {
  const Q = 35_000;
  const rng = createRng(20251003);

  const chunks: string[] = [];
  let buffer = `${Q}\n`;

  for (let i = 0; i < Q; i++) {
    const a = nextBig60(rng);
    const b = nextBig60(rng);
    const e = nextBig60(rng);
    buffer += `${a} ${b} ${e}\n`;
    if ((i & 2047) === 2047) {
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

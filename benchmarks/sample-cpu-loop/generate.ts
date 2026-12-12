// Deterministic generator for sample-cpu-loop
// N = 200,000 integers, Q = 200,000 query values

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
  const rng = createRng(20251002);

  const chunks: string[] = [];
  let buffer = `${N} ${Q}\n`;

  for (let i = 0; i < N; i++) {
    const a = (rng() % 1_000_000_000) + 1;
    buffer += i + 1 === N ? `${a}\n` : `${a} `;
    if ((i & 4095) === 4095) {
      chunks.push(buffer);
      buffer = "";
    }
  }

  for (let j = 0; j < Q; j++) {
    const x = (rng() % 1_000_000_000) + 1;
    buffer += j + 1 === Q ? `${x}\n` : `${x} `;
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

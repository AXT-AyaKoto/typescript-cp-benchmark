// Deterministic generator for AtCoder practice2_f (Convolution)
// N = 200,000, M = 200,000, a_i, b_i in [0, 998244352]

const MOD = 998244353;

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
  };
}

function appendArrayLines(rng: () => number, len: number, chunks: string[]): void {
  const parts: number[] = [];
  for (let i = 0; i < len; i++) {
    parts.push(rng() % MOD);
    if (parts.length >= 8192) {
      chunks.push(parts.join(" ") + (i === len - 1 ? "\n" : " "));
      parts.length = 0;
    }
  }
  if (parts.length > 0) {
    chunks.push(parts.join(" ") + "\n");
  }
}

function main(): void {
  const N = 200_000;
  const M = 200_000;
  const rng = createRng(20251006);

  const chunks: string[] = [`${N} ${M}\n`];
  appendArrayLines(rng, N, chunks);
  appendArrayLines(rng, M, chunks);

  process.stdout.write(chunks.join(""));
}

main();

// Deterministic worst-case generator for ACL Practice Contest K (Range Affine Range Sum)
// N = 500,000, Q = 500,000, 0 <= a_i < 998244353
// Queries: ~50% "0 l r b c" (range affine), ~50% "1 l r" (range sum), biased toward wide intervals.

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

function main(): void {
  const N = 500_000;
  const Q = 500_000;
  const rng = createRng(20260011);

  const chunks: string[] = [`${N} ${Q}\n`];
  const parts: string[] = [];

  for (let i = 0; i < N; i++) {
    parts.push(`${rng() % MOD}`);
    if (parts.length >= 8192) {
      chunks.push(parts.join(" ") + (i === N - 1 ? "\n" : " "));
      parts.length = 0;
    }
  }
  if (parts.length > 0) {
    chunks.push(parts.join(" ") + "\n");
    parts.length = 0;
  }

  for (let q = 0; q < Q; q++) {
    const kind = rng() & 1;
    // Bias toward wide intervals to maximize lazy propagation work
    let l: number;
    let r: number;
    if ((rng() % 4) !== 0) {
      l = rng() % (N >>> 1);
      r = N - (rng() % (N >>> 1));
      if (l >= r) {
        l = 0;
        r = N;
      }
    } else {
      l = rng() % N;
      r = rng() % N;
      if (l > r) {
        const tmp = l;
        l = r;
        r = tmp;
      }
      r++;
    }

    if (kind === 0) {
      const b = (rng() % (MOD - 1)) + 1;
      const c = rng() % MOD;
      parts.push(`0 ${l} ${r} ${b} ${c}\n`);
    } else {
      parts.push(`1 ${l} ${r}\n`);
    }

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

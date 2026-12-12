// Deterministic worst-case generator for Yosupo Judge (Dynamic Sequence Range Affine Range Sum)
// N = 500,000, Q = 500,000, 0 <= a_i < 998244353
// Tracks curLen across all 5 query types so every query is strictly in-bounds and curLen stays near 500,000.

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
  const rng = createRng(20260022);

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

  let curLen = N;
  for (let q = 0; q < Q; q++) {
    let kind = rng() % 5;
    if (curLen <= 1000 && kind === 1) {
      kind = 0;
    } else if (curLen >= 550_000 && kind === 0) {
      kind = 1;
    }

    if (kind === 0) {
      // 0 i x: insert at 0 <= i <= curLen
      const i = rng() % (curLen + 1);
      const x = rng() % MOD;
      parts.push(`0 ${i} ${x}\n`);
      curLen++;
    } else if (kind === 1) {
      // 1 i: erase at 0 <= i < curLen
      const i = rng() % curLen;
      parts.push(`1 ${i}\n`);
      curLen--;
    } else {
      // 2 l r (reverse), 3 l r b c (affine), 4 l r (sum): 0 <= l < r <= curLen
      let l: number;
      let r: number;
      if ((rng() % 4) !== 0 && curLen >= 4) {
        l = rng() % (curLen >>> 1);
        r = curLen - (rng() % (curLen >>> 1));
        if (l >= r) {
          l = 0;
          r = curLen;
        }
      } else {
        l = rng() % curLen;
        r = rng() % curLen;
        if (l > r) {
          const tmp = l;
          l = r;
          r = tmp;
        }
        r++;
      }

      if (kind === 2) {
        parts.push(`2 ${l} ${r}\n`);
      } else if (kind === 3) {
        const b = (rng() % (MOD - 1)) + 1;
        const c = rng() % MOD;
        parts.push(`3 ${l} ${r} ${b} ${c}\n`);
      } else {
        parts.push(`4 ${l} ${r}\n`);
      }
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

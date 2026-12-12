// Deterministic generator for sample-libs
// N = 20,000 vertices, M = 40,000 weighted edges, Q = 10,000 Fenwick queries, K = 2,000 math/map items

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
  const N = 20_000;
  const M = 40_000;
  const Q = 10_000;
  const K = 2_000;
  const rng = createRng(20251005);

  const chunks: string[] = [];
  let buffer = `${N} ${M} ${Q} ${K}\n`;
  let edgeCount = 0;

  // Spanning tree for connectivity
  for (let v = 1; v < N; v++) {
    const u = rng() % v;
    const w = (rng() % 1000) + 1;
    buffer += `${u} ${v} ${w}\n`;
    edgeCount++;
    if ((edgeCount & 4095) === 4095) {
      chunks.push(buffer);
      buffer = "";
    }
  }

  // Remaining random edges
  while (edgeCount < M) {
    const u = rng() % N;
    let v = rng() % N;
    if (u === v) {
      v = (v + 1) % N;
    }
    const w = (rng() % 1000) + 1;
    buffer += `${u} ${v} ${w}\n`;
    edgeCount++;
    if ((edgeCount & 4095) === 4095) {
      chunks.push(buffer);
      buffer = "";
    }
  }

  // Fenwick tree queries: type 1 (add idx val) or type 2 (sum l r inclusive)
  for (let i = 0; i < Q; i++) {
    const type = (rng() % 2) + 1;
    if (type === 1) {
      const idx = rng() % N;
      const val = (rng() % 100_000) + 1;
      buffer += `1 ${idx} ${val}\n`;
    } else {
      let l = rng() % N;
      let r = rng() % N;
      if (l > r) {
        const tmp = l;
        l = r;
        r = tmp;
      }
      buffer += `2 ${l} ${r}\n`;
    }
    if ((i & 4095) === 4095) {
      chunks.push(buffer);
      buffer = "";
    }
  }

  // K pairs (a, b) for mathjs / lodash / tstl / immutable / data-structure-typed
  for (let i = 0; i < K; i++) {
    const a = (rng() % 50_000) + 1;
    const b = (rng() % 50_000) + 1;
    buffer += `${a} ${b}\n`;
  }

  if (buffer.length > 0) {
    chunks.push(buffer);
  }

  process.stdout.write(chunks.join(""));
}

main();

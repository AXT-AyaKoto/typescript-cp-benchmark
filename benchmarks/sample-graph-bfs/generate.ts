// Deterministic generator for sample-graph-bfs
// N = 200,000 vertices, M = 400,000 undirected edges (connected sparse graph)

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
  const rng = createRng(20251004);

  const chunks: string[] = [];
  let buffer = `${N} ${M}\n`;
  let edgeCount = 0;

  // Spanning tree (N - 1 edges) to guarantee connectivity
  for (let v = 2; v <= N; v++) {
    const u = (rng() % (v - 1)) + 1;
    buffer += `${u} ${v}\n`;
    edgeCount++;
    if ((edgeCount & 4095) === 4095) {
      chunks.push(buffer);
      buffer = "";
    }
  }

  // Additional random edges up to M
  while (edgeCount < M) {
    const u = (rng() % N) + 1;
    let v = (rng() % N) + 1;
    if (u === v) {
      v = (v % N) + 1;
    }
    buffer += `${u} ${v}\n`;
    edgeCount++;
    if ((edgeCount & 4095) === 4095) {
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

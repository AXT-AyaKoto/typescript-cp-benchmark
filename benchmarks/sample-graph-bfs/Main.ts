import { readFileSync } from "node:fs";

function Main(inputText: string): void {
  const len = inputText.length;
  let pos = 0;

  function nextInt(): number {
    while (pos < len && inputText.charCodeAt(pos) <= 32) {
      pos++;
    }
    let res = 0;
    while (pos < len) {
      const code = inputText.charCodeAt(pos);
      if (code <= 32) break;
      res = res * 10 + (code - 48);
      pos++;
    }
    return res;
  }

  const N = nextInt();
  const M = nextInt();

  // Adjacency list allocation (stresses object/array allocation & GC)
  const adj: number[][] = new Array(N + 1);
  for (let i = 0; i <= N; i++) {
    adj[i] = [];
  }

  for (let i = 0; i < M; i++) {
    const u = nextInt();
    const v = nextInt();
    adj[u].push(v);
    adj[v].push(u);
  }

  const dist = new Int32Array(N + 1);
  const queue = new Int32Array(N);
  const MOD = 1_000_000_007;
  const sources = [1, (N >> 1) + 1, N];

  for (let sIdx = 0; sIdx < sources.length; sIdx++) {
    const src = sources[sIdx];
    dist.fill(-1);
    dist[src] = 0;

    let head = 0;
    let tail = 0;
    queue[tail++] = src;

    while (head < tail) {
      const u = queue[head++];
      const nextDist = dist[u] + 1;
      const neighbors = adj[u];
      for (let i = 0; i < neighbors.length; i++) {
        const v = neighbors[i];
        if (dist[v] === -1) {
          dist[v] = nextDist;
          queue[tail++] = v;
        }
      }
    }

    let reachable = 0;
    let distSum = 0;
    let maxDist = 0;
    let distHash = 0;

    for (let v = 1; v <= N; v++) {
      const d = dist[v];
      if (d !== -1) {
        reachable++;
        distSum += d;
        if (d > maxDist) maxDist = d;
      }
      distHash = (distHash * 31 + (d + 1)) % MOD;
    }

    console.log(`${reachable} ${distSum} ${maxDist} ${distHash}`);
  }
}

Main(readFileSync("/dev/stdin", "utf8"));

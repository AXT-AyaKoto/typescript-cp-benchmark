import { readFileSync } from "node:fs";
import { BinaryHeap, DisjointSet } from "@ayaexptech/arcane";
import { FenwickTree } from "ac-library-js";
import { Heap } from "data-structure-typed";
import { Map as ImmutableMap } from "immutable";
import _ from "lodash";
import { gcd, lcm } from "mathjs";
import { TreeMap } from "tstl";

const MOD = 1_000_000_007;

interface Edge {
  u: number;
  v: number;
  w: number;
}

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
  const Q = nextInt();
  const K = nextInt();

  const edges: Edge[] = new Array(M);
  const adj: Array<Array<[number, number]>> = new Array(N);
  for (let i = 0; i < N; i++) {
    adj[i] = [];
  }

  for (let i = 0; i < M; i++) {
    const u = nextInt();
    const v = nextInt();
    const w = nextInt();
    edges[i] = { u, v, w };
    adj[u].push([v, w]);
    adj[v].push([u, w]);
  }

  // 1. @ayaexptech/arcane: DisjointSet (Kruskal MST) + BinaryHeap (Dijkstra)
  const sortedEdges = edges.slice().sort((a: Edge, b: Edge): number => a.w - b.w);
  const dsu = new DisjointSet(N);
  let mstWeight = 0;
  let mstEdges = 0;
  for (let i = 0; i < M; i++) {
    const e = sortedEdges[i];
    if (!dsu.connected(e.u, e.v)) {
      dsu.union(e.u, e.v);
      mstWeight += e.w;
      mstEdges++;
    }
  }

  const INF = 1e15;
  const dist = new Float64Array(N);
  dist.fill(INF);
  dist[0] = 0;
  const dijkHeap = new BinaryHeap<[number, number]>((a: [number, number], b: [number, number]): number => a[0] - b[0]);
  dijkHeap.push([0, 0]);

  while (true) {
    const top = dijkHeap.pop();
    if (top === undefined) break;
    const d = top[0];
    const u = top[1];
    if (d > dist[u]) continue;
    const neighbors = adj[u];
    for (let i = 0; i < neighbors.length; i++) {
      const nxt = neighbors[i];
      const v = nxt[0];
      const nd = d + nxt[1];
      if (nd < dist[v]) {
        dist[v] = nd;
        dijkHeap.push([nd, v]);
      }
    }
  }

  let dijkChecksum = 0;
  for (let i = 0; i < N; i++) {
    dijkChecksum = (dijkChecksum + (dist[i] % MOD)) % MOD;
  }

  // 2. ac-library-js: FenwickTree
  const fw = new FenwickTree(Number, N);
  let fwChecksum = 0;
  for (let i = 0; i < Q; i++) {
    const type = nextInt();
    if (type === 1) {
      const idx = nextInt();
      const val = nextInt();
      fw.add(idx, val);
    } else {
      const l = nextInt();
      const r = nextInt();
      const s = fw.sum(l, r + 1) % MOD;
      fwChecksum = (fwChecksum * 31 + s) % MOD;
    }
  }

  // 3. data-structure-typed (Heap), tstl (TreeMap), immutable (Map), lodash, mathjs
  const dstHeap = new Heap<number>([], {
    comparator: (a: number, b: number): number => a - b,
  });
  const tstlMap = new TreeMap<number, number>();
  let immMap = ImmutableMap<number, number>();
  const keys: number[] = new Array(K);
  let mathChecksum = 0;

  for (let i = 0; i < K; i++) {
    const a = nextInt();
    const b = nextInt();
    keys[i] = a % 500;
    dstHeap.add(a + b);

    const prevT = tstlMap.has(keys[i]) ? (tstlMap.get(keys[i]) ?? 0) : 0;
    tstlMap.set(keys[i], (prevT + b) % MOD);

    const prevI = immMap.get(keys[i], 0);
    immMap = immMap.set(keys[i], (prevI + b) % MOD);

    const g = gcd(a, b);
    const l = lcm(a, b) % MOD;
    mathChecksum = (mathChecksum + g + l) % MOD;
  }

  let heapChecksum = 0;
  let step = 1;
  while (dstHeap.size > 0) {
    const v = dstHeap.poll();
    if (v !== undefined) {
      heapChecksum = (heapChecksum + ((v * step) % MOD)) % MOD;
      step++;
    }
  }

  const uniqueKeys = _.uniq(keys);
  const keySum = _.sum(uniqueKeys);
  let mapChecksum = 0;
  for (let i = 0; i < uniqueKeys.length; i++) {
    const k = uniqueKeys[i];
    const vt = tstlMap.get(k) ?? 0;
    const vi = immMap.get(k, 0);
    if (vt !== vi) {
      throw new Error(`Map mismatch at key ${k}: ${vt} vs ${vi}`);
    }
    mapChecksum = (mapChecksum + vt) % MOD;
  }

  console.log(`${mstEdges} ${mstWeight} ${dijkChecksum}`);
  console.log(`${fwChecksum}`);
  console.log(`${heapChecksum} ${mathChecksum}`);
  console.log(`${uniqueKeys.length} ${keySum} ${mapChecksum}`);
}

Main(readFileSync("/dev/stdin", "utf8"));

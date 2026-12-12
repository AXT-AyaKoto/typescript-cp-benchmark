import { readFileSync } from "node:fs";
import { LazySegmentTree, ModOpsFast } from "@ayaexptech/arcane";
import { InputScanner } from "../_shared/input-scanner.ts";

function Main(inputText: string): void {
  const scanner = new InputScanner(inputText);
  const [N, Q] = scanner.nums(2);
  const a = scanner.nums(N);
  const mod998 = new ModOpsFast(998244353);
  const lazySegTree = new LazySegmentTree<number, { b: number; c: number }>(
    0,
    (x, y) => mod998.add(x, y),
    (s, { b, c }, len) => mod998.mulAdd(s, b, len, c),
    { b: 1, c: 0 },
    (newF, oldF) => ({
      b: mod998.mulAdd(0, 0, oldF.b, newF.b),
      c: mod998.mulAdd(newF.b, oldF.c, 1, newF.c),
    }),
    N,
    a,
  );
  for (let q = 0; q < Q; q++) {
    const kind = scanner.num()!;
    const [l, r] = scanner.nums(2);
    if (kind === 0) {
      const [b, c] = scanner.nums(2);
      lazySegTree.apply(l, r, { b, c });
    } else {
      console.log(lazySegTree.query(l, r));
    }
  }
}

Main(readFileSync("/dev/stdin", "utf8"));

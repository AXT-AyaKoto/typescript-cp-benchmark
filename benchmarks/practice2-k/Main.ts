import { readFileSync } from "node:fs";
import { LazySegmentTree, ModOps } from "@ayaexptech/arcane";
import { InputScanner } from "../_shared/input-scanner.ts";

function Main(inputText: string): void {
  const scanner = new InputScanner(inputText);
  const [N, Q] = scanner.nums(2);
  const a = scanner.bigints(N);
  const mod998 = new ModOps(998244353n);
  const lazySegTree = new LazySegmentTree<bigint, { b: bigint; c: bigint }>(
    0n,
    (x, y) => mod998.add(x, y),
    (s, { b, c }, len) => mod998.add(mod998.mul(s, b), mod998.mul(BigInt(len), c)),
    { b: 1n, c: 0n },
    (newF, oldF) => ({
      b: mod998.mul(oldF.b, newF.b),
      c: mod998.add(mod998.mul(newF.b, oldF.c), newF.c),
    }),
    N,
    a,
  );
  for (let q = 0; q < Q; q++) {
    const kind = scanner.num()!;
    const [l, r] = scanner.nums(2);
    if (kind === 0) {
      const [b, c] = scanner.bigints(2);
      lazySegTree.apply(l, r, { b, c });
    } else {
      console.log(lazySegTree.query(l, r).toString());
    }
  }
}

Main(readFileSync("/dev/stdin", "utf8"));

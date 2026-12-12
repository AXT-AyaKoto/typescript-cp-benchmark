import { readFileSync } from "node:fs";
import { LazyReversibleRBST, ModOpsFast } from "@ayaexptech/arcane";
import { InputScanner } from "../_shared/input-scanner.ts";

function Main(inputText: string): void {
  const scanner = new InputScanner(inputText);
  const [N, Q] = scanner.nums(2);
  const a = scanner.nums(N);
  const mod998 = new ModOpsFast(998244353);
  const rbst = new LazyReversibleRBST<number, { b: number; c: number }>(
    0,
    (x, y) => mod998.add(x, y),
    (s, { b, c }, len) => mod998.mulAdd(s, b, len, c),
    { b: 1, c: 0 },
    (newF, oldF) => ({
      b: mod998.mulAdd(0, 0, oldF.b, newF.b),
      c: mod998.mulAdd(newF.b, oldF.c, 1, newF.c),
    }),
    a,
  );
  for (let q = 0; q < Q; q++) {
    const kind = scanner.num()!;
    if (kind === 0) {
      const [i, x] = scanner.nums(2);
      rbst.insert(i, x);
    } else if (kind === 1) {
      const i = scanner.num()!;
      rbst.delete(i);
    } else if (kind === 2) {
      const [l, r] = scanner.nums(2);
      rbst.reverse(l, r);
    } else if (kind === 3) {
      const [l, r, b, c] = scanner.nums(4);
      rbst.apply(l, r, { b, c });
    } else {
      const [l, r] = scanner.nums(2);
      console.log(rbst.query(l, r));
    }
  }
}

Main(readFileSync("/dev/stdin", "utf8"));

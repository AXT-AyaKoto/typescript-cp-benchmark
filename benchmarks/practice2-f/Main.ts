import { readFileSync } from "node:fs";
import { Convolution } from "@ayaexptech/arcane";
import { InputScanner } from "../_shared/input-scanner.ts";

function Main(inputText: string): void {
  const scanner = new InputScanner(inputText);
  const [N, M] = scanner.nums(2);
  const a = scanner.bigints(N);
  const b = scanner.bigints(M);
  const c = Convolution.calc(a, b, 998244353n);
  console.log(c.map((ci) => ci.toString()).join(" "));
}

Main(readFileSync("/dev/stdin", "utf8"));

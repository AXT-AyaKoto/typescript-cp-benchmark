import { readFileSync } from "node:fs";

const MOD1 = (1n << 61n) - 1n; // 2^61 - 1
const MOD2 = 1_000_000_000_000_000_003n; // 10^18 + 3
const BASE = 131_542_391_1n;

function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n;
  let b = base % mod;
  let e = exp;
  while (e > 0n) {
    if ((e & 1n) === 1n) {
      result = (result * b) % mod;
    }
    b = (b * b) % mod;
    e >>= 1n;
  }
  return result;
}

function Main(inputText: string): void {
  const len = inputText.length;
  let pos = 0;

  function nextToken(): string {
    while (pos < len && inputText.charCodeAt(pos) <= 32) {
      pos++;
    }
    const start = pos;
    while (pos < len && inputText.charCodeAt(pos) > 32) {
      pos++;
    }
    return inputText.slice(start, pos);
  }

  const Q = Number(nextToken());

  let hash1 = 0n;
  let hash2 = 1n;
  let xorAcc = 0n;

  for (let i = 0; i < Q; i++) {
    const a = BigInt(nextToken());
    const b = BigInt(nextToken());
    const e = BigInt(nextToken());

    const p1 = modPow(a, e, MOD1);
    const p2 = modPow(b, e ^ p1, MOD2);

    hash1 = (hash1 * BASE + p1) % MOD1;
    hash2 = (hash2 * BASE + p2) % MOD2;
    xorAcc ^= p1 ^ p2;
  }

  console.log(`${hash1} ${hash2} ${xorAcc}`);
}

Main(readFileSync("/dev/stdin", "utf8"));

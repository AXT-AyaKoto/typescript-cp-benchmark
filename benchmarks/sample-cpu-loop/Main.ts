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
  const Q = nextInt();

  const a: number[] = new Array(N);
  for (let i = 0; i < N; i++) {
    a[i] = nextInt();
  }

  // Sort array (tests JS array sort & comparator optimization)
  a.sort((u: number, v: number): number => u - v);

  // Prefix sums in Float64Array (max sum <= 2e14 < 2^53)
  const pref = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) {
    pref[i + 1] = pref[i] + a[i];
  }
  const totalSum = pref[N];

  // Binary search queries: sum_i |a_i - x|
  const MOD = 1_000_000_007;
  let queryChecksum = 0;

  for (let j = 0; j < Q; j++) {
    const x = nextInt();
    let lo = 0;
    let hi = N;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (a[mid] <= x) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    const leftDist = lo * x - pref[lo];
    const rightDist = totalSum - pref[lo] - (N - lo) * x;
    const distMod = (leftDist + rightDist) % MOD;
    queryChecksum = (queryChecksum * 31 + distMod) % MOD;
  }

  // Tight inner-loop arithmetic over Int32Array (50 rounds x 200,000 = 10M ops)
  const buf = new Int32Array(N);
  for (let i = 0; i < N; i++) {
    buf[i] = a[i] & 0x3fffffff;
  }

  const ROUNDS = 50;
  for (let r = 0; r < ROUNDS; r++) {
    let acc = (r + 1) | 0;
    for (let i = 0; i < N; i++) {
      acc = (Math.imul(acc, 1664525) + buf[i] + 1013904223) | 0;
      buf[i] = (buf[i] ^ (acc >>> 3)) & 0x3fffffff;
    }
  }

  let loopChecksum = 0;
  for (let i = 0; i < N; i++) {
    loopChecksum = (loopChecksum * 31 + buf[i]) % MOD;
  }

  console.log(`${queryChecksum} ${loopChecksum}`);
}

Main(readFileSync("/dev/stdin", "utf8"));

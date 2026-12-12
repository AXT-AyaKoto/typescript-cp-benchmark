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

  const prefA = new Float64Array(N + 1);
  const prefB = new Float64Array(N + 1);

  for (let i = 1; i <= N; i++) {
    prefA[i] = prefA[i - 1] + nextInt();
    prefB[i] = prefB[i - 1] + nextInt();
  }

  const MOD = 1_000_000_007;
  for (let j = 0; j < Q; j++) {
    const l = nextInt();
    const r = nextInt();
    const sumA = prefA[r] - prefA[l - 1];
    const sumB = prefB[r] - prefB[l - 1];
    const ans = (sumA - sumB) % MOD;
    console.log(ans < 0 ? ans + MOD : ans);
  }
}

Main(readFileSync("/dev/stdin", "utf8"));

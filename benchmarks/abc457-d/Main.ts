// ================================================================
// Polaris.AI プログラミングコンテスト 2026（AtCoder Beginner Contest 457）
// D - Raise Minimum
// (URL: https://atcoder.jp/contests/abc457/tasks/abc457_d)
// TypeScript (Deno) Submission
// ================================================================
import { readFileSync } from "node:fs";

function Main(inputText: string): void {
    const input: string[][] = inputText.trim().split("\n").map(row => row.split(" "));
    // Add your code here
    const N = +input[0][0];
    const K = BigInt(input[0][1]);
    const A = input[1].map(n => BigInt(n));
    // 答えで二分探索……？ 1e18 + 2e5 * 1e18 = 2e23で、log2取ると77くらいになる
    /** K回の操作でAのすべての要素をx以上にできるかを判定してbooleanで返す */
    const judge = (x: bigint) => {
        let opCount = 0n;
        // console.log(`judge: ${x}`);
        for (let i = 1; i <= N; i++) {
            const Ai = A[i - 1];
            if (Ai >= x) continue;
            const behind = x - Ai;
            const opInI = behind / BigInt(i);
            // console.log(`    i = ${i}, Ai = ${Ai} -> behind = ${behind}, opInI = ${opInI}, +1 ${behind - opInI * BigInt(i) === 0n}`);
            if (behind - opInI * BigInt(i) === 0n) {
                opCount += opInI;
            } else {
                opCount += opInI + 1n;
            }
            if (opCount > K) return false;
        }
        // console.log(`    result: count = ${opCount}, ${opCount <= K}`);
        return opCount <= K;
    };
    let ok_min = 0n;
    let ng_min = 3n * 10n ** 23n; // たぶん2e23あれば十分なんだけど……
    while (ng_min - ok_min > 1n) {
        const mid = (ok_min + ng_min) / 2n;
        const isMidAble = judge(mid);
        // console.log(mid, isMidAble);
        if (isMidAble) {
            ok_min = mid;
        } else {
            ng_min = mid;
        }
    }
    console.log(ok_min.toString());
}

Main(readFileSync("/dev/stdin", "utf8"));

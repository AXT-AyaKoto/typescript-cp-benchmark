// ================================================================
// AtCoder Beginner Contest 438
// E - Heavy Buckets
// (URL: https://atcoder.jp/contests/abc438/tasks/abc438_e)
// TypeScript (Bun) Submission
// ================================================================
import { readFileSync } from "node:fs";
class InputScanner {
    #str: string;
    #len: number;
    #idx: number;
    /** 新しい入力スキャナー InputScanner インスタンスを生成します。 */
    constructor(str: string) {
        this.#str = str;
        this.#len = str.length;
        this.#idx = 0;
    }
    #isSpace(c: number): boolean {
        return c === 32 || c === 10 || c === 13 || c === 9;
    }
    #skipSpaces() {
        while (this.#idx < this.#len) {
            const c = this.#str.charCodeAt(this.#idx);
            // ' '・'\n'・'\r'・'\t'
            if (!this.#isSpace(c)) break;
            this.#idx++;
        }
    }
    /** 入力の次のトークンをstringで取得します。トークンが存在しない場合はundefinedを返します。 */
    next(): string | undefined {
        this.#skipSpaces();
        if (this.#idx >= this.#len) return undefined;
        const startIdx = this.#idx;
        while (this.#idx < this.#len) {
            const c = this.#str.charCodeAt(this.#idx);
            // ' '・'\n'・'\r'・'\t'
            if (this.#isSpace(c)) break;
            this.#idx++;
        }
        return this.#str.substring(startIdx, this.#idx);
    }
    /** 入力の次のトークンを整数とみなし、numberで取得します。トークンが存在しない場合はundefinedを返します。 */
    nextInt(): number | undefined {
        this.#skipSpaces();
        if (this.#idx >= this.#len) return undefined;
        let sign = 1;
        if (this.#str.charCodeAt(this.#idx) === 45) { // '-'
            sign = -1;
            this.#idx++;
        }
        let num = 0;
        while (this.#idx < this.#len) {
            const c = this.#str.charCodeAt(this.#idx);
            if (c < 48 || c > 57) break; // '0' ~ '9'
            num = num * 10 + (c - 48);
            this.#idx++;
        }
        return num * sign;
    }
    /** 入力の次のトークンを整数とみなし、bigintで取得します。トークンが存在しない場合はundefinedを返します。 */
    nextBigInt(): bigint | undefined {
        this.#skipSpaces();
        if (this.#idx >= this.#len) return undefined;
        let sign = 1n;
        if (this.#str.charCodeAt(this.#idx) === 45) { // '-'
            sign = -1n;
            this.#idx++;
        }
        let num = 0n;
        while (this.#idx < this.#len) {
            const c = this.#str.charCodeAt(this.#idx);
            if (c < 48 || c > 57) break; // '0' ~ '9'
            num = num * 10n + BigInt(c - 48);
            this.#idx++;
        }
        return num * sign;
    }
}

function Main(inputText: string): void {
    const scanner = new InputScanner(inputText);
    // Add your code here
    const N = scanner.nextInt()!;
    const Q = scanner.nextInt()!;
    const A = [NaN];
    for (let i = 1; i <= N; i++) A.push(scanner.nextInt()!);
    const T: number[] = [];
    const B: number[] = [];
    for (let i = 1; i <= Q; i++) {
        T.push(scanner.nextInt()!);
        B.push(scanner.nextInt()!);
    }
    // doubling[i][j] := 人iスタートで2**j回操作したとき、誰のもとに(to)水がどれだけ増えた状態で(delta)着くか
    const doubling: { to: number, delta: number }[][] = [[]];
    for (let i = 1; i <= N; i++) doubling[i] = [];
    // doubling[i][0]はAの情報を使って初期化できる
    for (let i = 1; i <= N; i++) {
        doubling[i][0] = {
            to: A[i],
            delta: i,
        };
    }
    // doubling[i][j-1]がわかっていればdoubling[i][j]を計算できる
    const loop_needed = Math.log2(10 ** 9);
    for (let j = 1; j <= loop_needed; j++) {
        for (let i = 1; i <= N; i++) {
            const via = doubling[i][j - 1];
            const dest = doubling[via.to][j - 1];
            doubling[i][j] = {
                to: dest.to,
                delta: via.delta + dest.delta,
            };
        }
    }
    // クエリごと処理
    for (let i = 0; i < Q; i++) {
        const Ti = T[i];
        // 操作開始前、バケツBiは人Biのもとにある
        let now = B[i];
        let water = 0;
        // 2進数変換した文字列を用意して、1が立っているところだけ見ればいいと思う
        const binStr = Ti.toString(2);
        // memo: 先頭文字が2の(文字数-1)乗の桁
        for (let exponential = binStr.length - 1; exponential >= 0; exponential--) {
            const digitsLetter = binStr[(binStr.length - 1) - exponential];
            if (digitsLetter === "0") continue;
            // nowから2**exponential回移動後の位置を取得してnowとwaterを更新
            const doublingElement = doubling[now][exponential];
            now = doublingElement.to;
            water += doublingElement.delta;
        }
        console.log(water);
    }
}

Main(readFileSync("/dev/stdin", "utf8"));

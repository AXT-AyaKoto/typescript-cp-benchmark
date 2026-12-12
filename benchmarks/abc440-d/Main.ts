// ================================================================
// AtCoder Beginner Contest 440 (Promotion of Engineer Guild Fes)
// D - Forbidden List 2
// (URL: https://atcoder.jp/contests/abc440/tasks/abc440_d)
// TypeScript (Bun) Submission
// ================================================================
import { readFileSync } from "node:fs";
/** Array#sort()でcompareFnを指定しなかったときのデフォルトの挙動と同じ挙動を示す比較関数 */
const DEFAULT_COMPARE_FN = (a: unknown, b: unknown): number => {
    const [A, B] = [String(a), String(b)];
    return (A < B) ? -1 : (A > B) ? 1 : 0;
};

/**
 * 配列`array`の中で、`target`より大きいと判定される最初の要素のインデックスを返す。
 * (`array`内に`target`より大きい要素が存在しない場合は`array.length`を返す。)
 * @param array - ソート済み配列
 * @param target - 探索対象の値
 * @param compareFn - 比較関数 (省略時は文字列として比較)
 * @returns `target`より大きいと判定される最初の要素のインデックス
 */
const upper_bound = <T>(
    array: readonly T[],
    target: T,
    compareFn: (a: T, b: T) => number = DEFAULT_COMPARE_FN,
): number => {
    let low = 0;
    let high = array.length;

    while (low < high) {
        const mid = Math.floor((low + high) / 2);
        const cmp = compareFn(array[mid], target);

        if (cmp <= 0) low = mid + 1;
        else high = mid;
    }
    return low;
};

const NUM_COMPARE = (a: number, b: number) => a - b;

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
}

function Main(inputText: string): void {
    const scanner = new InputScanner(inputText);
    // Add your code here
    const N = scanner.nextInt()!;
    const Q = scanner.nextInt()!;
    const A: number[] = [];
    for (let i = 1; i <= N; i++) A.push(scanner.nextInt()!);
    const questions: { X: number, Y: number }[] = [];
    for (let i = 1; i <= Q; i++) {
        questions.push({
            X: scanner.nextInt()!,
            Y: scanner.nextInt()!
        });
    }
    // とりあえずAはソートしておいてよくね？
    A.sort(NUM_COMPARE);
    const lastOfA = A.at(-1)!;
    /** x以下のAにある数の個数を求める */
    const count_leqX_inA = (x: number): number => {
        const idx = upper_bound(A, x, NUM_COMPARE);
        return idx;
    };
    // 質問ごと処理
    questions.forEach(({ X, Y }) => {
        // とりあえず、XがAの最大値超過のときは「X以上の整数で小さい方からY番目を求めよ」になるのでそうする
        if (lastOfA < X) {
            // X - 1 + YでOK
            console.log(X - 1 + Y);
            return;
        }
        // 自身以下のAにない数の個数が Y + (X未満のAにない数の個数) になるような最小の数を探せばいい
        // とりあえず X未満のAにない数の個数 を求める
        const offset = X - 1 - count_leqX_inA(X - 1);
        // Y + (X未満のAにない数の個数) を計算しておく
        const target_count = Y + offset;
        // あとは答えで二分探索するしかないんじゃないかな がんばる
        let min = X + Y - 1;
        let max = lastOfA + Y + 100;
        while (min !== max) {
            const mid = Math.floor((min + max) / 2);
            // 「mid以下のAにない数の個数」は「mid - mid以下のAにある個数」
            const leqMid_notInA_count = mid - count_leqX_inA(mid);
            if (leqMid_notInA_count < target_count) {
                // 個数がtarget未満なら、mid+1以上であることが確定する
                min = mid + 1;
            } else {
                // 個数がtarget以上なら、mid以下であることが確定する
                max = mid;
            }
        }
        console.log(min);
    });
}

Main(readFileSync("/dev/stdin", "utf8"));

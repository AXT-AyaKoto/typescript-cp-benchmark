// ================================================================
// AtCoder Beginner Contest 448
// D - Integer-duplicated Path
// (URL: https://atcoder.jp/contests/abc448/tasks/abc448_d)
// TypeScript (Deno) Submission
// ================================================================
import { readFileSync } from "node:fs";

function Main(inputText: string): void {
    const input: string[][] = inputText.trim().split("\n").map(row => row.split(" "));
    // Add your code here
    const N = +input[0][0];
    const A = [NaN, ...input[1].map(n => +n)];
    const U: number[] = [0];
    const V: number[] = [0];
    for (let i = 1; i < N; i++) {
        U.push(+input[i + 1][0]);
        V.push(+input[i + 1][1]);
    }
    // グラフは隣接頂点Arrayでいいと思います
    const graph: number[][] = [[]];
    for (let i = 1; i <= N; i++) graph[i] = [];
    for (let i = 1; i < N; i++) {
        const Ui = U[i];
        const Vi = V[i];
        graph[Ui].push(Vi);
        graph[Vi].push(Ui);
    }
    // 答えだけメモる配列を用意して、Setを適宜複製しながらDFSじゃないですか？
    const answers = new Array(N + 1).fill(false);
    // DFSなんだが、子にYesを伝搬させるやつと子に探索を続けさせるやつが必要なので2つ関数を用意して再帰DFSするほうがよさそう
    const dfs_ifParentYes = (target: number, parent: number) => {
        // 自身をYesにする
        answers[target] = true;
        // parent以外のtargetの子にYesを伝搬させればOK
        graph[target].forEach(childCandidate => {
            if (childCandidate !== parent) {
                dfs_ifParentYes(childCandidate, target);
            }
        });
    };
    const dfs_ifParentNo = (target: number, parent: number, setUntilParent: Set<number>) => {
        // 自身からYesになるかチェックしたい
        if (setUntilParent.has(A[target])) {
            // ここからYesになるなら自身でYesを呼べばいい
            dfs_ifParentYes(target, parent);
        } else {
            // ここでもNoなので、setに自身の番号を足して子にチェックを続けさせる
            setUntilParent.add(A[target]);
            graph[target].forEach(childCandidate => {
                if (childCandidate !== parent) {
                    dfs_ifParentNo(childCandidate, target, setUntilParent);
                }
            });
            // 自身の番号を消して親に戻す
            setUntilParent.delete(A[target]);
        }
    };
    // DFSを開始
    dfs_ifParentNo(1, 0, new Set<number>());
    // 回答
    for (let k = 1; k <= N; k++) {
        console.log(answers[k] ? "Yes" : "No");
    }
}

Main(readFileSync("/dev/stdin", "utf8"));

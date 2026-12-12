// ================================================================
// AtCoder Beginner Contest 485
// E - Colorful Route
// (URL: https://atcoder.jp/contests/abc485/tasks/abc485_e)
// TypeScript (Node.js or Bun, w/ InputScanner) [Main] Submission
// ================================================================
import { readFileSync } from "node:fs";

function Main(inputText: string): void {
    const scanner = new InputScanner(inputText);
    // Add your code here
    const N = scanner.num()!;
    const M = scanner.num()!;
    // 重みじゃないけど重みの枠に色を載せておく
    const graph = new WeightedDirectedGraph<number>(N + 1);
    for (let i = 0; i < M; i++) {
        graph.addEdge(scanner.num()!, scanner.num()!, scanner.num()!);
    }
    // 先に辺を列挙して「未通過の出る辺一覧」をSetで作っておく……？
    const unexploredOutEdges: Set<{ to: number, weight: number }>[] = [];
    for (let i = 0; i < N; i++) {
        unexploredOutEdges[i] = new Set(graph.outEdges(i));
    }
    // 「都市cityに色colorの道を通ってきた」って辺数パターンしか起きなくて、そのBFSは間に合うのでは？
    const queueCity = new Deque<number>();
    const queueColor = new Deque<number>();
    const queueDist = new Deque<number>();
    const searched = new Set<string>();
    const tryPushToQueue = (ed: { to: number; weight: number }, dist: number, se: Set<{ to: number; weight: number }>) => {
        const city = ed.to;
        const color = ed.weight;
        const stringified = `${city},${color}`;
        se.delete(ed);
        if (searched.has(stringified)) return;
        searched.add(stringified);
        queueCity.push(city);
        queueColor.push(color);
        queueDist.push(dist);
    };
    // 都市1から出せる辺全部登録
    for (const edge of unexploredOutEdges[1]) {
        tryPushToQueue(edge, 1, unexploredOutEdges[1]);
    }
    // BFSやれ
    while (queueCity.size > 0) {
        const city = queueCity.shift()!;
        const color = queueColor.shift()!;
        const dist = queueDist.shift()!;
        if (city === N) {
            console.log(dist);
            return;
        }
        for (const edge of unexploredOutEdges[city]) {
            if (color === edge.weight) continue;
            tryPushToQueue(edge, dist + 1, unexploredOutEdges[city]);
        }
    }
    console.log(-1);
}

/**
 * 入力をスキャンし、トークンを順に取得するためのクラスです。
 * - 1個受け取り: `str()`, `num()`, `bigint()`
 * - 複数(i個)受け取り:  `strs(i)`, `nums(i)`, `bigints(i)`
 * - 一括受け取り: `batch([String, Number, BigInt])`→`[string, number, bigint]`
 * ※このクラスは https://github.com/AXT-Studio/AtCoder-InBrowser-Playground (`utils/templates/ts/InputScanner.ts`) に同梱されているテンプレートコードです。このクラスとJSDocはCC0として扱ってよいです。
 */
class InputScanner {
    #target: string;
    #length: number;
    #current: number;

    /**
     * 新しいInputScannerインスタンスを生成します。
     * @param target - 読む文字列
     */
    constructor(target: string) {
        this.#target = target;
        this.#length = target.length;
        this.#current = 0;
    }

    /** ある文字がトークンの区切りとみなせる文字(' '・'\n'・'\r'・'\t')であるかを判定します。 */
    #isSpace(c: number): boolean {
        return c === 32 || c === 10 || c === 13 || c === 9;
    }

    /** #currentをトークンの区切りとみなせる文字の直後まで進めます。 */
    #skipSpaces() {
        while (this.#current < this.#length) {
            const c = this.#target.charCodeAt(this.#current);
            if (!this.#isSpace(c)) break;
            this.#current++;
        }
    }

    /** トークンを1つ取得します。もうトークンが存在しない場合、undefinedを返します。 */
    #next<T>(parse: (token: string) => T): T | undefined {
        this.#skipSpaces();
        if (this.#current >= this.#length) return undefined;
        const startIdx = this.#current;
        while (this.#current < this.#length) {
            const c = this.#target.charCodeAt(this.#current);
            if (this.#isSpace(c)) break;
            this.#current++;
        }
        return parse(this.#target.substring(startIdx, this.#current));
    }

    /**
     * トークンを1個、stringとして取得します。
     * もうトークンが存在しない場合、undefinedを返します。
     */
    str(): string | undefined {
        return this.#next((token) => token);
    }

    /**
     * トークンを1個、numberとして取得します。
     * もうトークンが存在しない場合、undefinedを返します。
     */
    num(): number | undefined {
        const token = this.#next((token) => token);
        return token === undefined ? undefined : Number(token);
    }

    /**
     * トークンを1個、bigintとして取得します。
     * もうトークンが存在しない場合、undefinedを返します。
     */
    bigint(): bigint | undefined {
        const token = this.#next((token) => token);
        return token === undefined ? undefined : BigInt(token);
    }

    /**
     * トークンを(最大)n個、stringとして取得します。
     * 残りトークンがn個に満たない場合、長さn未満のstring[]が返されます。
     */
    strs(n: number): string[] {
        const result: string[] = [];
        for (let i = 0; i < n; i++) {
            const token = this.str();
            if (token === undefined) break;
            else result.push(token);
        }
        return result;
    }

    /**
     * トークンを(最大)n個、numberとして取得します。
     * 残りトークンがn個に満たない場合、長さn未満のnumber[]が返されます。
     */
    nums(n: number): number[] {
        const result: number[] = [];
        for (let i = 0; i < n; i++) {
            const token = this.num();
            if (token === undefined) break;
            else result.push(token);
        }
        return result;
    }

    /**
     * トークンを(最大)n個、stringとして取得します。
     * 残りトークンがn個に満たない場合、長さn未満のstring[]が返されます。
     */
    bigints(n: number): bigint[] {
        const result: bigint[] = [];
        for (let i = 0; i < n; i++) {
            const token = this.bigint();
            if (token === undefined) break;
            else result.push(token);
        }
        return result;
    }

    /**
     * トークンを順にstringとして受け取り、指定したパーサーでパースした結果を返します。
     * (トークン不足を含めて)パーサーがundefinedを返した場合は、その部分がemptyとなり疎配列が返されます。
     *
     * @example
     * ```ts
     * const scanner = new InputScanner("1\n2 3\ntest");
     * const [a, b, c, s] = scanner.batch([Number, Number, Number, String]);
     * console.log(a + b + c); // => <number> 6 (※a, b, cはいずれもnumber型になっています)
     * console.log(s); // => <string> "test" (※a, b, cはいずれもstring型になっています)
     * ```
     *
     * @param parsers - トークンのパース方法(stringを取って何かを返す関数)の配列
     * @returns - 指定した方法でパースされたトークンの配列
     */
    batch<const P extends readonly ((token: string) => unknown)[]>(
        parsers: P,
    ): { -readonly [K in keyof P]: ReturnType<P[K]> } {
        const result: unknown[] = [];
        for (let i = 0; i < parsers.length; i++) {
            const token = this.#next(parsers[i]);
            if (token !== undefined) result[i] = token;
        }
        return result as { -readonly [K in keyof P]: ReturnType<P[K]> };
    }
}

// ==== Copied from "AyaExpTech Arcane" (using "AXT-AyaKoto/axt-arcane-bundler") ====
// https://github.com/AXT-Studio/Arcane / https://github.com/AXT-AyaKoto/axt-arcane-bundler
// Package: jsr:@ayaexptech/arcane (ver:2.4.0) / exports: Deque, WeightedDirectedGraph

/**
 * 双方向キュー (Deque: Double-Ended Queue) です。
 * 両端に対する要素の追加・削除、添字アクセス(参照・置換)、要素数の取得を 償却O(1) で行うことができます。
 *
 * @template T - Dequeに格納する要素の型
 *
 * @since 1.0.0
 */
class Deque<T> {
    /**
     * @private
     * #frontはDequeの先頭側にある要素を**逆順で**保持します。
     */
    #front: T[];
    /**
     * @private
     * #backはDequeの末尾側にある要素を**正順**で保持します。
     */
    #back: T[];

    /**
     * 新しいDequeインスタンスを生成します。
     * 初期値を与えた場合は、その要素を先頭から順にDeque(の末尾)に追加します。
     *
     * 時間計算量: NをinitialValuesの要素数とすると、O(N) (初期値を与えた場合)
     *
     * @example
     * ```ts
     * const deque = new Deque<number>([1, 2, 3]);
     * console.log(deque.toArray()); // [1, 2, 3]
     * deque.unshift(0);
     * deque.push(4);
     * console.log(deque.toArray()); // [0, 1, 2, 3, 4]
     * ```
     *
     * @param [initialValues] - 初期値の配列
     */
    constructor(initialValues: Iterable<T> = []) {
        this.#front = [];
        this.#back = [...initialValues];
    }
    /**
     * @private
     * #frontから#backに要素を移動します。 (バランス処理, プライベートメソッド)
     */
    #balance_FrontToBack(): void {
        // #frontの底側(deque末尾寄り)の半分を逆順にして#backへ
        this.#back = this.#front.splice(0, Math.ceil(this.#front.length / 2)).reverse();
    }
    /**
     * @private
     * #backから#frontに要素を移動します。 (バランス処理, プライベートメソッド)
     */
    #balance_BackToFront(): void {
        // #backの底側(deque先頭寄り)の半分を逆順にして#frontへ
        this.#front = this.#back.splice(0, Math.ceil(this.#back.length / 2)).reverse();
    }
    /**
     * Dequeの先頭に値を挿入します。
     *
     * 時間計算量: NをDequeの要素数として、償却O(1)・最悪O(N)
     *
     * @example
     * ```ts
     * const deque = new Deque<number>();
     * deque.unshift(3);
     * deque.unshift(2);
     * deque.unshift(1);
     * console.log(deque.toArray()); // [1, 2, 3]
     * deque.push(4);
     * deque.push(5);
     * console.log(deque.toArray()); // [1, 2, 3, 4, 5]
     * ```
     *
     * @param value - 挿入する値
     */
    unshift(value: T): void {
        // 先頭に値を追加する場合は、#frontにpushするだけでOK (逆順なのでpush)
        this.#front.push(value);
    }
    /**
     * Dequeの末尾に値を挿入します。
     *
     * 時間計算量: NをDequeの要素数として、償却O(1)・最悪O(N)
     *
     * @example
     * ```ts
     * const deque = new Deque<number>();
     * deque.unshift(3);
     * deque.unshift(2);
     * deque.unshift(1);
     * console.log(deque.toArray()); // [1, 2, 3]
     * deque.push(4);
     * deque.push(5);
     * console.log(deque.toArray()); // [1, 2, 3, 4, 5]
     * ```
     *
     * @param value - 挿入する値
     */
    push(value: T): void {
        // 末尾に値を追加する場合は、#backにpushするだけでOK
        this.#back.push(value);
    }
    /**
     * Dequeの先頭の値を削除して返します。
     * 参照のみしたい場合は、`first()`を使用してください。
     * Dequeが空の場合は`undefined`を返します。
     *
     * 時間計算量: NをDequeの要素数として、償却O(1)・最悪O(N)
     *
     * @example
     * ```ts
     * const deque = new Deque<number>([1, 2, 3, 4, 5]);
     * console.log(deque.toArray()); // [1, 2, 3, 4, 5]
     * console.log(deque.shift()); // 1
     * console.log(deque.toArray()); // [2, 3, 4, 5]
     * console.log(deque.pop()); // 5
     * console.log(deque.toArray()); // [2, 3, 4]
     * ```
     *
     * @returns Dequeの先頭の値 またはDequeが空の場合は`undefined`
     */
    shift(): T | undefined {
        // #frontが空なら、#backから#frontに要素を移動する
        if (this.#front.length === 0) {
            this.#balance_BackToFront();
        }
        // #frontから値をpopして返す (逆順なのでpop)
        return this.#front.pop();
    }
    /**
     * Dequeの末尾の値を削除して返します。
     * 参照のみしたい場合は、`last()`を使用してください。
     * Dequeが空の場合は`undefined`を返します。
     *
     * 時間計算量: NをDequeの要素数として、償却O(1)・最悪O(N)
     *
     * @example
     * ```ts
     * const deque = new Deque<number>([1, 2, 3, 4, 5]);
     * console.log(deque.toArray()); // [1, 2, 3, 4, 5]
     * console.log(deque.shift()); // 1
     * console.log(deque.toArray()); // [2, 3, 4, 5]
     * console.log(deque.pop()); // 5
     * console.log(deque.toArray()); // [2, 3, 4]
     * ```
     *
     * @returns Dequeの末尾の値 またはDequeが空の場合は`undefined`
     */
    pop(): T | undefined {
        // #backが空なら、#frontから#backに要素を移動する
        if (this.#back.length === 0) {
            this.#balance_FrontToBack();
        }
        // #backから値をpopして返す
        return this.#back.pop();
    }
    /**
     * Dequeの先頭の値を参照します。
     * 参照だけでなく削除も行いたい場合は、`shift()`を使用してください。
     * Dequeが空の場合は`undefined`を返します。
     *
     * 時間計算量: NをDequeの要素数として、償却O(1)・最悪O(N)
     *
     * @example
     * ```ts
     * const deque = new Deque<number>([1, 2, 3]);
     * console.log(deque.first()); // 1
     * console.log(deque.last()); // 3
     * console.log(deque.toArray()); // [1, 2, 3]
     * ```
     *
     * @returns Dequeの先頭の値 またはDequeが空の場合は`undefined`
     */
    first(): T | undefined {
        // #frontが空なら、#back[0]を返す
        if (this.#front.length === 0) {
            return this.#back[0];
        }
        // #frontの最後の値を返す (逆順なので最後が先頭)
        return this.#front[this.#front.length - 1];
    }
    /**
     * Dequeの末尾の値を参照します。
     * 参照だけでなく削除も行いたい場合は、`pop()`を使用してください。
     * Dequeが空の場合は`undefined`を返します。
     *
     * 時間計算量: NをDequeの要素数として、償却O(1)・最悪O(N)
     *
     * @example
     * ```ts
     * const deque = new Deque<number>([1, 2, 3]);
     * console.log(deque.first()); // 1
     * console.log(deque.last()); // 3
     * console.log(deque.toArray()); // [1, 2, 3]
     * ```
     *
     * @returns Dequeの末尾の値 またはDequeが空の場合は`undefined`
     */
    last(): T | undefined {
        // #backが空なら、#front[0]を返す
        if (this.#back.length === 0) {
            return this.#front[0];
        }
        // #backの最後の値を返す
        return this.#back[this.#back.length - 1];
    }
    /**
     * Dequeの先頭から`i`番目の値を取得します。(`i`は0-indexed)
     * ただし、`i`が0未満、あるいはDeque全体の長さ以上であった場合、`undefined`を返します。
     *
     * 時間計算量: O(1)
     *
     * @example
     * ```ts
     * const deque = new Deque<number>([1, 2, 3]);
     * console.log(deque.get(0)); // 1
     * console.log(deque.get(1)); // 2
     * console.log(deque.get(2)); // 3
     * console.log(deque.get(3)); // undefined
     * console.log(deque.get(-1)); // undefined
     * ```
     *
     * @param i - 取得する要素のインデックス (0-indexed)
     * @returns Dequeの先頭から`i`番目の値 または`i`が0未満、あるいはDeque全体の長さ以上の場合は`undefined`
     */
    get(i: number): T | undefined {
        if (i < 0 || i >= this.size) {
            return undefined;
        }
        if (i < this.#front.length) {
            return this.#front[this.#front.length - 1 - i] as T;
        }
        return this.#back[i - this.#front.length] as T;
    }
    /**
     * Dequeの`i`番目の要素を`value`に置換します。(`i`は0-indexed)
     * ただし、`i`が0未満、あるいはDeque全体の長さ以上であった場合、RangeErrorをthrowします。
     *
     * 時間計算量: O(1)
     *
     * @example
     * ```ts
     * const deque = new Deque<number>([1, 2, 3]);
     * deque.set(0, 4);
     * console.log(deque.toArray()); // [4, 2, 3]
     * deque.set(1, 5);
     * console.log(deque.toArray()); // [4, 5, 3]
     * deque.set(2, 6);
     * console.log(deque.toArray()); // [4, 5, 6]
     * deque.set(3, 7); // RangeError: Index out of range
     * ```
     *
     * @throws {RangeError} - `i`が0未満、あるいはDeque全体の長さ以上の場合
     *
     * @param i - 置換する要素のインデックス (0-indexed)
     * @param value - 新しい値
     */
    set(i: number, value: T): void {
        if (i < 0 || i >= this.size) {
            throw new RangeError("Index out of range");
        }
        if (i < this.#front.length) {
            this.#front[this.#front.length - 1 - i] = value as T;
        } else {
            this.#back[i - this.#front.length] = value as T;
        }
    }
    /**
     * Dequeが空かどうかを判定します。
     *
     * 時間計算量: O(1)
     *
     * @example
     * ```ts
     * const deque = new Deque<number>();
     * console.log(deque.isEmpty()); // true
     * deque.push(1);
     * console.log(deque.isEmpty()); // false
     * deque.pop();
     * console.log(deque.isEmpty()); // true
     * ```
     *
     * @returns Dequeが空の場合は`true`、そうでない場合は`false`
     */
    isEmpty(): boolean {
        // #frontと#backの両方が空ならtrue
        return this.#front.length === 0 && this.#back.length === 0;
    }
    /**
     * Dequeの要素を配列として返します。
     *
     * 時間計算量: O(N) (NはDequeの要素数)
     *
     * @example
     * ```ts
     * const deque = new Deque<number>([1, 2, 3]);
     * console.log(deque.toArray()); // [1, 2, 3]
     * deque.unshift(0);
     * deque.push(4);
     * console.log(deque.toArray()); // [0, 1, 2, 3, 4]
     * ```
     *
     * @returns Dequeの要素を配列として返します。
     */
    toArray(): T[] {
        // #frontを逆順にして#backと結合した配列を返す
        return [...this.#front].reverse().concat(this.#back);
    }
    /**
     * Dequeの要素数を返します。
     *
     * 時間計算量: O(1)
     *
     * @example
     * ```ts
     * const deque = new Deque<number>([1, 2, 3]);
     * console.log(deque.size); // 3
     * deque.unshift(0);
     * deque.push(4);
     * console.log(deque.size); // 5
     * ```
     *
     * @returns Dequeの要素数
     */
    get size(): number {
        // #frontと#backの長さを合計して返す
        return this.#front.length + this.#back.length;
    }
}

/**
 * 重み付きグラフにおける、隣接リストの各要素の型
 */
type WeightedEdge<W> = { to: number; weight: W };

/**
 * 重み付きグラフのCompressed Sparse Row (CSR)表現を返すときの型
 */
type WeightedCSRGraph<W> = { head: Uint32Array; to: Uint32Array; weight: W[] };

/**
 * 後述のグラフ系4クラスが内部で使用する、グラフの隣接リスト表現の薄いラッパーです。
 */
class AdjacencyCore<E> {
    /** 生データ */
    #raw: E[][];
    /** 頂点数 */
    #vertexCount: number;
    /** 辺の数(隣接リストに入れた要素の総数) */
    #arcCount: number;
    /** 隣接リストの要素から頂点の行き先(頂点番号)を取得する関数 */
    readonly #destOf: (item: E) => number;
    /** 隣接リストの要素の、頂点の行き先(頂点番号)を差し替える関数 (主にreverse用) */
    readonly #reverseItem: (from: number, item: E) => E;

    /**
     * 新しいAdjacencyCoreインスタンスを生成します。
     * 生成されるインスタンスは、はじめ「頂点に`0`から`vertexCount - 1`の番号がついた、`vertexCount`頂点0辺のグラフ」を表します。
     *
     * 時間計算量: O(V) (※Vは頂点数vertexCount)
     *
     * @throws vertexCountが1以上の整数でない場合、RangeErrorとなります。
     * @param vertexCount - グラフの頂点数。1以上の整数である必要があります。
     * @param destOf - 隣接リストの要素を引数に取り、頂点の行き先(頂点番号)を取得する関数です。
     * @param reverseItem - 隣接リストの要素の、頂点の行き先(頂点番号)だけを差し替えたものを返す関数です。
     */
    constructor(vertexCount: number, destOf: (item: E) => number, reverseItem: (from: number, item: E) => E) {
        if (vertexCount < 1 || !Number.isSafeInteger(vertexCount)) {
            throw new RangeError("The number of vertices must be an integer greater than or equal to 1.");
        }
        this.#raw = Array.from({ length: vertexCount }, () => []);
        this.#vertexCount = vertexCount;
        this.#destOf = destOf;
        this.#reverseItem = reverseItem;
        this.#arcCount = 0;
    }

    /**
     * 生の隣接リスト表現(2次元配列)から新しいAdjacencyCoreインスタンスを生成します。
     * 生成されるインスタンスの頂点数は、raw.lengthとなります。
     *
     * 時間計算量: O(V+E) (※Vは頂点数vertexCount)
     *
     * @param raw - 生の隣接リスト表現。raw[u]は頂点uに隣接する頂点についての情報。
     * @param destOf - 隣接リストの要素を引数に取り、頂点の行き先(頂点番号)を取得する関数です。
     * @param reverseItem - 隣接リストの要素の、頂点の行き先(頂点番号)だけを差し替えたものを返す関数です。
     */
    static fromRaw<E>(
        raw: E[][],
        destOf: (item: E) => number,
        reverseItem: (from: number, item: E) => E,
    ): AdjacencyCore<E> {
        const core = new AdjacencyCore(1, destOf, reverseItem); // <- 頂点数1はダミー
        core.#raw = raw; // <- ここでrawを差し替える
        core.#vertexCount = raw.length;
        let arcCount = 0;
        for (let u = 0; u < raw.length; u++) arcCount += raw[u].length;
        core.#arcCount = arcCount;
        return core;
    }

    /**
     * 頂点`u`から頂点`v`(片方向)に辺を追加します。
     * 必要に応じて、頂点の他に重みなどの追加情報を保持することができます。その場合、`E`を`number`以外にする必要があります。
     * 同じ頂点への辺の追加も許容されます。
     *
     * 時間計算量: O(1)
     *
     * @throws 頂点`u`が`vertexCount`以上(範囲外)である場合、TypeErrorが発生します。
     * @param u - 追加する辺の始点となる頂点の番号 (0 <= u < vertexCount)
     * @param v - 追加する辺の終点となる頂点に関する情報
     */
    addOneWay(u: number, v: E): void {
        this.#raw[u].push(v);
        this.#arcCount++;
    }

    /**
     * 頂点`v`に隣接する頂点の情報を返します。
     *
     * 時間計算量: O(1)
     *
     * @param v - 隣接頂点の情報を取得したい頂点の番号 (0 <= v < vertexCount)
     * @returns - 頂点`v`に隣接する頂点の情報 (隣接リストの要素の配列)
     */
    neighbors(v: number): readonly E[] {
        return this.#raw[v];
    }

    /**
     * 頂点`v`の出次数を返します。
     *
     * 時間計算量: O(1)
     *
     * @param v - 隣接頂点の情報を取得したい頂点の番号 (0 <= v < vertexCount)
     * @returns - 頂点`v`の出次数
     */
    outDegree(v: number): number {
        return this.#raw[v].length;
    }

    /**
     * 各頂点の入次数をカウントし、配列として返します。
     *
     * 時間計算量: O(V + E) (※Vは頂点の数、Eは辺の数)
     *
     * @returns - 入次数を表す配列。配列のi番目は、頂点`i`の入次数を表す。
     */
    inDegrees(): number[] {
        // oxlint-disable-next-line unicorn/no-new-array
        const deg: number[] = new Array(this.#vertexCount).fill(0);
        for (let u = 0; u < this.#vertexCount; u++) {
            for (let i = 0; i < this.#raw[u].length; i++) {
                deg[this.#destOf(this.#raw[u][i])]++;
            }
        }
        return deg;
    }

    /**
     * 全頂点分の隣接リストを、一括でソートします。
     *
     * 時間計算量: O(∑deg log deg) (※degは(各頂点の)出次数で、オーダーは各頂点についてのO(deg log deg)の総和)
     *
     * @param compareFn - 隣接リストに保存されている情報の順番を決めるための比較関数
     */
    sortAll(compareFn: (a: E, b: E) => number): void {
        for (let u = 0; u < this.#vertexCount; u++) {
            this.#raw[u].sort(compareFn);
        }
    }

    /**
     * すべての辺の向きを反転したグラフの隣接表現を作成して返します。
     * 隣接リストの要素はシャローコピーされることに注意してください。
     *
     * 時間計算量: O(V + E) (※Vは頂点の数、Eは辺の数)
     *
     * @returns - すべての辺を反転したグラフの隣接リスト表現
     */
    reversed(): AdjacencyCore<E> {
        const revGraph = new AdjacencyCore<E>(this.#vertexCount, this.#destOf, this.#reverseItem);
        for (let u = 0; u < this.#vertexCount; u++) {
            for (const neighbor of this.neighbors(u)) {
                const dest = this.#destOf(neighbor);
                const revItem = this.#reverseItem(u, neighbor);
                revGraph.addOneWay(dest, revItem);
            }
        }
        return revGraph;
    }

    /**
     * 同じグラフを複製したものを返します。
     * 隣接リストの要素はシャローコピーされるため、E型をオブジェクトにする場合の複製には注意してください。
     *
     * 時間計算量: O(V + E) (※Vは頂点の数、Eは辺の数)
     *
     * @returns - 複製されたグラフの隣接リスト表現
     */
    clone(): AdjacencyCore<E> {
        const cloned = new AdjacencyCore<E>(this.#vertexCount, this.#destOf, this.#reverseItem);
        for (let u = 0; u < this.#vertexCount; u++) {
            for (const neighbor of this.neighbors(u)) {
                cloned.addOneWay(u, neighbor);
            }
        }
        return cloned;
    }

    /**
     * このグラフの頂点数を返します。
     *
     * 時間計算量: O(1)
     *
     * @returns - このグラフの頂点数
     */
    get vertexCount(): number {
        return this.#vertexCount;
    }

    /**
     * 現在このグラフが持っている(有向)辺の数を返します。
     * 無向グラフでは(自己ループを除き)重複カウントされることに注意してください。
     *
     * 時間計算量: O(1)
     *
     * @returns - 現在このグラフが持っている(有向)辺の数
     */
    get arcCount(): number {
        return this.#arcCount;
    }
}

/**
 * 重み付き有向グラフを表すクラスです。
 * 重みの型`W`はデフォルトではnumberです。number以外を指定することもできます。
 *
 * @since 1.1.0
 */
class WeightedDirectedGraph<W = number> {
    /** 内部で使用する隣接リスト表現 */
    #core: AdjacencyCore<WeightedEdge<W>>;

    /**
     * 新しいWeightedDirectedGraphインスタンスを生成します。
     * 生成されるインスタンスは、はじめ「頂点に`0`から`vertexCount - 1`の番号がついた、`vertexCount`頂点0辺のグラフ」を表します。
     *
     * 時間計算量: O(V) (※Vは頂点の数)
     *
     * @example
     * ```ts
     * const graph = new WeightedDirectedGraph(3);
     * ```
     *
     * @throws vertexCountが1以上の整数でない場合、RangeErrorとなります。
     * @return vertexCount頂点の重み付き有向グラフを表す新しいインスタンス
     */
    constructor(vertexCount: number) {
        if (vertexCount < 1 || !Number.isSafeInteger(vertexCount)) {
            throw new RangeError("The number of vertices must be an integer greater than or equal to 1.");
        }
        this.#core = new AdjacencyCore(
            vertexCount,
            (item) => item.to,
            (from, { weight }) => ({ to: from, weight }),
        );
    }

    /**
     * @private
     * AdjacencyCoreからWeightedDirectedGraphインスタンスを生成します。
     */
    static #fromCore<W>(core: AdjacencyCore<WeightedEdge<W>>): WeightedDirectedGraph<W> {
        const g = new WeightedDirectedGraph<W>(1); // <- 1頂点のグラフはダミーなので注意！
        g.#core = core; // <- ここでcoreを差し替えることでダミーを欲しいグラフにする
        return g;
    }

    /**
     * 頂点`from`から頂点`to`への有向辺を1本追加します。
     * 存在しない頂点を指定した場合のエラーチェックは行われません。
     *
     * 時間計算量: O(1)
     *
     * @example
     * ```ts
     * const graph = new WeightedDirectedGraph(3);
     * graph.addEdge(0, 1, 4);
     * ```
     *
     * @param from - 有向辺の始点とする頂点の番号 (0 <= from < vertexCount)
     * @param to - 有向辺の終点とする頂点の番号 (0 <= to < vertexCount)
     * @param weight - 辺の重み
     */
    addEdge(from: number, to: number, weight: W): void {
        this.#core.addOneWay(from, { to, weight });
    }

    /**
     * 頂点`v`から出ている辺の行き先と、その辺の重みをリストで返します。
     * 処理高速化のため、内部配列の参照を返します。戻り値の配列を操作するとグラフの内部表現が破壊されることに注意してください。
     *
     * 時間計算量: O(1)
     *
     * @example
     * ```ts
     * const graph = new WeightedDirectedGraph(3);
     * graph.addEdge(0, 1, 4);
     * graph.addEdge(0, 2, 5);
     * graph.addEdge(2, 0, 6);
     * console.log(graph.outEdges(0)); // [{ to: 1, weight: 4 }, { to: 2, weight: 5 }]
     * ```
     *
     * @param v - 行き先(隣接頂点)のリストを取得したい頂点の番号
     * @returns - 頂点`v`から直接つながっている頂点とその頂点に向かう辺の重みのリスト
     */
    outEdges(v: number): readonly WeightedEdge<W>[] {
        return this.#core.neighbors(v);
    }

    /**
     * 頂点`v`の出次数を返します。
     *
     * 時間計算量: O(1)
     *
     * @example
     * ```ts
     * const graph = new WeightedDirectedGraph(3);
     * graph.addEdge(0, 1, 4);
     * graph.addEdge(0, 2, 5);
     * graph.addEdge(2, 0, 6);
     * console.log(graph.outDegree(0)); // 2
     * console.log(graph.outDegree(1)); // 0
     * ```
     *
     * @param v - 出次数を取得したい頂点の番号 (0 <= v < vertexCount)
     * @returns - 頂点`v`の出次数
     */
    outDegree(v: number): number {
        return this.#core.outDegree(v);
    }

    /**
     * 各頂点の入次数をカウントし、配列として返します。
     *
     * 時間計算量: O(V + E) (※Vは頂点の数、Eは辺の数)
     *
     * @example
     * ```ts
     * const graph = new WeightedDirectedGraph(3);
     * graph.addEdge(0, 1, 4);
     * graph.addEdge(0, 2, 5);
     * graph.addEdge(2, 0, 6);
     * console.log(graph.inDegrees()); // [1, 1, 1]
     * ```
     *
     * @returns - 入次数を表す配列。配列のi番目は、頂点`i`の入次数を表す。
     */
    inDegrees(): number[] {
        return this.#core.inDegrees();
    }

    /**
     * 内部表現の隣接リストを、一括でソートします。
     * 引数`compareFn`を指定しない場合、行き先の頂点番号の昇順でソートされます。
     *
     * 時間計算量: O(∑deg log deg) (※degは(各頂点の)出次数で、オーダーは各頂点についてのO(deg log deg)の総和)
     *
     * @example
     * ```ts
     * const graph = new WeightedDirectedGraph(3);
     * graph.addEdge(0, 2, 5);
     * graph.addEdge(0, 1, 4);
     * graph.addEdge(2, 0, 6);
     * console.log(graph.outEdges(0)); // [{ to: 2, weight: 5 }, { to: 1, weight: 4 }] (or [{ to: 1, weight: 4 }, { to: 2, weight: 5 }])
     * graph.sortNeighbors();
     * console.log(graph.outEdges(0)); // [{ to: 1, weight: 4 }, { to: 2, weight: 5 }]
     * ```
     *
     * @param compareFn - 隣接リストに保存されている情報の順番を決めるための比較関数
     */
    sortNeighbors(compareFn: (a: WeightedEdge<W>, b: WeightedEdge<W>) => number = (a, b) => a.to - b.to): void {
        this.#core.sortAll(compareFn);
    }

    /**
     * すべての辺の向きを反転したグラフの隣接表現を作成して返します。
     *
     * 時間計算量: O(V + E) (※Vは頂点の数、Eは辺の数)
     *
     * @example
     * ```ts
     * const graph = new WeightedDirectedGraph(3);
     * graph.addEdge(0, 1, 4);
     * graph.addEdge(0, 2, 5);
     * graph.addEdge(2, 0, 6);
     * const reversed = graph.reversed();
     * console.log(reversed.outEdges(0)); // [{ to: 2, weight: 6 }]
     * console.log(reversed.outEdges(1)); // [{ to: 0, weight: 4 }]
     * console.log(reversed.outEdges(2)); // [{ to: 0, weight: 5 }]
     * ```
     *
     * @returns - すべての辺を反転した重み付き有向グラフの隣接リスト表現
     */
    reversed(): WeightedDirectedGraph<W> {
        const reversedCore = this.#core.reversed();
        return WeightedDirectedGraph.#fromCore(reversedCore);
    }

    /**
     * 同じグラフを複製したものを返します。
     *
     * 時間計算量: O(V + E) (※Vは頂点の数、Eは辺の数)
     *
     * @example
     * ```ts
     * const graph = new WeightedDirectedGraph(3);
     * graph.addEdge(0, 1, 4);
     * graph.addEdge(0, 2, 5);
     * graph.addEdge(2, 0, 6);
     * console.log(graph.outEdges(0)); // [{ to: 1, weight: 4 }, { to: 2, weight: 5 }]
     * console.log(graph.outEdges(1)); // []
     * console.log(graph.outEdges(2)); // [{ to: 0, weight: 6 }]
     * const cloned = graph.clone();
     * console.log(cloned.outEdges(0)); // [{ to: 1, weight: 4 }, { to: 2, weight: 5 }]
     * console.log(cloned.outEdges(1)); // []
     * console.log(cloned.outEdges(2)); // [{ to: 0, weight: 6 }]
     * ```
     *
     * @returns - 複製された重み付き有向グラフ
     */
    clone(): WeightedDirectedGraph<W> {
        const clonedCore = this.#core.clone();
        return WeightedDirectedGraph.#fromCore(clonedCore);
    }

    /**
     * 現在のグラフの状態をCompressed Sparse Row (CSR)表現で返します。
     * 例えば、「0→1 (重み4), 0→2 (重み5), 2→0 (重み6)」の3辺を持つ3頂点の重み付き有向グラフでは、戻り値は以下のようになります。
     * ```ts
     * {
     *     head: [0, 2, 2, 3],
     *     to: [1, 2, 0],
     *     weight: [4, 5, 6]
     * }
     * ```
     * つまり、以下のように探索を書く事ができます。
     * ```ts
     * for (let i = head[u]; i < head[u + 1]; i++) {
     *     const v = to[i];
     *     const w = weight[i];
     *     // ...
     * }
     * ```
     *
     * 時間計算量: O(V + E) (※Vは頂点の数、Eは辺の数)
     *
     * @example
     * ```ts
     * const graph = new WeightedDirectedGraph(3);
     * graph.addEdge(0, 1, 4);
     * graph.addEdge(0, 2, 5);
     * graph.addEdge(2, 0, 6);
     * const csr = graph.toCSR();
     * console.log(csr.head); // Uint32Array [0, 2, 2, 3]
     * console.log(csr.to); // Uint32Array [1, 2, 0]
     * console.log(csr.weight); // [4, 5, 6]
     * ```
     *
     * @returns - CSR表現。長さV+1のhead・長さEのto・長さEのweightを持つオブジェクト。
     */
    toCSR(): WeightedCSRGraph<W> {
        const head = new Uint32Array(this.vertexCount + 1);
        const to = new Uint32Array(this.edgeCount);
        const weight: W[] = [];
        let nextToIndex = 0;
        for (let u = 0; u < this.vertexCount; u++) {
            head[u] = nextToIndex;
            for (const v of this.outEdges(u)) {
                to[nextToIndex] = v.to;
                weight[nextToIndex] = v.weight;
                nextToIndex++;
            }
        }
        head[this.vertexCount] = nextToIndex; // <- this.edgeCountと同じになる
        return {
            head,
            to,
            weight,
        };
    }

    /**
     * CSR表現(`toCSR()`の戻り値と同じ形式)を受け取り、すべての有向辺の向きを逆にしたグラフのCSR表現を返します。
     * 逆向きグラフにおける各頂点の辺は、元のグラフでの始点(逆向きグラフの終点)の昇順に並びます。
     *
     * 時間計算量: O(V + E) (※Vは頂点の数、Eは辺の数)
     *
     * @example
     * ```ts
     * const graph = new WeightedDirectedGraph(3);
     * graph.addEdge(0, 1, 4);
     * graph.addEdge(0, 2, 5);
     * graph.addEdge(2, 0, 6);
     * const inv = WeightedDirectedGraph.inverseCSR(graph.toCSR());
     * console.log(inv.head); // Uint32Array [0, 1, 2, 3]
     * console.log(inv.to); // Uint32Array [2, 0, 0]
     * console.log(inv.weight); // [6, 4, 5]
     * ```
     *
     * @param csr - 元のグラフのCSR表現
     * @returns - 辺の向きを逆にしたグラフのCSR表現
     */
    static inverseCSR<W>(csr: WeightedCSRGraph<W>): WeightedCSRGraph<W> {
        const { head, to, weight } = csr;
        const vertexCount = head.length - 1;
        // 各頂点に入ってくる辺の本数を数え、累積和をとって逆向きグラフのheadにする
        const inverseHead = new Uint32Array(vertexCount + 1);
        for (let i = 0; i < to.length; i++) inverseHead[to[i] + 1]++;
        for (let v = 0; v < vertexCount; v++) inverseHead[v + 1] += inverseHead[v];
        // 頂点ごとの「次に書き込む位置」を持ちながら、辺u->vをv->uとして詰めていく
        const nextIndex = inverseHead.slice(0, vertexCount);
        const inverseTo = new Uint32Array(to.length);
        // oxlint-disable-next-line unicorn/no-new-array
        const inverseWeight = new Array<W>(to.length);
        for (let u = 0; u < vertexCount; u++) {
            for (let i = head[u]; i < head[u + 1]; i++) {
                const v = to[i];
                inverseTo[nextIndex[v]] = u;
                inverseWeight[nextIndex[v]] = weight[i];
                nextIndex[v]++;
            }
        }
        return {
            head: inverseHead,
            to: inverseTo,
            weight: inverseWeight,
        };
    }

    /**
     * このグラフの隣接リスト表現を返します。
     *
     * 時間計算量: O(V + E) (※Vは頂点の数、Eは辺の数)
     *
     * @example
     * ```ts
     * const graph = new WeightedDirectedGraph(3);
     * graph.addEdge(0, 1, 4);
     * graph.addEdge(0, 2, 5);
     * graph.addEdge(2, 0, 6);
     * const adj = graph.toAdjacencyList();
     * console.log(adj); // [[{ to: 1, weight: 4 }, { to: 2, weight: 5 }], [], [{ to: 0, weight: 6 }]]
     * ```
     *
     * @return - このグラフの隣接表現リスト
     */
    toAdjacencyList(): WeightedEdge<W>[][] {
        const list: WeightedEdge<W>[][] = [];
        for (let u = 0; u < this.vertexCount; u++) {
            list[u] = [];
            for (const v of this.outEdges(u)) list[u].push(v);
        }
        return list;
    }

    /**
     * このグラフの頂点数を返します。
     *
     * 時間計算量: O(1)
     *
     * @example
     * ```ts
     * const graph = new WeightedDirectedGraph(3);
     * console.log(graph.vertexCount); // 3
     * ```
     *
     * @returns - このグラフの頂点数
     */
    get vertexCount(): number {
        return this.#core.vertexCount;
    }

    /**
     * このグラフの辺の数を返します。
     *
     * 時間計算量: O(1)
     *
     * @example
     * ```ts
     * const graph = new WeightedDirectedGraph(3);
     * graph.addEdge(0, 1, 4);
     * graph.addEdge(0, 2, 5);
     * console.log(graph.edgeCount); // 2
     * graph.addEdge(2, 0, 6);
     * console.log(graph.edgeCount); // 3
     * ```
     *
     * @returns - このグラフの辺の数
     */
    get edgeCount(): number {
        return this.#core.arcCount;
    }

    /**
     * 生の隣接リスト表現(2次元配列)の情報をもとに、重み付き有向グラフを作ります。
     * 配列はシャローコピーされます。
     *
     * 時間計算量: O(V + E) (※Vは頂点の数、Eは辺の数)
     *
     * @example
     * ```ts
     * const raw = [[{ to: 1, weight: 4 }, { to: 2, weight: 5 }], [], [{ to: 0, weight: 6 }]];
     * const graph = WeightedDirectedGraph.from(raw);
     * console.log(graph.outEdges(0)); // [{ to: 1, weight: 4 }, { to: 2, weight: 5 }]
     * console.log(graph.outEdges(1)); // []
     * console.log(graph.outEdges(2)); // [{ to: 0, weight: 6 }]
     * ```
     *
     * @param raw - 生の隣接リスト表現。raw[u]は頂点uに隣接する頂点とその辺の重みのリスト。
     * @returns - rawをもとにした重み付き有向グラフ
     */
    static from<W>(raw: WeightedEdge<W>[][]): WeightedDirectedGraph<W> {
        const core = AdjacencyCore.fromRaw(
            raw.map((adj) => [...adj]),
            (item) => item.to,
            (from, { weight }) => ({ to: from, weight }),
        );
        return WeightedDirectedGraph.#fromCore(core);
    }

    /**
     * 生の隣接リスト表現(2次元配列)から、直接重み付き有向グラフを作ります。
     * 配列は内部でそのまま使用されます。配列を操作するとグラフ表現が破壊されるため注意してください。
     * (シャローコピーが発生しない分定数倍高速です。)
     *
     * 時間計算量: O(V + E) (※Vは頂点の数、Eは辺の数)
     *
     * @example
     * ```ts
     * const raw = [[{ to: 1, weight: 4 }, { to: 2, weight: 5 }], [], [{ to: 0, weight: 6 }]];
     * const graph = WeightedDirectedGraph.wrap(raw);
     * console.log(graph.outEdges(0)); // [{ to: 1, weight: 4 }, { to: 2, weight: 5 }]
     * console.log(graph.outEdges(1)); // []
     * console.log(graph.outEdges(2)); // [{ to: 0, weight: 6 }]
     * ```
     *
     * @param raw - 生の隣接リスト表現。raw[u]は頂点uに隣接する頂点のリスト。
     * @returns - rawを使用した重み付き有向グラフ
     */
    static wrap<W>(raw: WeightedEdge<W>[][]): WeightedDirectedGraph<W> {
        const core = AdjacencyCore.fromRaw(
            raw,
            (item) => item.to,
            (from, { weight }) => ({ to: from, weight }),
        );
        return WeightedDirectedGraph.#fromCore(core);
    }
}

// ==== Copied from "AyaExpTech Arcane" (using "AXT-AyaKoto/axt-arcane-bundler") - End ====

Main(readFileSync("/dev/stdin", "utf8"));

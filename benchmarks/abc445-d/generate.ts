// Deterministic worst-case generator for AtCoder abc445_d (Reconstruct Chocolate)
// H = 10^9, W = 10^9, N = 200,000 valid guillotine-cut pieces, shuffled

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return (): number => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
  };
}

function main(): void {
  const H = 1_000_000_000;
  const W = 1_000_000_000;
  const N = 200_000;
  const rng = createRng(20260445);

  const ph = new Int32Array(N);
  const pw = new Int32Array(N);

  let remH = H;
  let remW = W;
  for (let i = 0; i < N - 1; i++) {
    const canCutH = remH > N - i;
    const canCutW = remW > N - i;
    const cutH = canCutH && (!canCutW || (rng() & 1) === 0);
    if (cutH) {
      const maxCut = remH - (N - 1 - i);
      const cut = 1 + (rng() % Math.min(maxCut, 10_000));
      ph[i] = cut;
      pw[i] = remW;
      remH -= cut;
    } else {
      const maxCut = remW - (N - 1 - i);
      const cut = 1 + (rng() % Math.min(maxCut, 10_000));
      ph[i] = remH;
      pw[i] = cut;
      remW -= cut;
    }
  }
  ph[N - 1] = remH;
  pw[N - 1] = remW;

  // Shuffle piece order
  const order = new Int32Array(N);
  for (let i = 0; i < N; i++) order[i] = i;
  for (let i = N - 1; i > 0; i--) {
    const j = rng() % (i + 1);
    const tmp = order[i];
    order[i] = order[j];
    order[j] = tmp;
  }

  const chunks: string[] = [`${H} ${W} ${N}\n`];
  const parts: string[] = [];
  for (let i = 0; i < N; i++) {
    const idx = order[i];
    parts.push(`${ph[idx]} ${pw[idx]}\n`);
    if (parts.length >= 4096) {
      chunks.push(parts.join(""));
      parts.length = 0;
    }
  }
  if (parts.length > 0) {
    chunks.push(parts.join(""));
  }

  process.stdout.write(chunks.join(""));
}

main();

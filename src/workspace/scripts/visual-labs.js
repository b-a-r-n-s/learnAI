/* Interactive AI Engineering Visual Labs (zero dependencies, forest-mint aesthetic) */
function mountVisualLab(container, labId) {
  if (!container || !labId) return;
  if (labId === 'gradient') return renderGradientLab(container);
  if (labId === 'threshold') return renderThresholdLab(container);
  if (labId === 'activation') return renderActivationLab(container);
  if (labId === 'attention') return renderAttentionLab(container);
  if (labId === 'rag') return renderRagLab(container);
}

/* 1. Gradient Descent Visualizer: L(w) = (w - 1)^2 + 0.35 */
function renderGradientLab(root) {
  let w = -2.2;
  let lr = 0.25;
  let history = [w];
  const loss = (x) => (x - 1) * (x - 1) + 0.35;
  const grad = (x) => 2 * (x - 1);

  root.innerHTML =
    '<section class="vlab" data-vlab="gradient" aria-label="Interactive gradient descent simulator">' +
      '<div class="vlab-head"><span>INTERACTIVE LAB · GRADIENT DESCENT</span><span class="vlab-badge" data-gd-state>Converging</span></div>' +
      '<div class="vlab-body">' +
        '<h3>Explore learning rate &amp; convergence</h3>' +
        '<p class="muted">Adjust the learning rate η and step down L(w) = (w − 1)² + 0.35. Watch what happens past η = 1.0.</p>' +
        '<div class="vlab-canvas" data-gd-svg></div>' +
        '<div class="vlab-controls-grid">' +
          '<label class="vlab-slider"><span>Learning rate (η): <strong data-gd-lr>0.25</strong></span><input type="range" min="0.05" max="1.15" step="0.05" value="0.25" data-gd-lr-input></label>' +
          '<div class="vlab-btn-row">' +
            '<button type="button" class="primary" data-gd-step>Step</button>' +
            '<button type="button" class="secondary" data-gd-run>Run 8 steps</button>' +
            '<button type="button" class="secondary" data-gd-reset>Reset</button>' +
          '</div>' +
        '</div>' +
        '<div class="vlab-stats">' +
          '<div><small>Steps</small><strong data-gd-steps>0</strong></div>' +
          '<div><small>Weight w</small><strong data-gd-w>-2.200</strong></div>' +
          '<div><small>Gradient L\'(w)</small><strong data-gd-g>-6.400</strong></div>' +
          '<div><small>Loss L(w)</small><strong data-gd-l>10.590</strong></div>' +
        '</div>' +
      '</div>' +
    '</section>';

  const svgWrap = root.querySelector('[data-gd-svg]');
  const lrInput = root.querySelector('[data-gd-lr-input]');
  const lrLabel = root.querySelector('[data-gd-lr]');
  const stateBadge = root.querySelector('[data-gd-state]');

  function draw() {
    const W = 540, H = 200, padL = 38, padR = 20, padT = 18, padB = 30;
    const minW = -3.2, maxW = 5.2, maxL = 18;
    const sx = (x) => padL + ((Math.max(minW, Math.min(maxW, x)) - minW) / (maxW - minW)) * (W - padL - padR);
    const sy = (y) => H - padB - (Math.min(maxL, y) / maxL) * (H - padT - padB);

    let curve = '';
    for (let i = 0; i <= 80; i++) {
      const x = minW + (i / 80) * (maxW - minW);
      curve += (i === 0 ? 'M' : 'L') + sx(x).toFixed(1) + ' ' + sy(loss(x)).toFixed(1);
    }

    let path = '';
    const dots = history.map((hw, idx) => {
      const cx = sx(hw), cy = sy(loss(hw));
      path += (idx === 0 ? 'M' : 'L') + cx.toFixed(1) + ' ' + cy.toFixed(1);
      const isLast = idx === history.length - 1;
      return '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + (isLast ? 5.5 : 3) + '" fill="' + (isLast ? '#b7e9c9' : '#e6c27a') + '" stroke="#0d1411" stroke-width="1.4"/>';
    }).join('');

    const minX = sx(1), minY = sy(loss(1));
    svgWrap.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Gradient descent loss curve">' +
        '<line x1="' + padL + '" y1="' + (H - padB) + '" x2="' + (W - padR) + '" y2="' + (H - padB) + '" stroke="#2c4034"/>' +
        '<line x1="' + minX.toFixed(1) + '" y1="' + padT + '" x2="' + minX.toFixed(1) + '" y2="' + (H - padB) + '" stroke="#354c3e" stroke-dasharray="4 4"/>' +
        '<path d="' + curve + '" fill="none" stroke="#79cbd6" stroke-width="2.2"/>' +
        (history.length > 1 ? '<path d="' + path + '" fill="none" stroke="#e6c27a" stroke-width="1.6" stroke-dasharray="3 3"/>' : '') +
        '<circle cx="' + minX.toFixed(1) + '" cy="' + minY.toFixed(1) + '" r="4" fill="none" stroke="#86dba7" stroke-width="1.5"/>' +
        dots +
        '<text x="' + minX.toFixed(1) + '" y="' + (H - 10) + '" fill="#86dba7" font-size="10.5" font-family="monospace" text-anchor="middle">min w*=1</text>' +
        '<text x="' + padL + '" y="' + (H - 10) + '" fill="#6c8074" font-size="10" font-family="monospace">-3</text>' +
        '<text x="' + (W - padR) + '" y="' + (H - 10) + '" fill="#6c8074" font-size="10" font-family="monospace" text-anchor="end">+5</text>' +
      '</svg>';

    const g = grad(w), l = loss(w);
    root.querySelector('[data-gd-steps]').textContent = String(history.length - 1);
    root.querySelector('[data-gd-w]').textContent = w.toFixed(3);
    root.querySelector('[data-gd-g]').textContent = g.toFixed(3);
    root.querySelector('[data-gd-l]').textContent = l > 999 ? '>999' : l.toFixed(3);

    if (lr > 1.0) {
      stateBadge.textContent = 'Diverging (η > 1)';
      stateBadge.dataset.tone = 'danger';
    } else if (lr === 1.0) {
      stateBadge.textContent = 'Oscillating (η = 1)';
      stateBadge.dataset.tone = 'amber';
    } else if (Math.abs(w - 1) < 0.02) {
      stateBadge.textContent = 'Converged ✓';
      stateBadge.dataset.tone = 'good';
    } else if (lr > 0.5) {
      stateBadge.textContent = 'Overshooting';
      stateBadge.dataset.tone = 'amber';
    } else {
      stateBadge.textContent = 'Smooth descent';
      stateBadge.dataset.tone = 'good';
    }
  }

  function stepOnce() {
    w = w - lr * grad(w);
    if (Math.abs(w) > 50) w = Math.sign(w) * 50;
    history.push(w);
    if (history.length > 24) history = history.slice(-24);
    draw();
  }

  lrInput.addEventListener('input', () => {
    lr = Number(lrInput.value);
    lrLabel.textContent = lr.toFixed(2);
    draw();
  });
  root.querySelector('[data-gd-step]').addEventListener('click', stepOnce);
  root.querySelector('[data-gd-run]').addEventListener('click', () => {
    for (let i = 0; i < 8; i++) stepOnce();
  });
  root.querySelector('[data-gd-reset]').addEventListener('click', () => {
    w = -2.2; history = [w]; draw();
  });
  draw();
}

/* 2. Confusion Matrix & Classification Threshold Lab */
function renderThresholdLab(root) {
  const samples = [
    [0.95, 1], [0.91, 1], [0.84, 1], [0.78, 1], [0.71, 0],
    [0.66, 1], [0.62, 0], [0.58, 1], [0.54, 0], [0.49, 1],
    [0.44, 0], [0.41, 1], [0.36, 0], [0.31, 0], [0.27, 1],
    [0.22, 0], [0.18, 0], [0.14, 0], [0.09, 0], [0.05, 0]
  ];
  let threshold = 0.50;

  root.innerHTML =
    '<section class="vlab" data-vlab="threshold" aria-label="Interactive classification threshold lab">' +
      '<div class="vlab-head"><span>INTERACTIVE LAB · DECISION THRESHOLD</span><span class="vlab-badge" data-th-badge>Balanced</span></div>' +
      '<div class="vlab-body">' +
        '<h3>Precision–Recall &amp; Cost Trade-off</h3>' +
        '<p class="muted">Slide the probability threshold τ across 20 scored cases (9 positives, 11 negatives). Notice how lowering τ boosts recall but raises false alarms.</p>' +
        '<label class="vlab-slider"><span>Threshold (τ): <strong data-th-val>0.50</strong></span><input type="range" min="0.10" max="0.90" step="0.05" value="0.50" data-th-input></label>' +
        '<div class="cm-grid" data-th-matrix></div>' +
        '<div class="vlab-stats">' +
          '<div><small>Precision</small><strong data-th-p>—</strong></div>' +
          '<div><small>Recall</small><strong data-th-r>—</strong></div>' +
          '<div><small>F1 Score</small><strong data-th-f1>—</strong></div>' +
          '<div><small>Cost (5·FN + FP)</small><strong data-th-cost>—</strong></div>' +
        '</div>' +
      '</div>' +
    '</section>';

  const input = root.querySelector('[data-th-input]');
  const valEl = root.querySelector('[data-th-val]');
  const matrixEl = root.querySelector('[data-th-matrix]');
  const badge = root.querySelector('[data-th-badge]');

  function draw() {
    let tp = 0, fp = 0, fn = 0, tn = 0;
    for (const [prob, y] of samples) {
      const pred = prob >= threshold ? 1 : 0;
      if (pred === 1 && y === 1) tp++;
      else if (pred === 1 && y === 0) fp++;
      else if (pred === 0 && y === 1) fn++;
      else tn++;
    }
    const prec = tp + fp ? tp / (tp + fp) : 0;
    const rec = tp + fn ? tp / (tp + fn) : 0;
    const f1 = prec + rec ? (2 * prec * rec) / (prec + rec) : 0;
    const cost = 5 * fn + fp;

    valEl.textContent = threshold.toFixed(2);
    matrixEl.innerHTML =
      '<div class="cm-cell good"><small>True Positive (TP)</small><strong>' + tp + '</strong></div>' +
      '<div class="cm-cell warn"><small>False Positive (FP)</small><strong>' + fp + '</strong></div>' +
      '<div class="cm-cell bad"><small>False Negative (FN)</small><strong>' + fn + '</strong></div>' +
      '<div class="cm-cell neutral"><small>True Negative (TN)</small><strong>' + tn + '</strong></div>';

    root.querySelector('[data-th-p]').textContent = Math.round(prec * 100) + '%';
    root.querySelector('[data-th-r]').textContent = Math.round(rec * 100) + '%';
    root.querySelector('[data-th-f1]').textContent = f1.toFixed(2);
    root.querySelector('[data-th-cost]').textContent = String(cost);
    badge.textContent = rec >= 0.85 ? 'High recall' : prec >= 0.85 ? 'High precision' : 'Balanced';
    badge.dataset.tone = cost <= 8 ? 'good' : 'amber';
  }

  input.addEventListener('input', () => { threshold = Number(input.value); draw(); });
  draw();
}

/* 3. Neural Activation & Gradient Saturation Lab */
function renderActivationLab(root) {
  let fnName = 'relu', w1 = 1.0, w2 = -1.5, bias = 0.2;
  const x1 = 1.0, x2 = 1.0;

  const fns = {
    relu: { f: (z) => Math.max(0, z), df: (z) => (z > 0 ? 1 : 0), label: 'ReLU(z) = max(0, z)' },
    sigmoid: { f: (z) => 1 / (1 + Math.exp(-z)), df: (z) => { const s = 1 / (1 + Math.exp(-z)); return s * (1 - s); }, label: 'σ(z) = 1 / (1 + e⁻ᶻ)' },
    tanh: { f: (z) => Math.tanh(z), df: (z) => 1 - Math.tanh(z) ** 2, label: 'tanh(z)' }
  };

  root.innerHTML =
    '<section class="vlab" data-vlab="activation" aria-label="Interactive neuron activation lab">' +
      '<div class="vlab-head"><span>INTERACTIVE LAB · NEURON &amp; ACTIVATION</span><span class="vlab-badge" data-act-formula>ReLU(z)</span></div>' +
      '<div class="vlab-body">' +
        '<h3>Inspect pre-activation z, output a, and local gradient σ\'(z)</h3>' +
        '<p class="muted">Fixed input x = [1.0, 1.0]. Adjust weights and bias to see dead ReLUs and sigmoid saturation directly.</p>' +
        '<div class="vlab-toggle-row">' +
          '<button type="button" class="filter-chip" data-act-fn="relu" aria-pressed="true">ReLU</button>' +
          '<button type="button" class="filter-chip" data-act-fn="sigmoid" aria-pressed="false">Sigmoid</button>' +
          '<button type="button" class="filter-chip" data-act-fn="tanh" aria-pressed="false">Tanh</button>' +
        '</div>' +
        '<div class="vlab-canvas" data-act-svg></div>' +
        '<div class="vlab-sliders-3">' +
          '<label class="vlab-slider"><span>w₁: <strong data-act-w1>1.0</strong></span><input type="range" min="-3" max="3" step="0.2" value="1.0" data-act-w1-in></label>' +
          '<label class="vlab-slider"><span>w₂: <strong data-act-w2>-1.5</strong></span><input type="range" min="-3" max="3" step="0.2" value="-1.5" data-act-w2-in></label>' +
          '<label class="vlab-slider"><span>bias b: <strong data-act-b>0.2</strong></span><input type="range" min="-3" max="3" step="0.2" value="0.2" data-act-b-in></label>' +
        '</div>' +
        '<div class="vlab-stats">' +
          '<div><small>Pre-act z</small><strong data-act-z>-0.30</strong></div>' +
          '<div><small>Output a</small><strong data-act-a>0.00</strong></div>' +
          '<div><small>Derivative σ\'(z)</small><strong data-act-df>0.00</strong></div>' +
          '<div><small>Signal</small><strong data-act-note>Zero grad</strong></div>' +
        '</div>' +
      '</div>' +
    '</section>';

  const svgWrap = root.querySelector('[data-act-svg]');
  function draw() {
    const fn = fns[fnName];
    const z = w1 * x1 + w2 * x2 + bias;
    const a = fn.f(z), d = fn.df(z);

    root.querySelector('[data-act-formula]').textContent = fn.label;
    root.querySelector('[data-act-w1]').textContent = w1.toFixed(1);
    root.querySelector('[data-act-w2]').textContent = w2.toFixed(1);
    root.querySelector('[data-act-b]').textContent = bias.toFixed(1);
    root.querySelector('[data-act-z]').textContent = z.toFixed(2);
    root.querySelector('[data-act-a]').textContent = a.toFixed(3);
    root.querySelector('[data-act-df]').textContent = d.toFixed(3);
    root.querySelector('[data-act-note]').textContent = d < 0.05 ? 'Saturated / dead' : 'Healthy grad';

    const W = 520, H = 165, pad = 28;
    const minZ = -5, maxZ = 5, minY = fnName === 'tanh' ? -1.2 : -0.2, maxY = fnName === 'relu' ? 5.2 : 1.2;
    const sx = (v) => pad + ((Math.max(minZ, Math.min(maxZ, v)) - minZ) / (maxZ - minZ)) * (W - 2 * pad);
    const sy = (v) => H - pad - ((Math.max(minY, Math.min(maxY, v)) - minY) / (maxY - minY)) * (H - 2 * pad);

    let path = '';
    for (let i = 0; i <= 80; i++) {
      const zv = minZ + (i / 80) * (maxZ - minZ);
      path += (i === 0 ? 'M' : 'L') + sx(zv).toFixed(1) + ' ' + sy(fn.f(zv)).toFixed(1);
    }
    svgWrap.innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Activation function graph">' +
        '<line x1="' + pad + '" y1="' + sy(0).toFixed(1) + '" x2="' + (W - pad) + '" y2="' + sy(0).toFixed(1) + '" stroke="#2c4034"/>' +
        '<line x1="' + sx(0).toFixed(1) + '" y1="' + pad + '" x2="' + sx(0).toFixed(1) + '" y2="' + (H - pad) + '" stroke="#2c4034"/>' +
        '<path d="' + path + '" fill="none" stroke="#b7e9c9" stroke-width="2.2"/>' +
        '<circle cx="' + sx(z).toFixed(1) + '" cy="' + sy(a).toFixed(1) + '" r="6" fill="#e6c27a" stroke="#0d1411" stroke-width="2"/>' +
      '</svg>';
  }

  root.querySelectorAll('[data-act-fn]').forEach((b) => b.addEventListener('click', () => {
    fnName = b.dataset.actFn;
    root.querySelectorAll('[data-act-fn]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    draw();
  }));
  root.querySelector('[data-act-w1-in]').addEventListener('input', (e) => { w1 = Number(e.target.value); draw(); });
  root.querySelector('[data-act-w2-in]').addEventListener('input', (e) => { w2 = Number(e.target.value); draw(); });
  root.querySelector('[data-act-b-in]').addEventListener('input', (e) => { bias = Number(e.target.value); draw(); });
  draw();
}

/* 4. Scaled Dot-Product Attention & Softmax Temperature Heatmap Lab */
function renderAttentionLab(root) {
  const tokens = ['The', 'model', 'predicted', 'tokens'];
  const rawLogits = [
    [1.4, 0.2, -0.3, -0.5],
    [0.3, 1.8, 0.9, 0.4],
    [-0.1, 1.5, 1.2, 1.1],
    [-0.4, 0.7, 1.9, 1.3]
  ];
  const values = [2.0, 6.0, 9.0, 4.0];
  let temp = 1.0;
  let causal = false;

  root.innerHTML =
    '<section class="vlab" data-vlab="attention" aria-label="Interactive attention heatmap lab">' +
      '<div class="vlab-head"><span>INTERACTIVE LAB · SELF-ATTENTION HEATMAP</span><span class="vlab-badge" data-att-mode>Bidirectional</span></div>' +
      '<div class="vlab-body">' +
        '<h3>Softmax temperature &amp; causal masking</h3>' +
        '<p class="muted">Adjust temperature τ (or toggle causal masking) to see how attention weights redistribute across tokens while each row still sums to 1.00.</p>' +
        '<div class="vlab-controls-grid">' +
          '<label class="vlab-slider"><span>Temperature (τ): <strong data-att-t>1.00</strong></span><input type="range" min="0.2" max="2.5" step="0.1" value="1.0" data-att-t-in></label>' +
          '<label class="analysis-toggle"><input type="checkbox" data-att-causal> Apply causal mask (j ≤ i)</label>' +
        '</div>' +
        '<div class="att-matrix" data-att-grid></div>' +
      '</div>' +
    '</section>';

  const gridEl = root.querySelector('[data-att-grid]');
  const tLabel = root.querySelector('[data-att-t]');
  const modeBadge = root.querySelector('[data-att-mode]');

  function softmaxRow(row, rowIdx) {
    const scaled = row.map((v, colIdx) => (causal && colIdx > rowIdx ? -1e9 : v / temp));
    const m = Math.max(...scaled);
    const exps = scaled.map((v) => (v < -1e8 ? 0 : Math.exp(v - m)));
    const sum = exps.reduce((a, b) => a + b, 0) || 1;
    return exps.map((e) => e / sum);
  }

  function draw() {
    tLabel.textContent = temp.toFixed(2);
    modeBadge.textContent = causal ? 'Causal (decoder)' : 'Bidirectional';
    modeBadge.dataset.tone = causal ? 'amber' : 'good';

    let html = '<div class="att-row att-head"><span>Query \\ Key</span>' +
      tokens.map((tk) => '<span>' + escapeHTML(tk) + '</span>').join('') +
      '<span>Output</span></div>';

    tokens.forEach((tk, i) => {
      const weights = softmaxRow(rawLogits[i], i);
      const outVal = weights.reduce((acc, w, j) => acc + w * values[j], 0);
      html += '<div class="att-row"><span class="att-tok">' + escapeHTML(tk) + '</span>' +
        weights.map((w, j) => {
          const masked = causal && j > i;
          const alpha = masked ? 0.04 : (0.1 + w * 0.72).toFixed(2);
          const ink = !masked && w >= 0.55 ? ';color:#0d2217;font-weight:600' : '';
          return '<span class="att-cell' + (masked ? ' masked' : '') + '" style="background:rgba(183,233,201,' + alpha + ')' + ink + '">' + (masked ? '—' : w.toFixed(2)) + '</span>';
        }).join('') +
        '<span class="att-out">' + outVal.toFixed(2) + '</span></div>';
    });
    gridEl.innerHTML = html;
  }

  root.querySelector('[data-att-t-in]').addEventListener('input', (e) => { temp = Number(e.target.value); draw(); });
  root.querySelector('[data-att-causal]').addEventListener('change', (e) => { causal = e.target.checked; draw(); });
  draw();
}

/* 5. RAG Chunking, Overlap & Top-k Retrieval Budget Lab */
function renderRagLab(root) {
  let chunkSize = 256, overlapPct = 15, topK = 4;

  root.innerHTML =
    '<section class="vlab" data-vlab="rag" aria-label="Interactive RAG chunking and retrieval simulator">' +
      '<div class="vlab-head"><span>INTERACTIVE LAB · RAG CHUNKING &amp; RETRIEVAL</span><span class="vlab-badge" data-rag-badge>Balanced</span></div>' +
      '<div class="vlab-body">' +
        '<h3>Balance recall, context budget, and latency</h3>' +
        '<p class="muted">Tune chunk size, overlap, and top-k for a 2,400-token technical document and inspect the retrieval trade-offs.</p>' +
        '<div class="vlab-sliders-3">' +
          '<label class="vlab-slider"><span>Chunk size: <strong data-rag-cs>256</strong> tok</span><input type="range" min="64" max="512" step="64" value="256" data-rag-cs-in></label>' +
          '<label class="vlab-slider"><span>Overlap: <strong data-rag-ov>15</strong>%</span><input type="range" min="0" max="30" step="5" value="15" data-rag-ov-in></label>' +
          '<label class="vlab-slider"><span>Top-k: <strong data-rag-k>4</strong> chunks</span><input type="range" min="1" max="8" step="1" value="4" data-rag-k-in></label>' +
        '</div>' +
        '<div class="vlab-stats">' +
          '<div><small>Indexed chunks</small><strong data-rag-count>11</strong></div>' +
          '<div><small>Prompt context</small><strong data-rag-ctx>1,024 tok</strong></div>' +
          '<div><small>Est. Recall@k</small><strong data-rag-rec>84%</strong></div>' +
          '<div><small>Noise risk</small><strong data-rag-noise>Low</strong></div>' +
        '</div>' +
      '</div>' +
    '</section>';

  function draw() {
    const docTokens = 2400;
    const stride = Math.max(32, Math.round(chunkSize * (1 - overlapPct / 100)));
    const chunks = Math.ceil((docTokens - chunkSize) / stride) + 1;
    const ctxTokens = chunkSize * topK;
    const baseRecall = Math.min(0.97, 0.42 + 0.11 * Math.log2(topK + 1) + (overlapPct / 100) * 0.22 + (chunkSize >= 192 && chunkSize <= 384 ? 0.12 : 0.04));
    const noise = ctxTokens > 2200 ? 'High' : ctxTokens > 1200 ? 'Moderate' : 'Low';

    root.querySelector('[data-rag-cs]').textContent = String(chunkSize);
    root.querySelector('[data-rag-ov]').textContent = String(overlapPct);
    root.querySelector('[data-rag-k]').textContent = String(topK);
    root.querySelector('[data-rag-count]').textContent = String(chunks);
    root.querySelector('[data-rag-ctx]').textContent = ctxTokens.toLocaleString() + ' tok';
    root.querySelector('[data-rag-rec]').textContent = Math.round(baseRecall * 100) + '%';
    root.querySelector('[data-rag-noise]').textContent = noise;

    const badge = root.querySelector('[data-rag-badge]');
    badge.textContent = noise === 'High' ? 'Context bloat' : baseRecall >= 0.82 ? 'High recall' : 'Tight budget';
    badge.dataset.tone = noise === 'High' ? 'danger' : baseRecall >= 0.82 ? 'good' : 'amber';
  }

  root.querySelector('[data-rag-cs-in]').addEventListener('input', (e) => { chunkSize = Number(e.target.value); draw(); });
  root.querySelector('[data-rag-ov-in]').addEventListener('input', (e) => { overlapPct = Number(e.target.value); draw(); });
  root.querySelector('[data-rag-k-in]').addEventListener('input', (e) => { topK = Number(e.target.value); draw(); });
  draw();
}

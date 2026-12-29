/* Persistent In-Browser Python 3 & NumPy Sandbox Scratchpad */
const SANDBOX_PRESETS = [
  {
    id: 'numpy-attention',
    name: 'NumPy · Scaled Dot-Product Attention',
    code: `import numpy as np

# 3 tokens, embedding dim d_k = 4
Q = np.array([[1.0, 0.0, 1.0, 0.0],
              [0.0, 1.0, 0.0, 1.0],
              [1.0, 1.0, 0.0, 0.0]])
K = Q.copy()
V = np.array([[2.0, 0.0],
              [0.0, 6.0],
              [4.0, 4.0]])

scores = (Q @ K.T) / np.sqrt(Q.shape[-1])
# Causal mask: forbid attending to future tokens
mask = np.triu(np.ones_like(scores), k=1) * -1e9
shifted = scores + mask - np.max(scores + mask, axis=-1, keepdims=True)
weights = np.exp(shifted) / np.sum(np.exp(shifted), axis=-1, keepdims=True)
output = weights @ V

print("Attention weights:\\n", np.round(weights, 3))
print("\\nContextual outputs:\\n", np.round(output, 3))
`
  },
  {
    id: 'gradient-descent',
    name: 'Python · Gradient Descent Trajectory',
    code: `# Minimize L(w) = (w - 3)^2 + 1
w = -4.0
lr = 0.2

for step in range(1, 11):
    grad = 2 * (w - 3.0)
    w -= lr * grad
    loss = (w - 3.0) ** 2 + 1.0
    print(f"step {step:02d} | w={w:+.4f} | grad={grad:+.4f} | loss={loss:.4f}")
`
  },
  {
    id: 'numpy-broadcasting',
    name: 'NumPy · Column Standardization (Train-Only)',
    code: `import numpy as np

X_train = np.array([[10.0, 100.0],
                    [12.0, 110.0],
                    [14.0, 120.0]])
X_val   = np.array([[15.0, 130.0]])

mean = X_train.mean(axis=0, keepdims=True)
std  = X_train.std(axis=0, keepdims=True)

X_train_z = (X_train - mean) / std
X_val_z   = (X_val - mean) / std

print("Train mean:", mean.ravel(), "std:", np.round(std.ravel(), 3))
print("Standardized train:\\n", np.round(X_train_z, 3))
print("Standardized val (using train stats):\\n", np.round(X_val_z, 3))
`
  },
  {
    id: 'metrics-cost',
    name: 'Python · Threshold Sweep & Cost Optimization',
    code: `scored = [(0.92, 1), (0.81, 1), (0.74, 0), (0.63, 1), (0.55, 0),
          (0.47, 1), (0.39, 0), (0.28, 1), (0.19, 0), (0.08, 0)]

for tau in [0.25, 0.40, 0.50, 0.65, 0.80]:
    tp = sum(1 for p, y in scored if p >= tau and y == 1)
    fp = sum(1 for p, y in scored if p >= tau and y == 0)
    fn = sum(1 for p, y in scored if p <  tau and y == 1)
    prec = tp / (tp + fp) if (tp + fp) else 0.0
    rec  = tp / (tp + fn) if (tp + fn) else 0.0
    cost = 5 * fn + fp
    print(f"tau={tau:.2f} | TP={tp} FP={fp} FN={fn} | P={prec:.2f} R={rec:.2f} | cost={cost}")
`
  },
  {
    id: 'blank',
    name: 'Blank Python 3 Script',
    code: `# Write any Python 3 or NumPy code here and press Cmd/Ctrl+Enter to run\nprint("Hello from learnAI Python Sandbox!")\n`
  }
];

let activeSnippetId = null;

function ensureSnippets() {
  if (!Array.isArray(metrics.snippets)) metrics.snippets = [];
  if (typeof metrics.sandboxCode !== 'string') metrics.sandboxCode = SANDBOX_PRESETS[0].code;
  return metrics.snippets;
}

function renderSandboxSavedList() {
  const list = $('#sandboxSavedList');
  if (!list) return;
  const snippets = ensureSnippets();
  if (!snippets.length) {
    list.innerHTML = '<p class="subtle" style="margin:0;font-size:12.5px">No saved snippets yet. Click “Save snippet” to keep reusable experiments in your cloud workspace.</p>';
    return;
  }
  list.innerHTML = snippets.map((sn) =>
    '<div class="snippet-row' + (sn.id === activeSnippetId ? ' active' : '') + '">' +
      '<button type="button" class="snippet-open" data-sn-open="' + escapeHTML(sn.id) + '">' + escapeHTML(sn.name) + '</button>' +
      '<button type="button" class="snippet-del" data-sn-del="' + escapeHTML(sn.id) + '" aria-label="Delete snippet ' + escapeHTML(sn.name) + '">×</button>' +
    '</div>'
  ).join('');

  list.querySelectorAll('[data-sn-open]').forEach((b) => {
    b.addEventListener('click', () => {
      const sn = ensureSnippets().find((x) => x.id === b.dataset.snOpen);
      if (!sn) return;
      activeSnippetId = sn.id;
      $('#sandboxCode').value = sn.code;
      metrics.sandboxCode = sn.code;
      writeMetrics();
      metricText('sandboxStatus', 'Loaded “' + sn.name + '”');
      renderSandboxSavedList();
    });
  });

  list.querySelectorAll('[data-sn-del]').forEach((b) => {
    b.addEventListener('click', () => {
      metrics.snippets = ensureSnippets().filter((x) => x.id !== b.dataset.snDel);
      if (activeSnippetId === b.dataset.snDel) activeSnippetId = null;
      writeMetrics();
      renderSandboxSavedList();
      toast('Snippet deleted');
    });
  });
}

function wireSandbox() {
  const editor = $('#sandboxCode');
  const presetSel = $('#sandboxPreset');
  const runBtn = $('#sandboxRun');
  const consoleEl = $('#sandboxConsole');
  const statusEl = $('#sandboxStatus');
  if (!editor || !presetSel || !runBtn) return;

  presetSel.innerHTML = SANDBOX_PRESETS.map((p) =>
    '<option value="' + escapeHTML(p.id) + '">' + escapeHTML(p.name) + '</option>'
  ).join('');

  ensureSnippets();
  editor.value = metrics.sandboxCode || SANDBOX_PRESETS[0].code;

  editor.addEventListener('input', () => {
    metrics.sandboxCode = editor.value.slice(0, 12000);
    writeMetrics();
  });

  presetSel.addEventListener('change', () => {
    const p = SANDBOX_PRESETS.find((x) => x.id === presetSel.value);
    if (!p) return;
    activeSnippetId = null;
    editor.value = p.code;
    metrics.sandboxCode = p.code;
    writeMetrics();
    if (consoleEl) consoleEl.hidden = true;
    metricText('sandboxStatus', 'Preset loaded · ⌘↵ to run');
    renderSandboxSavedList();
  });

  const execute = async () => {
    runBtn.disabled = true;
    const res = await runPythonCode(editor.value, [], (st) => { metricText('sandboxStatus', st); });
    runBtn.disabled = false;
    metricText('sandboxStatus', res.ok ? 'Ran in ' + res.ms + ' ms' : 'Error');
    renderPythonResult(consoleEl, res);
  };

  runBtn.addEventListener('click', execute);
  attachEditorShortcuts(editor, execute);

  $('#sandboxClear').addEventListener('click', () => {
    if (consoleEl) { consoleEl.hidden = true; consoleEl.innerHTML = ''; }
    metricText('sandboxStatus', 'Output cleared');
  });

  $('#sandboxDownload').addEventListener('click', () => {
    const blob = new Blob([editor.value || ''], { type: 'text/x-python;charset=utf-8' });
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = 'learnai-sandbox.py';
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
    toast('Downloaded learnai-sandbox.py');
  });

  $('#sandboxSave').addEventListener('click', () => {
    const name = prompt('Snippet title:', 'Experiment ' + (ensureSnippets().length + 1));
    if (!name || !name.trim()) return;
    const clean = name.trim().slice(0, 60);
    const id = 'sn-' + Date.now();
    const list = ensureSnippets();
    if (list.length >= 20) list.shift();
    list.push({ id, name: clean, code: editor.value.slice(0, 12000) });
    activeSnippetId = id;
    writeMetrics();
    renderSandboxSavedList();
    toast('Saved snippet “' + clean + '”');
  });

  renderSandboxSavedList();
}

/* Lazy-loaded Pyodide WebAssembly Python 3 execution engine */
const PYODIDE_INDEX = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
let pyodideReady = null;
let pyodideInstance = null;

function loadPyodideRuntime(onStatus) {
  if (pyodideInstance) return Promise.resolve(pyodideInstance);
  if (pyodideReady) return pyodideReady;
  if (onStatus) onStatus('Loading Python 3 runtime (first run only)…');

  pyodideReady = new Promise((resolve, reject) => {
    const finishLoad = async () => {
      try {
        if (typeof window.loadPyodide !== 'function') {
          throw new Error('Pyodide loader unavailable.');
        }
        const py = await window.loadPyodide({ indexURL: PYODIDE_INDEX });
        pyodideInstance = py;
        resolve(py);
      } catch (err) {
        pyodideReady = null;
        reject(err);
      }
    };

    if (typeof window.loadPyodide === 'function') {
      finishLoad();
      return;
    }

    const script = document.createElement('script');
    script.src = PYODIDE_INDEX + 'pyodide.js';
    script.async = true;
    script.onload = finishLoad;
    script.onerror = () => {
      pyodideReady = null;
      reject(new Error('Could not load the Python WebAssembly runtime. Check your network connection or run locally with python3.'));
    };
    document.head.appendChild(script);
  });

  return pyodideReady;
}

let numpyLoaded = false;

async function runPythonCode(code, checks, onStatus) {
  const started = performance.now();
  try {
    const py = await loadPyodideRuntime(onStatus);
    const src = String(code || '');
    if (!numpyLoaded && /\b(import\s+numpy|from\s+numpy)\b/.test(src)) {
      if (onStatus) onStatus('Loading NumPy (first run only)…');
      await py.loadPackage('numpy');
      numpyLoaded = true;
    }
    if (onStatus) onStatus('Running Python…');

    py.globals.set('__lai_user_code__', src);
    py.globals.set('__lai_checks_json__', JSON.stringify(Array.isArray(checks) ? checks : []));

    const rawResult = await py.runPythonAsync(`
import io, json, sys, traceback, contextlib

_stdout = io.StringIO()
_stderr = io.StringIO()
_ns = {"__name__": "__main__"}
_ok = True
_error = ""

with contextlib.redirect_stdout(_stdout), contextlib.redirect_stderr(_stderr):
    try:
        exec(__lai_user_code__, _ns)
    except Exception:
        _ok = False
        _error = traceback.format_exc()

_check_results = []
_checks = json.loads(__lai_checks_json__)
if _checks:
    _ns["__stdout__"] = _stdout.getvalue()
    for _c in _checks:
        _label = _c.get("label", "Check")
        _test = _c.get("test", "")
        if not _ok:
            _check_results.append({"label": _label, "passed": False, "detail": "Fix runtime error first"})
            continue
        try:
            exec(_test, _ns)
            _check_results.append({"label": _label, "passed": True, "detail": "Passed"})
        except AssertionError as _ae:
            _check_results.append({"label": _label, "passed": False, "detail": str(_ae) or "Assertion failed"})
        except Exception as _ex:
            _check_results.append({"label": _label, "passed": False, "detail": f"{type(_ex).__name__}: {_ex}"})

json.dumps({
    "ok": _ok,
    "stdout": _stdout.getvalue(),
    "stderr": _stderr.getvalue(),
    "error": _error,
    "checks": _check_results
})
`);

    const parsed = JSON.parse(rawResult);
    parsed.ms = Math.max(1, Math.round(performance.now() - started));
    return parsed;
  } catch (err) {
    return {
      ok: false,
      stdout: '',
      stderr: '',
      error: err && err.message ? err.message : 'Python execution failed.',
      checks: [],
      ms: Math.max(1, Math.round(performance.now() - started))
    };
  }
}

function attachEditorShortcuts(textarea, onRun) {
  textarea.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      if (onRun) onRun();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const val = textarea.value;
      textarea.value = val.slice(0, start) + '    ' + val.slice(end);
      textarea.selectionStart = textarea.selectionEnd = start + 4;
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
}

function renderPythonResult(consoleEl, res) {
  if (!consoleEl) return;
  consoleEl.hidden = false;
  let html = '<div class="py-console-label">Output · ' + res.ms + ' ms</div>';
  if (res.stdout) {
    html += '<pre>' + escapeHTML(res.stdout) + '</pre>';
  }
  if (res.stderr) {
    html += '<pre class="err">' + escapeHTML(res.stderr) + '</pre>';
  }
  if (res.error) {
    html += '<pre class="err">' + escapeHTML(res.error) + '</pre>';
  }
  if (!res.stdout && !res.stderr && !res.error && (!res.checks || !res.checks.length)) {
    html += '<pre>(no output)</pre>';
  }
  if (res.checks && res.checks.length) {
    html += '<div class="py-checks-list">';
    for (const c of res.checks) {
      html += '<div class="py-check-item ' + (c.passed ? 'pass' : 'fail') + '">';
      html += '<span>' + (c.passed ? '✓' : '✕') + '</span>';
      html += '<span><strong>' + escapeHTML(c.label) + '</strong>' + (c.passed ? '' : ' — ' + escapeHTML(c.detail)) + '</span>';
      html += '</div>';
    }
    html += '</div>';
  }
  const hasFailure = Boolean(res.error) || (Array.isArray(res.checks) && res.checks.some((c) => !c.passed));
  if (hasFailure && typeof window.openStudyCoach === 'function') {
    html += '<div class="py-console-actions"><button type="button" class="py-ask-ai" data-ask-ai-debug>✦ Ask AI Tutor about this failure →</button></div>';
  }
  consoleEl.innerHTML = html;
  const askBtn = consoleEl.querySelector('[data-ask-ai-debug]');
  if (askBtn) {
    askBtn.addEventListener('click', () => {
      window.openStudyCoach('chat', 'Help me debug my latest run and failed checks without giving away the full answer yet.');
    });
  }
}

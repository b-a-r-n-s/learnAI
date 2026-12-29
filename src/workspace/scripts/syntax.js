/* Lightweight zero-dependency syntax highlighter for Python, SQL, JSON, and Shell */
function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

const PY_KEYWORDS = new Set([
  'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break',
  'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally',
  'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal',
  'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield',
  'SELECT', 'FROM', 'WHERE', 'GROUP', 'BY', 'ORDER', 'JOIN', 'ON', 'INSERT',
  'INTO', 'VALUES', 'UPDATE', 'SET', 'CREATE', 'TABLE', 'INDEX', 'AS', 'AND',
  'OR', 'NOT', 'NULL', 'PRIMARY', 'KEY', 'HAVING', 'LIMIT', 'DISTINCT', 'UNION'
]);

const PY_BUILTINS = new Set([
  'print', 'len', 'range', 'type', 'int', 'float', 'str', 'bool', 'list',
  'dict', 'set', 'tuple', 'sum', 'min', 'max', 'abs', 'round', 'sorted',
  'enumerate', 'zip', 'map', 'filter', 'any', 'all', 'open', 'isinstance',
  'super', 'property', 'staticmethod', 'classmethod', 'repr', 'id', 'hash',
  'ValueError', 'TypeError', 'KeyError', 'ZeroDivisionError', 'Exception',
  'RuntimeError', 'AssertionError', 'FileNotFoundError', 'math', 'json', 'csv'
]);

const TOKEN_RE = /(#[^\n]*|--[^\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

function highlightCode(source) {
  const text = String(source || '');
  let out = '';
  let lastIndex = 0;
  let match;
  TOKEN_RE.lastIndex = 0;
  while ((match = TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      out += escapeHTML(text.slice(lastIndex, match.index));
    }
    const tok = match[0];
    const esc = escapeHTML(tok);
    if (tok.startsWith('#') || tok.startsWith('--')) {
      out += '<span class="tok-com">' + esc + '</span>';
    } else if (tok.startsWith('"') || tok.startsWith("'")) {
      out += '<span class="tok-str">' + esc + '</span>';
    } else if (/^\d/.test(tok)) {
      out += '<span class="tok-num">' + esc + '</span>';
    } else if (PY_KEYWORDS.has(tok)) {
      out += '<span class="tok-kw">' + esc + '</span>';
    } else if (PY_BUILTINS.has(tok)) {
      out += '<span class="tok-bi">' + esc + '</span>';
    } else {
      const nextChar = text[TOKEN_RE.lastIndex];
      if (nextChar === '(') {
        out += '<span class="tok-fn">' + esc + '</span>';
      } else {
        out += esc;
      }
    }
    lastIndex = TOKEN_RE.lastIndex;
  }
  if (lastIndex < text.length) {
    out += escapeHTML(text.slice(lastIndex));
  }
  return out;
}

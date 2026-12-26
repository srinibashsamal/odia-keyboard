"use strict";

// textarea side of things: storage, undo/redo, caret edits, line numbers, stats + autosave

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const editor = $("#editor");
const editorWrap = $("#editorWrap");
const gutter = $("#gutter");
const gutterInner = $("#gutterInner");
const mirror = $("#mirror");
const lnBtn = $('[data-action="lineNumbers"]');
const saveState = $("#saveState");
const toastEl = $("#toast");

// everything in localStorage is prefixed with "ok."
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem("ok." + k);
      return v === null ? d : JSON.parse(v);
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem("ok." + k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  },
};

let toastTimer;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("show"), 1800);
}

// own undo/redo stack, setRangeText kills the native one
const editHistory = {
  stack: [],
  index: -1,
  lastPush: 0,
  lastKind: "",
  lastCursor: -1,
  lastCompStart: -1,
  limit: 300,
  snap() {
    return {
      v: editor.value,
      s: editor.selectionStart,
      e: editor.selectionEnd,
    };
  },
  push(kind = "type") {
    const now = Date.now();
    const cur = this.snap();
    const top = this.stack[this.index];
    if (top && top.v === cur.v) {
      top.s = cur.s;
      top.e = cur.e;
      return;
    }
    const lastChar = cur.v.charAt(cur.s - 1);
    // coalesce a burst of typing into one undo step
    const merge =
      kind === "type" &&
      this.lastKind === "type" &&
      now - this.lastPush < 900 &&
      this.index > 0 &&
      !/\s/.test(lastChar) &&
      (comp
        ? this.lastCompStart === comp.start // still the same word being composed
        : this.lastCursor === cur.s - 1);
    this.stack.length = this.index + 1;
    if (merge) this.stack[this.index] = cur;
    else {
      this.stack.push(cur);
      this.index++;
    }
    if (this.stack.length > this.limit) {
      this.stack.shift();
      this.index--;
    }
    this.lastPush = now;
    this.lastKind = kind;
    this.lastCursor = cur.s;
    this.lastCompStart = comp ? comp.start : -1;
    updateHistoryButtons();
  },
  apply(st) {
    editor.value = st.v;
    editor.setSelectionRange(st.s, st.e);
    this.lastKind = "";
    this.lastCursor = -1;
    comp = null; // the composed word went away with the undo, don't save it to recents
    endComposition();
    afterChange();
    updateHistoryButtons();
  },
  undo() {
    if (this.index > 0) {
      this.index--;
      this.apply(this.stack[this.index]);
    }
  },
  redo() {
    if (this.index < this.stack.length - 1) {
      this.index++;
      this.apply(this.stack[this.index]);
    }
  },
  reset() {
    this.stack = [this.snap()];
    this.index = 0;
    this.lastKind = "";
    updateHistoryButtons();
  },
};

const undoBtn = $('[data-action="undo"]');
const redoBtn = $('[data-action="redo"]');
function updateHistoryButtons() {
  undoBtn.disabled = editHistory.index <= 0;
  redoBtn.disabled = editHistory.index >= editHistory.stack.length - 1;
}

let lastSel = { s: 0, e: 0 };
const rememberSel = () => {
  lastSel = { s: editor.selectionStart, e: editor.selectionEnd };
};

function currentSel() {
  return document.activeElement === editor
    ? { s: editor.selectionStart, e: editor.selectionEnd }
    : {
        s: Math.min(lastSel.s, editor.value.length),
        e: Math.min(lastSel.e, editor.value.length),
      };
}

function insertText(text, kind = "type", remember = true) {
  endComposition();
  const { s, e } = currentSel();
  editor.setRangeText(text, s, e, "end");
  if (kind === "type" && remember) rememberRecent(text);
  rememberSel();
  editHistory.push(kind);
  afterChange();
  keepCaretVisible();
}

const segmenter =
  typeof Intl !== "undefined" && Intl.Segmenter
    ? new Intl.Segmenter("or", { granularity: "grapheme" })
    : null;

// delete one grapheme cluster, so a juktakhyara or C+matra goes in one press
function backspace() {
  if (phBackspace()) {
    keepCaretVisible();
    return;
  }
  endComposition();
  let { s, e } = currentSel();
  if (s === e) {
    if (s === 0) return;
    const before = editor.value.slice(0, s);
    if (segmenter) {
      // only the tail matters, no need to segment the whole document
      const from = Math.max(0, s - 32);
      const segments = Array.from(segmenter.segment(before.slice(from)));
      s = from + (segments.length ? segments[segments.length - 1].index : 0);
    } else {
      s -= Array.from(before).pop()?.length || 1;
    }
  }
  editor.setRangeText("", s, e, "end");
  rememberSel();
  editHistory.push("delete");
  afterChange();
  keepCaretVisible();
}

// copy the textarea's text metrics onto the hidden mirror
function syncMirror(cs) {
  const m = mirror.style;
  m.width = editor.clientWidth + "px"; // clientWidth = no scrollbar, padding included
  m.boxSizing = "border-box";
  m.paddingLeft = cs.paddingLeft;
  m.paddingRight = cs.paddingRight;
  m.fontStyle = cs.fontStyle;
  m.fontFamily = cs.fontFamily;
  m.fontSize = cs.fontSize;
  m.fontWeight = cs.fontWeight;
  m.lineHeight = cs.lineHeight;
  m.letterSpacing = cs.letterSpacing;
  m.wordSpacing = cs.wordSpacing;
  m.tabSize = cs.tabSize;
}

// virtual keys don't focus the editor, so the browser won't scroll to the caret for us
const CARET_MEASURE_LIMIT = 200000;
function keepCaretVisible() {
  if (document.activeElement === editor || !editor.clientWidth) return;
  const pos = editor.selectionEnd;
  if (editor.value.length > CARET_MEASURE_LIMIT) {
    if (pos / Math.max(1, editor.value.length) > 0.9)
      editor.scrollTop = editor.scrollHeight;
    return;
  }
  const cs = getComputedStyle(editor);
  syncMirror(cs);
  mirror.textContent = editor.value.slice(0, pos) + "\u200B";
  const padTop = parseFloat(cs.paddingTop) || 0;
  const padBottom = parseFloat(cs.paddingBottom) || 0;
  const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
  const bottom = padTop + mirror.getBoundingClientRect().height;
  mirror.textContent = "";
  const top = bottom - lh;
  if (top < editor.scrollTop) editor.scrollTop = Math.max(0, top - padTop);
  else if (bottom > editor.scrollTop + editor.clientHeight)
    editor.scrollTop = bottom - editor.clientHeight + padBottom;
}

// line numbers are per logical line; soft-wrapped rows get measured in the mirror.
// heights are cached by line text, and only the rows around the viewport exist
// in the DOM, so long documents stay cheap to scroll and edit
const LN_MEASURE_LIMIT = 20000; // past this, every line counts as one row
const LN_OVERSCAN = 20; // extra rows rendered above and below the viewport
let lnOn = true;
let lnRaf = 0;
let lnActive = -1;
let lnTops = new Float64Array(2); // lnTops[i] = offset of line i, lnTops[n] = total
let lnCount = 1;
let lnFirst = -1;
let lnLast = -1;
const lnHeights = new Map(); // line text -> wrapped height in px
let lnLayoutKey = "";

function scheduleLines() {
  if (!lnOn || lnRaf) return;
  lnRaf = requestAnimationFrame(() => {
    lnRaf = 0;
    renderLines();
  });
}

// fonts that finish loading change the metrics without changing any style
function invalidateLineCache() {
  lnHeights.clear();
  lnLayoutKey = "";
  scheduleLines();
}

function measureLines(texts) {
  const frag = document.createDocumentFragment();
  texts.forEach((t) => {
    const d = document.createElement("div");
    d.textContent = t || "\u200B"; // zero-width space so empty lines don't collapse
    frag.appendChild(d);
  });
  mirror.textContent = "";
  mirror.appendChild(frag);
  const kids = mirror.children;
  for (let i = 0; i < texts.length; i++)
    lnHeights.set(texts[i], kids[i].getBoundingClientRect().height);
  mirror.textContent = "";
}

function renderLines() {
  if (!lnOn || editor.clientWidth === 0) return;
  const lines = editor.value.split("\n");
  const n = lines.length;
  lnCount = n;
  gutter.style.setProperty("--digits", String(Math.max(2, String(n).length)));

  const cs = getComputedStyle(editor);
  const key = [
    editor.clientWidth,
    cs.fontFamily,
    cs.fontSize,
    cs.fontWeight,
    cs.lineHeight,
    cs.letterSpacing,
    cs.wordSpacing,
    cs.tabSize,
    cs.paddingLeft,
    cs.paddingRight,
  ].join("|");
  if (key !== lnLayoutKey || lnHeights.size > LN_MEASURE_LIMIT * 4) {
    lnHeights.clear();
    lnLayoutKey = key;
  }

  const measure = n <= LN_MEASURE_LIMIT;
  const missing = new Set();
  if (!lnHeights.has("")) missing.add("");
  if (measure) for (const l of lines) if (!lnHeights.has(l)) missing.add(l);
  if (missing.size) {
    syncMirror(cs);
    measureLines(Array.from(missing));
  }

  const row = lnHeights.get("");
  const tops = new Float64Array(n + 1);
  for (let i = 0; i < n; i++)
    tops[i + 1] = tops[i] + (measure ? lnHeights.get(lines[i]) : row);
  lnTops = tops;

  lnFirst = lnLast = -1; // force the window to rebuild
  renderWindow();
  updateActiveLine();
}

// index of the line that contains offset y
function lineAt(y) {
  let lo = 0,
    hi = lnCount - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lnTops[mid] <= y) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

function renderWindow() {
  if (!lnOn) return;
  const top = editor.scrollTop;
  const first = Math.max(0, lineAt(top) - LN_OVERSCAN);
  const last = Math.min(
    lnCount - 1,
    lineAt(top + editor.clientHeight) + LN_OVERSCAN
  );
  if (first !== lnFirst || last !== lnLast) {
    const rows = gutterInner.children;
    const count = last - first + 1;
    if (rows.length < count) {
      const frag = document.createDocumentFragment();
      for (let i = rows.length; i < count; i++) {
        const d = document.createElement("div");
        d.className = "ln";
        frag.appendChild(d);
      }
      gutterInner.appendChild(frag);
    } else {
      while (rows.length > count) gutterInner.lastChild.remove();
    }
    for (let k = 0; k < count; k++) {
      const i = first + k;
      const r = rows[k];
      r.textContent = i + 1;
      r.style.height = lnTops[i + 1] - lnTops[i] + "px";
      r.classList.toggle("active", i === lnActive);
    }
    lnFirst = first;
    lnLast = last;
  }
  gutterInner.style.transform = `translateY(${lnTops[first] - top}px)`;
}

function syncGutterScroll() {
  renderWindow();
}

function updateActiveLine() {
  if (!lnOn) return;
  const pos = editor.selectionStart;
  let idx = 0;
  for (
    let i = editor.value.indexOf("\n");
    i !== -1 && i < pos;
    i = editor.value.indexOf("\n", i + 1)
  )
    idx++;
  if (idx === lnActive) return;
  const rows = gutterInner.children;
  const prev = rows[lnActive - lnFirst];
  if (lnActive >= lnFirst && prev) prev.classList.remove("active");
  const next = rows[idx - lnFirst];
  if (idx >= lnFirst && next) next.classList.add("active");
  lnActive = idx;
}

function setLineNumbers(on) {
  lnOn = on;
  editorWrap.classList.toggle("show-lines", on);
  lnBtn.setAttribute("aria-pressed", String(on));
  lnBtn.setAttribute(
    "aria-label",
    (on ? "Hide" : "Show") + " line numbers (Alt+L)"
  );
  store.set("lineNumbers", on);
  if (on) {
    lnActive = -1;
    scheduleLines();
  }
}

editor.addEventListener("scroll", syncGutterScroll, { passive: true });
if ("ResizeObserver" in window)
  new ResizeObserver(scheduleLines).observe(editor);
else window.addEventListener("resize", scheduleLines);
if (document.fonts) {
  if (document.fonts.ready) document.fonts.ready.then(invalidateLineCache);
  if (document.fonts.addEventListener)
    document.fonts.addEventListener("loadingdone", invalidateLineCache);
}

let saveTimer;
function afterChange() {
  scheduleStats();
  scheduleLines();
  scheduleSave();
}

const SAVE_LABELS = {
  saved: "Saved locally",
  saving: "Saving…",
  error: "Not saved",
};
function setSaveStatus(state) {
  saveState.dataset.state = state;
  const text = SAVE_LABELS[state];
  if (saveState.textContent !== text) saveState.textContent = text;
  saveState.title =
    state === "error"
      ? "Browser storage unavailable or full. Export your text to keep a copy."
      : text;
}
function scheduleSave() {
  setSaveStatus("saving");
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    setSaveStatus(store.set("text", editor.value) ? "saved" : "error");
  }, 400);
}

// whole-text regex passes instead of a per-character loop; same counts as before
// odia code points that are letters (\p{L}): no vowel signs, virama or digits
const ODIA_LETTERS =
  /[\u0B05-\u0B0C\u0B0F\u0B10\u0B13-\u0B28\u0B2A-\u0B30\u0B32\u0B33\u0B35-\u0B39\u0B3D\u0B5C\u0B5D\u0B5F-\u0B61\u0B71]/g;
const SURROGATE_PAIR = /[\uD800-\uDBFF][\uDC00-\uDFFF]/g;
const WORD_RUN = /[^\s\u0964\u0965]+/g;
const HAS_ALNUM = /[\p{L}\p{N}]/u;
const LINE_BREAK = /\r\n?|\n/g;
const CONJUNCT = /\u0B4D\u200D?[\u0B15-\u0B39\u0B5C\u0B5D\u0B5F\u0B71]/g;

function countMatches(re, v) {
  re.lastIndex = 0;
  let n = 0;
  while (re.exec(v)) n++;
  return n;
}
function textStats(v) {
  let words = 0;
  WORD_RUN.lastIndex = 0;
  for (let m; (m = WORD_RUN.exec(v)); ) if (HAS_ALNUM.test(m[0])) words++;
  return {
    chars: v.length - countMatches(SURROGATE_PAIR, v), // code points, not UTF-16 units
    letters: countMatches(ODIA_LETTERS, v),
    words,
    lines: countMatches(LINE_BREAK, v) + 1,
    conjuncts: countMatches(CONJUNCT, v),
  };
}
function updateStats() {
  clearTimeout(statsTimer);
  statsTimer = null;
  for (const [key, value] of Object.entries(textStats(editor.value)))
    $("#stat" + key[0].toUpperCase() + key.slice(1)).textContent =
      value.toLocaleString();
  refreshCompactStats();
}
// stats walk the whole text, so don't redo them on every single keystroke;
// big documents wait a little longer
const STATS_LARGE = 100000;
let statsTimer = null;
function scheduleStats() {
  if (statsTimer) return;
  statsTimer = setTimeout(
    updateStats,
    editor.value.length > STATS_LARGE ? 400 : 120
  );
}
editor.addEventListener("input", (e) => {
  rememberSel();
  const t = e.inputType || "";
  if (t === "insertText" && !e.isComposing) rememberRecent(e.data || "", true);
  const kind = t.startsWith("delete")
    ? "delete"
    : t === "insertFromPaste" || t === "insertFromDrop"
    ? "paste"
    : t === "insertLineBreak"
    ? "enter"
    : "type";
  editHistory.push(kind);
  afterChange();
});
["select", "keyup", "mouseup", "focus", "blur"].forEach((ev) =>
  editor.addEventListener(ev, rememberSel)
);
document.addEventListener("selectionchange", () => {
  if (document.activeElement !== editor) return;
  rememberSel();
  updateActiveLine();
  if (comp && !compValid()) endComposition();
});

function flushSave() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  setSaveStatus(store.set("text", editor.value) ? "saved" : "error");
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) flushSave();
});
window.addEventListener("pagehide", flushSave);

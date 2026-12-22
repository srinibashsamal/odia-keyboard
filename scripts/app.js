"use strict";

// toolbar actions, import/export, theme, dialogs, shortcuts and startup

const fileInput = $("#fileInput");
const fontOut = $("#fontSizeOut");
const aboutDialog = $("#aboutDialog");
const conjDialog = $("#conjDialog");
const statsToggle = $("#statsToggle");
const prefFont = $("#prefFont");

// older browsers only have addListener on MediaQueryList
const onMediaChange = (mql, fn) =>
  mql.addEventListener
    ? mql.addEventListener("change", fn)
    : mql.addListener(fn);

const getTheme = () => {
  try {
    return localStorage.getItem("ok.theme") || "system";
  } catch {
    return "system";
  }
};
const setTheme = (v) => {
  try {
    localStorage.setItem("ok.theme", v);
  } catch {}
};

// limits come from the preferences slider so they live in one place
const FONT_MIN = Number(prefFont.min) || 14,
  FONT_MAX = Number(prefFont.max) || 56;
const mobileSize = matchMedia(
  "(max-width: 700px), (max-width: 900px) and (max-height: 480px) and (orientation: landscape)"
);
const fontKey = () =>
  mobileSize.matches ? "font.mobile.v2" : "font.desktop.v2";
const defaultSize = () => (mobileSize.matches ? 14 : 18);
let fontSize = store.get(fontKey(), defaultSize());

function applyFont() {
  fontSize = Math.max(
    FONT_MIN,
    Math.min(FONT_MAX, Number(fontSize) || defaultSize())
  );
  document.documentElement.style.setProperty("--editor-size", fontSize + "px");
  fontOut.textContent = fontSize;
  $('[data-action="fontDown"]').disabled = fontSize <= FONT_MIN;
  $('[data-action="fontUp"]').disabled = fontSize >= FONT_MAX;
  store.set(fontKey(), fontSize);
  scheduleLines();
}

function selectedText() {
  const { s, e } = currentSel();
  return s !== e ? editor.value.slice(s, e) : "";
}

async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    editor.focus({ preventScroll: true });
    editor.setSelectionRange(lastSel.s, lastSel.e);
    return ok;
  }
}

// date/time parts in IST, shared by the file name and the export header
function istParts(d = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const out = {};
  parts.forEach((p) => (out[p.type] = p.value));
  return out;
}

function timestamp() {
  const t = istParts();
  return `${t.year}${t.month}${t.day}-${t.hour}${t.minute}${t.second}`;
}

// header on top of exported .txt files
const EXPORT_META = {
  tool: "https://srinibashsamal.github.io/odia-keyboard/",
  source: "https://github.com/srinibashsamal/odia-keyboard",
};
const META_RULE = "=".repeat(59);

// gives something like "2026-12-09 19:38:56 IST (UTC+5:30)"
function generatedStamp(d = new Date()) {
  const t = istParts(d);
  return `${t.year}-${t.month}-${t.day} ${t.hour}:${t.minute}:${t.second} IST (UTC+5:30)`;
}

function exportHeader() {
  return [
    `Generated : ${generatedStamp()}`,
    `Tool      : ${EXPORT_META.tool}`,
    `Source    : ${EXPORT_META.source}`,
    META_RULE,
    "",
    "",
  ].join("\n");
}

// strip our own header when an exported file is imported back
function downloadMetadataEnabled() {
  return store.get(
    "exportMetadata",
    store.get("exportStats", true) && store.get("exportEncoding", true)
  );
}
function exportFooter(
  text,
  stats = downloadMetadataEnabled(),
  encoding = stats
) {
  if (!stats && !encoding) return "";
  const lines = ["", "", META_RULE, "Text Statistics", "-".repeat(59)];
  if (stats) {
    const t = textStats(text);
    lines.push(
      `Characters   : ${t.chars}`,
      `Odia letters : ${t.letters}`,
      `Words        : ${t.words}`,
      `Lines        : ${t.lines}`,
      `Conjuncts    : ${t.conjuncts} (approx.)`
    );
  }
  if (encoding)
    lines.push(
      "",
      "Encoding     : UTF-8 with BOM",
      "Format       : Plain text (.txt)",
      "Unicode      : Supported"
    );
  return lines.concat(META_RULE).join("\n");
}
function stripExportHeader(t) {
  if (
    !t.startsWith("Generated : ") ||
    !t.includes("Tool      : " + EXPORT_META.tool)
  )
    return t;
  const marker = "\n" + META_RULE + "\n",
    end = t.indexOf(marker);
  if (end === -1) return t;
  const body = t.slice(end + marker.length).replace(/^\n/, "");
  const at = body.lastIndexOf("\n\n" + META_RULE + "\nText Statistics\n");
  if (at >= 0) {
    const text = body.slice(0, at),
      footer = body.slice(at);
    if (
      [
        [true, true],
        [true, false],
        [false, true],
      ].some(([a, b]) => footer === exportFooter(text, a, b))
    )
      return text;
  }
  return body;
}

// text formatter (scripts/formatter.js); its rules are set in editor preferences
const FMT = window.OdiaFormatter || null;
const FORMAT_KEY = "formatOptions.v1";
// private-use char dropped in at the caret to see where it lands after formatting
const CARET_MARK = "\uE0FF";
function formatterOptions() {
  const saved = store.get(FORMAT_KEY, {});
  const opts = Object.assign(
    {},
    FMT ? FMT.DEFAULT_OPTIONS : {},
    saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {}
  );
  if (!Array.isArray(opts.exceptions)) opts.exceptions = [];
  if (!Array.isArray(opts.caseEndings))
    opts.caseEndings = FMT ? FMT.DEFAULT_CASE_ENDINGS : [];
  return opts;
}
const actions = {
  phonetic() {
    setPhonetic(!phOn);
    editor.focus({ preventScroll: true });
  },

  undo: () => editHistory.undo(),
  format() {
    if (!FMT) return toast("Formatter failed to load");
    if (!editor.value) return toast("Nothing to format");
    endComposition();
    const opts = formatterOptions();
    const { s, e } = currentSel();
    const whole = s === e;
    const from = whole ? 0 : s,
      to = whole ? editor.value.length : e;
    const src = editor.value.slice(from, to);
    const out = FMT.formatOdiaText(src, opts);
    if (out === src)
      return toast(
        whole ? "Text is already formatted" : "Selection is already formatted"
      );
    if (whole) {
      const marked = FMT.formatOdiaText(
        src.slice(0, s) + CARET_MARK + src.slice(s),
        opts
      );
      const at = marked.indexOf(CARET_MARK);
      const pos = Math.min(at < 0 ? out.length : at, out.length);
      editor.setRangeText(out, 0, src.length, "start");
      editor.setSelectionRange(pos, pos);
    } else {
      editor.setRangeText(out, from, to, "select");
    }
    rememberSel();
    editHistory.push("format");
    afterChange();
    keepCaretVisible();
    toast((whole ? "Text" : "Selection") + " formatted - press Undo to revert");
  },
  redo: () => editHistory.redo(),

  async copy() {
    const sel = selectedText();
    const text = sel || editor.value;
    if (!text) return toast("Nothing to copy");
    toast(
      (await writeClipboard(text))
        ? sel
          ? "Selection copied"
          : "All text copied"
        : "Copy failed - use Ctrl+C"
    );
  },

  async cut() {
    const sel = selectedText();
    if (!sel) return toast("Select some text to cut");
    if (await writeClipboard(sel)) {
      insertText("", "cut");
      toast("Cut to clipboard");
    } else toast("Cut failed - use Ctrl+X");
  },

  async paste() {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) return toast("Clipboard is empty");
      insertText(text, "paste");
    } catch {
      editor.focus();
      toast("Clipboard access blocked - press Ctrl+V");
    }
  },

  selectAll() {
    endComposition();
    editor.focus();
    editor.select();
    rememberSel();
  },

  clear() {
    if (!editor.value) return;
    endComposition();
    editor.setRangeText("", 0, editor.value.length, "end");
    rememberSel();
    editHistory.push("clear");
    afterChange();
    toast("Cleared - press Undo to restore");
  },

  download() {
    if (!editor.value) return toast("Nothing to export");
    const blob = new Blob(
      ["\uFEFF" + exportHeader() + editor.value + exportFooter(editor.value)],
      {
        type: "text/plain;charset=utf-8",
      }
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `odia-text-${timestamp()}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast("Exported " + a.download);
  },

  open() {
    fileInput.click();
  },

  async share() {
    const text = selectedText() || editor.value;
    if (!text) return toast("Nothing to share");
    try {
      await navigator.share({ text });
    } catch (err) {
      if (err && err.name !== "AbortError") toast("Sharing failed");
    }
  },

  fontDown() {
    fontSize -= 2;
    applyFont();
  },
  fontUp() {
    fontSize += 2;
    applyFont();
  },

  lineNumbers() {
    setLineNumbers(!lnOn);
  },

  toggleSysKb(btn) {
    const on = btn.getAttribute("aria-pressed") !== "true";
    setSysKbHidden(on);
    toast(
      on
        ? "Device keyboard hidden - use the virtual keys"
        : "Device keyboard enabled"
    );
  },

  focusMode(btn) {
    setFocusMode(btn.getAttribute("aria-pressed") !== "true");
  },
};

$(".toolbar").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (btn && !btn.disabled && actions[btn.dataset.action])
    actions[btn.dataset.action](btn);
});

// toolbar scrolls, so css tooltips get clipped - use native title instead
$$(".toolbar [data-tip]").forEach((b) => {
  b.title = b.dataset.tip;
});

fileInput.addEventListener("change", () => {
  const f = fileInput.files && fileInput.files[0];
  if (!f) return;
  if (f.size > 5 * 1024 * 1024) {
    toast("File is larger than 5 MB");
    fileInput.value = "";
    return;
  }
  const r = new FileReader();
  r.onload = () => {
    const text = stripExportHeader(
      String(r.result)
        .replace(/^\uFEFF/, "")
        .replace(/\r\n?/g, "\n")
    );
    endComposition();
    editor.focus();
    editor.setRangeText(text, 0, editor.value.length, "end");
    rememberSel();
    editHistory.push("open");
    afterChange();
    toast("Opened " + f.name);
  };
  r.onerror = () => toast("Could not read file");
  r.readAsText(f, "utf-8");
  fileInput.value = "";
});

if (navigator.share) $('[data-action="share"]').hidden = false;

// inputmode=none hides the phone's own keyboard so only the virtual keys are used
function setSysKbHidden(on) {
  const btn = $('[data-action="toggleSysKb"]');
  btn.setAttribute("aria-pressed", String(on));
  if (on) editor.setAttribute("inputmode", "none");
  else editor.removeAttribute("inputmode");
  store.set("sysKbHidden", on);
  if (document.activeElement === editor) {
    editor.blur();
    editor.focus();
  }
}

function setFocusMode(on) {
  document.body.classList.toggle("focus-mode", on);
  const btn = $('[data-action="focusMode"]');
  btn.setAttribute("aria-pressed", String(on));
  btn.title = btn.dataset.tip = on ? "Exit focus mode (Esc)" : "Focus mode";
  scheduleLines();
}

const mq = window.matchMedia("(prefers-color-scheme: dark)");
const THEME_COLORS = { light: "#e9eaec", dark: "#0f1012" };
function applyTheme(pref) {
  const dark = pref === "dark" || (pref === "system" && mq.matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  // browser bar follows the chosen theme, not just the system one
  $$('meta[name="theme-color"]').forEach((m) =>
    m.setAttribute("content", THEME_COLORS[dark ? "dark" : "light"])
  );
  $$(".theme-btn").forEach((b) => {
    const on = b.dataset.themeValue === pref;
    b.setAttribute("aria-checked", String(on));
    b.tabIndex = on ? 0 : -1;
  });
}
$(".theme-switch").addEventListener("click", (e) => {
  const b = e.target.closest(".theme-btn");
  if (!b) return;
  setTheme(b.dataset.themeValue);
  applyTheme(b.dataset.themeValue);
});
$(".theme-switch").addEventListener("keydown", (e) => {
  if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
  const btns = $$(".theme-btn");
  const i = btns.findIndex((b) => b.getAttribute("aria-checked") === "true");
  const n = (i + (e.key === "ArrowRight" ? 1 : -1) + btns.length) % btns.length;
  e.preventDefault();
  btns[n].click();
  btns[n].focus();
});
const onSystemChange = () => {
  if (getTheme() === "system") applyTheme("system");
};
onMediaChange(mq, onSystemChange);

function openDialog(dlg) {
  if (typeof dlg.showModal === "function") dlg.showModal();
  else dlg.setAttribute("open", "");
}
[aboutDialog, conjDialog].forEach((dlg) =>
  dlg.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]") || e.target === dlg) dlg.close();
  })
);
$("#aboutBtn").addEventListener("click", () => openDialog(aboutDialog));
$("#conjBtn").addEventListener("click", () => {
  renderConjuncts();
  openDialog(conjDialog);
});

document.addEventListener("keydown", (e) => {
  const mod = e.ctrlKey || e.metaKey;
  const k = e.key.toLowerCase();

  if (mod && !e.altKey && e.target === editor) {
    if (k === "z" && !e.shiftKey) {
      e.preventDefault();
      editHistory.undo();
      return;
    }
    if ((k === "z" && e.shiftKey) || k === "y") {
      e.preventDefault();
      editHistory.redo();
      return;
    }
  }
  if (mod && !e.shiftKey && !e.altKey && k === "s") {
    e.preventDefault();
    actions.download();
    return;
  }
  if (mod && !e.shiftKey && !e.altKey && k === "o") {
    e.preventDefault();
    actions.open();
    return;
  }
  if (e.altKey && !mod && e.code === "KeyP") {
    e.preventDefault();
    if (!phBtn.disabled) setPhonetic(!phOn);
    return;
  }
  if (e.altKey && !mod && e.code === "KeyL") {
    e.preventDefault();
    setLineNumbers(!lnOn);
    return;
  }
  if (e.altKey && !mod && e.code === "KeyK") {
    e.preventDefault();
    setKbVisible(kbToggle.getAttribute("aria-expanded") !== "true");
    return;
  }
  if (
    e.key === "Escape" &&
    !aboutDialog.open &&
    !conjDialog.open &&
    !$("#prefsDialog").open
  ) {
    if (e.target === editor && revertComposition()) {
      e.preventDefault();
      return;
    }
    if (document.body.classList.contains("focus-mode")) setFocusMode(false);
  }
});

const BUILD_DATE = "";

const APP_VERSION = "dev";

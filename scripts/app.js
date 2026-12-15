"use strict";

// toolbar actions, import/export, theme, dialogs, shortcuts and startup

const fileInput = $("#fileInput");
const fontOut = $("#fontSizeOut");
const aboutDialog = $("#aboutDialog");
const conjDialog = $("#conjDialog");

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

const FONT_MIN = 14,
  FONT_MAX = 56;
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

function timestamp() {
  const d = new Date(),
    p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(
    d.getHours()
  )}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

// header on top of exported .txt files
const EXPORT_META = {
  tool: "https://srinibashsamal.github.io/odia-keyboard/",
  source: "https://github.com/srinibashsamal/odia-keyboard",
};
const META_RULE = "=".repeat(59);

// gives something like "2026-12-09 19:38:56 IST (UTC+5:30)"
function generatedStamp(d = new Date()) {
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
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get(
    "minute"
  )}:${get("second")} IST (UTC+5:30)`;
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

const actions = {
  phonetic() {
    setPhonetic(!phOn);
    editor.focus({ preventScroll: true });
  },

  undo: () => editHistory.undo(),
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

$(".toolbar").addEventListener("pointerdown", (e) => {
  if (e.target.closest(".tool-btn")) e.preventDefault();
});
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
function applyTheme(pref) {
  const dark = pref === "dark" || (pref === "system" && mq.matches);
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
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
if (mq.addEventListener) mq.addEventListener("change", onSystemChange);
else mq.addListener(onSystemChange);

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

// startup
editor.value = store.get("text", "");
editor.setSelectionRange(editor.value.length, editor.value.length);
rememberSel();

renderTabs();
const savedTab = store.get("tab", "all");
selectTab(
  ["all", ...GROUPS.map((g) => g.id)].includes(savedTab) ? savedTab : "all"
);

applyTheme(getTheme());
applyFont();
setKbVisible(store.get("kbVisible", true));
setHints(store.get("hints", true));
setSysKbHidden(store.get("sysKbHidden", false));
setLineNumbers(store.get("lineNumbers", true));
if (PH) setScheme(store.get("phScheme.v2", "itrans"));
setPhonetic(store.get("phonetic.v2", true), false);

editHistory.reset();
updateStats();
setSaveStatus(store.set("text", editor.value) ? "saved" : "error");

const toolbar = $(".toolbar");
const more = document.createElement("button");
more.type = "button";
more.className = "tool-btn mobile-more";
more.innerHTML =
  '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>';
more.setAttribute("aria-label", "More editor tools");
more.title = "More editor tools";
more.setAttribute("aria-expanded", "false");
const extra = document.createElement("div");
extra.className = "mobile-extra";
extra.id = "mobileExtra";
more.setAttribute("aria-controls", extra.id);
const primary = document.createElement("div");
primary.className = "mobile-primary";
toolbar.append(primary, extra);
const tools = [
  "phonetic",
  "undo",
  "redo",
  "copy",
  "paste",
  "download",
  "cut",
  "selectAll",
  "clear",
  "open",
  "share",
  "fontDown",
  "fontUp",
  "lineNumbers",
  "toggleSysKb",
  "focusMode",
].map((a) => toolbar.querySelector(`[data-action="${a}"]`));
tools.splice(12, 0, fontOut);
const anchors = tools.map((el) => {
  const marker = document.createComment("tool");
  el.before(marker);
  return marker;
});
// collapse tools into "more" based on the real toolbar width (split view included)
const prefsBtn = document.createElement("button");
prefsBtn.type = "button";
prefsBtn.className = "tool-btn prefs-btn";
prefsBtn.innerHTML =
  '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="var(--surface)"/><circle cx="16" cy="12" r="2" fill="var(--surface)"/><circle cx="10" cy="18" r="2" fill="var(--surface)"/></svg>';
prefsBtn.setAttribute("aria-label", "Editor preferences");
prefsBtn.title = "Editor preferences";
const prefGroup = document.createElement("div");
prefGroup.className = "tool-group";
prefGroup.append(prefsBtn);
toolbar.insertBefore(prefGroup, primary);
let toolbarMode = "";
function syncToolbar() {
  const width = toolbar.clientWidth;
  const count = Math.max(0, Math.min(5, Math.floor((width - 174) / 46)));
  const mode = width >= 970 ? "full" : String(count);
  if (mode === toolbarMode) return;
  toolbarMode = mode;
  const active = document.activeElement;
  const compact = mode !== "full";
  toolbar.classList.toggle("adaptive-compact", compact);
  toolbar.classList.remove("more-open");
  more.setAttribute("aria-expanded", "false");
  if (compact) {
    const clear = toolbar.querySelector('[data-action="clear"]');
    const visible = tools.slice(0, count + 1);
    visible.forEach((el) => primary.append(el));
    tools
      .filter((el) => !visible.includes(el) && el !== clear)
      .forEach((el) => extra.append(el));
    extra.append(prefsBtn);
    primary.append(clear, more);
  } else {
    tools.forEach((el, i) => anchors[i].after(el));
    prefGroup.append(prefsBtn);
  }
  $$(".tool-group", toolbar).forEach((group) => {
    group.hidden = !group.querySelector("button, output");
  });
  if (tools.includes(active) || active === prefsBtn) {
    if (compact && extra.contains(active)) more.focus({ preventScroll: true });
    else active.focus({ preventScroll: true });
  }
}
function closeMore() {
  toolbar.classList.remove("more-open");
  more.setAttribute("aria-expanded", "false");
}
more.addEventListener("click", () => {
  const open = toolbar.classList.toggle("more-open");
  more.setAttribute("aria-expanded", String(open));
});
toolbar.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && toolbar.classList.contains("more-open")) {
    e.stopPropagation();
    closeMore();
    more.focus();
  }
});
if ("ResizeObserver" in window)
  new ResizeObserver(syncToolbar).observe(toolbar);
else window.addEventListener("resize", syncToolbar);
syncToolbar();

// footer date = last commit on the repo
async function updateLastUpdated() {
  const el = document.getElementById("lastUpdated");
  if (!el) return;

  const CACHE_KEY = "odia-keyboard-last-updated";
  const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

  const formatDate = (iso) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return null;

    el.dateTime = date.toISOString().slice(0, 10);
    el.textContent = date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    return iso;
  };

  let cached = null;
  try {
    cached = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (cached?.date) {
      formatDate(cached.date);
      if (Date.now() - (cached.checkedAt ?? 0) < CACHE_TTL) return;
    }
  } catch {}

  if (!navigator.onLine) return;

  try {
    const res = await fetch(
      "https://api.github.com/repos/srinibashsamal/odia-keyboard/commits?per_page=1",
      { cache: "no-cache" }
    );
    if (!res.ok) return;

    const [commit] = await res.json();
    const date = commit?.commit?.committer?.date;
    if (!date || Number.isNaN(Date.parse(date))) return;

    formatDate(date);

    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ date, checkedAt: Date.now() })
    );
  } catch {}
}

updateLastUpdated();

const prefs = $("#prefsDialog");
const prefFont = $("#prefFont"),
  prefSpacing = $("#prefSpacing");
const prefEnglish = $("#prefEnglish"),
  prefOdia = $("#prefOdia"),
  prefCompose = $("#prefCompose"),
  prefLayout = $("#prefLayout");
const fontStyles = new Map([
  ["JetBrains Mono", null],
  ["Noto Sans Oriya", null],
]);
function loadFont(name) {
  if (fontStyles.has(name)) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href =
    "https://fonts.googleapis.com/css2?family=" +
    encodeURIComponent(name).replace(/%20/g, "+") +
    ":wght@400;500;600;700&display=swap";
  link.onload = () => {
    if (document.fonts)
      document.fonts.ready.then(scheduleLines).then(updateTabArrows);
  };
  link.onerror = () => {
    fontStyles.delete(name);
    link.remove();
  };
  fontStyles.set(name, link);
  document.head.append(link);
}
function selectedFont(select, key, fallback) {
  const value = store.get(key, fallback);
  return Array.from(select.options).some((o) => o.value === value)
    ? value
    : fallback;
}
function applyWritingPrefs() {
  const en = selectedFont(prefEnglish, "englishFont.v2", "JetBrains Mono");
  const od = selectedFont(prefOdia, "odiaFont.v2", "Noto Sans Oriya");
  if (!["Consolas", "System monospace"].includes(en)) loadFont(en);
  if (od !== "System Odia") loadFont(od);
  if (od !== "Noto Sans Oriya") loadFont("Noto Sans Oriya");
  // system Odia faces: Nirmala UI / Kalinga on Windows, Oriya Sangam MN on Apple
  const odStack =
    (od === "System Odia" ? "" : `"${od}", `) +
    '"Nirmala UI", Kalinga, "Oriya Sangam MN", "Lohit Odia", "Noto Sans Oriya"';
  const latin = en === "System monospace" ? "ui-monospace" : `"${en}"`;
  document.documentElement.style.setProperty(
    "--font-ui",
    `${latin}, ${odStack}, monospace`
  );
  document.documentElement.style.setProperty(
    "--font-odia",
    `${odStack}, sans-serif`
  );

  const spacing = store.get("spacing", "auto");
  if (["1.4", "1.5", "1.8"].includes(spacing))
    document.documentElement.style.setProperty("--editor-lh", spacing);
  else document.documentElement.style.removeProperty("--editor-lh");
  document.body.classList.toggle(
    "hide-compose",
    !store.get("composePreview", true)
  );
  document.body.classList.toggle(
    "split-layout",
    store.get("layout", "stack") === "split"
  );
  scheduleLines();
}
function syncPrefs() {
  $("#prefHints").value = store.get("hintMode", "latin");
  $("#prefRecent").checked = recentEnabled();
  $("#prefExportMetadata").checked = downloadMetadataEnabled();
  prefFont.value = fontSize;
  $("#prefFontValue").textContent = fontSize + "px";
  prefSpacing.value = store.get("spacing", "auto");
  prefEnglish.value = selectedFont(
    prefEnglish,
    "englishFont.v2",
    "JetBrains Mono"
  );
  prefOdia.value = selectedFont(prefOdia, "odiaFont.v2", "Noto Sans Oriya");
  prefCompose.checked = store.get("composePreview", true);
  prefLayout.value = store.get("layout", "stack");
}
prefsBtn.addEventListener("click", () => {
  syncPrefs();
  openDialog(prefs);
});
$("#prefsClose").addEventListener("click", () => prefs.close());
prefs.addEventListener("click", (e) => {
  if (e.target === prefs) prefs.close();
});
prefs.addEventListener("close", () => {
  (toolbar.classList.contains("adaptive-compact") ? more : prefsBtn).focus({
    preventScroll: true,
  });
});
prefFont.addEventListener("input", () => {
  fontSize = Number(prefFont.value);
  applyFont();
  syncPrefs();
});
prefSpacing.addEventListener("change", () => {
  store.set("spacing", prefSpacing.value);
  applyWritingPrefs();
});
prefEnglish.addEventListener("change", () => {
  store.set("englishFont.v2", prefEnglish.value);
  applyWritingPrefs();
});
prefOdia.addEventListener("change", () => {
  store.set("odiaFont.v2", prefOdia.value);
  applyWritingPrefs();
});
mobileSize.addEventListener("change", () => {
  fontSize = store.get(fontKey(), defaultSize());
  applyFont();
  syncPrefs();
});
prefCompose.addEventListener("change", () => {
  store.set("composePreview", prefCompose.checked);
  applyWritingPrefs();
});
prefLayout.addEventListener("change", () => {
  store.set("layout", prefLayout.value);
  applyWritingPrefs();
});
$("#prefHints").addEventListener("change", (e) => {
  store.set("hintMode", e.target.value);
  refreshKeyboardHints();
});
$("#prefRecent").addEventListener("change", (e) => {
  store.set("showRecentPanel", e.target.checked);
  renderRecent();
});
$("#prefExportMetadata").addEventListener("change", (e) =>
  store.set("exportMetadata", e.target.checked)
);
$("#prefsReset").addEventListener("click", () => {
  store.set("font.mobile.v2", 14);
  store.set("font.desktop.v2", 18);
  fontSize = defaultSize();
  applyFont();
  store.set("englishFont.v2", "JetBrains Mono");
  store.set("odiaFont.v2", "Noto Sans Oriya");
  store.set("spacing", "auto");
  store.set("composePreview", true);
  store.set("layout", "stack");
  store.set("hintMode", "latin");
  store.set("showRecentPanel", true);
  store.set("exportMetadata", true);
  refreshKeyboardHints();
  applyWritingPrefs();
  syncPrefs();
});
applyWritingPrefs();
const statsToggle = $("#statsToggle");
statsToggle.addEventListener("click", () => {
  const open = statsToggle.getAttribute("aria-expanded") !== "true";
  statsToggle.setAttribute("aria-expanded", String(open));
  $(".status-bar").classList.toggle("stats-open", open);
  refreshCompactStats();
});
function refreshCompactStats() {
  if (statsToggle.getAttribute("aria-expanded") === "true") {
    statsToggle.textContent = "Hide stats";
    return;
  }
  statsToggle.textContent =
    $("#statWords").textContent +
    " words / " +
    $("#statChars").textContent +
    " chars \u2304";
}
new MutationObserver(refreshCompactStats).observe($("#statsDetails"), {
  subtree: true,
  childList: true,
  characterData: true,
});
refreshCompactStats();
const exitFocus = document.createElement("button");
exitFocus.type = "button";
exitFocus.className = "chip focus-exit";
exitFocus.textContent = "Exit focus mode";
$(".editor-card").prepend(exitFocus);
exitFocus.addEventListener("click", () => {
  setFocusMode(false);
  editor.focus({ preventScroll: true });
});
function syncViewport() {
  const vv = window.visualViewport;
  document.documentElement.style.setProperty(
    "--visible-height",
    (vv && vv.scale === 1 ? vv.height : window.innerHeight) + "px"
  );
}
window.addEventListener("resize", syncViewport);
if (window.visualViewport)
  window.visualViewport.addEventListener("resize", syncViewport);
syncViewport();
if (!store.get("introDismissed", false)) {
  const hint = document.createElement("div");
  hint.className = "intro-hint";
  const text = document.createElement("span");
  text.textContent =
    "Type Roman letters in phonetic mode, or tap Odia keys. More tools and preferences are in the toolbar.";
  const dismiss = document.createElement("button");
  dismiss.type = "button";
  dismiss.className = "chip";
  dismiss.textContent = "Got it";
  dismiss.addEventListener("click", () => {
    store.set("introDismissed", true);
    hint.remove();
  });
  hint.append(text, dismiss);
  $(".editor-card").append(hint);
}

renderRecent();

const APP_VERSION = "dev";
const versionLink = $("#appVersion");
versionLink.textContent = "v." + APP_VERSION;
if (/^[a-f0-9]{7,40}$/.test(APP_VERSION)) {
  versionLink.href =
    "https://github.com/srinibashsamal/odia-keyboard/commit/" + APP_VERSION;
  versionLink.target = "_blank";
  versionLink.rel = "noopener noreferrer";
}
function updateNetworkStatus() {
  const online = navigator.onLine;
  $("#networkStatus").classList.toggle("offline", !online);
  $("#networkStatus").title = online
    ? "Online (network reported by browser)"
    : "Offline";
  $("#networkText").textContent = online ? "Online" : "Offline";
}
window.addEventListener("online", updateNetworkStatus);
window.addEventListener("offline", updateNetworkStatus);
updateNetworkStatus();
if ("serviceWorker" in navigator) {
  let requestedUpdate = false;
  const notice = $("#updateNotice"),
    status = $("#updateStatus"),
    button = $("#updateNow");
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!requestedUpdate) return;
    requestedUpdate = false;
    if (store.set("text", editor.value)) location.reload();
    else {
      status.textContent =
        "Could not save your text. Copy or download before reloading.";
      button.disabled = false;
    }
  });
  window.addEventListener("load", async () => {
    try {
      const reg = await navigator.serviceWorker.register("./sw.js");
      let dismissed = null;
      const show = () => {
        if (
          reg.waiting &&
          navigator.serviceWorker.controller &&
          reg.waiting !== dismissed
        ) {
          notice.hidden = false;
          button.disabled = false;
          status.textContent = "";
        }
      };
      const watch = (worker) => {
        if (worker) worker.addEventListener("statechange", show);
      };
      watch(reg.installing);
      show();
      reg.addEventListener("updatefound", () => watch(reg.installing));
      $("#updateLater").addEventListener("click", () => {
        dismissed = reg.waiting;
        notice.hidden = true;
      });
      button.addEventListener("click", () => {
        if (!reg.waiting) {
          notice.hidden = true;
          return;
        }
        if (!store.set("text", editor.value)) {
          status.textContent =
            "Could not save your text. Copy or download it before updating.";
          return;
        }
        requestedUpdate = true;
        button.disabled = true;
        status.textContent = "Updating...";
        reg.waiting.postMessage({ type: "SKIP_WAITING" });
      });
    } catch {}
  });
}

"use strict";

// virtual keyboard: tabs, key rendering, key presses, hide/hints toggles
// and the conjunct (juktakhyara) reference list

const tabsEl = $("#kbTabs");
const sectionsEl = $("#kbSections");
const keyboardCard = $("#keyboardCard");
const kbToggle = $("#kbToggle");
const labelsToggle = $("#labelsToggle");

function makeKey(k) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "key" + (k.conj ? " is-conj" : "");
  b.dataset.insert = k.ch;
  b.setAttribute("lang", "or");
  const cps = Array.from(k.ch)
    .map(
      (c) => "U+" + c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")
    )
    .join(" ");
  b.setAttribute("aria-label", `${k.name} ${k.ch}`);
  b.title = `${k.name} · ${cps}`;
  const g = document.createElement("span");
  g.className = "k-glyph";
  g.textContent = k.combining ? DC + k.ch : k.ch;
  b.appendChild(g);
  const hint = keyboardHint(k);
  if (hint) {
    const h = document.createElement("span");
    h.className = "k-hint";
    h.textContent = hint;
    h.setAttribute("lang", "en");
    b.appendChild(h);
  }
  return b;
}

// these three start folded in the All tab
const COLLAPSIBLE = ["conjuncts", "numbers", "fractions", "punct"];
const collapsed = Object.assign(
  { conjuncts: true, numbers: true, fractions: true, punct: true },
  store.get("collapsed", {})
);

function renderSections(tabId) {
  sectionsEl.textContent = "";
  const list = tabId === "all" ? GROUPS : GROUPS.filter((g) => g.id === tabId);
  list.forEach((g) => {
    const sec = document.createElement("div");
    sec.className = "kb-section";
    const h = document.createElement("h3");
    h.className = "kb-section-title";
    const grid = document.createElement("div");
    grid.className = "key-grid" + (g.grid ? " " + g.grid : "");
    grid.id = "grid-" + g.id;
    grid.setAttribute("role", "group");
    grid.setAttribute("aria-label", g.title);
    g.keys.forEach((k) => grid.appendChild(makeKey(k)));

    const or = document.createElement("span");
    or.setAttribute("lang", "or");
    or.textContent = g.or;

    if (tabId === "all" && COLLAPSIBLE.includes(g.id)) {
      // heading doubles as the fold button
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "section-toggle";
      btn.setAttribute("aria-controls", grid.id);
      btn.innerHTML = '<svg class="icon chev"><use href="#i-chev" /></svg>';
      btn.append(g.title + " ", or);
      const setOpen = (open) => {
        btn.setAttribute("aria-expanded", String(open));
        grid.hidden = !open;
      };
      setOpen(!collapsed[g.id]);
      btn.addEventListener("click", () => {
        collapsed[g.id] = !collapsed[g.id];
        store.set("collapsed", collapsed);
        setOpen(!collapsed[g.id]);
      });
      h.appendChild(btn);
    } else {
      h.append(g.title + " ", or);
    }
    sec.append(h, grid);
    sectionsEl.appendChild(sec);
  });
  sectionsEl.setAttribute("aria-labelledby", "tab-" + tabId);
}

function renderTabs() {
  const tabs = [
    { id: "all", title: "All" },
    ...GROUPS.map((g) => ({ id: g.id, title: g.title })),
  ];
  tabs.forEach((t) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tab";
    b.id = "tab-" + t.id;
    b.setAttribute("role", "tab");
    b.setAttribute("aria-controls", "kbSections");
    b.dataset.tab = t.id;
    b.textContent = t.title;
    tabsEl.appendChild(b);
  });
}

function selectTab(id, focus = false) {
  $$(".tab", tabsEl).forEach((t) => {
    const on = t.dataset.tab === id;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    if (on && focus) t.focus({ preventScroll: true });
    if (on) {
      // scroll the tab strip only, not the page
      const l =
          t.getBoundingClientRect().left -
          tabsEl.getBoundingClientRect().left +
          tabsEl.scrollLeft,
        r = l + t.offsetWidth;
      if (l < tabsEl.scrollLeft) tabsEl.scrollLeft = l - 8;
      else if (r > tabsEl.scrollLeft + tabsEl.clientWidth)
        tabsEl.scrollLeft = r - tabsEl.clientWidth + 8;
    }
  });
  renderSections(id);
  store.set("tab", id);
}

tabsEl.addEventListener("click", (e) => {
  const t = e.target.closest(".tab");
  if (t) selectTab(t.dataset.tab);
});
tabsEl.addEventListener("keydown", (e) => {
  const tabs = $$(".tab", tabsEl);
  const i = tabs.findIndex((t) => t.getAttribute("aria-selected") === "true");
  let n = -1;
  if (e.key === "ArrowRight") n = (i + 1) % tabs.length;
  else if (e.key === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
  else if (e.key === "Home") n = 0;
  else if (e.key === "End") n = tabs.length - 1;
  if (n >= 0) {
    e.preventDefault();
    selectTab(tabs[n].dataset.tab, true);
  }
});

let pointerType = "mouse";

// keys and toolbar buttons must not steal focus/selection from the editor
const NO_FOCUS = ".key, .toolbar .tool-btn";
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(NO_FOCUS)) return;
  e.preventDefault();
  const key = e.target.closest(".key");
  if (!key) return;
  pointerType = e.pointerType || "mouse";
  key.classList.add("pressed");
  if (key.dataset.special === "backspace" && e.button === 0)
    startRepeat(backspace);
});
// some browsers still move focus on mousedown
document.addEventListener("mousedown", (e) => {
  if (e.target.closest(NO_FOCUS)) e.preventDefault();
});
const release = () => {
  $$(".key.pressed").forEach((k) => k.classList.remove("pressed"));
  stopRepeat();
};
document.addEventListener("pointerup", release);
document.addEventListener("pointercancel", release);
// pointerup never arrives if the window loses focus mid-press (Alt+Tab etc.)
window.addEventListener("blur", release);

document.addEventListener("click", (e) => {
  const key = e.target.closest(".key");
  if (!key) return;
  const viaPointer = e.detail > 0; // detail 0 = Enter/Space press, not a click
  if (key.dataset.special === "backspace") {
    if (!viaPointer) backspace();
  } else if (key.dataset.special === "enter") {
    insertText("\n", "enter");
  } else if (key.dataset.insert !== undefined) {
    // taps in the recent row don't reorder it, or the next tap hits a different key
    insertText(
      key.dataset.insert,
      key.dataset.insert === " " ? "space" : "type",
      !key.closest("#recentKeys")
    );
  }
  // mouse: put the caret back in the editor. touch: skip focus or the phone keyboard pops up
  if (
    viaPointer &&
    pointerType === "mouse" &&
    document.activeElement !== editor
  ) {
    editor.focus({ preventScroll: true });
    editor.setSelectionRange(lastSel.s, lastSel.e);
  }
});

let repeatT1, repeatT2;
function startRepeat(fn) {
  stopRepeat();
  fn();
  repeatT1 = setTimeout(() => {
    repeatT2 = setInterval(fn, 60);
  }, 420);
}
function stopRepeat() {
  clearTimeout(repeatT1);
  clearInterval(repeatT2);
}

function setKbVisible(on) {
  keyboardCard.classList.toggle("collapsed", !on);
  kbToggle.setAttribute("aria-expanded", String(on));
  $("span", kbToggle).textContent = on ? "Hide Keyboard" : "Show Keyboard";
  kbToggle.setAttribute("aria-label", on ? "Hide Keyboard" : "Show Keyboard");
  kbToggle.dataset.tip = (on ? "Hide Keyboard" : "Show Keyboard") + " (Alt+K)";
  store.set("kbVisible", on);
  syncRecentToggle();
}
kbToggle.addEventListener("click", () =>
  setKbVisible(kbToggle.getAttribute("aria-expanded") !== "true")
);

function setHints(on) {
  keyboardCard.classList.toggle("no-hints", !on);
  labelsToggle.setAttribute("aria-pressed", String(on));
  store.set("hints", on);
}
labelsToggle.addEventListener("click", () =>
  setHints(labelsToggle.getAttribute("aria-pressed") !== "true")
);

function parseConjuncts(text) {
  const groups = [];
  text.split("\n").forEach((raw) => {
    const line = raw.trim();
    if (!line) return;
    const m = line.match(/^(.+?)\s*=\s*(\S+)\s*—\s*(.*)$/);
    if (m) {
      if (!groups.length) groups.push({ name: "", items: [] });
      groups[groups.length - 1].items.push({
        parts: m[1].trim(),
        result: m[2],
        examples: m[3],
      });
    } else {
      groups.push({ name: line, items: [] });
    }
  });
  return groups;
}

let conjRendered = false;
function renderConjuncts() {
  if (conjRendered) return;
  conjRendered = true;
  const root = $("#conjList");
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const summary = (label, orText, count) => {
    const s = el("summary");
    s.innerHTML = '<svg class="icon chev"><use href="#i-chev" /></svg>';
    s.append(el("span", "conj-sum-title", label));
    if (orText) {
      const o = el("span", "conj-sum-or", orText);
      o.lang = "or";
      s.append(o);
    }
    s.append(el("span", "conj-count", String(count)));
    return s;
  };
  CONJUNCTS.forEach((level) => {
    const groups = parseConjuncts(level.data);
    const total = groups.reduce((n, g) => n + g.items.length, 0);
    const lv = el("details", "conj-level");
    lv.append(summary(level.title, level.or, total));
    const body = el("div", "conj-level-body");
    groups.forEach((g) => {
      const gd = el("details", "conj-group");
      const s = summary("", "", g.items.length);
      const name = el("span", "conj-sum-title", g.name);
      name.lang = "or";
      s.replaceChild(name, s.querySelector(".conj-sum-title"));
      gd.append(s);
      const ul = el("ul", "conj-items");
      g.items.forEach((it) => {
        const li = el("li", "conj-item");
        li.lang = "or";
        const result = el("button", "conj-result");
        result.type = "button";
        result.textContent = it.result;
        result.title = "Insert " + it.result;
        result.setAttribute("aria-label", "Insert conjunct " + it.result);
        result.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          insertText(it.result, "type");
          toast("Inserted " + it.result);
          // dialog stays open so you can insert a few in a row
        });
        li.append(
          el("span", "conj-parts", it.parts + " ="),
          result,
          el("span", "conj-examples", it.examples)
        );
        ul.append(li);
      });
      gd.append(ul);
      body.append(gd);
    });
    lv.append(body);
    root.append(lv);
  });
}

// arrows only scroll the strip, selection stays where it is
const tabNav = document.createElement("div");
tabNav.className = "tab-nav";
tabsEl.before(tabNav);
function tabArrow(direction) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "tab-arrow";
  b.setAttribute(
    "aria-label",
    direction < 0 ? "Scroll categories left" : "Scroll categories right"
  );
  b.setAttribute("aria-controls", tabsEl.id);
  b.innerHTML = `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${
    direction < 0 ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"
  }"/></svg>`;
  b.addEventListener("click", () =>
    tabsEl.scrollBy({
      left: direction * Math.max(60, tabsEl.clientWidth * 0.7),
    })
  );
  return b;
}
const tabPrev = tabArrow(-1),
  tabNext = tabArrow(1);
tabNav.append(tabPrev, tabsEl, tabNext);
function updateTabArrows() {
  if (!tabNav.clientWidth) return;
  const overflow = tabsEl.scrollWidth > tabNav.clientWidth + 1;
  tabPrev.hidden = tabNext.hidden = !overflow;
  tabPrev.disabled = tabsEl.scrollLeft <= 1;
  tabNext.disabled =
    tabsEl.scrollLeft + tabsEl.clientWidth >= tabsEl.scrollWidth - 1;
}
tabsEl.addEventListener("scroll", updateTabArrows, { passive: true });
window.addEventListener("resize", updateTabArrows);
if ("ResizeObserver" in window)
  new ResizeObserver(updateTabArrows).observe(tabNav);
if (document.fonts) document.fonts.ready.then(updateTabArrows);
requestAnimationFrame(updateTabArrows);

// roman runs go through the active scheme, so "kSh" finds କ୍ଷ the same way the
// notepad would type it. the raw query is still matched for odia input.
const ROMAN_RUN = PH
  ? new RegExp(PH.TOKEN_CHAR.source.slice(1, -1) + "+", "g")
  : null;
function conjQueries(value) {
  const q = value.trim().normalize("NFC");
  const queries = [q.toLowerCase()];
  if (q && ROMAN_RUN) {
    // convert before lowercasing; ITRANS is case-sensitive (S/s, T/t, N/n)
    const odia = q
      .replace(ROMAN_RUN, (w) => PH.convert(w, phScheme))
      .normalize("NFC");
    if (odia !== q) queries.push(odia);
  }
  return queries;
}
$("#conjSearch").addEventListener("input", (e) => {
  const queries = conjQueries(e.target.value);
  const searching = queries[0] !== "";
  let total = 0;
  $$(".conj-level").forEach((level) => {
    let count = 0;
    $$(".conj-group", level).forEach((group) => {
      let matches = 0;
      $$(".conj-item", group).forEach((item) => {
        const text = item.textContent.normalize("NFC").toLowerCase();
        const show = queries.some((q) => text.includes(q));
        item.hidden = !show;
        if (show) matches++;
      });
      group.hidden = !matches;
      if (searching && matches) group.open = true;
      count += matches;
    });
    level.hidden = !count;
    if (searching && count) level.open = true;
    total += count;
  });
  $("#conjEmpty").hidden = total > 0;
});

let hintMode = store.get("hintMode", "latin");
function setHintMode(mode) {
  hintMode = mode;
  store.set("hintMode", mode);
  refreshKeyboardHints();
}

// odia -> first roman spelling, built once per scheme
let hintCache = null;
function schemeHints() {
  if (hintCache && hintCache.scheme === phScheme) return hintCache;
  const g = PH.guide(phScheme);
  const single = new Map(),
    cons = new Map();
  const add = (map, key, value) => {
    if (key && !map.has(key)) map.set(key, value);
  };
  for (const row of [...g.vowels, ...g.consonants, ...g.signs, ...g.punct]) {
    add(single, row.odia, row.roman[0]);
    add(single, row.matra, row.roman[0]);
  }
  g.consonants.forEach((r) => add(cons, r.odia, r.roman[0]));
  return (hintCache = { scheme: phScheme, single, cons });
}

function keyboardHint(k) {
  if (hintMode !== "scheme" || !PH) return k.hint;
  const { single, cons } = schemeHints();
  if (single.has(k.ch)) return single.get(k.ch);
  const parts = k.ch.split("\u0B4D");
  if (parts.length > 1) {
    const tokens = parts.map((c) => cons.get(c));
    if (tokens.every(Boolean) && PH.convert(tokens.join(""), phScheme) === k.ch)
      return tokens.join("");
  }
  return "";
}
function readCharacters(key, limit) {
  const values = store.get(key, []);
  return Array.isArray(values)
    ? [
        ...new Set(
          values.filter(
            (c) =>
              typeof c === "string" &&
              c.length <= 64 &&
              /[\u0B00-\u0B7F]/.test(c)
          )
        ),
      ].slice(0, limit)
    : [];
}
const RECENT_LIMIT = 12,
  FAVORITE_LIMIT = 100;
let recentChars = readCharacters("recentChars", RECENT_LIMIT);
let favoriteChars = readCharacters("favoriteChars", FAVORITE_LIMIT);
const pushRecent = (ch) =>
  (recentChars = [ch, ...recentChars.filter((c) => c !== ch)].slice(
    0,
    RECENT_LIMIT
  ));

// first key wins, same as a find() over the groups
const KEY_BY_CHAR = new Map();
GROUPS.forEach((g) =>
  g.keys.forEach((k) => {
    if (!KEY_BY_CHAR.has(k.ch)) KEY_BY_CHAR.set(k.ch, k);
  })
);
const recentPanel = $("#recentPanel"),
  recentToggle = $("#recentToggle"),
  recentContent = $("#recentContent"),
  recentKeys = $("#recentKeys");
function recentEnabled() {
  return store.get(
    "showRecentPanel",
    store.get("showRecent", true) || store.get("showFavorites", true)
  );
}
function syncRecentToggle() {
  recentToggle.hidden =
    !recentEnabled() || kbToggle.getAttribute("aria-expanded") !== "true";
}
function setRecentOpen(on) {
  recentToggle.setAttribute("aria-expanded", String(on));
  recentToggle.title = on
    ? "Collapse favorites and recent"
    : "Expand favorites and recent";
  recentToggle.setAttribute("aria-label", recentToggle.title);
  recentContent.inert = !on;
  recentContent.classList.toggle("closed", !on);
  store.set("recentOpen", on);
}
recentToggle.addEventListener("click", () =>
  setRecentOpen(recentToggle.getAttribute("aria-expanded") !== "true")
);
setRecentOpen(store.get("recentOpen", true));
function renderRecent() {
  recentPanel.hidden = !recentEnabled();
  syncRecentToggle();
  const scroll = recentKeys.scrollLeft;
  const entries = [
    ...favoriteChars,
    ...recentChars.filter((c) => !favoriteChars.includes(c)),
  ];
  recentKeys.replaceChildren();
  for (const ch of entries) {
    const wrap = document.createElement("div");
    wrap.className = "recent-item";
    const k = KEY_BY_CHAR.get(ch);
    wrap.append(
      makeKey(k || { ch, name: ch, hint: "", combining: /^\p{M}/u.test(ch) })
    );
    const pin = document.createElement("button");
    pin.type = "button";
    pin.className = "pin-button";
    pin.innerHTML =
      '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3l5 5-4 2-3 5-5-5 5-3z"/><path d="M9 15l-6 6"/></svg>';
    const pinned = favoriteChars.includes(ch);
    pin.setAttribute("aria-pressed", String(pinned));
    pin.setAttribute("aria-label", (pinned ? "Unpin " : "Pin ") + ch);
    pin.title = pin.getAttribute("aria-label");
    pin.addEventListener("click", () => {
      if (!pinned && favoriteChars.length >= FAVORITE_LIMIT) {
        toast(`Favorites limit reached (${FAVORITE_LIMIT})`);
        return;
      }
      favoriteChars = pinned
        ? favoriteChars.filter((c) => c !== ch)
        : [...favoriteChars, ch];
      if (pinned) {
        pushRecent(ch);
        store.set("recentChars", recentChars);
      }
      store.set("favoriteChars", favoriteChars);
      renderRecent();
      const replacement = Array.from(
        recentKeys.querySelectorAll(".pin-button")
      ).find(
        (b) =>
          b.getAttribute("aria-label") === (pinned ? "Pin " : "Unpin ") + ch
      );
      if (replacement) {
        replacement.focus({ preventScroll: true });
        replacement.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    });
    wrap.append(pin);
    recentKeys.append(wrap);
  }
  if (!entries.length)
    recentKeys.textContent = "Recently typed characters appear here.";
  recentKeys.scrollLeft = scroll;
}
function rememberRecent(text, split = false) {
  const units = split
    ? text.match(
        /[\u0B15-\u0B39\u0B5C\u0B5D\u0B5F\u0B71](?:\u0B3C)?(?:\u0B4D\u200D?[\u0B15-\u0B39\u0B5C\u0B5D\u0B5F\u0B71](?:\u0B3C)?)*|[\u0B00-\u0B7F]/g
      ) || []
    : [text];
  if (!units.some((ch) => /[\u0B00-\u0B7F]/.test(ch))) return;
  for (const ch of units)
    if (ch.length <= 64 && /[\u0B00-\u0B7F]/.test(ch)) pushRecent(ch);
  store.set("recentChars", recentChars);
  renderRecent();
}
function refreshKeyboardHints() {
  const tab = $(".tab[aria-selected='true']");
  if (tab) renderSections(tab.dataset.tab);
  renderRecent();
}

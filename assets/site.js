(function () {
  var root = document.body.getAttribute("data-root") || "";
  var doc = document.documentElement;

  function store(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, value);
    } catch (e) {}
    return null;
  }

  var themeBtn = document.getElementById("theme-btn");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var current = doc.getAttribute("data-theme");
      if (!current) {
        current = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      }
      var next = current === "dark" ? "light" : "dark";
      doc.setAttribute("data-theme", next);
      store("att-docs-theme", next);
    });
  }

  var sidebar = document.getElementById("sidebar");
  var scrim = document.getElementById("scrim");
  var menuBtn = document.getElementById("menu-btn");
  function setMenu(open) {
    if (!sidebar) return;
    sidebar.classList.toggle("open", open);
    if (scrim) scrim.hidden = !open;
    if (menuBtn) menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  if (menuBtn) menuBtn.addEventListener("click", function () { setMenu(!sidebar.classList.contains("open")); });
  if (scrim) scrim.addEventListener("click", function () { setMenu(false); });

  var here = sidebar && sidebar.querySelector('a[aria-current="page"]');
  if (here && here.scrollIntoView) {
    var top = here.getBoundingClientRect().top;
    if (top > window.innerHeight - 80) sidebar.scrollTop = here.offsetTop - sidebar.clientHeight / 2;
  }

  Array.prototype.forEach.call(document.querySelectorAll(".codehilite"), function (block) {
    var btn = document.createElement("button");
    btn.className = "copy-btn";
    btn.type = "button";
    btn.textContent = "Copy";
    btn.addEventListener("click", function () {
      var pre = block.querySelector("pre");
      var text = pre ? pre.innerText : "";
      var done = function () {
        btn.textContent = "Copied";
        setTimeout(function () { btn.textContent = "Copy"; }, 1400);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () {});
      } else {
        var area = document.createElement("textarea");
        area.value = text;
        document.body.appendChild(area);
        area.select();
        try { document.execCommand("copy"); done(); } catch (e) {}
        document.body.removeChild(area);
      }
    });
    block.appendChild(btn);
  });

  var tocLinks = Array.prototype.slice.call(document.querySelectorAll(".toc a"));
  if (tocLinks.length && "IntersectionObserver" in window) {
    var byId = {};
    tocLinks.forEach(function (a) { byId[decodeURIComponent(a.getAttribute("href").slice(1))] = a; });
    var visible = {};
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { visible[entry.target.id] = entry.isIntersecting; });
      var first = null;
      Object.keys(byId).some(function (id) { if (visible[id]) { first = id; return true; } return false; });
      if (first) {
        tocLinks.forEach(function (a) { a.classList.remove("on"); });
        byId[first].classList.add("on");
      }
    }, { rootMargin: "-70px 0px -65% 0px" });
    Object.keys(byId).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) observer.observe(el);
    });
  }

  var input = document.getElementById("search-input");
  var panel = document.getElementById("search-results");
  var index = null;
  var loading = false;
  var selected = -1;

  function esc(text) {
    return text.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }

  function loadIndex(then) {
    if (index) { then(); return; }
    if (loading) return;
    loading = true;
    var script = document.createElement("script");
    script.src = root + "assets/search-index.js";
    script.onload = function () {
      index = (window.SEARCH_INDEX || []).map(function (e) {
        return { e: e, t: e.t.toLowerCase(), h: e.h.toLowerCase(), x: e.x.toLowerCase() };
      });
      then();
    };
    script.onerror = function () {
      loading = false;
      script.remove();
      if (input && panel && input.value) {
        panel.innerHTML = '<div class="sr-empty">Search could not load. Type again to retry.</div>';
        panel.hidden = false;
      }
    };
    document.head.appendChild(script);
  }

  function snippet(entry, tokens) {
    var text = entry.e.x;
    var low = entry.x;
    var pos = -1;
    tokens.some(function (t) { pos = low.indexOf(t); return pos !== -1; });
    var start = Math.max(0, pos - 60);
    var cut = (start > 0 ? "... " : "") + text.slice(start, start + 170) + (start + 170 < text.length ? " ..." : "");
    var out = esc(cut);
    tokens.forEach(function (t) {
      if (t.length < 2) return;
      out = out.replace(new RegExp("(" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig"), "<mark>$1</mark>");
    });
    return out;
  }

  function run() {
    var q = input.value.trim().toLowerCase();
    if (!q) { panel.hidden = true; return; }
    var tokens = q.split(/\s+/);
    var hits = [];
    for (var i = 0; i < index.length; i++) {
      var it = index[i];
      var score = 0;
      var ok = true;
      for (var j = 0; j < tokens.length; j++) {
        var t = tokens[j];
        var s = 0;
        if (it.t.indexOf(t) !== -1) s += 8;
        if (it.h.indexOf(t) !== -1) s += 6;
        var at = it.x.indexOf(t);
        var seen = 0;
        while (at !== -1 && seen < 6) { seen++; at = it.x.indexOf(t, at + t.length); }
        s += seen;
        if (!s) { ok = false; break; }
        score += s;
      }
      if (!ok) continue;
      if (!it.e.m) score += 3;
      if (it.h.indexOf(q) !== -1) score += 10;
      if (it.t.indexOf(q) !== -1) score += 10;
      if (it.x.indexOf(q) !== -1) score += 3;
      hits.push([score, it]);
    }
    hits.sort(function (a, b) { return b[0] - a[0]; });
    selected = -1;
    if (!hits.length) {
      panel.innerHTML = '<div class="sr-empty">Nothing found for "' + esc(q) + '"</div>';
      panel.hidden = false;
      return;
    }
    panel.innerHTML = hits.slice(0, 40).map(function (hit) {
      var e = hit[1].e;
      return '<a href="' + root + e.u + '"><div class="sr-title">' + esc(e.h || e.t) +
        ' <span>' + esc(e.h ? e.t + " · " + e.s : e.s) + '</span></div><div class="sr-text">' + snippet(hit[1], tokens) + '</div></a>';
    }).join("");
    panel.hidden = false;
  }

  if (input && panel) {
    input.addEventListener("focus", function () { loadIndex(function () { if (input.value) run(); }); });
    input.addEventListener("input", function () {
      if (!index) {
        panel.hidden = !input.value;
        if (input.value) panel.innerHTML = '<div class="sr-empty">Loading search...</div>';
      }
      loadIndex(run);
    });
    input.addEventListener("keydown", function (ev) {
      var links = panel.querySelectorAll("a");
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        if (!links.length) return;
        ev.preventDefault();
        selected = (selected + (ev.key === "ArrowDown" ? 1 : -1) + links.length) % links.length;
        Array.prototype.forEach.call(links, function (a, i) { a.classList.toggle("sel", i === selected); });
        links[selected].scrollIntoView({ block: "nearest" });
      } else if (ev.key === "Enter") {
        var go = links[selected < 0 ? 0 : selected];
        if (go) window.location.href = go.href;
      } else if (ev.key === "Escape") {
        panel.hidden = true;
        input.blur();
      }
    });
    document.addEventListener("click", function (ev) {
      if (!panel.contains(ev.target) && ev.target !== input) panel.hidden = true;
    });
    document.addEventListener("keydown", function (ev) {
      var tag = (ev.target && ev.target.tagName) || "";
      if (ev.key === "/" && tag !== "INPUT" && tag !== "TEXTAREA") {
        ev.preventDefault();
        input.focus();
      }
    });
  }

  var grid = document.getElementById("mod-grid");
  if (grid) {
    var filter = document.getElementById("mod-filter");
    var chips = document.getElementById("mod-chips");
    var count = document.getElementById("mod-count");
    var flag = "all";
    var apply = function () {
      var q = (filter.value || "").trim().toLowerCase();
      var shown = 0;
      Array.prototype.forEach.call(grid.children, function (card) {
        var flags = " " + card.getAttribute("data-flags") + " ";
        var ok = (flag === "all" || flags.indexOf(" " + flag + " ") !== -1) &&
          (!q || card.getAttribute("data-text").indexOf(q) !== -1);
        card.hidden = !ok;
        if (ok) shown++;
      });
      count.textContent = shown + " of " + grid.children.length + " entries";
    };
    filter.addEventListener("input", apply);
    chips.addEventListener("click", function (ev) {
      var btn = ev.target.closest(".chip");
      if (!btn) return;
      flag = btn.getAttribute("data-f");
      Array.prototype.forEach.call(chips.children, function (c) { c.classList.toggle("on", c === btn); });
      apply();
    });
    apply();
  }

  var tableFilter = document.getElementById("table-filter");
  if (tableFilter) {
    var tableCount = document.getElementById("table-count");
    var wraps = Array.prototype.filter.call(document.querySelectorAll(".table-wrap"), function (wrap) {
      return (tableFilter.compareDocumentPosition(wrap) & 4) !== 0;
    });
    var groups = wraps.map(function (wrap) {
      var head = wrap.previousElementSibling;
      return {
        wrap: wrap,
        head: head && head.tagName === "H2" ? head : null,
        rows: Array.prototype.map.call(wrap.querySelectorAll("tbody tr"), function (tr) {
          return { tr: tr, text: tr.textContent.replace(/\s+/g, " ").toLowerCase() };
        })
      };
    });
    var total = groups.reduce(function (n, g) { return n + g.rows.length; }, 0);
    var applyTable = function () {
      var tokens = (tableFilter.value || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
      var shown = 0;
      groups.forEach(function (g) {
        var any = 0;
        g.rows.forEach(function (row) {
          var ok = tokens.every(function (t) { return row.text.indexOf(t) !== -1; });
          row.tr.hidden = !ok;
          if (ok) any++;
        });
        g.wrap.hidden = !any;
        if (g.head) g.head.hidden = !any;
        shown += any;
      });
      tableCount.textContent = tokens.length ? shown + " of " + total + " rows" : total + " rows";
    };
    tableFilter.addEventListener("input", applyTable);
    applyTable();
  }
})();

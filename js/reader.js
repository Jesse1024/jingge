(function () {
  var J = window.Jingge;
  var params = new URLSearchParams(location.search);
  var book = J.bookById(params.get("book"));
  if (!book) {
    location.replace("index.html");
    return;
  }

  var KIND = {
    prose: { fs: 22, ls: 0.14 },
    verse: { fs: 22, ls: 0.3 },
    mantra: { fs: 22, ls: 0.42 },
    head: { fs: 24, ls: 0.26 },
    aside: { fs: 16, ls: 0.06 },
    gap: { fs: 22, ls: 0 }
  };
  var PITCH = 36;

  var stage = document.getElementById("stage");
  var titleEl = document.getElementById("bar-title");
  var langBtn = document.getElementById("lang");
  var noteBtn = document.getElementById("note");
  var posKey = "jingge-pos-" + book.id;

  var pages = [];
  var view = 0;
  var single = false;
  var anchor = 0;
  var busy = false;

  function adv(ch, kind) {
    var spec = KIND[kind] || KIND.prose;
    var narrow = ch.charCodeAt(0) < 128;
    var glyph = narrow ? spec.fs * 0.5 : spec.fs;
    return glyph + spec.fs * spec.ls;
  }

  function runEm(text, kind) {
    var em = 0;
    for (var ch of text) em += adv(ch, kind);
    return em;
  }

  function flatten() {
    var runs = [];
    function push(kind, text, note) {
      if (!text) return;
      runs.push({ kind: kind, text: text, em: runEm(text, kind), note: note || "" });
    }
    book.sections.forEach(function (sec) {
      if (sec.heading) {
        if (runs.length) push("gap", "　", "");
        push("head", J.field(sec.heading), "");
      }
      sec.blocks.forEach(function (block) {
        var text = J.field(block.text);
        var note = block.note ? J.field(block.note) : "";
        var kind = block.kind === "verse" ? "verse"
          : block.kind === "mantra" ? "mantra"
          : block.kind === "note" ? "aside"
          : "prose";
        push(kind, text, note);
      });
    });
    return runs;
  }

  function split(run, room) {
    var chars = Array.from(run.text);
    var em = 0;
    var i = 0;
    for (; i < chars.length; i++) {
      var a = adv(chars[i], run.kind);
      if (i > 0 && em + a > room) break;
      em += a;
    }
    if (i === 0) {
      i = 1;
      em = adv(chars[0], run.kind);
    }
    var head = { kind: run.kind, text: chars.slice(0, i).join(""), em: em, note: run.note };
    var rest = chars.slice(i).join("");
    var tail = rest ? { kind: run.kind, text: rest, em: runEm(rest, run.kind), note: run.note } : null;
    return [head, tail];
  }

  function paginate(runs, colHeight, colsPerPage) {
    var columns = [];
    var col = [];
    var used = 0;
    var queue = runs.slice();

    function close() {
      if (!col.length) return;
      columns.push(col);
      col = [];
      used = 0;
    }

    while (queue.length) {
      var run = queue.shift();
      var room = colHeight - used;
      if ((run.kind === "verse" || run.kind === "head") && used > 0 && run.em > room && run.em <= colHeight) {
        close();
        queue.unshift(run);
        continue;
      }
      if (used > 0 && run.em > room) {
        var parts = split(run, room);
        if (parts[0]) col.push(parts[0]);
        close();
        if (parts[1]) queue.unshift(parts[1]);
        continue;
      }
      if (run.em > colHeight) {
        var broken = split(run, colHeight - used);
        if (broken[0]) col.push(broken[0]);
        close();
        if (broken[1]) queue.unshift(broken[1]);
        continue;
      }
      col.push(run);
      used += run.em;
    }
    close();

    var out = [];
    for (var i = 0; i < columns.length; i += colsPerPage) {
      out.push(columns.slice(i, i + colsPerPage));
    }
    return out.length ? out : [[]];
  }

  function pageChars(page) {
    var n = 0;
    page.forEach(function (col) {
      col.forEach(function (run) { n += Array.from(run.text).length; });
    });
    return n;
  }

  function charsBefore(index) {
    var n = 0;
    for (var i = 0; i < index && i < pages.length; i++) n += pageChars(pages[i]);
    return n;
  }

  function leaf(columns, num) {
    if (!columns || !columns.length) return "";
    var notes = [];
    columns.forEach(function (col) {
      col.forEach(function (run) {
        if (run.note && notes.indexOf(run.note) === -1) notes.push(run.note);
      });
    });
    var meipi = (J.notesOn() && J.hasNotes(book))
      ? '<div class="meipi">' + J.esc(notes.join("　")) + "</div>"
      : "";
    var cols = columns.map(function (col) {
      var spans = col.map(function (run) {
        return '<span class="k-' + run.kind + '">' + J.esc(run.text) + "</span>";
      }).join("");
      return '<div class="col">' + spans + "</div>";
    }).join("");
    return (
      '<div class="ban">' +
        '<span class="ban-name">' + J.esc(J.field(book.label)) + "</span>" +
        '<svg class="tail" viewBox="0 0 20 28" aria-hidden="true"><path d="M10 1 L19 12 L10 9 L1 12 Z"/><path class="tail-red" d="M10 13 L19 24 L10 21 L1 24 Z"/></svg>' +
        '<span class="ban-page">' + J.zhNum(num) + "</span>" +
      "</div>" +
      '<div class="frame">' +
        '<header class="tian">' +
          '<div class="run trans">' + J.esc(J.field(book.translator)) + "</div>" +
          '<div class="run title">' + J.esc(J.field(book.title)) + "</div>" +
        "</header>" +
        meipi +
        '<div class="text">' + cols + "</div>" +
      "</div>"
    );
  }

  function shell() {
    single = window.matchMedia("(max-width: 860px)").matches;
    var meipiH = J.notesOn() && J.hasNotes(book) ? 118 : 0;
    stage.innerHTML =
      '<div class="spread" id="spread" style="--tian:28px;--meipi:' + meipiH + 'px">' +
        '<article class="page pg-r" id="page-r"><div class="ban"></div><div class="frame"><header class="tian"></header><div class="meipi"></div><div class="text"></div></div></article>' +
        (single ? "" : '<div class="gutter" aria-hidden="true"><i></i></div><article class="page pg-l" id="page-l"></article>') +
      "</div>" +
      '<button type="button" class="turn next" id="next" aria-label="下一紙">〈</button>' +
      '<button type="button" class="turn prev" id="prev" aria-label="上一紙">〉</button>';
    stage.querySelector("#next").addEventListener("click", function (e) { e.stopPropagation(); go(1); });
    stage.querySelector("#prev").addEventListener("click", function (e) { e.stopPropagation(); go(-1); });
    var spread = stage.querySelector("#spread");
    spread.addEventListener("click", function (e) {
      if (e.target.closest("a, button")) return;
      if (String(window.getSelection && window.getSelection())) return;
      var box = spread.getBoundingClientRect();
      go(e.clientX < box.left + box.width / 2 ? 1 : -1);
    });
    var touchX = 0;
    spread.addEventListener("touchstart", function (e) { touchX = e.changedTouches[0].clientX; }, { passive: true });
    spread.addEventListener("touchend", function (e) {
      var dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1);
    }, { passive: true });
    return stage.querySelector(".pg-r .text");
  }

  function step() {
    return single ? 1 : 2;
  }

  function maxView() {
    if (!pages.length) return 0;
    var last = pages.length - 1;
    var s = step();
    return last - (last % s);
  }

  function paint() {
    var right = document.getElementById("page-r");
    var left = document.getElementById("page-l");
    right.classList.remove("blank");
    right.innerHTML = leaf(pages[view], view + 1);
    if (left) {
      var next = pages[view + 1];
      if (next && next.length) {
        left.classList.remove("blank");
        left.innerHTML = leaf(next, view + 2);
      } else {
        left.classList.add("blank");
        left.innerHTML = "";
      }
    }
    var atStart = view <= 0;
    var atEnd = view >= maxView();
    document.getElementById("prev").disabled = atStart;
    document.getElementById("next").disabled = atEnd;
    document.getElementById("prev").style.visibility = atStart ? "hidden" : "";
    document.getElementById("next").style.visibility = atEnd ? "hidden" : "";
  }

  function layout(keep) {
    var keepChars = keep ? charsBefore(view) : null;
    var probe = shell();
    var colHeight = probe.clientHeight - 6;
    var cols = Math.max(4, Math.floor(probe.clientWidth / PITCH));
    if (colHeight < 80) return;
    pages = paginate(flatten(), colHeight, cols);
    var s = step();
    if (keepChars == null) {
      var stored = Number(sessionStorage.getItem(posKey) || 0);
      if (!Number.isFinite(stored)) stored = 0;
      view = Math.max(0, Math.min(stored - (stored % s), maxView()));
    } else {
      var acc = 0;
      var found = 0;
      for (var i = 0; i < pages.length; i++) {
        var size = pageChars(pages[i]);
        if (acc + size > keepChars) { found = i; break; }
        acc += size;
        found = i;
      }
      view = Math.max(0, Math.min(found - (found % s), maxView()));
    }
    sessionStorage.setItem(posKey, String(view));
    paint();
  }

  function go(dir) {
    if (busy) return;
    var next = view + dir * step();
    next = Math.max(0, Math.min(next, maxView()));
    if (next === view) return;
    busy = true;
    var spread = document.getElementById("spread");
    spread.classList.add(dir > 0 ? "to-next" : "to-prev");
    window.setTimeout(function () {
      view = next;
      anchor = charsBefore(view);
      sessionStorage.setItem(posKey, String(view));
      paint();
      spread.classList.remove("to-next", "to-prev");
      busy = false;
    }, 180);
  }

  function syncChrome() {
    var traditional = J.lang() === "t";
    document.documentElement.lang = traditional ? "zh-Hant" : "zh-Hans";
    document.title = J.field(book.label) + " · " + J.field(window.LIBRARY.name);
    titleEl.textContent = J.field(book.label);
    var barLinks = document.querySelectorAll(".bar a");
    if (barLinks[0]) barLinks[0].textContent = J.field(window.LIBRARY.name);
    if (barLinks[1]) barLinks[1].textContent = traditional ? "來源" : "来源";
    langBtn.textContent = traditional ? "简" : "繁";
    if (J.hasNotes(book)) {
      noteBtn.hidden = false;
      noteBtn.classList.toggle("on", J.notesOn());
      noteBtn.textContent = traditional ? "眉批" : "眉批";
    } else {
      noteBtn.hidden = true;
    }
  }

  langBtn.addEventListener("click", function () {
    anchor = charsBefore(view);
    J.setLang(J.lang() === "t" ? "s" : "t");
    syncChrome();
    layout(true);
  });

  noteBtn.addEventListener("click", function () {
    anchor = charsBefore(view);
    J.setNotes(!J.notesOn());
    syncChrome();
    layout(true);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { e.preventDefault(); go(1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); go(-1); }
    else if (e.key === "Home") { e.preventDefault(); go(-999); }
    else if (e.key === "End") { e.preventDefault(); go(999); }
  });

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () { layout(true); }, 120);
  });

  var stored = Number(sessionStorage.getItem(posKey) || 0);
  view = Number.isFinite(stored) ? stored : 0;
  anchor = 0;
  syncChrome();
  layout(false);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { layout(true); });
  }
})();

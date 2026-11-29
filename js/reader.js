(function () {
  var J = window.Jingge;
  var params = new URLSearchParams(location.search);
  var book = J.bookById(params.get("book"));
  if (!book) {
    location.replace("index.html");
    return;
  }

  var stage = document.getElementById("stage");
  var titleEl = document.getElementById("bar-title");
  var langBtn = document.getElementById("lang");
  var glossBtn = document.getElementById("gloss");
  var noteBtn = document.getElementById("note");
  var posKey = "jingge-h-" + book.id;
  var notes = (window.NOTES && window.NOTES[book.id]) || [];

  var pages = [];
  var view = 0;
  var single = false;
  var anchor = 0;
  var busy = false;

  function blockNote(si, bi) {
    var sec = notes[si] || {};
    var blocks = sec.blocks || [];
    return blocks[bi] || {};
  }

  function units() {
    var out = [];
    var showGloss = J.glossOn();
    var showComment = J.commentOn();
    book.sections.forEach(function (sec, si) {
      if (sec.heading) out.push({ kind: "head", text: J.field(sec.heading) });
      var buf = [];
      function flush() {
        if (!buf.length) return;
        var text = buf.map(function (b) { return b.text; }).join("");
        var gloss = buf.map(function (b) { return b.gloss; }).filter(Boolean).join("");
        var comment = "";
        var by = "";
        buf.forEach(function (b) {
          if (b.comment) {
            comment = b.comment;
            by = b.by || "";
          }
        });
        out.push({
          kind: buf[0].kind === "verse" ? "verse" : buf[0].kind,
          text: text,
          gloss: showGloss ? gloss : "",
          comment: showComment ? comment : "",
          by: by
        });
        buf = [];
      }
      sec.blocks.forEach(function (block, bi) {
        var extra = blockNote(si, bi);
        var kind = block.kind === "mantra" ? "mantra" : block.kind === "note" ? "aside" : block.kind === "verse" ? "verse" : "prose";
        var item = {
          kind: kind,
          text: J.field(block.text),
          gloss: extra.gloss ? J.field(extra.gloss) : "",
          comment: extra.comment ? J.field(extra.comment) : "",
          by: extra.by ? J.field(extra.by) : ""
        };
        if (kind === "verse") {
          if (buf.length && buf[0].kind !== "verse") flush();
          buf.push(item);
          if (buf.length === 4 || item.gloss || item.comment) flush();
          return;
        }
        if (buf.length && buf[0].kind === "verse") flush();
        buf.push(item);
        var joined = buf.reduce(function (n, b) { return n + b.text.length; }, 0);
        if (item.gloss || item.comment || joined > 92 || kind !== "prose") flush();
      });
      flush();
      var secNote = notes[si] || {};
      if (showComment && secNote.comment && out.length) {
        var last = out[out.length - 1];
        if (!last.comment) {
          last.comment = J.field(secNote.comment);
          last.by = secNote.by ? J.field(secNote.by) : "";
        }
      }
    });
    return out.length ? out : [{ kind: "prose", text: "", gloss: "", comment: "", by: "" }];
  }

  function piece(unit) {
    if (unit.kind === "head") return '<h2 class="piece head">' + J.esc(unit.text) + "</h2>";
    var html = '<p class="piece orig ' + unit.kind + '">' + J.esc(unit.text) + "</p>";
    if (unit.gloss) html += '<p class="piece gloss">' + J.esc(unit.gloss) + "</p>";
    if (unit.comment) {
      html += '<p class="piece cmt">' + (unit.by ? '<span class="who">' + J.esc(unit.by) + "</span>" : "") + J.esc(unit.comment) + "</p>";
    }
    return html;
  }

  function paginate(list, width, height) {
    var box = document.getElementById("measure");
    box.style.width = width + "px";
    box.innerHTML = list.map(function (unit) {
      return '<div class="unit">' + piece(unit) + "</div>";
    }).join("");
    var nodes = box.children;
    var pagesOut = [];
    var current = [];
    var used = 0;
    for (var i = 0; i < list.length; i++) {
      var h = nodes[i].offsetHeight;
      var withNext = 0;
      if (list[i].kind === "head" && nodes[i + 1]) withNext = nodes[i + 1].offsetHeight;
      if (current.length && used + h + withNext > height) {
        pagesOut.push(current);
        current = [];
        used = 0;
      }
      current.push(piece(list[i]));
      used += h;
    }
    if (current.length) pagesOut.push(current);
    box.innerHTML = "";
    return pagesOut.length ? pagesOut : [[""]];
  }

  function pageChars(page) {
    return page.join("").length;
  }

  function charsBefore(index) {
    var n = 0;
    for (var i = 0; i < index && i < pages.length; i++) n += pageChars(pages[i]);
    return n;
  }

  function leaf(parts, num) {
    if (!parts) return "";
    return (
      '<header class="tian">' +
        '<div class="run title">' + J.esc(J.field(book.title)) + "</div>" +
        '<div class="run trans">' + J.esc(J.field(book.translator)) + "</div>" +
      "</header>" +
      '<div class="body">' + parts.join("") + "</div>" +
      '<footer class="foot"><span>' + J.esc(J.field(book.label)) + "</span><span>" + J.zhNum(num) + "</span></footer>"
    );
  }

  function shell() {
    single = window.matchMedia("(max-width: 860px)").matches;
    stage.innerHTML =
      '<div class="spread" id="spread">' +
        '<article class="page pg-l" id="page-l"><div class="frame"><header class="tian"></header><div class="body"></div></div></article>' +
        (single ? "" : '<div class="gutter" aria-hidden="true"><i></i></div><article class="page pg-r" id="page-r"></article>') +
      "</div>" +
      '<div class="turns">' +
        '<button type="button" id="prev" aria-label="上一页">上一页</button>' +
        '<button type="button" id="next" aria-label="下一页">下一页</button>' +
      "</div>" +
      '<div id="measure" class="measure"></div>';
    document.getElementById("next").addEventListener("click", function (e) { e.stopPropagation(); go(1); });
    document.getElementById("prev").addEventListener("click", function (e) { e.stopPropagation(); go(-1); });
    var left = document.getElementById("page-l");
    var right = document.getElementById("page-r");
    if (right) {
      right.addEventListener("click", function (e) {
        if (e.target.closest("a, button")) return;
        if (String(window.getSelection && window.getSelection())) return;
        go(1);
      });
    }
    if (left && !single) {
      left.addEventListener("click", function (e) {
        if (e.target.closest("a, button")) return;
        if (String(window.getSelection && window.getSelection())) return;
        go(-1);
      });
    }
    var touchX = 0;
    stage.addEventListener("touchstart", function (e) { touchX = e.changedTouches[0].clientX; }, { passive: true });
    stage.addEventListener("touchend", function (e) {
      if (String(window.getSelection && window.getSelection())) return;
      var dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 48) go(dx < 0 ? 1 : -1);
    }, { passive: true });
    return document.querySelector("#page-l .body");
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
    var left = document.getElementById("page-l");
    var right = document.getElementById("page-r");
    left.classList.remove("blank");
    left.innerHTML = '<div class="frame">' + leaf(pages[view], view + 1) + "</div>";
    if (right) {
      var next = pages[view + 1];
      if (next && next.length) {
        right.classList.remove("blank");
        right.innerHTML = '<div class="frame">' + leaf(next, view + 2) + "</div>";
      } else {
        right.classList.add("blank");
        right.innerHTML = "";
      }
    }
    var atStart = view <= 0;
    var atEnd = view >= maxView();
    document.getElementById("prev").disabled = atStart;
    document.getElementById("next").disabled = atEnd;
    var seen = Math.min(pages.length, view + (right && right.classList.contains("blank") ? 1 : step()));
    var ratio = pages.length ? seen / pages.length : 0;
    var fill = document.getElementById("progress-fill");
    var label = document.getElementById("progress-label");
    if (fill) fill.style.width = Math.round(ratio * 1000) / 10 + "%";
    if (label) label.textContent = seen + " / " + pages.length;
    var excerpt = document.getElementById("excerpt");
    if (excerpt) excerpt.hidden = true;
  }

  function layout(keep) {
    var keepChars = keep ? charsBefore(view) : null;
    var probe = shell();
    var style = window.getComputedStyle(probe);
    var padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    var padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    var height = probe.clientHeight - padY - 12;
    var width = probe.clientWidth - padX;
    if (height < 80 || width < 80) return;
    pages = paginate(units(), width, height);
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
    var next = Math.max(0, Math.min(view + dir * step(), maxView()));
    if (next === view) return;
    busy = true;
    var spread = document.getElementById("spread");
    spread.classList.add(dir > 0 ? "to-next" : "to-prev");
    window.setTimeout(function () {
      view = next;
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
    glossBtn.classList.toggle("on", J.glossOn());
    noteBtn.classList.toggle("on", J.commentOn());
    glossBtn.textContent = traditional ? "譯" : "译";
    noteBtn.textContent = traditional ? "注" : "注";
  }

  function relayout() {
    anchor = charsBefore(view);
    syncChrome();
    layout(true);
  }

  langBtn.addEventListener("click", function () {
    J.setLang(J.lang() === "t" ? "s" : "t");
    relayout();
  });
  glossBtn.addEventListener("click", function () {
    J.setGloss(!J.glossOn());
    relayout();
  });
  noteBtn.addEventListener("click", function () {
    J.setComment(!J.commentOn());
    relayout();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); go(1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(-1); }
    else if (e.key === "Home") { e.preventDefault(); go(-999); }
    else if (e.key === "End") { e.preventDefault(); go(999); }
  });

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () { layout(true); }, 120);
  });

  var excerptBtn = document.getElementById("excerpt");
  var picked = "";

  function pageSelection() {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return "";
    var node = sel.anchorNode;
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || !el.closest || !el.closest(".body")) return "";
    return sel.toString().replace(/[ \t\u3000]+/g, "").replace(/\n+/g, "\n").trim();
  }

  function narrow() {
    return window.matchMedia("(max-width: 860px)").matches;
  }

  function placeExcerpt() {
    if (!document.getElementById("card-sheet").hidden) {
      excerptBtn.hidden = true;
      return;
    }
    var sel = window.getSelection();
    picked = pageSelection();
    if (!picked) {
      excerptBtn.hidden = true;
      return;
    }
    excerptBtn.hidden = false;
    excerptBtn.textContent = J.lang() === "t" ? "做成書籤" : "做成书签";
    if (narrow()) return;
    var rect = sel && sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null;
    excerptBtn.style.bottom = "auto";
    excerptBtn.style.transform = "none";
    if (!rect || (!rect.width && !rect.height)) {
      excerptBtn.style.top = "auto";
      excerptBtn.style.bottom = "28px";
      excerptBtn.style.left = "50%";
      excerptBtn.style.transform = "translateX(-50%)";
      return;
    }
    var top = rect.top - 46;
    if (top < 58) top = Math.min(window.innerHeight - 48, rect.bottom + 8);
    var left = rect.left + Math.min(rect.width, 160) / 2 - 52;
    excerptBtn.style.top = top + "px";
    excerptBtn.style.left = Math.max(10, Math.min(window.innerWidth - 118, left)) + "px";
  }

  var openedAt = 0;
  function openExcerpt(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (Date.now() - openedAt < 600) return;
    if (!picked) picked = pageSelection();
    if (!picked) return;
    openedAt = Date.now();
    excerptBtn.hidden = true;
    if (window.getSelection) window.getSelection().removeAllRanges();
    window.JinggeCards.open({
      text: picked,
      title: J.field(book.title),
      translator: J.field(book.translator),
      label: J.field(book.label),
      seal: J.field(book.seal)
    });
  }

  var selTimer = 0;
  document.addEventListener("selectionchange", function () {
    window.clearTimeout(selTimer);
    selTimer = window.setTimeout(placeExcerpt, 80);
  });
  document.addEventListener("touchend", function () {
    window.setTimeout(placeExcerpt, 320);
  }, { passive: true });
  excerptBtn.addEventListener("pointerdown", function (e) { e.preventDefault(); });
  excerptBtn.addEventListener("pointerup", openExcerpt);
  excerptBtn.addEventListener("click", openExcerpt);

  syncChrome();
  layout(false);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { layout(true); });
  }
})();

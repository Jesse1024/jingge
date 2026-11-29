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
  var flowText = "";
  var parts = [];
  var savedPlain = "";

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
    var list = out.length ? out : [{ kind: "prose", text: "", gloss: "", comment: "", by: "" }];
    stamp(list);
    return list;
  }

  function stamp(list) {
    flowText = "";
    list.forEach(function (unit, i) {
      if (i) flowText += "\n";
      unit.at = flowText.length;
      flowText += unit.text || "";
      unit.glossAt = -1;
      unit.cmtAt = -1;
      if (unit.gloss) {
        flowText += "\n";
        unit.glossAt = flowText.length;
        flowText += unit.gloss;
      }
      if (unit.comment) {
        flowText += "\n";
        unit.cmtAt = flowText.length;
        flowText += (unit.by || "") + unit.comment;
      }
    });
  }

  function atAttr(n) {
    return ' data-at="' + n + '"';
  }

  function piece(unit) {
    if (unit.kind === "head") return '<h2 class="piece head"' + atAttr(unit.at) + ">" + J.esc(unit.text) + "</h2>";
    var html = '<p class="piece orig ' + unit.kind + '"' + atAttr(unit.at) + ">" + J.esc(unit.text) + "</p>";
    if (unit.gloss) html += '<p class="piece gloss"' + atAttr(unit.glossAt) + ">" + J.esc(unit.gloss) + "</p>";
    if (unit.comment) {
      html += '<p class="piece cmt"' + atAttr(unit.cmtAt) + ">" + (unit.by ? '<span class="who">' + J.esc(unit.by) + "</span>" : "") + J.esc(unit.comment) + "</p>";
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
    function armClick(page, dir) {
      var origin = null;
      page.addEventListener("pointerdown", function (e) {
        origin = { x: e.clientX, y: e.clientY };
      });
      page.addEventListener("click", function (e) {
        if (e.target.closest("a, button")) return;
        if (parts.length || savedPlain) return;
        if (String(window.getSelection && window.getSelection())) return;
        if (origin && (Math.abs(e.clientX - origin.x) > 5 || Math.abs(e.clientY - origin.y) > 5)) return;
        go(dir);
      });
    }
    if (right) armClick(right, 1);
    if (left && !single) armClick(left, -1);
    var touchX = 0;
    stage.addEventListener("touchstart", function (e) { touchX = e.changedTouches[0].clientX; }, { passive: true });
    stage.addEventListener("touchend", function (e) {
      var dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) < 48) return;
      commitLive();
      go(dx < 0 ? 1 : -1);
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
    refreshPick();
  }

  function layout(keep) {
    var carried = quoteNow();
    parts = [];
    savedPlain = carried;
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
    var continuing = !!(rangeOffsets() || parts.length || savedPlain);
    commitLive();
    if (busy) return;
    var jump = continuing ? dir : dir * step();
    var limit = continuing ? Math.max(0, pages.length - 1) : maxView();
    var next = Math.max(0, Math.min(view + jump, limit));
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
    var homeLink = document.querySelector(".bar a[href='index.html']");
    if (homeLink) homeLink.textContent = J.field(window.LIBRARY.name);
    var sourceLink = document.getElementById("source-link");
    if (sourceLink) sourceLink.textContent = traditional ? "來源" : "来源";
    var fishLink = document.getElementById("fish-link");
    if (fishLink) fishLink.textContent = traditional ? "敲木魚" : "敲木鱼";
    var copyLink = document.getElementById("copy-link");
    if (copyLink) {
      copyLink.textContent = traditional ? "抄經" : "抄经";
      var which = book.id === "diamond" ? "diamond" : "heart";
      copyLink.href = "copy.html?book=" + which;
    }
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

  function pointOffset(container, offset) {
    if (!container) return null;
    if (container.nodeType === 3) {
      var host = container.parentElement && container.parentElement.closest("[data-at]");
      if (!host) return null;
      var base = Number(host.getAttribute("data-at"));
      var extra = 0;
      var n = host.firstChild;
      while (n && n !== container) {
        extra += (n.textContent || "").length;
        n = n.nextSibling;
      }
      return base + extra + offset;
    }
    if (container.nodeType !== 1) return null;
    if (offset >= container.childNodes.length) {
      var tail = container.closest("[data-at]");
      if (!tail) return null;
      return Number(tail.getAttribute("data-at")) + tail.textContent.length;
    }
    var child = container.childNodes[offset];
    if (!child) return null;
    if (child.nodeType === 3) return pointOffset(child, 0);
    var marked = child.nodeType === 1 && child.hasAttribute("data-at") ? child : child.querySelector && child.querySelector("[data-at]");
    if (!marked) return null;
    return Number(marked.getAttribute("data-at"));
  }

  function rangeOffsets() {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    var range = sel.getRangeAt(0);
    var start = pointOffset(range.startContainer, range.startOffset);
    var end = pointOffset(range.endContainer, range.endOffset);
    if (start == null || end == null || start === end) return null;
    if (end < start) {
      var swap = start;
      start = end;
      end = swap;
    }
    return { start: start, end: end };
  }

  function addPart(start, end) {
    if (!(end > start)) return;
    var next = parts.concat([{ start: start, end: end }]);
    next.sort(function (a, b) { return a.start - b.start; });
    var merged = [];
    next.forEach(function (part) {
      var last = merged[merged.length - 1];
      if (last && part.start <= last.end + 40) {
        last.start = Math.min(last.start, part.start);
        last.end = Math.max(last.end, part.end);
      } else {
        merged.push({ start: part.start, end: part.end });
      }
    });
    parts = merged;
  }

  function rangesNow() {
    var all = parts.slice();
    var live = rangeOffsets();
    if (live) all = all.concat([live]);
    all.sort(function (a, b) { return a.start - b.start; });
    var merged = [];
    all.forEach(function (part) {
      var last = merged[merged.length - 1];
      if (last && part.start <= last.end + 40) {
        last.start = Math.min(last.start, part.start);
        last.end = Math.max(last.end, part.end);
      } else {
        merged.push({ start: part.start, end: part.end });
      }
    });
    return merged;
  }

  function quoteNow() {
    var text = rangesNow().map(function (part) {
      return flowText.slice(part.start, part.end).replace(/\n+/g, "\n").trim();
    }).filter(Boolean).join("\n");
    if (savedPlain && text) return savedPlain + "\n" + text;
    return savedPlain || text;
  }

  function commitLive() {
    var live = rangeOffsets();
    if (live) addPart(live.start, live.end);
  }

  function refreshPick() {
    var bar = document.getElementById("pick");
    var note = document.getElementById("pick-note");
    var make = document.getElementById("pick-make");
    if (!bar) return;
    var text = quoteNow();
    var sheet = document.getElementById("card-sheet");
    if (!text || (sheet && !sheet.hidden)) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    var traditional = J.lang() === "t";
    make.textContent = traditional ? "做成書籤" : "做成书签";
    document.getElementById("pick-cancel").textContent = traditional ? "取消" : "取消";
    if (parts.length && rangeOffsets()) {
      note.textContent = traditional ? "前後頁已經接上，可以做成一張書籤。" : "前后页已经接上，可以做成一张书签。";
    } else if (parts.length || savedPlain) {
      note.textContent = traditional ? "上頁已選。在這一頁再選後面的文字，會接到同一張書籤。" : "上页已选。在这一页再选后面的文字，会接到同一张书签。";
    } else {
      note.textContent = traditional ? "翻頁不會丟掉這段。下頁再選，會接到同一張書籤。" : "翻页不会丢掉这段。下页再选，会接到同一张书签。";
    }
  }

  function clearPick() {
    parts = [];
    savedPlain = "";
    if (window.getSelection) window.getSelection().removeAllRanges();
    refreshPick();
  }

  var openedAt = 0;
  function openExcerpt(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (Date.now() - openedAt < 600) return;
    var text = quoteNow();
    if (!text) return;
    openedAt = Date.now();
    clearPick();
    window.JinggeCards.open({
      text: text,
      title: J.field(book.title),
      translator: J.field(book.translator),
      label: J.field(book.label),
      seal: J.field(book.seal)
    });
  }

  var selTimer = 0;
  document.addEventListener("selectionchange", function () {
    window.clearTimeout(selTimer);
    selTimer = window.setTimeout(refreshPick, 80);
  });
  document.getElementById("pick-make").addEventListener("click", openExcerpt);
  document.getElementById("pick-cancel").addEventListener("click", function (e) {
    e.preventDefault();
    e.stopPropagation();
    clearPick();
  });

  syncChrome();
  layout(false);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { layout(true); });
  }
})();

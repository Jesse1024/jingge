(function () {
  var J = window.Jingge;
  var HAN = /[\u3400-\u9fff]/;
  var grid = document.getElementById("grid");
  var ink = document.getElementById("ink");
  var countEl = document.getElementById("count");
  var hint = document.getElementById("hint");
  var sheet = document.querySelector(".side");
  var reshuffle = document.getElementById("reshuffle");
  var langBtn = document.getElementById("lang");
  var back = document.querySelector(".back");
  var heartBtn = document.getElementById("pick-heart");
  var diamondBtn = document.getElementById("pick-diamond");

  var COPY = {
    t: {
      title: "抄經 · 經閣",
      back: "經閣",
      lang: "简",
      heart: "心經",
      diamond: "金剛經",
      again: "換一段",
      hint: "楷書，由右向左。淡的是拓印，敲對的字才顯出來。",
      done: "這一遍齊了。",
      pen: "把字敲下來",
      seen: "已現"
    },
    s: {
      title: "抄经 · 经阁",
      back: "经阁",
      lang: "繁",
      heart: "心经",
      diamond: "金刚经",
      again: "换一段",
      hint: "楷书，由右向左。淡的是拓印，敲对的字才显出来。",
      done: "这一遍齐了。",
      pen: "把字敲下来",
      seen: "已现"
    }
  };

  var bookId = "heart";
  var passage = [];
  var cursor = 0;
  var diamondAt = 0;
  var composing = false;

  function t() {
    return COPY[J.lang() === "s" ? "s" : "t"];
  }

  function applyChrome() {
    var word = t();
    document.title = word.title;
    document.documentElement.lang = J.lang() === "s" ? "zh-Hans" : "zh-Hant";
    back.textContent = word.back;
    langBtn.textContent = word.lang;
    heartBtn.textContent = word.heart;
    diamondBtn.textContent = word.diamond;
    reshuffle.textContent = word.again;
    ink.setAttribute("aria-label", word.pen);
    ink.placeholder = word.pen;
    heartBtn.setAttribute("aria-pressed", bookId === "heart" ? "true" : "false");
    diamondBtn.setAttribute("aria-pressed", bookId === "diamond" ? "true" : "false");
    reshuffle.hidden = bookId !== "diamond";
  }

  function book(id) {
    var list = window.LIBRARY.books;
    var i;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function gather(id) {
    var src = book(id);
    var chars = [];
    var starts = [];
    src.sections.forEach(function (sec) {
      if (id === "diamond" && sec.kind === "liturgy") return;
      sec.blocks.forEach(function (block) {
        if (block.kind === "note") return;
        var text = J.field(block.text);
        var chunk = [];
        var i;
        for (i = 0; i < text.length; i++) if (HAN.test(text.charAt(i))) chunk.push(text.charAt(i));
        if (!chunk.length) return;
        starts.push(chars.length);
        chars = chars.concat(chunk);
      });
    });
    return { chars: chars, starts: starts };
  }

  function chooseDiamond(full, need) {
    var starts = full.starts.filter(function (at) { return at + need <= full.chars.length; });
    if (!starts.length) starts = [0];
    diamondAt = starts[Math.floor(Math.random() * starts.length)];
    return full.chars.slice(diamondAt, diamondAt + need);
  }

  function load(nextId, keepPlace) {
    bookId = nextId === "diamond" ? "diamond" : "heart";
    var heart = gather("heart");
    if (bookId === "heart") {
      passage = heart.chars;
    } else {
      var full = gather("diamond");
      if (!keepPlace) passage = chooseDiamond(full, heart.chars.length);
      else passage = full.chars.slice(diamondAt, diamondAt + heart.chars.length);
    }
    cursor = 0;
    draw();
  }

  var rowsUsed = 16;

  function phone() {
    return window.matchMedia("(max-width: 720px)").matches;
  }

  function fit() {
    if (phone()) {
      rowsUsed = 11;
      grid.style.gridTemplateRows = "repeat(11, 46px)";
      grid.style.setProperty("--cell", "46px");
      return;
    }
    var leaf = document.getElementById("leaf");
    var box = leaf.getBoundingClientRect();
    var n = passage.length || 1;
    var w = Math.max(48, box.width - 28);
    var h = Math.max(48, box.height - 28);
    var bestRows = 16;
    var best = Infinity;
    var r;
    for (r = 8; r <= 40; r++) {
      var cols = Math.ceil(n / r);
      var cw = w / cols;
      var ch = h / r;
      if (cw < 16 || ch < 16) continue;
      var score = Math.abs(cw - ch);
      if (score < best) {
        best = score;
        bestRows = r;
      }
    }
    if (best === Infinity) bestRows = Math.min(40, n);
    rowsUsed = bestRows;
    grid.style.gridTemplateRows = "repeat(" + bestRows + ", minmax(0, 1fr))";
    var colsUsed = Math.ceil(n / bestRows);
    var cell = Math.min(w / colsUsed, h / bestRows);
    grid.style.setProperty("--cell", Math.floor(cell) + "px");
  }

  function wash(index) {
    if (phone()) return "0.82";
    var row = index % rowsUsed;
    var fade = rowsUsed > 1 ? row / (rowsUsed - 1) : 0;
    return (0.55 - fade * 0.32).toFixed(3);
  }

  function draw() {
    applyChrome();
    fit();
    var html = "";
    var i;
    for (i = 0; i < passage.length; i++) {
      var ch = passage[i];
      var cls = "cell" + (i < cursor ? " on" : "") + (i === cursor ? " now" : "");
      html += '<span class="' + cls + '" style="--wash:' + wash(i) + '">' +
        '<i class="ghost">' + ch + "</i>" +
        '<b class="ink">' + ch + "</b></span>";
    }
    grid.innerHTML = html;
    var word = t();
    var done = cursor >= passage.length;
    sheet.classList.toggle("done", done);
    hint.textContent = done ? word.done : word.hint;
    countEl.textContent = word.seen + " " + (J.zhNum ? J.zhNum(cursor) : cursor) + " / " + (J.zhNum ? J.zhNum(passage.length) : passage.length);
    var current = grid.querySelector(".now");
    if (current && phone()) current.scrollIntoView({ inline: "center", block: "nearest" });
  }

  function miss() {
    var cell = grid.querySelector(".now");
    if (!cell) return;
    cell.classList.add("miss");
    window.setTimeout(function () { cell.classList.remove("miss"); }, 160);
  }

  function accept(raw) {
    var i;
    for (i = 0; i < raw.length; i++) {
      var ch = raw.charAt(i);
      if (!HAN.test(ch)) continue;
      if (cursor >= passage.length) return;
      if (ch === passage[cursor]) {
        cursor += 1;
        draw();
      } else {
        miss();
        return;
      }
    }
  }

  ink.addEventListener("compositionstart", function () { composing = true; });
  ink.addEventListener("compositionend", function (event) {
    composing = false;
    accept(event.data || ink.value);
    ink.value = "";
  });
  ink.addEventListener("input", function () {
    if (composing) return;
    accept(ink.value);
    ink.value = "";
  });
  ink.addEventListener("keydown", function (event) {
    if (event.key === "Backspace" && !composing) {
      event.preventDefault();
      if (cursor > 0) {
        cursor -= 1;
        draw();
      }
    }
  });

  heartBtn.addEventListener("click", function () { load("heart"); ink.focus(); });
  diamondBtn.addEventListener("click", function () { load("diamond"); ink.focus(); });
  reshuffle.addEventListener("click", function () { load("diamond"); ink.focus(); });
  langBtn.addEventListener("click", function () {
    J.setLang(J.lang() === "t" ? "s" : "t");
    load(bookId, true);
    ink.focus();
  });
  document.getElementById("leaf").addEventListener("pointerdown", function () {
    ink.focus();
  });
  window.addEventListener("resize", fit);
  if (window.ResizeObserver) new ResizeObserver(fit).observe(document.getElementById("leaf"));

  var query = new URLSearchParams(location.search).get("book");
  load(query === "diamond" ? "diamond" : "heart");
  ink.focus();
})();

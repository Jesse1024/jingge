(function () {
  var J = window.Jingge;
  var TEMPLATES = [
    { id: "su", name: { t: "素箋", s: "素笺" } },
    { id: "zhu", name: { t: "朱欄", s: "朱栏" } },
    { id: "qing", name: { t: "青布", s: "青布" } },
    { id: "mo", name: { t: "墨拓", s: "墨拓" } }
  ];
  var current = "su";
  var payload = null;
  var sheet = document.getElementById("card-sheet");
  var preview = document.getElementById("card-preview");
  var thumbs = document.getElementById("card-templates");
  var hint = document.getElementById("card-hint");
  var saveBtn = document.getElementById("card-save");
  var titleEl = document.getElementById("card-title");
  var closeBtn = document.getElementById("card-close");

  function copy() {
    if (J.lang() === "t") {
      return {
        title: "做成書籤",
        save: "保存書籤",
        close: "關閉",
        long: "這段比較長，字會縮小，仍然可以保存。",
        desk: "會下載一張圖片到這台電腦。",
        phone: "保存時打開系統分享，點「儲存影像」放進相簿。網頁不能直接寫入相簿。",
        saved: "已開始下載。",
        shared: "請在選單裡選擇儲存到相簿。"
      };
    }
    return {
      title: "做成书签",
      save: "保存书签",
      close: "关闭",
      long: "这段比较长，字会缩小，仍然可以保存。",
      desk: "会下载一张图片到这台电脑。",
        phone: "保存时打开系统分享，点「存储图像」放进相册。网页不能直接写入相册。",
      saved: "已开始下载。",
      shared: "请在菜单里选择保存到相册。"
    };
  }

  function phone() {
    return window.matchMedia("(max-width: 860px), (pointer: coarse)").matches;
  }

  function rnd(seed) {
    var x = seed % 2147483647;
    if (x <= 0) x += 2147483646;
    return function () {
      x = (x * 16807) % 2147483647;
      return (x - 1) / 2147483646;
    };
  }

  function wrap(ctx, text, maxWidth, size) {
    var lines = [];
    var line = "";
    var unit = unitWidth(ctx, size);
    var source = String(text || "").slice(0, 360);
    function widthOf(value) {
      return Math.max(ctx.measureText(value).width, value.length * unit);
    }
    for (var i = 0; i < source.length; i++) {
      var ch = source[i];
      if (ch === "\n") {
        lines.push(line);
        line = "";
        continue;
      }
      var test = line + ch;
      if (line && widthOf(test) > maxWidth) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function fit(ctx, text, maxWidth, maxHeight, start, min) {
    var size = start;
    var lines = [];
    var leading = 1.62;
    var guard = 0;
    while (size >= min && guard < 40) {
      guard += 1;
      ctx.font = size + 'px "LXGW WenKai", "Songti SC", "SimSun", serif';
      lines = wrap(ctx, text, maxWidth, size);
      if (lines.length * size * leading <= maxHeight) {
        return { size: size, lines: lines, leading: leading };
      }
      size -= 2;
    }
    ctx.font = min + 'px "LXGW WenKai", "Songti SC", "SimSun", serif';
    lines = wrap(ctx, text, maxWidth, min);
    var maxLines = Math.max(1, Math.floor(maxHeight / (min * leading)));
    var clipped = lines.length > maxLines;
    lines = lines.slice(0, maxLines);
    if (clipped && lines.length) {
      var last = lines[lines.length - 1].replace(/[，。、；：]?$/, "");
      lines[lines.length - 1] = clipLine(ctx, last + "…", maxWidth);
    }
    return { size: min, lines: lines, leading: leading };
  }

  function grain(ctx, w, h, color, seed, count) {
    var next = rnd(seed);
    ctx.fillStyle = color;
    for (var i = 0; i < count; i++) {
      ctx.globalAlpha = 0.15 + next() * 0.45;
      ctx.fillRect(next() * w, next() * h, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;
  }

  function sealChar(raw) {
    var text = String(raw || "").replace(/\s/g, "");
    var one = {
      "四十二": "章",
      "金刚": "金",
      "金剛": "金",
      "弥陀": "弥",
      "彌陀": "彌",
      "普门": "观",
      "普門": "觀"
    };
    if (one[text]) return one[text];
    return text.slice(0, 1) || "经";
  }

  function unitWidth(ctx, size) {
    var width = ctx.measureText("国").width;
    if (!(width > size * 0.6)) return size;
    return width;
  }

  function clipLine(ctx, text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    var cut = text;
    while (cut.length > 1 && ctx.measureText(cut + "…").width > maxWidth) cut = cut.slice(0, -1);
    return cut + "…";
  }

  function draw(canvas, id, data) {
    var ctx = canvas.getContext("2d");
    var w = canvas.width;
    var h = canvas.height;
    var s = w / 1080;
    ctx.clearRect(0, 0, w, h);
    var ink = "#1c140e";
    var paper = "#f3e6c8";
    var cinnabar = "#8f2d2a";
    var tea = "#8a6844";
    var pale = "#f4ead6";

    if (id === "qing") {
      ctx.fillStyle = "#1d2c4a";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#16243d";
      ctx.fillRect(0, 0, 92 * s, h);
      grain(ctx, w, h, "rgba(180,200,230,0.9)", 11, Math.floor(w * h / 1400));
      ink = pale;
      tea = "#d7c4a2";
    } else if (id === "mo") {
      ctx.fillStyle = "#14110e";
      ctx.fillRect(0, 0, w, h);
      grain(ctx, w, h, "rgba(220,200,170,0.8)", 29, Math.floor(w * h / 1100));
      ink = "#f0e6d4";
      tea = "#b9a488";
    } else {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, w, h);
      grain(ctx, w, h, "rgba(90,55,24,0.85)", id === "zhu" ? 7 : 3, Math.floor(w * h / 900));
    }

    var margin = (id === "zhu" ? 108 : id === "qing" ? 128 : 96) * s;
    var footerH = 150 * s;
    var boxX = margin;
    var boxW = w - margin * 2;
    var boxTop = (id === "zhu" ? 132 : 120) * s;
    var boxH = h - boxTop - footerH - 36 * s;
    if (id === "zhu") {
      ctx.strokeStyle = "rgba(48,28,14,0.82)";
      ctx.lineWidth = 3 * s;
      ctx.strokeRect(48 * s, 48 * s, w - 96 * s, h - 96 * s);
      ctx.lineWidth = 1 * s;
      ctx.strokeRect(62 * s, 62 * s, w - 124 * s, h - 124 * s);
    }

    var mark = sealChar(data.seal);
    var sealSize = 72 * s;
    var sealX = w - margin - sealSize / 2;
    var sealY = h - 78 * s - sealSize / 2;
    var creditW = sealX - sealSize / 2 - 28 * s - boxX;

    var len = String(data.text || "").length;
    var startPx = len < 20 ? 60 : len < 48 ? 50 : 40;
    var fitted = fit(ctx, data.text, boxW, boxH, Math.round(startPx * s), Math.round(22 * s));
    ctx.fillStyle = ink;
    ctx.font = fitted.size + 'px "LXGW WenKai", "Songti SC", "SimSun", serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    var lineH = fitted.size * fitted.leading;
    var blockH = fitted.lines.length * lineH;
    var y = boxTop + Math.max(0, (boxH - blockH) / 2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(boxX, boxTop, boxW, boxH);
    ctx.clip();
    fitted.lines.forEach(function (line) {
      ctx.fillText(line, boxX, y);
      y += lineH;
    });
    ctx.restore();

    var creditSize = Math.round(26 * s);
    var subSize = Math.round(20 * s);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = id === "zhu" ? cinnabar : tea;
    ctx.font = creditSize + 'px "LXGW WenKai", "Songti SC", serif';
    ctx.fillText(clipLine(ctx, data.label || data.title || "", creditW), boxX, h - 128 * s);
    ctx.fillStyle = tea;
    ctx.font = subSize + 'px "LXGW WenKai", "Songti SC", serif';
    if (data.translator) {
      ctx.fillText(clipLine(ctx, data.translator, creditW), boxX, h - 90 * s);
    }
    seal(ctx, sealX, sealY, sealSize, mark, cinnabar);
  }

  function seal(ctx, x, y, size, ch, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.5, size * 0.045);
    ctx.strokeRect(-size / 2, -size / 2, size, size);
    ctx.fillStyle = color;
    ctx.font = Math.round(size * 0.46) + 'px "LXGW WenKai", "Songti SC", serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(ch, 0, size * 0.02);
    ctx.restore();
  }

  function syncCopy() {
    var text = copy();
    titleEl.textContent = text.title;
    saveBtn.textContent = text.save;
    closeBtn.textContent = text.close;
    var note = phone() ? text.phone : text.desk;
    if (payload && payload.text && payload.text.length > 180) note = text.long + note;
    hint.textContent = note;
    thumbs.querySelectorAll("button").forEach(function (btn) {
      var item = TEMPLATES.filter(function (t) { return t.id === btn.dataset.id; })[0];
      btn.querySelector("span").textContent = J.field(item.name);
      btn.classList.toggle("on", btn.dataset.id === current);
    });
  }

  function redraw() {
    if (!payload) return;
    draw(preview, current, payload);
    thumbs.querySelectorAll("canvas").forEach(function (canvas) {
      draw(canvas, canvas.dataset.id, payload);
    });
    syncCopy();
  }

  function buildThumbs() {
    thumbs.innerHTML = "";
    TEMPLATES.forEach(function (item) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.id = item.id;
      btn.className = item.id === current ? "on" : "";
      var canvas = document.createElement("canvas");
      canvas.width = 270;
      canvas.height = 360;
      canvas.dataset.id = item.id;
      var span = document.createElement("span");
      span.textContent = J.field(item.name);
      btn.appendChild(canvas);
      btn.appendChild(span);
      btn.addEventListener("click", function () {
        current = item.id;
        redraw();
      });
      thumbs.appendChild(btn);
    });
  }

  function filename() {
    var stem = ((payload && payload.label) || "书签").replace(/[\\/:*?"<>|]/g, "");
    return stem + "-书签.png";
  }

  function download(blob) {
    var link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename();
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(link.href); }, 1500);
    hint.textContent = copy().saved;
  }

  function save() {
    if (!payload) return;
    preview.toBlob(function (blob) {
      if (!blob) return;
      var file = new File([blob], filename(), { type: "image/png" });
      var data = { files: [file], title: (payload.label || "") + copy().title };
      if (phone() && navigator.canShare && navigator.canShare(data)) {
        navigator.share(data).then(function () {
          hint.textContent = copy().shared;
        }).catch(function (err) {
          if (err && err.name === "AbortError") return;
          download(blob);
        });
        return;
      }
      download(blob);
    }, "image/png");
  }

  function open(data) {
    payload = data;
    if (!thumbs.children.length) buildThumbs();
    sheet.hidden = false;
    redraw();
    if (document.fonts && document.fonts.load) {
      document.fonts.load('48px "LXGW WenKai"').then(redraw).catch(function () {});
    }
  }

  function close() {
    sheet.hidden = true;
  }

  closeBtn.addEventListener("click", close);
  saveBtn.addEventListener("click", save);
  sheet.addEventListener("click", function (e) {
    if (e.target === sheet) close();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !sheet.hidden) close();
  });

  window.JinggeCards = { open: open };
})();

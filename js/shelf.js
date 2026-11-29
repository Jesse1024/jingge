(function () {
  var J = window.Jingge;
  var root = document.getElementById("books");
  var nameEl = document.getElementById("site-name");
  var lineEl = document.getElementById("site-line");
  var langBtn = document.getElementById("lang");

  function render() {
    var traditional = J.lang() === "t";
    document.documentElement.lang = traditional ? "zh-Hant" : "zh-Hans";
    nameEl.textContent = J.field(window.LIBRARY.name);
    var fishLink = document.getElementById("fish-link");
    if (fishLink) fishLink.textContent = traditional ? "木魚" : "木鱼";
    var copyLink = document.getElementById("copy-link");
    if (copyLink) copyLink.textContent = traditional ? "抄經" : "抄经";
    var srcLink = document.querySelector(".mark a.quiet[href='colophon.html']");
    if (srcLink) srcLink.textContent = traditional ? "來源" : "来源";
    var n = window.LIBRARY.books.length;
    var cn = "零一二三四五六七八九十";
    var count = cn.charAt(n) || String(n);
    lineEl.textContent = (traditional ? count + "部常誦" : count + "部常诵");
    langBtn.textContent = traditional ? "简" : "繁";
    langBtn.setAttribute("aria-label", traditional ? "改用简体" : "改用繁体");

    root.innerHTML = window.LIBRARY.books.map(function (book, i) {
      return (
        '<a class="vol" data-cloth="' + book.cloth + '" href="reader.html?book=' + book.id + '" style="--d:' + (i * 70) + 'ms">' +
          '<span class="cover">' +
            '<span class="stitch" aria-hidden="true"></span>' +
            '<span class="label">' + J.esc(J.field(book.label)) + "</span>" +
            '<span class="stamp">' + J.esc(J.field(book.seal)) + "</span>" +
          "</span>" +
          '<span class="blurb">' + J.esc(J.field(book.blurb)) + "</span>" +
        "</a>"
      );
    }).join("");
  }

  langBtn.addEventListener("click", function () {
    J.setLang(J.lang() === "t" ? "s" : "t");
    render();
  });

  render();
})();

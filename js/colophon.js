(function () {
  var J = window.Jingge;
  var list = document.getElementById("sources");
  var nameEl = document.getElementById("site-name");

  function render() {
    var traditional = J.lang() === "t";
    document.documentElement.lang = traditional ? "zh-Hant" : "zh-Hans";
    nameEl.textContent = J.field(window.LIBRARY.name);
    list.innerHTML = window.LIBRARY.books.map(function (book) {
      return (
        "<section>" +
          "<h2>" + J.esc(J.field(book.title)) + "</h2>" +
          "<p class=\"by\">" + J.esc(J.field(book.era)) + " · " + J.esc(J.field(book.translator)) + "</p>" +
          "<p>" + J.esc(J.field(book.source)) + "</p>" +
        "</section>"
      );
    }).join("");
  }

  render();
})();

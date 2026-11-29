(function () {
  var LANG_KEY = "jingge-lang";
  var NOTE_KEY = "jingge-note";

  function lang() {
    return localStorage.getItem(LANG_KEY) === "s" ? "s" : "t";
  }

  function setLang(next) {
    localStorage.setItem(LANG_KEY, next === "s" ? "s" : "t");
  }

  function notesOn() {
    return localStorage.getItem(NOTE_KEY) === "1";
  }

  function setNotes(on) {
    localStorage.setItem(NOTE_KEY, on ? "1" : "0");
  }

  function field(node) {
    if (!node) return "";
    var key = lang();
    return node[key] || node.t || "";
  }

  function zhNum(n) {
    var d = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
    if (n < 10) return d[n];
    if (n < 20) return "十" + (n === 10 ? "" : d[n % 10]);
    if (n < 100) {
      var tens = Math.floor(n / 10);
      var ones = n % 10;
      return d[tens] + "十" + (ones ? d[ones] : "");
    }
    if (n < 1000) {
      var hundreds = Math.floor(n / 100);
      var rest = n % 100;
      var head = d[hundreds] + "百";
      if (!rest) return head;
      if (rest < 10) return head + "零" + d[rest];
      return head + zhNum(rest);
    }
    return String(n);
  }

  function esc(s) {
    return String(s).replace(/[&<>]/g, function (c) {
      return c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&gt;";
    });
  }

  function bookById(id) {
    var books = (window.LIBRARY && window.LIBRARY.books) || [];
    for (var i = 0; i < books.length; i++) {
      if (books[i].id === id) return books[i];
    }
    return null;
  }

  function hasNotes(book) {
    return book.sections.some(function (sec) {
      return sec.blocks.some(function (block) { return block.note; });
    });
  }

  window.Jingge = {
    lang: lang,
    setLang: setLang,
    notesOn: notesOn,
    setNotes: setNotes,
    field: field,
    zhNum: zhNum,
    esc: esc,
    bookById: bookById,
    hasNotes: hasNotes
  };
})();

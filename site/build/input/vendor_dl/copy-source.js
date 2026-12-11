// (function () {
//   document.addEventListener("copy", function (e) {
//     const selection = document.getSelection();
//     if (!selection) return;
//     const copiedText = selection.toString();
//     if (!copiedText.trim()) return;

//     const pageUrl = window.location.href;
//     const sourceText = `\n\<br/><br/>Source: <a href='${pageUrl}'>${pageUrl}</a><br/>© bogemia.ua`;

//     const finalText = copiedText + sourceText;

//     e.preventDefault();
//     if (e.clipboardData) {
//       e.clipboardData.setData("text/plain", finalText);
//     } else if (window.clipboardData) {
//       window.clipboardData.setData("Text", finalText);
//     }
//   });
// })();
// Скрипт додає посилання на сторінку при копіюванні (через тимчасовий div)
(function () {
  document.addEventListener("copy", function () {
    var bodyElement = document.body;
    var selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;

    var href = document.location.href;
    var copyright =
      "<br><br>Source: <a href='" +
      href +
      "'>" +
      href +
      "</a><br>© bogemia.ua";

    var text = selection + copyright;

    var divElement = document.createElement("div");
    divElement.style.position = "absolute";
    divElement.style.left = "-99999px";
    divElement.innerHTML = text;

    bodyElement.appendChild(divElement);

    selection.selectAllChildren(divElement);

    setTimeout(function () {
      bodyElement.removeChild(divElement);
    }, 0);
  });
})();

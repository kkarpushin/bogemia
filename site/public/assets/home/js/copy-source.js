// Adds a "Source: <link> © bogemia.ua" line to text copied from the page.
// Same behaviour as the original /copy-source.js, but the page URL is escaped before it is
// put into innerHTML (the original inserted location.href raw, which allowed script injection
// through a crafted link once the visitor copied any text).
(function () {
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  document.addEventListener('copy', function () {
    var body = document.body;
    var selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;

    var href = escapeHtml(document.location.href);
    var div = document.createElement('div');
    div.style.position = 'absolute';
    div.style.left = '-99999px';
    div.innerHTML = escapeHtml(selection.toString()).replace(/\n/g, '<br>') +
      "<br><br>Source: <a href='" + href + "'>" + href + '</a><br>© bogemia.ua';

    body.appendChild(div);
    selection.selectAllChildren(div);
    setTimeout(function () { body.removeChild(div); }, 0);
  });
})();

/* srch.js: pilihan (select) panjang bisa dicari dengan mengetik.
   Select aslinya tetap ada (disembunyikan) supaya semua kode lama tetap membaca .value dan menerima event change. */
(function () {
  var MIN = 15, cur = null, L = document.createElement('div');
  L.className = 'srchL'; L.style.display = 'none';
  function lab(sel) { var o = sel.options[sel.selectedIndex]; return o && o.value ? o.text : ''; }
  function norm(t) { return (t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  function place() { if (!cur) return; var r = cur.inp.getBoundingClientRect(), below = window.innerHeight - r.bottom, up = below < 220 && r.top > below;
    L.style.left = Math.max(4, Math.min(r.left, window.innerWidth - Math.max(r.width, 240) - 4)) + 'px'; L.style.width = Math.max(r.width, 240) + 'px';
    L.style.maxHeight = Math.max(140, Math.min(320, (up ? r.top : below) - 12)) + 'px';
    if (up) { L.style.top = ''; L.style.bottom = (window.innerHeight - r.top + 2) + 'px'; } else { L.style.bottom = ''; L.style.top = (r.bottom + 2) + 'px'; } }
  function show(c, q) {
    cur = c; if (!L.parentNode) document.body.appendChild(L);
    var ws = norm(q).split(' ').filter(Boolean), h = '', n = 0, sel = c.sel;
    for (var i = 0; i < sel.options.length && n < 300; i++) {
      var o = sel.options[i], t = norm(o.text); if (o.disabled) continue;
      if (ws.length && (!o.value || ws.some(function (w) { return t.indexOf(w) < 0; }))) continue;
      h += '<div data-v="' + esc(o.value) + '" class="' + (o.value === sel.value ? 'on' : '') + (n === 0 ? ' hi' : '') + '">' + esc(o.text) + '</div>'; n++;
    }
    L.innerHTML = h || '<div class="no">Tidak ditemukan</div>'; L.style.display = 'block'; place();
  }
  function hide() { L.style.display = 'none'; if (cur) cur.inp.value = lab(cur.sel); cur = null; }
  function pick(v) { var c = cur; if (!c) return; hide(); c.inp.blur(); if (c.sel.value !== v) { c.sel.value = v; c.sel.dispatchEvent(new Event('change', { bubbles: true })); } c.inp.value = lab(c.sel); }
  L.addEventListener('mousedown', function (e) { e.preventDefault(); var d = e.target.closest('[data-v]'); if (d) pick(d.dataset.v); });
  window.addEventListener('scroll', function (e) { if (cur && !L.contains(e.target)) place(); }, true);
  window.addEventListener('resize', place);
  function enhance(sel) {
    if (sel._srch || sel.multiple || sel.options.length < MIN || sel.classList.contains('nosrch')) return; sel._srch = 1;
    var inp = document.createElement('input'), c = { sel: sel, inp: inp };
    inp.type = 'text'; inp.className = 'srchI'; inp.autocomplete = 'off'; inp.placeholder = (sel.options[0] && !sel.options[0].value ? sel.options[0].text : 'Pilih') + ' · ketik untuk cari';
    inp.style.minWidth = sel.style.minWidth || ''; if (sel.style.width) inp.style.width = sel.style.width; inp.disabled = sel.disabled; inp.value = lab(sel);
    sel.parentNode.insertBefore(inp, sel); sel.style.display = 'none';
    inp.addEventListener('focus', function () { inp.select(); show(c, ''); });
    inp.addEventListener('input', function () { show(c, inp.value); });
    inp.addEventListener('blur', function () { setTimeout(function () { if (cur === c && document.activeElement !== inp) hide(); }, 120); });
    inp.addEventListener('keydown', function (e) {
      var items = [].slice.call(L.querySelectorAll('[data-v]')), i = items.indexOf(L.querySelector('.hi'));
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (i >= 0) items[i].classList.remove('hi'); i = Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))); if (items[i]) { items[i].classList.add('hi'); items[i].scrollIntoView({ block: 'nearest' }); } }
      else if (e.key === 'Enter') { e.preventDefault(); if (items[i]) pick(items[i].dataset.v); }
      else if (e.key === 'Escape') { hide(); inp.blur(); }
    });
    sel.addEventListener('change', function () { if (cur !== c) inp.value = lab(sel); });
  }
  function scan(root) { if (root.tagName === 'SELECT') enhance(root); else if (root.querySelectorAll) root.querySelectorAll('select').forEach(enhance); }
  new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scan(n); }); if (cur && !document.body.contains(cur.inp)) hide(); }); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', function () { scan(document.body); });
})();

// StickyBoard — notes app. Create, edit, delete, search, colour, pin; everything is saved in localStorage.
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const KEY = 'stickyboard.notes.v1';
  const COLORS = ['yellow', 'pink', 'mint', 'blue', 'lilac', 'peach'];

  // ---------- storage ----------
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    const now = Date.now();
    // a few starter notes on the first visit
    return [
      { id: uid(), title: 'Welcome to StickyBoard 👋', body: 'Click a note to edit it.\nEverything saves by itself, even if you close the tab.\n\nTry the search box and the colour dots above.', color: 'yellow', pinned: true, created: now - 3000, updated: now - 3000 },
      { id: uid(), title: 'Project ideas', body: '• QR code generator ✅\n• Notes app ✅\n• Rock Paper Scissors 🎮\n• Weather app', color: 'mint', pinned: false, created: now - 2000, updated: now - 2000 },
      { id: uid(), title: 'Shopping', body: 'Milk\nBread\nCoffee beans\nPhone charger', color: 'pink', pinned: false, created: now - 1000, updated: now - 1000 }
    ];
  }
  let notes = load();
  let saveT = 0;
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(notes));
      return true;
    } catch {
      toast('Could not save: browser storage is full or blocked');
      return false;
    }
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // ---------- view state ----------
  const view = { query: '', color: 'all', sort: localStorage.getItem('stickyboard.sort') || 'updated', layout: localStorage.getItem('stickyboard.layout') || 'grid' };
  const board = $('#board');

  const escapeHTML = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function highlight(text) {
    const safe = escapeHTML(text);
    if (!view.query) return safe;
    return safe.replace(new RegExp(`(${escapeRe(escapeHTML(view.query))})`, 'gi'), '<mark>$1</mark>');
  }
  function timeAgo(t) {
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 45) return 'just now';
    const m = Math.round(s / 60);
    if (m < 60) return `${m} min ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h} hr ago`;
    const d = Math.round(h / 24);
    if (d < 7) return `${d} day${d > 1 ? 's' : ''} ago`;
    return new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function visibleNotes() {
    const q = view.query.toLowerCase();
    const list = notes.filter((n) => (view.color === 'all' || n.color === view.color) && (!q || `${n.title}\n${n.body}`.toLowerCase().includes(q)));
    const sorters = {
      updated: (a, b) => b.updated - a.updated,
      created: (a, b) => b.created - a.created,
      oldest: (a, b) => a.created - b.created,
      title: (a, b) => (a.title || a.body).localeCompare(b.title || b.body)
    };
    return list.sort((a, b) => (b.pinned - a.pinned) || sorters[view.sort](a, b));
  }

  // ---------- render ----------
  function render() {
    const list = visibleNotes();
    $('#subtitle').textContent = `${notes.length} note${notes.length === 1 ? '' : 's'}${view.query || view.color !== 'all' ? ` · ${list.length} shown` : ''}`;
    board.className = `board ${view.layout}`;
    board.innerHTML = list.map((n, i) => {
      const preview = n.body.length > 420 ? `${n.body.slice(0, 420)}…` : n.body;
      return `<article class="note c-${n.color} ${n.pinned ? 'pinned' : ''}" data-id="${n.id}" tabindex="0" style="--r:${((hash(n.id) % 7) - 3) * 0.7}deg; --d:${Math.min(i, 12) * 35}ms" aria-label="${escapeHTML(n.title || 'Untitled note')}">
        <span class="tape" aria-hidden="true"></span>
        ${n.pinned ? '<span class="pin-badge" title="Pinned"><svg class="i"><use href="#i-pin"/></svg></span>' : ''}
        <h3>${n.title ? highlight(n.title) : '<span class="untitled">Untitled</span>'}</h3>
        <p>${highlight(preview) || '<span class="untitled">Empty note</span>'}</p>
        <footer>
          <span>${timeAgo(n.updated)}</span>
          <span class="note-actions">
            <button data-act="pin" title="${n.pinned ? 'Unpin' : 'Pin'}" aria-label="${n.pinned ? 'Unpin note' : 'Pin note'}"><svg class="i"><use href="#i-pin"/></svg></button>
            <button data-act="edit" title="Edit" aria-label="Edit note"><svg class="i"><use href="#i-edit"/></svg></button>
            <button data-act="delete" title="Delete" aria-label="Delete note"><svg class="i"><use href="#i-trash"/></svg></button>
          </span>
        </footer>
      </article>`;
    }).join('');
    const empty = $('#empty');
    empty.hidden = list.length > 0;
    if (!list.length) {
      const filtered = view.query || view.color !== 'all';
      $('#emptyTitle').textContent = filtered ? 'No matching notes' : 'No notes yet';
      $('#emptyText').innerHTML = filtered ? 'Try another word or colour, or clear the search.' : 'Click <b>New note</b> or press <kbd>N</kbd> to stick your first idea on the board.';
    }
  }
  function hash(s) { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); }

  // ---------- editor ----------
  const ed = { overlay: $('#overlay'), box: $('#editor'), title: $('#edTitle'), body: $('#edBody'), info: $('#edInfo'), saved: $('#saved'), pin: $('#edPin') };
  let editing = null;

  function openEditor(note, fromEl) {
    editing = note;
    ed.title.value = note.title;
    ed.body.value = note.body;
    paintEditor();
    ed.overlay.hidden = false;
    document.body.classList.add('no-scroll');
    // grow out of the clicked note
    if (fromEl) {
      const r = fromEl.getBoundingClientRect();
      ed.box.style.setProperty('--fx', `${r.left + r.width / 2 - innerWidth / 2}px`);
      ed.box.style.setProperty('--fy', `${r.top + r.height / 2 - innerHeight / 2}px`);
    } else {
      ed.box.style.setProperty('--fx', '0px');
      ed.box.style.setProperty('--fy', '120px');
    }
    ed.box.classList.remove('open');
    void ed.box.offsetWidth;
    ed.box.classList.add('open');
    (note.title ? ed.body : ed.title).focus();
    autoGrow();
  }
  function paintEditor() {
    ed.box.className = `editor open c-${editing.color}`;
    document.querySelectorAll('#edColors button').forEach((b) => b.classList.toggle('on', b.dataset.color === editing.color));
    ed.pin.classList.toggle('on', editing.pinned);
    ed.pin.setAttribute('aria-pressed', editing.pinned);
    updateInfo();
  }
  function updateInfo() {
    const words = (ed.body.value.match(/\S+/g) || []).length;
    ed.info.textContent = `${words} word${words === 1 ? '' : 's'} · ${ed.body.value.length} characters · edited ${timeAgo(editing.updated)}`;
  }
  function autoGrow() {
    ed.body.style.height = 'auto';
    ed.body.style.height = `${Math.min(ed.body.scrollHeight, window.innerHeight * 0.5)}px`;
  }
  function commitEditor() {
    if (!editing) return;
    const changed = editing.title !== ed.title.value || editing.body !== ed.body.value;
    editing.title = ed.title.value;
    editing.body = ed.body.value;
    if (changed) editing.updated = Date.now();
    if (save()) {
      ed.saved.classList.remove('show');
      void ed.saved.offsetWidth;
      ed.saved.classList.add('show');
    }
    updateInfo();
  }
  function closeEditor() {
    if (!editing) return;
    commitEditor();
    // an empty note is not worth keeping
    if (!editing.title.trim() && !editing.body.trim()) {
      notes = notes.filter((n) => n !== editing);
      save();
    }
    editing = null;
    ed.overlay.hidden = true;
    document.body.classList.remove('no-scroll');
    render();
  }

  [ed.title, ed.body].forEach((input) => input.addEventListener('input', () => {
    autoGrow();
    clearTimeout(saveT);
    saveT = setTimeout(commitEditor, 400); // autosave while typing
  }));
  ed.title.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ed.body.focus(); } });
  $('#edColors').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !editing) return;
    editing.color = b.dataset.color;
    editing.updated = Date.now();
    save();
    paintEditor();
  });
  ed.pin.addEventListener('click', () => { editing.pinned = !editing.pinned; save(); paintEditor(); toast(editing.pinned ? 'Pinned to the top' : 'Unpinned'); });
  $('#edClose').addEventListener('click', closeEditor);
  $('#edDone').addEventListener('click', closeEditor);
  $('#edCopy').addEventListener('click', () => {
    const text = [ed.title.value, ed.body.value].filter(Boolean).join('\n\n');
    navigator.clipboard?.writeText(text).then(() => toast('Note copied'), () => toast('Could not copy'));
  });
  $('#edDelete').addEventListener('click', () => {
    const n = editing;
    editing = null;
    ed.overlay.hidden = true;
    document.body.classList.remove('no-scroll');
    removeNote(n);
  });
  ed.overlay.addEventListener('mousedown', (e) => { if (e.target === ed.overlay) closeEditor(); });

  // ---------- create / delete ----------
  function newNote() {
    const color = view.color !== 'all' ? view.color : COLORS[notes.length % COLORS.length];
    const now = Date.now();
    const n = { id: uid(), title: '', body: '', color, pinned: false, created: now, updated: now };
    notes.unshift(n);
    openEditor(n, $('#newBtn'));
  }
  let undoData = null;
  function removeNote(n) {
    const el = board.querySelector(`[data-id="${n.id}"]`);
    const finish = () => {
      const index = notes.indexOf(n);
      notes = notes.filter((x) => x !== n);
      save();
      render();
      undoData = { note: n, index };
      toast(`Deleted "${n.title || 'Untitled'}"`, true);
    };
    if (el) { el.classList.add('removing'); setTimeout(finish, 320); } else finish();
  }
  $('#undoBtn').addEventListener('click', () => {
    if (!undoData) return;
    notes.splice(Math.max(0, undoData.index), 0, undoData.note);
    undoData = null;
    save();
    render();
    toast('Note restored');
  });

  board.addEventListener('click', (e) => {
    const card = e.target.closest('.note');
    if (!card) return;
    const n = notes.find((x) => x.id === card.dataset.id);
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'delete') return removeNote(n);
    if (act === 'pin') { n.pinned = !n.pinned; save(); render(); return toast(n.pinned ? 'Pinned to the top' : 'Unpinned'); }
    openEditor(n, card);
  });
  board.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.classList.contains('note')) e.target.click();
  });

  // ---------- search, filter, sort, view ----------
  const search = $('#search');
  search.addEventListener('input', () => {
    view.query = search.value.trim();
    $('#clearSearch').hidden = !view.query;
    render();
  });
  $('#clearSearch').addEventListener('click', () => { search.value = ''; view.query = ''; $('#clearSearch').hidden = true; render(); search.focus(); });
  $('#filters').addEventListener('click', (e) => {
    const b = e.target.closest('.flt');
    if (!b) return;
    view.color = b.dataset.color;
    document.querySelectorAll('.flt').forEach((x) => x.classList.toggle('on', x === b));
    render();
  });
  const sortSel = $('#sort');
  sortSel.value = view.sort;
  sortSel.addEventListener('change', () => { view.sort = sortSel.value; localStorage.setItem('stickyboard.sort', view.sort); render(); });
  function paintViewBtn() { $('#viewBtn use').setAttribute('href', view.layout === 'grid' ? '#i-list' : '#i-grid'); }
  $('#viewBtn').addEventListener('click', () => {
    view.layout = view.layout === 'grid' ? 'list' : 'grid';
    localStorage.setItem('stickyboard.layout', view.layout);
    paintViewBtn();
    render();
  });
  $('#newBtn').addEventListener('click', newNote);

  // ---------- export / import (backup as a .json file) ----------
  $('#exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ app: 'StickyBoard', exported: new Date().toISOString(), notes }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `stickyboard-notes-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(`Exported ${notes.length} notes`);
  });
  $('#importFile').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      const incoming = (Array.isArray(data) ? data : data.notes || []).filter((n) => n && typeof n.body === 'string');
      const ids = new Set(notes.map((n) => n.id));
      let added = 0;
      incoming.forEach((n) => {
        if (ids.has(n.id)) return;
        notes.push({ id: n.id || uid(), title: String(n.title || ''), body: n.body, color: COLORS.includes(n.color) ? n.color : 'yellow', pinned: !!n.pinned, created: Number(n.created) || Date.now(), updated: Number(n.updated) || Date.now() });
        added++;
      });
      save();
      render();
      toast(`Imported ${added} note${added === 1 ? '' : 's'}`);
    } catch {
      toast('That file is not a StickyBoard backup');
    }
    e.target.value = '';
  });

  // ---------- toast ----------
  let toastT = 0;
  function toast(text, undo = false) {
    $('#toastText').textContent = text;
    $('#undoBtn').hidden = !undo;
    const t = $('#toast');
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.classList.remove('show'); if (undo) undoData = null; }, undo ? 5000 : 2000);
  }

  // ---------- keyboard ----------
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); search.focus(); search.select(); return; }
    if (e.key === 'Escape') {
      if (!ed.overlay.hidden) closeEditor();
      else if (document.activeElement === search) { search.blur(); }
      return;
    }
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
    if (!typing && ed.overlay.hidden && e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); newNote(); }
  });
  // keep notes in sync if the app is open in two tabs
  window.addEventListener('storage', (e) => { if (e.key === KEY && !editing) { notes = load(); render(); } });
  setInterval(() => { if (!editing) render(); }, 60000); // refresh "x min ago"

  paintViewBtn();
  save();
  render();
})();

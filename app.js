// ─── CONFIG ────────────────────────────────────────────────
const SUPABASE_URL  = 'https://ywmmxtkdtusdqluxmczv.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3bW14dGtkdHVzZHFsdXhtY3p2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIwNTUwOTcsImV4cCI6MjA4NzYzMTA5N30.N1jEj9PrqR-S_K2bQ3biQ9EVddzaQOPMePRzNCwuKtU';
const BUCKET        = 'images';
const TABLE         = 'images';
const TARGET_PX     = 520;
const TARGET_KB     = 150;

const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_ANON);

// ─── DOM ────────────────────────────────────────────────────
const $ = id => document.getElementById(id);

const loginScreen   = $('login-screen');
const appScreen     = $('app-screen');
const loginForm     = $('login-form');
const loginEmail    = $('login-email');
const loginPassword = $('login-password');
const loginError    = $('login-error');
const loginBtn      = $('login-btn');
const logoutBtn     = $('logout-btn');
const userEmailEl   = $('user-email');

const dropZone      = $('drop-zone');
const fileInput     = $('file-input');
const queueList     = $('queue-list');
const queueActions  = $('queue-actions');
const queueCountEl  = $('queue-count');
const uploadAllBtn  = $('upload-all-btn');
const clearQueueBtn = $('clear-queue-btn');
const uploadStatus  = $('upload-status');

const refreshBtn    = $('refresh-btn');
const imgCountEl    = $('img-count');
const listStatus    = $('list-status');
const galleryGrid   = $('gallery-grid');
const galleryPanel  = $('gallery-panel');
const bulkBar       = $('bulk-bar');
const bulkCount     = $('bulk-count');
const bulkHintsPills      = $('bulk-hints-pills');
const bulkToggleBtn       = $('bulk-toggle-btn');
const bulkDeleteBtn       = $('bulk-delete-btn');
const bulkDeselectBtn     = $('bulk-deselect-btn');

const lightbox      = $('lightbox');
const lbBackdrop    = lightbox.querySelector('.lb-backdrop');
const lbImg         = $('lb-img');
const lbName             = $('lb-name');
const lbAliasesContainer = $('lb-aliases-container');
const lbActive           = $('lb-active');
const lbSaveBtn     = $('lb-save-btn');
const lbDeleteBtn   = $('lb-delete-btn');
const lbCloseBtn    = $('lb-close');
const lbStatus      = $('lb-status');
const lbMeta        = $('lb-meta');
const lbPrevBtn     = $('lb-prev');
const lbNextBtn     = $('lb-next');
const hintsNewInput      = $('hints-new-input');
const hintsAddBtn        = $('hints-add-btn');
const hintsList          = $('hints-list');
const hintsStatus        = $('hints-status');
const filterContribEl    = $('filter-contributors');
const filterHintsEl      = $('filter-hints');
const filterStatusEl     = $('filter-status');
const filterSearchEl     = $('filter-search');
const filterResetBtn     = $('filter-reset-btn');

// ─── HELPERS ────────────────────────────────────────────────
const csvToArray = s => s.split(',').map(x => x.trim()).filter(Boolean);
const arrayToCsv = a => (a || []).join(', ');
const arrEq = (a, b) => JSON.stringify([...(a||[])].sort()) === JSON.stringify([...(b||[])].sort());
const esc = s => String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const fmtDate = iso => iso ? new Date(iso).toLocaleString('fr-FR') : '—';

function setMsg(el, msg, type = 'ok') { el.textContent = msg; el.className = 'status-msg ' + type; }
function clearMsg(el) { el.textContent = ''; el.className = 'status-msg'; }

function slugify(str) {
  return str.trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function generateFilename(name, excludeId = null) {
  const base = slugify(name);
  let q = db.from(TABLE).select('filename').like('filename', `${base}%`);
  if (excludeId) q = q.neq('id', excludeId);
  const { data } = await q;
  const taken = (data || []).map(r => r.filename.replace(/\.jpg$/, ''));
  if (!taken.includes(base)) return `${base}.jpg`;
  let i = 1;
  while (taken.includes(`${base}-${i}`)) i++;
  return `${base}-${i}.jpg`;
}

function publicUrl(filename) {
  const { data } = db.storage.from(BUCKET).getPublicUrl(filename);
  return data?.publicUrl || '';
}

/** Compresse et déforme (stretch) l'image en carré TARGET_PX × TARGET_PX ≤ TARGET_KB Ko */
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Impossible de lire l\'image')); };
    img.onload = () => {
      URL.revokeObjectURL(url);
      const c = document.createElement('canvas');
      c.width = c.height = TARGET_PX;
      c.getContext('2d').drawImage(img, 0, 0, img.width, img.height, 0, 0, TARGET_PX, TARGET_PX);
      const tryQ = q => c.toBlob(blob => {
        if (!blob) { reject(new Error('Compression échouée')); return; }
        if (blob.size <= TARGET_KB * 1024 || q <= 0.05) resolve(blob);
        else tryQ(Math.max(0.05, q - 0.05));
      }, 'image/jpeg', q);
      tryQ(0.92);
    };
    img.src = url;
  });
}

/** Génère une miniature blob → data URL (300px) pour la queue */
function makeThumbnail(file) {
  return new Promise(resolve => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const SIZE = 150;
      const c = document.createElement('canvas');
      c.width = c.height = SIZE;
      c.getContext('2d').drawImage(img, 0, 0, img.width, img.height, 0, 0, SIZE, SIZE);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(''); };
    img.src = url;
  });
}

// ─── TAG INPUT ───────────────────────────────────────────────
/**
 * Crée un champ de saisie de tags dans containerEl.
 * Retourne { getTags(), setTags(arr) }.
 */
function createTagField(containerEl, initialTags = []) {
  let tags = [...initialTags];

  const wrapper = document.createElement('div');
  wrapper.className = 'tag-field';
  containerEl.appendChild(wrapper);

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'tag-inner-input';
  wrapper.appendChild(input);

  function renderChips() {
    wrapper.querySelectorAll('.tag-chip').forEach(c => c.remove());
    tags.forEach((tag, i) => {
      const chip = document.createElement('span');
      chip.className = 'tag-chip';
      chip.innerHTML =
        `<span class="tag-text" data-i="${i}">${esc(tag)}</span>` +
        `<button class="tag-del" data-i="${i}" title="Supprimer">×</button>`;
      wrapper.insertBefore(chip, input);
    });
    input.placeholder = tags.length ? '' : 'Ajouter…';
  }
  renderChips();

  wrapper.addEventListener('click', e => {
    // Supprimer
    const del = e.target.closest('.tag-del');
    if (del) {
      tags.splice(Number(del.dataset.i), 1);
      renderChips();
      return;
    }
    // Cliquer sur le texte pour éditer
    const textEl = e.target.closest('.tag-text');
    if (textEl) {
      const i = Number(textEl.dataset.i);
      input.value = tags[i];
      tags.splice(i, 1);
      renderChips();
      input.focus();
      return;
    }
    input.focus();
  });

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const val = input.value.trim();
      if (val) {
        if (!tags.includes(val)) {
          tags.push(val);
          renderChips();
        }
        input.value = '';
      }
    } else if (e.key === 'Backspace' && !input.value && tags.length) {
      input.value = tags.pop();
      renderChips();
    }
  });

  return {
    el: wrapper,
    getTags: () => [...tags],
    setTags: arr => { tags = [...(arr || [])]; renderChips(); }
  };
}

// Instance aliases pour la lightbox
const lbAliasesTag = createTagField(lbAliasesContainer);

// ─── HINTS (catégories prédéfinies) ────────────────────────────────────
let allHints = [];            // [{id, label}]
let lbHintsSelectInstance = null;

/**
 * Sélecteur multi-choix à chips cliquables basé sur allHints.
 * Retourne { getSelected(), setSelected(arr), refresh() }.
 */
function createHintMultiSelect(containerEl, selectedLabels = []) {
  let selected = [...selectedLabels];
  const wrapper = document.createElement('div');
  wrapper.className = 'hint-multiselect';
  containerEl.appendChild(wrapper);

  function render() {
    wrapper.innerHTML = '';
    if (!allHints.length) {
      wrapper.innerHTML = '<span class="hint-empty">Aucune catégorie configurée — voir panneau « catégories »</span>';
      return;
    }
    allHints.forEach(h => {
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'hint-pill' + (selected.includes(h.id) ? ' selected' : '');
      pill.textContent = h.label;
      pill.addEventListener('click', () => {
        if (selected.includes(h.id)) selected = selected.filter(s => s !== h.id);
        else selected.push(h.id);
        pill.classList.toggle('selected', selected.includes(h.id));
      });
      wrapper.appendChild(pill);
    });
  }

  render();
  return {
    el: wrapper,
    getSelected: () => [...selected],
    setSelected: arr => { selected = [...(arr || [])]; render(); },
    refresh: () => render()
  };
}

async function loadHints() {
  const { data, error } = await db.from('hints').select('*').order('label');
  if (error) { console.error('hints:', error.message); return; }
  allHints = data || [];
  lbHintsSelectInstance?.refresh();
  queue.forEach(q => q.hintsSelect?.refresh());
  renderHintsList();
  renderFilterHints();
  updateBulkBar();
  if (allImages.length) applyFilters();
}

function renderHintsList() {
  if (!hintsList) return;
  hintsList.innerHTML = '';
  if (!allHints.length) {
    hintsList.innerHTML = '<div style="color:var(--text-dim);font-size:12px;padding:6px 0">Aucune catégorie.</div>';
    return;
  }
  allHints.forEach(h => {
    const item = document.createElement('div');
    item.className = 'hints-item';
    item.innerHTML =
      `<span class="hints-item-label" data-id="${h.id}">${esc(h.label)}</span>` +
      `<button class="hints-item-del btn-icon" data-id="${h.id}" title="Supprimer">✕</button>`;
    hintsList.appendChild(item);
  });

  // Édition inline au clic sur le label
  hintsList.querySelectorAll('.hints-item-label').forEach(labelEl => {
    labelEl.addEventListener('click', () => {
      if (labelEl.querySelector('input')) return;
      const oldVal = labelEl.textContent;
      const inp = document.createElement('input');
      inp.className = 'hints-edit-input';
      inp.value = oldVal;
      inp.maxLength = 21;
      labelEl.textContent = '';
      labelEl.appendChild(inp);

      // Indicateur limite inline
      const limMsg = document.createElement('span');
      limMsg.className = 'hints-char-msg';
      limMsg.textContent = 'limite 21 caractères';
      labelEl.parentElement.after(limMsg);
      inp.addEventListener('input', () => limMsg.classList.toggle('visible', inp.value.length >= 21));

      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
      const save = async () => {
        const newVal = inp.value.trim();
        // Champ vidé → suppression de la catégorie
        if (!newVal) {
          const hintId = labelEl.dataset.id;
          const { error } = await db.from('hints').delete().eq('id', hintId);
          if (error) { labelEl.textContent = oldVal; return; }
          allImages.forEach((row, idx) => {
            if ((row.hints || []).includes(hintId)) {
              allImages[idx] = { ...row, hints: row.hints.filter(h => h !== hintId) };
              updateCardInPlace(row.id, allImages[idx]);
            }
          });
          if (lbCurrentId) {
            const lbRow = allImages.find(r => r.id === lbCurrentId);
            if (lbRow) lbHintsSelectInstance?.setSelected(lbRow.hints || []);
          }
          await loadHints();
          return;
        }
        if (newVal === oldVal) {
          labelEl.textContent = oldVal;
          return;
        }
        const { error } = await db.from('hints').update({ label: newVal }).eq('id', labelEl.dataset.id);
        if (error) { labelEl.textContent = oldVal; return; }

        // Les images référencent les indices par UUID → pas de propagation nécessaire.
        // On recharge juste allHints puis on rafraîchit les labels affichés dans la galerie.
        await loadHints();
        allImages.forEach(r => updateCardInPlace(r.id, r));
        updateBulkBar();
      };
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); save(); }
        if (e.key === 'Escape') { labelEl.textContent = oldVal; limMsg.remove(); }
      });
      inp.addEventListener('blur', () => { save(); limMsg.remove(); });
    });
  });

  // Suppression
  hintsList.querySelectorAll('.hints-item-del').forEach(btn => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      const hintId = btn.dataset.id;
      const { error } = await db.from('hints').delete().eq('id', hintId);
      if (error) { setMsg(hintsStatus, '\u2717 ' + error.message, 'err'); btn.disabled = false; return; }
      // ON DELETE CASCADE a supprimé image_hints en DB → sync mémoire
      allImages.forEach((row, idx) => {
        if ((row.hints || []).includes(hintId)) {
          allImages[idx] = { ...row, hints: row.hints.filter(h => h !== hintId) };
          updateCardInPlace(row.id, allImages[idx]);
        }
      });
      if (lbCurrentId) {
        const lbRow = allImages.find(r => r.id === lbCurrentId);
        if (lbRow) lbHintsSelectInstance?.setSelected(lbRow.hints || []);
      }
      await loadHints();
    });
  });
}

hintsAddBtn?.addEventListener('click', async () => {
  const label = hintsNewInput.value.trim();
  if (!label) return;
  hintsAddBtn.disabled = true;
  const { error } = await db.from('hints').insert({ label });
  hintsAddBtn.disabled = false;
  if (error) { setMsg(hintsStatus, '✗ ' + error.message, 'err'); return; }
  clearMsg(hintsStatus);
  hintsNewInput.value = '';
  await loadHints();
});
hintsNewInput?.addEventListener('keydown', e => { if (e.key === 'Enter') hintsAddBtn?.click(); });

// Indicateur limite 21 caractères — input principal
const hintsCharMsg = $('hints-char-msg');
hintsNewInput?.addEventListener('input', () => {
  hintsCharMsg?.classList.toggle('visible', hintsNewInput.value.length >= 21);
});

$('hints-toggle-btn')?.addEventListener('click', () => {
  const body = $('hints-body');
  const btn  = $('hints-toggle-btn');
  if (!body) return;
  body.classList.toggle('hidden');
  btn.textContent = body.classList.contains('hidden') ? '▸' : '▾';
});

// ─── SELECTION MULTI-IMAGES ───────────────────────────────
const selectedIds  = new Set();
let   lastSelectedIdx = -1;
let   wasDragging    = false;

function clearSelection() {
  selectedIds.clear();
  galleryGrid.querySelectorAll('.gallery-card.selected').forEach(c => c.classList.remove('selected'));
  galleryGrid.querySelectorAll('.list-table tbody tr.selected').forEach(c => c.classList.remove('selected'));
  galleryPanel.classList.remove('select-mode');
  updateBulkBar();
}

function toggleCardSelection(id) {
  const card = galleryGrid.querySelector(`.gallery-card[data-id="${id}"]`)
            || galleryGrid.querySelector(`.list-table tbody tr[data-id="${id}"]`);
  if (!card) return;
  if (selectedIds.has(id)) { selectedIds.delete(id); card.classList.remove('selected'); }
  else { selectedIds.add(id); card.classList.add('selected'); }
  galleryPanel.classList.toggle('select-mode', selectedIds.size > 0);
  updateBulkBar();
}

function selectRange(toId) {
  const cards = listViewMode
    ? [...galleryGrid.querySelectorAll('.list-table tbody tr[data-id]')]
    : [...galleryGrid.querySelectorAll('.gallery-card')];
  const toIdx = cards.findIndex(c => c.dataset.id === toId);
  if (toIdx === -1) return;
  const from = lastSelectedIdx === -1 ? toIdx : lastSelectedIdx;
  const [lo, hi] = from < toIdx ? [from, toIdx] : [toIdx, from];
  cards.slice(lo, hi + 1).forEach(c => { selectedIds.add(c.dataset.id); c.classList.add('selected'); });
  galleryPanel.classList.toggle('select-mode', selectedIds.size > 0);
  updateBulkBar();
}

function updateBulkBar() {
  const count = selectedIds.size;
  bulkBar.classList.toggle('hidden', count === 0);
  if (!count) return;
  bulkCount.textContent = `${count} image${count > 1 ? 's' : ''} sélectionnée${count > 1 ? 's' : ''}`;
  // Rendu des pills d'indices
  bulkHintsPills.innerHTML = '';
  const selRows = allImages.filter(r => selectedIds.has(r.id));
  allHints.forEach(h => {
    const hasCount = selRows.filter(r => (r.hints || []).includes(h.id)).length;
    const allHave  = hasCount === count;
    const someHave = hasCount > 0 && !allHave;
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'hint-pill btn-small' + (allHave ? ' selected' : someHave ? ' partial' : '');
    pill.textContent = (allHave ? '− ' : '+ ') + h.label;
    pill.addEventListener('click', () => bulkToggleHint(h.id, allHave));
    bulkHintsPills.appendChild(pill);
  });
  // Bouton toggle ON/OFF
  const allActive = selRows.every(r => r.active);
  bulkToggleBtn.className = 'btn-bulk-toggle ' + (allActive ? 'state-on' : 'state-off');
  bulkToggleBtn.textContent = allActive ? '○ Désactiver' : '● Activer';
}

async function bulkToggleHint(hintId, removing) {
  // Filtrer les images qui ont réellement besoin de changer
  const toChange = [...selectedIds].filter(id => {
    const hints = allImages.find(r => r.id === id)?.hints || [];
    return removing ? hints.includes(hintId) : !hints.includes(hintId);
  });
  if (!toChange.length) return;

  if (removing) {
    await db.from('image_hints').delete()
      .in('image_id', toChange).eq('hint_id', hintId);
  } else {
    await db.from('image_hints')
      .upsert(toChange.map(id => ({ image_id: id, hint_id: hintId })), { ignoreDuplicates: true });
  }

  // Mise à jour mémoire + cartes en une passe
  toChange.forEach(id => {
    const idx = allImages.findIndex(r => r.id === id);
    if (idx === -1) return;
    const cur = allImages[idx].hints || [];
    allImages[idx] = {
      ...allImages[idx],
      hints: removing ? cur.filter(h => h !== hintId) : [...cur, hintId]
    };
    updateCardInPlace(id, allImages[idx]);
  });
  updateBulkBar();
}

async function bulkSetActive(active) {
  const toChange = [...selectedIds].filter(id => {
    const row = allImages.find(r => r.id === id);
    return row && row.active !== active;
  });
  if (!toChange.length) return;

  await db.from(TABLE).update({ active }).in('id', toChange);

  toChange.forEach(id => {
    const idx = allImages.findIndex(r => r.id === id);
    if (idx !== -1) {
      allImages[idx] = { ...allImages[idx], active };
      updateCardInPlace(id, allImages[idx]);
    }
  });
  updateBulkBar();
}

async function bulkDeleteSelected() {
  const ids = [...selectedIds];
  if (!ids.length) return;
  const ok = confirm(`Supprimer ${ids.length} image${ids.length > 1 ? 's' : ''} ?`);
  if (!ok) return;
  bulkDeleteBtn.disabled = true;

  // Suppression storage en une seule requête
  const filenames = ids.map(id => allImages.find(r => r.id === id)?.filename).filter(Boolean);
  if (filenames.length) await db.storage.from(BUCKET).remove(filenames);

  // Suppression DB en une seule requête (ON DELETE CASCADE retire image_hints)
  await db.from(TABLE).delete().in('id', ids);

  // Mise à jour DOM + mémoire
  ids.forEach(id => {
    galleryGrid.querySelector(`.gallery-card[data-id="${id}"]`)?.remove();
    selectedIds.delete(id);
  });
  allImages = allImages.filter(r => !ids.includes(r.id));
  imgCountEl.textContent = `— ${allImages.length} image${allImages.length !== 1 ? 's' : ''}`;
  bulkDeleteBtn.disabled = false;
  updateBulkBar();
}

// Clic en dehors d'une carte / bulk-bar / lightbox → désélectionner
document.addEventListener('click', e => {
  if (wasDragging) { wasDragging = false; return; }
  if (e.target.closest('.gallery-card')) return;
  if (e.target.closest('.list-table')) return;
  if (e.target.closest('#bulk-bar')) return;
  if (e.target.closest('#hints-panel')) return;
  if (e.target.closest('#filter-panel')) return;
  if (e.target.closest('#lightbox')) return;
  if (e.target.closest('#theme-widget')) return;
  if (selectedIds.size > 0) clearSelection();
});
bulkToggleBtn.addEventListener('click', () => {
  const selRows = allImages.filter(r => selectedIds.has(r.id));
  bulkSetActive(!selRows.every(r => r.active));
});
bulkDeleteBtn.addEventListener('click', bulkDeleteSelected);
bulkDeselectBtn.addEventListener('click', clearSelection);

// ─── DRAG-TO-SELECT (LASSO) ──────────────────────────────
const lassoEl = document.createElement('div');
lassoEl.id = 'lasso';
document.body.appendChild(lassoEl);

let lassoActive   = false;
let lassoStartPageX = 0, lassoStartPageY = 0;
let lassoMaxX = 0, lassoMaxY = 0;   // limites du document au début du lasso
let lassoCtrl     = false;          // Ctrl tenu au moment du mousedown
let lassoPreIds   = new Set();      // sélection existante avant ce lasso
let isDragging    = false;

document.addEventListener('mousedown', e => {
  if (e.button !== 0) return;
  if (!lightbox.classList.contains('hidden')) return;
  if (e.target.closest('#lightbox')) return;
  if (e.target.closest('#hints-panel')) return;
  if (e.target.closest('#filter-panel')) return;
  if (e.target.closest('.col-resize')) return;
  if (e.target.closest('.list-table thead')) return;
  const tag = e.target.tagName;
  if (['INPUT','TEXTAREA','SELECT','BUTTON','A','LABEL'].includes(tag)) return;
  lassoStartPageX = e.pageX;
  lassoStartPageY = e.pageY;
  lassoMaxX = document.documentElement.scrollWidth;
  lassoMaxY = document.documentElement.scrollHeight;
  lassoCtrl   = e.ctrlKey || e.metaKey;
  lassoPreIds = new Set(selectedIds); // snapshot avant le lasso
  lassoActive = true;
  isDragging  = false;
});

document.addEventListener('mousemove', e => {
  if (!lassoActive) return;
  // Clamper les coordonnées aux limites du document (évite l'expansion des scrollbars)
  const cx = Math.max(0, Math.min(e.pageX, lassoMaxX));
  const cy = Math.max(0, Math.min(e.pageY, lassoMaxY));

  const dx = cx - lassoStartPageX;
  const dy = cy - lassoStartPageY;
  if (!isDragging && Math.hypot(dx, dy) < 6) return;

  if (!isDragging) {
    document.body.classList.add('lasso-dragging');
    // Mode remplacement : vider la sélection avant de commencer
    if (!lassoCtrl) {
      galleryGrid.querySelectorAll('.gallery-card.selected')
        .forEach(c => c.classList.remove('selected'));
      galleryGrid.querySelectorAll('.list-checkbox.checked')
        .forEach(c => c.classList.remove('checked'));
      selectedIds.clear();
    }
  }
  isDragging = true;

  // Rect en coordonnées PAGE → position:absolute les utilise directement
  const px1 = Math.min(cx, lassoStartPageX);
  const py1 = Math.min(cy, lassoStartPageY);
  const px2 = Math.max(cx, lassoStartPageX);
  const py2 = Math.max(cy, lassoStartPageY);
  lassoEl.style.left   = px1 + 'px';
  lassoEl.style.top    = py1 + 'px';
  lassoEl.style.width  = (px2 - px1) + 'px';
  lassoEl.style.height = (py2 - py1) + 'px';
  lassoEl.classList.add('active');

  const sx = window.scrollX, sy = window.scrollY;
  let changed = false;

  const items = listViewMode
    ? galleryGrid.querySelectorAll('.list-table tbody tr[data-id]')
    : galleryGrid.querySelectorAll('.gallery-card');

  items.forEach((card, idx) => {
    const r   = card.getBoundingClientRect();
    // Convertir en coords PAGE pour comparaison avec le rect lasso
    const cx1 = r.left + sx, cy1 = r.top + sy;
    const cx2 = r.right + sx, cy2 = r.bottom + sy;
    const hit = cx1 < px2 && cx2 > px1 && cy1 < py2 && cy2 > py1;
    const id  = card.dataset.id;

    if (lassoCtrl) {
      // Mode ajout : garder la pré-sélection, ajouter/retirer ce que le lasso couvre
      const preSelected = lassoPreIds.has(id);
      if (hit && !selectedIds.has(id)) {
        selectedIds.add(id); card.classList.add('selected');
        lastSelectedIdx = idx; changed = true;
      } else if (!hit && !preSelected && selectedIds.has(id)) {
        selectedIds.delete(id); card.classList.remove('selected');
        changed = true;
      } else if (!hit && preSelected && !selectedIds.has(id)) {
        selectedIds.add(id); card.classList.add('selected');
        changed = true;
      }
    } else {
      // Mode remplacement : exactement ce qui est dans le rect
      if (hit && !selectedIds.has(id)) {
        selectedIds.add(id); card.classList.add('selected');
        lastSelectedIdx = idx; changed = true;
      } else if (!hit && selectedIds.has(id)) {
        selectedIds.delete(id); card.classList.remove('selected');
        changed = true;
      }
    }
  });

  if (changed) {
    // Pas de updateBulkBar() ici — évite le layout shift (barre bulk qui apparaît mid-drag)
    galleryPanel.classList.toggle('select-mode', selectedIds.size > 0);
    if (listViewMode) {
      items.forEach(tr => {
        const cb = tr.querySelector('.list-checkbox');
        if (cb) cb.classList.toggle('checked', selectedIds.has(tr.dataset.id));
      });
    }
  }
});

document.addEventListener('mouseup', () => {
  if (!lassoActive) return;
  document.body.classList.remove('lasso-dragging');
  lassoActive = false;
  lassoEl.classList.remove('active');
  if (!isDragging) return;
  wasDragging = true;
  isDragging  = false;
  lassoPreIds = new Set();
  // Mettre à jour la barre bulk APRÈS relâchement : plus aucun layout shift possible
  galleryPanel.classList.toggle('select-mode', selectedIds.size > 0);
  updateBulkBar();
});

// Ctrl+A → sélectionner toutes les images
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (!allImages.length) return;
    e.preventDefault();
    galleryGrid.querySelectorAll('.gallery-card').forEach((card, idx) => {
      selectedIds.add(card.dataset.id);
      card.classList.add('selected');
      lastSelectedIdx = idx;
    });
    galleryPanel.classList.toggle('select-mode', selectedIds.size > 0);
    updateBulkBar();
  }
});

// ─── AUTH ────────────────────────────────────────────────────
// ─── CONTRIBUTEURS ───────────────────────────────────────────
let currentContributor = null; // { id, name }
let allContributors    = [];

async function loadContributors() {
  const { data } = await db.from('contributors').select('*').order('name');
  allContributors = data || [];
  renderFilterContributors();
}

function updateContributorHeader() {
  const el = $('user-contributor');
  if (currentContributor) el.textContent = currentContributor.name;
  else el.textContent = '';
}

function autoSelectCurrentContributor() {
  filterContribs.clear();
  if (currentContributor) filterContribs.add(currentContributor.id);
  renderFilterContributors();
  applyFilters();
}

function showContributorModal() {
  const modal   = $('contributor-modal');
  const list    = $('contrib-list');
  list.innerHTML = allContributors.length
    ? allContributors.map(c =>
        `<button class="contrib-btn" data-id="${c.id}" data-name="${esc(c.name)}">${esc(c.name)}</button>`
      ).join('')
    : '<p style="color:var(--text-dim);font-size:12px">Aucun contributeur enregistré.</p>';
  modal.classList.remove('hidden');
  list.querySelectorAll('.contrib-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentContributor = { id: btn.dataset.id, name: btn.dataset.name };
      localStorage.setItem('gw_contributor', JSON.stringify(currentContributor));
      modal.classList.add('hidden');
      updateContributorHeader();
      autoSelectCurrentContributor();
    });
  });
}

async function showApp(session) {
  loginScreen.classList.add('hidden');
  appScreen.classList.remove('hidden');
  userEmailEl.textContent = session.user.email;
  if (!lbHintsSelectInstance) {
    lbHintsSelectInstance = createHintMultiSelect($('lb-hints-select-container'));
  }
  await loadHints();
  await loadContributors();
  renderFilterStatus();
  await loadGallery();

  // Restaurer le contributeur depuis localStorage
  try {
    const saved = localStorage.getItem('gw_contributor');
    if (saved) {
      const c = JSON.parse(saved);
      if (allContributors.find(x => x.id === c.id)) {
        currentContributor = c;
        updateContributorHeader();
        autoSelectCurrentContributor();
        return;
      }
    }
  } catch {}
  // Sinon forcer le choix
  showContributorModal();
}
function showLogin() {
  appScreen.classList.add('hidden');
  loginScreen.classList.remove('hidden');
  loginError.textContent = '';
}

// onAuthStateChange gère tout — getSession sert uniquement à l'affichage initial sans attendre l'event
let appInitialized = false;

db.auth.getSession().then(({ data }) => {
  if (!data.session) showLogin();
});

db.auth.onAuthStateChange((_e, session) => {
  if (session) {
    if (!appInitialized) { appInitialized = true; showApp(session); }
  } else {
    appInitialized = false;
    showLogin();
  }
});

loginForm.addEventListener('submit', async e => {
  e.preventDefault();
  loginError.textContent = '';
  loginBtn.disabled = true;
  loginBtn.textContent = '...';
  const { error } = await db.auth.signInWithPassword({ email: loginEmail.value.trim(), password: loginPassword.value });
  loginBtn.disabled = false;
  loginBtn.textContent = 'CONNEXION';
  if (error) loginError.textContent = error.message;
});

logoutBtn.addEventListener('click', () => db.auth.signOut());
$('change-contributor-btn').addEventListener('click', showContributorModal);
$('change-contributor-btn').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showContributorModal(); } });

// ─── GALLERY ─────────────────────────────────────────────────
let allImages = [];

// ─── FILTRES & TRI ───────────────────────────────────────────
let sortMode         = 'date-desc';   // 'date-desc'|'date-asc'|'alpha-asc'|'alpha-desc'
let filterContribs   = new Set();     // IDs contributeurs sélectionnés
let filterHintsSet   = new Set();     // IDs catégories sélectionnées
let filterStatus     = new Set();     // '__active__' | '__inactive__'
let searchQuery      = '';            // texte de recherche libre

function applyFilters() {
  let rows = [...allImages];

  // Filtre contributeurs
  if (filterContribs.size > 0) {
    rows = rows.filter(r => {
      if (filterContribs.has('__unknown__') && !r.uploaded_by) return true;
      return filterContribs.has(r.uploaded_by);
    });
  }

  // Filtre catégories
  if (filterHintsSet.size > 0) {
    rows = rows.filter(r => {
      if (filterHintsSet.has('__none__') && (!r.hints || r.hints.length === 0)) return true;
      return (r.hints || []).some(h => filterHintsSet.has(h));
    });
  }

  // Filtre statut
  if (filterStatus.size > 0) {
    rows = rows.filter(r => {
      if (filterStatus.has('__active__')   &&  r.active) return true;
      if (filterStatus.has('__inactive__') && !r.active) return true;
      return false;
    });
  }

  // Recherche libre
  if (searchQuery) {
    const q = searchQuery.toLowerCase().trimEnd();
    rows = rows.filter(r => {
      // Nom de l'image
      if ((r.name || '').toLowerCase().includes(q)) return true;
      // Nom du fichier
      if ((r.filename || '').toLowerCase().includes(q)) return true;
      // Nom du contributeur
      const contrib = allContributors.find(c => c.id === r.uploaded_by);
      if (contrib && contrib.name.toLowerCase().includes(q)) return true;
      // Labels des catégories
      if ((r.hints || []).some(hid => {
        const h = allHints.find(x => x.id === hid);
        return h && h.label.toLowerCase().includes(q);
      })) return true;
      // Date (format dd/mm/yyyy, nom du jour, nom du mois)
      if (r.created_at) {
        const dateStr = new Date(r.created_at).toLocaleDateString('fr-FR', {
          weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
        });
        if (dateStr.toLowerCase().includes(q)) return true;
        // Format numérique court
        if (new Date(r.created_at).toLocaleDateString('fr-FR').includes(q)) return true;
      }
      // Réponses secondaires (aliases)
      if ((r.aliases || []).some(a => a.toLowerCase().includes(q))) return true;
      return false;
    });
  }

  // Tri
  rows.sort((a, b) => {
    if (sortMode === 'date-desc') return new Date(b.created_at) - new Date(a.created_at);
    if (sortMode === 'date-asc')  return new Date(a.created_at) - new Date(b.created_at);
    if (sortMode === 'alpha-asc') return (a.name || '').localeCompare(b.name || '', 'fr', { sensitivity: 'base' });
    if (sortMode === 'alpha-desc') return (b.name || '').localeCompare(a.name || '', 'fr', { sensitivity: 'base' });
    return 0;
  });

  const total    = allImages.length;
  const filtered = rows.length;
  imgCountEl.textContent = filtered === total
    ? `— ${total} image${total !== 1 ? 's' : ''}`
    : `— ${filtered} / ${total} images`;

  renderGallery(rows);
}

function renderFilterContributors() {
  if (!filterContribEl) return;
  if (!allContributors.length) {
    filterContribEl.innerHTML = '<span class="filter-empty">aucun</span>';
    return;
  }
  const chips = [
    ...allContributors.map(c => `<button class="filter-chip${filterContribs.has(c.id) ? ' active' : ''}" data-id="${esc(c.id)}">${esc(c.name)}</button>`),
    `<button class="filter-chip filter-chip-special${filterContribs.has('__unknown__') ? ' active' : ''}" data-id="__unknown__">? inconnu</button>`
  ];
  filterContribEl.innerHTML = '<div class="filter-chips">' + chips.join('') + '</div>';
  filterContribEl.querySelectorAll('.filter-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      if (filterContribs.has(id)) filterContribs.delete(id);
      else filterContribs.add(id);
      btn.classList.toggle('active', filterContribs.has(id));
      applyFilters();
    });
  });
}

function renderFilterHints() {
  if (!filterHintsEl) return;
  if (!allHints.length) {
    filterHintsEl.innerHTML = '<span class="filter-empty">aucun</span>';
    return;
  }
  const chips = [
    ...allHints.map(h => `<button class="filter-chip${filterHintsSet.has(h.id) ? ' active' : ''}" data-id="${esc(h.id)}">${esc(h.label)}</button>`),
    `<button class="filter-chip filter-chip-special${filterHintsSet.has('__none__') ? ' active' : ''}" data-id="__none__">sans catégorie</button>`
  ];
  filterHintsEl.innerHTML = '<div class="filter-chips">' + chips.join('') + '</div>';
  filterHintsEl.querySelectorAll('.filter-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      if (filterHintsSet.has(id)) filterHintsSet.delete(id);
      else filterHintsSet.add(id);
      btn.classList.toggle('active', filterHintsSet.has(id));
      applyFilters();
    });
  });
}

function renderFilterStatus() {
  if (!filterStatusEl) return;
  const chips = [
    `<button class="filter-chip${filterStatus.has('__active__')   ? ' active' : ''}" data-id="__active__">\u25cf actif</button>`,
    `<button class="filter-chip${filterStatus.has('__inactive__') ? ' active' : ''}" data-id="__inactive__">\u25cb inactif</button>`
  ];
  filterStatusEl.innerHTML = '<div class="filter-chips">' + chips.join('') + '</div>';
  filterStatusEl.querySelectorAll('.filter-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      if (filterStatus.has(id)) filterStatus.delete(id);
      else filterStatus.add(id);
      btn.classList.toggle('active', filterStatus.has(id));
      applyFilters();
    });
  });
}

// ─── RECHERCHE + AUTOCOMPLETE ───────────────────────────────
const searchSuggestEl = $('search-suggestions');

function buildSuggestions(q) {
  if (!q || q.length < 2) return [];
  const MAX = 8;
  const seen = new Set();
  const results = [];

  function add(label, type) {
    const key = type + '|' + label;
    if (seen.has(key)) return;
    seen.add(key);
    results.push({ label, type });
  }

  const ql = q.toLowerCase();

  // Noms d'images
  allImages.forEach(r => { if ((r.name || '').toLowerCase().includes(ql)) add(r.name, 'image'); });
  // Réponses secondaires (aliases)
  allImages.forEach(r => { (r.aliases || []).forEach(a => { if (a.toLowerCase().includes(ql)) add(a, 'RÉP. SEC'); }); });
  // Catégories
  allHints.forEach(h => { if (h.label.toLowerCase().includes(ql)) add(h.label, 'catégorie'); });
  // Contributeurs
  allContributors.forEach(c => { if (c.name.toLowerCase().includes(ql)) add(c.name, 'auteur'); });
  // Dates (on déduplique par valeur de date)
  allImages.forEach(r => {
    if (!r.created_at) return;
    const d = new Date(r.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    if (d.toLowerCase().includes(ql)) add(d, 'date');
  });
  // Noms de fichier
  allImages.forEach(r => { if ((r.filename || '').toLowerCase().includes(ql)) add(r.filename, 'fichier'); });

  return results.slice(0, MAX);
}

function showSuggestions(items) {
  if (!searchSuggestEl) return;
  if (!items.length) { searchSuggestEl.classList.add('hidden'); return; }
  searchSuggestEl.innerHTML = items.map((item, i) =>
    `<div class="search-suggestion" data-idx="${i}" data-value="${esc(item.label)}">
      <span class="suggestion-label">${esc(item.label)}</span>
      <span class="suggestion-type">${esc(item.type)}</span>
    </div>`
  ).join('');
  searchSuggestEl.classList.remove('hidden');
  searchSuggestEl.querySelectorAll('.search-suggestion').forEach(el => {
    el.addEventListener('mousedown', e => {
      e.preventDefault(); // évite le blur avant le click
      filterSearchEl.value = el.dataset.value;
      searchQuery = el.dataset.value;
      searchSuggestEl.classList.add('hidden');
      applyFilters();
    });
  });
}

if (filterSearchEl) {
  filterSearchEl.addEventListener('input', () => {
    searchQuery = filterSearchEl.value;
    showSuggestions(buildSuggestions(searchQuery));
    applyFilters();
  });
  filterSearchEl.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      searchSuggestEl.classList.add('hidden');
      filterSearchEl.blur();
    }
  });
  filterSearchEl.addEventListener('blur', () => {
    setTimeout(() => searchSuggestEl?.classList.add('hidden'), 150);
  });
  filterSearchEl.addEventListener('focus', () => {
    filterSearchEl.select();
    if (filterSearchEl.value.length >= 2)
      showSuggestions(buildSuggestions(filterSearchEl.value));
  });
}

// Boutons de tri
document.querySelectorAll('.sort-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    sortMode = btn.dataset.sort;
    applyFilters();
  });
});

// Reset filtres
if (filterResetBtn) {
  filterResetBtn.addEventListener('click', () => {
    filterContribs.clear();
    filterHintsSet.clear();
    filterStatus.clear();
    searchQuery = '';
    if (filterSearchEl) filterSearchEl.value = '';
    sortMode = 'date-desc';
    document.querySelectorAll('.sort-btn').forEach(b => b.classList.toggle('active', b.dataset.sort === 'date-desc'));
    renderFilterContributors();
    renderFilterHints();
    renderFilterStatus();
    applyFilters();
  });
}

async function loadGallery() {
  clearMsg(listStatus);
  galleryGrid.innerHTML = '<div style="color:var(--text-dim);font-size:12px;padding:8px 0">chargement…</div>';
  const { data, error } = await db.from(TABLE).select('*, image_hints(hint_id)').order('created_at', { ascending: false });
  if (error) { setMsg(listStatus, '✗ ' + error.message, 'err'); galleryGrid.innerHTML = ''; return; }
  // Normalise image_hints → hints:UUID[]
  allImages = data.map(r => ({ ...r, hints: (r.image_hints || []).map(h => h.hint_id) }));
  applyFilters();
}

refreshBtn.addEventListener('click', loadGallery);

// ─── MODE DÉTAIL ──────────────────────────────────────────────
let detailMode = false;
const detailToggleBtn = $('detail-toggle-btn');
if (detailToggleBtn) {
  detailToggleBtn.addEventListener('click', () => {
    detailMode = !detailMode;
    detailToggleBtn.classList.toggle('active', detailMode);
    galleryGrid.classList.toggle('gallery-detail-mode', detailMode);
  });
}

// ─── MODE VUE LISTE ───────────────────────────────────────────
let listViewMode = false;
const viewToggleBtn = $('view-toggle-btn');
if (viewToggleBtn) {
  viewToggleBtn.addEventListener('click', () => {
    listViewMode = !listViewMode;
    viewToggleBtn.classList.toggle('active', listViewMode);
    galleryGrid.classList.toggle('list-view', listViewMode);
    applyFilters();
  });
}

// ─── HELPERS RENDU GALERIE ───────────────────────────────────
function renderCard(row) {
  const src    = publicUrl(row.filename);
  const noName = !row.name || !row.name.trim();
  const isSel  = selectedIds.has(row.id);
  const hasHints = !!(row.hints && row.hints.length);
  const hintsHtml = hasHints
    ? `<div class="card-hints-row">${row.hints.map(hid => { const h = allHints.find(x => x.id === hid); return h ? `<span class="card-hint-tag">${esc(h.label)}</span>` : ''; }).join('')}</div>`
    : '';
  return `<div class="gallery-card${row.active ? '' : ' inactive'}${isSel ? ' selected' : ''}${hasHints ? ' has-hints' : ''}" data-id="${row.id}" tabindex="0" title="${esc(row.name || row.filename)}">
    <span class="card-checkbox" data-id="${row.id}"></span>
    <img src="${esc(src)}" alt="${esc(row.name)}" loading="lazy" />
    ${!row.active ? '<span class="card-badge badge-off">OFF</span>' : ''}
    ${noName ? '<span class="card-no-name">! NOM</span>' : ''}
    <div class="card-overlay"><span class="card-name">${esc(row.name || '—')}</span>${hintsHtml}</div>
  </div>`;
}

function renderSep(label, level, extraClass = '', depth = 0) {
  const cls = extraClass ? ` ${extraClass}` : '';
  const ml = depth * 28;
  return `<div class="gallery-sep gallery-sep-l${level}${cls}" style="margin-left:${ml}px"><span class="gallery-sep-label">${esc(label)}</span></div>`;
}

// ─── HELPERS RENDU VUE LISTE ─────────────────────────────────
const LIST_COL_DEFS = {
  check:   { label: '',              width: 32,  locked: true },
  name:    { label: 'Nom',           width: 180 },
  aliases: { label: 'Rép. sec.',     width: 140 },
  cats:    { label: 'Catégories',    width: 140 },
  file:    { label: 'Fichier',       width: 140 },
  author:  { label: 'Auteur',        width: 100 },
  date:    { label: 'Date',          width: 120 },
  link:    { label: 'Lien',          width: 42  },
};
const LIST_COL_DEFAULT_ORDER = ['check','name','aliases','cats','file','author','date','link'];
let listColOrder = (() => {
  try {
    const s = localStorage.getItem('gw_list_col_order');
    if (s) { const arr = JSON.parse(s); if (Array.isArray(arr) && arr.length === LIST_COL_DEFAULT_ORDER.length) return arr; }
  } catch {}
  return [...LIST_COL_DEFAULT_ORDER];
})();
function saveColOrder() { localStorage.setItem('gw_list_col_order', JSON.stringify(listColOrder)); }
function getListCols() { return listColOrder.map(k => ({ key: k, ...LIST_COL_DEFS[k] })); }

function renderListCell(key, row, extra) {
  switch (key) {
    case 'check':   return `<td class="list-cell-check"><span class="list-checkbox${extra.isSel ? ' checked' : ''}" data-id="${row.id}"></span></td>`;
    case 'name':    return `<td class="list-cell-name">${esc(row.name || '—')}</td>`;
    case 'aliases': {
      const aliasHtml = (row.aliases || []).map(a => `<span class="list-alias-tag">${esc(a)}</span>`).join('');
      return `<td class="list-cell-aliases">${aliasHtml || '—'}</td>`;
    }
    case 'cats':    return `<td>${extra.hintsHtml || '—'}</td>`;
    case 'file':    return `<td class="list-cell-file">${esc(row.filename)}</td>`;
    case 'author':  return `<td>${extra.contribName}</td>`;
    case 'date':    return `<td>${extra.dateStr}</td>`;
    case 'link':    return `<td class="list-cell-link"><a href="${esc(extra.url)}" target="_blank" title="Ouvrir l'image">⧉</a></td>`;
    default:        return '<td></td>';
  }
}

function renderListRow(row) {
  const contrib = allContributors.find(c => c.id === row.uploaded_by);
  const contribName = contrib ? esc(contrib.name) : (row.uploaded_by ? '?' : '—');
  const dateStr = row.created_at
    ? new Date(row.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '—';
  const hintsHtml = (row.hints || []).map(hid => {
    const h = allHints.find(x => x.id === hid);
    return h ? `<span class="list-hint-tag">${esc(h.label)}</span>` : '';
  }).join('');
  const url = publicUrl(row.filename);
  const isSel = selectedIds.has(row.id);
  const extra = { isSel, contribName, dateStr, hintsHtml, url };
  const cols = listColOrder.map(k => renderListCell(k, row, extra)).join('');
  return `<tr class="${row.active ? '' : 'inactive'}${isSel ? ' selected' : ''}" data-id="${row.id}">${cols}</tr>`;
}

let listSepAccum = [];
function listSepPush(label, cls) { listSepAccum.push({ label, cls }); }
function listSepFlush(colSpan) {
  if (!listSepAccum.length) return '';
  const tags = listSepAccum.map(s => `<span class="list-sep-tag ${s.cls}">${esc(s.label)}</span>`).join('<span class="list-sep-divider"></span>');
  listSepAccum = [];
  return `<tr class="list-sep-row"><td colspan="${colSpan}">${tags}</td></tr>`;
}

const dayKey = iso => iso
  ? new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  : 'date inconnue';

function renderByDate(rows, depth = 0) {
  let html = ''; let lastDay = null;
  for (const row of rows) {
    const day = dayKey(row.created_at);
    if (day !== lastDay) { html += renderSep(day, 3, '', depth); lastDay = day; }
    html += renderCard(row);
  }
  return html;
}

function renderByContribThenDate(rows, isByDate, contribDepth = 0) {
  let html = '';
  for (const cid of filterContribs) {
    const groupRows = cid === '__unknown__'
      ? rows.filter(r => !r.uploaded_by)
      : rows.filter(r => r.uploaded_by === cid);
    if (!groupRows.length) continue;
    const c = cid === '__unknown__' ? null : allContributors.find(x => x.id === cid);
    const contribCls = c ? '' : 'sep-unknown';
    html += renderSep(c ? c.name : '? inconnu', 2, contribCls, contribDepth);
    html += isByDate ? renderByDate(groupRows, contribDepth + 1) : groupRows.map(renderCard).join('');
  }
  return html;
}

let lastRenderedRows = [];
function renderGallery(rows) {
  lastRenderedRows = rows;
  if (!rows.length) {
    galleryGrid.innerHTML = '<div style="color:var(--text-dim);font-size:12px;padding:8px 0">aucune image.</div>';
    return;
  }

  const isByDate         = sortMode === 'date-desc' || sortMode === 'date-asc';
  const hasContribFilter = filterContribs.size > 0;
  const hasHintFilter    = filterHintsSet.size > 0;
  const hasStatusFilter  = filterStatus.size > 0;

  // ───── VUE LISTE ─────────────────────────────────────────
  if (listViewMode) {
    const cols = getListCols();
    const colSpan = cols.length;
    const thead = '<thead><tr>' + cols.map((c, i) => {
      const draggable = !c.locked ? ' draggable="true"' : '';
      const dragHandle = !c.locked ? '<span class="col-drag-handle">⠿</span>' : '';
      const resizeHandle = (i > 0 && i < cols.length - 1) ? `<span class="col-resize" data-col="${i}"></span>` : '';
      return `<th style="width:${c.width}px" data-col-key="${c.key}"${draggable}>${dragHandle}${c.label}${resizeHandle}</th>`;
    }).join('') + '</tr></thead>';

    // Flatten rows avec séparateurs inline
    let tbody = '';
    listSepAccum = [];

    function listBuildRows(subRows) {
      let out = '';
      if (hasHintFilter) {
        for (const hid of filterHintsSet) {
          const groupRows = hid === '__none__'
            ? subRows.filter(r => !r.hints || r.hints.length === 0)
            : subRows.filter(r => (r.hints || []).includes(hid));
          if (!groupRows.length) continue;
          const hint = hid === '__none__' ? null : allHints.find(x => x.id === hid);
          listSepPush(hint ? hint.label : 'Sans catégorie', 'sep-cat');
          if (hasContribFilter) {
            for (const cid of filterContribs) {
              const sub = cid === '__unknown__' ? groupRows.filter(r => !r.uploaded_by) : groupRows.filter(r => r.uploaded_by === cid);
              if (!sub.length) continue;
              const c = cid === '__unknown__' ? null : allContributors.find(x => x.id === cid);
              listSepPush(c ? c.name : '? inconnu', 'sep-author');
              if (isByDate) { out += listBuildByDate(sub); }
              else { out += listSepFlush(colSpan) + sub.map(renderListRow).join(''); }
            }
          } else if (isByDate) {
            out += listBuildByDate(groupRows);
          } else {
            out += listSepFlush(colSpan) + groupRows.map(renderListRow).join('');
          }
        }
      } else if (hasContribFilter) {
        for (const cid of filterContribs) {
          const groupRows = cid === '__unknown__' ? subRows.filter(r => !r.uploaded_by) : subRows.filter(r => r.uploaded_by === cid);
          if (!groupRows.length) continue;
          const c = cid === '__unknown__' ? null : allContributors.find(x => x.id === cid);
          listSepPush(c ? c.name : '? inconnu', 'sep-author');
          if (isByDate) { out += listBuildByDate(groupRows); }
          else { out += listSepFlush(colSpan) + groupRows.map(renderListRow).join(''); }
        }
      } else if (isByDate) {
        out += listBuildByDate(subRows);
      } else {
        out += listSepFlush(colSpan) + subRows.map(renderListRow).join('');
      }
      return out;
    }

    function listBuildByDate(dateRows) {
      let out = ''; let lastDay = null;
      for (const row of dateRows) {
        const day = dayKey(row.created_at);
        if (day !== lastDay) { listSepPush(day, 'sep-date'); lastDay = day; }
        out += listSepFlush(colSpan) + renderListRow(row);
      }
      return out;
    }

    if (hasStatusFilter) {
      for (const status of ['__active__', '__inactive__'].filter(s => filterStatus.has(s))) {
        const statusRows = status === '__active__' ? rows.filter(r => r.active) : rows.filter(r => !r.active);
        if (!statusRows.length) continue;
        listSepPush(status === '__active__' ? '● Actif' : '○ Inactif', status === '__inactive__' ? 'sep-status-off' : 'sep-status');
        tbody += listBuildRows(statusRows);
      }
    } else {
      tbody += listBuildRows(rows);
    }

    galleryGrid.innerHTML = `<table class="list-table">${thead}<tbody>${tbody}</tbody></table>`;

    // ── Resize colonnes ──
    initListColResize();
    // ── Drag & drop colonnes ──
    initListColDragDrop();

    // ── Clics sur les lignes ──
    galleryGrid.querySelectorAll('.list-table tbody tr:not(.list-sep-row)').forEach((tr, idx) => {
      tr.addEventListener('click', e => {
        if (e.target.closest('a')) return;
        const id = tr.dataset.id;
        // Clic sur la checkbox → toggle sélection
        if (e.target.closest('.list-checkbox')) {
          toggleCardSelection(id); lastSelectedIdx = idx;
          tr.classList.toggle('selected', selectedIds.has(id));
          tr.querySelector('.list-checkbox')?.classList.toggle('checked', selectedIds.has(id));
          return;
        }
        if (e.ctrlKey || e.metaKey) {
          toggleCardSelection(id); lastSelectedIdx = idx;
          tr.classList.toggle('selected', selectedIds.has(id));
          tr.querySelector('.list-checkbox')?.classList.toggle('checked', selectedIds.has(id));
        } else if (e.shiftKey && selectedIds.size > 0) {
          selectRange(id);
          galleryGrid.querySelectorAll('.list-table tbody tr[data-id]').forEach(r => {
            const sel = selectedIds.has(r.dataset.id);
            r.classList.toggle('selected', sel);
            r.querySelector('.list-checkbox')?.classList.toggle('checked', sel);
          });
        } else {
          openLightbox(id);
        }
      });
    });

    return;
  }

  // ───── VUE GRILLE (code existant) ─────────────────────────

  // Depth = nombre de niveaux de séparateurs au-dessus, calculé uniquement sur les filtres actifs
  const dStatus = 0;
  const dHint   = hasStatusFilter ? 1 : 0;
  const dContrib = dHint + (hasHintFilter ? 1 : 0);
  const dDate   = dContrib + (hasContribFilter ? 1 : 0);

  // Construit l'HTML pour un sous-ensemble de lignes (niveaux 1-2-3)
  function buildHtml(subRows) {
    let h = '';
    if (hasHintFilter) {
      for (const hid of filterHintsSet) {
        const groupRows = hid === '__none__'
          ? subRows.filter(r => !r.hints || r.hints.length === 0)
          : subRows.filter(r => (r.hints || []).includes(hid));
        if (!groupRows.length) continue;
        const hint = hid === '__none__' ? null : allHints.find(x => x.id === hid);
        const hintCls = hint ? '' : 'sep-unknown';
        h += renderSep(hint ? hint.label : 'Sans catégorie', 1, hintCls, dHint);
        if (hasContribFilter) {
          const orderedContribs = [...filterContribs].filter(cid => {
            const rows2 = cid === '__unknown__' ? groupRows.filter(r => !r.uploaded_by) : groupRows.filter(r => r.uploaded_by === cid);
            return rows2.length > 0;
          });
          for (const cid of orderedContribs) {
            const sub = cid === '__unknown__'
              ? groupRows.filter(r => !r.uploaded_by)
              : groupRows.filter(r => r.uploaded_by === cid);
            const c = cid === '__unknown__' ? null : allContributors.find(x => x.id === cid);
            const contribCls = c ? '' : 'sep-unknown';
            h += renderSep(c ? c.name : '? inconnu', 2, contribCls, dContrib);
            h += isByDate ? renderByDate(sub, dDate) : sub.map(renderCard).join('');
          }
        } else {
          h += isByDate ? renderByDate(groupRows, dDate) : groupRows.map(renderCard).join('');
        }
      }
    } else if (hasContribFilter) {
      h += renderByContribThenDate(subRows, isByDate, dContrib);
    } else if (isByDate) {
      h += renderByDate(subRows, dDate);
    } else {
      h += subRows.map(renderCard).join('');
    }
    return h;
  }

  let html = '';

  if (hasStatusFilter) {
    // Niveau 0 — Statut (priorité maximale)
    const statusOrder = ['__active__', '__inactive__'].filter(s => filterStatus.has(s));
    for (const status of statusOrder) {
      const statusRows = status === '__active__'
        ? rows.filter(r => r.active)
        : rows.filter(r => !r.active);
      if (!statusRows.length) continue;
      const statusCls = status === '__inactive__' ? 'sep-inactive' : '';
      html += renderSep(status === '__active__' ? '\u25cf Actif' : '\u25cb Inactif', 0, statusCls, dStatus);
      html += buildHtml(statusRows);
    }
  } else {
    html += buildHtml(rows);
  }

  galleryGrid.innerHTML = html;

  galleryGrid.querySelectorAll('.card-checkbox').forEach((cb, idx) => {
    cb.addEventListener('click', e => {
      e.stopPropagation();
      const id = cb.dataset.id;
      toggleCardSelection(id);
      lastSelectedIdx = idx;
    });
  });

  galleryGrid.querySelectorAll('.gallery-card').forEach((card, idx) => {
    card.addEventListener('click', e => {
      if (wasDragging) { wasDragging = false; return; }
      if (e.target.closest('.card-checkbox')) return;
      const id = card.dataset.id;
      if (e.ctrlKey || e.metaKey) {
        if (e.shiftKey) { selectRange(id); }
        else { toggleCardSelection(id); lastSelectedIdx = idx; }
      } else if (e.shiftKey && selectedIds.size > 0) {
        selectRange(id);
      } else {
        openLightbox(id);
      }
    });
    card.addEventListener('keydown', e => { if (e.key === 'Enter') openLightbox(card.dataset.id); });
  });
}

// ─── LIGHTBOX ────────────────────────────────────────────────
let lbCurrentId = null;

function openLightbox(id, { autoFocus = true } = {}) {
  const row = allImages.find(r => r.id === id);
  if (!row) return;
  lbCurrentId = id;
  lbImg.src        = publicUrl(row.filename);
  lbName.value     = row.name || '';
  lbAliasesTag.setTags(row.aliases || []);
  lbHintsSelectInstance?.setSelected(row.hints || []);
  lbActive.checked = row.active;
  const uploader     = allContributors.find(c => c.id === row.uploaded_by);
  const uploaderName = uploader ? esc(uploader.name) : (row.uploaded_by ? '<em>inconnu</em>' : '—');
  lbMeta.innerHTML = `filename : ${esc(row.filename)}<br>créé : ${fmtDate(row.created_at)}<br>uploadé par : ${uploaderName}<br>poids : …`;
  // Récupère le poids via HEAD sur l'URL publique
  fetch(publicUrl(row.filename), { method: 'HEAD' }).then(res => {
    const bytes = parseInt(res.headers.get('content-length') || '0', 10);
    let size;
    if (bytes >= 1_048_576)      size = (bytes / 1_048_576).toFixed(2) + ' Mo';
    else if (bytes >= 1024)      size = (bytes / 1024).toFixed(1) + ' Ko';
    else                         size = bytes + ' o';
    // Vérifier que la lightbox est encore sur la même image
    if (lbCurrentId === id) lbMeta.innerHTML = `filename : ${esc(row.filename)}<br>créé : ${fmtDate(row.created_at)}<br>uploadé par : ${uploaderName}<br>poids : ${size}`;
  }).catch(() => {});
  clearMsg(lbStatus);
  lightbox.classList.remove('hidden');
  // Flèches nav
  const idx = allImages.findIndex(r => r.id === id);
  // Flèches toujours actives (boucle)
  if (lbPrevBtn) lbPrevBtn.disabled = false;
  if (lbNextBtn) lbNextBtn.disabled = false;
  requestAnimationFrame(() => { if (autoFocus) { lbName.focus(); lbName.select(); } });
}

function navigateLightbox(dir) {
  if (!lbCurrentId) return;
  const idx = allImages.findIndex(r => r.id === lbCurrentId);
  // Boucle
  const nextIdx = (idx + dir + allImages.length) % allImages.length;
  const next = allImages[nextIdx];
  if (!next) return;
  // Sauvegarder silencieusement avant de naviguer
  const id      = lbCurrentId;
  const row     = allImages.find(r => r.id === id);
  const name    = lbName.value.trim();
  const aliases = lbAliasesTag.getTags();
  const hints   = lbHintsSelectInstance?.getSelected() ?? [];
  const active  = lbActive.checked;
  const hasChanges = name !== (row.name || '') || active !== row.active
    || !arrEq(aliases, row.aliases || []) || !arrEq(hints, row.hints || []);
  if (hasChanges) {
    setSyncIndicator(id, true);
    performSave({ id, row, name, aliases, hints, active, silent: true });
  }
  openLightbox(next.id, { autoFocus: false });
}

function closeLightbox() {
  lightbox.classList.add('hidden');
  lbCurrentId = null;
  lbImg.src = '';
  lbDeleteBtn.disabled   = false;
  lbDeleteBtn.textContent = 'Supprimer';
  lbSaveBtn.disabled     = false;
  lbSaveBtn.textContent  = 'Enregistrer';
}

/** Capture les valeurs courantes du formulaire et lance la sauvegarde en arrière-plan,
 *  puis ferme immédiatement si silent=true. */
function triggerSave({ silent = false } = {}) {
  if (!lbCurrentId) return;

  // Capturer TOUT avant toute fermeture
  const id      = lbCurrentId;
  const row     = allImages.find(r => r.id === id);
  if (!row) return;
  const name    = lbName.value.trim();
  const aliases = lbAliasesTag.getTags();
  const hints   = lbHintsSelectInstance?.getSelected() ?? [];
  const active  = lbActive.checked;

  // Détecter si quelque chose a réellement changé
  const nameChanged    = name   !== (row.name   || '');
  const activeChanged  = active !== row.active;
  const aliasesChanged = !arrEq(aliases, row.aliases || []);
  const hintsChanged   = !arrEq(hints,   row.hints   || []);
  const hasChanges     = nameChanged || activeChanged || aliasesChanged || hintsChanged;

  if (!hasChanges) {
    closeLightbox();
    return;
  }

  if (silent) closeLightbox();
  else { lbSaveBtn.disabled = true; lbSaveBtn.textContent = '…'; clearMsg(lbStatus); }

  // Afficher indicateur de sync sur la carte
  setSyncIndicator(id, true);

  performSave({ id, row, name, aliases, hints, active, silent });
}

async function performSave({ id, row, name, aliases, hints, active, silent }) {
  let filename = row.filename;
  let url = publicUrl(filename);

  try {
    if (name && slugify(name) !== row.filename.replace(/(-\d+)?\.jpg$/, '')) {
      const newFilename = await generateFilename(name, id);
      const { error: cpErr } = await db.storage.from(BUCKET).copy(row.filename, newFilename);
      if (cpErr) throw cpErr;
      await db.storage.from(BUCKET).remove([row.filename]);
      filename = newFilename;
      url = publicUrl(filename);
    }

    const { error } = await db.from(TABLE).update({ name, filename, url, aliases, active }).eq('id', id);
    if (error) throw error;

    // Mettre à jour image_hints : supprimer les existants puis réinsérer
    await db.from('image_hints').delete().eq('image_id', id);
    if (hints.length) {
      const { error: hErr } = await db.from('image_hints')
        .insert(hints.map(hid => ({ image_id: id, hint_id: hid })));
      if (hErr) throw hErr;
    }

    const updatedRow = { ...row, name, filename, url, aliases, hints, active };
    updateCardInPlace(id, updatedRow);
    setSyncIndicator(id, false);

    if (!silent) {
      setMsg(lbStatus, '✓ enregistré', 'ok');
      setTimeout(closeLightbox, 500);
    }
  } catch (err) {
    setSyncIndicator(id, false, true);
    if (!silent) setMsg(lbStatus, '✗ ' + err.message, 'err');
    else console.error('save error:', err.message);
  } finally {
    if (!silent) { lbSaveBtn.disabled = false; lbSaveBtn.textContent = 'Enregistrer'; }
  }
}

/** Met à jour une carte de la galerie en place sans re-render complet */
function updateCardInPlace(id, updatedRow) {
  // Mettre à jour allImages
  const idx = allImages.findIndex(r => r.id === id);
  if (idx !== -1) allImages[idx] = updatedRow;

  const card = galleryGrid.querySelector(`.gallery-card[data-id="${id}"]`);
  if (!card) return;

  // Classe inactive
  card.classList.toggle('inactive', !updatedRow.active);
  card.title = updatedRow.name || updatedRow.filename;

  // Image (renommage éventuel)
  const img = card.querySelector('img');
  if (img) img.src = publicUrl(updatedRow.filename);

  // Badge OFF
  let badge = card.querySelector('.card-badge.badge-off');
  if (!updatedRow.active && !badge) {
    badge = document.createElement('span');
    badge.className = 'card-badge badge-off';
    badge.textContent = 'OFF';
    card.appendChild(badge);
  } else if (updatedRow.active && badge) {
    badge.remove();
  }

  // Indicateur nom manquant
  const noName = !updatedRow.name || !updatedRow.name.trim();
  let noNameEl = card.querySelector('.card-no-name');
  if (noName && !noNameEl) {
    noNameEl = document.createElement('span');
    noNameEl.className = 'card-no-name';
    noNameEl.textContent = '! NOM';
    card.appendChild(noNameEl);
  } else if (!noName && noNameEl) {
    noNameEl.remove();
  }

  // Nom dans l'overlay
  const nameEl = card.querySelector('.card-name');
  if (nameEl) nameEl.textContent = updatedRow.name || '—';

  // Tags sur la carte
  let hintsRow = card.querySelector('.card-hints-row');
  if (updatedRow.hints && updatedRow.hints.length) {
    const html = updatedRow.hints.map(hid => { const h = allHints.find(x => x.id === hid); return h ? `<span class="card-hint-tag">${esc(h.label)}</span>` : ''; }).join('');
    if (!hintsRow) {
      hintsRow = document.createElement('div');
      hintsRow.className = 'card-hints-row';
      card.querySelector('.card-overlay')?.appendChild(hintsRow);
    }
    hintsRow.innerHTML = html;
  } else if (hintsRow) {
    hintsRow.remove();
  }
}

/** Affiche/masque le spinner de sync en haut à gauche de la carte */
function setSyncIndicator(id, syncing, failed = false) {
  const card = galleryGrid.querySelector(`.gallery-card[data-id="${id}"]`);
  if (!card) return;
  let dot = card.querySelector('.sync-dot');
  if (!dot) { dot = document.createElement('span'); dot.className = 'sync-dot'; card.prepend(dot); }
  if (syncing)      { dot.className = 'sync-dot syncing'; dot.textContent = '◌'; }
  else if (failed)  { dot.className = 'sync-dot sync-err'; dot.textContent = '⚠'; }
  else              { dot.remove(); }
}

lbCloseBtn.addEventListener('click', () => { triggerSave({ silent: true }); });
lbBackdrop.addEventListener('click', () => { if (lbCurrentId) triggerSave({ silent: true }); else closeLightbox(); });
document.addEventListener('keydown', e => {
  if (lightbox.classList.contains('hidden')) return;
  if (e.key === 'Escape') { triggerSave({ silent: true }); }
  // Ne pas naviguer si le focus est dans un champ texte
  const tag = document.activeElement?.tagName;
  const isEditing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
    || document.activeElement?.isContentEditable;
  if (isEditing && e.key === 'Enter' && document.activeElement === lbName) {
    e.preventDefault();
    triggerSave({ silent: true });
  }
  if (!isEditing) {
    if (e.key === 'ArrowLeft')  { navigateLightbox(-1); }
    if (e.key === 'ArrowRight') { navigateLightbox(+1); }
  }
});
lbPrevBtn?.addEventListener('click', () => navigateLightbox(-1));
lbNextBtn?.addEventListener('click', () => navigateLightbox(+1));
lbSaveBtn.addEventListener('click', () => triggerSave({ silent: false }));

lbDeleteBtn.addEventListener('click', async () => {
  if (!lbCurrentId) return;
  const row = allImages.find(r => r.id === lbCurrentId);
  if (!row) return;
  lbDeleteBtn.disabled = true;
  lbDeleteBtn.textContent = '…';
  await db.storage.from(BUCKET).remove([row.filename]);
  await db.from(TABLE).delete().eq('id', lbCurrentId);
  closeLightbox();
  await loadGallery();
});

// ─── DRAG & DROP ─────────────────────────────────────────────
['dragenter','dragover'].forEach(ev => {
  dropZone.addEventListener(ev, e => { e.preventDefault(); dropZone.classList.add('dragover'); });
});
['dragleave','drop'].forEach(ev => {
  dropZone.addEventListener(ev, e => { e.preventDefault(); dropZone.classList.remove('dragover'); });
});
dropZone.addEventListener('drop', e => addFilesToQueue([...e.dataTransfer.files]));
// Ne pas déclencher si le clic vient du label (évite double-ouverture du dialog)
dropZone.addEventListener('click', e => {
  if (e.target.closest('label') || e.target === fileInput) return;
  fileInput.click();
});
fileInput.addEventListener('change', () => { addFilesToQueue([...fileInput.files]); fileInput.value = ''; });

// ─── UPLOAD QUEUE ─────────────────────────────────────────────
let queue = []; // [{ file, thumbUrl, nameEl, hintsEl, activeEl, statusEl, el, id }]

/** UUID v4 compatible HTTP et HTTPS */
function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback pour contextes non-sécurisés (HTTP)
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

async function addFilesToQueue(files) {
  const images = files.filter(f => f.type.startsWith('image/'));
  if (!images.length) return;

  for (const file of images) {
    const id = generateId();
    const thumb = await makeThumbnail(file);
    const suggested = file.name.replace(/\.[^.]+$/, '');

    const item = document.createElement('div');
    item.className = 'queue-item';
    item.dataset.qid = id;
    item.innerHTML = `
      <img class="queue-thumb" src="${thumb}" alt="" />
      <div class="queue-fields">
        <div class="queue-filename">${esc(file.name)}</div>
        <input type="text" class="queue-input queue-name" placeholder="Réponse principale *" value="${esc(suggested)}" />
        <div class="queue-tag-section">
          <div class="queue-tag-label">Réponses secondaires</div>
          <div class="queue-aliases-field"></div>
        </div>
        <div class="queue-tag-section">
          <div class="queue-tag-label">Catégories</div>
          <div class="queue-hints-field"></div>
        </div>
        <div class="queue-row">
          <label class="toggle">
            <input type="checkbox" class="queue-active" checked />
            <span class="toggle-track"><span class="toggle-thumb"></span></span>
          </label>
          <span class="toggle-label">active</span>
          <span class="queue-status status-msg"></span>
        </div>
      </div>
      <button class="queue-remove" data-qid="${id}" title="Retirer">✕</button>`;

    const nameEl   = item.querySelector('.queue-name');
    const activeEl = item.querySelector('.queue-active');
    const statusEl = item.querySelector('.queue-status');
    const aliasTag    = createTagField(item.querySelector('.queue-aliases-field'));
    const hintsSelect = createHintMultiSelect(item.querySelector('.queue-hints-field'));

    nameEl.addEventListener('focus', () => nameEl.select());
    nameEl.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        aliasTag.el.querySelector('.tag-inner-input')?.focus();
      }
    });
    nameEl.addEventListener('input', () => nameEl.classList.toggle('warn', !nameEl.value.trim()));

    queueList.appendChild(item);
    queue.push({ id, file, thumb, nameEl, aliasTag, hintsSelect, activeEl, statusEl, el: item });
  }

  updateQueueUI();
}

function updateQueueUI() {
  const visible = queue.length > 0;
  queueList.classList.toggle('hidden', !visible);
  queueActions.classList.toggle('hidden', !visible);
  queueCountEl.textContent = visible ? `— ${queue.length} en attente` : '';
}

// Retirer un item de la queue
queueList.addEventListener('click', e => {
  const btn = e.target.closest('.queue-remove');
  if (!btn) return;
  const qid = btn.dataset.qid;
  queue = queue.filter(q => q.id !== qid);
  btn.closest('.queue-item').remove();
  updateQueueUI();
});

clearQueueBtn.addEventListener('click', () => {
  queue = [];
  queueList.innerHTML = '';
  updateQueueUI();
  clearMsg(uploadStatus);
});

uploadAllBtn.addEventListener('click', async () => {
  if (!queue.length) return;
  uploadAllBtn.disabled = true;
  clearQueueBtn.disabled = true;
  clearMsg(uploadStatus);

  let ok = 0, fail = 0;

  for (const item of queue) {
    const name    = item.nameEl.value.trim();
    const aliases = item.aliasTag.getTags();
    const hints   = item.hintsSelect.getSelected();
    const active  = item.activeEl.checked;

    if (!name) {
      item.nameEl.classList.add('warn');
      setMsg(item.statusEl, '✗ nom requis', 'err');
      item.el.classList.add('failed');
      fail++;
      continue;
    }

    setMsg(item.statusEl, '⟳ compression…', 'ok');

    try {
      setMsg(item.statusEl, '⟳ compression…', 'ok');
      const blob     = await compressImage(item.file);
      const filename = await generateFilename(name);

      setMsg(item.statusEl, '⟳ upload…', 'ok');

      const { error: upErr } = await db.storage.from(BUCKET).upload(filename, blob, { contentType: 'image/jpeg' });
      if (upErr) throw new Error('Storage: ' + upErr.message);

      const url = publicUrl(filename);
      const { data: newRow, error: insErr } = await db.from(TABLE)
        .insert({ filename, name, url, aliases, active, uploaded_by: currentContributor?.id ?? null })
        .select('id').single();
      if (insErr) {
        // Rollback : supprimer le fichier uploadé
        await db.storage.from(BUCKET).remove([filename]);
        throw new Error('DB: ' + insErr.message);
      }
      if (hints.length) {
        const { error: hErr } = await db.from('image_hints')
          .insert(hints.map(hid => ({ image_id: newRow.id, hint_id: hid })));
        if (hErr) throw hErr;
      }

      setMsg(item.statusEl, '✓ ok', 'ok');
      item.el.classList.add('done');
      ok++;
    } catch (err) {
      console.error('Upload error:', err);
      setMsg(item.statusEl, '✗ ' + err.message, 'err');
      item.el.classList.add('failed');
      fail++;
    }
  }

  const msg = `${ok} envoyé${ok !== 1 ? 's' : ''}${fail ? `, ${fail} échoué${fail !== 1 ? 's' : ''}` : ''}`;
  setMsg(uploadStatus, msg, fail ? 'err' : 'ok');

  // Retirer les réussis de la queue
  queue = queue.filter(q => q.el.classList.contains('failed'));
  uploadAllBtn.disabled = false;
  clearQueueBtn.disabled = false;

  // Si tout a réussi : vider la queue après 1,5s
  if (!fail) {
    setTimeout(() => {
      queue = [];
      queueList.innerHTML = '';
      updateQueueUI();
      clearMsg(uploadStatus);
    }, 1500);
  }

  await loadGallery();
});

// ─── RESIZE COLONNES VUE LISTE ──────────────────────────────
function initListColResize() {
  const table = galleryGrid.querySelector('.list-table');
  if (!table) return;
  const ths = [...table.querySelectorAll('thead th')];
  // Lire les largeurs calcées et les figer immédiatement
  const widths = ths.map(th => th.getBoundingClientRect().width);
  const totalW = widths.reduce((a, b) => a + b, 0);
  ths.forEach((th, i) => { th.style.width = widths[i] + 'px'; });
  table.style.width = totalW + 'px';

  table.querySelectorAll('.col-resize').forEach(handle => {
    handle.addEventListener('mousedown', e => {
      e.preventDefault();
      e.stopPropagation();
      const th = handle.parentElement;
      const colIdx = ths.indexOf(th);
      if (colIdx <= 0) return; // première colonne protégée
      const nextTh = ths[colIdx + 1];
      if (!nextTh) return;
      const startX = e.clientX;
      const startW = th.getBoundingClientRect().width;
      const nextStartW = nextTh.getBoundingClientRect().width;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      const onMove = ev => {
        const dx = ev.clientX - startX;
        const w = startW + dx;
        const nw = nextStartW - dx;
        if (w < 36 || nw < 36) return;
        th.style.width = w + 'px';
        nextTh.style.width = nw + 'px';
      };
      const onUp = () => {
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
      };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
  });
}

// ── Drag & drop pour réordonner les colonnes ──
function initListColDragDrop() {
  const table = galleryGrid.querySelector('.list-table');
  if (!table) return;
  const thead = table.querySelector('thead tr');
  let dragTh = null;

  thead.querySelectorAll('th[draggable="true"]').forEach(th => {
    th.addEventListener('dragstart', e => {
      dragTh = th;
      th.classList.add('col-dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', th.dataset.colKey);
    });
    th.addEventListener('dragend', () => {
      dragTh = null;
      th.classList.remove('col-dragging');
      thead.querySelectorAll('th').forEach(t => t.classList.remove('col-drag-over'));
    });
    th.addEventListener('dragover', e => {
      if (!dragTh || dragTh === th) return;
      // Ne pas permettre de dropper sur la colonne verrouillée (check)
      if (LIST_COL_DEFS[th.dataset.colKey]?.locked) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      thead.querySelectorAll('th').forEach(t => t.classList.remove('col-drag-over'));
      th.classList.add('col-drag-over');
    });
    th.addEventListener('dragleave', () => { th.classList.remove('col-drag-over'); });
    th.addEventListener('drop', e => {
      e.preventDefault();
      th.classList.remove('col-drag-over');
      if (!dragTh || dragTh === th) return;
      const fromKey = dragTh.dataset.colKey;
      const toKey = th.dataset.colKey;
      if (LIST_COL_DEFS[toKey]?.locked) return;
      const fromIdx = listColOrder.indexOf(fromKey);
      const toIdx = listColOrder.indexOf(toKey);
      if (fromIdx < 0 || toIdx < 0) return;
      listColOrder.splice(fromIdx, 1);
      listColOrder.splice(toIdx, 0, fromKey);
      saveColOrder();
      // Re-render la galerie
      renderGallery(lastRenderedRows || []);
    });
  });
}

// ─── CONFIG ────────────────────────────────────────────────
const SUPABASE_URL  = 'https://ywmmxtkdtusdqluxmczv.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3bW14dGtkdHVzZHFsdXhtY3p2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIwNTUwOTcsImV4cCI6MjA4NzYzMTA5N30.N1jEj9PrqR-S_K2bQ3biQ9EVddzaQOPMePRzNCwuKtU';
const BUCKET         = 'images';
const DELETED_BUCKET = 'deleted-images';
const TABLE          = 'images';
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
const uploadProgressWrap  = $('upload-progress-wrap');
const uploadProgressBar   = $('upload-progress-bar');
const uploadProgressLabel = $('upload-progress-label');

function setUploadProgress(done, total) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  uploadProgressBar.style.setProperty('--progress', pct + '%');
  const imgTotal = Math.round(total / 2);
  const imgDone  = done === 0 ? 0 : Math.ceil(done / 2);
  uploadProgressLabel.textContent = imgTotal > 0 ? `${imgDone} / ${imgTotal}` : '';
}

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
const lbNameError        = $('lb-name-error');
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

/** Compresse l'image en carré TARGET_PX × TARGET_PX en appliquant le crop choisi dans la prévisualisation */
function compressImage(file, cropInfo) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Impossible de lire l\'image')); };
    img.onload = () => {
      URL.revokeObjectURL(url);
      const c = document.createElement('canvas');
      c.width = c.height = TARGET_PX;
      const ctx = c.getContext('2d');
      const iw = img.naturalWidth, ih = img.naturalHeight;
      if (cropInfo && cropInfo.stretch) {
        // Mode déformé : toute l'image étirée dans le carré
        ctx.drawImage(img, 0, 0, iw, ih, 0, 0, TARGET_PX, TARGET_PX);
      } else {
        let srcX, srcY, srcSize;
        if (cropInfo) {
          srcSize = Math.round(cropInfo.SIZE / cropInfo.scale);
          srcX    = Math.round(-cropInfo.ox / cropInfo.scale);
          srcY    = Math.round(-cropInfo.oy / cropInfo.scale);
          srcX = Math.max(0, Math.min(iw - srcSize, srcX));
          srcY = Math.max(0, Math.min(ih - srcSize, srcY));
        } else {
          srcSize = Math.min(iw, ih);
          srcX = Math.round((iw - srcSize) / 2);
          srcY = Math.round((ih - srcSize) / 2);
        }
        ctx.drawImage(img, srcX, srcY, srcSize, srcSize, 0, 0, TARGET_PX, TARGET_PX);
      }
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

/** Initialise la prévisualisation draggable (cover+pan) avec toggle stretch au clic simple */
function initThumbDrag(wrapEl, imgEl, objectUrl, qEntry, SIZE) {
  imgEl.src = objectUrl;
  imgEl.onload = () => {
    const S = wrapEl.offsetWidth || SIZE;
    const iw = imgEl.naturalWidth, ih = imgEl.naturalHeight;
    const isSquare = iw === ih;

    // Image déjà carrée : pas de badge, pas de toggle
    if (isSquare) {
      imgEl.style.width  = S + 'px';
      imgEl.style.height = S + 'px';
      imgEl.style.left   = '0px';
      imgEl.style.top    = '0px';
      wrapEl.style.cursor = 'default';
      qEntry.cropInfo = { iw, ih, ox: 0, oy: 0, scale: S / iw, SIZE: S, stretch: false };
      return;
    }

    // Badge indicateur de mode
    const badge = document.createElement('span');
    badge.className = 'thumb-mode-badge';
    wrapEl.appendChild(badge);

    const scale = Math.max(S / iw, S / ih);
    const dw = Math.round(iw * scale);
    const dh = Math.round(ih * scale);
    let ox = Math.round((S - dw) / 2);
    let oy = Math.round((S - dh) / 2);
    const clamp = () => {
      ox = Math.min(0, Math.max(S - dw, ox));
      oy = Math.min(0, Math.max(S - dh, oy));
    };
    let stretch = false;

    const applyMode = () => {
      if (stretch) {
        imgEl.style.width  = S + 'px';
        imgEl.style.height = S + 'px';
        imgEl.style.left   = '0px';
        imgEl.style.top    = '0px';
        wrapEl.classList.add('thumb-stretch');
        badge.textContent = 'fit';
        badge.title = 'Mode déformé — cliquer pour recadrage';
        wrapEl.style.cursor = 'pointer';
        qEntry.cropInfo = { iw, ih, ox: 0, oy: 0, scale: S / Math.min(iw, ih), SIZE: S, stretch: true };
      } else {
        imgEl.style.width  = dw + 'px';
        imgEl.style.height = dh + 'px';
        imgEl.style.left   = ox + 'px';
        imgEl.style.top    = oy + 'px';
        wrapEl.classList.remove('thumb-stretch');
        badge.textContent = 'crop';
        badge.title = 'Mode recadrage — cliquer pour déformer';
        const canDrag = dw > S || dh > S;
        wrapEl.style.cursor = canDrag ? 'grab' : 'pointer';
        qEntry.cropInfo = { iw, ih, ox, oy, scale, SIZE: S, stretch: false };
      }
    };
    clamp(); applyMode();

    let mouseDown = false, moved = false, sx = 0, sy = 0, sox = 0, soy = 0;
    wrapEl.addEventListener('mousedown', e => {
      if (e.button !== 0) return;
      mouseDown = true; moved = false;
      sx = e.clientX; sy = e.clientY; sox = ox; soy = oy;
      if (!stretch) wrapEl.style.cursor = 'grabbing';
      e.preventDefault();
    });
    const onMove = e => {
      if (!mouseDown || stretch) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
      if (!moved) return;
      ox = sox + dx; oy = soy + dy;
      clamp();
      imgEl.style.left = ox + 'px'; imgEl.style.top = oy + 'px';
      qEntry.cropInfo.ox = ox; qEntry.cropInfo.oy = oy;
    };
    const onUp = () => {
      if (!mouseDown) return;
      mouseDown = false;
      if (!moved) {
        stretch = !stretch;
        applyMode();
      } else if (!stretch) {
        const canDrag = dw > S || dh > S;
        wrapEl.style.cursor = canDrag ? 'grab' : 'pointer';
      }
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);

    // Touch
    wrapEl.addEventListener('touchstart', e => {
      const t = e.touches[0];
      mouseDown = true; moved = false;
      sx = t.clientX; sy = t.clientY; sox = ox; soy = oy;
      e.preventDefault();
    }, { passive: false });
    wrapEl.addEventListener('touchmove', e => {
      if (!mouseDown || stretch) return;
      const t = e.touches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
      if (!moved) return;
      ox = sox + dx; oy = soy + dy;
      clamp();
      imgEl.style.left = ox + 'px'; imgEl.style.top = oy + 'px';
      qEntry.cropInfo.ox = ox; qEntry.cropInfo.oy = oy;
      e.preventDefault();
    }, { passive: false });
    wrapEl.addEventListener('touchend', () => {
      if (mouseDown && !moved) { stretch = !stretch; applyMode(); }
      mouseDown = false;
    });
  };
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

  function commitInput() {
    const val = input.value.trim();
    if (val) {
      if (!tags.includes(val)) {
        tags.push(val);
        renderChips();
      }
      input.value = '';
      return true; // un tag a été ajouté
    }
    return false;
  }

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitInput();
    } else if (e.key === 'Escape') {
      if (commitInput()) {
        // On a avalé l'Escape pour valider le texte — on empêche la fermeture du modal
        e.preventDefault();
        e.stopPropagation();
      }
      // Si l'input était vide, l'Escape se propage normalement (ferme le modal)
    } else if (e.key === 'Backspace' && !input.value && tags.length) {
      input.value = tags.pop();
      renderChips();
    }
  });

  // Blur (clic en dehors / Tab) → valide le texte en cours comme Enter
  input.addEventListener('blur', () => {
    commitInput();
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
  if (error) {
    const msg = error.code === '23505' ? 'catégorie déjà existante' : error.message;
    setMsg(hintsStatus, msg, 'err');
    return;
  }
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
let   lastSelectAction = 'select'; // 'select' | 'deselect'
let   wasDragging    = false;

// Quel panel est survolé par la souris ('gallery' | 'queue' | null)
let mouseOverPanel = null;
document.addEventListener('DOMContentLoaded', () => {
  const _gp = $('gallery-panel');
  const _up = $('upload-panel');
  if (_gp) {
    _gp.addEventListener('mouseenter', () => { mouseOverPanel = 'gallery'; });
    _gp.addEventListener('mouseleave', () => { if (mouseOverPanel === 'gallery') mouseOverPanel = null; });
  }
  if (_up) {
    _up.addEventListener('mouseenter', () => { mouseOverPanel = 'queue'; });
    _up.addEventListener('mouseleave', () => { if (mouseOverPanel === 'queue') mouseOverPanel = null; });
  }
});

function clearSelection() {
  selectedIds.clear();
  lastSelectedIdx = -1;
  lastSelectAction = 'select';
  galleryGrid.querySelectorAll('.gallery-card.selected').forEach(c => c.classList.remove('selected'));
  galleryGrid.querySelectorAll('.list-table tbody tr.selected').forEach(c => c.classList.remove('selected'));
  galleryGrid.querySelectorAll('.list-checkbox.checked').forEach(c => c.classList.remove('checked'));
  galleryPanel.classList.remove('select-mode');
  updateBulkBar();
}

function toggleCardSelection(id) {
  const card = galleryGrid.querySelector(`.gallery-card[data-id="${id}"]`)
            || galleryGrid.querySelector(`.list-table tbody tr[data-id="${id}"]`);
  if (!card) return;
  if (selectedIds.has(id)) {
    selectedIds.delete(id); card.classList.remove('selected');
    lastSelectAction = 'deselect';
  } else {
    selectedIds.add(id); card.classList.add('selected');
    lastSelectAction = 'select';
  }
  galleryPanel.classList.toggle('select-mode', selectedIds.size > 0);
  updateBulkBar();
}

function selectRange(toId) {
  const cards = listViewMode
    ? [...galleryGrid.querySelectorAll('.list-table tbody tr[data-id]')]
    : [...galleryGrid.querySelectorAll('.gallery-card')];
  const toIdx = cards.findIndex(c => c.dataset.id === toId);
  if (toIdx === -1) return;

  // Cohérence de direction : on ne fait la plage que si la cible va dans
  // le même sens que la tendance (ancrage). Sinon → toggle unique seulement.
  const targetSelected = selectedIds.has(toId);
  const sameDirection = (lastSelectAction === 'select' && !targetSelected)
                     || (lastSelectAction === 'deselect' && targetSelected);

  if (!sameDirection) {
    // Inversion de tendance : on toggle juste cette ligne
    if (targetSelected) { selectedIds.delete(toId); cards[toIdx].classList.remove('selected'); }
    else                { selectedIds.add(toId);    cards[toIdx].classList.add('selected'); }
    lastSelectAction = targetSelected ? 'deselect' : 'select';
    lastSelectedIdx = toIdx;
    galleryPanel.classList.toggle('select-mode', selectedIds.size > 0);
    updateBulkBar();
    return;
  }

  // Plage dans la direction de l'ancrage
  const from = lastSelectedIdx === -1 ? toIdx : lastSelectedIdx;
  const [lo, hi] = from < toIdx ? [from, toIdx] : [toIdx, from];
  const adding = lastSelectAction === 'select';
  cards.slice(lo, hi + 1).forEach(c => {
    if (adding) { selectedIds.add(c.dataset.id); c.classList.add('selected'); }
    else        { selectedIds.delete(c.dataset.id); c.classList.remove('selected'); }
  });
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

/**
 * Archive une liste de rows dans la table poubelle avant suppression.
 * Toutes les valeurs sont dénormalisées (noms en clair, pas d'UUIDs étrangers).
 * Retourne true si toutes les lignes ont bien été archivées.
 */
async function archiveToTrash(rows) {
  const records = rows.map(r => {
    // Résoudre le nom du contributeur en clair
    const contrib = allContributors.find(c => c.id === r.uploaded_by);
    const uploaderName = contrib ? contrib.name : (r.uploaded_by ? `(id: ${r.uploaded_by})` : null);

    // Résoudre les labels des catégories en clair
    const hintLabels = (r.hints || []).map(hid => {
      const h = allHints.find(x => x.id === hid);
      return h ? h.label : `(id: ${hid})`;
    });

    return {
      id:               r.id,
      filename:         r.filename,
      name:             r.name || null,
      url:              r.url || publicUrl(r.filename),
      active:           r.active ?? true,
      created_at:       r.created_at || null,
      aliases:          r.aliases || [],
      uploaded_by_name: uploaderName,
      hint_labels:      hintLabels,
      deleted_at:       new Date().toISOString(),
    };
  });

  const { error } = await db
    .from('deleted_images')
    .upsert(records, { onConflict: 'id', ignoreDuplicates: true });

  if (error) {
    console.error('[archiveToTrash] erreur insertion :', error.message);
    return false;
  }
  return true;
}

/**
 * Copie les fichiers du bucket images vers deleted-images (backup physique).
 * Ne bloque pas la suppression en cas d'échec — l'archive DB est déjà faite.
 */
async function copyFilesToDeletedBucket(filenames) {
  if (!filenames.length) return;
  const COPY_BATCH = 10;
  const errors = [];
  for (let i = 0; i < filenames.length; i += COPY_BATCH) {
    const batch = filenames.slice(i, i + COPY_BATCH);
    const results = await Promise.all(
      batch.map(filename => db.storage.from(BUCKET).copy(filename, filename, { destinationBucket: DELETED_BUCKET }))
    );
    results.forEach(({ error }, j) => {
      if (error) errors.push({ filename: batch[j], msg: error.message });
    });
  }
  if (errors.length) {
    console.warn('[copyToDeleted] échec partiel :', errors);
  }
}

async function bulkDeleteSelected() {
  const ids = [...selectedIds];
  if (!ids.length) return;
  const ok = confirm(`Supprimer ${ids.length} image${ids.length > 1 ? 's' : ''} ?`);
  if (!ok) return;
  bulkDeleteBtn.disabled = true;

  const rows = ids.map(id => allImages.find(r => r.id === id)).filter(Boolean);
  const filenames = rows.map(r => r.filename).filter(Boolean);

  // 1. Archive DB + copie storage en parallèle (indépendants)
  const [archived] = await Promise.all([
    archiveToTrash(rows),
    copyFilesToDeletedBucket(filenames),
  ]);
  if (!archived) {
    alert('Erreur : l\'archivage dans la corbeille a échoué. La suppression est annulée pour éviter toute perte de données.');
    bulkDeleteBtn.disabled = false;
    return;
  }

  // 2. Supprimer storage + DB en parallèle (indépendants)
  await Promise.all([
    filenames.length ? db.storage.from(BUCKET).remove(filenames) : Promise.resolve(),
    db.from(TABLE).delete().in('id', ids),
  ]);

  // 4. Mise à jour DOM + mémoire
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

// ─── DRAG-TO-SELECT (LASSO UNIFIÉ) ──────────────────────────────
// Le lasso peut démarrer n'importe où. Il se verrouille sur le panel
// (gallery ou queue) dont les items sont touchés en premier.
const lassoEl = document.createElement('div');
lassoEl.id = 'lasso';
document.body.appendChild(lassoEl);

let lassoActive      = false;
let lassoStartPageX  = 0, lassoStartPageY = 0;
let lassoMaxX        = 0, lassoMaxY       = 0;
let lassoCtrl        = false;
let lassoPreIds      = new Set();
let lassoPreQueueIds = new Set();
let isDragging       = false;
let lassoPanel       = null; // null | 'gallery' | 'queue' — verrouillé au 1er hit
let lassoClearDone   = false;
let lassoMouseClientY = 0; // position Y courante (viewport) pour l'auto-scroll

// ── Auto-scroll bord haut/bas pendant le lasso ──────────────────
const LASSO_SCROLL_ZONE = 80;  // px depuis le bord
const LASSO_SCROLL_MAX  = 18;  // px/frame max
(function lassoScrollLoop() {
  if (lassoActive && isDragging) {
    const vy  = lassoMouseClientY;
    const vh  = window.innerHeight;
    let speed = 0;
    if (vy < LASSO_SCROLL_ZONE)        speed = -LASSO_SCROLL_MAX * (1 - vy / LASSO_SCROLL_ZONE);
    else if (vy > vh - LASSO_SCROLL_ZONE) speed =  LASSO_SCROLL_MAX * (1 - (vh - vy) / LASSO_SCROLL_ZONE);
    if (speed !== 0) window.scrollBy(0, speed);
  }
  requestAnimationFrame(lassoScrollLoop);
})();

document.addEventListener('mousedown', e => {
  if (e.button !== 0) return;
  if (!lightbox.classList.contains('hidden')) return;
  if (e.target.closest('#lightbox')) return;
  if (e.target.closest('#hints-panel')) return;
  if (e.target.closest('#filter-panel')) return;
  if (e.target.closest('.col-resize')) return;
  if (e.target.closest('.list-table thead')) return;
  if (e.target.closest('.queue-thumb-wrap')) return;
  if (e.target.closest('.queue-remove')) return;
  if (e.target.closest('.queue-aliases-field')) return;
  if (e.target.closest('.queue-hints-field')) return;
  const tag = e.target.tagName;
  if (['INPUT','TEXTAREA','SELECT','BUTTON','A','LABEL'].includes(tag)) return;
  lassoStartPageX  = e.pageX;
  lassoStartPageY  = e.pageY;
  lassoMaxX        = document.documentElement.scrollWidth;
  lassoMaxY        = document.documentElement.scrollHeight;
  lassoCtrl        = e.ctrlKey || e.metaKey;
  lassoPreIds      = new Set(selectedIds);
  lassoPreQueueIds = new Set(selectedQueueIds);
  lassoActive      = true;
  isDragging       = false;
  lassoPanel       = null;
  lassoClearDone   = false;
});

document.addEventListener('mousemove', e => {
  if (!lassoActive) return;
  lassoMouseClientY = e.clientY; // mise à jour pour l'auto-scroll
  const cx = Math.max(0, Math.min(e.pageX, lassoMaxX));
  const cy = Math.max(0, Math.min(e.pageY, lassoMaxY));
  const dx = cx - lassoStartPageX, dy = cy - lassoStartPageY;
  if (!isDragging && Math.hypot(dx, dy) < 6) return;

  if (!isDragging) {
    document.body.classList.add('lasso-dragging');
  }
  isDragging = true;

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

  // ── Verrouillage sur le panel dont les items sont touchés en premier ──
  if (!lassoPanel) {
    const galleryItems = listViewMode
      ? galleryGrid.querySelectorAll('.list-table tbody tr[data-id]')
      : galleryGrid.querySelectorAll('.gallery-card');
    let hasGalleryHit = false;
    galleryItems.forEach(card => {
      if (hasGalleryHit) return;
      const r = card.getBoundingClientRect();
      if ((r.left + sx) < px2 && (r.right + sx) > px1 && (r.top + sy) < py2 && (r.bottom + sy) > py1)
        hasGalleryHit = true;
    });
    let hasQueueHit = false;
    if (queueList) queueList.querySelectorAll('.queue-item').forEach(item => {
      if (hasQueueHit) return;
      const r = item.getBoundingClientRect();
      if ((r.left + sx) < px2 && (r.right + sx) > px1 && (r.top + sy) < py2 && (r.bottom + sy) > py1)
        hasQueueHit = true;
    });
    if (hasGalleryHit) lassoPanel = 'gallery';
    else if (hasQueueHit) lassoPanel = 'queue';
  }

  // ── Effacement initial au verrouillage (mode remplacement uniquement) ──
  if (lassoPanel && !lassoClearDone && !lassoCtrl) {
    if (lassoPanel === 'gallery') {
      galleryGrid.querySelectorAll('.gallery-card.selected').forEach(c => c.classList.remove('selected'));
      galleryGrid.querySelectorAll('.list-table tbody tr.selected').forEach(c => c.classList.remove('selected'));
      galleryGrid.querySelectorAll('.list-checkbox.checked').forEach(c => c.classList.remove('checked'));
      selectedIds.clear();
    } else {
      queueList.querySelectorAll('.queue-item.selected').forEach(el => el.classList.remove('selected'));
      selectedQueueIds.clear();
    }
    lassoClearDone = true;
  }

  // ── Sélection des items du panel verrouillé ──────────────────────────
  if (lassoPanel === 'gallery') {
    const items = listViewMode
      ? galleryGrid.querySelectorAll('.list-table tbody tr[data-id]')
      : galleryGrid.querySelectorAll('.gallery-card');
    items.forEach((card, idx) => {
      const r   = card.getBoundingClientRect();
      const gx1 = r.left + sx, gy1 = r.top + sy, gx2 = r.right + sx, gy2 = r.bottom + sy;
      const hit = gx1 < px2 && gx2 > px1 && gy1 < py2 && gy2 > py1;
      const id  = card.dataset.id;
      if (lassoCtrl) {
        const preSelected = lassoPreIds.has(id);
        if (hit && !selectedIds.has(id)) {
          selectedIds.add(id); card.classList.add('selected'); lastSelectedIdx = idx; changed = true;
        } else if (!hit && !preSelected && selectedIds.has(id)) {
          selectedIds.delete(id); card.classList.remove('selected'); changed = true;
        } else if (!hit && preSelected && !selectedIds.has(id)) {
          selectedIds.add(id); card.classList.add('selected'); changed = true;
        }
      } else {
        if (hit && !selectedIds.has(id)) {
          selectedIds.add(id); card.classList.add('selected'); lastSelectedIdx = idx; changed = true;
        } else if (!hit && selectedIds.has(id)) {
          selectedIds.delete(id); card.classList.remove('selected'); changed = true;
        }
      }
    });
    if (changed) {
      galleryPanel.classList.toggle('select-mode', selectedIds.size > 0);
      if (listViewMode) {
        items.forEach(tr => {
          const cb = tr.querySelector('.list-checkbox');
          if (cb) cb.classList.toggle('checked', selectedIds.has(tr.dataset.id));
        });
      }
    }
  } else if (lassoPanel === 'queue') {
    queueList.querySelectorAll('.queue-item').forEach((item, idx) => {
      const r   = item.getBoundingClientRect();
      const ix1 = r.left + sx, iy1 = r.top + sy, ix2 = r.right + sx, iy2 = r.bottom + sy;
      const hit = ix1 < px2 && ix2 > px1 && iy1 < py2 && iy2 > py1;
      const id  = item.dataset.qid;
      if (lassoCtrl) {
        const pre = lassoPreQueueIds.has(id);
        if (hit && !selectedQueueIds.has(id)) {
          selectedQueueIds.add(id); item.classList.add('selected'); lastSelectedQueueIdx = idx; changed = true;
        } else if (!hit && !pre && selectedQueueIds.has(id)) {
          selectedQueueIds.delete(id); item.classList.remove('selected'); changed = true;
        } else if (!hit && pre && !selectedQueueIds.has(id)) {
          selectedQueueIds.add(id); item.classList.add('selected'); changed = true;
        }
      } else {
        if (hit && !selectedQueueIds.has(id)) {
          selectedQueueIds.add(id); item.classList.add('selected'); lastSelectedQueueIdx = idx; changed = true;
        } else if (!hit && selectedQueueIds.has(id)) {
          selectedQueueIds.delete(id); item.classList.remove('selected'); changed = true;
        }
      }
    });
    if (changed) updateQueueBulkBar();
  }
});

document.addEventListener('mouseup', () => {
  if (!lassoActive) return;
  document.body.classList.remove('lasso-dragging');
  lassoActive = false;
  lassoEl.classList.remove('active');
  if (!isDragging) { lassoPanel = null; lassoClearDone = false; return; }
  if (lassoPanel === 'gallery') {
    wasDragging = true;
    galleryPanel.classList.toggle('select-mode', selectedIds.size > 0);
    updateBulkBar();
  } else if (lassoPanel === 'queue') {
    queueWasDragging = true;
    updateQueueBulkBar();
  }
  isDragging       = false;
  lassoPreIds      = new Set();
  lassoPreQueueIds = new Set();
  lassoPanel       = null;
  lassoClearDone   = false;
});

// Ctrl+A → sélectionner toutes les images
// Delete/Backspace → supprimer la sélection (uniquement hors lightbox et hors champ texte)
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  // Delete / Suppr → supprimer les images sélectionnées (mode grille ou liste, lightbox fermée)
  if (e.key === 'Delete') {
    if (!lightbox.classList.contains('hidden')) return; // lightbox ouverte → on ignore
    if (!selectedIds.size) return;
    e.preventDefault();
    bulkDeleteSelected();
    return;
  }

  if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
    if (mouseOverPanel !== 'gallery') return;
    if (!allImages.length) return;
    e.preventDefault();
    if (listViewMode) {
      const rows = [...galleryGrid.querySelectorAll('.list-table tbody tr[data-id]')];
      rows.forEach((tr, idx) => {
        selectedIds.add(tr.dataset.id);
        tr.classList.add('selected');
        tr.querySelector('.list-checkbox')?.classList.add('checked');
        lastSelectedIdx = idx;
      });
    } else {
      galleryGrid.querySelectorAll('.gallery-card').forEach((card, idx) => {
        selectedIds.add(card.dataset.id);
        card.classList.add('selected');
        lastSelectedIdx = idx;
      });
    }
    galleryPanel.classList.toggle('select-mode', selectedIds.size > 0);
    lastSelectAction = 'select';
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

  // Mémorise les lignes après filtres actifs (hors texte libre) pour les suggestions
  filteredBaseRows = [...rows];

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
    ...allHints.map(h => `<button class="filter-chip filter-chip-cat${filterHintsSet.has(h.id) ? ' active' : ''}" data-id="${esc(h.id)}">${esc(h.label)}</button>`),
    `<button class="filter-chip filter-chip-cat filter-chip-special${filterHintsSet.has('__none__') ? ' active' : ''}" data-id="__none__">sans catégorie</button>`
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

// Sous-ensemble d'images après filtres actifs (contrib/catégorie/statut), avant texte libre
// Mis à jour par applyFilters() — sert de base aux suggestions de recherche
let filteredBaseRows = [];

function buildSuggestions(q) {
  if (!q || q.length < 2) return { filtered: [], extra: [] };
  const MAX = 8;
  const ql = q.toLowerCase();

  // Retourne la première raison pour laquelle l'image correspond à la requête.
  function matchRow(r) {
    if ((r.name || '').toLowerCase().includes(ql))
      return { matchType: 'name', matchLabel: (r.aliases && r.aliases[0]) || null };
    const alias = (r.aliases || []).find(a => a.toLowerCase().includes(ql));
    if (alias) return { matchType: 'alias', matchLabel: alias };
    const matchedHint = (r.hints || [])
      .map(hid => allHints.find(x => x.id === hid))
      .find(h => h && h.label.toLowerCase().includes(ql));
    if (matchedHint) return { matchType: 'cat', matchLabel: matchedHint.label };
    const contrib = allContributors.find(c => c.id === r.uploaded_by);
    if (contrib && contrib.name.toLowerCase().includes(ql))
      return { matchType: 'author', matchLabel: contrib.name };
    if ((r.filename || '').toLowerCase().includes(ql))
      return { matchType: 'file', matchLabel: r.filename };
    if (r.created_at) {
      const dateLong  = new Date(r.created_at).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      const dateShort = new Date(r.created_at).toLocaleDateString('fr-FR');
      if (dateLong.toLowerCase().includes(ql) || dateShort.includes(ql))
        return { matchType: 'date', matchLabel: dateShort };
    }
    return null;
  }

  function collectFromRows(rows, excludeIds) {
    const seen = new Set(excludeIds);
    const results = [];
    for (const r of rows) {
      if (seen.has(r.id)) continue;
      const match = matchRow(r);
      if (!match) continue;
      seen.add(r.id);
      results.push({ id: r.id, name: r.name || r.filename || '—', ...match });
      if (results.length >= MAX) break;
    }
    return { results, seen };
  }

  const base = filteredBaseRows.length ? filteredBaseRows : allImages;
  const { results: filtered, seen: usedIds } = collectFromRows(base, []);

  // Groupe « dans toute la base » — toujours calculé
  const baseIds = new Set(base.map(r => r.id));
  const outsideRows = allImages.filter(r => !baseIds.has(r.id));
  const { results: extra } = collectFromRows(outsideRows, usedIds);

  return { filtered, extra };
}

function showSuggestions({ filtered, extra }) {
  if (!searchSuggestEl) return;
  if (!filtered.length && !extra.length) { searchSuggestEl.classList.add('hidden'); return; }

  function matchBadge(type, label) {
    if (!label) return '';
    switch (type) {
      case 'name':   return `<span class="suggest-badge suggest-badge-alias">${esc(label)}</span>`;
      case 'cat':    return `<span class="suggest-badge suggest-badge-cat">${esc(label)}</span>`;
      case 'alias':  return `<span class="suggest-badge suggest-badge-alias">${esc(label)}</span>`;
      case 'author': return `<span class="suggest-badge suggest-badge-author">${esc(label)}</span>`;
      case 'file':   return `<span class="suggest-badge suggest-badge-file">${esc(label)}</span>`;
      case 'date':   return `<span class="suggest-badge suggest-badge-date">${esc(label)}</span>`;
      default:       return '';
    }
  }

  // searchValue = ce qu'on met dans le champ : le label du match (alias, cat…) ou le nom si c'est le nom qui matche
  const searchValue = item => item.matchType === 'name' ? item.name : (item.matchLabel || item.name);

  const itemHtml = (item, isExtra) =>
    `<div class="search-suggestion" data-search-value="${esc(searchValue(item))}" data-row-id="${esc(item.id)}" data-is-extra="${isExtra ? '1' : ''}">
      <span class="suggestion-name">${esc(item.name)}</span>
      ${matchBadge(item.matchType, item.matchLabel)}
    </div>`;

  let html = filtered.map(item => itemHtml(item, false)).join('');
  if (extra.length) {
    html += `<div class="suggest-sep">masquée par les filtres</div>`;
    html += extra.map(item => itemHtml(item, true)).join('');
  }

  searchSuggestEl.innerHTML = html;
  searchSuggestEl.classList.remove('hidden');
  searchSuggestEl.querySelectorAll('.search-suggestion').forEach(el => {
    el.addEventListener('mousedown', e => {
      e.preventDefault();
      const val     = el.dataset.searchValue;
      const isExtra = el.dataset.isExtra === '1';

      // Si l'item vient d'un groupe hors filtres actifs → adapter les filtres aux métadonnées de l'image
      if (isExtra) {
        const rowId = el.dataset.rowId;
        const row   = allImages.find(r => r.id === rowId);
        if (row) {
          // Filtre auteur : sélectionner uniquement l'auteur de cette image (ou "inconnu")
          filterContribs.clear();
          filterContribs.add(row.uploaded_by || '__unknown__');

          // Filtre catégories : sélectionner toutes les catégories de cette image (ou "sans catégorie")
          filterHintsSet.clear();
          if (row.hints && row.hints.length > 0) {
            row.hints.forEach(hid => filterHintsSet.add(hid));
          } else {
            filterHintsSet.add('__none__');
          }

          // Filtre statut : sélectionner uniquement le statut de cette image
          filterStatus.clear();
          filterStatus.add(row.active ? '__active__' : '__inactive__');
        } else {
          // Image introuvable (cas rare) → on efface tout
          filterContribs.clear();
          filterHintsSet.clear();
          filterStatus.clear();
        }
        renderFilterContributors();
        renderFilterHints();
        renderFilterStatus();
      }

      filterSearchEl.value = val;
      searchQuery = val;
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
    // En mode grille : gallery-detail-mode (tags visibles sur les cartes)
    // En mode liste  : re-rendre (structure tbody différente selon detailMode)
    if (listViewMode) {
      galleryGrid.classList.toggle('list-seps-hidden', !detailMode);
      renderGallery(lastRenderedRows);
    } else {
      galleryGrid.classList.toggle('gallery-detail-mode', detailMode);
    }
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
    if (listViewMode) {
      // Passage en liste : gallery-detail-mode ne s'applique plus (texte wrap est permanent)
      galleryGrid.classList.remove('gallery-detail-mode');
      // Séparateurs : visibles si detailMode est actif
      galleryGrid.classList.toggle('list-seps-hidden', !detailMode);
    } else {
      // Retour en grille : retire list-seps-hidden, rétablit gallery-detail-mode si actif
      galleryGrid.classList.remove('list-seps-hidden');
      galleryGrid.classList.toggle('gallery-detail-mode', detailMode);
    }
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
  const key = `${level}:${label}`;
  // Bouton toggle uniquement sur les niveaux 0-2 (statut/cat/auteur) — pas sur les dates (niveau 3)
  const toggle = level < 3
    ? `<button class="sep-toggle" title="Réduire / développer">▼</button>`
    : '';
  return `<div class="gallery-sep gallery-sep-l${level}${cls}" style="margin-left:${ml}px" data-sep-key="${esc(key)}">${toggle}<span class="gallery-sep-label">${esc(label)}</span></div>`;
}

// ─── HELPERS RENDU VUE LISTE ─────────────────────────────────
const LIST_COL_DEFS = {
  check:   { label: '',              width: 32,  locked: true },
  name:    { label: 'Nom',           width: 180 },
  aliases: { label: 'Réponse sec.',     width: 140 },
  cats:    { label: 'Catégories',    width: 140 },
  file:    { label: 'Fichier',       width: 140 },
  author:  { label: 'Auteur',        width: 100 },
  date:    { label: 'Date',          width: 120 },
  status:  { label: 'St.',           width: 32  },
  link:    { label: 'Lien',          width: 45  },
};
const LIST_COL_DEFAULT_ORDER = ['check','name','aliases','cats','file','author','date','status','link'];
// Largeurs minimales par colonne lors du redimensionnement manuel (drag) — configurez ici vos planchers
const LIST_COL_MINS = {
  check:   32,
  name:    70,
  aliases: 55,
  cats:    55,
  file:    70,
  author:  50,
  date:    88,
  status:  32,
  link:    32,
};
// Toujours utiliser l'ordre fixe (drag & drop supprimé)
localStorage.removeItem('gw_list_col_order');
const listColOrder = [...LIST_COL_DEFAULT_ORDER];
function saveColOrder() {}
function getListCols() { return listColOrder.map(k => ({ key: k, ...LIST_COL_DEFS[k] })); }

// Tri de colonnes en mode liste
const LIST_SORTABLE_COLS = new Set(['name', 'aliases', 'cats', 'file', 'author', 'date', 'status']);
let listSortCol = null;   // clé de colonne triée, ou null
let listSortDir = 1;      // 1 = asc, -1 = desc

function renderListCell(key, row, extra) {
  switch (key) {
    case 'check':   return `<td class="list-cell-check"><span class="list-checkbox${extra.isSel ? ' checked' : ''}" data-id="${row.id}"></span></td>`;
    case 'name':    return `<td class="list-cell-name">${esc(row.name || '—')}</td>`;
    case 'aliases': {
      const aliasHtml = (row.aliases || []).map(a => `<span class="list-alias-tag">${esc(a)}</span>`).join('');
      return `<td class="list-cell-aliases">${aliasHtml || '—'}</td>`;
    }
    case 'cats':    return `<td class="list-cell-cats">${extra.hintsHtml || '—'}</td>`;
    case 'file':    return `<td class="list-cell-file">${esc(row.filename)}</td>`;
    case 'author':  return `<td>${extra.contribName}</td>`;
    case 'date':    return `<td>${extra.dateStr}</td>`;
    case 'status':  return `<td class="list-cell-status">${row.active ? '<span class="list-status-on">●</span>' : '<span class="list-status-off">○</span>'}</td>`;
    case 'link':    return `<td class="list-cell-link"><a href="${esc(extra.url)}" target="_blank" title="Ouvrir l'image">⧉</a></td>`;
    default:        return '<td></td>';
  }
}

function renderListRow(row, hidden = false) {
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
  return `<tr class="${row.active ? '' : 'inactive'}${isSel ? ' selected' : ''}" data-id="${row.id}"${hidden ? ' style="display:none"' : ''}>${cols}</tr>`;
}
function listRowsHtml(rows) { return rows.map(r => renderListRow(r, listLastSepHidden)).join(''); }

// Slots hiérarchiques — taille et ordre calculés dynamiquement dans renderGallery
let listSepSlots = [];
let listSepTypes = []; // ex: ['status','cat','author','date'] selon filtres actifs
let listLastSepHidden = false; // true si le dernier séparateur flushed est collapsed → pré-cache les lignes
function listSepPush(slot, label, cls) { if (slot >= 0) listSepSlots[slot] = { label, cls }; }
function listSepFlush(colSpan) {
  if (!listSepSlots.length || listSepSlots.every(s => s === null)) return '';
  // Déterminer le niveau primaire (slot le plus à gauche non null) pour le toggle
  const primaryIdx  = listSepSlots.findIndex(s => s !== null);
  const primaryType = listSepTypes[primaryIdx] || '';
  const isCollapsible = primaryType && primaryType !== 'date';
  const sepKey  = isCollapsible ? `${primaryType}:${listSepSlots[primaryIdx].label}` : '';
  const isHidden = isCollapsible && collapsedListSeps.has(sepKey);
  const toggle  = isCollapsible
    ? `<button class="sep-toggle${isHidden ? ' is-collapsed' : ''}" title="Réduire / développer">▼</button>`
    : '';
  const inner = listSepSlots.map((s, i) => {
    const lv = listSepTypes[i] || '';
    return s
      ? `<span class="list-sep-slot list-sep-lv-${lv} ${s.cls}">${esc(s.label)}</span>`
      : `<span class="list-sep-slot list-sep-lv-${lv} list-sep-slot-empty"></span>`;
  }).join('');
  listSepSlots = new Array(listSepTypes.length).fill(null);
  const dataAttrs = isCollapsible ? ` data-sep-key="${esc(sepKey)}" data-sep-level="${primaryIdx}"` : '';
  listLastSepHidden = isHidden;
  return `<tr class="list-sep-row"${dataAttrs}><td colspan="${colSpan}"><div class="list-sep-inner">${toggle}${inner}</div></td></tr>`;
}

// Après injection du HTML : aligne chaque type de slot sur le label le plus large
// Utilise un probe hors-écran pour ne jamais toucher les largeurs en live (évite le layout shift)
function fitListSepSlots() {
  const probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;top:-9999px;left:-9999px;' +
    'font-family:"Courier New",Courier,monospace;font-size:9px;font-weight:600;' +
    'letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;padding:0 10px;line-height:1;';
  document.body.appendChild(probe);
  ['status', 'cat', 'author'].forEach(type => {
    const slots = [...galleryGrid.querySelectorAll(`.list-sep-lv-${type}`)];
    if (!slots.length) return;
    let maxW = 0;
    slots.forEach(s => {
      probe.textContent = s.textContent;
      const w = probe.getBoundingClientRect().width;
      if (w > maxW) maxW = w;
    });
    slots.forEach(s => { s.style.width = maxW + 'px'; });
  });
  document.body.removeChild(probe);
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

// ─── SÉPARATEURS REPLIABLES (liste) ─────────────────────────
const collapsedListSeps = new Set();

function applyListCollapsedState() {
  const tbody = galleryGrid.querySelector('.list-table tbody');
  if (!tbody) return;
  const rows = [...tbody.rows];
  // 1. Tout afficher + sync flèches
  rows.forEach(tr => { tr.style.display = ''; });
  rows.forEach(tr => {
    const key = tr.dataset.sepKey;
    if (!key) return;
    const btn = tr.querySelector('.sep-toggle');
    if (btn) btn.classList.toggle('is-collapsed', collapsedListSeps.has(key));
  });
  // 2. Masquer les enfants des séparateurs repliés
  rows.forEach((tr, i) => {
    const key = tr.dataset.sepKey;
    if (!key || !collapsedListSeps.has(key)) return;
    const level = parseInt(tr.dataset.sepLevel ?? '0');
    for (let j = i + 1; j < rows.length; j++) {
      const sib = rows[j];
      if (sib.dataset.sepKey && parseInt(sib.dataset.sepLevel ?? '0') <= level) break;
      sib.style.display = 'none';
    }
  });
}

function initListSepToggles() {
  applyListCollapsedState();
  const tbody = galleryGrid.querySelector('.list-table tbody');
  if (!tbody) return;
  const allRows = [...tbody.rows];
  allRows.forEach((tr, i) => {
    const key = tr.dataset.sepKey;
    if (!key) return;
    const btn = tr.querySelector('.sep-toggle');
    if (!btn) return;
    tr.addEventListener('click', e => {
      const collapsing = !collapsedListSeps.has(key);
      const level = parseInt(tr.dataset.sepLevel ?? '0');
      // Collecter les lignes enfants visibles
      const children = [];
      for (let j = i + 1; j < allRows.length; j++) {
        const sib = allRows[j];
        if (sib.dataset.sepKey && parseInt(sib.dataset.sepLevel ?? '0') <= level) break;
        if (sib.style.display !== 'none') children.push(sib);
      }
      if (collapsing) {
        btn.classList.add('is-collapsed');
        if (!children.length) { collapsedListSeps.add(key); return; }
        let done = 0;
        children.forEach(c => {
          c.classList.remove('list-row-anim-show');
          c.classList.add('list-row-anim-hide');
          c.addEventListener('animationend', function onEnd() {
            c.removeEventListener('animationend', onEnd);
            c.classList.remove('list-row-anim-hide');
            done++;
            if (done === children.length) { collapsedListSeps.add(key); applyListCollapsedState(); }
          }, { once: true });
        });
      } else {
        collapsedListSeps.delete(key);
        applyListCollapsedState();
        // Récupérer les lignes maintenant visibles et les animer
        const toShow = [];
        for (let j = i + 1; j < allRows.length; j++) {
          const sib = allRows[j];
          if (sib.dataset.sepKey && parseInt(sib.dataset.sepLevel ?? '0') <= level) break;
          if (sib.style.display !== 'none') toShow.push(sib);
        }
        toShow.forEach(c => {
          c.classList.remove('list-row-anim-hide');
          c.classList.add('list-row-anim-show');
          c.addEventListener('animationend', function onEnd() {
            c.removeEventListener('animationend', onEnd);
            c.classList.remove('list-row-anim-show');
          }, { once: true });
        });
      }
    });
  });
}

// ─── SÉPARATEURS REPLIABLES (grille) ────────────────────────
// Mémorise les clés des séparateurs fermés — persiste entre les re-renders
const collapsedSeps = new Set();

function _getSepLevel(el) {
  const cls = [...el.classList].find(c => /^gallery-sep-l\d+$/.test(c));
  return cls ? parseInt(cls.replace('gallery-sep-l', '')) : 0;
}

// Retourne les enfants directs d'un séparateur (jusqu'au prochain sep de même niveau ou supérieur)
function _getSepChildren(sepEl) {
  const level  = _getSepLevel(sepEl);
  const all    = [...galleryGrid.children];
  const start  = all.indexOf(sepEl) + 1;
  const result = [];
  for (let j = start; j < all.length; j++) {
    const sib = all[j];
    if (sib.classList.contains('gallery-sep') && _getSepLevel(sib) <= level) break;
    result.push(sib);
  }
  return result;
}

// Applique l'état replié/déployé à partir de collapsedSeps (sans animation — render initial).
function applyCollapsedState() {
  if (listViewMode) return;
  const scrollY = window.scrollY;
  const children = [...galleryGrid.children];
  children.forEach(el => { el.style.display = ''; });
  children.forEach((el, i) => {
    if (!el.classList.contains('gallery-sep')) return;
    const key = el.dataset.sepKey;
    if (!key) return;
    const level = _getSepLevel(el);
    const btn   = el.querySelector('.sep-toggle');
    const collapsed = collapsedSeps.has(key);
    if (btn) btn.classList.toggle('is-collapsed', collapsed);
    if (!collapsed) return;
    for (let j = i + 1; j < children.length; j++) {
      const sib = children[j];
      if (sib.classList.contains('gallery-sep') && _getSepLevel(sib) <= level) break;
      sib.style.display = 'none';
    }
  });
  window.scrollTo({ top: scrollY, behavior: 'instant' });
}

function initSepToggles() {
  applyCollapsedState(); // état initial sans animation
  galleryGrid.querySelectorAll('.gallery-sep[data-sep-key]').forEach(el => {
    const btn = el.querySelector('.sep-toggle');
    if (!btn) return; // niveau 3 (dates) : pas de bouton
    el.addEventListener('click', e => {
      if (e.target.closest('.gallery-sep-label')) return;
      const key = el.dataset.sepKey;
      const collapsing = !collapsedSeps.has(key);

      if (collapsing) {
        btn.classList.add('is-collapsed'); // feedback immédiat
        const toHide = _getSepChildren(el).filter(c => c.style.display !== 'none');
        if (!toHide.length) { collapsedSeps.add(key); return; }
        let done = 0;
        toHide.forEach(c => {
          c.classList.remove('sep-anim-show');
          c.classList.add('sep-anim-hide');
          c.addEventListener('animationend', function onEnd() {
            c.removeEventListener('animationend', onEnd);
            c.classList.remove('sep-anim-hide');
            done++;
            if (done === toHide.length) { collapsedSeps.add(key); applyCollapsedState(); }
          }, { once: true });
        });
      } else {
        // Expand : appliquer l'état d'abord (affiche les bons items), puis animer
        collapsedSeps.delete(key);
        applyCollapsedState();
        const toShow = _getSepChildren(el).filter(c => c.style.display !== 'none');
        toShow.forEach(c => {
          c.classList.remove('sep-anim-hide');
          c.classList.add('sep-anim-show');
          c.addEventListener('animationend', function onEnd() {
            c.removeEventListener('animationend', onEnd);
            c.classList.remove('sep-anim-show');
          }, { once: true });
        });
      }
    });
  });
}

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
      const resizeHandle = (i > 0 && i < cols.length - 1) ? `<span class="col-resize" data-col="${i}"></span>` : '';
      const sortable = LIST_SORTABLE_COLS.has(c.key);
      const isActive = listSortCol === c.key;
      const sortIcon = sortable ? `<span class="col-sort-icon${isActive ? (listSortDir === 1 ? ' is-asc' : ' is-desc') : ''}"></span>` : '';
      return `<th style="width:${c.width}px" data-col-key="${c.key}"${sortable ? ' data-sortable' : ''}>${c.label}${sortIcon}${resizeHandle}</th>`;
    }).join('') + '</tr></thead>';

    // Flatten rows avec séparateurs inline
    let tbody = '';
    // Calcul dynamique des slots selon filtres actifs
    listSepTypes = [];
    if (hasStatusFilter)  listSepTypes.push('status');
    if (hasHintFilter)    listSepTypes.push('cat');
    if (hasContribFilter) listSepTypes.push('author');
    listSepTypes.push('date');
    listSepSlots = new Array(listSepTypes.length).fill(null);
    const slotStatus = listSepTypes.indexOf('status');
    const slotCat    = listSepTypes.indexOf('cat');
    const slotAuthor = listSepTypes.indexOf('author');
    const slotDate   = listSepTypes.indexOf('date');

    // Tri par colonne (indépendant du tri global sortMode)
    const baseRows = listSortCol ? [...rows].sort((a, b) => {
      let va, vb;
      switch (listSortCol) {
        case 'name':    va = (a.name || '').toLowerCase(); vb = (b.name || '').toLowerCase(); break;
        case 'aliases': va = (a.aliases || []).join(',').toLowerCase(); vb = (b.aliases || []).join(',').toLowerCase(); break;
        case 'cats':    va = (a.hints || []).map(hid => allHints.find(x => x.id === hid)?.label || '').join(',').toLowerCase(); vb = (b.hints || []).map(hid => allHints.find(x => x.id === hid)?.label || '').join(',').toLowerCase(); break;
        case 'file':    va = (a.filename || '').toLowerCase(); vb = (b.filename || '').toLowerCase(); break;
        case 'author':  va = (allContributors.find(c => c.id === a.uploaded_by)?.name || '').toLowerCase(); vb = (allContributors.find(c => c.id === b.uploaded_by)?.name || '').toLowerCase(); break;
        case 'date':    va = a.created_at || ''; vb = b.created_at || ''; break;
        case 'status':  va = a.active ? 1 : 0; vb = b.active ? 1 : 0; break;
        default: return 0;
      }
      return va < vb ? -listSortDir : va > vb ? listSortDir : 0;
    }) : rows;

    if (!detailMode) {
      // ── Mode simple : liste plate triée par date (ou par colonne si tri actif) ──
      // Ignore tous les filtres de groupement (statut/catégorie/auteur)
      tbody = baseRows.map(renderListRow).join('');
    } else {
      // ── Mode détail : groupement hiérarchique avec séparateurs ──
      // Calcul dynamique des slots selon filtres actifs
      listSepTypes = [];
      if (hasStatusFilter)  listSepTypes.push('status');
      if (hasHintFilter)    listSepTypes.push('cat');
      if (hasContribFilter) listSepTypes.push('author');
      listSepTypes.push('date');
      listSepSlots = new Array(listSepTypes.length).fill(null);
      const slotStatus = listSepTypes.indexOf('status');
      const slotCat    = listSepTypes.indexOf('cat');
      const slotAuthor = listSepTypes.indexOf('author');
      const slotDate   = listSepTypes.indexOf('date');

      function listBuildRows(subRows) {
        let out = '';
        if (hasHintFilter) {
          for (const hid of filterHintsSet) {
            const groupRows = hid === '__none__'
              ? subRows.filter(r => !r.hints || r.hints.length === 0)
              : subRows.filter(r => (r.hints || []).includes(hid));
            if (!groupRows.length) continue;
            const hint = hid === '__none__' ? null : allHints.find(x => x.id === hid);
            listSepPush(slotCat, hint ? hint.label : 'Sans catégorie', 'sep-cat');
            if (hasContribFilter) {
              for (const cid of filterContribs) {
                const sub = cid === '__unknown__' ? groupRows.filter(r => !r.uploaded_by) : groupRows.filter(r => r.uploaded_by === cid);
                if (!sub.length) continue;
                const c = cid === '__unknown__' ? null : allContributors.find(x => x.id === cid);
                listSepPush(slotAuthor, c ? c.name : '? inconnu', 'sep-author');
                if (isByDate) { out += listBuildByDate(sub); }
                else { out += listSepFlush(colSpan) + listRowsHtml(sub); }
              }
            } else if (isByDate) {
              out += listBuildByDate(groupRows);
            } else {
              out += listSepFlush(colSpan) + listRowsHtml(groupRows);
            }
          }
        } else if (hasContribFilter) {
          for (const cid of filterContribs) {
            const groupRows = cid === '__unknown__' ? subRows.filter(r => !r.uploaded_by) : subRows.filter(r => r.uploaded_by === cid);
            if (!groupRows.length) continue;
            const c = cid === '__unknown__' ? null : allContributors.find(x => x.id === cid);
            listSepPush(slotAuthor, c ? c.name : '? inconnu', 'sep-author');
            if (isByDate) { out += listBuildByDate(groupRows); }
            else { out += listSepFlush(colSpan) + listRowsHtml(groupRows); }
          }
        } else if (isByDate) {
          out += listBuildByDate(subRows);
        } else {
          out += listSepFlush(colSpan) + listRowsHtml(subRows);
        }
        return out;
      }

      function listBuildByDate(dateRows) {
        let out = ''; let lastDay = null;
        for (const row of dateRows) {
          const day = dayKey(row.created_at);
          if (day !== lastDay) { listSepPush(slotDate, day, 'sep-date'); lastDay = day; }
          out += listSepFlush(colSpan) + renderListRow(row, listLastSepHidden);
        }
        return out;
      }

      if (hasStatusFilter) {
        for (const status of ['__active__', '__inactive__'].filter(s => filterStatus.has(s))) {
          const statusRows = status === '__active__' ? baseRows.filter(r => r.active) : baseRows.filter(r => !r.active);
          if (!statusRows.length) continue;
          listSepPush(slotStatus, status === '__active__' ? '● Actif' : '○ Inactif', status === '__inactive__' ? 'sep-status-off' : 'sep-status');
          tbody += listBuildRows(statusRows);
        }
      } else {
        tbody += listBuildRows(baseRows);
      }
    }

    // Supprime l'overflow pendant l'injection pour éviter le flash de scrollbar
    const prevOverflow = galleryGrid.style.overflow;
    galleryGrid.style.overflow = 'hidden';
    galleryGrid.innerHTML = `<table class="list-table">${thead}<tbody>${tbody}</tbody></table>`;

    // Aligne les slots séparateurs sur le label le plus large de chaque type
    fitListSepSlots();

    // ── Replis séparateurs liste ──
    initListSepToggles();

    // Restaure l'overflow après le prochain paint (layout stabilisé)
    requestAnimationFrame(() => { galleryGrid.style.overflow = prevOverflow; });

    // ── Resize colonnes ──
    initListColResize();

    // ── Tri par colonne (clic en-tête) ──
    galleryGrid.querySelector('.list-table thead').addEventListener('click', e => {
      const th = e.target.closest('th[data-sortable]');
      if (!th || e.target.closest('.col-resize')) return;
      const key = th.dataset.colKey;
      if (listSortCol === key) {
        if (listSortDir === 1) { listSortDir = -1; }
        else { listSortCol = null; listSortDir = 1; }
      } else {
        listSortCol = key;
        listSortDir = 1;
      }
      renderGallery(lastRenderedRows);
    });

    // ── Clics sur les lignes ──
    galleryGrid.querySelectorAll('.list-table tbody tr:not(.list-sep-row)').forEach((tr, idx) => {
      tr.addEventListener('click', e => {
        if (e.target.closest('a')) return;
        const id = tr.dataset.id;

        // Helpers pour sync DOM après changement de sélection
        const syncAllCheckboxes = () => {
          galleryGrid.querySelectorAll('.list-table tbody tr[data-id]').forEach(r => {
            const sel = selectedIds.has(r.dataset.id);
            r.classList.toggle('selected', sel);
            r.querySelector('.list-checkbox')?.classList.toggle('checked', sel);
          });
        };

        // Shift+Click (y compris sur la checkbox) → plage additive
        if (e.shiftKey && selectedIds.size > 0) {
          selectRange(id);
          syncAllCheckboxes();
          return;
        }

        // Ctrl+Click (y compris sur la checkbox) → toggle
        if (e.ctrlKey || e.metaKey) {
          toggleCardSelection(id); lastSelectedIdx = idx;
          tr.classList.toggle('selected', selectedIds.has(id));
          tr.querySelector('.list-checkbox')?.classList.toggle('checked', selectedIds.has(id));
          return;
        }

        // Clic sur la checkbox seule (sans modif) → toggle
        if (e.target.closest('.list-checkbox')) {
          toggleCardSelection(id); lastSelectedIdx = idx;
          tr.classList.toggle('selected', selectedIds.has(id));
          tr.querySelector('.list-checkbox')?.classList.toggle('checked', selectedIds.has(id));
          return;
        }

        // Clic simple → ouvre le lightbox
        openLightbox(id);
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
  initSepToggles();

  galleryGrid.querySelectorAll('.card-checkbox').forEach((cb, idx) => {
    cb.addEventListener('click', e => {
      e.stopPropagation();
      const id = cb.dataset.id;
      if (e.shiftKey && selectedIds.size > 0) {
        selectRange(id);
      } else {
        toggleCardSelection(id);
        lastSelectedIdx = idx;
      }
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
  // Naviguer uniquement dans les images actuellement affichées (filtrées)
  const displayedRows = lastRenderedRows.length ? lastRenderedRows : allImages;
  const idx = displayedRows.findIndex(r => r.id === lbCurrentId);
  const nextIdx = (idx + dir + displayedRows.length) % displayedRows.length;
  const next = displayedRows[nextIdx];
  if (!next) return;
  // Sauvegarder silencieusement avant de naviguer
  const id      = lbCurrentId;
  const row     = allImages.find(r => r.id === id);
  // Si le champ nom est vide, ne pas sauvegarder (utiliser l'ancien nom)
  const name    = lbName.value.trim() || (row?.name ?? '');
  if (!lbName.value.trim()) {
    // Remettre l'ancien nom dans le champ pour ne pas laisser un état incohérent
    lbName.value = name;
    lbName.classList.remove('invalid');
    lbNameError?.classList.remove('visible');
  }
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

  // Nom obligatoire : bloquer le save explicite, ignorer lors du save silencieux
  if (!name) {
    if (!silent) {
      lbName.classList.add('invalid');
      lbNameError?.classList.add('visible');
      lbName.focus();
      return;
    }
    // Save silencieux (navigation) : réutiliser l'ancien nom plutôt que sauvegarder vide
    // (on laisse le champ vide visuellement, mais on ne corrompt pas la BDD)
    closeLightbox();
    return;
  }
  lbName.classList.remove('invalid');
  lbNameError?.classList.remove('visible');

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

  // Mettre à jour lastRenderedRows (évite de perdre la mise à jour si re-render)
  const ridx = lastRenderedRows.findIndex(r => r.id === id);
  if (ridx !== -1) lastRenderedRows[ridx] = updatedRow;

  // ── Mise à jour vue liste ──────────────────────────────────
  const tr = galleryGrid.querySelector(`.list-table tbody tr[data-id="${id}"]`);
  if (tr) {
    const cols = getListCols();
    const contrib = allContributors.find(c => c.id === updatedRow.uploaded_by);
    const contribName = contrib ? esc(contrib.name) : (updatedRow.uploaded_by ? '?' : '—');
    const dateStr = updatedRow.created_at
      ? new Date(updatedRow.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '—';
    const hintsHtml = (updatedRow.hints || []).map(hid => {
      const h = allHints.find(x => x.id === hid);
      return h ? `<span class="list-hint-tag">${esc(h.label)}</span>` : '';
    }).join('');
    const url = publicUrl(updatedRow.filename);
    const isSel = selectedIds.has(updatedRow.id);
    const extra = { isSel, contribName, dateStr, hintsHtml, url };

    // Snapshot statique des cellules AVANT remplacement (évite les problèmes de
    // collection live : outerHTML modifie tr.cells en place et décale les indices)
    const tmpTbody = document.createElement('tbody');
    tmpTbody.innerHTML = `<tr>${cols.map(col => renderListCell(col.key, updatedRow, extra)).join('')}</tr>`;
    const newCells = [...tmpTbody.rows[0].cells];
    [...tr.cells].forEach((td, i) => { if (newCells[i]) td.replaceWith(newCells[i]); });

    tr.classList.toggle('inactive', !updatedRow.active);
    tr.classList.toggle('selected', isSel);
  }

  // ── Mise à jour vue grille ─────────────────────────────────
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

// Validation temps réel — nom obligatoire
lbName.addEventListener('input', () => {
  const empty = !lbName.value.trim();
  lbName.classList.toggle('invalid', empty);
  lbNameError?.classList.toggle('visible', empty);
});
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

  // 1. Archiver dans la corbeille EN PREMIER
  const archived = await archiveToTrash([row]);
  if (!archived) {
    alert('Erreur : l\'archivage dans la corbeille a échoué. La suppression est annulée pour éviter toute perte de données.');
    lbDeleteBtn.disabled = false;
    lbDeleteBtn.textContent = 'Supprimer';
    return;
  }

  // 2. Copier vers deleted-images avant suppression
  await copyFilesToDeletedBucket([row.filename].filter(Boolean));

  // 3. Supprimer le fichier du storage original
  await db.storage.from(BUCKET).remove([row.filename]);

  // 4. Supprimer de la table images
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

// ─── QUEUE SELECTION ──────────────────────────────────────────
let selectedQueueIds      = new Set();
let lastSelectedQueueIdx  = -1;
let lastQueueSelectAction = 'select';
let queueWasDragging      = false;

function clearQueueSelection() {
  selectedQueueIds.clear();
  lastSelectedQueueIdx  = -1;
  lastQueueSelectAction = 'select';
  queueList.querySelectorAll('.queue-item.selected').forEach(el => el.classList.remove('selected'));
  updateQueueBulkBar();
}

function toggleQueueSelection(id) {
  const item = queueList.querySelector(`.queue-item[data-qid="${id}"]`);
  if (!item) return;
  if (selectedQueueIds.has(id)) {
    selectedQueueIds.delete(id); item.classList.remove('selected');
    lastQueueSelectAction = 'deselect';
  } else {
    selectedQueueIds.add(id); item.classList.add('selected');
    lastQueueSelectAction = 'select';
  }
  updateQueueBulkBar();
}

function selectQueueRange(toId) {
  const items = [...queueList.querySelectorAll('.queue-item')];
  const toIdx = items.findIndex(el => el.dataset.qid === toId);
  if (toIdx === -1) return;
  const targetSelected = selectedQueueIds.has(toId);
  const sameDir = (lastQueueSelectAction === 'select' && !targetSelected)
               || (lastQueueSelectAction === 'deselect' && targetSelected);
  if (!sameDir) {
    if (targetSelected) { selectedQueueIds.delete(toId); items[toIdx].classList.remove('selected'); }
    else                { selectedQueueIds.add(toId);    items[toIdx].classList.add('selected'); }
    lastQueueSelectAction = targetSelected ? 'deselect' : 'select';
    lastSelectedQueueIdx  = toIdx;
    updateQueueBulkBar(); return;
  }
  const from = lastSelectedQueueIdx === -1 ? toIdx : lastSelectedQueueIdx;
  const [lo, hi] = from < toIdx ? [from, toIdx] : [toIdx, from];
  const adding = lastQueueSelectAction === 'select';
  items.slice(lo, hi + 1).forEach(el => {
    if (adding) { selectedQueueIds.add(el.dataset.qid); el.classList.add('selected'); }
    else        { selectedQueueIds.delete(el.dataset.qid); el.classList.remove('selected'); }
  });
  lastSelectedQueueIdx = toIdx;
  updateQueueBulkBar();
}

function updateQueueBulkBar() {
  const bar = $('queue-upload-bulk-bar');
  if (!bar) return;
  const count = selectedQueueIds.size;
  const wasHidden = bar.classList.contains('hidden');
  const refTop = queueList.getBoundingClientRect().top;
  bar.classList.toggle('hidden', count === 0);
  if (!count) {
    requestAnimationFrame(() => {
      const delta = queueList.getBoundingClientRect().top - refTop;
      if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
    });
    return;
  }
  const selEntries = queue.filter(q => selectedQueueIds.has(q.id));
  $('queue-upload-bulk-count').textContent = `${count} image${count > 1 ? 's' : ''} sélectionnée${count > 1 ? 's' : ''}`;
  const pills = $('queue-upload-bulk-hints');
  pills.innerHTML = '';
  allHints.forEach(h => {
    const hasCount = selEntries.filter(q => q.hintsSelect.getSelected().includes(h.id)).length;
    const allHave  = hasCount === count;
    const someHave = hasCount > 0 && !allHave;
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'hint-pill btn-small' + (allHave ? ' selected' : someHave ? ' partial' : '');
    pill.textContent = (allHave ? '− ' : '+ ') + h.label;
    pill.addEventListener('click', () => queueBulkToggleHint(h.id, allHave));
    pills.appendChild(pill);
  });
  if (wasHidden) {
    requestAnimationFrame(() => {
      const delta = queueList.getBoundingClientRect().top - refTop;
      if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
    });
  }
}

function queueBulkToggleHint(hintId, removing) {
  queue.filter(q => selectedQueueIds.has(q.id)).forEach(q => {
    const cur = q.hintsSelect.getSelected();
    if (removing) q.hintsSelect.setSelected(cur.filter(id => id !== hintId));
    else if (!cur.includes(hintId)) q.hintsSelect.setSelected([...cur, hintId]);
  });
  updateQueueBulkBar();
}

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
    const suggested = file.name.replace(/\.[^.]+$/, '');
    const objectUrl = URL.createObjectURL(file);

    const item = document.createElement('div');
    item.className = 'queue-item';
    item.dataset.qid = id;
    item.innerHTML = `
      <div class="queue-thumb-wrap">
        <span class="queue-checkbox"></span>
        <img class="queue-thumb" draggable="false" alt="" />
      </div>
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

    // Checkbox → sélection (ne déclenche pas le toggle crop/fit)
    const checkboxEl = item.querySelector('.queue-checkbox');
    checkboxEl.addEventListener('mousedown', e => e.stopPropagation());
    checkboxEl.addEventListener('click', e => {
      e.stopPropagation();
      const items = [...queueList.querySelectorAll('.queue-item')];
      const idx   = items.indexOf(item);
      if (e.shiftKey && selectedQueueIds.size > 0) {
        selectQueueRange(id); lastSelectedQueueIdx = idx;
      } else {
        toggleQueueSelection(id); lastSelectedQueueIdx = idx;
      }
    });

    const qEntry = { id, file, objectUrl, cropInfo: null, nameEl, aliasTag, hintsSelect, activeEl, statusEl, el: item };
    queueList.appendChild(item);
    queue.push(qEntry);
    // Attend le layout pour mesurer la hauteur réelle puis dimensionner la vignette
    requestAnimationFrame(() => {
      const wrap = item.querySelector('.queue-thumb-wrap');
      const S = Math.max(88, item.clientHeight - 10);
      wrap.style.width  = S + 'px';
      wrap.style.height = S + 'px';
      initThumbDrag(wrap, item.querySelector('.queue-thumb'), objectUrl, qEntry, S);
    });
  }

  updateQueueUI();
}

function updateQueueUI() {
  const visible = queue.length > 0;
  queueList.classList.toggle('hidden', !visible);
  queueActions.classList.toggle('hidden', !visible);
  queueCountEl.textContent = visible ? `— ${queue.length} en attente` : '';
}

// ─── SUPPRIMER LES ITEMS SÉLECTIONNÉS DE LA QUEUE ─────────────
$('queue-upload-bulk-remove')?.addEventListener('click', () => {
  const idsToRemove = new Set(selectedQueueIds);
  idsToRemove.forEach(qid => {
    const removed = queue.find(q => q.id === qid);
    if (removed?.objectUrl) URL.revokeObjectURL(removed.objectUrl);
    queueList.querySelector(`.queue-item[data-qid="${qid}"]`)?.remove();
  });
  queue = queue.filter(q => !idsToRemove.has(q.id));
  clearQueueSelection();
  updateQueueUI();
});

// Retirer un item de la queue
queueList.addEventListener('click', e => {
  const btn = e.target.closest('.queue-remove');
  if (!btn) return;
  const qid = btn.dataset.qid;
  const removed = queue.find(q => q.id === qid);
  if (removed?.objectUrl) URL.revokeObjectURL(removed.objectUrl);
  queue = queue.filter(q => q.id !== qid);
  selectedQueueIds.delete(qid);
  btn.closest('.queue-item').remove();
  updateQueueUI();
  updateQueueBulkBar();
});

clearQueueBtn.addEventListener('click', () => {
  queue.forEach(q => { if (q.objectUrl) URL.revokeObjectURL(q.objectUrl); });
  queue = [];
  queueList.innerHTML = '';
  clearQueueSelection();
  updateQueueUI();
  clearMsg(uploadStatus);
});

// ─── SÉLECTION CLIC QUEUE ────────────────────────────────────
queueList.addEventListener('click', e => {
  if (queueWasDragging) { queueWasDragging = false; return; }
  const item = e.target.closest('.queue-item');
  if (!item) return;
  if (e.target.closest('.queue-remove,.queue-thumb-wrap,.queue-name,.queue-aliases-field,.queue-hints-field,.hint-pill,.tag-chip,.tag-del,.tag-inner-input')) return;
  const tag = e.target.tagName;
  if (['INPUT','TEXTAREA','SELECT','BUTTON','A','LABEL'].includes(tag)) return;
  const id    = item.dataset.qid;
  const items = [...queueList.querySelectorAll('.queue-item')];
  const idx   = items.indexOf(item);
  if (e.shiftKey && selectedQueueIds.size > 0) {
    selectQueueRange(id); lastSelectedQueueIdx = idx;
  } else {
    toggleQueueSelection(id); lastSelectedQueueIdx = idx;
  }
});

// Ctrl+A → tout sélectionner dans la queue
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
    if (mouseOverPanel !== 'queue') return;
    if (!queue.length) return;
    e.preventDefault();
    queueList.querySelectorAll('.queue-item').forEach((el, idx) => {
      selectedQueueIds.add(el.dataset.qid);
      el.classList.add('selected');
      lastSelectedQueueIdx = idx;
    });
    lastQueueSelectAction = 'select';
    updateQueueBulkBar();
  }
});

// Déselectionner via bouton
$('queue-upload-bulk-deselect')?.addEventListener('click', clearQueueSelection);

// Clic hors queue → désélectionner
document.addEventListener('click', e => {
  if (queueWasDragging) { queueWasDragging = false; return; }
  const path = e.composedPath();
  if (path.some(el => el === queueList)) return;
  if (path.some(el => el && el.id === 'queue-upload-bulk-bar')) return;
  if (selectedQueueIds.size > 0) clearQueueSelection();
});

uploadAllBtn.addEventListener('click', async () => {
  if (!queue.length) return;
  uploadAllBtn.disabled = true;
  clearQueueBtn.disabled = true;
  clearMsg(uploadStatus);

  const BATCH_SIZE = 5;
  let ok = 0, fail = 0;

  // Afficher la barre immédiatement (2 étapes par image : préparation + upload)
  const total = queue.length * 2;
  let done = 0;
  setUploadProgress(0, total);
  uploadProgressWrap.classList.remove('hidden');
  await new Promise(r => setTimeout(r, 0)); // macrotâche : garantit que le navigateur peint avant de reprendre

  // Phase 1 — 1 seule requête pour charger tous les filenames, vérification client-side
  // (les rares collisions de concurrence sont gérées par le retry loop dans uploadOne)
  const { data: _existingFilenames } = await db.from(TABLE).select('filename');
  const _exSlugSet     = new Set((_existingFilenames || []).map(r => r.filename.replace(/\.jpg$/, '')));
  const _reservedSlugs = new Set(); // évite les collisions intra-batch

  const toUpload = [];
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
      done += 2; setUploadProgress(done, total);
      continue;
    }

    setMsg(item.statusEl, '⟳ préparation…', 'ok');
    const base = slugify(name);
    const taken = slug => _exSlugSet.has(slug) || _reservedSlugs.has(slug);
    let filename;
    if (!taken(base)) {
      _reservedSlugs.add(base);
      filename = `${base}.jpg`;
    } else {
      let i = 1;
      while (taken(`${base}-${i}`)) i++;
      _reservedSlugs.add(`${base}-${i}`);
      filename = `${base}-${i}.jpg`;
    }
    const cropInfo = item.cropInfo ? { ...item.cropInfo } : null;
    toUpload.push({ item, name, aliases, hints, active, filename, cropInfo });
    done++; setUploadProgress(done, total);
  }
  await new Promise(r => setTimeout(r, 0)); // peint la barre Phase 1 avant Phase 2

  // Phase 2 — compression + upload en batches parallèles

  async function uploadOne({ item, name, aliases, hints, active, filename, cropInfo }) {
    setMsg(item.statusEl, '⟳ compression…', 'ok');
    try {
      const blob = await compressImage(item.file, cropInfo);
      setMsg(item.statusEl, '⟳ upload…', 'ok');

      // Déduire le compteur de suffixe à partir du filename pré-généré
      const baseSlug = slugify(name);
      const initial  = filename.replace(/\.jpg$/, '');
      const initM    = initial.match(/-(\d+)$/);
      let suffix     = initM ? parseInt(initM[1]) : 0; // 0 = base.jpg, 1 = base-1.jpg…

      const MAX_ATTEMPTS = 15;
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const tryName = suffix === 0 ? `${baseSlug}.jpg` : `${baseSlug}-${suffix}.jpg`;

        // ── Tentative Storage ────────────────────────────────────────
        const { error: upErr } = await db.storage.from(BUCKET)
          .upload(tryName, blob, { contentType: 'image/jpeg' });

        if (upErr) {
          const isDupStorage = upErr.statusCode === 409
            || upErr.error === 'Duplicate'
            || (upErr.message || '').toLowerCase().includes('already exists');
          if (isDupStorage) { suffix++; continue; }
          throw new Error('Storage: ' + upErr.message);
        }

        // ── Tentative DB ─────────────────────────────────────────────
        const url = publicUrl(tryName);
        const { data: newRow, error: insErr } = await db.from(TABLE)
          .insert({ filename: tryName, name, url, aliases, active, uploaded_by: currentContributor?.id ?? null })
          .select('id').single();

        if (insErr) {
          // 23505 = contrainte unique (filename ou autre) : NE PAS rollback le storage —
          // le fichier stocké peut appartenir à un autre upload concurrent.
          // On incrémente juste le suffixe et on retente avec un nouveau nom.
          if (insErr.code === '23505') { suffix++; continue; }
          // Autre erreur DB : on peut rollback sans risque (on est seuls à avoir ce nom)
          await db.storage.from(BUCKET).remove([tryName]);
          throw new Error('DB: ' + insErr.message);
        }

        // ── Succès ────────────────────────────────────────────────────
        if (hints.length) {
          const { error: hErr } = await db.from('image_hints')
            .insert(hints.map(hid => ({ image_id: newRow.id, hint_id: hid })));
          if (hErr) throw hErr;
        }

        setMsg(item.statusEl, '✓ ok', 'ok');
        item.el.classList.add('done');
        done++;
        setUploadProgress(done, total);
        return true;
      }

      throw new Error('impossible de générer un nom unique');
    } catch (err) {
      console.error('Upload error:', err);
      setMsg(item.statusEl, '✗ ' + err.message, 'err');
      item.el.classList.add('failed');
      done++;
      setUploadProgress(done, total);
      return false;
    }
  }

  for (let i = 0; i < toUpload.length; i += BATCH_SIZE) {
    const results = await Promise.all(toUpload.slice(i, i + BATCH_SIZE).map(uploadOne));
    ok += results.filter(Boolean).length;
    fail += results.filter(r => !r).length;
  }

  const msg = `${ok} envoyé${ok !== 1 ? 's' : ''}${fail ? `, ${fail} échoué${fail !== 1 ? 's' : ''}` : ''}`;
  setMsg(uploadStatus, msg, fail ? 'err' : 'ok');
  uploadProgressWrap.classList.add('hidden');
  setUploadProgress(0, 0);

  // Révoquer les objectURLs des items uploadés avec succès
  queue.filter(q => q.el.classList.contains('done')).forEach(q => {
    if (q.objectUrl) URL.revokeObjectURL(q.objectUrl);
  });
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

  const MIN_W = 28;

  // Largeurs de base issues de LIST_COL_DEFS
  const baseWidths = ths.map(th => {
    const key = th.dataset.colKey;
    return (key && LIST_COL_DEFS[key]) ? LIST_COL_DEFS[key].width : 80;
  });

  // Largeurs minimales par colonne — définies dans LIST_COL_MINS (config en haut du fichier)
  const minWidths = ths.map(th => {
    const key = th.dataset.colKey;
    return (key && LIST_COL_MINS[key]) ? LIST_COL_MINS[key] : MIN_W;
  });
  const minTotal = minWidths.reduce((a, b) => a + b, 0);

  // -2 : bordures gauche+droite du tableau (1px chacune)
  const available = Math.max(0, galleryGrid.clientWidth - 2);

  let widths;
  if (available >= minTotal) {
    // Distribuer l'espace en surplus proportionnellement aux "élasticités" (base - min)
    const extra = available - minTotal;
    const stretch = baseWidths.map((w, i) => Math.max(0, w - minWidths[i]));
    const stretchTotal = stretch.reduce((a, b) => a + b, 0);
    widths = minWidths.map((mw, i) => {
      const add = stretchTotal > 0 ? Math.floor(extra * stretch[i] / stretchTotal) : Math.floor(extra / ths.length);
      return mw + add;
    });
    // Récupérer les pixels perdus aux arrondis sur l'avant-dernière colonne
    const adj = available - widths.reduce((a, b) => a + b, 0);
    widths[widths.length - 2] = Math.max(minWidths[widths.length - 2], widths[widths.length - 2] + adj);
    table.style.width = available + 'px';
  } else {
    // Trop étroit : plancher + scrollbar horizontal
    widths = [...minWidths];
    table.style.width = minTotal + 'px';
  }

  ths.forEach((th, i) => { th.style.width = widths[i] + 'px'; });

  table.querySelectorAll('.col-resize').forEach(handle => {

    // ── Double-clic : auto-fit sur le contenu ──
    handle.addEventListener('dblclick', e => {
      e.preventDefault(); e.stopPropagation();
      const th = handle.parentElement;
      const colIdx = ths.indexOf(th);
      if (colIdx <= 0) return;
      const nextTh = ths[colIdx + 1];
      if (!nextTh) return;

      const probe = document.createElement('span');
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;'
        + 'font-family:var(--mono),"Courier New",monospace;font-size:11px;'
        + 'pointer-events:none;top:-9999px;left:-9999px;';
      document.body.appendChild(probe);

      probe.textContent = th.childNodes[0]?.textContent?.trim() ?? '';
      let maxW = probe.getBoundingClientRect().width + 26;

      const dataRows = [...table.querySelectorAll('tbody tr:not(.list-sep-row)')];
      dataRows.forEach(tr => {
        const td = tr.cells[colIdx];
        if (!td) return;
        probe.textContent = td.textContent.trim();
        const w = probe.getBoundingClientRect().width + 24;
        if (w > maxW) maxW = w;
      });
      document.body.removeChild(probe);

      maxW = Math.max(maxW, minWidths[colIdx]);
      const oldW = parseFloat(th.style.width);
      const diff = maxW - oldW;
      const nextW = parseFloat(nextTh.style.width) - diff;
      if (nextW < minWidths[colIdx + 1]) return;

      th.style.width = maxW + 'px';
      nextTh.style.width = nextW + 'px';
      // table.style.width inchangé : la somme reste constante
    });

    // ── Drag : déplace la frontière entre th[i] et th[i+1] uniquement ──
    handle.addEventListener('mousedown', e => {
      e.preventDefault(); e.stopPropagation();
      const th = handle.parentElement;
      const colIdx = ths.indexOf(th);
      if (colIdx <= 0) return;
      const nextTh = ths[colIdx + 1];
      if (!nextTh) return;

      const startX     = e.clientX;
      const startW     = parseFloat(th.style.width);
      const nextStartW = parseFloat(nextTh.style.width);

      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';

      const minW  = minWidths[colIdx];
      const minNW = minWidths[colIdx + 1] ?? MIN_W;

      const onMove = ev => {
        const dx = ev.clientX - startX;
        const w  = startW + dx;
        const nw = nextStartW - dx;
        if (w < minW || nw < minNW) return;
        th.style.width = w + 'px';
        nextTh.style.width = nw + 'px';
        // Seules ces deux colonnes bougent, table.style.width inchangé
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

// Recalcule les largeurs si le conteneur change de taille (redimensionnement fenêtre)
let _resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(_resizeTimer);
  _resizeTimer = setTimeout(() => { if (listViewMode) initListColResize(); }, 120);
});

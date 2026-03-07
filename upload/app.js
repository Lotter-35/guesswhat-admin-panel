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

const loginScreen      = $('login-screen');
const loginForm        = $('login-form');
const loginEmail       = $('login-email');
const loginPassword    = $('login-password');
const loginBtn         = $('login-btn');
const loginError       = $('login-error');
const appScreen        = $('app-screen');
const userEmailEl      = $('user-email');
const logoutBtn        = $('logout-btn');
const dropZone         = $('drop-zone');
const fileInput        = $('file-input');
const queueList        = $('queue-list');
const queueActions     = $('queue-actions');
const uploadAllBtn     = $('upload-all-btn');
const clearQueueBtn    = $('clear-queue-btn');
const uploadStatus     = $('upload-status');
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

// ─── HELPERS ────────────────────────────────────────────────
function esc(str) {
  return String(str ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function setMsg(el, msg, cls) { if (!el) return; el.textContent = msg; el.className = 'status-msg ' + (cls || ''); }
function clearMsg(el) { if (el) { el.textContent = ''; el.className = 'status-msg'; } }

// ─── CONTRIBUTORS ───────────────────────────────────────────
let currentContributor = null;
let allContributors    = [];

async function loadContributors() {
  const { data } = await db.from('contributors').select('*').order('name');
  allContributors = data || [];
}

function showContributorModal() {
  const modal = $('contributor-modal');
  const list  = $('contrib-list');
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
      $('user-contributor').textContent = currentContributor.name;
    });
  });
}

$('change-contributor-btn').addEventListener('click', showContributorModal);
$('change-contributor-btn').addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showContributorModal(); }
});

// ─── HINTS ──────────────────────────────────────────────────
let allHints = [];

async function loadHints() {
  const { data } = await db.from('hints').select('*').order('label');
  allHints = data || [];
  // Rafraîchir tous les sélecteurs de catégories déjà créés
  queue.forEach(q => q.hintsSelect?.refresh());
}

// ─── TAG FIELD ──────────────────────────────────────────────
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
    const del = e.target.closest('.tag-del');
    if (del) { tags.splice(Number(del.dataset.i), 1); renderChips(); return; }
    const textEl = e.target.closest('.tag-text');
    if (textEl) {
      const i = Number(textEl.dataset.i);
      input.value = tags[i]; tags.splice(i, 1); renderChips(); input.focus(); return;
    }
    input.focus();
  });

  function commitInput() {
    const val = input.value.trim();
    if (val && !tags.includes(val)) { tags.push(val); renderChips(); }
    input.value = '';
    return !!val;
  }

  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); commitInput(); }
    else if (e.key === 'Backspace' && !input.value && tags.length) {
      input.value = tags.pop(); renderChips();
    }
  });
  input.addEventListener('blur', () => commitInput());

  return { el: wrapper, getTags: () => [...tags], setTags: arr => { tags = [...(arr||[])]; renderChips(); } };
}

// ─── HINT MULTI-SELECT ──────────────────────────────────────
function createHintMultiSelect(containerEl) {
  let selected = [];
  const wrapper = document.createElement('div');
  wrapper.className = 'hint-multiselect';
  containerEl.appendChild(wrapper);

  function render() {
    wrapper.innerHTML = '';
    if (!allHints.length) {
      wrapper.innerHTML = '<span class="hint-empty">Aucune catégorie configurée</span>';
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
  return { el: wrapper, getSelected: () => [...selected], setSelected: arr => { selected = [...(arr||[])]; render(); }, refresh: () => render() };
}

// ─── IMAGE UTILS ────────────────────────────────────────────
function publicUrl(filename) {
  const { data } = db.storage.from(BUCKET).getPublicUrl(filename);
  return data?.publicUrl || '';
}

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

function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

async function generateFilename(name, excludeId = null) {
  const slugify = str => str.trim().toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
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

// ─── QUEUE ──────────────────────────────────────────────────
let queue = [];
// ─── QUEUE SELECTION ──────────────────────────────
let selectedQueueIds = new Set();
let lastSelectedQueueIdx = -1;
let lastQueueSelectAction = 'select';
let queueWasDragging = false;

function clearQueueSelection() {
  selectedQueueIds.clear();
  lastSelectedQueueIdx = -1;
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
    lastSelectedQueueIdx = toIdx;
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
  const bar = $('queue-bulk-bar');
  if (!bar) return;
  const count = selectedQueueIds.size;
  const wasHidden = bar.classList.contains('hidden');
  // Capture la position du queue-list avant tout layout shift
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
  $('queue-bulk-count').textContent = `${count} image${count > 1 ? 's' : ''} sélectionnée${count > 1 ? 's' : ''}`;
  const pills = $('queue-bulk-hints');
  pills.innerHTML = '';
  allHints.forEach(h => {
    const hasCount = selEntries.filter(q => q.hintsSelect.getSelected().includes(h.id)).length;
    const allHave = hasCount === count;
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
          <div class="queue-tag-label">Réponses secondaires <span class="field-hint">(Entrée pour valider · chaque mot séparé par un espace = réponse distincte)</span></div>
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

    const nameEl      = item.querySelector('.queue-name');
    const activeEl    = item.querySelector('.queue-active');
    const statusEl    = item.querySelector('.queue-status');
    const aliasTag    = createTagField(item.querySelector('.queue-aliases-field'));
    const hintsSelect = createHintMultiSelect(item.querySelector('.queue-hints-field'));

    nameEl.addEventListener('focus', () => nameEl.select());
    nameEl.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); aliasTag.el.querySelector('.tag-inner-input')?.focus(); }
    });
    nameEl.addEventListener('input', () => nameEl.classList.toggle('warn', !nameEl.value.trim()));

    // Clic sur le checkbox → sélection (ne doit pas déclencher le toggle crop/fit)
    const checkboxEl = item.querySelector('.queue-checkbox');
    checkboxEl.addEventListener('mousedown', e => e.stopPropagation());
    checkboxEl.addEventListener('click', e => {
      e.stopPropagation();
      const items = [...queueList.querySelectorAll('.queue-item')];
      const idx = items.indexOf(item);
      if (e.shiftKey && selectedQueueIds.size > 0) {
        selectQueueRange(id);
        lastSelectedQueueIdx = idx;
      } else {
        toggleQueueSelection(id);
        lastSelectedQueueIdx = idx;
      }
    });

    const qEntry = { id, file, objectUrl, cropInfo: null, nameEl, aliasTag, hintsSelect, activeEl, statusEl, el: item };
    queueList.appendChild(item);
    queue.push(qEntry);
    // Mesure la hauteur réelle de l'item (layout stabilisé) pour dimensionner la vignette
    requestAnimationFrame(() => {
      const wrap = item.querySelector('.queue-thumb-wrap');
      const S = Math.max(110, item.offsetHeight); 
      wrap.style.width  = S + 'px';
      wrap.style.height = S + 'px';
      initThumbDrag(wrap, item.querySelector('.queue-thumb'), objectUrl, qEntry, S);
    });
  }

  updateQueueUI();
}

function updateQueueUI() {
  const visible = queue.length > 0;
  queueActions.classList.toggle('hidden', !visible);
}

// ─── SUPPRIMER LES ITEMS SÉLECTIONNÉS DE LA QUEUE ─────────────
document.getElementById('queue-bulk-remove')?.addEventListener('click', () => {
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

// Retirer un item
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

// ─── SÉLECTION CLAVIER/CLIC ────────────────────────────
queueList.addEventListener('click', e => {
  if (queueWasDragging) { queueWasDragging = false; return; }
  const item = e.target.closest('.queue-item');
  if (!item) return;
  // Ignorer les cléments interactifs
  if (e.target.closest('.queue-remove,.queue-thumb-wrap,.queue-name,.queue-aliases-field,.queue-hints-field,.hint-pill,.tag-chip,.tag-del,.tag-inner-input')) return;
  const tag = e.target.tagName;
  if (['INPUT','TEXTAREA','SELECT','BUTTON','A','LABEL'].includes(tag)) return;
  const id  = item.dataset.qid;
  const items = [...queueList.querySelectorAll('.queue-item')];
  const idx   = items.indexOf(item);
  if (e.shiftKey && selectedQueueIds.size > 0) {
    selectQueueRange(id);
    lastSelectedQueueIdx = idx;
  } else {
    toggleQueueSelection(id);
    lastSelectedQueueIdx = idx;
  }
});

// Ctrl+A → tout sélectionner
document.addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'a' && queue.length) {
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

// Clic désélection bulk bar
$('queue-bulk-deselect')?.addEventListener('click', clearQueueSelection);

// Clic en dehors de la queue → désélectionner
document.addEventListener('click', e => {
  if (queueWasDragging) { queueWasDragging = false; return; }
  // composedPath capture le chemin AVANT toute modification du DOM (innerHTML recréé dans updateQueueBulkBar)
  const path = e.composedPath();
  if (path.some(el => el === queueList)) return;
  if (path.some(el => el && el.id === 'queue-bulk-bar')) return;
  if (selectedQueueIds.size > 0) clearQueueSelection();
});

// ─── LASSO SÉLECTION (QUEUE) ──────────────────────────
const queueLassoEl = document.createElement('div');
queueLassoEl.id = 'queue-lasso';
document.body.appendChild(queueLassoEl);

let queueLassoActive = false;
let queueLassoStartPageX = 0, queueLassoStartPageY = 0;
let queueLassoMaxX = 0, queueLassoMaxY = 0;
let queueLassoCtrl = false;
let queueLassoPreIds = new Set();
let queueIsDragging = false;
let queueLassoMouseClientY = 0;

// ── Auto-scroll bord haut/bas pendant le lasso (upload) ─────────
const LASSO_SCROLL_ZONE = 80;
const LASSO_SCROLL_MAX  = 18;
(function queueLassoScrollLoop() {
  if (queueLassoActive && queueIsDragging) {
    const vy  = queueLassoMouseClientY;
    const vh  = window.innerHeight;
    let speed = 0;
    if (vy < LASSO_SCROLL_ZONE)           speed = -LASSO_SCROLL_MAX * (1 - vy / LASSO_SCROLL_ZONE);
    else if (vy > vh - LASSO_SCROLL_ZONE) speed =  LASSO_SCROLL_MAX * (1 - (vh - vy) / LASSO_SCROLL_ZONE);
    if (speed !== 0) window.scrollBy(0, speed);
  }
  requestAnimationFrame(queueLassoScrollLoop);
})();

document.addEventListener('mousedown', e => {
  if (e.button !== 0) return;
  if (!appScreen || appScreen.classList.contains('hidden')) return;
  if (!queue.length) return;
  if (e.target.closest('#contributor-modal')) return;
  if (e.target.closest('.queue-thumb-wrap')) return;
  if (e.target.closest('.queue-remove')) return;
  if (e.target.closest('.queue-aliases-field')) return;
  if (e.target.closest('.queue-hints-field')) return;
  const tag = e.target.tagName;
  if (['INPUT','TEXTAREA','SELECT','BUTTON','A','LABEL'].includes(tag)) return;
  queueLassoStartPageX = e.pageX;
  queueLassoStartPageY = e.pageY;
  queueLassoMaxX = document.documentElement.scrollWidth;
  queueLassoMaxY = document.documentElement.scrollHeight;
  queueLassoCtrl = e.ctrlKey || e.metaKey;
  queueLassoPreIds = new Set(selectedQueueIds);
  queueLassoActive = true;
  queueIsDragging = false;
});

document.addEventListener('mousemove', e => {
  if (!queueLassoActive) return;
  queueLassoMouseClientY = e.clientY;
  const cx = Math.max(0, Math.min(e.pageX, queueLassoMaxX));
  const cy = Math.max(0, Math.min(e.pageY, queueLassoMaxY));
  const dx = cx - queueLassoStartPageX, dy = cy - queueLassoStartPageY;
  if (!queueIsDragging && Math.hypot(dx, dy) < 6) return;
  if (!queueIsDragging) {
    document.body.classList.add('queue-lasso-dragging');
    if (!queueLassoCtrl) {
      queueList.querySelectorAll('.queue-item.selected').forEach(el => el.classList.remove('selected'));
      selectedQueueIds.clear();
    }
  }
  queueIsDragging = true;
  const px1 = Math.min(cx, queueLassoStartPageX);
  const py1 = Math.min(cy, queueLassoStartPageY);
  const px2 = Math.max(cx, queueLassoStartPageX);
  const py2 = Math.max(cy, queueLassoStartPageY);
  queueLassoEl.style.left   = px1 + 'px';
  queueLassoEl.style.top    = py1 + 'px';
  queueLassoEl.style.width  = (px2 - px1) + 'px';
  queueLassoEl.style.height = (py2 - py1) + 'px';
  queueLassoEl.classList.add('active');
  const sx = window.scrollX, sy = window.scrollY;
  let changed = false;
  queueList.querySelectorAll('.queue-item').forEach((item, idx) => {
    const r = item.getBoundingClientRect();
    const ix1 = r.left + sx, iy1 = r.top + sy;
    const ix2 = r.right + sx, iy2 = r.bottom + sy;
    const hit = ix1 < px2 && ix2 > px1 && iy1 < py2 && iy2 > py1;
    const id  = item.dataset.qid;
    if (queueLassoCtrl) {
      const pre = queueLassoPreIds.has(id);
      if (hit && !selectedQueueIds.has(id)) {
        selectedQueueIds.add(id); item.classList.add('selected');
        lastSelectedQueueIdx = idx; changed = true;
      } else if (!hit && !pre && selectedQueueIds.has(id)) {
        selectedQueueIds.delete(id); item.classList.remove('selected'); changed = true;
      } else if (!hit && pre && !selectedQueueIds.has(id)) {
        selectedQueueIds.add(id); item.classList.add('selected'); changed = true;
      }
    } else {
      if (hit && !selectedQueueIds.has(id)) {
        selectedQueueIds.add(id); item.classList.add('selected');
        lastSelectedQueueIdx = idx; changed = true;
      } else if (!hit && selectedQueueIds.has(id)) {
        selectedQueueIds.delete(id); item.classList.remove('selected'); changed = true;
      }
    }
  });
  if (changed) updateQueueBulkBar();
});

document.addEventListener('mouseup', () => {
  if (!queueLassoActive) return;
  document.body.classList.remove('queue-lasso-dragging');
  queueLassoActive = false;
  queueLassoEl.classList.remove('active');
  if (!queueIsDragging) return;
  queueWasDragging = true;
  queueIsDragging  = false;
  queueLassoPreIds = new Set();
  updateQueueBulkBar();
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

      const { error: upErr } = await db.storage.from(BUCKET).upload(filename, blob, { contentType: 'image/jpeg' });
      if (upErr) throw new Error('Storage : ' + upErr.message);

      const url = publicUrl(filename);
      const { data: newRow, error: insErr } = await db.from(TABLE)
        .insert({ filename, name, url, aliases, active, uploaded_by: currentContributor?.id ?? null })
        .select('id').single();
      if (insErr) {
        await db.storage.from(BUCKET).remove([filename]);
        throw new Error('DB : ' + insErr.message);
      }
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
  queue = queue.filter(q => q.el.classList.contains('failed'));
  uploadAllBtn.disabled = false;
  clearQueueBtn.disabled = false;

  if (!fail) {
    setTimeout(() => {
      queue = [];
      queueList.innerHTML = '';
      updateQueueUI();
      clearMsg(uploadStatus);
    }, 1500);
  }
});

// ─── DRAG & DROP ────────────────────────────────────────────
['dragenter', 'dragover'].forEach(ev =>
  dropZone.addEventListener(ev, e => { e.preventDefault(); dropZone.classList.add('dragover'); })
);
['dragleave', 'drop'].forEach(ev =>
  dropZone.addEventListener(ev, e => { e.preventDefault(); dropZone.classList.remove('dragover'); })
);
dropZone.addEventListener('drop', e => addFilesToQueue([...e.dataTransfer.files]));
dropZone.addEventListener('click', e => {
  if (e.target.closest('label') || e.target === fileInput) return;
  fileInput.click();
});
fileInput.addEventListener('change', () => { addFilesToQueue([...fileInput.files]); fileInput.value = ''; });

// ─── AUTH ────────────────────────────────────────────────────
async function showApp(session) {
  loginScreen.classList.add('hidden');
  appScreen.classList.remove('hidden');
  userEmailEl.textContent = session.user.email;
  await loadHints();
  await loadContributors();

  try {
    const saved = localStorage.getItem('gw_contributor');
    if (saved) {
      const c = JSON.parse(saved);
      if (allContributors.find(x => x.id === c.id)) {
        currentContributor = c;
        $('user-contributor').textContent = c.name;
        return;
      }
    }
  } catch {}
  showContributorModal();
}

function showLogin() {
  appScreen.classList.add('hidden');
  loginScreen.classList.remove('hidden');
  loginError.textContent = '';
}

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
  const { error } = await db.auth.signInWithPassword({
    email: loginEmail.value.trim(),
    password: loginPassword.value
  });
  loginBtn.disabled = false;
  loginBtn.textContent = 'CONNEXION';
  if (error) loginError.textContent = error.message;
});

logoutBtn.addEventListener('click', () => db.auth.signOut());

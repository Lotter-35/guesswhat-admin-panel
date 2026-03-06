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
  return { el: wrapper, getSelected: () => [...selected], refresh: () => render() };
}

// ─── IMAGE UTILS ────────────────────────────────────────────
function publicUrl(filename) {
  const { data } = db.storage.from(BUCKET).getPublicUrl(filename);
  return data?.publicUrl || '';
}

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

async function addFilesToQueue(files) {
  const images = files.filter(f => f.type.startsWith('image/'));
  if (!images.length) return;

  for (const file of images) {
    const id    = generateId();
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

    queueList.appendChild(item);
    queue.push({ id, file, thumb, nameEl, aliasTag, hintsSelect, activeEl, statusEl, el: item });
  }

  updateQueueUI();
}

function updateQueueUI() {
  const visible = queue.length > 0;
  queueActions.classList.toggle('hidden', !visible);
}

// Retirer un item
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
      const blob     = await compressImage(item.file);
      const filename = await generateFilename(name);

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

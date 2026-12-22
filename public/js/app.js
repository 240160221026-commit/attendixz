/* =========================================================
   ATTENDIX — Frontend SPA (Vanilla JS)
   Desain mengikuti Figma 1920x1080: sidebar 336px, konten
   mulai x=389.33, kartu header 126px, baris tabel 54px.
   ========================================================= */

const state = {
  token: localStorage.getItem('attendix_token'),
  user: JSON.parse(localStorage.getItem('attendix_user') || 'null'),
  activeView: 'dashboard',
  params: {},
  timerRef: null,
  navSeq: 0,
  search: {},
  mhsRekap: { semester: 'semua', mk: 'semua' },
  dosenRekap: { mkId: '', tanggal: '' },
  dosenPeriode: '',
  sesiMkId: null,
  mhsMatkulId: null
};

const MENU_BY_ROLE = {
  mahasiswa: [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'mhs-matkul', label: 'Mata Kuliah' },
    { id: 'qr-list', label: 'Data Mahasiswa' },
    { id: 'status', label: 'Status Absensi' },
    { id: 'rekap', label: 'Rekap Absensi' }
  ],
  dosen: [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'absen-dosen', label: 'Absen Mengajar' },
    { id: 'mata-kuliah', label: 'Mata Kuliah' },
    { id: 'sesi', label: 'Sesi Absensi' },
    { id: 'rekap-mahasiswa', label: 'Rekap Mahasiswa' },
    { id: 'rekap-dosen', label: 'Rekap Dosen' }
  ],
  admin: [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'admin-mahasiswa', label: 'Data Mahasiswa' },
    { id: 'admin-dosen', label: 'Data Dosen' },
    { id: 'admin-matkul', label: 'Mata Kuliah' },
    { id: 'admin-jadwal', label: 'Jadwal Kuliah' },
    { id: 'admin-ruangan', label: 'Ruangan' }
  ]
};

const ACTIVE_MAP = {
  'qr-detail': 'qr-list',
  'detail-matkul': 'mata-kuliah',
  'tambah-jadwal': 'mata-kuliah',
  'admin-mhs-form': 'admin-mahasiswa',
  'admin-dosen-form': 'admin-dosen',
  'admin-matkul-form': 'admin-matkul',
  'admin-jadwal-form': 'admin-jadwal',
  'admin-ruangan-form': 'admin-ruangan'
};

const ROLE_LABEL = { mahasiswa: 'Mahasiswa', dosen: 'Dosen', admin: 'Admin' };

const TITLES = {
  'mhs-matkul': { title: 'Mata Kuliah', subtitle: 'Pilih mata kuliah yang sedang Anda ikuti untuk melihat detail dan kehadirannya.' },
  'qr-list': { title: 'Data Mahasiswa', subtitle: 'Cari data mahasiswa.' },
  status: { title: 'Status Absensi', subtitle: 'Periksa status kehadiran setiap pertemuan.' },
  rekap: { title: 'Rekap Absensi', subtitle: 'Ringkasan kehadiran berdasarkan semester dan mata kuliah.' },
  'mata-kuliah': { title: 'Mata Kuliah', subtitle: 'Daftar mata kuliah yang diampu dosen.' },
  'detail-matkul': { title: 'Detail Mata Kuliah', subtitle: 'Informasi kelas dan akses pengelolaan sesi.' },
  'tambah-jadwal': { title: 'Tambah Jadwal', subtitle: 'Tambahkan mata kuliah beserta jadwal yang Anda ampu.' },
  sesi: { title: 'Sesi Absensi', subtitle: 'Buka sesi absensi, tampilkan QR untuk dipindai mahasiswa, dan pantau kehadirannya.' },
  'absen-dosen': { title: 'Absen Mengajar', subtitle: 'Catat kehadiran mengajar dosen sesuai mata kuliah dan jadwal kuliah.' },
  'rekap-mahasiswa': { title: 'Rekap Absensi Mahasiswa', subtitle: 'Pantau kehadiran mahasiswa pada setiap sesi.' },
  'rekap-dosen': { title: 'Rekap Absensi Dosen', subtitle: 'Lihat riwayat kehadiran mengajar.' },
  'admin-mahasiswa': { title: 'Data Mahasiswa', subtitle: 'Tambah, ubah, cari, dan hapus data mahasiswa.' },
  'admin-dosen': { title: 'Data Dosen', subtitle: 'Tambah, ubah, cari, dan atur pengampuan mata kuliah dosen.' },
  'admin-matkul': { title: 'Mata Kuliah', subtitle: 'Kelola kode, nama, SKS, program studi, dan dosen pengampu mata kuliah.' },
  'admin-jadwal': { title: 'Jadwal Kuliah', subtitle: 'Atur jadwal, mata kuliah, kelas, dosen, dan ruangan.' },
  'admin-ruangan': { title: 'Data Ruangan', subtitle: 'Kelola kode ruangan, kapasitas, dan lokasi ruang kuliah.' },
  'admin-mhs-form': { title: 'Form Mahasiswa', subtitle: 'Tambah atau ubah informasi data mahasiswa.' },
  'admin-dosen-form': { title: 'Form Dosen', subtitle: 'Tambah atau ubah data dosen beserta mata kuliah yang diampu.' },
  'admin-matkul-form': { title: 'Form Mata Kuliah', subtitle: 'Tambah atau ubah data mata kuliah beserta dosen pengampu.' },
  'admin-jadwal-form': { title: 'Form Jadwal Kuliah', subtitle: 'Tambah atau ubah informasi data jadwal kuliah.' },
  'admin-ruangan-form': { title: 'Form Ruangan', subtitle: 'Tambah atau ubah informasi data ruangan.' }
};

const VIEWS = {};

/* ==================== HELPERS ==================== */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getTitle(view) {
  if (view === 'dashboard') {
    const role = state.user ? state.user.role : 'mahasiswa';
    if (role === 'mahasiswa') return { title: 'Dashboard Mahasiswa', subtitle: 'Pantau kehadiran kuliah dan akses fitur absensi.' };
    if (role === 'dosen') return { title: 'Dashboard Dosen', subtitle: 'Kelola mata kuliah dan sesi absensi perkuliahan.' };
    return { title: 'Dashboard Administrator', subtitle: 'Pusat pengelolaan data akademik ATTENDIX.' };
  }
  return TITLES[view] || { title: 'Dashboard', subtitle: '' };
}

/* Format jam gaya Figma: titik sebagai pemisah menit, en dash antar jam (08.00–09.40) */
function dotTime(v) {
  return String(v ?? '').replace(/:/g, '.');
}
function jamRange(a, b) {
  return `${dotTime(a)}–${dotTime(b)}`;
}
function jamText(jam, mulai, selesai) {
  const raw = mulai && selesai && jam && jam !== '-' ? `${mulai}–${selesai}` : (jam || '');
  return dotTime(raw).replace(/\s*[-–—]\s*/g, '–');
}

function statusBadge(status) {
  const s = String(status || '').toLowerCase();
  let cls = 'badge-gray';
  if (['aktif', 'hadir', 'terverifikasi', 'selesai'].includes(s)) cls = 'badge-green';
  else if (['menunggu scan', 'belum hadir', 'menunggu', 'belum dibuka', 'izin'].includes(s)) cls = 'badge-amber';
  else if (['alpha', 'alpa', 'tidak hadir', 'nonaktif', 'non-aktif', 'ditolak'].includes(s)) cls = 'badge-red';
  else if (['aktif sesi', 'sesi aktif', 'mengajar', 'dibuka', 'sakit'].includes(s)) cls = 'badge-blue';
  return `<span class="badge ${cls}">${esc(status || '-')}</span>`;
}

function statusPlain(status) {
  const s = String(status || '').toLowerCase();
  let cls = 'status-gray';
  if (s === 'hadir' || s === 'terverifikasi' || s === 'selesai') cls = 'status-green';
  else if (s === 'aktif' || s === 'mengajar' || s === 'sesi mengajar' || s === 'absen mandiri' || s === 'sakit') cls = 'status-blue';
  else if (s === 'menunggu scan' || s === 'belum hadir' || s === 'izin') cls = 'status-amber';
  else if (s === 'alpha' || s === 'alpa' || s === 'tidak hadir' || s === 'tidak mengajar') cls = 'status-red';
  return `<span class="status-text ${cls}">${esc(status || '-')}</span>`;
}

function optionsHTML(list, selected, placeholder) {
  let html = placeholder ? `<option value="">${esc(placeholder)}</option>` : '';
  for (const item of list || []) {
    const value = typeof item === 'object' && item !== null ? item.value : item;
    const label = typeof item === 'object' && item !== null ? item.label : item;
    const isSel = String(value) === String(selected ?? '');
    html += `<option value="${esc(value)}"${isSel ? ' selected' : ''}>${esc(label)}</option>`;
  }
  return html;
}

/* columns: [{ label, key?, w?, render?, cls? }] — kolom terakhir tanpa w akan mengisi sisa lebar */
function tableHTML(columns, rows, opts = {}) {
  const colgroup = columns.map((c) => (c.w ? `<col style="width:${c.w}px" />` : '<col />')).join('');
  const head = columns.map((c) => `<th>${esc(c.label)}</th>`).join('');
  let body;
  if (!rows || !rows.length) {
    body = `<tr><td colspan="${columns.length}" class="empty-cell">${esc(opts.empty || 'Belum ada data.')}</td></tr>`;
  } else {
    body = rows
      .map((row, idx) => {
        const cells = columns
          .map((c) => {
            let val;
            if (c.render) val = c.render(row, idx);
            else val = esc(row[c.key] ?? '-');
            return `<td class="${c.cls || ''}">${val}</td>`;
          })
          .join('');
        return `<tr>${cells}</tr>`;
      })
      .join('');
  }
  const minW = opts.minWidth ? ` style="min-width:${Number(opts.minWidth)}px"` : '';
  return `<div class="table-wrap ${opts.wrapClass || ''}"><table class="data"${minW}><colgroup>${colgroup}</colgroup><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function searchRowHTML(opts = {}) {
  const { id = 'list-search', value = '', placeholder = 'Cari berdasarkan kata kunci...' } = opts;
  return `
    <div class="search-row">
      <div class="search-box">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.65" y2="16.65"/></svg>
        <input id="${esc(id)}" type="text" placeholder="${esc(placeholder)}" value="${esc(value)}" autocomplete="off" />
      </div>
      <button type="button" class="btn btn-primary" id="${esc(id)}-btn">Cari</button>
    </div>`;
}

function bindSearch(root, id, onSearch) {
  const input = $('#' + id, root);
  const btn = $('#' + id + '-btn', root);
  const run = () => { if (input) onSearch(input.value.trim()); };
  if (btn) btn.addEventListener('click', run);
  if (input) input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); run(); }
  });
}

function passToggleHTML() {
  return `<button type="button" class="pass-toggle" data-toggle-password aria-label="Tampilkan password" aria-pressed="false" title="Tampilkan password">
    <svg class="icon-eye" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
    <svg class="icon-eye-off" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.4 0-10-7-10-7a21.8 21.8 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 5c6.4 0 10 7 10 7a21.8 21.8 0 0 1-3.17 4.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="2" y1="2" x2="22" y2="22"/></svg>
  </button>`;
}

function resetPassWrap(wrap) {
  if (!wrap) return;
  const input = wrap.querySelector('input');
  const btn = wrap.querySelector('.pass-toggle');
  if (input) input.type = 'password';
  if (btn) {
    btn.classList.remove('is-visible');
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Tampilkan password');
    btn.title = 'Tampilkan password';
  }
}

function actionsHTML(id, withDelete, name = '') {
  const attr = name ? ` data-name="${esc(name)}"` : '';
  return `<div class="row-actions"><button type="button" class="link link-plain" data-edit="${id}"${attr}>Edit</button>${
    withDelete ? `<button type="button" class="link link-plain link-danger" data-del="${id}"${attr}>Hapus</button>` : ''
  }</div>`;
}

/* ==================== API ==================== */

async function api(path, options = {}) {
  const { method = 'GET', body } = options;
  const headers = {};
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch('/api' + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch (err) {
    throw new Error('Tidak dapat terhubung ke server. Periksa koneksi Anda.');
  }
  let data = null;
  try { data = await res.json(); } catch (err) { data = null; }
  if (res.status === 401 && path !== '/auth/login' && state.token) {
    logoutLocal('Sesi Anda telah berakhir. Silakan masuk kembali.');
  }
  if (!res.ok) {
    const error = new Error((data && data.message) || 'Terjadi kesalahan pada server.');
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
}

async function downloadFile(path, fallbackName) {
  try {
    const res = await fetch('/api' + path, { headers: { Authorization: `Bearer ${state.token}` } });
    if (!res.ok) {
      let msg = 'Gagal mengunduh berkas.';
      try { const d = await res.json(); if (d && d.message) msg = d.message; } catch (e) { /* ignore */ }
      toast(msg, 'error');
      return;
    }
    const blob = await res.blob();
    const cd = res.headers.get('Content-Disposition') || '';
    const match = cd.match(/filename="?([^";]+)"?/i);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = match ? match[1] : fallbackName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  } catch (err) {
    toast('Gagal mengunduh berkas.', 'error');
  }
}

/* ==================== TOAST / MODAL / NOTIF ==================== */

let toastTimer = null;
function toast(message, type = 'info') {
  const el = $('#toast');
  if (!el) return;
  el.textContent = message;
  el.className = `toast show${type === 'error' ? ' error' : type === 'success' ? ' success' : ''}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3400);
}

function openModal(html) {
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-backdrop" data-backdrop>${html}</div>`;
  document.body.style.overflow = 'hidden';
  const backdrop = root.querySelector('[data-backdrop]');
  backdrop.addEventListener('mousedown', (e) => { if (e.target === backdrop) closeModal(); });
  $$('[data-modal-close]', root).forEach((b) => b.addEventListener('click', closeModal));
  const first = root.querySelector('input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea, #modal-confirm');
  if (first) setTimeout(() => { try { first.focus(); } catch (e) { /* ignore */ } }, 40);
}

function closeModal() {
  const root = $('#modal-root');
  if (root) root.innerHTML = '';
  document.body.style.overflow = '';
}

function confirmModal(opts) {
  const { title, message = '', confirmLabel = 'Ya', cancelLabel = 'Tidak', danger = false, layout = 'card', onConfirm } = opts;
  if (layout === 'logout') {
    openModal(`<div class="modal-card modal-confirm" role="dialog" aria-modal="true" aria-labelledby="logout-confirm-title">
        <div class="modal-confirm-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
        </div>
        <h3 id="logout-confirm-title">${esc(title)}</h3>
        ${message ? `<p class="modal-confirm-msg">${esc(message)}</p>` : ''}
        <div class="modal-confirm-actions">
          <button type="button" class="btn btn-ghost" data-modal-close>${esc(cancelLabel)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="modal-confirm">${esc(confirmLabel)}</button>
        </div>
      </div>`);
  } else {
    openModal(`<div class="modal-card">
        <h3>${esc(title)}</h3>
        ${message ? `<p class="modal-msg">${esc(message)}</p>` : ''}
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-modal-close>${esc(cancelLabel)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="modal-confirm">${esc(confirmLabel)}</button>
        </div>
      </div>`);
  }
  const btn = $('#modal-confirm');
  if (btn) {
    btn.focus();
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        await onConfirm();
        closeModal();
      } catch (err) {
        toast(err.message || 'Terjadi kesalahan.', 'error');
        btn.disabled = false;
      }
    });
  }
}

function closeNotif() {
  const pop = $('#notif-pop');
  if (pop) pop.hidden = true;
}

async function toggleNotif(e) {
  if (e) e.stopPropagation();
  const pop = $('#notif-pop');
  if (!pop) return;
  if (!pop.hidden) { pop.hidden = true; return; }
  pop.hidden = false;
  const body = $('#notif-pop-body');
  body.innerHTML = '<div class="notif-empty">Memuat notifikasi...</div>';
  try {
    let items = [];
    const role = state.user.role;
    if (role === 'mahasiswa') {
      const d = await api('/mahasiswa/dashboard');
      items = d.aktivitasTerbaru.slice(0, 4).map((a) => ({
        title: `Absensi ${a.mataKuliah}`,
        text: `${a.tanggal} • ${a.waktu} WIB • ${a.status}`
      }));
      if (!items.length) items = [{ title: 'Belum ada notifikasi', text: 'Aktivitas absensi Anda akan muncul di sini.' }];
    } else if (role === 'dosen') {
      const d = await api('/dosen/sesi');
      const aktif = d.sesi.filter((s) => s.status === 'aktif');
      items = aktif.map((s) => ({
        title: `Sesi aktif: ${s.mataKuliahNama} (${s.kelas})`,
        text: `${s.hadirCount}/${s.totalPeserta} mahasiswa sudah absen • ${s.tanggalLabel}`
      }));
      if (!items.length) items = [{ title: 'Tidak ada sesi aktif', text: 'Buka sesi absensi melalui menu Sesi Absensi.' }];
    } else {
      const d = await api('/admin/dashboard');
      items = [
        { title: `${d.stats.totalMahasiswa} mahasiswa terdaftar`, text: 'Kelola data melalui menu Data Mahasiswa.' },
        { title: `${d.stats.sesiAktif} sesi absensi aktif`, text: `${d.stats.totalMatkul} mata kuliah • ${d.stats.totalRuangan} ruangan` }
      ];
    }
    body.innerHTML = items
      .map((i) => `<div class="notif-item"><b>${esc(i.title)}</b><span>${esc(i.text)}</span></div>`)
      .join('');
  } catch (err) {
    body.innerHTML = `<div class="notif-empty">${esc(err.message || 'Gagal memuat notifikasi.')}</div>`;
  }
}

/* ==================== AUTH / SHELL ==================== */

function showScreen(id) {
  ['splash-screen', 'login-screen', 'app-screen'].forEach((sid) => {
    const el = document.getElementById(sid);
    if (el) el.classList.toggle('active', sid === id);
  });
}

function showLogin() {
  showScreen('login-screen');
  const errEl = $('#login-error');
  if (errEl) errEl.textContent = '';
  const ident = $('#identifier');
  if (ident) setTimeout(() => { try { ident.focus(); } catch (e) { /* ignore */ } }, 60);
}

function logoutLocal(message) {
  state.token = null;
  state.user = null;
  localStorage.removeItem('attendix_token');
  localStorage.removeItem('attendix_user');
  if (state.timerRef) { clearInterval(state.timerRef); state.timerRef = null; }
  closeModal();
  closeNotif();
  showScreen('login-screen');
  const errEl = $('#login-error');
  if (errEl) errEl.textContent = message || '';
  const pw = $('#password');
  if (pw) pw.value = '';
  resetPassWrap($('#login-form .pass-wrap'));
}

function applyUserToShell() {
  const u = state.user;
  if (!u) return;
  $('#user-initial').textContent = (u.nama || u.username || 'U').trim().charAt(0).toUpperCase();
  $('#user-role-label').textContent = ROLE_LABEL[u.role] || u.role;
}

function renderSidebar(activeId) {
  const role = state.user ? state.user.role : 'mahasiswa';
  const menu = MENU_BY_ROLE[role] || [];
  const nav = $('#sidebar-nav');
  nav.innerHTML = menu
    .map((m) => `<button type="button" class="nav-item${m.id === activeId ? ' active' : ''}" data-nav="${m.id}">${esc(m.label)}</button>`)
    .join('');
  $$('#sidebar-nav .nav-item').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.nav));
  });
}

async function prosesScanQrSesi() {
  let pending = null;
  try {
    const raw = sessionStorage.getItem('attendix_absen');
    if (!raw) return;
    pending = JSON.parse(raw);
    sessionStorage.removeItem('attendix_absen');
  } catch (e) { return; }
  if (!pending) return;
  if (!state.user || state.user.role !== 'mahasiswa') {
    toast('QR sesi absensi hanya dapat dipindai menggunakan akun mahasiswa.', 'error');
    return;
  }
  try {
    const res = await api('/mahasiswa/sesi/absen', {
      method: 'POST',
      body: { kode: pending.kode, sesiId: Number(pending.absen) }
    });
    toast(res.message || 'Presensi berhasil dicatat.', 'success');
  } catch (err) {
    toast(err.message || 'Gagal mencatat presensi.', 'error');
  }
}

async function enterApp() {
  applyUserToShell();
  showScreen('app-screen');
  await prosesScanQrSesi();
  await navigate('dashboard');
}

async function handleLogin(e) {
  if (e) e.preventDefault();
  const identifier = $('#identifier').value.trim();
  const password = $('#password').value;
  const errEl = $('#login-error');
  const btn = $('#login-submit');
  errEl.textContent = '';
  if (!identifier || !password) {
    errEl.textContent = 'Email/Username dan password wajib diisi.';
    return;
  }
  btn.disabled = true;
  const oldLabel = btn.textContent;
  btn.textContent = 'Memproses...';
  try {
    const res = await api('/auth/login', { method: 'POST', body: { identifier, password } });
    state.token = res.token;
    state.user = res.user;
    state.activeView = 'dashboard';
    state.params = {};
    state.search = {};
    state.mhsRekap = { semester: 'semua', mk: 'semua' };
    state.dosenRekap = { mkId: '', tanggal: '' };
    state.dosenPeriode = '';
    state.sesiMkId = null;
    state.mhsMatkulId = null;
    localStorage.setItem('attendix_token', res.token);
    localStorage.setItem('attendix_user', JSON.stringify(res.user));
    $('#login-form').reset();
    resetPassWrap($('#login-form .pass-wrap'));
    const toastEl = $('#toast');
    if (toastEl) toastEl.classList.remove('show');
    enterApp();
  } catch (err) {
    errEl.textContent = err.message || 'Login gagal. Silakan coba lagi.';
  } finally {
    btn.disabled = false;
    btn.textContent = oldLabel;
  }
}

/* ==================== ROUTER ==================== */

async function navigate(view, params = {}) {
  if (!state.token || !state.user) { showLogin(); return; }
  if (state.timerRef) { clearInterval(state.timerRef); state.timerRef = null; }
  closeModal();
  closeNotif();
  state.navSeq += 1;
  const seq = state.navSeq;
  state.activeView = view;
  state.params = params || {};
  const activeId = ACTIVE_MAP[view] || view;
  renderSidebar(activeId);
  const meta = getTitle(view);
  $('#page-title').textContent = meta.title;
  $('#page-subtitle').textContent = meta.subtitle;
  const vc = $('#view-container');
  vc.innerHTML = '<div class="loading-block"><div class="spinner"></div>Memuat data...</div>';
  window.scrollTo(0, 0);
  try {
    const loader = VIEWS[view];
    if (!loader) throw new Error('Halaman tidak ditemukan.');
    const result = await loader(state.params);
    if (seq !== state.navSeq) return;
    if (typeof result === 'string') {
      vc.innerHTML = result;
    } else if (result && typeof result === 'object') {
      vc.innerHTML = result.html;
      if (typeof result.bind === 'function') result.bind(vc);
    }
  } catch (err) {
    if (seq !== state.navSeq) return;
    if (!state.token) return;
    vc.innerHTML = `<div class="card"><div class="error-block">${esc(err.message || 'Gagal memuat data.')}</div></div>`;
  }
}

/* ==================== MAHASISWA VIEWS ==================== */

async function viewMhsDashboard() {
  const d = await api('/mahasiswa/dashboard');
  const hourWib = Number(
    new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).format(new Date())
  );
  const greet = hourWib < 11 ? 'Selamat pagi' : hourWib < 15 ? 'Selamat siang' : hourWib < 18 ? 'Selamat sore' : 'Selamat malam';
  const s = d.stats;
  const matkulCols = [
    { label: 'Kode', w: 96, key: 'kode' },
    { label: 'Mata Kuliah', w: 190, key: 'nama' },
    { label: 'Kelas', w: 84, key: 'kelas' },
    { label: 'Jadwal', w: 190, key: 'jadwal' },
    { label: 'Ruangan', w: 150, key: 'ruangan' },
    { label: 'Dosen', key: 'dosen' },
    {
      label: 'Aksi', w: 82, cls: 'cell-actions',
      render: (r) => `<div class="row-actions"><button type="button" class="link link-plain" data-pick-mk="${r.id}">Pilih</button></div>`
    }
  ];
  const cols = [
    { label: 'Tanggal', w: 254, key: 'tanggal' },
    { label: 'Mata Kuliah', w: 480, key: 'mataKuliah' },
    { label: 'Waktu', w: 240, render: (r) => esc(r.waktu ? `${r.waktu}` : '-') },
    { label: 'Status', render: (r) => statusPlain(r.status) }
  ];
  return {
    html: `
      <div class="greeting">
        <h2>${greet}, ${esc(state.user.nama)} 👋</h2>
        <p>Ringkasan aktivitas perkuliahan Anda hari ini.</p>
      </div>
      <div class="stat-row cols-3">
        <div class="stat-card"><div class="stat-value c-blue">${s.persentase}%</div><div class="stat-label">Kehadiran semester ini</div></div>
        <div class="stat-card"><div class="stat-value c-green">${s.pertemuanDiikuti}</div><div class="stat-label">Pertemuan diikuti</div></div>
        <div class="stat-card"><div class="stat-value c-purple">${s.matkulAktif}</div><div class="stat-label">Mata kuliah aktif</div></div>
      </div>
      <div class="card table-card mhs-matkul-card">
        <div class="table-card-head"><h3>Daftar Mata Kuliah</h3></div>
        ${tableHTML(matkulCols, d.mataKuliah, { empty: 'Belum ada mata kuliah terdaftar.', wrapClass: 'compact', minWidth: 830 })}
      </div>
      <div class="card activity-card">
        <h3>Aktivitas terbaru</h3>
        ${tableHTML(cols, d.aktivitasTerbaru, { empty: 'Belum ada aktivitas absensi.' })}
      </div>`,
    bind: (root) => {
      $$('[data-pick-mk]', root).forEach((b) =>
        b.addEventListener('click', () => {
          state.mhsMatkulId = Number(b.dataset.pickMk);
          navigate('mhs-matkul', { mkId: state.mhsMatkulId });
        })
      );
    }
  };
}

async function viewMhsMatkul(params) {
  const listRes = await api('/mahasiswa/mata-kuliah');
  const list = listRes.mataKuliah || [];
  const enrolled = list.filter((mk) => mk.terdaftar);
  const totalSks = enrolled.reduce((sum, mk) => sum + (Number(mk.sks) || 0), 0);

  const rowsHtml = list.length
    ? list.map((mk) => `
        <tr>
          <td class="cell-check">
            <label class="mk-check" title="Pilih ${esc(mk.nama)}">
              <input type="checkbox" data-mk-check value="${mk.id}" data-sks="${Number(mk.sks) || 0}"${mk.terdaftar ? ' checked' : ''} aria-label="Pilih ${esc(mk.nama)}" />
            </label>
          </td>
          <td>${esc(mk.kode)}</td>
          <td>${esc(mk.nama)}</td>
          <td>${esc(mk.sks)}</td>
          <td>${esc(mk.kelas || '-')}</td>
          <td>${esc(mk.jadwal || '-')}</td>
          <td>${esc(mk.ruangan && mk.ruangan !== '-' ? String(mk.ruangan).replace(/^Ruang\s+/i, '') : '-')}</td>
          <td>${esc(mk.dosen || '-')}</td>
        </tr>`).join('')
    : `<tr><td colspan="8" class="empty-cell">Belum ada mata kuliah yang tersedia.</td></tr>`;

  const pickCard = `
    <div class="card table-card mhs-mk-pick-card">
      <div class="table-card-head">
        <h3>Pilih Mata Kuliah yang Sedang Diambil</h3>
        <span class="badge badge-blue" data-mk-badge>${enrolled.length} mata kuliah • ${totalSks} SKS</span>
      </div>
      <p class="mhs-mk-note">Centang mata kuliah yang sedang Anda ambil, lalu klik <b>Simpan Pilihan</b>. Pilihan ini dipakai untuk daftar peserta kelas, presensi QR, dan rekap kehadiran Anda.</p>
      <div class="table-wrap compact">
        <table class="data" style="min-width:1040px">
          <colgroup>
            <col style="width:64px" /><col style="width:100px" /><col style="width:250px" /><col style="width:62px" />
            <col style="width:90px" /><col style="width:170px" /><col style="width:140px" /><col />
          </colgroup>
          <thead>
            <tr><th class="cell-check">Pilih</th><th>Kode</th><th>Mata Kuliah</th><th>SKS</th><th>Kelas</th><th>Jadwal</th><th>Ruangan</th><th>Dosen Pengampu</th></tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <div class="mhs-mk-save">
        <span class="mhs-mk-total">Total SKS dipilih: <b data-mk-sks>${totalSks}</b> SKS</span>
        <button type="button" class="btn btn-primary" id="btn-save-mk"${list.length ? '' : ' disabled'}>Simpan Pilihan</button>
      </div>
    </div>`;

  const headCard = `
    <div class="card page-head mhs-matkul-head">
      <div>
        <h2>Mata Kuliah</h2>
        <p>Pilih mata kuliah yang sedang Anda ambil, lalu lihat informasi dan kehadirannya.</p>
      </div>
    </div>`;

  if (!enrolled.length) {
    return {
      html: `${headCard}${pickCard}
        <div class="card table-card">
          <div class="empty-state">Belum ada mata kuliah yang dipilih. Centang mata kuliah di atas lalu klik <b>Simpan Pilihan</b>.</div>
        </div>`,
      bind: (root) => bindMhsMatkul(root)
    };
  }

  const wanted = params.mkId || state.mhsMatkulId;
  const selected = enrolled.find((m) => m.id === Number(wanted)) || enrolled[0];
  state.mhsMatkulId = selected.id;
  const detail = await api(`/mahasiswa/mata-kuliah/${selected.id}`);
  const m = detail.mataKuliah || selected;
  const pertemuan = detail.pertemuan || [];
  const opts = enrolled.map((mk) => ({ value: mk.id, label: `${mk.kode} - ${mk.nama} (${mk.kelas})` }));
  const cols = [
    { label: 'No.', w: 70, render: (r, i) => String(i + 1).padStart(2, '0') },
    { label: 'Tanggal', w: 220, key: 'tanggal' },
    { label: 'Jam Kuliah', w: 170, render: (r) => `${esc(dotTime(r.waktuBuka))} WIB` },
    { label: 'Sesi', w: 160, render: (r) => statusPlain(r.statusSesi) },
    { label: 'Kehadiran', w: 190, render: (r) => statusPlain(r.status) },
    { label: 'Waktu Absen', render: (r) => esc(r.waktuScan && r.waktuScan !== '-' ? `${r.waktuScan} WIB` : '-') }
  ];
  const sesiBadge = m.adaSesiAktif
    ? '<span class="badge badge-green">Sesi sedang aktif</span>'
    : '<span class="badge badge-gray">Tidak ada sesi aktif</span>';
  return {
    html: `
      ${headCard}
      ${pickCard}
      <div class="mhs-mk-detail-head">
        <h3>Detail Mata Kuliah Terpilih</h3>
        <div class="head-actions mhs-mk-picker">
          <label for="mhs-mk-pick">Lihat Mata Kuliah</label>
          <select id="mhs-mk-pick" class="select w-400">${optionsHTML(opts, selected.id)}</select>
        </div>
      </div>
      <div class="detail-grid">
        <div class="card detail-card">
          <h3>Informasi Mata Kuliah</h3>
          <div class="info-rows">
            <div class="info-row"><span class="k">Kode Mata Kuliah</span><span class="v">${esc(m.kode)}</span></div>
            <div class="info-row"><span class="k">Nama Mata Kuliah</span><span class="v">${esc(m.nama)}</span></div>
            <div class="info-row"><span class="k">SKS</span><span class="v">${esc(m.sks)} SKS</span></div>
            <div class="info-row"><span class="k">Semester</span><span class="v">${esc(m.semester)}</span></div>
            <div class="info-row"><span class="k">Kelas</span><span class="v">${esc(m.kelas)}</span></div>
            <div class="info-row"><span class="k">Jadwal</span><span class="v">${esc(m.jadwal)}</span></div>
            <div class="info-row"><span class="k">Ruangan</span><span class="v">${esc(m.ruangan)}</span></div>
            <div class="info-row"><span class="k">Dosen Pengampu</span><span class="v">${esc(m.dosen)}</span></div>
          </div>
        </div>
        <div class="card detail-card">
          <h3>Ringkasan Kehadiran</h3>
          <div class="mhs-mk-status">${sesiBadge}</div>
          <div class="info-rows">
            <div class="info-row"><span class="k">Total Pertemuan</span><span class="v">${m.totalPertemuan}</span></div>
            <div class="info-row"><span class="k">Hadir</span><span class="v" style="color:var(--green)">${m.hadir}</span></div>
            <div class="info-row"><span class="k">Izin</span><span class="v" style="color:#B45309">${m.izin}</span></div>
            <div class="info-row"><span class="k">Sakit</span><span class="v" style="color:var(--blue)">${m.sakit}</span></div>
            <div class="info-row"><span class="k">Alpa</span><span class="v" style="color:var(--red)">${m.alpa}</span></div>
            <div class="info-row"><span class="k">Persentase Kehadiran</span><span class="v">${m.persentase}%</span></div>
          </div>
        </div>
      </div>
      <div class="card table-card">
        <div class="table-card-head"><h3>Riwayat Pertemuan</h3></div>
        ${tableHTML(cols, pertemuan, {
          empty: 'Belum ada pertemuan untuk mata kuliah ini.',
          wrapClass: 'compact',
          minWidth: 880
        })}
      </div>`,
    bind: (root) => {
      bindMhsMatkul(root);
      const pick = $('#mhs-mk-pick', root);
      if (pick) pick.addEventListener('change', () => {
        state.mhsMatkulId = Number(pick.value);
        navigate('mhs-matkul', { mkId: state.mhsMatkulId });
      });
    }
  };
}

function bindMhsMatkul(root) {
  const checks = $$('[data-mk-check]', root);
  const sksEl = $('[data-mk-sks]', root);
  const badgeEl = $('[data-mk-badge]', root);
  const syncTotal = () => {
    const picked = checks.filter((c) => c.checked);
    const sks = picked.reduce((sum, c) => sum + (Number(c.dataset.sks) || 0), 0);
    if (sksEl) sksEl.textContent = String(sks);
    if (badgeEl) badgeEl.textContent = `${picked.length} mata kuliah • ${sks} SKS`;
  };
  checks.forEach((c) => c.addEventListener('change', syncTotal));

  const saveBtn = $('#btn-save-mk', root);
  if (saveBtn) saveBtn.addEventListener('click', async () => {
    const ids = checks.filter((c) => c.checked).map((c) => Number(c.value));
    saveBtn.disabled = true;
    const originalText = saveBtn.textContent;
    saveBtn.textContent = 'Menyimpan...';
    try {
      const res = await api('/mahasiswa/mata-kuliah/pilihan', {
        method: 'PUT',
        body: { mataKuliahIds: ids }
      });
      toast(res.message || 'Pilihan mata kuliah berhasil disimpan.', 'success');
      if (state.mhsMatkulId && !ids.includes(Number(state.mhsMatkulId))) state.mhsMatkulId = null;
      await navigate('mhs-matkul', state.mhsMatkulId ? { mkId: state.mhsMatkulId } : {});
    } catch (err) {
      toast(err.message || 'Gagal menyimpan pilihan mata kuliah.', 'error');
      saveBtn.disabled = false;
      saveBtn.textContent = originalText;
    }
  });
}

async function viewQrList() {
  const q = state.search['qr-list'] || '';
  const d = await api('/mahasiswa/qr-list' + (q ? '?q=' + encodeURIComponent(q) : ''));
  const cols = [
    { label: 'Nama', w: 400, key: 'nama' },
    { label: 'Kelas', w: 587, render: (r) => esc(r.kelas || '-') },
    { label: 'QR', render: (r) => `<button type="button" class="link link-plain" data-qr="${r.id}">Lihat QR</button>` }
  ];
  return {
    html: `
      <div class="card table-card qr-list-card">
        <div class="table-card-head">
          <div><h3>Data Mahasiswa</h3><p class="card-sub">Cari mahasiswa lalu unduh QR absensi.</p></div>
        </div>
        ${searchRowHTML({ id: 'qr-search', value: q, placeholder: 'Cari nama, NIM, atau kelas...' })}
        ${tableHTML(cols, d.mahasiswa, { empty: q ? 'Data mahasiswa yang dicari tidak ditemukan.' : 'Data mahasiswa tidak ditemukan.', wrapClass: 'compact' })}
      </div>`,
    bind: (root) => {
      bindSearch(root, 'qr-search', (val) => {
        state.search['qr-list'] = val;
        navigate('qr-list');
      });
      $$('[data-qr]', root).forEach((b) =>
        b.addEventListener('click', () => navigate('qr-detail', { userId: Number(b.dataset.qr) }))
      );
    }
  };
}

async function viewQrDetail(params) {
  const userId = params.userId || state.user.id;
  const d = await api(`/mahasiswa/qr/${userId}`);
  const badge = d.sesiAktif
    ? '<span class="status-text status-green qr-sesi-label">Sesi aktif</span>'
    : '<span class="status-text status-gray qr-sesi-label">Sesi tidak aktif</span>';
  return {
    html: `
      <div class="card qr-detail-card">
        <h3>QR Absensi</h3>
        <div class="qr-layout">
          <div class="qr-frame">
            <img src="${d.qrDataUrl}" alt="QR Absensi ${esc(d.user.nama)}" />
            <div class="qr-caption">
              <strong>QR CODE ABSENSI</strong>
              <span>Tunjukkan QR ini sesuai instruksi dosen.</span>
            </div>
          </div>
          <div class="qr-meta">
            ${badge}
            <h3>${esc(d.user.nama)}</h3>
            <div class="nim">NIM: ${esc(d.user.nimNidn)}</div>
            <div class="qr-actions">
              <button type="button" class="btn btn-primary" data-download>Unduh QR</button>
              <button type="button" class="btn btn-ghost" data-back>Kembali</button>
            </div>
          </div>
        </div>
      </div>`,
    bind: (root) => {
      $$('[data-back]', root).forEach((b) => b.addEventListener('click', () => navigate('qr-list')));
      const dl = $('[data-download]', root);
      if (dl) dl.addEventListener('click', () => {
        const a = document.createElement('a');
        a.href = d.qrDataUrl;
        a.download = `QR-${d.user.nimNidn}-${String(d.user.nama).replace(/\s+/g, '_')}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast('QR Code berhasil diunduh.', 'success');
      });
    }
  };
}

async function viewStatus() {
  const d = await api('/mahasiswa/status');
  const cols = [
    { label: 'Tanggal', w: 227, key: 'tanggal' },
    { label: 'Mata Kuliah', w: 400, key: 'mataKuliah' },
    { label: 'Jadwal', w: 253, key: 'jadwal' },
    { label: 'Status', w: 227, render: (r) => statusPlain(r.status) },
    { label: 'Waktu', render: (r) => esc(r.waktu || '-') }
  ];
  return `
    <div class="card table-card">
      <div class="table-card-head">
        <div><h3>Status Absensi</h3><p class="card-sub">Status kehadiran untuk perkuliahan semester berjalan.</p></div>
      </div>
      ${tableHTML(cols, d.items.map((it) => ({ ...it, jadwal: dotTime(it.jadwal) })), { empty: 'Belum ada data absensi.', wrapClass: 'compact' })}
    </div>`;
}

async function viewRekapMhs() {
  const f = state.mhsRekap;
  const q = new URLSearchParams({ semester: f.semester || 'semua', mataKuliahId: f.mk || 'semua' });
  const d = await api('/mahasiswa/rekap?' + q.toString());
  const semList = d.semesters || [];
  const mkList = d.mataKuliahOptions || [];
  const currentMk = mkList.some((m) => String(m.id) === String(f.mk)) ? f.mk : 'semua';
  const cols = [
    { label: 'Mata Kuliah', w: 400, key: 'nama' },
    { label: 'Hadir', w: 520, render: (r) => esc(r.hadir) },
    { label: 'Persentase', render: (r) => `${esc(r.persentase)}%` }
  ];
  return {
    html: `
      <div class="card filter-card rekap-mhs-filter">
        <h3>Filter Rekap Absensi</h3>
        <p>Pilih semester dan mata kuliah untuk melihat rekap.</p>
        <div class="filter-row">
          <div class="field">
            <label for="rk-sem">Semester</label>
            <select id="rk-sem" class="select w-294">${optionsHTML([{ value: 'semua', label: 'Semua Semester' }, ...semList], f.semester || 'semua')}</select>
          </div>
          <div class="field">
            <label for="rk-mk">Mata Kuliah</label>
            <select id="rk-mk" class="select w-400">${optionsHTML([{ value: 'semua', label: 'Semua Mata Kuliah' }, ...mkList.map((m) => ({ value: m.id, label: m.nama }))], currentMk)}</select>
          </div>
          <button class="btn btn-primary" id="rk-apply" type="button">Terapkan</button>
        </div>
      </div>
      <div class="rekap-stats">
        <div class="rekap-stat"><div class="title">Total Pertemuan</div><div class="value c-blue">${d.stats.totalPertemuan}</div><div class="sub">Pertemuan</div></div>
        <div class="rekap-stat"><div class="title">Kehadiran</div><div class="value c-green">${d.stats.hadir}</div><div class="sub">Hadir</div></div>
        <div class="rekap-stat"><div class="title">Persentase</div><div class="value c-purple">${d.stats.persentase}%</div><div class="sub">Kehadiran</div></div>
      </div>
      <div class="card table-card">
        <div class="table-card-head"><h3>Rekap per mata kuliah</h3></div>
        ${tableHTML(cols, d.perMatkul, { empty: 'Belum ada data rekap untuk filter ini.', wrapClass: 'compact' })}
        <div class="table-foot foot-wide"><button class="btn btn-primary" id="rk-export" type="button">Unduh Rekap</button></div>
      </div>`,
    bind: (root) => {
      const semSel = $('#rk-sem', root);
      const mkSel = $('#rk-mk', root);
      semSel.addEventListener('change', () => { mkSel.value = 'semua'; });
      $('#rk-apply', root).addEventListener('click', () => {
        state.mhsRekap = { semester: semSel.value, mk: mkSel.value };
        navigate('rekap');
      });
      $('#rk-export', root).addEventListener('click', () => {
        downloadFile('/mahasiswa/rekap/export?' + q.toString(), 'rekap-absensi-mahasiswa.csv');
      });
    }
  };
}

/* ==================== DOSEN VIEWS ==================== */

function konfirmasiAbsenDosen(mkId, nama, targetView = 'absen-dosen') {
  confirmModal({
    title: 'Absen mengajar sekarang?',
    message: `Kehadiran mengajar Anda untuk mata kuliah ${nama || 'ini'} akan dicatat sesuai mata kuliah dan jam saat ini.`,
    confirmLabel: 'Absen Sekarang',
    cancelLabel: 'Batal',
    onConfirm: async () => {
      const res = await api('/dosen/absen', { method: 'POST', body: { mataKuliahId: mkId } });
      toast(res.message || 'Absen mengajar berhasil dicatat.', 'success');
      await navigate(targetView);
    }
  });
}

function absenDosenBadge(m) {
  if (m.status === 'sudah') {
    if (m.absen && m.absen.keterangan === 'Tidak Mengajar') return '<span class="badge badge-red">Tidak Mengajar</span>';
    return '<span class="badge badge-green">Sudah Absen</span>';
  }
  if (m.status === 'bisa') return '<span class="badge badge-blue">Absen Dibuka</span>';
  if (m.status === 'belum-waktu') return '<span class="badge badge-amber">Belum Waktunya</span>';
  if (m.status === 'berakhir') return '<span class="badge badge-red">Waktu Berakhir</span>';
  if (m.status === 'tanpa-jadwal') return '<span class="badge badge-gray">Belum Ada Jadwal</span>';
  return '<span class="badge badge-gray">Bukan Hari Ini</span>';
}

function lokasiCellHTML(lokasi) {
  if (!lokasi || lokasi.lat === undefined || lokasi.lat === null || lokasi.lng === undefined || lokasi.lng === null) return '-';
  const lat = Number(lokasi.lat);
  const lng = Number(lokasi.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '-';
  const accRaw = Number(lokasi.accuracy);
  const acc = Number.isFinite(accRaw) && accRaw > 0 ? `Akurasi ±${Math.round(accRaw)} m` : 'Buka di Google Maps';
  return `<a class="link link-plain lokasi-link" href="https://www.google.com/maps?q=${lat},${lng}" target="_blank" rel="noopener" title="${esc(acc)}">${lat.toFixed(5)}, ${lng.toFixed(5)}</a>`;
}

function ambilLokasiBrowser() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator) || !navigator.geolocation) {
      reject(new Error('Browser Anda tidak mendukung akses lokasi.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy
      }),
      (err) => {
        let msg = 'Akses lokasi ditolak. Aktifkan izin lokasi pada browser (memerlukan HTTPS atau localhost) untuk melanjutkan absen.';
        if (err && err.code === 2) msg = 'Lokasi tidak tersedia. Pastikan GPS / layanan lokasi perangkat aktif.';
        else if (err && err.code === 3) msg = 'Permintaan lokasi habis waktu. Tekan "Ambil Ulang" untuk mencoba lagi.';
        reject(new Error(msg));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  });
}

function openKehadiranModal(list) {
  const mkList = list || [];
  if (!mkList.length) {
    toast('Belum ada mata kuliah yang Anda ampu.', 'error');
    return;
  }
  const opts = mkList.map((m) => ({
    value: m.id,
    label: `${m.kode} - ${m.nama} (${m.kelas}) • ${m.hari !== '-' ? `${m.hari} ${dotTime(m.jamMulai)}–${dotTime(m.jamSelesai)}` : 'Jadwal belum diatur'}`
  }));
  openModal(`
    <div class="modal-card kehadiran-modal-card">
      <div class="modal-head">
        <div>
          <h3>Tambah Kehadiran</h3>
          <p>Catat kehadiran mengajar Anda. Akses lokasi wajib diaktifkan saat mencatat kehadiran untuk mengurangi kecurangan.</p>
        </div>
        <button type="button" class="modal-close" data-modal-close aria-label="Tutup">×</button>
      </div>
      <form class="modal-form" id="kehadiran-form" novalidate>
        <div class="field">
          <label for="kh-matkul">Mata Kuliah<span class="req">*</span></label>
          <select class="select" id="kh-matkul" name="mataKuliahId" required>${optionsHTML(opts, '')}</select>
        </div>
        <div class="field">
          <label>Keterangan<span class="req">*</span></label>
          <div class="kehadiran-keterangan" role="radiogroup" aria-label="Pilih keterangan kehadiran">
            <label class="kehadiran-opt kehadiran-opt-mengajar">
              <input type="radio" name="kh-keterangan" value="Mengajar" checked />
              <span class="kehadiran-opt-body"><strong>Mengajar</strong><small>Dosen melaksanakan perkuliahan</small></span>
            </label>
            <label class="kehadiran-opt kehadiran-opt-tidak">
              <input type="radio" name="kh-keterangan" value="Tidak Mengajar" />
              <span class="kehadiran-opt-body"><strong>Tidak Mengajar</strong><small>Dosen tidak melaksanakan perkuliahan</small></span>
            </label>
          </div>
        </div>
        <div class="field">
          <label>Akses Lokasi<span class="req">*</span></label>
          <div class="kehadiran-lokasi" id="kh-lokasi" data-state="loading">
            <div class="kh-lokasi-info">
              <strong id="kh-lokasi-title">Mengambil lokasi...</strong>
              <span id="kh-lokasi-detail">Izinkan browser mengakses lokasi Anda saat diminta.</span>
            </div>
            <button type="button" class="link link-plain" id="kh-lokasi-refresh">Ambil Ulang</button>
          </div>
          <span class="form-hint">Koordinat lokasi (latitude, longitude) dan akurasi akan disimpan bersama catatan kehadiran.</span>
        </div>
        <div class="form-error" id="kh-error"></div>
        <div class="modal-actions" style="margin-top:8px">
          <button type="button" class="btn btn-ghost" data-modal-close>Batal</button>
          <button type="submit" class="btn btn-primary" id="kh-submit" disabled>Simpan Kehadiran</button>
        </div>
      </form>
    </div>`);

  const form = document.getElementById('kehadiran-form');
  if (!form) return;
  const lokasiBox = form.querySelector('#kh-lokasi');
  const lokasiTitle = form.querySelector('#kh-lokasi-title');
  const lokasiDetail = form.querySelector('#kh-lokasi-detail');
  const refreshBtn = form.querySelector('#kh-lokasi-refresh');
  const errBox = form.querySelector('#kh-error');
  const submitBtn = form.querySelector('#kh-submit');
  let lokasiData = null;
  let lokasiLoading = false;

  const setError = (msg) => {
    errBox.textContent = msg || '';
    errBox.classList.toggle('show', !!msg);
  };

  const mintaLokasi = async () => {
    if (lokasiLoading) return;
    lokasiLoading = true;
    lokasiData = null;
    submitBtn.disabled = true;
    lokasiBox.dataset.state = 'loading';
    lokasiBox.classList.remove('is-error', 'is-ok');
    lokasiTitle.textContent = 'Mengambil lokasi...';
    lokasiDetail.textContent = 'Izinkan browser mengakses lokasi Anda saat diminta.';
    setError('');
    try {
      const loc = await ambilLokasiBrowser();
      if (!lokasiBox.isConnected) return;
      lokasiData = loc;
      lokasiBox.dataset.state = 'ok';
      lokasiBox.classList.add('is-ok');
      lokasiTitle.textContent = 'Lokasi ditemukan';
      const acc = Number.isFinite(Number(loc.accuracy)) ? ` • Akurasi ±${Math.round(Number(loc.accuracy))} m` : '';
      lokasiDetail.textContent = `${loc.lat.toFixed(6)}, ${loc.lng.toFixed(6)}${acc}`;
      submitBtn.disabled = false;
    } catch (err) {
      if (!lokasiBox.isConnected) return;
      lokasiBox.dataset.state = 'error';
      lokasiBox.classList.add('is-error');
      lokasiTitle.textContent = 'Lokasi tidak dapat diakses';
      lokasiDetail.textContent = err.message || 'Akses lokasi gagal.';
      setError(err.message || 'Akses lokasi wajib diaktifkan untuk mencatat kehadiran.');
    } finally {
      lokasiLoading = false;
    }
  };

  refreshBtn.addEventListener('click', mintaLokasi);
  mintaLokasi();

  let submitting = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitting) return;
    const mkId = Number(form.querySelector('#kh-matkul').value);
    const ketEl = form.querySelector('input[name="kh-keterangan"]:checked');
    if (!mkId || !ketEl) {
      setError('Pilih mata kuliah dan keterangan kehadiran.');
      return;
    }
    if (!lokasiData) {
      setError('Lokasi belum didapat. Aktifkan akses lokasi lalu tekan "Ambil Ulang".');
      return;
    }
    submitting = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'Menyimpan...';
    setError('');
    try {
      const res = await api('/dosen/kehadiran', {
        method: 'POST',
        body: {
          mataKuliahId: mkId,
          keterangan: ketEl.value,
          lokasi: { lat: lokasiData.lat, lng: lokasiData.lng, accuracy: lokasiData.accuracy }
        }
      });
      closeModal();
      toast(res.message || 'Kehadiran berhasil dicatat.', 'success');
      navigate('absen-dosen');
    } catch (err) {
      if (form.isConnected) {
        setError(err.message || 'Gagal menyimpan kehadiran.');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Simpan Kehadiran';
        form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else {
        toast(err.message || 'Gagal menyimpan kehadiran.', 'error');
      }
    } finally {
      submitting = false;
    }
  });
}

async function viewAbsenDosen() {
  const d = await api('/dosen/absen');
  const now = d.now || {};
  const list = d.mataKuliah || [];
  const r = d.ringkasan || {};
  const hariIniList = list
    .filter((m) => m.hariIni)
    .slice()
    .sort((a, b) => String(a.jamMulai).localeCompare(String(b.jamMulai)));
  const lainList = list.filter((m) => !m.hariIni);

  const colsToday = [
    { label: 'Jam Kuliah', w: 120, render: (m) => `${esc(dotTime(m.jamMulai))}–${esc(dotTime(m.jamSelesai))}` },
    {
      label: 'Mata Kuliah', w: 310,
      render: (m) => `${esc(m.nama)} <span class="cell-sub-inline">• ${esc(m.kode)} • ${esc(m.kelas)}</span>`
    },
    { label: 'Ruangan', w: 130, key: 'ruangan' },
    { label: 'Jendela Absen', w: 145, render: (m) => `${esc(dotTime(m.jamBuka))}–${esc(dotTime(m.jamSelesai))} WIB` },
    { label: 'Status', w: 150, render: (m) => absenDosenBadge(m) },
    {
      label: 'Aksi', cls: 'cell-actions', w: 205,
      render: (m) => {
        if (m.status === 'sudah') {
          const waktu = m.absen ? m.absen.waktu : '-';
          if (m.absen && m.absen.keterangan === 'Tidak Mengajar') {
            return `<span class="absen-done-text absen-done-tidak">Tidak Mengajar</span> <span class="absen-done-time">${esc(waktu)} WIB</span>`;
          }
          return `<span class="absen-done-text">Tercatat pukul ${esc(waktu)} WIB</span>`;
        }
        if (m.status === 'bisa') {
          return `<button type="button" class="btn btn-primary btn-sm" data-absen-mk="${m.id}" data-absen-nama="${esc(m.nama)}">Absen Sekarang</button>`;
        }
        const label = m.status === 'belum-waktu' ? 'Belum Waktunya' : m.status === 'berakhir' ? 'Waktu Berakhir' : 'Tidak Tersedia';
        return `<button type="button" class="btn btn-ghost btn-sm" disabled>${label}</button>`;
      }
    }
  ];

  const riwayat = d.riwayat || [];
  const colsRiwayat = [
    { label: 'Tanggal', w: 135, key: 'tanggalLabel' },
    { label: 'Jam', w: 100, render: (m) => `${esc(dotTime(m.waktu))} WIB` },
    {
      label: 'Mata Kuliah', w: 320,
      render: (m) => `${esc(m.mataKuliah)} <span class="cell-sub-inline">• ${esc(m.kode)} • ${esc(m.kelas)}</span>`
    },
    { label: 'Keterangan', w: 155, render: (m) => statusPlain(m.keterangan) },
    { label: 'Status', w: 130, render: (m) => statusPlain(m.status) },
    { label: 'Lokasi', cls: 'cell-lokasi', render: (m) => lokasiCellHTML(m.lokasi) }
  ];

  const colsLain = [
    { label: 'Hari', w: 95, key: 'hari' },
    { label: 'Jam', w: 115, render: (m) => (m.status === 'tanpa-jadwal' ? '-' : `${esc(dotTime(m.jamMulai))}–${esc(dotTime(m.jamSelesai))}`) },
    {
      label: 'Mata Kuliah', w: 310,
      render: (m) => `${esc(m.nama)} <span class="cell-sub-inline">• ${esc(m.kode)} • ${esc(m.kelas)}</span>`
    },
    { label: 'Ruangan', w: 130, key: 'ruangan' },
    { label: 'Status', w: 150, render: (m) => absenDosenBadge(m) },
    { label: 'Keterangan', render: (m) => `<span class="absen-note-text">${esc(m.pesan || '-')}</span>` }
  ];

  return {
    html: `
      <div class="card page-head absen-dosen-head">
        <div>
          <h2>Absen Mengajar</h2>
          <p>Catat kehadiran mengajar Anda sesuai mata kuliah dan jam jadwal kuliah.</p>
        </div>
        <div class="absen-head-right">
          <div class="absen-clock-card">
            <span class="absen-clock-label">Waktu sekarang (WIB)</span>
            <strong data-absen-clock>${esc(now.jam || '-')}</strong>
            <span class="absen-clock-date">${esc(now.hari || '-')}, ${esc(now.tanggalLabel || '-')}</span>
          </div>
          <button type="button" class="btn btn-primary" id="btn-tambah-kehadiran">+ Tambah Kehadiran</button>
        </div>
      </div>
      <div class="stat-row cols-4">
        <div class="stat-card tall"><div class="stat-value c-blue">${esc(r.jadwalHariIni ?? 0)}</div><div class="stat-label">Jadwal mengajar hari ini</div></div>
        <div class="stat-card tall"><div class="stat-value c-green">${esc(r.sudahAbsen ?? 0)}</div><div class="stat-label">Sudah absen hari ini</div></div>
        <div class="stat-card tall"><div class="stat-value c-amber">${esc(r.bisaAbsen ?? 0)}</div><div class="stat-label">Bisa absen sekarang</div></div>
        <div class="stat-card tall"><div class="stat-value c-purple">${esc(r.totalMatkul ?? list.length)}</div><div class="stat-label">Mata kuliah diampu</div></div>
      </div>
      <div class="card table-card absen-dosen-card">
        <div class="table-card-head">
          <h3>Jadwal Mengajar Hari Ini</h3>
          <span class="badge badge-blue">${esc(now.hari || '-')}, ${esc(now.tanggalLabel || '-')}</span>
        </div>
        <p class="absen-dosen-note">Absen dibuka <b>${esc(d.toleransiMenit ?? 30)} menit sebelum</b> jam kuliah dimulai hingga jam kuliah berakhir, dan hanya dapat dilakukan satu kali untuk setiap mata kuliah pada hari jadwalnya.</p>
        ${tableHTML(colsToday, hariIniList, {
          empty: `Tidak ada jadwal mengajar pada hari ${now.hari || 'ini'}.`,
          wrapClass: 'compact',
          minWidth: 1060
        })}
      </div>
      ${lainList.length ? `
      <div class="card table-card absen-dosen-card">
        <div class="table-card-head"><h3>Jadwal Mata Kuliah Lain</h3></div>
        <p class="absen-dosen-note">Daftar seluruh mata kuliah yang Anda ampu beserta jadwalnya. Tombol absen hanya aktif pada hari dan jam sesuai jadwal.</p>
        ${tableHTML(colsLain, lainList, {
          empty: 'Belum ada mata kuliah lain.',
          wrapClass: 'compact',
          minWidth: 1030
        })}
      </div>` : ''}
      <div class="card table-card absen-dosen-card">
        <div class="table-card-head">
          <h3>Riwayat Kehadiran Terbaru</h3>
          <span class="badge badge-gray">${riwayat.length} catatan terakhir</span>
        </div>
        <p class="absen-dosen-note">Riwayat kehadiran mengajar Anda beserta keterangan dan titik lokasi saat absen dicatat.</p>
        ${tableHTML(colsRiwayat, riwayat, {
          empty: 'Belum ada riwayat kehadiran mengajar.',
          wrapClass: 'compact',
          minWidth: 960
        })}
      </div>`,
    bind: (root) => {
      const btnTambah = $('#btn-tambah-kehadiran', root);
      if (btnTambah) btnTambah.addEventListener('click', () => openKehadiranModal(list));
      const clockEl = $('[data-absen-clock]', root);
      if (clockEl) {
        const tick = () => {
          try {
            clockEl.textContent = new Intl.DateTimeFormat('id-ID', {
              timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
            }).format(new Date()).replace(/:/g, '.');
          } catch (e) { /* ignore */ }
        };
        tick();
        state.timerRef = setInterval(tick, 1000);
      }
      $$('[data-absen-mk]', root).forEach((b) =>
        b.addEventListener('click', () =>
          konfirmasiAbsenDosen(Number(b.dataset.absenMk), b.dataset.absenNama || 'mata kuliah ini')
        )
      );
    }
  };
}

async function viewDosenDashboard() {
  const d = await api('/dosen/dashboard');
  const s = d.stats;
  const p = d.perkuliahanHariIni;
  const listHariIni = Array.isArray(d.perkuliahanHariIniList) ? d.perkuliahanHariIniList : (p ? [p] : []);
  const cols = [
    { label: 'Mata Kuliah', w: 347, key: 'mataKuliah' },
    { label: 'Kelas', w: 186, key: 'kelas' },
    { label: 'Tanggal', w: 280, key: 'tanggal' },
    { label: 'Hadir', w: 214, key: 'hadir' },
    { label: 'Status', render: (r) => statusPlain(r.status) }
  ];
  const itemHTML = (p) => {
    const active = !!(p && p.sesiId);
    const infoText = p ? String(p.info || '')
      .replace(/(\d{1,2}:\d{2})\s*[-–—]\s*(\d{1,2}:\d{2})/g, (m, a, b) => jamRange(a, b)) : '';
    const absen = p && p.absen ? p.absen : null;
    if (!p) return '<div class="perkuliahan-empty">Belum ada mata kuliah yang Anda ampu. Tambahkan melalui menu Mata Kuliah.</div>';
    return `
      <div class="perkuliahan-item">
        <div class="course-name">${esc(p.nama)}</div>
        <div class="course-info">${esc(infoText)}</div>
        <div class="perkuliahan-status">
          <span class="badge ${active ? 'badge-green' : 'badge-amber'}">${active ? 'Sesi aktif' : 'Belum dibuka'}</span>
          ${absen && absen.sudahAbsen
            ? (absen.keterangan === 'Tidak Mengajar'
              ? `<span class="badge badge-red">Tidak Mengajar${absen.waktu ? ` pukul ${esc(absen.waktu)}` : ''}</span>`
              : `<span class="badge badge-blue">Sudah absen${absen.waktu ? ` pukul ${esc(absen.waktu)}` : ''}</span>`)
            : ''}
        </div>
        ${absen && absen.pesan ? `<div class="absen-dash-note">${esc(absen.pesan)}</div>` : ''}
        <div class="card-actions">
          ${absen && absen.bisaAbsen ? `<button type="button" class="btn btn-outline" data-absen-dashboard="${p.id}" data-absen-nama="${esc(p.nama)}">Absen Mengajar</button>` : ''}
          <button type="button" class="btn btn-primary" data-open-sesi="${p.id}" data-sesi-aktif="${active ? '1' : '0'}">${active ? 'Lihat Sesi Absensi' : 'Buka Sesi Absensi'}</button>
          <button type="button" class="btn btn-ghost" data-detail="${p.id}">Lihat Mata Kuliah</button>
        </div>
      </div>`;
  };
  const perkuliahan = listHariIni.length
    ? listHariIni.map(itemHTML).join('')
    : '<div class="perkuliahan-empty">Tidak ada jadwal mengajar hari ini. Daftar seluruh mata kuliah yang Anda ampu tersedia di menu Mata Kuliah.</div>';
  const quickCols = [
    { label: 'No', w: 48, render: (r, i) => i + 1 },
    { label: 'Menu', render: (r) => esc(r.label) },
    {
      label: 'Aksi', w: 88,
      render: (r) => `<div class="row-actions"><button type="button" class="link link-plain" data-go="${esc(r.go)}">Buka</button></div>`
    }
  ];
  const quickLinks = [
    { label: 'Absen mengajar sesuai jadwal', go: 'absen-dosen' },
    { label: 'Rekap kehadiran mahasiswa', go: 'rekap-mahasiswa' },
    { label: 'Rekap kehadiran dosen', go: 'rekap-dosen' },
    { label: 'Kelola sesi yang sedang berjalan', go: 'sesi' }
  ];
  return {
    html: `
      <div class="stat-row cols-4">
        <div class="stat-card tall"><div class="stat-value c-blue">${s.matkulDiampu}</div><div class="stat-label">Mata kuliah diampu</div></div>
        <div class="stat-card tall"><div class="stat-value c-green">${s.sesiHariIni}</div><div class="stat-label">Sesi hari ini</div></div>
        <div class="stat-card tall"><div class="stat-value c-amber">${s.rataRataKehadiran}%</div><div class="stat-label">Rata-rata kehadiran</div></div>
        <div class="stat-card tall"><div class="stat-value c-purple">${s.mahasiswaTerdaftar}</div><div class="stat-label">Mahasiswa terdaftar</div></div>
      </div>
      <div class="dosen-grid">
        <div class="card perkuliahan-card">
          <h3>Perkuliahan hari ini</h3>
          ${perkuliahan}
        </div>
        <div class="card quick-card">
          <h3>Akses cepat</h3>
          ${tableHTML(quickCols, quickLinks, { wrapClass: 'quick-table-wrap' })}
        </div>
      </div>
      <div class="card table-card">
        <div class="table-card-head"><h3>Aktivitas sesi terakhir</h3></div>
        ${tableHTML(cols, d.sesiTerakhir, { empty: 'Belum ada aktivitas sesi.', wrapClass: 'compact' })}
      </div>`,
    bind: (root) => {
      $$('[data-open-sesi]', root).forEach((btn) => btn.addEventListener('click', () => {
        const mkId = Number(btn.dataset.openSesi);
        const active = btn.dataset.sesiAktif === '1';
        state.sesiMkId = mkId;
        navigate('sesi', { mkId, openBuka: !active });
      }));
      $$('[data-detail]', root).forEach((btn) => btn.addEventListener('click', () => navigate('detail-matkul', { id: Number(btn.dataset.detail) })));
      $$('[data-absen-dashboard]', root).forEach((btn) => btn.addEventListener('click', () =>
        konfirmasiAbsenDosen(Number(btn.dataset.absenDashboard), btn.dataset.absenNama || 'mata kuliah ini', 'dashboard')
      ));
      $$('[data-go]', root).forEach((b) => b.addEventListener('click', () => navigate(b.dataset.go)));
    }
  };
}

async function viewDosenMatkul() {
  const [d, sesiRes] = await Promise.all([api('/dosen/mata-kuliah'), api('/dosen/sesi')]);
  const activeByMk = new Map(
    (sesiRes.sesi || []).filter((s) => s.status === 'aktif').map((s) => [s.mataKuliahId, s])
  );
  const cols = [
    { label: 'Kode', w: 150, key: 'kode' },
    { label: 'Mata Kuliah', w: 340, key: 'nama' },
    { label: 'Kelas', w: 140, key: 'kelas' },
    {
      label: 'Jadwal', w: 230,
      render: (r) => (r.hari && r.hari !== '-' ? `${esc(r.hari)} ${esc(dotTime(r.jamMulai))}` : '-')
    },
    { label: 'Mahasiswa', w: 150, render: (r) => esc(r.jumlahMahasiswa) },
    {
      label: 'Aksi',
      render: (r) => {
        const aktif = activeByMk.get(r.id);
        return `<div class="row-actions">
          <button type="button" class="link link-plain" data-detail="${r.id}">Detail</button>
          <span class="dot">•</span>
          ${aktif
            ? `<button type="button" class="link link-plain" data-lihat-sesi="${r.id}" data-sesi-id="${aktif.id}">Lihat Sesi</button>`
            : `<button type="button" class="link link-plain" data-buka-sesi="${r.id}">Buka Sesi</button>`}
        </div>`;
      }
    }
  ];
  return {
    html: `
      <div class="card page-head">
        <div><h2>Daftar Mata Kuliah</h2><p>Mata kuliah yang menjadi tanggung jawab Anda. Buka sesi absensi langsung dari mata kuliah yang dipilih.</p></div>
        <div class="head-actions"><button type="button" class="btn btn-primary" id="btn-add-jadwal">+ Tambah Jadwal</button></div>
      </div>
      <div class="card table-card">
        <div class="table-card-head">
          <h3>Mata Kuliah Diampu</h3>
          <span class="badge badge-blue">${(d.mataKuliah || []).length} mata kuliah</span>
        </div>
        ${tableHTML(cols, d.mataKuliah, { empty: 'Belum ada mata kuliah yang diampu.', wrapClass: 'compact' })}
      </div>`,
    bind: (root) => {
      $('#btn-add-jadwal', root).addEventListener('click', () => navigate('tambah-jadwal'));
      $$('[data-detail]', root).forEach((b) =>
        b.addEventListener('click', () => navigate('detail-matkul', { id: Number(b.dataset.detail) }))
      );
      $$('[data-buka-sesi]', root).forEach((b) =>
        b.addEventListener('click', () => {
          const mkId = Number(b.dataset.bukaSesi);
          state.sesiMkId = mkId;
          navigate('sesi', { mkId, openBuka: true });
        })
      );
      $$('[data-lihat-sesi]', root).forEach((b) =>
        b.addEventListener('click', () => {
          const mkId = Number(b.dataset.lihatSesi);
          state.sesiMkId = mkId;
          navigate('sesi', { mkId, sesiId: Number(b.dataset.sesiId) });
        })
      );
    }
  };
}

async function viewDetailMatkul(params) {
  const id = Number(params.id);
  const d = await api(`/dosen/mata-kuliah/${id}`);
  const m = d.mataKuliah;
  const adaJadwal = m.hari && m.hari !== '-';
  const aktif = d.sesiAktif;
  const searchKey = `detail-matkul-${id}`;
  const q = state.search[searchKey] || '';
  const key = q.toLowerCase();
  const pesertaRows = key
    ? d.peserta.filter((p) => [p.nimNidn, p.nama, p.prodi].some((v) => String(v || '').toLowerCase().includes(key)))
    : d.peserta;
  const pesertaCols = [
    { label: 'NIM', w: 293, key: 'nimNidn' },
    { label: 'Nama Mahasiswa', w: 400, key: 'nama' },
    { label: 'Program Studi', w: 427, key: 'prodi' },
    { label: 'Status', render: (r) => statusPlain(r.status || 'Aktif') }
  ];
  const jadwalLabel = adaJadwal ? `${m.hari}, ${jamRange(m.jamMulai, m.jamSelesai)}` : 'Belum diatur';
  return {
    html: `
      <div class="card page-head detail-head-card">
        <h2>Detail Mata Kuliah • ${esc(m.nama)}</h2>
        <p>${esc(m.kode)} • ${esc(m.kelas)} • Semester ${esc(m.semester || '-')}</p>
        <div class="detail-head-badges">
          <span class="badge badge-green">Aktif</span>
          <span class="info-chip">Jadwal: ${esc(jadwalLabel)}${adaJadwal ? ` | Ruang: ${esc(m.ruangan)}` : ''}</span>
        </div>
      </div>
      <div class="detail-grid">
        <div class="card detail-card">
          <h3>Informasi Perkuliahan</h3>
          <div class="info-rows">
            <div class="info-stack"><div class="k">Dosen pengampu</div><div class="v">${esc(d.dosenNama)}</div></div>
            <div class="info-inline"><span class="k">Jumlah mahasiswa</span><span class="v">${d.peserta.length} mahasiswa</span></div>
          </div>
        </div>
        <div class="card detail-card">
          <h3>Aksi Sesi</h3>
          <div class="detail-actions">
            <button type="button" class="btn btn-primary" data-sesi>${aktif ? 'Lihat Sesi Absensi' : 'Buka Sesi Absensi'}</button>
            <button type="button" class="btn btn-ghost" data-rekap>Lihat Rekap Mahasiswa</button>
          </div>
        </div>
      </div>
      <div class="card table-card">
        <div class="table-card-head"><h3>Daftar Peserta</h3></div>
        ${searchRowHTML({ id: 'peserta-search', value: q, placeholder: 'Cari NIM, nama, atau program studi...' })}
        ${tableHTML(pesertaCols, pesertaRows, { empty: q ? 'Mahasiswa tidak ditemukan.' : 'Belum ada peserta terdaftar.', wrapClass: 'compact' })}
      </div>`,
    bind: (root) => {
      bindSearch(root, 'peserta-search', (val) => {
        state.search[searchKey] = val;
        navigate('detail-matkul', { id });
      });
      $('[data-sesi]', root).addEventListener('click', () => {
        state.sesiMkId = m.id;
        navigate('sesi', { mkId: m.id, openBuka: !aktif });
      });
      $('[data-rekap]', root).addEventListener('click', () => {
        state.dosenRekap = { mkId: String(m.id), tanggal: '' };
        navigate('rekap-mahasiswa');
      });
    }
  };
}

async function viewTambahJadwal() {
  const opts = await api('/dosen/options');
  const semOpts = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: n, label: `Semester ${n}` }));
  const ruangOpts = (opts.ruangan || []).map((r) => ({ value: r.nama, label: `${r.nama} (${r.kode})` }));
  const field = (label, control, required = true) =>
    `<div class="field"><label>${esc(label)}${required ? ' *' : ''}</label>${control}</div>`;
  return {
    html: `
      <div class="card form-card">
        <h3>Form Jadwal Mata Kuliah</h3>
        <form id="jadwal-form" novalidate>
          <div class="form-grid">
            ${field('Kode Mata Kuliah', '<input class="input" name="kode" placeholder="Masukkan kode" autocomplete="off" required />')}
            ${field('Nama Mata Kuliah', '<input class="input" name="nama" placeholder="Masukkan nama mata kuliah" required />')}
            ${field('SKS', '<input class="input" name="sks" type="number" min="1" max="6" placeholder="Masukkan jumlah SKS" required />')}
            ${field('Program Studi', `<select class="select" name="prodi" required>${optionsHTML(opts.prodi || [], 'Sistem Informasi', 'Pilih program studi')}</select>`)}
            ${field('Semester', `<select class="select" name="semesterKe">${optionsHTML(semOpts, 4)}</select>`, false)}
            ${field('Kelas', `<select class="select" name="kelas" required>${optionsHTML(opts.kelas || [], '', 'Pilih kelas')}</select>`)}
            ${field('Hari', `<select class="select" name="hari" required>${optionsHTML(opts.hari || [], '', 'Pilih hari')}</select>`)}
            ${field('Jam Mulai', '<input class="input" name="jamMulai" type="time" placeholder="HH:MM" required />')}
            ${field('Jam Selesai', '<input class="input" name="jamSelesai" type="time" placeholder="HH:MM" required />')}
            ${field('Ruangan', `<select class="select" name="ruangan" required>${optionsHTML(ruangOpts, '', 'Pilih ruangan')}</select>`)}
            ${field('Tahun Akademik', `<select class="select" name="tahunAkademik">${optionsHTML(opts.tahunAkademik || [], '', 'Pilih tahun akademik')}</select>`, false)}
            ${field('Deskripsi', '<input class="input" name="deskripsi" placeholder="Masukkan deskripsi" />', false)}
          </div>
          <div class="form-error" id="form-error"></div>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary">Simpan Data</button>
            <button type="button" class="btn btn-ghost" data-back>Batal</button>
          </div>
        </form>
      </div>`,
    bind: (root) => {
      $$('[data-back]', root).forEach((b) => b.addEventListener('click', () => navigate('mata-kuliah')));
      const form = $('#jadwal-form', root);
      const errBox = $('#form-error', root);
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        errBox.classList.remove('show');
        if (!form.checkValidity()) { form.reportValidity(); return; }
        const fd = new FormData(form);
        const body = {
          kode: String(fd.get('kode') || '').trim(),
          nama: String(fd.get('nama') || '').trim(),
          sks: Number(fd.get('sks')),
          semesterKe: Number(fd.get('semesterKe')),
          prodi: String(fd.get('prodi') || ''),
          kelas: String(fd.get('kelas') || ''),
          hari: String(fd.get('hari') || ''),
          ruangan: String(fd.get('ruangan') || ''),
          jamMulai: String(fd.get('jamMulai') || ''),
          jamSelesai: String(fd.get('jamSelesai') || ''),
          tahunAkademik: String(fd.get('tahunAkademik') || ''),
          deskripsi: String(fd.get('deskripsi') || '').trim()
        };
        const btn = form.querySelector('button[type=submit]');
        btn.disabled = true;
        try {
          const res = await api('/dosen/mata-kuliah', { method: 'POST', body });
          toast(res.message || 'Jadwal mata kuliah berhasil ditambahkan.', 'success');
          navigate('mata-kuliah');
        } catch (err) {
          errBox.textContent = err.message || 'Gagal menyimpan data.';
          errBox.classList.add('show');
          btn.disabled = false;
          errBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    }
  };
}

/* ==================== SESI ABSENSI (DOSEN) ==================== */

function formatCountdown(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

async function viewSesi(params) {
  const [list, sesiRes] = await Promise.all([api('/dosen/mata-kuliah'), api('/dosen/sesi')]);
  const mkList = list.mataKuliah || [];
  if (!mkList.length) {
    return `
      <div class="card table-card">
        <div class="empty-state">Belum ada mata kuliah yang Anda ampu. Tambahkan melalui menu <b>Mata Kuliah → Tambah Jadwal</b>.</div>
      </div>`;
  }
  const wantedMk = params.mkId || state.sesiMkId;
  const mk = mkList.find((m) => m.id === Number(wantedMk)) || mkList[0];
  state.sesiMkId = mk.id;

  const sesiList = (sesiRes.sesi || []).filter((s) => s.mataKuliahId === mk.id);
  let selected = null;
  if (params.sesiId) selected = sesiList.find((s) => s.id === Number(params.sesiId)) || null;
  if (!selected) selected = sesiList.find((s) => s.status === 'aktif') || sesiList[0] || null;

  const isActive = !!(selected && selected.status === 'aktif');
  const hadirCount = selected ? selected.hadirCount : 0;
  const totalPeserta = mk.jumlahMahasiswa || 0;
  const durasi = selected && selected.durasiMenit ? selected.durasiMenit : 5;
  const adaJadwal = mk.hari && mk.hari !== '-';

  const ruangRaw = mk.ruangan || '-';
  const ruangLabel = /^ruang\b/i.test(ruangRaw) ? ruangRaw : (ruangRaw === '-' ? '-' : `Ruang ${ruangRaw}`);
  const headerSub = `${adaJadwal ? `${esc(mk.hari)}, ${jamRange(mk.jamMulai, mk.jamSelesai)} • ` : ''}${esc(ruangLabel)} • Dosen: ${esc(state.user.nama)}`;

  const logs = selected ? selected.logs || [] : [];
  const searchKey = `sesi-${selected ? selected.id : mk.id}`;
  const q = state.search[searchKey] || '';
  const key = q.toLowerCase();
  const filteredLogs = key
    ? logs.filter((r) => [r.nama, r.nimNidn, r.status, r.keterangan].some((v) => String(v || '').toLowerCase().includes(key)))
    : logs;
  const cols = [
    { label: 'NO.', w: 80, render: (r, i) => String(i + 1).padStart(2, '0') },
    { label: 'NAMA MAHASISWA', w: 400, key: 'nama' },
    { label: 'NIM', w: 247, key: 'nimNidn' },
    { label: 'WAKTU SCAN', w: 273, render: (r) => (r.waktuScan ? `${esc(dotTime(r.waktuScan))} WIB` : '-') },
    {
      label: 'STATUS', w: 213,
      render: (r) => {
        const st = String(r.status || 'Hadir');
        const key = st.toLowerCase();
        const cls = key === 'hadir' ? 'status-green'
          : key === 'izin' ? 'status-amber'
          : key === 'sakit' ? 'status-blue'
          : key === 'alpa' || key === 'alpha' || key === 'tidak hadir' ? 'status-red'
          : 'status-gray';
        return `<span class="sesi-status-cell ${cls}">${esc(st.toUpperCase())}</span>`;
      }
    },
    { label: 'KETERANGAN', render: (r) => esc(r.keterangan || 'Terverifikasi') }
  ];

  let statusBlock;
  if (isActive) {
    statusBlock = `
      <div class="v small" style="color:var(--green)">Sesi aktif</div>
      <div class="s">Sisa waktu <span class="countdown-pill" id="countdown">${formatCountdown(new Date(selected.batasWaktu).getTime() - Date.now())}</span></div>
      <button type="button" class="btn btn-danger btn-xs sesi-close-btn" id="btn-tutup">Tutup Sesi</button>`;
  } else {
    statusBlock = `
      <div class="v small">Siap menerima scan</div>
      <div class="s">Klik “Buka Sesi Absensi” untuk memulai</div>`;
  }

  const qrCard = isActive && selected.qrDataUrl
    ? `
      <div class="card sesi-qr-card">
        <div class="sesi-qr-frame">
          <img src="${selected.qrDataUrl}" alt="QR Absensi Sesi ${esc(mk.nama)}" />
        </div>
        <div class="sesi-qr-info">
          <span class="badge badge-green">Sesi Aktif</span>
          <h3>QR Absensi Sesi</h3>
          <p class="sesi-qr-course">${esc(mk.kode)} • ${esc(mk.nama)} • ${esc(mk.kelas)}</p>
          <p class="sesi-qr-note">Tampilkan QR ini kepada mahasiswa. Mahasiswa memindai QR melalui kamera HP, lalu kehadirannya otomatis tercatat.</p>
          <div class="sesi-qr-code">Kode sesi manual: <strong>${esc(selected.qrToken || '-')}</strong></div>
          <div class="sesi-qr-actions">
            <button type="button" class="btn btn-primary btn-sm" id="btn-show-qr">Perbesar QR</button>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-refresh-sesi">Muat Ulang Kehadiran</button>
          </div>
        </div>
      </div>`
    : '';

  return {
    html: `
      <div class="card sesi-head">
        <div>
          <div class="sesi-title">${esc(mk.nama)} • ${esc(mk.kelas)}</div>
          <div class="sesi-sub">${headerSub}</div>
        </div>
        <div class="sesi-tools">
          <select class="select select-mk" id="sesi-mk-pick" aria-label="Pilih mata kuliah">${optionsHTML(
            mkList.map((m) => ({ value: m.id, label: `${m.kode} - ${m.nama} (${m.kelas})` })),
            mk.id
          )}</select>
          ${sesiList.length ? `<select class="select" id="sesi-pick" aria-label="Pilih sesi">${optionsHTML(
            sesiList.map((s) => ({ value: s.id, label: `#${s.id} • ${s.tanggalLabel} • ${s.waktuBuka}` })),
            selected ? selected.id : ''
          )}</select>` : ''}
          <button type="button" class="btn btn-primary" id="btn-buka">＋ Buka Sesi Absensi</button>
          ${selected ? '<button type="button" class="btn btn-soft" id="btn-manual">＋ Absen Manual</button>' : ''}
          <button type="button" class="btn btn-ghost" id="btn-scan">＋ Tambah Absen</button>
        </div>
      </div>
      ${qrCard}
      <div class="card sesi-stats">
        <div class="sesi-stat">
          <div class="k">Mahasiswa Sudah Absen</div>
          <div class="sesi-stat-row"><span class="v blue">${hadirCount}</span><span class="s">data kehadiran tercatat</span></div>
        </div>
        <div class="sesi-stat">
          <div class="k">Waktu Absensi</div>
          <div class="v">${durasi} Menit</div>
        </div>
        <div class="sesi-stat">
          <div class="k">Status Sesi</div>
          ${statusBlock}
        </div>
      </div>
      <div class="sesi-banner">
        <div class="bulb">i</div>
        <div>
          <h4>Petunjuk absensi untuk mahasiswa</h4>
          <p>Klik “Buka Sesi Absensi”. QR Code sesi akan tampil di halaman ini. Mahasiswa memindai QR tersebut melalui kamera HP agar kehadirannya otomatis tercatat. Hanya mahasiswa terdaftar di kelas ini yang berhasil scan akan masuk ke daftar kehadiran.</p>
        </div>
      </div>
      <div class="card table-card sesi-table-card">
        <div class="table-card-head">
          <h3>Mahasiswa yang Sudah Melakukan Absensi</h3>
          ${selected ? '<button type="button" class="btn btn-soft btn-sm" id="btn-manual-2">＋ Absen Manual</button>' : ''}
        </div>
        ${searchRowHTML({ id: 'sesi-search', value: q, placeholder: 'Cari nama atau NIM mahasiswa...' })}
        ${tableHTML(cols, filteredLogs, { empty: q ? 'Mahasiswa tidak ditemukan.' : 'Belum ada mahasiswa yang melakukan absensi pada sesi ini.', wrapClass: 'compact sesi-table' })}
        <p class="table-note">Mahasiswa yang belum absen (scan QR maupun manual) tidak ditampilkan pada tabel ini.</p>
      </div>`,
    bind: (root) => {
      bindSearch(root, 'sesi-search', (val) => {
        state.search[searchKey] = val;
        navigate('sesi', { mkId: mk.id, sesiId: selected ? selected.id : undefined });
      });
      const mkPick = $('#sesi-mk-pick', root);
      if (mkPick) mkPick.addEventListener('change', () => {
        state.sesiMkId = Number(mkPick.value);
        navigate('sesi', { mkId: state.sesiMkId });
      });
      const pick = $('#sesi-pick', root);
      if (pick) pick.addEventListener('change', () => navigate('sesi', { mkId: mk.id, sesiId: Number(pick.value) }));
      const qrBtn = $('#btn-show-qr', root);
      if (qrBtn && isActive) qrBtn.addEventListener('click', () => openQrModal(selected, mk));
      const refreshBtn = $('#btn-refresh-sesi', root);
      if (refreshBtn) refreshBtn.addEventListener('click', () => navigate('sesi', { mkId: mk.id, sesiId: selected ? selected.id : undefined }));
      $('#btn-buka', root).addEventListener('click', () => openBukaModal(mk.id));
      [['#btn-manual', 'btn-manual'], ['#btn-manual-2', 'btn-manual-2']].forEach(([sel]) => {
        const el = $(sel, root);
        if (el && selected) el.addEventListener('click', () => openManualModal(selected, mk));
      });
      $('#btn-scan', root).addEventListener('click', () => {
        if (!isActive) {
          toast('Buka sesi absensi terlebih dahulu sebelum menambah absensi.', 'error');
          return;
        }
        openScanModal(selected);
      });
      const tutup = $('#btn-tutup', root);
      if (tutup) tutup.addEventListener('click', () => {
        confirmModal({
          title: 'Tutup sesi absensi?',
          message: `Sesi ${selected.mataKuliahNama ? selected.mataKuliahNama : mk.nama} (${mk.kelas}) akan ditutup dan tidak menerima scan QR lagi.`,
          confirmLabel: 'Tutup Sesi',
          cancelLabel: 'Batal',
          danger: true,
          onConfirm: async () => {
            try {
              const res = await api(`/dosen/sesi/${selected.id}/tutup`, { method: 'POST' });
              toast(res.message || 'Sesi absensi ditutup.', 'success');
              navigate('sesi', { mkId: mk.id, sesiId: selected.id });
            } catch (err) {
              toast(err.message || 'Gagal menutup sesi.', 'error');
            }
          }
        });
      });

      if (isActive && selected && selected.batasWaktu) {
        const el = $('#countdown', root);
        const endTime = new Date(selected.batasWaktu).getTime();
        state.timerRef = setInterval(() => {
          const left = endTime - Date.now();
          if (el) el.textContent = formatCountdown(left);
          if (left <= 0) {
            clearInterval(state.timerRef);
            state.timerRef = null;
            if (state.activeView === 'sesi') {
              navigate('sesi', { mkId: mk.id, sesiId: selected.id });
            }
          }
        }, 1000);
      }

      if (params.openBuka) {
        setTimeout(() => { if (state.activeView === 'sesi') openBukaModal(mk.id); }, 0);
      } else if (params.showQr && isActive) {
        setTimeout(() => { if (state.activeView === 'sesi') openQrModal(selected, mk); }, 0);
      }
    }
  };
}

function openQrModal(sesi, mk) {
  if (!sesi || !sesi.qrDataUrl) {
    toast('QR sesi belum tersedia. Muat ulang halaman sesi.', 'error');
    return;
  }
  openModal(`
    <div class="modal-card qr-modal-card">
      <div class="modal-head">
        <div><h3>QR Absensi Sesi</h3><p>${esc(mk.nama)} • ${esc(mk.kelas)} • Sesi #${sesi.id}</p></div>
        <button type="button" class="modal-close" data-modal-close aria-label="Tutup">×</button>
      </div>
      <div class="qr-modal-body">
        <div class="qr-modal-frame">
          <img src="${sesi.qrDataUrl}" alt="QR Absensi Sesi ${esc(mk.nama)}" />
        </div>
        <div class="qr-modal-code">Kode sesi manual: <strong>${esc(sesi.qrToken || '-')}</strong></div>
        <p class="qr-modal-note">Mahasiswa memindai QR ini melalui kamera HP. Kehadiran otomatis tercatat selama sesi masih aktif.</p>
      </div>
    </div>`);
}

async function openBukaModal(preMkId) {
  let mkList = [];
  try {
    const res = await api('/dosen/mata-kuliah');
    mkList = res.mataKuliah || [];
  } catch (err) {
    toast(err.message || 'Gagal memuat mata kuliah.', 'error');
    return;
  }
  if (!mkList.length) {
    toast('Belum ada mata kuliah yang dapat dibuka sesinya.', 'error');
    return;
  }
  const opts = mkList.map((m) => ({ value: m.id, label: `${m.kode} - ${m.nama} (${m.kelas})` }));
  openModal(`
    <div class="modal-head">
      <div><h3>Buka Sesi Absensi</h3><p>Pilih mata kuliah dan tentukan durasi sesi absensi.</p></div>
      <button type="button" class="modal-close" data-modal-close aria-label="Tutup">×</button>
    </div>
    <form class="modal-form" id="buka-form" novalidate>
      <div class="field">
        <label>Mata Kuliah<span class="req">*</span></label>
        <select class="select" name="mataKuliahId" required>${optionsHTML(opts, preMkId || '')}</select>
      </div>
      <div class="field">
        <label>Durasi Absensi (menit)<span class="req">*</span></label>
        <input class="input" type="number" name="durasiMenit" min="1" max="120" value="5" required />
        <span class="form-hint">Sesi akan otomatis berakhir setelah durasi ini. Maksimal 120 menit. Setelah dibuka, QR Code absensi langsung ditampilkan untuk dipindai mahasiswa.</span>
      </div>
      <div class="modal-actions" style="margin-top:8px">
        <button type="button" class="btn btn-ghost" data-modal-close>Batal</button>
        <button type="submit" class="btn btn-primary">Buka Sesi</button>
      </div>
    </form>`);
  const form = $('#buka-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const fd = new FormData(form);
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const res = await api('/dosen/sesi/buka', {
        method: 'POST',
        body: { mataKuliahId: Number(fd.get('mataKuliahId')), durasiMenit: Number(fd.get('durasiMenit')) }
      });
      closeModal();
      toast(res.message || 'Sesi absensi dibuka.', 'success');
      state.sesiMkId = Number(fd.get('mataKuliahId'));
      const newSesiId = res.sesi && res.sesi.id;
      navigate('sesi', { mkId: state.sesiMkId, sesiId: newSesiId, showQr: true });
    } catch (err) {
      toast(err.message || 'Gagal membuka sesi.', 'error');
      btn.disabled = false;
    }
  });
}

const KETERANGAN_MANUAL = [
  { key: 'HADIR', label: 'HADIR', desc: 'Mahasiswa hadir', cls: 'hadir' },
  { key: 'IZIN', label: 'IZIN', desc: 'Ada keperluan / izin', cls: 'izin' },
  { key: 'ALPA', label: 'ALPA', desc: 'Tidak hadir tanpa keterangan', cls: 'alpa' },
  { key: 'SAKIT', label: 'SAKIT', desc: 'Sedang sakit', cls: 'sakit' }
];

async function openManualModal(sesi, mk) {
  let peserta = [];
  try {
    const res = await api(`/dosen/mata-kuliah/${mk.id}`);
    peserta = res.peserta || [];
  } catch (err) {
    toast(err.message || 'Gagal memuat daftar mahasiswa.', 'error');
    return;
  }
  if (!peserta.length) {
    toast('Belum ada mahasiswa terdaftar di kelas ini.', 'error');
    return;
  }

  const existing = {};
  (sesi.logs || []).forEach((l) => {
    if (l.mahasiswaId) existing[l.mahasiswaId] = l;
  });

  const sorted = peserta
    .slice()
    .sort((a, b) => String(a.nimNidn).localeCompare(String(b.nimNidn)));
  const opts = sorted.map((p) => {
    const ex = existing[p.id];
    return {
      value: p.id,
      label: `${p.nimNidn} - ${p.nama}${ex ? ` (${ex.status})` : ''}`
    };
  });

  openModal(`
    <div class="modal-card manual-modal-card">
      <div class="modal-head">
        <div>
          <h3>Absen Manual</h3>
          <p>${esc(mk.nama)} • ${esc(mk.kelas)} • Sesi #${sesi.id}${sesi.tanggalLabel ? ` • ${esc(sesi.tanggalLabel)}` : ''}</p>
        </div>
        <button type="button" class="modal-close" data-modal-close aria-label="Tutup">×</button>
      </div>
      <form class="modal-form" id="manual-form" novalidate>
        <div class="field">
          <label for="manual-mhs">Nama Mahasiswa<span class="req">*</span></label>
          <select class="select" id="manual-mhs" name="mahasiswaId" required>${optionsHTML(opts, '')}</select>
          <span class="form-hint" id="manual-status-hint"></span>
        </div>
        <div class="field">
          <label>Keterangan<span class="req">*</span></label>
          <div class="manual-keterangan" role="radiogroup" aria-label="Pilih keterangan absensi">
            ${KETERANGAN_MANUAL.map((k) => `
              <label class="manual-opt manual-opt-${k.cls}">
                <input type="radio" name="keterangan" value="${k.key}" ${k.key === 'HADIR' ? 'checked' : ''} />
                <span class="manual-opt-body"><strong>${k.label}</strong><small>${k.desc}</small></span>
              </label>`).join('')}
          </div>
          <span class="form-hint">Jika mahasiswa sudah tercatat pada sesi ini, memilih keterangan lain akan memperbarui statusnya.</span>
        </div>
        <div class="modal-actions" style="margin-top:8px">
          <button type="button" class="btn btn-ghost" data-modal-close>Batal</button>
          <button type="submit" class="btn btn-primary">Simpan Absensi</button>
        </div>
      </form>
    </div>`);

  const form = document.getElementById('manual-form');
  const select = form.querySelector('#manual-mhs');
  const hint = form.querySelector('#manual-status-hint');

  const syncStatus = () => {
    const id = Number(select.value);
    const ex = existing[id];
    if (ex && ex.status) {
      hint.textContent = `Status saat ini: ${ex.status}${ex.keterangan ? ` (${ex.keterangan})` : ''}. Pilih keterangan lain untuk memperbarui.`;
      const radio = form.querySelector(`input[name="keterangan"][value="${String(ex.status).toUpperCase()}"]`);
      if (radio) radio.checked = true;
    } else {
      hint.textContent = 'Mahasiswa ini belum memiliki catatan absensi pada sesi ini.';
      const hadir = form.querySelector('input[name="keterangan"][value="HADIR"]');
      if (hadir) hadir.checked = true;
    }
  };
  select.addEventListener('change', syncStatus);
  syncStatus();

  let submitting = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitting) return;
    const mhsId = Number(select.value);
    const ketEl = form.querySelector('input[name="keterangan"]:checked');
    if (!mhsId || !ketEl) {
      toast('Pilih mahasiswa dan keterangan absensi.', 'error');
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    submitting = true;
    btn.disabled = true;
    try {
      const res = await api(`/dosen/sesi/${sesi.id}/absen-manual`, {
        method: 'POST',
        body: { mahasiswaId: mhsId, keterangan: ketEl.value }
      });
      closeModal();
      toast(res.message || 'Absensi manual disimpan.', 'success');
      navigate('sesi', { mkId: mk.id, sesiId: sesi.id });
    } catch (err) {
      toast(err.message || 'Gagal menyimpan absensi manual.', 'error');
      btn.disabled = false;
    } finally {
      submitting = false;
    }
  });
}

function openScanModal(sesi) {
  openModal(`
    <div class="modal-head">
      <div><h3>Tambah Absensi</h3><p>${esc(sesi.mataKuliah)} • ${esc(sesi.tanggalLabel)}</p></div>
      <button type="button" class="modal-close" data-modal-close aria-label="Tutup">×</button>
    </div>
    <form class="modal-form" id="scan-form" novalidate>
      <div class="field">
        <label>QR Code / NIM Mahasiswa<span class="req">*</span></label>
        <input class="input" name="qrPayload" placeholder="Scan QR atau ketik NIM mahasiswa" required autocomplete="off" />
        <span class="form-hint">Format QR: ATTENDIX:NIM:ID atau cukup ketik NIM mahasiswa (contoh: 2210115).</span>
      </div>
      <div class="modal-actions" style="margin-top:8px">
        <button type="button" class="btn btn-ghost" data-modal-close>Batal</button>
        <button type="submit" class="btn btn-primary">Catat Kehadiran</button>
      </div>
    </form>`);
  const form = $('#scan-form');
  const input = form.querySelector('input');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const value = input.value.trim();
    if (!value) { input.focus(); return; }
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    try {
      const res = await api(`/dosen/sesi/${sesi.id}/scan`, { method: 'POST', body: { qrPayload: value } });
      closeModal();
      toast(res.message || 'Presensi berhasil dicatat.', 'success');
      navigate('sesi', { mkId: sesi.mataKuliahId, sesiId: sesi.id });
    } catch (err) {
      toast(err.message || 'Gagal mencatat kehadiran.', 'error');
      btn.disabled = false;
      input.select();
    }
  });
}

/* ==================== REKAP MAHASISWA (DOSEN) ==================== */

async function viewRekapMhsDosen() {
  const f = state.dosenRekap;
  const searchKey = 'rekap-mahasiswa';
  const searchQ = state.search[searchKey] || '';
  const q = new URLSearchParams();
  if (f.mkId) q.set('mataKuliahId', f.mkId);
  if (f.tanggal) q.set('tanggal', f.tanggal);
  if (searchQ) q.set('q', searchQ);
  const d = await api('/dosen/rekap-mahasiswa?' + q.toString());
  state.dosenRekap = {
    mkId: d.filter.mataKuliahId ? String(d.filter.mataKuliahId) : '',
    tanggal: d.filter.tanggal || ''
  };
  const mkOpts = (d.options.mataKuliah || []).map((m) => ({ value: m.id, label: m.label }));
  const tglOpts = (d.options.tanggal || []).map((t) => ({ value: t.value, label: t.label }));
  const cols = [
    { label: 'NIM', w: 240, key: 'nimNidn' },
    { label: 'Nama Mahasiswa', w: 360, key: 'nama' },
    { label: 'Waktu Absen', w: 227, render: (r) => (r.waktuAbsen && r.waktuAbsen !== '-' ? esc(dotTime(r.waktuAbsen)) : '-') },
    { label: 'Status', render: (r) => statusPlain(r.status) }
  ];
  return {
    html: `
      <div class="card filter-card filter-rekap-mhs">
        <h3>Filter Rekap Mahasiswa</h3>
        <p>Pilih mata kuliah dan tanggal pertemuan.</p>
        <div class="filter-row">
          <div class="field">
            <label for="rm-mk">Mata Kuliah</label>
            <select id="rm-mk" class="select select-sm w-400"${mkOpts.length ? '' : ' disabled'}>${mkOpts.length ? optionsHTML(mkOpts, state.dosenRekap.mkId) : '<option value="">Belum ada mata kuliah</option>'}</select>
          </div>
          <div class="field">
            <label for="rm-tgl">Tanggal</label>
            <select id="rm-tgl" class="select select-sm w-293"${tglOpts.length ? '' : ' disabled'}>${tglOpts.length ? optionsHTML(tglOpts, state.dosenRekap.tanggal) : '<option value="">Belum ada sesi</option>'}</select>
          </div>
          <button type="button" class="btn btn-primary" id="rm-apply">Terapkan</button>
        </div>
      </div>
      <div class="card table-card rekap-mhs-card">
        <div class="table-card-head"><h3>Rekap Kehadiran Mahasiswa</h3></div>
        ${searchRowHTML({ id: 'rm-search', value: searchQ, placeholder: 'Cari NIM, nama, atau program studi...' })}
        ${tableHTML(cols, d.rows, { empty: searchQ ? 'Mahasiswa tidak ditemukan.' : 'Belum ada data kehadiran untuk sesi ini.', wrapClass: 'compact' })}
        <div class="table-foot"><button type="button" class="btn btn-primary" id="rm-export">Unduh Rekap</button></div>
      </div>`,
    bind: (root) => {
      bindSearch(root, 'rm-search', (val) => {
        state.search[searchKey] = val;
        navigate('rekap-mahasiswa');
      });
      const mkSel = $('#rm-mk', root);
      const tglSel = $('#rm-tgl', root);
      mkSel.addEventListener('change', () => {
        state.dosenRekap = { mkId: mkSel.value, tanggal: '' };
        navigate('rekap-mahasiswa');
      });
      $('#rm-apply', root).addEventListener('click', () => {
        state.dosenRekap = { mkId: mkSel.value, tanggal: tglSel.value };
        navigate('rekap-mahasiswa');
      });
      $('#rm-export', root).addEventListener('click', () => {
        downloadFile('/dosen/rekap-mahasiswa/export?' + q.toString(), 'rekap-absensi-mahasiswa.csv');
      });
    }
  };
}

/* ==================== REKAP DOSEN ==================== */

async function viewRekapDosen() {
  const q = new URLSearchParams();
  if (state.dosenPeriode) q.set('periode', state.dosenPeriode);
  const d = await api('/dosen/rekap-dosen?' + q.toString());
  const current = d.periode || 'semua';
  state.dosenPeriode = current;
  const opts = [{ value: 'semua', label: 'Semua Periode' }, ...(d.periodeList || []).map((p) => ({ value: p, label: `Semester ${p}` }))];
  const cols = [
    { label: 'Tanggal', w: 130, key: 'tanggal' },
    { label: 'Mata Kuliah', w: 270, key: 'mataKuliah' },
    { label: 'Kelas', w: 95, key: 'kelas' },
    { label: 'Jadwal', w: 120, render: (r) => esc(dotTime(r.jadwal || '-')) },
    { label: 'Waktu Absen', w: 115, render: (r) => (r.waktuAbsen && r.waktuAbsen !== '-' ? `${esc(dotTime(r.waktuAbsen))} WIB` : '-') },
    { label: 'Keterangan', w: 145, render: (r) => statusPlain(r.keterangan || '-') },
    { label: 'Lokasi', cls: 'cell-lokasi', w: 190, render: (r) => lokasiCellHTML(r.lokasi) },
    { label: 'Status', w: 125, render: (r) => statusPlain(r.status) }
  ];
  return {
    html: `
      <div class="card filter-card filter-rekap-dosen">
        <h3>Rekap Absensi Dosen</h3>
        <p>Rekap kehadiran dosen pada jadwal mengajar.</p>
        <div class="filter-row">
          <div class="field">
            <label for="rd-periode">Periode</label>
            <select id="rd-periode" class="select select-periode w-320">${optionsHTML(opts, current)}</select>
          </div>
          <button type="button" class="btn btn-primary" id="rd-apply">Terapkan</button>
        </div>
      </div>
      <div class="card table-card rekap-dosen-card">
        <div class="table-card-head"><h3>Riwayat Kehadiran Mengajar</h3></div>
        ${tableHTML(cols, d.logs, { empty: 'Belum ada riwayat kehadiran mengajar.', wrapClass: 'compact', minWidth: 1190 })}
      </div>`,
    bind: (root) => {
      const apply = () => {
        state.dosenPeriode = $('#rd-periode', root).value;
        navigate('rekap-dosen');
      };
      $('#rd-apply', root).addEventListener('click', apply);
      $('#rd-periode', root).addEventListener('change', apply);
    }
  };
}

/* ==================== ADMIN DASHBOARD ==================== */

async function viewAdminDashboard() {
  const d = await api('/admin/dashboard');
  const s = d.stats;
  const tiles = [
    ['admin-mahasiswa', 'Mahasiswa', 'Data & akun mahasiswa'],
    ['admin-dosen', 'Dosen', 'Data dosen'],
    ['admin-matkul', 'Mata Kuliah', 'Data mata kuliah'],
    ['admin-jadwal', 'Jadwal Kuliah', 'Jadwal perkuliahan'],
    ['admin-ruangan', 'Ruangan', 'Data ruang kuliah']
  ];
  const cols = [
    { label: 'NIM', w: 293, key: 'nimNidn' },
    { label: 'Nama', w: 400, key: 'nama' },
    { label: 'Program Studi', w: 427, key: 'prodi' },
    { label: 'Status', render: (r) => statusPlain(r.status || 'Aktif') }
  ];
  return {
    html: `
      <div class="stat-row cols-4">
        <div class="stat-card tall"><div class="stat-value c-blue">${s.totalMahasiswa}</div><div class="stat-label">Mahasiswa</div></div>
        <div class="stat-card tall"><div class="stat-value c-green">${s.totalDosen}</div><div class="stat-label">Dosen</div></div>
        <div class="stat-card tall"><div class="stat-value c-amber">${s.totalMatkul}</div><div class="stat-label">Mata kuliah</div></div>
        <div class="stat-card tall"><div class="stat-value c-purple">${s.totalRuangan}</div><div class="stat-label">Ruangan</div></div>
      </div>
      <div class="admin-grid">
        <div class="card master-card">
          <h3>Pengelolaan Data Master</h3>
          <p>Kelola data akademik untuk mendukung sistem absensi.</p>
          <div class="master-tiles">
            ${tiles.map((t) => `<button type="button" class="master-tile" data-go="${t[0]}"><strong>${t[1]}</strong><span>${t[2]}</span></button>`).join('')}
          </div>
        </div>
        <div class="card quick-actions-card">
          <h3>Aksi Cepat</h3>
          <button type="button" class="btn btn-primary" data-go="admin-mhs-form">+ Tambah Mahasiswa</button>
          <button type="button" class="btn btn-outline" data-go="admin-matkul-form">+ Tambah Mata Kuliah</button>
          <p class="note">Gunakan menu samping untuk mengelola seluruh data.</p>
        </div>
      </div>
      <div class="card latest-card">
        <h3>Data Terbaru</h3>
        ${tableHTML(cols, d.dataTerbaru, { empty: 'Belum ada data mahasiswa.', wrapClass: 'compact' })}
      </div>`,
    bind: (root) => {
      $$('[data-go]', root).forEach((b) => b.addEventListener('click', () => navigate(b.dataset.go)));
    }
  };
}

/* ==================== ADMIN: DATA MASTER (LIST) ==================== */

const ADMIN_LISTS = {
  'admin-mahasiswa': {
    api: '/admin/mahasiswa', listKey: 'mahasiswa', formView: 'admin-mhs-form',
    headTitle: 'Data Mahasiswa', headSub: 'Tambah, ubah, cari, dan hapus data mahasiswa.', addLabel: '+ Mahasiswa',
    heading: 'Daftar Data Mahasiswa', deleteName: 'mahasiswa',
    columns: [
      { label: 'NIM', w: 130, key: 'nimNidn' },
      { label: 'Nama Mahasiswa', w: 175, key: 'nama' },
      { label: 'Program Studi', w: 145, key: 'prodi' },
      { label: 'Email', w: 190, key: 'email' },
      { label: 'Status', w: 85, render: (r) => statusPlain(r.status || 'Aktif') },
      { label: 'Aksi', cls: 'cell-actions', w: 135, render: (r) => actionsHTML(r.id, true, r.nama) }
    ]
  },
  'admin-dosen': {
    api: '/admin/dosen', listKey: 'dosen', formView: 'admin-dosen-form',
    headTitle: 'Data Dosen', headSub: 'Tambah, ubah, cari, dan atur pengampuan mata kuliah dosen.', addLabel: '+ Dosen',
    heading: 'Daftar Data Dosen', deleteName: 'dosen',
    deleteNote: (r) => {
      const list = (r && r.mataKuliah) || [];
      if (list.length) {
        return `Dosen ini masih mengampu ${list.length} mata kuliah: ${list.map((m) => `${m.kode} - ${m.nama}`).join(', ')}. Lepaskan pengampuannya terlebih dahulu sebelum menghapus.`;
      }
      return 'Dosen ini tidak mengampu mata kuliah apa pun. Data dosen akan dihapus permanen dan tidak dapat dikembalikan.';
    },
    columns: [
      { label: 'NUPTK', w: 115, key: 'nimNidn' },
      { label: 'Nama Dosen', w: 190, key: 'nama' },
      { label: 'Program Studi', w: 140, key: 'prodi' },
      { label: 'Email', w: 185, key: 'email' },
      {
        label: 'Mata Kuliah Diampu', w: 320,
        render: (r) => {
          const list = r.mataKuliah || [];
          if (!list.length) return '<span class="cell-muted">Belum ada mata kuliah</span>';
          return `<div class="mk-chip-list">${list.map((m) => `<span class="mk-chip" title="${esc(m.kode)} - ${esc(m.nama)}">${esc(m.kode)} • ${esc(m.nama)}</span>`).join('')}</div>`;
        }
      },
      { label: 'Status', w: 85, render: (r) => statusPlain(r.status || 'Aktif') },
      { label: 'Aksi', cls: 'cell-actions', w: 120, render: (r) => actionsHTML(r.id, true, r.nama) }
    ]
  },
  'admin-matkul': {
    api: '/admin/mata-kuliah', listKey: 'mataKuliah', formView: 'admin-matkul-form',
    headTitle: 'Mata Kuliah', headSub: 'Kelola kode, nama, SKS, program studi, dan dosen pengampu mata kuliah.', addLabel: '+ Mata Kuliah',
    heading: 'Daftar Mata Kuliah', deleteName: 'mata kuliah',
    deleteNote: 'Data sesi, absensi, dan peserta kelas terkait mata kuliah ini juga akan dihapus dan tidak dapat dikembalikan.',
    columns: [
      { label: 'Kode', w: 105, key: 'kode' },
      { label: 'Nama Mata Kuliah', w: 230, key: 'nama' },
      { label: 'SKS', w: 60, render: (r) => esc(r.sks ?? 3) },
      { label: 'Program Studi', w: 180, key: 'prodi' },
      { label: 'Semester', w: 90, render: (r) => esc(r.semesterKe ?? '-') },
      {
        label: 'Dosen Pengampu', w: 190,
        render: (r) => (r.dosenId && r.dosenNama && r.dosenNama !== '-'
          ? `<span class="dosen-chip">${esc(r.dosenNama)}</span>`
          : '<span class="cell-muted">Belum ditentukan</span>')
      },
      { label: 'Aksi', cls: 'cell-actions', w: 130, render: (r) => actionsHTML(r.id, true, `${r.kode} - ${r.nama}`) }
    ]
  },
  'admin-jadwal': {
    api: '/admin/jadwal', listKey: 'jadwal', formView: 'admin-jadwal-form',
    headTitle: 'Jadwal Kuliah', headSub: 'Atur jadwal, mata kuliah, kelas, dosen, dan ruangan.', addLabel: '+ Jadwal',
    heading: 'Daftar Jadwal Kuliah', deleteName: 'jadwal',
    deleteNote: 'Menghapus jadwal akan mengosongkan hari, jam, dosen, dan ruangan pada mata kuliah ini. Data mata kuliah tetap tersimpan.',
    columns: [
      { label: 'Hari', w: 85, key: 'hari' },
      { label: 'Jam', w: 105, render: (r) => esc(jamText(r.jam, r.jamMulai, r.jamSelesai)) },
      { label: 'Mata Kuliah', w: 190, key: 'mataKuliah' },
      { label: 'Kelas', w: 85, key: 'kelas' },
      { label: 'Dosen', w: 135, key: 'dosen' },
      { label: 'Ruangan', w: 100, render: (r) => esc(String(r.ruangan || '-').replace(/^Ruang\s+/i, '')) },
      { label: 'Aksi', cls: 'cell-actions', w: 140, render: (r) => actionsHTML(r.id, true, `${r.mataKuliah} (${r.kelas})`) }
    ]
  },
  'admin-ruangan': {
    api: '/admin/ruangan', listKey: 'ruangan', formView: 'admin-ruangan-form',
    headTitle: 'Data Ruangan', headSub: 'Kelola kode ruangan, kapasitas, dan lokasi ruang kuliah.', addLabel: '+ Ruangan',
    heading: 'Daftar Data Ruangan', deleteName: 'ruangan',
    deleteNote: 'Ruangan yang masih digunakan pada jadwal kuliah tidak dapat dihapus.',
    columns: [
      { label: 'Kode Ruang', w: 100, key: 'kode' },
      { label: 'Nama Ruangan', w: 180, key: 'nama' },
      { label: 'Gedung', w: 130, key: 'gedung' },
      { label: 'Kapasitas', w: 90, key: 'kapasitas' },
      { label: 'Status', w: 95, render: (r) => statusPlain(r.status || 'Aktif') },
      { label: 'Aksi', cls: 'cell-actions', w: 140, render: (r) => actionsHTML(r.id, true, r.nama) }
    ]
  }
};

function adminListView(key) {
  const cfg = ADMIN_LISTS[key];
  return async () => {
    const q = state.search[key] || '';
    const data = await api(cfg.api + (q ? '?q=' + encodeURIComponent(q) : ''));
    const rows = data[cfg.listKey] || [];
    return {
      html: `
        <div class="card page-head">
          <div><h2>${cfg.headTitle}</h2><p>${cfg.headSub}</p></div>
          <div class="head-actions"><button type="button" class="btn btn-primary" data-add>${cfg.addLabel}</button></div>
        </div>
        <div class="card table-card">
          <div class="table-card-head"><h3>${cfg.heading}</h3></div>
          <div class="search-row">
            <div class="search-box">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.65" y2="16.65"/></svg>
              <input id="list-search" type="text" placeholder="Cari berdasarkan kata kunci..." value="${esc(q)}" />
            </div>
            <button type="button" class="btn btn-primary" id="list-search-btn">Cari</button>
          </div>
          ${tableHTML(cfg.columns, rows, {
            empty: q ? 'Data tidak ditemukan.' : 'Belum ada data.',
            wrapClass: 'compact admin-table',
            minWidth: cfg.columns.reduce((sum, c) => sum + (c.w || 0), 0)
          })}
        </div>`,
      bind: (root) => {
        $('[data-add]', root).addEventListener('click', () => navigate(cfg.formView));
        const input = $('#list-search', root);
        const doSearch = () => {
          state.search[key] = input.value.trim();
          navigate(key);
        };
        $('#list-search-btn', root).addEventListener('click', doSearch);
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); doSearch(); }
        });
        $$('[data-edit]', root).forEach((b) =>
          b.addEventListener('click', () => navigate(cfg.formView, { id: Number(b.dataset.edit) }))
        );
        $$('[data-del]', root).forEach((b) =>
          b.addEventListener('click', () => {
            const nama = b.dataset.name ? ` "${b.dataset.name}"` : '';
            const tr = b.closest('tr');
            const trList = $$('table.data tbody tr', root);
            const row = rows[trList.indexOf(tr)] || {};
            const note = typeof cfg.deleteNote === 'function' ? cfg.deleteNote(row) : cfg.deleteNote;
            confirmModal({
              title: `Hapus data ${cfg.deleteName}${nama}?`,
              message: note || 'Data yang dihapus tidak dapat dikembalikan.',
              confirmLabel: 'Hapus',
              cancelLabel: 'Batal',
              danger: true,
              onConfirm: async () => {
                try {
                  const res = await api(`${cfg.api}/${b.dataset.del}`, { method: 'DELETE' });
                  toast(res.message || 'Data berhasil dihapus.', 'success');
                  navigate(key);
                } catch (err) {
                  toast(err.message || 'Gagal menghapus data.', 'error');
                }
              }
            });
          })
        );
      }
    };
  };
}

/* ==================== ADMIN: FORM CRUD ==================== */

const SEMESTER_KE_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ value: n, label: `Semester ${n}` }));

const ADMIN_FORMS = {
  'admin-mhs-form': {
    mode: 'user', api: '/admin/mahasiswa', listKey: 'mahasiswa', listView: 'admin-mahasiswa',
    formTitle: 'Form Mahasiswa', defaultPassword: 'mhs123',
    fields: [
      { name: 'nimNidn', label: 'NIM', required: true, placeholder: 'Masukkan NIM', autocomplete: 'off' },
      { name: 'nama', label: 'Nama Lengkap', required: true, placeholder: 'Masukkan nama mahasiswa' },
      { name: 'prodi', label: 'Program Studi', required: true, type: 'select', optionsKey: 'prodi', placeholder: 'Pilih program studi' },
      { name: 'email', label: 'Email', required: true, type: 'email', placeholder: 'Masukkan email akademik', autocomplete: 'off' },
      { name: 'username', label: 'Username', placeholder: 'Masukkan username', autocomplete: 'off' },
      { name: 'password', label: 'Password', type: 'password', placeholder: 'Buat password akun', autocomplete: 'new-password' }
    ]
  },
  'admin-dosen-form': {
    mode: 'user', api: '/admin/dosen', listKey: 'dosen', listView: 'admin-dosen',
    formTitle: 'Form Dosen', defaultPassword: 'dosen123',
    fields: [
      { name: 'nimNidn', label: 'NUPTK', required: true, placeholder: 'Masukkan NUPTK', autocomplete: 'off' },
      { name: 'nama', label: 'Nama Lengkap', required: true, placeholder: 'Masukkan nama dosen' },
      { name: 'prodi', label: 'Program Studi', required: true, type: 'select', optionsKey: 'prodi', placeholder: 'Pilih program studi' },
      { name: 'email', label: 'Email', required: true, type: 'email', placeholder: 'Masukkan email dosen', autocomplete: 'off' },
      { name: 'username', label: 'Username', placeholder: 'Masukkan username', autocomplete: 'off' },
      { name: 'password', label: 'Password', type: 'password', placeholder: 'Buat password akun', autocomplete: 'new-password' },
      {
        name: 'mataKuliahIds', label: 'Mata Kuliah Diampu', type: 'checklist', span2: true,
        empty: 'Belum ada mata kuliah yang dapat dipilih.',
        hint: 'Centang satu atau lebih mata kuliah yang diampu dosen ini. Mata kuliah yang tidak dicentang akan dilepas dari dosen ini; memilih mata kuliah milik dosen lain akan memindahkan pengampuannya.',
        options: (opts, values, id) => (opts.mataKuliah || []).map((m) => {
          const isSelf = id && Number(m.dosenId) === Number(id);
          const parts = [];
          if (m.kelas && m.kelas !== '-') parts.push(`Kelas ${m.kelas}`);
          if (m.punyaJadwal) parts.push(`${m.hari} ${dotTime(m.jamMulai)}–${dotTime(m.jamSelesai)}`);
          parts.push(isSelf ? 'Dosen ini' : (m.dosenId ? `Saat ini: ${m.dosenNama}` : 'Belum ada pengampu'));
          return {
            value: m.id,
            title: `${m.kode} • ${m.nama}`,
            meta: parts.join(' • '),
            tag: isSelf ? 'Diampu' : (m.dosenId ? 'Pindahkan' : '')
          };
        })
      }
    ]
  },
  'admin-matkul-form': {
    mode: 'matkul', api: '/admin/mata-kuliah', listView: 'admin-matkul',
    formTitle: 'Form Mata Kuliah',
    fields: [
      { name: 'kode', label: 'Kode Mata Kuliah', required: true, placeholder: 'Masukkan kode', autocomplete: 'off' },
      { name: 'nama', label: 'Nama Mata Kuliah', required: true, placeholder: 'Masukkan nama mata kuliah' },
      { name: 'sks', label: 'SKS', required: true, type: 'number', min: 1, max: 6, default: 3, placeholder: 'Masukkan jumlah SKS' },
      { name: 'prodi', label: 'Program Studi', required: true, type: 'select', optionsKey: 'prodi', placeholder: 'Pilih program studi' },
      { name: 'semesterKe', label: 'Semester', type: 'select', options: SEMESTER_KE_OPTIONS, placeholder: 'Pilih semester' },
      {
        name: 'dosenId', label: 'Dosen Pengampu', type: 'select',
        options: (opts) => (opts.dosen || []).map((d) => ({ value: d.id, label: d.nama })),
        placeholder: 'Belum ditentukan'
      },
      { name: 'deskripsi', label: 'Deskripsi', placeholder: 'Masukkan deskripsi' }
    ]
  },
  'admin-jadwal-form': {
    mode: 'jadwal', api: '/admin/jadwal', listView: 'admin-jadwal',
    formTitle: 'Form Jadwal Kuliah',
    fields: [
      {
        name: 'mataKuliahId', label: 'Mata Kuliah', required: true, type: 'select', placeholder: 'Pilih mata kuliah',
        disabledOnEdit: true,
        options: (opts, values) =>
          (opts.mataKuliah || [])
            .filter((m) => !m.punyaJadwal || m.id === Number(values.mataKuliahId))
            .map((m) => ({ value: m.id, label: `${m.kode} - ${m.nama}` }))
      },
      { name: 'kelas', label: 'Kelas', required: true, type: 'select', optionsKey: 'kelas', placeholder: 'Pilih kelas' },
      { name: 'hari', label: 'Hari', required: true, type: 'select', optionsKey: 'hari', placeholder: 'Pilih hari' },
      { name: 'jamMulai', label: 'Jam Mulai', required: true, type: 'time', placeholder: 'HH:MM' },
      { name: 'jamSelesai', label: 'Jam Selesai', required: true, type: 'time', placeholder: 'HH:MM' },
      {
        name: 'dosenId', label: 'Dosen Pengampu', required: true, type: 'select',
        options: (opts) => (opts.dosen || []).map((d) => ({ value: d.id, label: d.nama })),
        placeholder: 'Pilih dosen'
      },
      {
        name: 'ruanganId', label: 'Ruangan', required: true, type: 'select',
        options: (opts) => (opts.ruangan || []).map((r) => ({ value: r.id, label: `${r.nama} (${r.kode})` })),
        placeholder: 'Pilih ruangan'
      },
      { name: 'tahunAkademik', label: 'Tahun Akademik', type: 'select', optionsKey: 'tahunAkademik', placeholder: 'Pilih tahun akademik' }
    ]
  },
  'admin-ruangan-form': {
    mode: 'ruangan', api: '/admin/ruangan', listView: 'admin-ruangan',
    formTitle: 'Form Ruangan',
    fields: [
      { name: 'kode', label: 'Kode Ruangan', required: true, placeholder: 'Masukkan kode ruangan', autocomplete: 'off' },
      { name: 'nama', label: 'Nama Ruangan', required: true, placeholder: 'Masukkan nama ruangan' },
      { name: 'gedung', label: 'Gedung', placeholder: 'Masukkan gedung' },
      { name: 'kapasitas', label: 'Kapasitas', required: true, type: 'number', min: 1, default: 30, placeholder: 'Masukkan kapasitas' },
      { name: 'lokasi', label: 'Lokasi', placeholder: 'Masukkan lokasi' },
      { name: 'status', label: 'Status', type: 'select', options: ['Aktif', 'Nonaktif'], placeholder: 'Pilih status' }
    ]
  }
};

const NUMERIC_FORM_FIELDS = ['sks', 'kapasitas', 'dosenId', 'ruanganId', 'mataKuliahId', 'semesterKe'];

function adminFormView(key) {
  const cfg = ADMIN_FORMS[key];
  return async (params) => {
    const opts = await api('/admin/options');
    const id = params.id ? Number(params.id) : null;
    let values = {};

    if (cfg.mode === 'user') {
      const list = await api(cfg.api);
      const row = id ? (list[cfg.listKey] || []).find((r) => r.id === id) : null;
      if (id && !row) throw new Error('Data tidak ditemukan.');
      if (row) values = { ...row };
    } else if (cfg.mode === 'matkul') {
      const list = await api('/admin/mata-kuliah');
      const row = id ? (list.mataKuliah || []).find((r) => r.id === id) : null;
      if (id && !row) throw new Error('Mata kuliah tidak ditemukan.');
      if (row) values = { ...row };
    } else if (cfg.mode === 'jadwal') {
      const list = await api('/admin/jadwal');
      const row = id ? (list.jadwal || []).find((r) => r.id === id) : null;
      if (id && !row) throw new Error('Jadwal tidak ditemukan.');
      if (row) {
        values = {
          ...row,
          jamMulai: String(row.jamMulai || '').replace('.', ':'),
          jamSelesai: String(row.jamSelesai || '').replace('.', ':')
        };
      }
    } else if (cfg.mode === 'ruangan') {
      const list = await api('/admin/ruangan');
      const row = id ? (list.ruangan || []).find((r) => r.id === id) : null;
      if (id && !row) throw new Error('Ruangan tidak ditemukan.');
      if (row) values = { ...row };
    }

    const buildField = (f) => {
      const val = values[f.name] ?? f.default ?? '';
      let control = '';
      let extraLabel = '';
      if (f.type === 'select') {
        let list;
        if (typeof f.options === 'function') list = f.options(opts, values, id);
        else if (f.optionsKey) list = opts[f.optionsKey] || [];
        else list = f.options || [];
        const disabled = f.disabledOnEdit && id ? ' disabled' : '';
        control = `<select class="select" name="${f.name}"${f.required && !disabled ? ' required' : ''}${disabled}>${optionsHTML(list, val, f.placeholder || 'Pilih')}</select>`;
      } else if (f.type === 'checklist') {
        let list;
        if (typeof f.options === 'function') list = f.options(opts, values, id);
        else if (f.optionsKey) list = opts[f.optionsKey] || [];
        else list = f.options || [];
        const selectedValues = new Set((Array.isArray(val) ? val : []).map((v) => String(v)));
        const checkedCount = list.filter((item) => selectedValues.has(String(item.value))).length;
        extraLabel = ` <span class="assign-count" data-assign-count>${checkedCount} dipilih</span>`;
        if (!list.length) {
          control = `<div class="assign-empty">${esc(f.empty || 'Belum ada pilihan.')}</div>`;
        } else {
          const items = list.map((item) => {
            const checked = selectedValues.has(String(item.value));
            const meta = item.meta ? `<small>${esc(item.meta)}</small>` : '';
            const tag = item.tag ? `<span class="assign-opt-tag">${esc(item.tag)}</span>` : '';
            return `<label class="assign-opt${checked ? ' is-checked' : ''}">
                <input type="checkbox" name="${esc(f.name)}" value="${esc(item.value)}"${checked ? ' checked' : ''} />
                <span class="assign-opt-body"><strong>${esc(item.title || item.label)}</strong>${meta}</span>
                ${tag}
              </label>`;
          }).join('');
          control = `<div class="assign-list" data-assign-list role="group" aria-label="${esc(f.label)}">${items}</div>`;
          if (f.hint) control += `<span class="form-hint">${esc(f.hint)}</span>`;
        }
      } else if (f.type === 'textarea') {
        control = `<textarea class="textarea" name="${f.name}" rows="3" placeholder="${esc(f.placeholder || '')}">${esc(val)}</textarea>`;
      } else {
        const attrs = [
          'class="input"',
          `type="${f.type || 'text'}"`,
          `name="${f.name}"`,
          `placeholder="${esc(f.placeholder || '')}"`,
          f.required ? 'required' : '',
          f.min !== undefined ? `min="${f.min}"` : '',
          f.max !== undefined ? `max="${f.max}"` : '',
          f.autocomplete ? `autocomplete="${f.autocomplete}"` : ''
        ].filter(Boolean).join(' ');
        const valueAttr = f.type === 'password' ? '' : ` value="${esc(val)}"`;
        control = `<input ${attrs}${valueAttr} />`;
        if (f.type === 'password') {
          control = `<div class="pass-wrap">${control}${passToggleHTML()}</div>`;
        }
      }
      return `<div class="field${f.span2 ? ' span-2' : ''}">
          <label>${esc(f.label)}${f.required ? ' *' : ''}${extraLabel}</label>
          ${control}
        </div>`;
    };

    return {
      html: `
        <div class="card form-card">
          <h3>${esc(cfg.formTitle)}</h3>
          <form id="crud-form" novalidate>
            <div class="form-grid">${cfg.fields.map(buildField).join('')}</div>
            <div class="form-error" id="form-error"></div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary">Simpan Data</button>
              <button type="button" class="btn btn-ghost" data-back>Batal</button>
            </div>
          </form>
        </div>`,
      bind: (root) => {
        $$('[data-back]', root).forEach((b) => b.addEventListener('click', () => navigate(cfg.listView)));
        const form = $('#crud-form', root);
        const errBox = $('#form-error', root);
        $$('[data-assign-list]', root).forEach((list) => {
          const field = list.closest('.field');
          const countEl = field ? $('[data-assign-count]', field) : null;
          const syncAssign = () => {
            const boxes = $$('input[type="checkbox"]', list);
            boxes.forEach((box) => {
              const opt = box.closest('.assign-opt');
              if (opt) opt.classList.toggle('is-checked', box.checked);
            });
            if (countEl) countEl.textContent = `${boxes.filter((b) => b.checked).length} dipilih`;
          };
          list.addEventListener('change', syncAssign);
        });
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          errBox.classList.remove('show');
          if (!form.checkValidity()) { form.reportValidity(); return; }
          const fd = new FormData(form);
          const body = {};
          for (const f of cfg.fields) {
            if (f.type === 'checklist') {
              body[f.name] = $$(`input[name="${f.name}"]:checked`, form).map((i) => Number(i.value));
              continue;
            }
            if (!fd.has(f.name)) continue; // disabled select (mis. mata kuliah saat edit jadwal)
            const raw = String(fd.get(f.name) ?? '').trim();
            if (f.type === 'password' && !raw) continue; // jangan ubah password jika kosong
            body[f.name] = raw;
          }
          for (const k of NUMERIC_FORM_FIELDS) {
            if (body[k] !== undefined && body[k] !== '') body[k] = Number(body[k]);
          }
          const btn = form.querySelector('button[type=submit]');
          btn.disabled = true;
          try {
            let res;
            if (id) res = await api(`${cfg.api}/${id}`, { method: 'PUT', body });
            else res = await api(cfg.api, { method: 'POST', body });
            toast(res.message || 'Data berhasil disimpan.', 'success');
            navigate(cfg.listView);
          } catch (err) {
            errBox.textContent = err.message || 'Gagal menyimpan data.';
            errBox.classList.add('show');
            btn.disabled = false;
            errBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        });
      }
    };
  };
}

/* ==================== VIEW REGISTRY ==================== */

Object.assign(VIEWS, {
  dashboard: () => {
    if (state.user.role === 'mahasiswa') return viewMhsDashboard();
    if (state.user.role === 'dosen') return viewDosenDashboard();
    return viewAdminDashboard();
  },
  'mhs-matkul': viewMhsMatkul,
  'qr-list': viewQrList,
  'qr-detail': viewQrDetail,
  status: viewStatus,
  rekap: viewRekapMhs,
  'absen-dosen': viewAbsenDosen,
  'mata-kuliah': viewDosenMatkul,
  'detail-matkul': viewDetailMatkul,
  'tambah-jadwal': viewTambahJadwal,
  sesi: viewSesi,
  'rekap-mahasiswa': viewRekapMhsDosen,
  'rekap-dosen': viewRekapDosen,
  'admin-mahasiswa': adminListView('admin-mahasiswa'),
  'admin-dosen': adminListView('admin-dosen'),
  'admin-matkul': adminListView('admin-matkul'),
  'admin-jadwal': adminListView('admin-jadwal'),
  'admin-ruangan': adminListView('admin-ruangan'),
  'admin-mhs-form': adminFormView('admin-mhs-form'),
  'admin-dosen-form': adminFormView('admin-dosen-form'),
  'admin-matkul-form': adminFormView('admin-matkul-form'),
  'admin-jadwal-form': adminFormView('admin-jadwal-form'),
  'admin-ruangan-form': adminFormView('admin-ruangan-form')
});

/* ==================== GLOBAL EVENTS & BOOT ==================== */

// Tangkap parameter check-in dari QR sesi yang dipindai lewat kamera HP:
// http://host/?absen=<sesiId>&kode=<token>
(function captureAbsenFromUrl() {
  try {
    const p = new URLSearchParams(window.location.search);
    const absen = p.get('absen');
    const kode = p.get('kode');
    if (!absen || !kode) return;
    sessionStorage.setItem('attendix_absen', JSON.stringify({ absen, kode }));
    p.delete('absen');
    p.delete('kode');
    const qs = p.toString();
    const clean = window.location.pathname + (qs ? '?' + qs : '') + window.location.hash;
    window.history.replaceState({}, '', clean);
  } catch (e) { /* ignore */ }
})();

function bindGlobal() {
  const form = $('#login-form');
  if (form) form.addEventListener('submit', handleLogin);

  const forgot = $('#forgot-link');
  if (forgot) forgot.addEventListener('click', (e) => {
    e.preventDefault();
    const el = $('#login-error');
    if (el) el.textContent = 'Lupa password? Silakan hubungi administrator akademik untuk reset password.';
  });

  $$('.login-demo [data-demo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [u, p] = String(btn.dataset.demo).split(':');
      $('#identifier').value = u;
      $('#password').value = p;
      const f = $('#login-form');
      if (f) f.requestSubmit ? f.requestSubmit() : f.dispatchEvent(new Event('submit', { cancelable: true }));
    });
  });

  const logoutBtn = $('#logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', () => {
    confirmModal({
      layout: 'logout',
      title: 'Apakah Anda yakin ingin keluar?',
      message: 'Anda akan keluar dari akun ini dan perlu masuk kembali untuk melanjutkan.',
      confirmLabel: 'Ya, Keluar',
      cancelLabel: 'Batal',
      onConfirm: () => {
        logoutLocal();
        toast('Anda telah keluar dari aplikasi.');
      }
    });
  });

  const notifBtn = $('#notif-btn');
  if (notifBtn) notifBtn.addEventListener('click', toggleNotif);

  // Tampilkan / sembunyikan password (login & form admin)
  document.addEventListener('click', (e) => {
    const btn = e.target.closest ? e.target.closest('[data-toggle-password]') : null;
    if (!btn) return;
    e.preventDefault();
    const wrap = btn.closest('.pass-wrap');
    const input = wrap ? wrap.querySelector('input') : null;
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.classList.toggle('is-visible', show);
    btn.setAttribute('aria-pressed', String(show));
    btn.setAttribute('aria-label', show ? 'Sembunyikan password' : 'Tampilkan password');
    btn.title = show ? 'Sembunyikan password' : 'Tampilkan password';
    input.focus({ preventScroll: true });
  });

  document.addEventListener('click', (e) => {
    const wrap = e.target.closest ? e.target.closest('.notif-wrap') : null;
    if (!wrap) closeNotif();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($('#modal-root') && $('#modal-root').innerHTML.trim()) closeModal();
      closeNotif();
    }
  });
}

async function boot() {
  bindGlobal();
  const started = Date.now();
  if (state.token && state.user) {
    try {
      const me = await api('/auth/me');
      state.user = { ...state.user, ...me.user };
      localStorage.setItem('attendix_user', JSON.stringify(state.user));
      await wait(Math.max(0, 850 - (Date.now() - started)));
      if (state.token) { enterApp(); return; }
    } catch (err) {
      // token tidak valid → logoutLocal sudah dipanggil oleh api()
    }
  }
  await wait(Math.max(0, 850 - (Date.now() - started)));
  if (!state.token) showLogin();
}

document.addEventListener('DOMContentLoaded', boot);

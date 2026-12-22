const express = require('express');
const bcrypt = require('bcryptjs');
const {
  readDB,
  writeDB,
  nextId,
  PRODI_LIST,
  SEMESTER_LIST,
  HARI_LIST,
  TAHUN_AKADEMIK_LIST
} = require('../database/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { toCsv, formatTanggalIndo } = require('../utils/csv');

const router = express.Router();
router.use(authenticateToken, authorizeRoles('admin'));

/* ==================== HELPERS ==================== */

function fail(status, message) {
  const err = new Error(message);
  err.status = status;
  throw err;
}

function route(fn) {
  return (req, res) => {
    try {
      fn(req, res);
    } catch (err) {
      if (err.status) return res.status(err.status).json({ message: err.message });
      console.error('[ADMIN ERROR]', err);
      return res.status(500).json({ message: 'Terjadi kesalahan pada server.' });
    }
  };
}

function sanitizeUser(u) {
  const { passwordHash, ...safe } = u;
  return safe;
}

function text(v) {
  return String(v ?? '').trim();
}

function normalizeJam(v) {
  const raw = text(v).replace(':', '.');
  const m = raw.match(/^(\d{1,2})[.:](\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}.${String(min).padStart(2, '0')}`;
}

function shortDosenName(nama) {
  let s = String(nama || '')
    .replace(/^(Dr\.|Prof\.|Ir\.|Drs\.|Dra\.|H\.)\s*/i, '')
    .replace(/,\s*(M\.Kom\.|S\.Kom\.|M\.T\.|M\.Si\.|Ph\.D\.|S\.T\.|M\.M\.).*$/i, '')
    .trim();
  const parts = s.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
  return s || '-';
}

function mapJadwal(db, mk) {
  const dosen = db.users.find((u) => u.id === mk.dosenId);
  return {
    id: mk.id,
    mataKuliahId: mk.id,
    kode: mk.kode,
    hari: mk.hari,
    jamMulai: mk.jamMulai,
    jamSelesai: mk.jamSelesai,
    jam: `${mk.jamMulai}–${mk.jamSelesai}`,
    mataKuliah: mk.nama,
    kelas: mk.kelas,
    dosenId: mk.dosenId,
    dosen: dosen ? shortDosenName(dosen.nama) : '-',
    dosenNama: dosen ? dosen.nama : '-',
    ruanganId: mk.ruanganId || null,
    ruangan: mk.ruangan,
    tahunAkademik: mk.tahunAkademik || '2026/2027',
    semester: mk.semester
  };
}

function enrollKelas(db, mk, kelas) {
  const target = String(kelas || '').trim().toUpperCase();
  if (!target || target === '-') return 0;
  const mhsKelas = db.users.filter(
    (u) => u.role === 'mahasiswa' && String(u.kelas || '').toUpperCase() === target
  );
  let added = 0;
  for (const mhs of mhsKelas) {
    const exists = db.pesertaKelas.some(
      (p) => p.mataKuliahId === mk.id && p.mahasiswaId === mhs.id
    );
    if (!exists) {
      db.pesertaKelas.push({
        id: nextId(db.pesertaKelas),
        mataKuliahId: mk.id,
        mahasiswaId: mhs.id,
        status: 'Aktif'
      });
      added++;
    }
  }
  return added;
}

/* ==================== PENGAMPUAN MATA KULIAH (DOSEN) ==================== */

function getDosenMataKuliah(db, dosenId) {
  return db.mataKuliah
    .filter((m) => m.dosenId === dosenId)
    .slice()
    .sort((a, b) => String(a.kode).localeCompare(String(b.kode)))
    .map((m) => ({
      id: m.id,
      kode: m.kode,
      nama: m.nama,
      kelas: m.kelas || '-',
      semester: m.semester || '-',
      hari: m.hari && m.hari !== '-' ? m.hari : null
    }));
}

function withDosenAssignments(db, user) {
  const safe = sanitizeUser(user);
  if (!user || user.role !== 'dosen') return safe;
  const mataKuliah = getDosenMataKuliah(db, user.id);
  return {
    ...safe,
    mataKuliah,
    mataKuliahIds: mataKuliah.map((m) => m.id),
    jumlahMatkul: mataKuliah.length
  };
}

function parseDosenPengampu(db, raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string' && !raw.trim()) return null;
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) fail(400, 'Dosen pengampu tidak valid.');
  const dosen = db.users.find((u) => u.id === id && u.role === 'dosen');
  if (!dosen) fail(404, 'Dosen pengampu tidak ditemukan.');
  return dosen.id;
}

/**
 * Sinkronkan daftar mata kuliah yang diampu seorang dosen.
 * - ID yang dipilih -> dosenId diisi dosen ini (termasuk memindahkan dari dosen lain).
 * - Mata kuliah milik dosen ini yang tidak dipilih -> dosenId dilepas (null).
 */
function syncPengampuanDosen(db, dosenId, rawIds) {
  if (!Array.isArray(rawIds)) fail(400, 'Daftar mata kuliah yang diampu harus berupa array.');
  const ids = new Set();
  for (const raw of rawIds) {
    const id = Number(raw);
    if (!Number.isInteger(id) || id <= 0) fail(400, 'Daftar mata kuliah yang diampu tidak valid.');
    ids.add(id);
  }
  const mkById = new Map(db.mataKuliah.map((m) => [m.id, m]));
  for (const id of ids) {
    if (!mkById.has(id)) fail(404, `Mata kuliah dengan ID ${id} tidak ditemukan.`);
  }
  let changed = 0;
  for (const mk of db.mataKuliah) {
    const dipilih = ids.has(mk.id);
    const target = dipilih ? dosenId : (mk.dosenId === dosenId ? null : mk.dosenId);
    if (mk.dosenId !== target) {
      mk.dosenId = target;
      changed++;
    }
  }
  return changed;
}

/* ==================== DASHBOARD ==================== */

router.get('/dashboard', route((req, res) => {
  const db = readDB();
  const mahasiswa = db.users
    .filter((u) => u.role === 'mahasiswa')
    .slice()
    .sort((a, b) => b.id - a.id)
    .slice(0, 5)
    .map((u) => ({ nimNidn: u.nimNidn, nama: u.nama, prodi: u.prodi, status: u.status || 'Aktif' }));

  res.json({
    stats: {
      totalMahasiswa: db.users.filter((u) => u.role === 'mahasiswa').length,
      totalDosen: db.users.filter((u) => u.role === 'dosen').length,
      totalMatkul: db.mataKuliah.length,
      totalRuangan: (db.ruangan || []).length,
      sesiAktif: db.sesiAbsensi.filter((s) => s.status === 'aktif').length
    },
    dataTerbaru: mahasiswa
  });
}));

router.get('/options', route((req, res) => {
  const db = readDB();
  const kelasSet = new Set(['SI-4A', 'SI-4B', 'SI-5A', 'SI-5B']);
  for (const mk of db.mataKuliah) {
    if (mk.kelas && mk.kelas !== '-') kelasSet.add(mk.kelas);
  }
  for (const u of db.users) {
    if (u.role === 'mahasiswa' && u.kelas && u.kelas !== '-') kelasSet.add(u.kelas);
  }
  const semesterSet = new Set(SEMESTER_LIST);
  for (const mk of db.mataKuliah) if (mk.semester) semesterSet.add(mk.semester);

  res.json({
    prodi: PRODI_LIST,
    semester: [...semesterSet],
    hari: HARI_LIST,
    tahunAkademik: TAHUN_AKADEMIK_LIST,
    kelas: [...kelasSet].sort(),
    dosen: db.users
      .filter((u) => u.role === 'dosen')
      .slice()
      .sort((a, b) => String(a.nama).localeCompare(String(b.nama)))
      .map((u) => ({
        id: u.id,
        nama: u.nama,
        nimNidn: u.nimNidn,
        mataKuliahIds: db.mataKuliah.filter((m) => m.dosenId === u.id).map((m) => m.id)
      })),
    mataKuliah: db.mataKuliah
      .slice()
      .sort((a, b) => a.kode.localeCompare(b.kode))
      .map((m) => {
        const dosen = m.dosenId ? db.users.find((u) => u.id === m.dosenId) : null;
        return {
          id: m.id,
          kode: m.kode,
          nama: m.nama,
          kelas: m.kelas || '-',
          semester: m.semester || '-',
          hari: m.hari && m.hari !== '-' ? m.hari : null,
          jamMulai: m.jamMulai && m.jamMulai !== '-' ? m.jamMulai : null,
          jamSelesai: m.jamSelesai && m.jamSelesai !== '-' ? m.jamSelesai : null,
          punyaJadwal: !!(m.hari && m.hari !== '-'),
          dosenId: m.dosenId || null,
          dosenNama: dosen ? dosen.nama : null
        };
      }),
    ruangan: (db.ruangan || []).map((r) => ({ id: r.id, kode: r.kode, nama: r.nama, status: r.status }))
  });
}));

/* ==================== USERS: MAHASISWA & DOSEN ==================== */

function listUsersByRole(db, role, q) {
  const key = String(q || '').trim().toLowerCase();
  return db.users
    .filter((u) => u.role === role)
    .filter((u) => {
      if (!key) return true;
      const basic = [u.nimNidn, u.nama, u.prodi, u.email, u.username, u.kelas];
      if (role === 'dosen') {
        const mk = getDosenMataKuliah(db, u.id);
        for (const m of mk) basic.push(m.kode, m.nama);
      }
      return basic
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(key));
    })
    .map((u) => withDosenAssignments(db, u));
}

function createUserByRole(db, role, body) {
  const nimNidn = text(body.nimNidn ?? body.nuptk ?? body.nidn);
  const nama = text(body.nama);
  const prodi = text(body.prodi) || 'Sistem Informasi';
  const email = text(body.email);
  if (!nimNidn || !nama || !email) {
    fail(400, role === 'mahasiswa'
      ? 'NIM, Nama Lengkap, dan Email wajib diisi.'
      : 'NUPTK, Nama Lengkap, dan Email wajib diisi.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Format email tidak valid.');

  let username = text(body.username).toLowerCase().replace(/\s+/g, '');
  if (!username) username = nimNidn.toLowerCase().replace(/[^a-z0-9._-]/g, '') || `${role}${nextId(db.users)}`;
  const defaultPassword = role === 'mahasiswa' ? 'mhs123' : 'dosen123';
  const rawPassword = text(body.password);
  const password = rawPassword || defaultPassword;

  if (db.users.some((u) => u.username.toLowerCase() === username)) fail(409, 'Username sudah digunakan.');
  if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) fail(409, 'Email sudah terdaftar.');
  if (db.users.some((u) => u.nimNidn === nimNidn)) {
    fail(409, role === 'mahasiswa' ? 'NIM sudah terdaftar.' : 'NUPTK sudah terdaftar.');
  }

  const newUser = {
    id: nextId(db.users),
    username,
    email,
    passwordHash: bcrypt.hashSync(password, 10),
    nama,
    role,
    nimNidn,
    kelas: role === 'mahasiswa' ? (text(body.kelas) || '-') : '-',
    prodi,
    status: text(body.status) || 'Aktif'
  };
  db.users.push(newUser);
  if (role === 'dosen' && body.mataKuliahIds !== undefined) {
    syncPengampuanDosen(db, newUser.id, body.mataKuliahIds);
  }
  return { user: newUser, usedDefaultPassword: !rawPassword, defaultPassword };
}

function updateUserByRole(db, role, id, body) {
  const user = db.users.find((u) => u.id === Number(id) && u.role === role);
  if (!user) fail(404, role === 'mahasiswa' ? 'Data mahasiswa tidak ditemukan.' : 'Data dosen tidak ditemukan.');

  const nimNidn = text(body.nimNidn ?? body.nuptk ?? body.nidn);
  const nama = text(body.nama);
  const prodi = text(body.prodi) || user.prodi;
  const email = text(body.email);
  if (!nimNidn || !nama || !email) {
    fail(400, role === 'mahasiswa'
      ? 'NIM, Nama Lengkap, dan Email wajib diisi.'
      : 'NUPTK, Nama Lengkap, dan Email wajib diisi.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Format email tidak valid.');

  const username = text(body.username).toLowerCase().replace(/\s+/g, '') || user.username;
  if (db.users.some((u) => u.id !== user.id && u.username.toLowerCase() === username)) {
    fail(409, 'Username sudah digunakan.');
  }
  if (db.users.some((u) => u.id !== user.id && u.email.toLowerCase() === email.toLowerCase())) {
    fail(409, 'Email sudah terdaftar.');
  }
  if (db.users.some((u) => u.id !== user.id && u.nimNidn === nimNidn)) {
    fail(409, role === 'mahasiswa' ? 'NIM sudah terdaftar.' : 'NUPTK sudah terdaftar.');
  }

  user.nimNidn = nimNidn;
  user.nama = nama;
  user.prodi = prodi;
  user.email = email;
  user.username = username;
  if (body.status) user.status = text(body.status);
  if (role === 'mahasiswa' && body.kelas !== undefined) user.kelas = text(body.kelas) || user.kelas;
  if (role === 'dosen' && body.mataKuliahIds !== undefined) {
    syncPengampuanDosen(db, user.id, body.mataKuliahIds);
  }
  const rawPassword = text(body.password);
  if (rawPassword) user.passwordHash = bcrypt.hashSync(rawPassword, 10);
  return user;
}

function deleteUserByRole(db, role, id, req) {
  const targetId = Number(id);
  if (targetId === req.user.id) {
    fail(400, 'Tidak dapat menghapus akun yang sedang digunakan.');
  }
  const idx = db.users.findIndex((u) => u.id === targetId && u.role === role);
  if (idx === -1) fail(404, role === 'mahasiswa' ? 'Data mahasiswa tidak ditemukan.' : 'Data dosen tidak ditemukan.');

  if (role === 'dosen') {
    const mkList = getDosenMataKuliah(db, targetId);
    if (mkList.length) {
      fail(
        400,
        `Dosen masih mengampu ${mkList.length} mata kuliah: ${mkList.map((m) => `${m.kode} - ${m.nama}`).join(', ')}. Pindahkan atau lepas pengampuannya terlebih dahulu.`
      );
    }
  }
  if (role === 'mahasiswa') {
    db.pesertaKelas = db.pesertaKelas.filter((p) => p.mahasiswaId !== targetId);
    db.absensi = db.absensi.filter((a) => a.mahasiswaId !== targetId);
  }
  db.users.splice(idx, 1);
}

router.get('/mahasiswa', route((req, res) => {
  const db = readDB();
  res.json({ mahasiswa: listUsersByRole(db, 'mahasiswa', req.query.q) });
}));

router.post('/mahasiswa', route((req, res) => {
  const db = readDB();
  const { user, usedDefaultPassword, defaultPassword } = createUserByRole(db, 'mahasiswa', req.body || {});
  writeDB(db);
  res.status(201).json({
    user: sanitizeUser(user),
    message: usedDefaultPassword
      ? `Mahasiswa berhasil ditambahkan. Password default: ${defaultPassword}`
      : 'Mahasiswa berhasil ditambahkan.'
  });
}));

router.put('/mahasiswa/:id', route((req, res) => {
  const db = readDB();
  const user = updateUserByRole(db, 'mahasiswa', req.params.id, req.body || {});
  writeDB(db);
  res.json({ user: sanitizeUser(user), message: 'Data mahasiswa berhasil diperbarui.' });
}));

router.delete('/mahasiswa/:id', route((req, res) => {
  const db = readDB();
  deleteUserByRole(db, 'mahasiswa', req.params.id, req);
  writeDB(db);
  res.json({ message: 'Data mahasiswa berhasil dihapus.' });
}));

router.get('/dosen', route((req, res) => {
  const db = readDB();
  res.json({ dosen: listUsersByRole(db, 'dosen', req.query.q) });
}));

router.post('/dosen', route((req, res) => {
  const db = readDB();
  const { user, usedDefaultPassword, defaultPassword } = createUserByRole(db, 'dosen', req.body || {});
  writeDB(db);
  const assigned = getDosenMataKuliah(db, user.id).length;
  res.status(201).json({
    user: withDosenAssignments(db, user),
    message: usedDefaultPassword
      ? `Dosen berhasil ditambahkan. Password default: ${defaultPassword}${assigned ? ` • ${assigned} mata kuliah diampu.` : ''}`
      : `Dosen berhasil ditambahkan.${assigned ? ` ${assigned} mata kuliah diampu.` : ''}`
  });
}));

router.put('/dosen/:id', route((req, res) => {
  const db = readDB();
  const user = updateUserByRole(db, 'dosen', req.params.id, req.body || {});
  writeDB(db);
  const assigned = getDosenMataKuliah(db, user.id).length;
  res.json({
    user: withDosenAssignments(db, user),
    message: req.body && req.body.mataKuliahIds !== undefined
      ? `Data dosen dan pengampuan mata kuliah berhasil diperbarui (${assigned} mata kuliah diampu).`
      : 'Data dosen berhasil diperbarui.'
  });
}));

router.delete('/dosen/:id', route((req, res) => {
  const db = readDB();
  deleteUserByRole(db, 'dosen', req.params.id, req);
  writeDB(db);
  res.json({ message: 'Data dosen berhasil dihapus.' });
}));

/* ==================== MATA KULIAH ==================== */

function listMatkul(db, q) {
  const key = String(q || '').trim().toLowerCase();
  return db.mataKuliah
    .map((m) => {
      const dosen = m.dosenId ? db.users.find((u) => u.id === m.dosenId) : null;
      return { mk: m, dosen };
    })
    .filter(({ mk: m, dosen }) => {
      if (!key) return true;
      return [m.kode, m.nama, m.prodi, m.semester, m.kelas, dosen ? dosen.nama : '']
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(key));
    })
    .sort((a, b) => String(a.mk.kode).localeCompare(String(b.mk.kode)))
    .map(({ mk: m, dosen }) => ({
      ...m,
      sks: m.sks ?? 3,
      prodi: m.prodi || 'Sistem Informasi',
      deskripsi: m.deskripsi || '',
      semesterKe: m.semesterKe ?? 4,
      dosenId: m.dosenId || null,
      dosenNama: dosen ? dosen.nama : '-',
      pesertaCount: db.pesertaKelas.filter((p) => p.mataKuliahId === m.id).length,
      jumlahMahasiswa: db.pesertaKelas.filter((p) => p.mataKuliahId === m.id).length
    }));
}

router.get('/mata-kuliah', route((req, res) => {
  const db = readDB();
  res.json({ mataKuliah: listMatkul(db, req.query.q) });
}));

router.post('/mata-kuliah', route((req, res) => {
  const db = readDB();
  const b = req.body || {};
  const kode = text(b.kode).toUpperCase();
  const nama = text(b.nama);
  const sks = Number(b.sks);
  const prodi = text(b.prodi) || 'Sistem Informasi';
  if (!kode || !nama || !sks || !prodi) fail(400, 'Kode, Nama Mata Kuliah, SKS, dan Program Studi wajib diisi.');
  if (sks < 1 || sks > 6) fail(400, 'SKS harus antara 1 sampai 6.');
  if (db.mataKuliah.some((m) => String(m.kode).toUpperCase() === kode)) fail(409, 'Kode mata kuliah sudah terdaftar.');

  const semesterKe = Number(b.semesterKe);
  if (b.semesterKe !== undefined && b.semesterKe !== '' && (!Number.isInteger(semesterKe) || semesterKe < 1 || semesterKe > 14)) {
    fail(400, 'Semester harus berupa angka 1 sampai 14.');
  }
  const dosenId = b.dosenId === undefined ? null : parseDosenPengampu(db, b.dosenId);
  const newMk = {
    id: nextId(db.mataKuliah),
    kode,
    nama,
    sks,
    prodi,
    deskripsi: text(b.deskripsi),
    kelas: '-',
    semester: text(b.semester) || 'Ganjil 2026/2027',
    semesterKe: semesterKe || 4,
    hari: '-',
    jamMulai: '-',
    jamSelesai: '-',
    ruangan: '-',
    ruanganId: null,
    tahunAkademik: '2026/2027',
    dosenId,
    status: 'Aktif'
  };
  db.mataKuliah.push(newMk);
  writeDB(db);
  res.status(201).json({
    mataKuliah: listMatkul(db).find((m) => m.id === newMk.id) || newMk,
    message: dosenId ? 'Mata kuliah berhasil ditambahkan dan ditetapkan ke dosen pengampu.' : 'Mata kuliah berhasil ditambahkan.'
  });
}));

router.put('/mata-kuliah/:id', route((req, res) => {
  const db = readDB();
  const mk = db.mataKuliah.find((m) => m.id === Number(req.params.id));
  if (!mk) fail(404, 'Mata kuliah tidak ditemukan.');
  const b = req.body || {};
  const kode = text(b.kode).toUpperCase();
  const nama = text(b.nama);
  const sks = Number(b.sks);
  const prodi = text(b.prodi) || mk.prodi;
  if (!kode || !nama || !sks || !prodi) fail(400, 'Kode, Nama Mata Kuliah, SKS, dan Program Studi wajib diisi.');
  if (sks < 1 || sks > 6) fail(400, 'SKS harus antara 1 sampai 6.');
  if (db.mataKuliah.some((m) => m.id !== mk.id && String(m.kode).toUpperCase() === kode)) {
    fail(409, 'Kode mata kuliah sudah terdaftar.');
  }
  mk.kode = kode;
  mk.nama = nama;
  mk.sks = sks;
  mk.prodi = prodi;
  if (b.semesterKe !== undefined && b.semesterKe !== '') {
    const semesterKe = Number(b.semesterKe);
    if (!Number.isInteger(semesterKe) || semesterKe < 1 || semesterKe > 14) {
      fail(400, 'Semester harus berupa angka 1 sampai 14.');
    }
    mk.semesterKe = semesterKe;
  }
  if (typeof b.semester === 'string' && b.semester.trim()) mk.semester = text(b.semester);
  if (b.deskripsi !== undefined) mk.deskripsi = text(b.deskripsi);
  if (Object.prototype.hasOwnProperty.call(b, 'dosenId')) {
    mk.dosenId = parseDosenPengampu(db, b.dosenId);
  }
  writeDB(db);
  res.json({
    mataKuliah: listMatkul(db).find((m) => m.id === mk.id) || mk,
    message: 'Mata kuliah berhasil diperbarui.'
  });
}));

router.delete('/mata-kuliah/:id', route((req, res) => {
  const db = readDB();
  const id = Number(req.params.id);
  const idx = db.mataKuliah.findIndex((m) => m.id === id);
  if (idx === -1) fail(404, 'Mata kuliah tidak ditemukan.');
  // Hapus data turunan (sesi, absensi, peserta)
  const sesiIds = db.sesiAbsensi.filter((s) => s.mataKuliahId === id).map((s) => s.id);
  db.absensi = db.absensi.filter((a) => !sesiIds.includes(a.sesiId));
  db.absensiDosen = db.absensiDosen.filter((d) => !sesiIds.includes(d.sesiId));
  db.sesiAbsensi = db.sesiAbsensi.filter((s) => s.mataKuliahId !== id);
  db.pesertaKelas = db.pesertaKelas.filter((p) => p.mataKuliahId !== id);
  db.mataKuliah.splice(idx, 1);
  writeDB(db);
  res.json({ message: 'Mata kuliah berhasil dihapus.' });
}));

/* ==================== JADWAL KULIAH ==================== */

function jadwalRows(db, q) {
  const key = String(q || '').trim().toLowerCase();
  return db.mataKuliah
    .filter((m) => m.hari && m.hari !== '-')
    .map((m) => mapJadwal(db, m))
    .filter(
      (j) =>
        !key ||
        [j.hari, j.jam, j.mataKuliah, j.kode, j.kelas, j.dosen, j.dosenNama, j.ruangan]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(key))
    );
}

router.get('/jadwal', route((req, res) => {
  const db = readDB();
  res.json({ jadwal: jadwalRows(db, req.query.q) });
}));

function validateJadwalPayload(db, body) {
  const hari = text(body.hari);
  const kelas = text(body.kelas).toUpperCase();
  const jamMulai = normalizeJam(body.jamMulai);
  const jamSelesai = normalizeJam(body.jamSelesai);
  const dosenId = Number(body.dosenId);
  const ruanganId = Number(body.ruanganId);
  if (!hari || !kelas || !jamMulai || !jamSelesai || !dosenId || !ruanganId) {
    fail(400, 'Kelas, Hari, Jam Mulai, Jam Selesai, Dosen Pengampu, dan Ruangan wajib diisi.');
  }
  if (!HARI_LIST.includes(hari)) fail(400, 'Hari tidak valid.');
  if (jamMulai >= jamSelesai) fail(400, 'Jam selesai harus lebih besar dari jam mulai.');
  const dosen = db.users.find((u) => u.id === dosenId && u.role === 'dosen');
  if (!dosen) fail(404, 'Dosen pengampu tidak ditemukan.');
  const ruangan = db.ruangan.find((r) => r.id === ruanganId);
  if (!ruangan) fail(404, 'Ruangan tidak ditemukan.');
  return {
    hari,
    kelas,
    jamMulai,
    jamSelesai,
    dosenId,
    ruangan,
    tahunAkademik: text(body.tahunAkademik) || '2026/2027'
  };
}

router.post('/jadwal', route((req, res) => {
  const db = readDB();
  const mataKuliahId = Number((req.body || {}).mataKuliahId);
  const mk = db.mataKuliah.find((m) => m.id === mataKuliahId);
  if (!mk) fail(404, 'Mata kuliah tidak ditemukan.');
  if (mk.hari && mk.hari !== '-') {
    fail(409, 'Mata kuliah ini sudah memiliki jadwal. Silakan edit jadwal yang ada.');
  }
  const v = validateJadwalPayload(db, req.body || {});
  mk.kelas = v.kelas;
  mk.hari = v.hari;
  mk.jamMulai = v.jamMulai;
  mk.jamSelesai = v.jamSelesai;
  mk.dosenId = v.dosenId;
  mk.ruanganId = v.ruangan.id;
  mk.ruangan = v.ruangan.nama;
  mk.tahunAkademik = v.tahunAkademik;
  if (req.body.semester) mk.semester = text(req.body.semester);
  enrollKelas(db, mk, mk.kelas);
  writeDB(db);
  res.status(201).json({ jadwal: mapJadwal(db, mk), message: 'Jadwal kuliah berhasil ditambahkan.' });
}));

router.put('/jadwal/:id', route((req, res) => {
  const db = readDB();
  const mk = db.mataKuliah.find((m) => m.id === Number(req.params.id));
  if (!mk) fail(404, 'Jadwal kuliah tidak ditemukan.');
  const v = validateJadwalPayload(db, req.body || {});
  mk.kelas = v.kelas;
  mk.hari = v.hari;
  mk.jamMulai = v.jamMulai;
  mk.jamSelesai = v.jamSelesai;
  mk.dosenId = v.dosenId;
  mk.ruanganId = v.ruangan.id;
  mk.ruangan = v.ruangan.nama;
  mk.tahunAkademik = v.tahunAkademik;
  if (req.body.semester) mk.semester = text(req.body.semester);
  enrollKelas(db, mk, mk.kelas);
  writeDB(db);
  res.json({ jadwal: mapJadwal(db, mk), message: 'Jadwal kuliah berhasil diperbarui.' });
}));

router.delete('/jadwal/:id', route((req, res) => {
  const db = readDB();
  const mk = db.mataKuliah.find((m) => m.id === Number(req.params.id));
  if (!mk) fail(404, 'Jadwal kuliah tidak ditemukan.');
  mk.kelas = '-';
  mk.hari = '-';
  mk.jamMulai = '-';
  mk.jamSelesai = '-';
  mk.ruangan = '-';
  mk.ruanganId = null;
  mk.dosenId = null;
  writeDB(db);
  res.json({ message: 'Jadwal kuliah berhasil dihapus.' });
}));

/* ==================== RUANGAN ==================== */

function listRuangan(db, q) {
  const key = String(q || '').trim().toLowerCase();
  return (db.ruangan || [])
    .filter(
      (r) =>
        !key ||
        [r.kode, r.nama, r.gedung, r.lokasi]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(key))
    )
    .slice()
    .sort((a, b) => String(a.kode).localeCompare(String(b.kode)));
}

router.get('/ruangan', route((req, res) => {
  const db = readDB();
  res.json({ ruangan: listRuangan(db, req.query.q) });
}));

function validateRuangan(body) {
  const kode = text(body.kode).toUpperCase();
  const nama = text(body.nama);
  const kapasitas = Number(body.kapasitas);
  if (!kode || !nama || !kapasitas) fail(400, 'Kode Ruangan, Nama Ruangan, dan Kapasitas wajib diisi.');
  if (kapasitas < 1) fail(400, 'Kapasitas ruangan tidak valid.');
  return {
    kode,
    nama,
    gedung: text(body.gedung) || '-',
    kapasitas,
    lokasi: text(body.lokasi) || '-',
    status: text(body.status) || 'Aktif'
  };
}

router.post('/ruangan', route((req, res) => {
  const db = readDB();
  if (!Array.isArray(db.ruangan)) db.ruangan = [];
  const v = validateRuangan(req.body || {});
  if (db.ruangan.some((r) => String(r.kode).toUpperCase() === v.kode)) fail(409, 'Kode ruangan sudah terdaftar.');
  const room = { id: nextId(db.ruangan), ...v };
  db.ruangan.push(room);
  writeDB(db);
  res.status(201).json({ ruangan: room, message: 'Ruangan berhasil ditambahkan.' });
}));

router.put('/ruangan/:id', route((req, res) => {
  const db = readDB();
  const room = (db.ruangan || []).find((r) => r.id === Number(req.params.id));
  if (!room) fail(404, 'Ruangan tidak ditemukan.');
  const v = validateRuangan(req.body || {});
  if (db.ruangan.some((r) => r.id !== room.id && String(r.kode).toUpperCase() === v.kode)) {
    fail(409, 'Kode ruangan sudah terdaftar.');
  }
  const oldNama = room.nama;
  Object.assign(room, v);
  // Sinkronkan nama ruangan di jadwal mata kuliah
  if (oldNama !== room.nama) {
    for (const mk of db.mataKuliah) {
      if (mk.ruanganId === room.id || mk.ruangan === oldNama) mk.ruangan = room.nama;
    }
  }
  writeDB(db);
  res.json({ ruangan: room, message: 'Ruangan berhasil diperbarui.' });
}));

router.delete('/ruangan/:id', route((req, res) => {
  const db = readDB();
  const id = Number(req.params.id);
  const idx = (db.ruangan || []).findIndex((r) => r.id === id);
  if (idx === -1) fail(404, 'Ruangan tidak ditemukan.');
  const used = db.mataKuliah.find((m) => m.ruanganId === id && m.hari && m.hari !== '-');
  if (used) fail(400, `Ruangan masih digunakan pada jadwal ${used.kode} - ${used.nama}.`);
  db.ruangan.splice(idx, 1);
  writeDB(db);
  res.json({ message: 'Ruangan berhasil dihapus.' });
}));

/* ==================== LEGACY /users (kompatibilitas) ==================== */

router.get('/users', route((req, res) => {
  const db = readDB();
  res.json({ users: db.users.map(sanitizeUser) });
}));

router.post('/users', route((req, res) => {
  const db = readDB();
  const role = text((req.body || {}).role);
  if (!['mahasiswa', 'dosen', 'admin'].includes(role)) fail(400, 'Role tidak valid.');
  if (role === 'admin') {
    const b = req.body || {};
    const username = text(b.username);
    const email = text(b.email);
    const password = text(b.password);
    const nama = text(b.nama);
    const nimNidn = text(b.nimNidn);
    if (!username || !email || !password || !nama || !nimNidn) fail(400, 'Data pengguna wajib dilengkapi.');
    if (db.users.some((u) => u.username.toLowerCase() === username.toLowerCase() || u.email.toLowerCase() === email.toLowerCase() || u.nimNidn === nimNidn)) {
      fail(409, 'Username, email, atau NIM/NIDN sudah terdaftar.');
    }
    const newUser = {
      id: nextId(db.users), username, email, passwordHash: bcrypt.hashSync(password, 10),
      nama, role: 'admin', nimNidn, kelas: '-', prodi: text(b.prodi) || 'Sistem Informasi', status: 'Aktif'
    };
    db.users.push(newUser);
    writeDB(db);
    return res.status(201).json({ user: sanitizeUser(newUser) });
  }
  const { user } = createUserByRole(db, role, req.body || {});
  writeDB(db);
  res.status(201).json({ user: sanitizeUser(user) });
}));

router.delete('/users/:id', route((req, res) => {
  const db = readDB();
  const targetId = Number(req.params.id);
  if (targetId === req.user.id) fail(400, 'Tidak dapat menghapus akun admin yang sedang dipakai.');
  const target = db.users.find((u) => u.id === targetId);
  if (!target) fail(404, 'Pengguna tidak ditemukan.');
  if (target.role === 'admin') {
    db.users = db.users.filter((u) => u.id !== targetId);
  } else {
    deleteUserByRole(db, target.role, targetId, req);
  }
  writeDB(db);
  res.json({ message: 'Pengguna berhasil dihapus.' });
}));

/* ==================== LAPORAN GLOBAL ==================== */

router.get('/laporan', route((req, res) => {
  const db = readDB();
  const rows = db.absensi
    .slice()
    .reverse()
    .map((a) => {
      const mhs = db.users.find((u) => u.id === a.mahasiswaId);
      const sesi = db.sesiAbsensi.find((s) => s.id === a.sesiId);
      const mk = sesi ? db.mataKuliah.find((m) => m.id === sesi.mataKuliahId) : null;
      return {
        tanggal: formatTanggalIndo(a.tanggal),
        nimNidn: mhs ? mhs.nimNidn : '-',
        nama: mhs ? mhs.nama : '-',
        mataKuliah: mk ? mk.nama : '-',
        kelas: mk ? mk.kelas : '-',
        waktuScan: a.waktuScan,
        status: a.status
      };
    });
  res.json({ rows });
}));

router.get('/laporan/export', route((req, res) => {
  const db = readDB();
  const rows = db.absensi.map((a) => {
    const mhs = db.users.find((u) => u.id === a.mahasiswaId);
    const sesi = db.sesiAbsensi.find((s) => s.id === a.sesiId);
    const mk = sesi ? db.mataKuliah.find((m) => m.id === sesi.mataKuliahId) : null;
    return [
      formatTanggalIndo(a.tanggal),
      mhs ? mhs.nimNidn : '-',
      mhs ? mhs.nama : '-',
      mk ? mk.nama : '-',
      mk ? mk.kelas : '-',
      a.waktuScan,
      a.status
    ];
  });
  const csv = toCsv(['Tanggal', 'NIM', 'Nama Mahasiswa', 'Mata Kuliah', 'Kelas', 'Waktu Scan', 'Status'], rows);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="laporan-absensi-global.csv"');
  res.send(csv);
}));

module.exports = router;

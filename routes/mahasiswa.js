const express = require('express');
const QRCode = require('qrcode');
const { readDB, writeDB, nextId } = require('../database/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { toCsv, formatTanggalIndo, formatWibTime, formatWibDateIso } = require('../utils/csv');

const router = express.Router();
router.use(authenticateToken, authorizeRoles('mahasiswa'));

function syncExpiredSessions(db) {
  let changed = false;
  const now = Date.now();
  for (const s of db.sesiAbsensi) {
    if (s.status === 'aktif' && s.batasWaktu && new Date(s.batasWaktu).getTime() <= now) {
      s.status = 'selesai';
      s.waktuTutup = formatWibTime();
      const logDosen = db.absensiDosen.find((d) => d.sesiId === s.id);
      if (logDosen) logDosen.status = 'Selesai';
      changed = true;
    }
  }
  if (changed) writeDB(db);
}

function hitungRekap(db, mahasiswaId, semester, mataKuliahId) {
  const enrolledIds = new Set(
    db.pesertaKelas.filter((p) => p.mahasiswaId === mahasiswaId).map((p) => p.mataKuliahId)
  );

  let matkulList = db.mataKuliah.filter((m) => enrolledIds.has(m.id));
  if (semester && semester !== 'semua') {
    matkulList = matkulList.filter((m) => m.semester === semester);
  }
  const allOptions = [...matkulList];
  if (mataKuliahId && mataKuliahId !== 'semua') {
    matkulList = matkulList.filter((m) => m.id === Number(mataKuliahId));
  }

  let totalPertemuan = 0;
  let totalHadir = 0;

  const perMatkul = matkulList.map((m) => {
    const sesiIds = db.sesiAbsensi.filter((s) => s.mataKuliahId === m.id).map((s) => s.id);
    const hadir = db.absensi.filter(
      (a) => a.mahasiswaId === mahasiswaId && a.status === 'Hadir' && sesiIds.includes(a.sesiId)
    ).length;
    const total = sesiIds.length;
    totalPertemuan += total;
    totalHadir += hadir;
    return {
      mataKuliahId: m.id,
      kode: m.kode,
      nama: m.nama,
      semester: m.semester,
      total,
      hadir,
      persentase: total ? Math.round((hadir / total) * 100) : 0
    };
  });

  return {
    stats: {
      totalPertemuan,
      hadir: totalHadir,
      persentase: totalPertemuan ? Math.round((totalHadir / totalPertemuan) * 100) : 0
    },
    perMatkul,
    mataKuliahOptions: allOptions.map((m) => ({ id: m.id, nama: m.nama }))
  };
}

router.get('/dashboard', (req, res) => {
  const db = readDB();
  const enrolledIds = new Set(
    db.pesertaKelas.filter((p) => p.mahasiswaId === req.user.id).map((p) => p.mataKuliahId)
  );
  const mataKuliah = db.mataKuliah.filter((m) => enrolledIds.has(m.id));
  const rekap = hitungRekap(db, req.user.id);

  const aktivitasTerbaru = db.absensi
    .filter((a) => a.mahasiswaId === req.user.id)
    .slice()
    .reverse()
    .slice(0, 6)
    .map((a) => {
      const sesi = db.sesiAbsensi.find((s) => s.id === a.sesiId);
      const mk = sesi ? db.mataKuliah.find((m) => m.id === sesi.mataKuliahId) : null;
      return {
        tanggal: formatTanggalIndo(a.tanggal),
        mataKuliah: mk ? mk.nama : '-',
        waktu: a.waktuScan,
        status: a.status
      };
    });

  res.json({
    stats: {
      persentase: rekap.stats.persentase,
      pertemuanDiikuti: rekap.stats.hadir,
      matkulAktif: mataKuliah.length
    },
    mataKuliah: mataKuliah.map((m) => {
      const dosen = db.users.find((u) => u.id === m.dosenId);
      return {
        id: m.id,
        kode: m.kode,
        nama: m.nama,
        kelas: m.kelas,
        semester: m.semester,
        jadwal: `${m.hari}, ${m.jamMulai}–${m.jamSelesai}`,
        ruangan: m.ruangan,
        dosen: dosen ? dosen.nama : '-'
      };
    }),
    aktivitasTerbaru
  });
});

router.get('/qr-list', (req, res) => {
  const db = readDB();
  const q = String(req.query.q || '').trim().toLowerCase();
  const mahasiswa = db.users
    .filter((u) => u.role === 'mahasiswa')
    .filter(
      (u) =>
        !q ||
        u.nama.toLowerCase().includes(q) ||
        u.nimNidn.toLowerCase().includes(q) ||
        u.kelas.toLowerCase().includes(q)
    )
    .map((u) => ({ id: u.id, nama: u.nama, kelas: u.kelas, nimNidn: u.nimNidn }));

  res.json({ mahasiswa });
});

router.get('/qr/:userId', async (req, res) => {
  const db = readDB();
  const user = db.users.find((u) => u.id === Number(req.params.userId) && u.role === 'mahasiswa');
  if (!user) return res.status(404).json({ message: 'Data mahasiswa tidak ditemukan.' });

  const qrPayload = `ATTENDIX:${user.nimNidn}:${user.id}`;
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 320,
    margin: 2,
    color: { dark: '#0F213B', light: '#FFFFFF' }
  });

  const now = Date.now();
  const enrolledIds = new Set(
    db.pesertaKelas.filter((p) => p.mahasiswaId === user.id).map((p) => p.mataKuliahId)
  );
  const sesiAktif = db.sesiAbsensi.some(
    (s) =>
      enrolledIds.has(s.mataKuliahId) &&
      s.status === 'aktif' &&
      (!s.batasWaktu || new Date(s.batasWaktu).getTime() > now)
  );

  res.json({
    user: { id: user.id, nama: user.nama, nimNidn: user.nimNidn, kelas: user.kelas },
    qrPayload,
    qrDataUrl,
    sesiAktif
  });
});

/* ==================== MATA KULIAH MAHASISWA ==================== */

function enrolledMatkul(db, mahasiswaId) {
  const enrolledIds = new Set(
    db.pesertaKelas.filter((p) => p.mahasiswaId === mahasiswaId).map((p) => p.mataKuliahId)
  );
  return db.mataKuliah
    .filter((m) => enrolledIds.has(m.id))
    .slice()
    .sort((a, b) => String(a.kode).localeCompare(String(b.kode)));
}

function ringkasMatkul(db, mahasiswaId, m) {
  const dosen = db.users.find((u) => u.id === m.dosenId);
  const sesiList = db.sesiAbsensi.filter((s) => s.mataKuliahId === m.id);
  const sesiIds = sesiList.map((s) => s.id);
  const absensiMhs = db.absensi.filter(
    (a) => a.mahasiswaId === mahasiswaId && sesiIds.includes(a.sesiId)
  );
  const hitung = (st) => absensiMhs.filter((a) => String(a.status || '').toLowerCase() === st).length;
  const hadir = hitung('hadir');
  const izin = hitung('izin');
  const sakit = hitung('sakit');
  const alpa = hitung('alpa') + hitung('alpha');
  const total = sesiList.length;
  const now = Date.now();
  const adaSesiAktif = sesiList.some(
    (s) => s.status === 'aktif' && (!s.batasWaktu || new Date(s.batasWaktu).getTime() > now)
  );
  const adaJadwal = m.hari && m.hari !== '-';
  const kelas = m.kelas && m.kelas !== '-' ? m.kelas : '-';
  const ruangan = m.ruangan && m.ruangan !== '-' ? m.ruangan : '-';
  return {
    id: m.id,
    kode: m.kode,
    nama: m.nama,
    sks: m.sks ?? 3,
    kelas,
    semester: m.semester || '-',
    semesterKe: m.semesterKe ?? '-',
    hari: m.hari || '-',
    jamMulai: m.jamMulai || '-',
    jamSelesai: m.jamSelesai || '-',
    jadwal: adaJadwal ? `${m.hari}, ${m.jamMulai}–${m.jamSelesai}` : 'Belum diatur',
    ruangan,
    dosen: dosen ? dosen.nama : '-',
    totalPertemuan: total,
    hadir,
    izin,
    sakit,
    alpa,
    persentase: total ? Math.round((hadir / total) * 100) : 0,
    adaSesiAktif
  };
}

router.get('/mata-kuliah', (req, res) => {
  const db = readDB();
  syncExpiredSessions(db);
  const enrolledIds = new Set(
    db.pesertaKelas.filter((p) => p.mahasiswaId === req.user.id).map((p) => p.mataKuliahId)
  );
  const mataKuliah = db.mataKuliah
    .slice()
    .sort((a, b) => String(a.kode).localeCompare(String(b.kode)))
    .map((m) => ({ ...ringkasMatkul(db, req.user.id, m), terdaftar: enrolledIds.has(m.id) }));
  const terpilih = mataKuliah.filter((m) => m.terdaftar);
  res.json({
    mataKuliah,
    jumlahTerpilih: terpilih.length,
    totalSks: terpilih.reduce((sum, m) => sum + (Number(m.sks) || 0), 0)
  });
});

router.put('/mata-kuliah/pilihan', (req, res) => {
  const raw = (req.body || {}).mataKuliahIds;
  if (!Array.isArray(raw)) {
    return res.status(400).json({ message: 'Daftar mata kuliah yang dipilih tidak valid.' });
  }
  const db = readDB();
  const validIds = new Set(db.mataKuliah.map((m) => m.id));
  const dipilih = [...new Set(raw.map(Number).filter((n) => Number.isInteger(n) && validIds.has(n)))];
  const next = new Set(dipilih);
  const before = new Set(
    db.pesertaKelas.filter((p) => p.mahasiswaId === req.user.id).map((p) => p.mataKuliahId)
  );

  let changed = false;
  db.pesertaKelas = db.pesertaKelas.filter((p) => {
    if (p.mahasiswaId !== req.user.id) return true;
    if (next.has(p.mataKuliahId)) return true;
    changed = true;
    return false;
  });
  for (const mkId of next) {
    if (before.has(mkId)) continue;
    db.pesertaKelas.push({
      id: nextId(db.pesertaKelas),
      mataKuliahId: mkId,
      mahasiswaId: req.user.id,
      status: 'Aktif'
    });
    changed = true;
  }
  if (changed) writeDB(db);

  res.json({
    message: dipilih.length
      ? `Pilihan mata kuliah berhasil disimpan (${dipilih.length} mata kuliah).`
      : 'Semua pilihan mata kuliah dihapus.',
    jumlahTerpilih: dipilih.length
  });
});

router.get('/mata-kuliah/:id', (req, res) => {
  const db = readDB();
  syncExpiredSessions(db);
  const id = Number(req.params.id);
  const terdaftar = db.pesertaKelas.some(
    (p) => p.mahasiswaId === req.user.id && p.mataKuliahId === id
  );
  if (!terdaftar) {
    return res.status(404).json({ message: 'Mata kuliah tidak ditemukan atau Anda tidak terdaftar pada mata kuliah ini.' });
  }
  const mk = db.mataKuliah.find((m) => m.id === id);
  if (!mk) return res.status(404).json({ message: 'Mata kuliah tidak ditemukan.' });

  const pertemuan = db.sesiAbsensi
    .filter((s) => s.mataKuliahId === mk.id)
    .slice()
    .sort((a, b) => String(`${b.tanggal} ${b.waktuBuka || ''}`).localeCompare(String(`${a.tanggal} ${a.waktuBuka || ''}`)))
    .map((s) => {
      const absen = db.absensi.find((a) => a.sesiId === s.id && a.mahasiswaId === req.user.id);
      return {
        sesiId: s.id,
        tanggal: formatTanggalIndo(s.tanggal),
        tanggalIso: s.tanggal,
        waktuBuka: s.waktuBuka || '-',
        waktuTutup: s.waktuTutup || '-',
        statusSesi: s.status === 'aktif' ? 'Aktif' : 'Selesai',
        status: absen ? absen.status : s.status === 'aktif' ? 'Menunggu Scan' : 'Alpha',
        waktuScan: absen ? (absen.waktuScan || '-') : '-'
      };
    });

  res.json({
    mataKuliah: ringkasMatkul(db, req.user.id, mk),
    pertemuan
  });
});

/* ==================== ABSEN SESI (SCAN QR DOSEN) ==================== */

router.get('/sesi-aktif', (req, res) => {
  const db = readDB();
  syncExpiredSessions(db);
  const now = Date.now();
  const enrolledIds = new Set(
    db.pesertaKelas.filter((p) => p.mahasiswaId === req.user.id).map((p) => p.mataKuliahId)
  );

  const sesi = db.sesiAbsensi
    .filter(
      (s) =>
        s.status === 'aktif' &&
        enrolledIds.has(s.mataKuliahId) &&
        (!s.batasWaktu || new Date(s.batasWaktu).getTime() > now)
    )
    .slice()
    .sort((a, b) => b.id - a.id)
    .map((s) => {
      const mk = db.mataKuliah.find((m) => m.id === s.mataKuliahId);
      const dosen = mk ? db.users.find((u) => u.id === mk.dosenId) : null;
      const absen = db.absensi.find((a) => a.sesiId === s.id && a.mahasiswaId === req.user.id);
      return {
        id: s.id,
        mataKuliahId: s.mataKuliahId,
        kode: mk ? mk.kode : '-',
        mataKuliah: mk ? mk.nama : '-',
        kelas: mk ? mk.kelas : '-',
        dosen: dosen ? dosen.nama : '-',
        tanggal: formatTanggalIndo(s.tanggal),
        waktuBuka: s.waktuBuka,
        batasWaktu: s.batasWaktu,
        sisaDetik: s.batasWaktu ? Math.max(0, Math.floor((new Date(s.batasWaktu).getTime() - now) / 1000)) : 0,
        durasiMenit: s.durasiMenit || 5,
        sudahAbsen: !!absen,
        waktuScan: absen ? absen.waktuScan : null,
        status: absen ? absen.status : 'Belum absen'
      };
    });

  res.json({ sesi });
});

router.post('/sesi/absen', (req, res) => {
  const { kode, sesiId } = req.body || {};
  const token = String(kode || '').trim().toUpperCase();
  if (!token) return res.status(400).json({ message: 'Kode sesi wajib diisi.' });

  const db = readDB();
  syncExpiredSessions(db);

  let sesi = null;
  const hasSesiId = sesiId !== undefined && sesiId !== null && sesiId !== '';
  if (hasSesiId) {
    sesi = db.sesiAbsensi.find((s) => s.id === Number(sesiId));
  } else {
    sesi =
      db.sesiAbsensi.find((s) => s.status === 'aktif' && String(s.qrToken || '').toUpperCase() === token) ||
      db.sesiAbsensi.find((s) => String(s.qrToken || '').toUpperCase() === token) ||
      null;
  }

  if (!sesi) return res.status(404).json({ message: 'Sesi absensi tidak ditemukan.' });
  if (String(sesi.qrToken || '').toUpperCase() !== token) {
    return res.status(400).json({ message: 'Kode atau QR sesi tidak valid.' });
  }
  if (sesi.status !== 'aktif') {
    return res.status(400).json({ message: 'Sesi absensi sudah ditutup.' });
  }
  if (sesi.batasWaktu && new Date(sesi.batasWaktu).getTime() <= Date.now()) {
    return res.status(400).json({ message: 'Waktu sesi absensi sudah berakhir.' });
  }

  const terdaftar = db.pesertaKelas.some(
    (p) => p.mataKuliahId === sesi.mataKuliahId && p.mahasiswaId === req.user.id
  );
  if (!terdaftar) {
    return res.status(400).json({ message: 'Anda tidak terdaftar pada mata kuliah sesi ini.' });
  }

  const existing = db.absensi.find((a) => a.sesiId === sesi.id && a.mahasiswaId === req.user.id);
  if (existing) {
    return res.status(409).json({
      message: `Anda sudah tercatat hadir pada sesi ini${existing.waktuScan ? ` pukul ${existing.waktuScan}` : ''}.`
    });
  }

  const mk = db.mataKuliah.find((m) => m.id === sesi.mataKuliahId);
  const now = new Date();
  const record = {
    id: nextId(db.absensi),
    sesiId: sesi.id,
    mahasiswaId: req.user.id,
    tanggal: formatWibDateIso(now),
    waktuScan: formatWibTime(now),
    status: 'Hadir'
  };
  db.absensi.push(record);
  writeDB(db);

  res.status(201).json({
    message: `Presensi berhasil dicatat untuk ${mk ? mk.nama : 'mata kuliah ini'}.`,
    record
  });
});

router.get('/status', (req, res) => {
  const db = readDB();
  const enrolledIds = new Set(
    db.pesertaKelas.filter((p) => p.mahasiswaId === req.user.id).map((p) => p.mataKuliahId)
  );

  const items = db.sesiAbsensi
    .filter((s) => enrolledIds.has(s.mataKuliahId))
    .slice()
    .reverse()
    .map((s) => {
      const mk = db.mataKuliah.find((m) => m.id === s.mataKuliahId);
      const absen = db.absensi.find((a) => a.sesiId === s.id && a.mahasiswaId === req.user.id);
      return {
        tanggal: formatTanggalIndo(s.tanggal),
        mataKuliah: mk ? mk.nama : '-',
        jadwal: mk ? `${mk.jamMulai}–${mk.jamSelesai}` : '-',
        status: absen ? absen.status : s.status === 'aktif' ? 'Menunggu Scan' : 'Alpha',
        waktu: absen ? absen.waktuScan : '-'
      };
    });

  res.json({ items });
});

router.get('/rekap', (req, res) => {
  const db = readDB();
  const semesters = [...new Set(db.mataKuliah.map((m) => m.semester))];
  const rekap = hitungRekap(db, req.user.id, req.query.semester, req.query.mataKuliahId);
  res.json({ ...rekap, semesters });
});

router.get('/rekap/export', (req, res) => {
  const db = readDB();
  const rekap = hitungRekap(db, req.user.id, req.query.semester, req.query.mataKuliahId);
  const csv = toCsv(
    ['Kode', 'Mata Kuliah', 'Semester', 'Hadir', 'Total Pertemuan', 'Persentase (%)'],
    rekap.perMatkul.map((r) => [r.kode, r.nama, r.semester, r.hadir, r.total, r.persentase])
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="rekap-absensi-mahasiswa.csv"');
  res.send(csv);
});

module.exports = router;
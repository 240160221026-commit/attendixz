const express = require('express');
const crypto = require('crypto');
const QRCode = require('qrcode');
const {
  readDB,
  writeDB,
  nextId,
  HARI_LIST,
  PRODI_LIST,
  SEMESTER_LIST,
  TAHUN_AKADEMIK_LIST
} = require('../database/db');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { toCsv, formatWibTime, formatWibDateIso, formatTanggalIndo } = require('../utils/csv');

const router = express.Router();
router.use(authenticateToken, authorizeRoles('dosen'));

/* ==================== HELPERS ==================== */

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

function hariIniWib() {
  const nama = new Intl.DateTimeFormat('id-ID', { weekday: 'long', timeZone: 'Asia/Jakarta' }).format(new Date());
  const kapital = nama.charAt(0).toUpperCase() + nama.slice(1).toLowerCase();
  return HARI_LIST.find((h) => h.toLowerCase() === kapital.toLowerCase()) || kapital;
}

function normalizeJam(v) {
  const raw = String(v ?? '').trim().replace(':', '.');
  const m = raw.match(/^(\d{1,2})[.:](\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, '0')}.${String(min).padStart(2, '0')}`;
}

function mapLogSesi(db, s) {
  const mk = db.mataKuliah.find((m) => m.id === s.mataKuliahId);
  return { sesi: s, mk: mk || null };
}

function mataKuliahIdDariLog(db, log) {
  if (!log) return null;
  if (log.mataKuliahId) return Number(log.mataKuliahId);
  if (log.sesiId) {
    const sesi = db.sesiAbsensi.find((s) => s.id === log.sesiId);
    return sesi ? Number(sesi.mataKuliahId) : null;
  }
  return null;
}

function logMilikMatkulDosen(db, log, dosenId) {
  const mkId = mataKuliahIdDariLog(db, log);
  return !!(mkId && db.mataKuliah.some((m) => m.id === mkId && m.dosenId === dosenId));
}

function cariSesiMilikDosen(db, sesiId, dosenId) {
  const sesi = db.sesiAbsensi.find((s) => s.id === Number(sesiId));
  if (!sesi) return null;
  const mk = db.mataKuliah.find((m) => m.id === sesi.mataKuliahId && m.dosenId === dosenId);
  return mk ? { sesi, mk } : null;
}

function buatTokenSesi() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

async function buatQrSesi(origin, s) {
  const absenUrl = `${origin}/?absen=${s.id}&kode=${encodeURIComponent(s.qrToken)}`;
  const qrDataUrl = await QRCode.toDataURL(absenUrl, {
    width: 420,
    margin: 2,
    color: { dark: '#0F213B', light: '#FFFFFF' }
  });
  return { absenUrl, qrPayload: absenUrl, qrDataUrl };
}

/* ==================== ABSEN MENGAJAR DOSEN (SESUAI JADWAL) ==================== */

const HARI_ORDER = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const TOLERANSI_ABSEN_MENIT = 30; // absen dibuka 30 menit sebelum jam mulai

function jamKeMenit(jam) {
  const n = normalizeJam(jam);
  if (!n) return null;
  const [h, m] = n.split('.').map(Number);
  return h * 60 + m;
}

function menitSekarangWib(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(date);
  const h = Number((parts.find((p) => p.type === 'hour') || {}).value || 0);
  const m = Number((parts.find((p) => p.type === 'minute') || {}).value || 0);
  return h * 60 + m;
}

function formatMenit(menit) {
  const total = ((Number(menit) % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}.${String(m).padStart(2, '0')}`;
}

function cariAbsenDosenHariIni(db, mkId, tanggal) {
  return db.absensiDosen.find((d) => {
    if (d.tanggal !== tanggal) return false;
    return mataKuliahIdDariLog(db, d) === mkId;
  }) || null;
}

function statusAbsenDosen(db, mk, dosenId, now = new Date()) {
  const tanggal = formatWibDateIso(now);
  const hari = hariIniWib();
  const sekarang = menitSekarangWib(now);
  const adaHari = !!(mk.hari && HARI_LIST.includes(mk.hari));
  const mulai = jamKeMenit(mk.jamMulai);
  const selesai = jamKeMenit(mk.jamSelesai);
  const adaJam = mulai !== null && selesai !== null && selesai > mulai;
  const record = cariAbsenDosenHariIni(db, mk.id, tanggal);
  const jamBuka = adaJam ? Math.max(0, mulai - TOLERANSI_ABSEN_MENIT) : null;
  const info = {
    hariIni: adaHari && mk.hari === hari,
    hari: mk.hari && mk.hari !== '-' ? mk.hari : '-',
    jamMulai: mk.jamMulai && mk.jamMulai !== '-' ? normalizeJam(mk.jamMulai) || mk.jamMulai : '-',
    jamSelesai: mk.jamSelesai && mk.jamSelesai !== '-' ? normalizeJam(mk.jamSelesai) || mk.jamSelesai : '-',
    jamBuka: jamBuka !== null ? formatMenit(jamBuka) : '-',
    tanggal,
    sudahAbsen: !!record,
    absen: record
      ? {
          id: record.id,
          waktu: record.waktuAbsen || record.waktuBuka || '-',
          status: record.status || 'Hadir',
          keterangan: record.keterangan || (record.sesiId ? 'Sesi Mengajar' : 'Absen Mandiri')
        }
      : null,
    bisaAbsen: false,
    status: 'bukan-hari-ini',
    pesan: ''
  };

  if (!adaHari || !adaJam) {
    info.status = 'tanpa-jadwal';
    info.pesan = 'Jadwal mata kuliah belum diatur.';
    return info;
  }
  if (mk.hari !== hari) {
    info.pesan = `Tidak ada jadwal hari ini. Jadwal: ${mk.hari}, ${info.jamMulai}–${info.jamSelesai} WIB.`;
    return info;
  }
  if (record) {
    info.status = 'sudah';
    info.pesan = info.absen.keterangan === 'Tidak Mengajar'
      ? `Sudah tercatat Tidak Mengajar pukul ${info.absen.waktu} WIB.`
      : `Sudah absen pukul ${info.absen.waktu} WIB.`;
    return info;
  }
  if (sekarang < jamBuka) {
    info.status = 'belum-waktu';
    info.pesan = `Absen belum dibuka. Dibuka pukul ${info.jamBuka} WIB (${TOLERANSI_ABSEN_MENIT} menit sebelum kuliah dimulai).`;
    return info;
  }
  if (sekarang > selesai) {
    info.status = 'berakhir';
    info.pesan = `Waktu absen sudah berakhir pukul ${mk.jamSelesai} WIB.`;
    return info;
  }
  info.status = 'bisa';
  info.bisaAbsen = true;
  info.pesan = `Absen dibuka sekarang hingga pukul ${info.jamSelesai} WIB.`;
  return info;
}

const KETERANGAN_KEHADIRAN = { 'MENGAJAR': 'Mengajar', 'TIDAK MENGAJAR': 'Tidak Mengajar' };

function keteranganEfektif(d) {
  return d.keterangan === 'Tidak Mengajar' ? 'Tidak Mengajar' : 'Mengajar';
}

function validasiLokasi(raw) {
  if (!raw || typeof raw !== 'object') {
    return { error: 'Akses lokasi wajib diaktifkan untuk mencatat kehadiran.' };
  }
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return { error: 'Data lokasi tidak valid. Aktifkan akses lokasi lalu coba lagi.' };
  }
  let accuracy = raw.accuracy === undefined || raw.accuracy === null || raw.accuracy === '' ? null : Number(raw.accuracy);
  if (accuracy !== null && (!Number.isFinite(accuracy) || accuracy < 0)) accuracy = null;
  if (accuracy !== null) accuracy = Math.round(accuracy * 100) / 100;
  return {
    lokasi: {
      lat: Math.round(lat * 1e7) / 1e7,
      lng: Math.round(lng * 1e7) / 1e7,
      accuracy
    }
  };
}

function urutkanMatkulJadwal(a, b) {
  const ha = HARI_ORDER.indexOf(a.hari);
  const hb = HARI_ORDER.indexOf(b.hari);
  if (ha !== hb) return (ha === -1 ? 99 : ha) - (hb === -1 ? 99 : hb);
  const ja = jamKeMenit(a.jamMulai);
  const jb = jamKeMenit(b.jamMulai);
  return (ja === null ? 9999 : ja) - (jb === null ? 9999 : jb);
}

router.get('/absen', (req, res) => {
  const db = readDB();
  const now = new Date();
  const tanggal = formatWibDateIso(now);
  const mkDosen = db.mataKuliah.filter((m) => m.dosenId === req.user.id);
  const mataKuliah = mkDosen
    .map((m) => ({
      id: m.id,
      kode: m.kode,
      nama: m.nama,
      sks: m.sks,
      kelas: m.kelas,
      ruangan: m.ruangan || '-',
      semester: m.semester,
      dosenId: m.dosenId,
      ...statusAbsenDosen(db, m, req.user.id, now)
    }))
    .sort(urutkanMatkulJadwal);
  const hariIni = mataKuliah.filter((m) => m.hariIni);

  const riwayat = db.absensiDosen
    .filter((d) => logMilikMatkulDosen(db, d, req.user.id))
    .map((d) => {
      const sesi = d.sesiId ? db.sesiAbsensi.find((s) => s.id === d.sesiId) : null;
      const mkId = d.mataKuliahId || (sesi ? sesi.mataKuliahId : null);
      const mk = mkId ? db.mataKuliah.find((m) => m.id === mkId) : null;
      if (!mk) return null;
      const ket = d.keterangan || (d.sesiId ? 'Sesi Mengajar' : 'Absen Mandiri');
      return {
        id: d.id,
        tanggal: d.tanggal,
        tanggalLabel: formatTanggalIndo(d.tanggal),
        waktu: d.waktuAbsen || d.waktuBuka || '-',
        mataKuliah: mk.nama,
        kode: mk.kode,
        kelas: mk.kelas,
        keterangan: ket,
        status: ket === 'Tidak Mengajar' ? 'Tidak Mengajar' : 'Hadir',
        lokasi: d.lokasi || null
      };
    })
    .filter(Boolean)
    .sort((a, b) => String(b.tanggal + (b.waktu || '')).localeCompare(String(a.tanggal + (a.waktu || ''))) || b.id - a.id)
    .slice(0, 15);

  res.json({
    now: {
      hari: hariIniWib(),
      tanggal,
      tanggalLabel: formatTanggalIndo(tanggal),
      jam: formatWibTime(now)
    },
    toleransiMenit: TOLERANSI_ABSEN_MENIT,
    ringkasan: {
      totalMatkul: mataKuliah.length,
      jadwalHariIni: hariIni.length,
      sudahAbsen: hariIni.filter((m) => m.sudahAbsen).length,
      bisaAbsen: mataKuliah.filter((m) => m.bisaAbsen).length
    },
    mataKuliah,
    riwayat
  });
});

/* Tambah kehadiran manual dosen (Mengajar / Tidak Mengajar) + lokasi */
router.post('/kehadiran', (req, res) => {
  const { mataKuliahId, keterangan, lokasi } = req.body || {};
  if (!mataKuliahId) {
    return res.status(400).json({ message: 'Mata kuliah wajib dipilih.' });
  }
  const key = String(keterangan || '').trim().toUpperCase().replace(/\s+/g, ' ');
  const label = KETERANGAN_KEHADIRAN[key];
  if (!label) {
    return res.status(400).json({ message: 'Keterangan harus Mengajar atau Tidak Mengajar.' });
  }
  const cekLokasi = validasiLokasi(lokasi);
  if (cekLokasi.error) {
    return res.status(400).json({ message: cekLokasi.error });
  }

  const db = readDB();
  const now = new Date();
  const mk = db.mataKuliah.find((m) => m.id === Number(mataKuliahId) && m.dosenId === req.user.id);
  if (!mk) {
    return res.status(404).json({ message: 'Mata kuliah tidak ditemukan atau bukan mata kuliah yang Anda ampu.' });
  }

  const tanggal = formatWibDateIso(now);
  const existing = db.absensiDosen.find((d) => {
    if (d.tanggal !== tanggal) return false;
    const mkId = mataKuliahIdDariLog(db, d);
    return mkId === mk.id && keteranganEfektif(d) === label;
  });
  if (existing) {
    return res.status(409).json({
      message: `Kehadiran "${label}" untuk mata kuliah ini sudah tercatat hari ini pukul ${existing.waktuAbsen || existing.waktuBuka || '-'} WIB.`
    });
  }

  const jamSekarang = formatWibTime(now);
  const record = {
    id: nextId(db.absensiDosen),
    sesiId: null,
    mataKuliahId: mk.id,
    dosenId: req.user.id,
    tanggal,
    waktuBuka: jamSekarang,
    waktuAbsen: jamSekarang,
    status: label === 'Tidak Mengajar' ? 'Tidak Mengajar' : 'Hadir',
    keterangan: label,
    lokasi: cekLokasi.lokasi
  };
  db.absensiDosen.push(record);
  writeDB(db);

  res.status(201).json({
    message: `Kehadiran "${label}" untuk ${mk.nama} berhasil dicatat pukul ${jamSekarang} WIB.`,
    record
  });
});

router.post('/absen', (req, res) => {
  const { mataKuliahId } = req.body || {};
  if (!mataKuliahId) {
    return res.status(400).json({ message: 'Mata kuliah wajib dipilih.' });
  }
  const db = readDB();
  const now = new Date();
  const mk = db.mataKuliah.find((m) => m.id === Number(mataKuliahId) && m.dosenId === req.user.id);
  if (!mk) {
    return res.status(404).json({ message: 'Mata kuliah tidak ditemukan atau bukan mata kuliah yang Anda ampu.' });
  }

  const st = statusAbsenDosen(db, mk, req.user.id, now);
  if (st.status === 'tanpa-jadwal') {
    return res.status(400).json({ message: 'Jadwal mata kuliah belum diatur. Absen hanya dapat dilakukan sesuai jadwal kuliah.' });
  }
  if (st.status === 'bukan-hari-ini') {
    return res.status(400).json({
      message: `Mata kuliah ini dijadwalkan pada hari ${mk.hari} pukul ${st.jamMulai}–${st.jamSelesai} WIB. Absen hanya dapat dilakukan pada hari dan jam jadwal kuliah.`
    });
  }
  if (st.status === 'sudah') {
    return res.status(409).json({
      message: `Anda sudah absen untuk mata kuliah ini hari ini pukul ${st.absen.waktu} WIB.`
    });
  }
  if (st.status === 'belum-waktu') {
    return res.status(400).json({
      message: `Belum waktunya absen. Absen dibuka mulai pukul ${st.jamBuka} WIB (${TOLERANSI_ABSEN_MENIT} menit sebelum kuliah dimulai).`
    });
  }
  if (st.status === 'berakhir') {
    return res.status(400).json({
      message: `Waktu absen sudah berakhir. Jadwal kuliah berakhir pukul ${st.jamSelesai} WIB.`
    });
  }

  const jamSekarang = formatWibTime(now);
  const record = {
    id: nextId(db.absensiDosen),
    sesiId: null,
    mataKuliahId: mk.id,
    dosenId: req.user.id,
    tanggal: st.tanggal,
    waktuBuka: jamSekarang,
    waktuAbsen: jamSekarang,
    status: 'Hadir',
    keterangan: 'Absen Mandiri'
  };
  db.absensiDosen.push(record);
  writeDB(db);

  res.status(201).json({
    message: `Absen mengajar ${mk.nama} berhasil dicatat pukul ${jamSekarang} WIB.`,
    record
  });
});

/* ==================== OPSI FORM ==================== */

router.get('/options', (req, res) => {
  const db = readDB();
  const kelasSet = new Set(['SI-4A', 'SI-4B', 'SI-5A', 'SI-5B']);
  for (const mk of db.mataKuliah) {
    if (mk.kelas && mk.kelas !== '-') kelasSet.add(mk.kelas);
  }
  for (const u of db.users) {
    if (u.role === 'mahasiswa' && u.kelas && u.kelas !== '-') kelasSet.add(u.kelas);
  }
  res.json({
    prodi: PRODI_LIST,
    semester: SEMESTER_LIST,
    hari: HARI_LIST,
    tahunAkademik: TAHUN_AKADEMIK_LIST,
    kelas: [...kelasSet].sort(),
    ruangan: (db.ruangan || [])
      .filter((r) => (r.status || 'Aktif') === 'Aktif')
      .map((r) => ({ id: r.id, kode: r.kode, nama: r.nama }))
  });
});

/* ==================== DASHBOARD ==================== */

router.get('/dashboard', (req, res) => {
  const db = readDB();
  syncExpiredSessions(db);

  const mkDosen = db.mataKuliah.filter((m) => m.dosenId === req.user.id);
  const mkIds = new Set(mkDosen.map((m) => m.id));
  const todayIso = formatWibDateIso();

  const sesiHariIni = db.sesiAbsensi.filter((s) => mkIds.has(s.mataKuliahId) && s.tanggal === todayIso);
  const uniqueMhs = new Set(
    db.pesertaKelas.filter((p) => mkIds.has(p.mataKuliahId)).map((p) => p.mahasiswaId)
  );

  const sesiDosen = db.sesiAbsensi.filter((s) => mkIds.has(s.mataKuliahId));
  let totalSlot = 0;
  let totalHadir = 0;
  for (const s of sesiDosen) {
    const pesertaCount = db.pesertaKelas.filter((p) => p.mataKuliahId === s.mataKuliahId).length;
    totalSlot += pesertaCount;
    totalHadir += db.absensi.filter((a) => a.sesiId === s.id && a.status === 'Hadir').length;
  }

  const sesiTerakhir = sesiDosen
    .slice()
    .sort((a, b) => b.id - a.id)
    .slice(0, 5)
    .map((s) => {
      const mk = db.mataKuliah.find((m) => m.id === s.mataKuliahId);
      const total = db.pesertaKelas.filter((p) => p.mataKuliahId === s.mataKuliahId).length;
      const hadir = db.absensi.filter((a) => a.sesiId === s.id && a.status === 'Hadir').length;
      return {
        id: s.id,
        mataKuliah: mk ? mk.nama : '-',
        kelas: mk ? mk.kelas : '-',
        tanggal: formatTanggalIndo(s.tanggal),
        hadir: `${hadir}/${total}`,
        status: s.status === 'aktif' ? 'Aktif' : 'Selesai'
      };
    });

  const hariIni = hariIniWib();
  const jadwalHariIni = mkDosen
    .filter((m) => m.hari === hariIni)
    .slice()
    .sort(urutkanMatkulJadwal);

  const mapPerkuliahan = (mk) => {
    const sesiAktif = db.sesiAbsensi.find((s) => s.mataKuliahId === mk.id && s.status === 'aktif') || null;
    const absen = statusAbsenDosen(db, mk, req.user.id, new Date());
    return {
      id: mk.id,
      kode: mk.kode,
      nama: mk.nama,
      kelas: mk.kelas,
      info: `${mk.kelas} • ${mk.hari}, ${mk.jamMulai}–${mk.jamSelesai} • ${mk.ruangan}`,
      status: sesiAktif ? 'Aktif' : 'Belum dibuka',
      sesiId: sesiAktif ? sesiAktif.id : null,
      absen: {
        status: absen.status,
        hariIni: absen.hariIni,
        sudahAbsen: absen.sudahAbsen,
        bisaAbsen: absen.bisaAbsen,
        waktu: absen.absen ? absen.absen.waktu : null,
        keterangan: absen.absen ? absen.absen.keterangan : null,
        pesan: absen.pesan
      }
    };
  };

  // Kompatibilitas: objek utama tetap dikirim, sekaligus daftar lengkap semua kelas hari ini.
  const daftarHariIni = jadwalHariIni.map(mapPerkuliahan);
  const jadwalUtama = jadwalHariIni[0] || mkDosen[0] || null;
  const perkuliahanUtama = jadwalUtama ? mapPerkuliahan(jadwalUtama) : null;

  res.json({
    stats: {
      matkulDiampu: mkDosen.length,
      sesiHariIni: sesiHariIni.length,
      rataRataKehadiran: totalSlot ? Math.round((totalHadir / totalSlot) * 100) : 0,
      mahasiswaTerdaftar: uniqueMhs.size
    },
    perkuliahanHariIni: perkuliahanUtama,
    perkuliahanHariIniList: daftarHariIni,
    sesiTerakhir
  });
});

/* ==================== MATA KULIAH ==================== */

router.get('/mata-kuliah', (req, res) => {
  const db = readDB();
  const list = db.mataKuliah
    .filter((m) => m.dosenId === req.user.id)
    .slice()
    .sort((a, b) => String(a.kode).localeCompare(String(b.kode)))
    .map((m) => ({
      ...m,
      jadwal: `${m.hari} ${m.jamMulai}`,
      jumlahMahasiswa: db.pesertaKelas.filter((p) => p.mataKuliahId === m.id).length
    }));
  res.json({ mataKuliah: list });
});

router.post('/mata-kuliah', (req, res) => {
  const { kode, nama, kelas, hari, jamMulai, jamSelesai, ruangan, semester } = req.body || {};
  if (!kode || !nama || !kelas || !hari || !jamMulai || !jamSelesai || !ruangan) {
    return res.status(400).json({ message: 'Semua kolom jadwal mata kuliah wajib diisi.' });
  }
  if (!HARI_LIST.includes(String(hari).trim())) {
    return res.status(400).json({ message: 'Hari tidak valid.' });
  }
  const jm = normalizeJam(jamMulai);
  const js = normalizeJam(jamSelesai);
  if (!jm || !js) return res.status(400).json({ message: 'Format jam harus HH:MM (contoh 08:00).' });
  if (jm >= js) return res.status(400).json({ message: 'Jam selesai harus lebih besar dari jam mulai.' });

  const db = readDB();
  if (db.mataKuliah.some((m) => m.kode.toLowerCase() === String(kode).trim().toLowerCase())) {
    return res.status(409).json({ message: 'Kode mata kuliah sudah terdaftar.' });
  }

  const kelasUp = String(kelas).trim().toUpperCase();
  const ruanganNama = String(ruangan).trim();
  const body = req.body || {};
  const room = (db.ruangan || []).find(
    (r) =>
      (body.ruanganId && r.id === Number(body.ruanganId)) ||
      r.nama.toLowerCase() === ruanganNama.toLowerCase() ||
      r.kode.toLowerCase() === ruanganNama.toLowerCase()
  );
  const digitKelas = kelasUp.match(/(\d)/);
  const semesterKeInput = Number(body.semesterKe);
  const semesterKe = Number.isInteger(semesterKeInput) && semesterKeInput >= 1 && semesterKeInput <= 14
    ? semesterKeInput
    : (digitKelas ? Number(digitKelas[1]) : 4);

  const newMk = {
    id: nextId(db.mataKuliah),
    kode: String(kode).trim().toUpperCase(),
    nama: String(nama).trim(),
    sks: Number((req.body || {}).sks) || 3,
    prodi: (req.body || {}).prodi || 'Sistem Informasi',
    deskripsi: (req.body || {}).deskripsi || '',
    kelas: kelasUp,
    semester: semester || 'Ganjil 2026/2027',
    semesterKe,
    hari: String(hari).trim(),
    jamMulai: jm,
    jamSelesai: js,
    ruangan: room ? room.nama : ruanganNama,
    ruanganId: room ? room.id : null,
    tahunAkademik: (req.body || {}).tahunAkademik || '2026/2027',
    dosenId: req.user.id,
    status: 'Aktif'
  };
  db.mataKuliah.push(newMk);

  // Otomatis daftarkan mahasiswa dari kelas yang sama
  const mhsKelas = db.users.filter((u) => u.role === 'mahasiswa' && String(u.kelas || '').toUpperCase() === newMk.kelas);
  for (const mhs of mhsKelas) {
    const exists = db.pesertaKelas.some((p) => p.mataKuliahId === newMk.id && p.mahasiswaId === mhs.id);
    if (!exists) {
      db.pesertaKelas.push({ id: nextId(db.pesertaKelas), mataKuliahId: newMk.id, mahasiswaId: mhs.id, status: 'Aktif' });
    }
  }

  writeDB(db);
  res.status(201).json({ mataKuliah: newMk, message: 'Jadwal mata kuliah berhasil ditambahkan.' });
});

router.get('/mata-kuliah/:id', (req, res) => {
  const db = readDB();
  syncExpiredSessions(db);
  const mk = db.mataKuliah.find((m) => m.id === Number(req.params.id) && m.dosenId === req.user.id);
  if (!mk) return res.status(404).json({ message: 'Mata kuliah tidak ditemukan.' });

  const dosen = db.users.find((u) => u.id === mk.dosenId);
  const peserta = db.pesertaKelas
    .filter((p) => p.mataKuliahId === mk.id)
    .map((p) => {
      const mhs = db.users.find((u) => u.id === p.mahasiswaId);
      return mhs
        ? { id: mhs.id, nimNidn: mhs.nimNidn, nama: mhs.nama, prodi: mhs.prodi, status: p.status || 'Aktif' }
        : null;
    })
    .filter(Boolean);

  const sesiAktif = db.sesiAbsensi.find((s) => s.mataKuliahId === mk.id && s.status === 'aktif') || null;
  res.json({
    mataKuliah: mk,
    dosenNama: dosen ? dosen.nama : '-',
    peserta,
    sesiAktif
  });
});

/* ==================== SESI ABSENSI ==================== */

router.get('/sesi', async (req, res) => {
  try {
    const db = readDB();
    syncExpiredSessions(db);

    // Pastikan sesi aktif lama tetap memiliki token QR.
    let tokenBerubah = false;
    for (const s of db.sesiAbsensi) {
      if (s.status === 'aktif' && !s.qrToken) {
        s.qrToken = buatTokenSesi();
        tokenBerubah = true;
      }
    }
    if (tokenBerubah) writeDB(db);

    const origin = `${req.protocol}://${req.get('host')}`;
    const mkDosenIds = new Set(db.mataKuliah.filter((m) => m.dosenId === req.user.id).map((m) => m.id));

    const sesi = await Promise.all(
      db.sesiAbsensi
        .filter((s) => mkDosenIds.has(s.mataKuliahId))
        .slice()
        .sort((a, b) => b.id - a.id)
        .map(async (s) => {
          const mk = db.mataKuliah.find((m) => m.id === s.mataKuliahId);
          const logs = db.absensi
            .filter((a) => a.sesiId === s.id)
            .map((a) => {
              const mhs = db.users.find((u) => u.id === a.mahasiswaId);
              return {
                mahasiswaId: a.mahasiswaId,
                nimNidn: mhs ? mhs.nimNidn : '-',
                nama: mhs ? mhs.nama : '-',
                waktuScan: a.waktuScan,
                status: a.status,
                keterangan: a.keterangan || 'Terverifikasi'
              };
            });
          const sisaDetik = s.status === 'aktif' && s.batasWaktu
            ? Math.max(0, Math.floor((new Date(s.batasWaktu).getTime() - Date.now()) / 1000))
            : 0;
          const qr = s.status === 'aktif' && s.qrToken ? await buatQrSesi(origin, s) : null;
          return {
            ...s,
            sisaDetik,
            tanggalLabel: formatTanggalIndo(s.tanggal),
            mataKuliah: mk ? `${mk.kode} - ${mk.nama} (${mk.kelas})` : '-',
            mataKuliahNama: mk ? mk.nama : '-',
            kode: mk ? mk.kode : '-',
            kelas: mk ? mk.kelas : '-',
            hari: mk ? mk.hari : '-',
            jamMulai: mk ? mk.jamMulai : '-',
            jamSelesai: mk ? mk.jamSelesai : '-',
            ruangan: mk ? mk.ruangan : '-',
            totalPeserta: db.pesertaKelas.filter((p) => p.mataKuliahId === s.mataKuliahId).length,
            hadirCount: logs.length,
            logs,
            qrPayload: qr ? qr.qrPayload : null,
            qrDataUrl: qr ? qr.qrDataUrl : null,
            absenUrl: qr ? qr.absenUrl : null
          };
        })
    );

    res.json({ sesi });
  } catch (err) {
    console.error('[ERROR] GET /dosen/sesi', err);
    res.status(500).json({ message: 'Gagal memuat data sesi absensi.' });
  }
});

router.post('/sesi/buka', (req, res) => {
  const { mataKuliahId, durasiMenit = 5 } = req.body || {};
  const db = readDB();
  syncExpiredSessions(db);

  const mk = db.mataKuliah.find((m) => m.id === Number(mataKuliahId) && m.dosenId === req.user.id);
  if (!mk) return res.status(404).json({ message: 'Mata kuliah tidak ditemukan.' });

  const existing = db.sesiAbsensi.find((s) => s.mataKuliahId === mk.id && s.status === 'aktif');
  if (existing) {
    return res.status(409).json({ message: 'Sesi absensi untuk mata kuliah ini masih aktif.', sesi: existing });
  }

  const menit = Math.max(1, Math.min(120, Number(durasiMenit) || 5));
  const now = new Date();
  const sesi = {
    id: nextId(db.sesiAbsensi),
    mataKuliahId: mk.id,
    dosenId: req.user.id,
    tanggal: formatWibDateIso(now),
    waktuBuka: formatWibTime(now),
    waktuTutup: null,
    batasWaktu: new Date(now.getTime() + menit * 60000).toISOString(),
    durasiMenit: menit,
    status: 'aktif',
    qrToken: buatTokenSesi()
  };

  db.sesiAbsensi.push(sesi);
  // Sesi QR hanya mencatat kehadiran mahasiswa. Kehadiran mengajar dosen
  // dicatat terpisah melalui menu Absen Mengajar agar tidak dianggap sudah absen.
  writeDB(db);
  res.status(201).json({ message: `Sesi dibuka selama ${menit} menit.`, sesi });
});

router.post('/sesi/:id/scan', (req, res) => {
  const { qrPayload } = req.body || {};
  if (!qrPayload) return res.status(400).json({ message: 'Input NIM atau kode QR tidak boleh kosong.' });

  const db = readDB();
  syncExpiredSessions(db);

  const found = cariSesiMilikDosen(db, req.params.id, req.user.id);
  if (!found) return res.status(404).json({ message: 'Sesi tidak ditemukan.' });
  const sesi = found.sesi;
  if (sesi.status !== 'aktif') return res.status(400).json({ message: 'Sesi absensi sudah ditutup / berakhir.' });

  // Mendukung format QR penuh "ATTENDIX:<NIM>:<ID>" maupun NIM langsung dari scanner fisik USB
  const raw = String(qrPayload).trim();
  const nim = raw.startsWith('ATTENDIX:') ? raw.split(':')[1] : raw;

  const mhs = db.users.find((u) => u.role === 'mahasiswa' && u.nimNidn === nim);
  if (!mhs) return res.status(404).json({ message: `Mahasiswa dengan NIM ${nim} tidak ditemukan.` });

  const terdaftar = db.pesertaKelas.some(
    (p) => p.mataKuliahId === sesi.mataKuliahId && p.mahasiswaId === mhs.id
  );
  if (!terdaftar) {
    return res.status(400).json({ message: `${mhs.nama} tidak terdaftar di kelas ini.` });
  }

  const sudahAbsen = db.absensi.some((a) => a.sesiId === sesi.id && a.mahasiswaId === mhs.id);
  if (sudahAbsen) {
    return res.status(409).json({ message: `${mhs.nama} sudah melakukan absensi pada sesi ini.` });
  }

  const now = new Date();
  const record = {
    id: nextId(db.absensi),
    sesiId: sesi.id,
    mahasiswaId: mhs.id,
    tanggal: formatWibDateIso(now),
    waktuScan: formatWibTime(now),
    status: 'Hadir',
    keterangan: 'Terverifikasi'
  };
  db.absensi.push(record);
  writeDB(db);

  res.status(201).json({ message: `Presensi berhasil: ${mhs.nama} (${mhs.nimNidn})`, record });
});

/* ==================== ABSEN MANUAL (HADIR / IZIN / ALPA / SAKIT) ==================== */

const KETERANGAN_MANUAL = { HADIR: 'Hadir', IZIN: 'Izin', ALPA: 'Alpa', SAKIT: 'Sakit' };

router.post('/sesi/:id/absen-manual', (req, res) => {
  const { mahasiswaId, keterangan } = req.body || {};
  const key = String(keterangan || '').trim().toUpperCase();
  const status = KETERANGAN_MANUAL[key];
  if (!status) {
    return res.status(400).json({ message: 'Keterangan harus HADIR, IZIN, ALPA, atau SAKIT.' });
  }
  if (!mahasiswaId) {
    return res.status(400).json({ message: 'Nama mahasiswa wajib dipilih.' });
  }

  const db = readDB();
  syncExpiredSessions(db);

  const found = cariSesiMilikDosen(db, req.params.id, req.user.id);
  if (!found) return res.status(404).json({ message: 'Sesi tidak ditemukan.' });
  const sesi = found.sesi;

  const mhs = db.users.find((u) => u.id === Number(mahasiswaId) && u.role === 'mahasiswa');
  if (!mhs) return res.status(404).json({ message: 'Mahasiswa tidak ditemukan.' });

  const terdaftar = db.pesertaKelas.some(
    (p) => p.mataKuliahId === sesi.mataKuliahId && p.mahasiswaId === mhs.id
  );
  if (!terdaftar) {
    return res.status(400).json({ message: `${mhs.nama} tidak terdaftar di kelas ini.` });
  }

  let record = db.absensi.find((a) => a.sesiId === sesi.id && a.mahasiswaId === mhs.id);
  let updated = false;
  if (record) {
    if (record.status === status) {
      return res.status(409).json({ message: `${mhs.nama} sudah tercatat dengan keterangan ${status}.` });
    }
    record.status = status;
    record.keterangan = 'Manual';
    record.waktuScan = null;
    updated = true;
  } else {
    record = {
      id: nextId(db.absensi),
      sesiId: sesi.id,
      mahasiswaId: mhs.id,
      tanggal: sesi.tanggal,
      waktuScan: null,
      status,
      keterangan: 'Manual'
    };
    db.absensi.push(record);
  }

  writeDB(db);
  res.status(updated ? 200 : 201).json({
    message: updated
      ? `Keterangan ${mhs.nama} diperbarui menjadi ${status}.`
      : `Absensi manual ${mhs.nama} dicatat sebagai ${status}.`,
    record
  });
});

router.post('/sesi/:id/tutup', (req, res) => {
  const db = readDB();
  const found = cariSesiMilikDosen(db, req.params.id, req.user.id);
  if (!found) return res.status(404).json({ message: 'Sesi tidak ditemukan.' });
  const sesi = found.sesi;

  sesi.status = 'selesai';
  sesi.waktuTutup = formatWibTime();
  const logDosen = db.absensiDosen.find((d) => d.sesiId === sesi.id);
  if (logDosen) logDosen.status = 'Selesai';

  writeDB(db);
  res.json({ message: 'Sesi absensi ditutup.', sesi });
});

/* ==================== REKAP MAHASISWA (PER SESI) ==================== */

function buildRekapSesi(db, dosenId, mataKuliahId, tanggal, q) {
  const mkDosen = db.mataKuliah
    .filter((m) => m.dosenId === dosenId)
    .slice()
    .sort((a, b) => String(a.kode).localeCompare(String(b.kode)));

  const opsiMk = mkDosen.map((m) => ({ id: m.id, label: `${m.kode} - ${m.nama} (${m.kelas})` }));
  if (!mkDosen.length) {
    return {
      rows: [],
      filter: { mataKuliahId: null, mataKuliahLabel: '', tanggal: '', tanggalLabel: '-' },
      options: { mataKuliah: [], tanggal: [] }
    };
  }

  const selected = mkDosen.find((m) => m.id === Number(mataKuliahId)) || mkDosen[0];
  const sesiMk = db.sesiAbsensi
    .filter((s) => s.mataKuliahId === selected.id)
    .slice()
    .sort((a, b) => {
      const ka = `${a.tanggal} ${a.waktuBuka}`;
      const kb = `${b.tanggal} ${b.waktuBuka}`;
      return kb.localeCompare(ka);
    });

  // Daftar tanggal unik (terbaru dulu)
  const tanggalList = [...new Set(sesiMk.map((s) => s.tanggal))];
  let selectedTanggal = '';
  if (tanggal && tanggal !== 'semua' && tanggalList.includes(tanggal)) selectedTanggal = tanggal;
  else if (!tanggal || tanggal === 'semua') selectedTanggal = tanggalList[0] || '';
  else selectedTanggal = tanggalList[0] || '';

  const key = String(q || '').trim().toLowerCase();
  const peserta = db.pesertaKelas
    .filter((p) => p.mataKuliahId === selected.id)
    .map((p) => db.users.find((u) => u.id === p.mahasiswaId))
    .filter(Boolean)
    .filter((mhs) =>
      !key ||
      [mhs.nimNidn, mhs.nama, mhs.prodi].some((v) => String(v || '').toLowerCase().includes(key))
    )
    .sort((a, b) => String(a.nimNidn).localeCompare(String(b.nimNidn)));

  const rows = [];
  if (selectedTanggal) {
    const sesiHari = sesiMk.filter((s) => s.tanggal === selectedTanggal);
    const sesi = sesiHari[0];
    for (const mhs of peserta) {
      let absen = null;
      for (const s of sesiHari) {
        absen = db.absensi.find((a) => a.sesiId === s.id && a.mahasiswaId === mhs.id);
        if (absen) break;
      }
      let status;
      if (absen) status = absen.status;
      else if (sesi && sesi.status === 'aktif') status = 'Belum hadir';
      else status = 'Alpha';
      rows.push({
        nimNidn: mhs.nimNidn,
        nama: mhs.nama,
        prodi: mhs.prodi,
        waktuAbsen: absen ? absen.waktuScan : '-',
        waktuScan: absen ? absen.waktuScan : null,
        status,
        tanggal: selectedTanggal,
        tanggalLabel: formatTanggalIndo(selectedTanggal),
        kode: selected.kode,
        mataKuliah: selected.nama,
        kelas: selected.kelas
      });
    }
  }

  return {
    rows,
    filter: {
      mataKuliahId: selected.id,
      mataKuliahLabel: `${selected.kode} - ${selected.nama} (${selected.kelas})`,
      tanggal: selectedTanggal,
      tanggalLabel: selectedTanggal ? formatTanggalIndo(selectedTanggal) : '-'
    },
    options: {
      mataKuliah: opsiMk,
      tanggal: tanggalList.map((t) => ({ value: t, label: formatTanggalIndo(t) }))
    }
  };
}

router.get('/rekap-mahasiswa', (req, res) => {
  const db = readDB();
  syncExpiredSessions(db);
  res.json(buildRekapSesi(db, req.user.id, req.query.mataKuliahId, req.query.tanggal, req.query.q));
});

router.get('/rekap-mahasiswa/export', (req, res) => {
  const db = readDB();
  syncExpiredSessions(db);
  const { rows, filter } = buildRekapSesi(db, req.user.id, req.query.mataKuliahId, req.query.tanggal, req.query.q);
  const csv = toCsv(
    ['NIM', 'Nama Mahasiswa', 'Mata Kuliah', 'Kelas', 'Tanggal', 'Waktu Absen', 'Status'],
    rows.map((r) => [r.nimNidn, r.nama, `${r.kode} - ${r.mataKuliah}`, r.kelas, filter.tanggalLabel, r.waktuAbsen, r.status])
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="rekap-absensi-mahasiswa.csv"');
  res.send(csv);
});

/* ==================== REKAP DOSEN ==================== */

function buildRekapDosen(db, dosenId, periode) {
  const mkDosen = db.mataKuliah.filter((m) => m.dosenId === dosenId);
  const mkById = new Map(mkDosen.map((m) => [m.id, m]));
  const periodeList = [...new Set(mkDosen.map((m) => m.semester).filter(Boolean))];
  let selectedPeriode = periode && periode !== 'semua' && periodeList.includes(periode) ? periode : (periodeList[0] || '');
  if (periode === 'semua') selectedPeriode = 'semua';

  const logs = db.absensiDosen
    .filter((d) => {
      const mkId = mataKuliahIdDariLog(db, d);
      return !!(mkId && mkById.has(mkId));
    })
    .map((d, idx) => {
      const sesi = d.sesiId ? db.sesiAbsensi.find((s) => s.id === d.sesiId) : null;
      const mkId = d.mataKuliahId || (sesi ? sesi.mataKuliahId : null);
      const mk = mkId ? mkById.get(mkId) : null;
      if (!mk) return null;
      const waktuAbsen = d.waktuAbsen || d.waktuBuka || '-';
      const keterangan = d.keterangan || (d.sesiId ? 'Sesi Mengajar' : 'Absen Mandiri');
      return {
        id: d.id,
        urutan: idx,
        tanggalIso: d.tanggal,
        tanggal: formatTanggalIndo(d.tanggal),
        mataKuliah: mk.nama,
        kode: mk.kode,
        kelas: mk.kelas,
        jadwal: `${mk.jamMulai}–${mk.jamSelesai}`,
        waktuBuka: waktuAbsen,
        waktuAbsen,
        keterangan,
        lokasi: d.lokasi || null,
        semester: mk.semester,
        status: keterangan === 'Tidak Mengajar' ? 'Tidak Mengajar' : 'Hadir'
      };
    })
    .filter(Boolean)
    .filter((l) => selectedPeriode === 'semua' || !selectedPeriode || l.semester === selectedPeriode)
    .sort((a, b) => String(b.tanggalIso + b.waktuAbsen).localeCompare(String(a.tanggalIso + a.waktuAbsen)) || b.id - a.id)
    .map(({ tanggalIso, urutan, semester, ...rest }) => rest);

  return { logs, periodeList, periode: selectedPeriode || 'semua' };
}

router.get('/rekap-dosen', (req, res) => {
  const db = readDB();
  res.json(buildRekapDosen(db, req.user.id, req.query.periode));
});

module.exports = router;

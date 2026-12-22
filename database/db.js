const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'attendix.json');

const PRODI_LIST = ['Sistem Informasi', 'Teknik Informatika', 'Sistem Komputer', 'Teknologi Informasi'];
const SEMESTER_LIST = ['Ganjil 2026/2027', 'Genap 2026/2027', 'Ganjil 2025/2026'];
const HARI_LIST = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const TAHUN_AKADEMIK_LIST = ['2026/2027', '2025/2026', '2027/2028'];

function createRuanganSeed() {
  return [
    { id: 1, kode: 'R5A', nama: 'Ruang 5A', gedung: 'FTI', kapasitas: 40, lokasi: 'Gedung FTI Lantai 5', status: 'Aktif' },
    { id: 2, kode: 'LAB2', nama: 'Lab Komputer 2', gedung: 'FTI', kapasitas: 35, lokasi: 'Gedung FTI Lantai 2', status: 'Aktif' },
    { id: 3, kode: 'R4A', nama: 'Ruang 4A', gedung: 'FTI', kapasitas: 40, lokasi: 'Gedung FTI Lantai 4', status: 'Aktif' },
    { id: 4, kode: 'R6A', nama: 'Ruang 6A', gedung: 'FTI', kapasitas: 40, lokasi: 'Gedung FTI Lantai 6', status: 'Aktif' },
    { id: 5, kode: 'R6B', nama: 'Ruang 6B', gedung: 'FTI', kapasitas: 40, lokasi: 'Gedung FTI Lantai 6', status: 'Aktif' },
    { id: 6, kode: 'LAB1', nama: 'Lab Komputer 1', gedung: 'FTI', kapasitas: 35, lokasi: 'Gedung FTI Lantai 2', status: 'Aktif' },
    { id: 7, kode: 'R5B', nama: 'Ruang 5B', gedung: 'FTI', kapasitas: 40, lokasi: 'Gedung FTI Lantai 5', status: 'Aktif' }
  ];
}

function createSeedData() {
  const hash = (pw) => bcrypt.hashSync(pw, 10);

  return {
    users: [
      {
        id: 1,
        username: 'admin',
        email: 'admin@attendix.ac.id',
        passwordHash: hash('admin123'),
        nama: 'Administrator Akademik',
        role: 'admin',
        nimNidn: 'ADM-001',
        kelas: '-',
        prodi: 'Sistem Informasi',
        status: 'Aktif'
      },
      {
        id: 2,
        username: 'dosen',
        email: 'dosen@attendix.ac.id',
        passwordHash: hash('dosen123'),
        nama: 'Dr. Muhammad Mulky, M.Kom.',
        role: 'dosen',
        nimNidn: '0412058801',
        kelas: '-',
        prodi: 'Sistem Informasi',
        status: 'Aktif'
      },
      {
        id: 3,
        username: 'mulky',
        email: 'mulky@student.attendix.ac.id',
        passwordHash: hash('mhs123'),
        nama: 'Muhammad Mulky',
        role: 'mahasiswa',
        nimNidn: '240160221026',
        kelas: 'SI-5A',
        prodi: 'Sistem Informasi',
        status: 'Aktif'
      },
      {
        id: 4,
        username: 'dadika',
        email: 'dadika@student.attendix.ac.id',
        passwordHash: hash('mhs123'),
        nama: 'Dadika Yudiana',
        role: 'mahasiswa',
        nimNidn: '240160221001',
        kelas: 'SI-5A',
        prodi: 'Sistem Informasi',
        status: 'Aktif'
      },
      {
        id: 5,
        username: 'alya',
        email: 'alya@student.attendix.ac.id',
        passwordHash: hash('mhs123'),
        nama: 'Alya Ayu',
        role: 'mahasiswa',
        nimNidn: '240160221002',
        kelas: 'SI-4A',
        prodi: 'Sistem Informasi',
        status: 'Aktif'
      },
      {
        id: 6,
        username: 'aldi',
        email: 'aldi@student.attendix.ac.id',
        passwordHash: hash('mhs123'),
        nama: 'Aldi Restu',
        role: 'mahasiswa',
        nimNidn: '240160221003',
        kelas: 'SI-4A',
        prodi: 'Sistem Informasi',
        status: 'Aktif'
      },
      {
        id: 7,
        username: 'della',
        email: 'della@student.attendix.ac.id',
        passwordHash: hash('mhs123'),
        nama: 'Della Kartika',
        role: 'mahasiswa',
        nimNidn: '240160221004',
        kelas: 'SI-4A',
        prodi: 'Sistem Informasi',
        status: 'Aktif'
      },
      {
        id: 8,
        username: 'agus',
        email: 'agus@attendix.ac.id',
        passwordHash: hash('dosen123'),
        nama: 'Agus Setiawan, M.Kom.',
        role: 'dosen',
        nimNidn: '0412048102',
        kelas: '-',
        prodi: 'Sistem Informasi',
        status: 'Aktif'
      },
      {
        id: 9,
        username: 'dewi',
        email: 'dewi@attendix.ac.id',
        passwordHash: hash('dosen123'),
        nama: 'Dewi Lestari, M.Kom.',
        role: 'dosen',
        nimNidn: '0412058203',
        kelas: '-',
        prodi: 'Sistem Informasi',
        status: 'Aktif'
      }
    ],
    mataKuliah: [
      { id: 1, kode: 'SI402', nama: 'Basis Data', sks: 3, prodi: 'Sistem Informasi', deskripsi: 'Konsep basis data relasional, pemodelan ERD, normalisasi, dan SQL.', kelas: 'SI-4A', semester: 'Ganjil 2026/2027', hari: 'Selasa', jamMulai: '10.00', jamSelesai: '11.40', ruangan: 'Lab Komputer 2', tahunAkademik: '2026/2027', dosenId: 2, status: 'Aktif' },
      { id: 2, kode: 'SI403', nama: 'Analisis Sistem', sks: 3, prodi: 'Sistem Informasi', deskripsi: 'Analisis kebutuhan dan perancangan sistem informasi.', kelas: 'SI-4A', semester: 'Ganjil 2026/2027', hari: 'Senin', jamMulai: '08.00', jamSelesai: '10.30', ruangan: 'Ruang 6A', tahunAkademik: '2026/2027', dosenId: 2, status: 'Aktif' },
      { id: 3, kode: 'SI405', nama: 'Manajemen Proyek', sks: 2, prodi: 'Sistem Informasi', deskripsi: 'Perencanaan, penjadwalan, dan pengendalian proyek sistem informasi.', kelas: 'SI-4B', semester: 'Ganjil 2026/2027', hari: 'Rabu', jamMulai: '13.00', jamSelesai: '15.30', ruangan: 'Ruang 5B', tahunAkademik: '2026/2027', dosenId: 2, status: 'Aktif' },
      { id: 4, kode: 'SI407', nama: 'Interaksi Manusia Komputer', sks: 3, prodi: 'Sistem Informasi', deskripsi: 'Prinsip perancangan antarmuka dan pengalaman pengguna.', kelas: 'SI-4A', semester: 'Ganjil 2026/2027', hari: 'Kamis', jamMulai: '08.00', jamSelesai: '10.30', ruangan: 'Ruang 6B', tahunAkademik: '2026/2027', dosenId: 2, status: 'Aktif' },
      { id: 5, kode: 'SI501', nama: 'Analisis Perancangan Sistem Informasi Berorientasi Objek', sks: 3, prodi: 'Sistem Informasi', deskripsi: 'Pemodelan sistem berorientasi objek dengan UML.', kelas: 'SI-5A', semester: 'Ganjil 2026/2027', hari: 'Selasa', jamMulai: '08.00', jamSelesai: '10.30', ruangan: 'Ruang 6A', tahunAkademik: '2026/2027', dosenId: 2, status: 'Aktif' },
      { id: 6, kode: 'SI502', nama: 'Sistem Informasi Enterprise', sks: 3, prodi: 'Sistem Informasi', deskripsi: 'Arsitektur dan integrasi sistem informasi skala enterprise.', kelas: 'SI-5A', semester: 'Ganjil 2026/2027', hari: 'Rabu', jamMulai: '08.00', jamSelesai: '10.30', ruangan: 'Ruang 6A', tahunAkademik: '2026/2027', dosenId: 2, status: 'Aktif' },
      { id: 7, kode: 'SI503', nama: 'Perancangan Strategi Sistem Informasi', sks: 3, prodi: 'Sistem Informasi', deskripsi: 'Perumusan strategi dan roadmap sistem informasi organisasi.', kelas: 'SI-5A', semester: 'Ganjil 2026/2027', hari: 'Kamis', jamMulai: '10.30', jamSelesai: '12.00', ruangan: 'Ruang 6A', tahunAkademik: '2026/2027', dosenId: 2, status: 'Aktif' },
      { id: 8, kode: 'SI504', nama: 'Pemrograman Backend', sks: 3, prodi: 'Sistem Informasi', deskripsi: 'Pengembangan layanan backend dan API.', kelas: 'SI-5A', semester: 'Ganjil 2026/2027', hari: 'Jumat', jamMulai: '08.00', jamSelesai: '10.30', ruangan: 'Lab Komputer 1', tahunAkademik: '2026/2027', dosenId: 2, status: 'Aktif' },
      { id: 9, kode: 'SI505', nama: 'Manajemen Proyek Sistem Informasi', sks: 2, prodi: 'Sistem Informasi', deskripsi: 'Manajemen proyek pengembangan sistem informasi.', kelas: 'SI-5A', semester: 'Ganjil 2026/2027', hari: 'Senin', jamMulai: '13.00', jamSelesai: '15.30', ruangan: 'Ruang 6B', tahunAkademik: '2026/2027', dosenId: 2, status: 'Aktif' },
      { id: 10, kode: 'SI506', nama: 'Tata Kelola Teknologi Informasi', sks: 2, prodi: 'Sistem Informasi', deskripsi: 'Kerangka tata kelola TI dan manajemen risiko.', kelas: 'SI-5A', semester: 'Ganjil 2026/2027', hari: 'Rabu', jamMulai: '10.30', jamSelesai: '12.00', ruangan: 'Ruang 6B', tahunAkademik: '2026/2027', dosenId: 2, status: 'Aktif' },
      { id: 11, kode: 'SI507', nama: 'Digital Startup', sks: 2, prodi: 'Sistem Informasi', deskripsi: 'Kewirausahaan digital dan pengembangan produk startup.', kelas: 'SI-5A', semester: 'Ganjil 2026/2027', hari: 'Selasa', jamMulai: '10.30', jamSelesai: '12.00', ruangan: 'Ruang 6A', tahunAkademik: '2026/2027', dosenId: 2, status: 'Aktif' }
    ],
    ruangan: createRuanganSeed(),
    pesertaKelas: [
      // Peserta SI-4A (Basis Data, dll.)
      { id: 1, mataKuliahId: 1, mahasiswaId: 5, status: 'Aktif' },
      { id: 2, mataKuliahId: 1, mahasiswaId: 6, status: 'Aktif' },
      { id: 3, mataKuliahId: 1, mahasiswaId: 7, status: 'Aktif' },
      { id: 4, mataKuliahId: 2, mahasiswaId: 5, status: 'Aktif' },
      { id: 5, mataKuliahId: 4, mahasiswaId: 5, status: 'Aktif' },
      // Peserta SI-5A (Mulky & Dadika)
      ...[5, 6, 7, 8, 9, 10, 11].flatMap((mkId, idx) => [
        { id: 10 + idx * 2, mataKuliahId: mkId, mahasiswaId: 3, status: 'Aktif' },
        { id: 11 + idx * 2, mataKuliahId: mkId, mahasiswaId: 4, status: 'Aktif' }
      ])
    ],
    sesiAbsensi: [
      { id: 1, mataKuliahId: 5, dosenId: 2, tanggal: '2026-12-02', waktuBuka: '08.00', waktuTutup: '08.05', batasWaktu: null, durasiMenit: 5, status: 'selesai' },
      { id: 2, mataKuliahId: 11, dosenId: 2, tanggal: '2026-12-01', waktuBuka: '10.30', waktuTutup: '10.35', batasWaktu: null, durasiMenit: 5, status: 'selesai' },
      { id: 3, mataKuliahId: 11, dosenId: 2, tanggal: '2026-12-02', waktuBuka: '10.00', waktuTutup: '10.05', batasWaktu: null, durasiMenit: 5, status: 'selesai' },
      { id: 4, mataKuliahId: 9, dosenId: 2, tanggal: '2026-12-03', waktuBuka: '13.00', waktuTutup: '13.05', batasWaktu: null, durasiMenit: 5, status: 'selesai' }
    ],
    absensi: [
      { id: 1, sesiId: 1, mahasiswaId: 3, waktuScan: '08.04', tanggal: '2026-12-02', status: 'Hadir' },
      { id: 2, sesiId: 1, mahasiswaId: 4, waktuScan: '08.03', tanggal: '2026-12-02', status: 'Hadir' },
      { id: 3, sesiId: 2, mahasiswaId: 3, waktuScan: '10.34', tanggal: '2026-12-01', status: 'Hadir' },
      { id: 4, sesiId: 3, mahasiswaId: 3, waktuScan: '10.02', tanggal: '2026-12-02', status: 'Hadir' }
    ],
    absensiDosen: [
      { id: 1, sesiId: 1, dosenId: 2, tanggal: '2026-12-02', waktuBuka: '08.00', status: 'Selesai' },
      { id: 2, sesiId: 2, dosenId: 2, tanggal: '2026-12-01', waktuBuka: '10.30', status: 'Selesai' },
      { id: 3, sesiId: 3, dosenId: 2, tanggal: '2026-12-02', waktuBuka: '10.00', status: 'Selesai' },
      { id: 4, sesiId: 4, dosenId: 2, tanggal: '2026-12-03', waktuBuka: '13.00', status: 'Selesai' }
    ]
  };
}

/**
 * Migrasi ringan & idempoten agar database JSON lama tetap kompatibel
 * dengan field-field baru (SKS, prodi, ruangan, tahun akademik, dsb).
 */
function migrate(db, isNew = false) {
  let changed = false;

  if (!Array.isArray(db.users)) { db.users = []; changed = true; }
  if (!Array.isArray(db.mataKuliah)) { db.mataKuliah = []; changed = true; }
  if (!Array.isArray(db.pesertaKelas)) { db.pesertaKelas = []; changed = true; }
  if (!Array.isArray(db.sesiAbsensi)) { db.sesiAbsensi = []; changed = true; }
  if (!Array.isArray(db.absensi)) { db.absensi = []; changed = true; }
  if (!Array.isArray(db.absensiDosen)) { db.absensiDosen = []; changed = true; }

  // Bersihkan log kehadiran dosen yang dibuat otomatis oleh sesi QR lama.
  // Log tersebut bukan absen mengajar yang disimpan dosen dan membuat status selalu "sudah absen".
  const logDosenSebelum = db.absensiDosen.length;
  db.absensiDosen = db.absensiDosen.filter((d) => !(d.sesiId != null && !d.keterangan && !d.waktuAbsen));
  if (db.absensiDosen.length !== logDosenSebelum) changed = true;

  // Akun dosen contoh (Agus & Dewi) hanya diisi saat database baru dibuat.
  // Jangan dijalankan pada migrasi database lama, agar dosen yang sudah dihapus admin tidak muncul lagi.
  if (isNew) {
    const extraDosen = [
      { username: 'agus', email: 'agus@attendix.ac.id', nama: 'Agus Setiawan, M.Kom.', nimNidn: '0412048102' },
      { username: 'dewi', email: 'dewi@attendix.ac.id', nama: 'Dewi Lestari, M.Kom.', nimNidn: '0412058203' }
    ];
    for (const d of extraDosen) {
      if (!db.users.some((u) => u.username === d.username)) {
        db.users.push({
          id: nextId(db.users),
          username: d.username,
          email: d.email,
          passwordHash: bcrypt.hashSync('dosen123', 10),
          nama: d.nama,
          role: 'dosen',
          nimNidn: d.nimNidn,
          kelas: '-',
          prodi: 'Sistem Informasi',
          status: 'Aktif'
        });
        changed = true;
      }
    }
  }

  // Lengkapi field mata kuliah
  const sksMap = { SI402: 3, SI403: 3, SI405: 2, SI407: 3, SI501: 3, SI502: 3, SI503: 3, SI504: 3, SI505: 2, SI506: 2, SI507: 2 };
  for (const mk of db.mataKuliah) {
    if (mk.sks === undefined) { mk.sks = sksMap[mk.kode] || 3; changed = true; }
    if (mk.prodi === undefined) { mk.prodi = 'Sistem Informasi'; changed = true; }
    if (mk.deskripsi === undefined) { mk.deskripsi = ''; changed = true; }
    if (mk.tahunAkademik === undefined) { mk.tahunAkademik = '2026/2027'; changed = true; }
    if (mk.status === undefined) { mk.status = 'Aktif'; changed = true; }
    if (mk.dosenId === undefined) { mk.dosenId = null; changed = true; }
    if (mk.semesterKe === undefined) {
      const kelasDigit = String(mk.kelas || '').match(/(\d)/);
      mk.semesterKe = kelasDigit ? Number(kelasDigit[1]) : 4;
      changed = true;
    }
  }

  // Lengkapi koleksi ruangan: isi contoh ruangan hanya untuk database baru,
  // agar ruangan yang sengaja dihapus admin tidak otomatis muncul kembali.
  if (!Array.isArray(db.ruangan)) {
    db.ruangan = isNew ? createRuanganSeed() : [];
    changed = true;
  } else if (isNew && db.ruangan.length === 0) {
    db.ruangan = createRuanganSeed();
    changed = true;
  }
  // Sinkronkan relasi ruangan -> mataKuliah
  for (const mk of db.mataKuliah) {
    if (!mk.ruangan || mk.ruangan === '-') {
      if (mk.ruanganId === undefined) { mk.ruanganId = null; changed = true; }
      continue;
    }
    const room = db.ruangan.find((r) => r.nama.toLowerCase() === String(mk.ruangan).toLowerCase());
    if (room && mk.ruanganId !== room.id) { mk.ruanganId = room.id; changed = true; }
  }

  // Lengkapi durasiMenit pada sesi lama
  for (const s of db.sesiAbsensi) {
    if (s.durasiMenit === undefined) { s.durasiMenit = 5; changed = true; }
  }

  return changed;
}

function initDB() {
  let isNew = false;
  let db;
  if (!fs.existsSync(DB_PATH)) {
    db = createSeedData();
    isNew = true;
  } else {
    try {
      db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    } catch (err) {
      console.error('[DB] Gagal membaca database:', err.message);
      return;
    }
  }
  try {
    const changed = migrate(db, isNew);
    if (isNew || changed) {
      fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
    }
  } catch (err) {
    console.error('[DB] Gagal memigrasi database:', err.message);
  }
}

function readDB() {
  initDB();
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
}

function writeDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function nextId(collection) {
  return collection.length ? Math.max(...collection.map((item) => item.id)) + 1 : 1;
}

module.exports = {
  initDB,
  readDB,
  writeDB,
  nextId,
  PRODI_LIST,
  SEMESTER_LIST,
  HARI_LIST,
  TAHUN_AKADEMIK_LIST
};

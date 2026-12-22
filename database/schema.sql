CREATE DATABASE IF NOT EXISTS attendix_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE attendix_db;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  nama VARCHAR(120) NOT NULL,
  role ENUM('mahasiswa', 'dosen', 'admin') NOT NULL,
  nim_nidn VARCHAR(30) NOT NULL UNIQUE,
  kelas VARCHAR(20) DEFAULT '-',
  prodi VARCHAR(80) DEFAULT 'Sistem Informasi',
  status ENUM('Aktif', 'Nonaktif') DEFAULT 'Aktif',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE mata_kuliah (
  id INT AUTO_INCREMENT PRIMARY KEY,
  kode VARCHAR(20) NOT NULL UNIQUE,
  nama VARCHAR(150) NOT NULL,
  kelas VARCHAR(20) NOT NULL,
  semester VARCHAR(30) NOT NULL,
  hari VARCHAR(15) NOT NULL,
  jam_mulai VARCHAR(10) NOT NULL,
  jam_selesai VARCHAR(10) NOT NULL,
  ruangan VARCHAR(60) NOT NULL,
  dosen_id INT NOT NULL,
  status ENUM('Aktif', 'Nonaktif') DEFAULT 'Aktif',
  FOREIGN KEY (dosen_id) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE peserta_kelas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mata_kuliah_id INT NOT NULL,
  mahasiswa_id INT NOT NULL,
  status ENUM('Aktif', 'Nonaktif') DEFAULT 'Aktif',
  UNIQUE KEY uq_peserta (mata_kuliah_id, mahasiswa_id),
  FOREIGN KEY (mata_kuliah_id) REFERENCES mata_kuliah(id) ON DELETE CASCADE,
  FOREIGN KEY (mahasiswa_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE sesi_absensi (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mata_kuliah_id INT NOT NULL,
  dosen_id INT NOT NULL,
  tanggal DATE NOT NULL,
  waktu_buka VARCHAR(10) NOT NULL,
  waktu_tutup VARCHAR(10) DEFAULT NULL,
  batas_waktu DATETIME DEFAULT NULL,
  status ENUM('belum_dibuka', 'aktif', 'selesai') DEFAULT 'aktif',
  FOREIGN KEY (mata_kuliah_id) REFERENCES mata_kuliah(id) ON DELETE CASCADE,
  FOREIGN KEY (dosen_id) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE absensi (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sesi_id INT NOT NULL,
  mahasiswa_id INT NOT NULL,
  tanggal DATE NOT NULL,
  waktu_scan VARCHAR(10) NOT NULL,
  status ENUM('Hadir', 'Izin', 'Sakit', 'Alpha') DEFAULT 'Hadir',
  UNIQUE KEY uq_absen (sesi_id, mahasiswa_id),
  FOREIGN KEY (sesi_id) REFERENCES sesi_absensi(id) ON DELETE CASCADE,
  FOREIGN KEY (mahasiswa_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE absensi_dosen (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sesi_id INT NOT NULL,
  dosen_id INT NOT NULL,
  tanggal DATE NOT NULL,
  waktu_buka VARCHAR(10) NOT NULL,
  status ENUM('Mengajar', 'Selesai') DEFAULT 'Mengajar',
  FOREIGN KEY (sesi_id) REFERENCES sesi_absensi(id) ON DELETE CASCADE,
  FOREIGN KEY (dosen_id) REFERENCES users(id) ON DELETE RESTRICT
);
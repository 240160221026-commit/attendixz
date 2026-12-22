const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { readDB } = require('../database/db');
const { JWT_SECRET, authenticateToken } = require('../middleware/auth');

const router = express.Router();

function sanitizeUser(u) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    nama: u.nama,
    role: u.role,
    nimNidn: u.nimNidn,
    kelas: u.kelas,
    prodi: u.prodi,
    status: u.status
  };
}

router.post('/login', (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json({ message: 'Email/Username dan password wajib diisi.' });
  }

  const db = readDB();
  const key = String(identifier).trim().toLowerCase();
  const user = db.users.find(
    (u) =>
      u.email.toLowerCase() === key ||
      u.username.toLowerCase() === key ||
      u.nimNidn.toLowerCase() === key
  );

  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return res.status(401).json({ message: 'Akun atau password tidak sesuai.' });
  }

  if (user.status !== 'Aktif') {
    return res.status(403).json({ message: 'Akun Anda sedang dinonaktifkan.' });
  }

  const safeUser = sanitizeUser(user);
  const token = jwt.sign(safeUser, JWT_SECRET, { expiresIn: '8h' });
  return res.json({ token, user: safeUser });
});

router.get('/me', authenticateToken, (req, res) => {
  const db = readDB();
  const user = db.users.find((u) => u.id === req.user.id);
  if (!user) return res.status(404).json({ message: 'Pengguna tidak ditemukan.' });
  return res.json({ user: sanitizeUser(user) });
});

module.exports = router;
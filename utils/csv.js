function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers, rows) {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  // BOM UTF-8 agar karakter Indonesia terbuka rapi di Microsoft Excel
  return `\uFEFF${lines.join('\r\n')}`;
}

function formatWibTime(date = new Date()) {
  return date.toLocaleTimeString('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).replace(':', '.');
}

function formatWibDateIso(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(date);
}

function formatTanggalIndo(isoDate) {
  if (!isoDate) return '-';
  const [y, m, d] = isoDate.split('-');
  const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${d} ${bulan[Number(m) - 1] || m} ${y}`;
}

module.exports = { toCsv, formatWibTime, formatWibDateIso, formatTanggalIndo };
// Nama file CSV di folder utama (root) repositori yang sama dengan index.html
const LOCAL_CSV_FILE = './data.csv';

// Data cadangan (fallback) jika ./data.csv belum diunggah atau dibuka langsung via file://
const FALLBACK_PROVINCE_DATA = [
  { code: "11", province: "Aceh", pdrb: 153780.49, remitansi: 86.16 },
  { code: "12", province: "Sumatera Utara", pdrb: 632534.73, remitansi: 224.92 },
  { code: "13", province: "Sumatera Barat", pdrb: 199419.96, remitansi: 26.48 },
  { code: "14", province: "Riau", pdrb: 571233.59, remitansi: 32.83 },
  { code: "15", province: "Jambi", pdrb: 176868.44, remitansi: 83.50 },
  { code: "16", province: "Sumatera Selatan", pdrb: 379119.63, remitansi: 32.97 },
  { code: "17", province: "Bengkulu", pdrb: 54454.65, remitansi: 27.32 },
  { code: "18", province: "Lampung", pdrb: 281557.23, remitansi: 480.61 },
  { code: "19", province: "Kepulauan Bangka Belitung", pdrb: 60801.88, remitansi: 0.97 },
  { code: "21", province: "Kepulauan Riau", pdrb: 209939.07, remitansi: 38.85 },
  { code: "31", province: "DKI Jakarta", pdrb: 2151198.76, remitansi: 19.16 },
  { code: "32", province: "Jawa Barat", pdrb: 1752124.20, remitansi: 1154.02 },
  { code: "33", province: "Jawa Tengah", pdrb: 1156998.88, remitansi: 1411.87 },
  { code: "34", province: "DI Yogyakarta", pdrb: 124590.45, remitansi: 13.82 },
  { code: "35", province: "Jawa Timur", pdrb: 1935810.15, remitansi: 2428.66 },
  { code: "36", province: "Banten", pdrb: 531735.25, remitansi: 76.10 },
  { code: "51", province: "Bali", pdrb: 168198.68, remitansi: 408.39 },
  { code: "52", province: "Nusa Tenggara Barat", pdrb: 109415.25, remitansi: 606.66 },
  { code: "53", province: "Nusa Tenggara Timur", pdrb: 78161.59, remitansi: 259.65 },
  { code: "61", province: "Kalimantan Barat", pdrb: 162574.47, remitansi: 144.41 },
  { code: "62", province: "Kalimantan Tengah", pdrb: 118682.32, remitansi: 0.00 },
  { code: "63", province: "Kalimantan Selatan", pdrb: 156769.94, remitansi: 9.07 },
  { code: "64", province: "Kalimantan Timur", pdrb: 570824.01, remitansi: 0.92 },
  { code: "65", province: "Kalimantan Utara", pdrb: 73134.41, remitansi: 6.97 },
  { code: "71", province: "Sulawesi Utara", pdrb: 107575.01, remitansi: 44.33 },
  { code: "72", province: "Sulawesi Tengah", pdrb: 212281.54, remitansi: 8.26 },
  { code: "73", province: "Sulawesi Selatan", pdrb: 396141.74, remitansi: 237.35 },
  { code: "74", province: "Sulawesi Tenggara", pdrb: 113989.49, remitansi: 23.43 },
  { code: "75", province: "Gorontalo", pdrb: 32951.94, remitansi: 0.00 },
  { code: "76", province: "Sulawesi Barat", pdrb: 37087.42, remitansi: 22.82 },
  { code: "81", province: "Maluku", pdrb: 37210.06, remitansi: 3.00 },
  { code: "82", province: "Maluku Utara", pdrb: 55740.95, remitansi: 0.00 },
  { code: "91", province: "Papua Barat", pdrb: 49486.23, remitansi: 0.00 },
  { code: "92", province: "Papua Barat Daya", pdrb: 24873.72, remitansi: 0.10 },
  { code: "94", province: "Papua", pdrb: 51587.16, remitansi: 0.00 },
  { code: "95", province: "Papua Selatan", pdrb: 19061.51, remitansi: 0.00 },
  { code: "96", province: "Papua Tengah", pdrb: 105472.48, remitansi: 0.00 },
  { code: "97", province: "Papua Pegunungan", pdrb: 13798.74, remitansi: 0.00 }
];

// Deteksi otomatis delimiter CSV (koma ',' atau titik koma ';' dari Excel Indonesia)
function detectCSVDelimiter(firstLine) {
  const semicolons = (firstLine.match(/;/g) || []).length;
  const commas = (firstLine.match(/,/g) || []).length;
  return semicolons > commas ? ';' : ',';
}

function parseCSVText(text) {
  const cleanText = text.replace(/^\uFEFF/, ''); // Hapus BOM UTF-8 dari Excel jika ada
  const firstLine = cleanText.split(/\r?\n/)[0] || '';
  const delimiter = detectCSVDelimiter(firstLine);

  const rows = [];
  let row = [], cell = '', inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i], next = cleanText[i + 1];
    if (ch === '"' && inQuotes && next === '"') {
      cell += '"'; i++;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      row.push(cell.trim());
      cell = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell.trim());
      if (row.some(c => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell.trim());
    if (row.some(c => c !== '')) rows.push(row);
  }
  return rows;
}

function parseLocalizedNumber(raw) {
  if (typeof raw === 'number') return raw;
  let s = String(raw || '').replace(/Rp|\s/gi, '').trim();
  if (!s) return 0;
  if (s.includes(',') && s.includes('.')) {
    s = s.lastIndexOf(',') > s.lastIndexOf('.')
      ? s.replace(/\./g, '').replace(',', '.')
      : s.replace(/,/g, '');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  const num = parseFloat(s);
  return Number.isFinite(num) ? num : 0;
}

// Fungsi utama yang dipanggil oleh app.js untuk mengambil ./data.csv
async function loadProvinceDataFromCSV() {
  try {
    // Tambahkan query timestamp agar browser selalu mengambil data.csv terbaru setelah di-update
    const response = await fetch(`${LOCAL_CSV_FILE}?v=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const csvText = await response.text();
    const rows = parseCSVText(csvText);
    if (rows.length < 2) throw new Error('Isi data.csv kosong');

    const headers = rows[0].map(h => h.toLowerCase().trim());
    const idxCode = headers.findIndex(h => h.includes('code') || h.includes('kode'));
    const idxProv = headers.findIndex(h => h.includes('prov'));
    const idxPdrb = headers.findIndex(h => h.includes('pdrb'));
    const idxRem = headers.findIndex(h => h.includes('remit'));

    if (idxCode === -1 || idxProv === -1 || idxPdrb === -1 || idxRem === -1) {
      throw new Error('Header CSV harus memuat kolom Code, Province, PDRB, dan Remitansi');
    }

    const remHeaderIsMilyar = headers[idxRem].includes('milyar');

    const records = rows.slice(1).map(r => {
      const code = String(r[idxCode] || '').replace(/\D/g, '').padStart(2, '0');
      const province = String(r[idxProv] || '').replace(/\d+$/, '').trim();
      const pdrb = parseLocalizedNumber(r[idxPdrb]);
      let remitansi = parseLocalizedNumber(r[idxRem]);

      // Konversi otomatis jika nilai remitansi masih dalam satuan Rupiah penuh
      if (!remHeaderIsMilyar && remitansi > 1e6) {
        remitansi = remitansi / 1e9;
      }

      return { code, province, pdrb, remitansi };
    }).filter(d => d.code !== '00' && d.province !== '');

    if (records.length === 0) throw new Error('Tidak ada baris valid di data.csv');

    return { records, source: 'csv' };
  } catch (err) {
    console.warn('Membaca data cadangan karena ./data.csv tidak dapat diakses:', err.message);
    return { records: FALLBACK_PROVINCE_DATA, source: 'fallback' };
  }
}

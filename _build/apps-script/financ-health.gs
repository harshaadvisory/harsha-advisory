/**
 * Harsha Advisory: penerima data Business Financial Health Check.
 * Ditempel di Extensions > Apps Script pada spreadsheet "Funnel Harsha Terbaru".
 * Setiap assessment yang disetujui pengisi ditambahkan sebagai satu baris di sheet Financ-Health.
 *
 * Bank pertanyaan & scoring harus sama dengan /health-check.js di website.
 * Panduan pemasangan: _build/apps-script/README.md
 */

var SHEET_NAME = 'Financ-Health';
var VERSION = 'health-check-10-v1';

var ASPECTS = ['Cash Flow Management', 'Profitability', 'Financial Reporting', 'Financial Stability', 'Growth Readiness'];
var ASPECT_LABELS = ['Arus Kas', 'Profitabilitas', 'Pelaporan Keuangan', 'Stabilitas Keuangan', 'Kesiapan Ekspansi'];
var QUESTIONS = [
  'Dalam tiga bulan terakhir, apakah pemasukan kas bisnis mampu menutupi kebutuhan operasional?',
  'Apakah kamu memiliki proyeksi pemasukan dan pengeluaran bisnis untuk tiga bulan ke depan?',
  'Apakah bisnis kamu menghasilkan laba bersih secara konsisten dalam tiga bulan terakhir?',
  'Apakah kamu mengetahui margin keuntungan dari setiap produk atau layanan yang dijual?',
  'Apakah keuangan pribadi dan keuangan bisnis sudah dipisahkan?',
  'Apakah bisnis kamu memiliki laporan keuangan yang diperbarui setiap bulan?',
  'Apakah bisnis kamu memiliki dana cadangan apabila terjadi penurunan pendapatan?',
  'Apakah bisnis mampu memenuhi kewajiban pembayaran, seperti gaji, supplier, dan cicilan, tepat waktu?',
  'Apakah bisnis kamu memiliki anggaran dan target keuangan yang jelas untuk satu tahun ke depan?',
  'Apakah keputusan bisnis yang membutuhkan modal besar, seperti membeli aset atau membuka cabang, didasarkan pada perhitungan finansial?'
];
var OPTION_LABELS = { '2': 'Ya, sudah berjalan dengan baik', '1': 'Sudah, tetapi belum optimal', '0': 'Belum', '-1': 'Tidak tahu / belum pernah mengukur' };
var SECTORS = ['Food & Beverage', 'Wellness / Fitness', 'Property / Hospitality', 'Sports & Recreation', 'Retail / Marketplace', 'Professional Services', 'Travel', 'Lainnya'];
var ROLES = ['Owner / Founder', 'Direktur / Manajer', 'Finance / Accounting', 'Lainnya'];
var SCALES = ['Di bawah Rp50 juta', 'Rp50–100 juta', 'Rp100–500 juta', 'Rp500 juta–1 miliar', 'Di atas Rp1 miliar', 'Tidak ingin menjawab'];
var STATUSES = ['Baru', 'Dihubungi', 'Meeting', 'Proposal', 'Closing', 'Tidak lanjut'];

var HEADERS = ['Tanggal', 'ID', 'Status', 'Nama bisnis', 'Sektor', 'Kota', 'Posisi', 'Omzet bulanan',
  'Bersedia dihubungi', 'Nama', 'Kontak', 'Tantangan', 'Skor', 'Kategori']
  .concat(ASPECTS)
  .concat(['Tidak tahu', 'Area prioritas', 'Opsi layanan', 'Sumber', 'Versi'])
  .concat(QUESTIONS.map(function (q, i) { return 'Q' + (i + 1) + ' ' + q; }));
var STATUS_COL = 3;

/** Jalankan sekali dari editor Apps Script: membuat header, format, dan dropdown status. */
function setup() {
  var sh = getSheet_();
  if (sh.getMaxColumns() < HEADERS.length) sh.insertColumnsAfter(sh.getMaxColumns(), HEADERS.length - sh.getMaxColumns());
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
    .setFontWeight('bold').setBackground('#0b1a30').setFontColor('#ffffff').setWrap(true).setVerticalAlignment('top');
  sh.setFrozenRows(1);
  sh.setFrozenColumns(4);
  sh.getRange('A2:A').setNumberFormat('dd/mm/yyyy hh:mm');
  var rule = SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).setAllowInvalid(false).build();
  sh.getRange(2, STATUS_COL, sh.getMaxRows() - 1, 1).setDataValidation(rule);
  sh.setColumnWidth(2, 90);
  sh.setColumnWidth(4, 180);
  sh.setColumnWidth(12, 260);
}

/** Cek cepat: buka URL /exec di browser, harus tampil {"ok":true,...}. */
function doGet() {
  return json_({ ok: true, service: 'harsha-health-check', version: VERSION });
}

function doPost(e) {
  try {
    var b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!b || typeof b !== 'object' || Array.isArray(b)) return json_({ ok: false, error: 'Data tidak valid.' });
    if (b.website) return json_({ ok: true }); // honeypot terisi = bot; abaikan tanpa menyimpan
    if (b.consent !== true) return json_({ ok: false, error: 'Persetujuan penyimpanan diperlukan.' });

    var v = function (key, max) { return typeof b[key] === 'string' ? b[key].trim().slice(0, max || 150) : ''; };
    var business = v('business'), sector = v('sector'), city = v('city'), role = v('role'), scale = v('scale');
    var followup = b.followup === true;
    var name = followup ? v('name') : '', contact = followup ? v('contact') : '';
    var challenge = v('challenge', 500), source = v('source', 100) || 'direct';

    if (!business || !city || SECTORS.indexOf(sector) < 0 || ROLES.indexOf(role) < 0 || (scale && SCALES.indexOf(scale) < 0))
      return json_({ ok: false, error: 'Profil bisnis belum lengkap.' });
    if (followup && (!name || !contact || !(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) || /^\+?[\d\s()-]{8,25}$/.test(contact))))
      return json_({ ok: false, error: 'Isi nama serta email atau nomor WhatsApp yang valid.' });

    var r = calculate_(b.answers); // hitung ulang di server, skor dari browser tidak dipercaya
    var id = Utilities.getUuid().slice(0, 8);
    var row = [new Date(), id, 'Baru', business, sector, city, role, scale,
      followup ? 'Ya' : 'Tidak', name, contact, challenge, r.score, r.category]
      .concat(r.scores)
      .concat([r.unknown, r.priority.map(function (i) { return ASPECT_LABELS[i]; }).join(', '), r.recommendation, source, VERSION])
      .concat(b.answers.map(function (a) { return OPTION_LABELS[String(a)]; }));

    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var sh = getSheet_();
      if (sh.getLastRow() === 0) setup();
      sh.appendRow(row.map(safe_));
    } finally {
      lock.releaseLock();
    }
    return json_({ ok: true, id: id, score: r.score });
  } catch (err) {
    return json_({ ok: false, error: err && err.message === 'Jawaban belum lengkap.' ? err.message : 'Terjadi kendala saat menyimpan. Coba lagi.' });
  }
}

function calculate_(answers) {
  if (!Array.isArray(answers) || answers.length !== QUESTIONS.length || answers.some(function (a) { return [-1, 0, 1, 2].indexOf(a) < 0; }))
    throw new Error('Jawaban belum lengkap.');
  var points = answers.map(function (a) { return Math.max(0, a); });
  var sum = function (list) { return list.reduce(function (x, y) { return x + y; }, 0); };
  var score = Math.round(sum(points) / (QUESTIONS.length * 2) * 100);
  var scores = ASPECTS.map(function (_, i) { return Math.round(sum(points.slice(i * 2, i * 2 + 2)) / 4 * 100); });
  var unknown = answers.filter(function (a) { return a === -1; }).length;
  var priority = scores.map(function (s, i) { return { i: i, score: s }; })
    .filter(function (a) { return a.score < 100; })
    .sort(function (a, b) { return a.score - b.score || a.i - b.i; })
    .slice(0, 2).map(function (a) { return a.i; });
  var category = score <= 25 ? 'High Concern' : score <= 50 ? 'Needs Attention' : score <= 75 ? 'Needs Improvement' : 'Well Managed';
  var recommendation = !priority.length ? 'Pemantauan berkala' : priority[0] === 4 ? 'Feasibility Study' : priority[0] <= 1 ? 'Fractional CFO' : 'Business Financial Evaluation';
  return { score: score, scores: scores, unknown: unknown, priority: priority, category: category, recommendation: recommendation };
}

function getSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
}

/** Teks yang diawali = + - @ akan dibaca Sheets sebagai rumus; awali dengan ' agar tetap teks. */
function safe_(value) {
  return typeof value === 'string' && /^[=+\-@]/.test(value) ? "'" + value : value;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

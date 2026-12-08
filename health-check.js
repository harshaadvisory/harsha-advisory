/* HARSHA ADVISORY: Business Financial Health Check (/cek-kesehatan-keuangan/)
   Bank pertanyaan dan scoring sama dengan _build/apps-script/financ-health.gs.
   Jika daftar pertanyaan diubah, naikkan `version` di kedua file. */
(function () {
  'use strict';

  // ---------------------------------------------------------------- bank pertanyaan & scoring
  var aspects = [
    {name:"Cash Flow Management",label:"Arus Kas",icon:"wallet",info:"Kelola pemasukan, pengeluaran, dan proyeksi kas.",recommendation:"Pantau arus kas aktual dan siapkan proyeksi pemasukan serta pengeluaran tiga bulan ke depan.",questions:["Dalam tiga bulan terakhir, apakah pemasukan kas bisnis mampu menutupi kebutuhan operasional?","Apakah kamu memiliki proyeksi pemasukan dan pengeluaran bisnis untuk tiga bulan ke depan?"]},
    {name:"Profitability",label:"Profitabilitas",icon:"chart",info:"Pahami laba dan margin produk atau layanan.",recommendation:"Tinjau laporan laba rugi dan hitung margin setiap produk atau layanan.",questions:["Apakah bisnis kamu menghasilkan laba bersih secara konsisten dalam tiga bulan terakhir?","Apakah kamu mengetahui margin keuntungan dari setiap produk atau layanan yang dijual?"]},
    {name:"Financial Reporting",label:"Pelaporan Keuangan",icon:"report",info:"Pisahkan keuangan dan pantau laporan rutin.",recommendation:"Pisahkan keuangan pribadi dan bisnis serta susun laporan keuangan bulanan.",questions:["Apakah keuangan pribadi dan keuangan bisnis sudah dipisahkan?","Apakah bisnis kamu memiliki laporan keuangan yang diperbarui setiap bulan?"]},
    {name:"Financial Stability",label:"Stabilitas Keuangan",icon:"shield",info:"Siapkan cadangan kas dan pantau kewajiban.",recommendation:"Evaluasi kecukupan dana cadangan dan jadwal pembayaran kewajiban.",questions:["Apakah bisnis kamu memiliki dana cadangan apabila terjadi penurunan pendapatan?","Apakah bisnis mampu memenuhi kewajiban pembayaran, seperti gaji, supplier, dan cicilan, tepat waktu?"]},
    {name:"Growth Readiness",label:"Kesiapan Ekspansi",icon:"target",info:"Rencanakan anggaran dan keputusan investasi.",recommendation:"Susun anggaran tahunan dan evaluasi kelayakan finansial sebelum melakukan investasi besar.",questions:["Apakah bisnis kamu memiliki anggaran dan target keuangan yang jelas untuk satu tahun ke depan?","Apakah keputusan bisnis yang membutuhkan modal besar, seperti membeli aset atau membuka cabang, didasarkan pada perhitungan finansial?"]}
  ];
  var questions = [];
  aspects.forEach(function (a, i) { a.questions.forEach(function (text) { questions.push({ text: text, aspect: i }); }); });
  var options = [{label:"Ya, sudah berjalan dengan baik",value:2},{label:"Sudah, tetapi belum optimal",value:1},{label:"Belum",value:0},{label:"Tidak tahu / belum pernah mengukur",value:-1}];
  var sectors = ["Food & Beverage","Wellness / Fitness","Property / Hospitality","Sports & Recreation","Retail / Marketplace","Professional Services","Travel","Lainnya"];
  var roles = ["Owner / Founder","Direktur / Manajer","Finance / Accounting","Lainnya"];
  var scales = ["Di bawah Rp50 juta","Rp50–100 juta","Rp100–500 juta","Rp500 juta–1 miliar","Di atas Rp1 miliar","Tidak ingin menjawab"];
  var version = "health-check-10-v1";

  function calculate(answers) {
    if (!Array.isArray(answers) || answers.length !== questions.length || answers.some(function (a) { return [-1, 0, 1, 2].indexOf(a) < 0; })) throw Error("Jawaban belum lengkap.");
    var points = answers.map(function (a) { return Math.max(0, a); });
    var sum = function (list) { return list.reduce(function (a, b) { return a + b; }, 0); };
    var score = Math.round(sum(points) / (questions.length * 2) * 100);
    var scores = aspects.map(function (_, i) { return Math.round(sum(points.slice(i * 2, i * 2 + 2)) / 4 * 100); });
    var unknown = answers.filter(function (a) { return a === -1; }).length;
    var priority = scores.map(function (s, i) { return { i: i, score: s }; })
      .filter(function (a) { return a.score < 100; })
      .sort(function (a, b) { return a.score - b.score || a.i - b.i; })
      .slice(0, 2).map(function (a) { return a.i; });
    var category = score <= 25 ? "High Concern" : score <= 50 ? "Needs Attention" : score <= 75 ? "Needs Improvement" : "Well Managed";
    var recommendation = !priority.length ? "Pemantauan berkala" : priority[0] === 4 ? "Feasibility Study" : priority[0] === 0 || priority[0] === 1 ? "Fractional CFO" : "Business Financial Evaluation";
    return { score: score, scores: scores, unknown: unknown, priority: priority, category: category, recommendation: recommendation };
  }

  // ---------------------------------------------------------------- tampilan
  var root = document.getElementById('hc');
  if (!root) return;
  var $ = function (id) { return document.getElementById(id); };
  var C = ["#d9534f", "#d98a2b", "#e0b437", "#17845b"]; // High Concern → Well Managed
  var iconPaths = {
    wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 7l13-4 2 3M16 12h5v4h-5z"/>',
    chart: '<path d="M3 3v18h18M7 17v-5m5 5V8m5 9V4"/>',
    report: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    shield: '<path d="m12 3 8 3v6c0 4-8 9-8 9s-8-5-8-9V6zM8 12l3 3 5-6"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'
  };
  function icon(k) {
    return '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + iconPaths[k] + '</svg>';
  }
  function band(s) { return s >= 76 ? 3 : s >= 51 ? 2 : s >= 26 ? 1 : 0; }

  function gauge(el, score, dark) {
    var ink = dark ? "#ffffff" : "#0b1a30", soft = dark ? "rgba(255,255,255,.55)" : "#5b6475";
    var angle = Math.PI * (1 + score / 100);
    var paths = C.map(function (c, i) {
      var a = Math.PI + i * Math.PI / 4 + .025, b = Math.PI + (i + 1) * Math.PI / 4 - .025;
      return '<path d="M ' + (160 + 126 * Math.cos(a)) + ' ' + (150 + 126 * Math.sin(a)) + ' A 126 126 0 0 1 ' + (160 + 126 * Math.cos(b)) + ' ' + (150 + 126 * Math.sin(b)) + '" stroke="' + c + '" stroke-width="20" stroke-linecap="round" fill="none"/>';
    }).join("");
    el.innerHTML = '<svg class="hc-gauge" viewBox="0 0 320 192" role="img" aria-label="Skor ' + score + ' dari 100">' + paths +
      '<line x1="160" y1="150" x2="' + (160 + 105 * Math.cos(angle)) + '" y2="' + (150 + 105 * Math.sin(angle)) + '" stroke="' + ink + '" stroke-width="5" stroke-linecap="round"/>' +
      '<circle cx="160" cy="150" r="7" fill="' + ink + '"/>' +
      '<text x="160" y="181" text-anchor="middle" fill="' + ink + '" font-family="Montserrat, sans-serif" font-size="24" font-weight="700">' + score + ' / 100</text>' +
      '<text x="27" y="181" fill="' + soft + '" font-size="12">0</text><text x="281" y="181" fill="' + soft + '" font-size="12">100</text></svg>';
  }
  function bars(el, scores) {
    el.className = "hc-bars";
    el.innerHTML = aspects.map(function (a, i) {
      var s = scores[i];
      return '<div><div class="hc-bar-label"><span>' + a.name + '</span><b>' + s + '/100</b></div><div class="hc-track"><div style="width:' + s + '%;background:' + C[band(s)] + '"></div></div></div>';
    }).join("");
  }
  function fillSelect(el, list) { el.append(new Option("Pilih jawaban", "")); list.forEach(function (v) { el.append(new Option(v, v)); }); }

  var endpoint = (root.getAttribute('data-endpoint') || '').trim();
  var backend = /^https:\/\//.test(endpoint);
  var answers = [], q = 0, profile = {};
  var profileForm = $("hc-profile"), review = $("hc-review");

  fillSelect(profileForm.elements.sector, sectors);
  fillSelect(profileForm.elements.role, roles);
  fillSelect(profileForm.elements.scale, scales);
  $("hc-aspects").innerHTML = aspects.map(function (a, i) {
    return '<article class="card reveal' + (i ? ' d' + Math.min(i, 4) : '') + '"><span class="service-icon">' + icon(a.icon) + '</span><h3>' + a.name + '</h3><p>' + a.info + '</p></article>';
  }).join("");
  gauge($("hc-sample-gauge"), 60, true);
  bars($("hc-sample-bars"), [50, 75, 75, 75, 25]); // rata-rata skor aspek contoh = 60

  function syncMode() {
    $("hc-demo-note").hidden = backend;
    $("hc-consent-row").hidden = !backend;
    review.elements.consent.required = backend;
    $("hc-followup-row").hidden = !backend;
    if (!backend) review.elements.followup.checked = false;
    contactMode();
  }
  function contactMode() {
    var yes = backend && review.elements.followup.checked;
    $("hc-contact").hidden = !yes;
    review.elements.name.required = yes;
    review.elements.contact.required = yes;
    if (!yes) { review.elements.name.value = ""; review.elements.contact.value = ""; }
  }
  syncMode();

  function show(s) {
    $("hc-home").hidden = s !== "home";
    $("hc-flow").hidden = ["profile", "questions", "review"].indexOf(s) < 0;
    $("hc-result").hidden = s !== "result";
    profileForm.hidden = s !== "profile";
    $("hc-question").hidden = s !== "questions";
    review.hidden = s !== "review";
    if (s === "profile") progress("Langkah 1 dari 3", "Profil bisnis", 8);
    if (s === "questions") renderQuestion();
    if (s === "review") { progress("Langkah 3 dari 3", "Konfirmasi", 95); syncMode(); }
    if (s === "home") root.querySelectorAll('#hc-home .reveal').forEach(function (el) { el.classList.add('in'); });
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function progress(label, detail, pct) {
    $("hc-step-label").textContent = label;
    $("hc-step-detail").textContent = detail;
    $("hc-progress").style.width = pct + "%";
  }
  function start() {
    answers = questions.map(function () { return null; });
    q = 0; profile = {};
    profileForm.reset(); review.reset();
    $("hc-error").hidden = true;
    contactMode();
    show("profile");
  }
  root.querySelectorAll('[data-hc-start]').forEach(function (b) { b.addEventListener("click", start); });
  $("hc-home-back").addEventListener("click", function () { show("home"); });
  profileForm.addEventListener("submit", function (e) {
    e.preventDefault();
    profile = Object.fromEntries(new FormData(profileForm));
    show("questions");
  });

  function renderQuestion() {
    var item = questions[q], a = aspects[item.aspect];
    progress("Langkah 2 dari 3", "Pertanyaan " + (q + 1) + " dari " + questions.length, 10 + (q + 1) / questions.length * 75);
    $("hc-question-icon").innerHTML = icon(a.icon);
    $("hc-question-aspect").textContent = a.name;
    $("hc-question-text").textContent = item.text;
    $("hc-options").replaceChildren();
    options.forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-checked", String(answers[q] === o.value));
      b.className = answers[q] === o.value ? "selected" : "";
      var radio = document.createElement("span");
      radio.className = "hc-radio";
      radio.setAttribute("aria-hidden", "true");
      b.append(radio, document.createTextNode(o.label));
      b.addEventListener("click", function () {
        answers[q] = o.value;
        renderQuestion();
        var selected = $("hc-options").querySelector(".selected");
        if (selected) selected.focus();
      });
      $("hc-options").append(b);
    });
    $("hc-question-next").disabled = answers[q] === null;
    $("hc-question-next").textContent = q === questions.length - 1 ? "Lanjut ke konfirmasi" : "Pertanyaan berikutnya";
  }
  $("hc-question-back").addEventListener("click", function () { if (q === 0) show("profile"); else { q--; renderQuestion(); } });
  $("hc-question-next").addEventListener("click", function () {
    if (answers[q] === null) return;
    if (q === questions.length - 1) show("review"); else { q++; renderQuestion(); }
  });
  $("hc-review-back").addEventListener("click", function () { show("questions"); });
  $("hc-followup").addEventListener("change", contactMode);

  review.addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = $("hc-submit");
    $("hc-error").hidden = true;
    btn.disabled = true;
    btn.textContent = "Memproses hasil...";
    var followup = backend && review.elements.followup.checked;
    var payload = Object.assign({}, profile, {
      challenge: review.elements.challenge.value,
      followup: followup,
      consent: review.elements.consent.checked,
      name: review.elements.name.value,
      contact: review.elements.contact.value,
      source: new URLSearchParams(location.search).get("utm_source") || "direct",
      website: review.elements.website.value, // honeypot anti-spam
      version: version,
      answers: answers
    });
    var r;
    Promise.resolve().then(function () {
      r = calculate(answers);
      if (!backend) return;
      // text/plain agar tidak memicu preflight CORS; Apps Script membaca e.postData.contents.
      return fetch(endpoint, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) })
        .then(function (res) { return res.json(); })
        .then(function (data) { if (!data || !data.ok) throw Error((data && data.error) || "Gagal menyimpan hasil."); });
    }).then(function () {
      renderResult(r, followup);
    }).catch(function (err) {
      var msg = err && err.message;
      if (!msg || err instanceof TypeError || err instanceof SyntaxError) msg = "Gagal memproses assessment. Periksa koneksi internet lalu coba lagi.";
      $("hc-error").textContent = msg;
      $("hc-error").hidden = false;
    }).then(function () {
      btn.disabled = false;
      btn.textContent = "Lihat hasil assessment";
    });
  });

  function renderResult(r, followup) {
    $("hc-result-title").textContent = "Hasil untuk " + profile.business;
    gauge($("hc-result-gauge"), r.score, false);
    bars($("hc-result-bars"), r.scores);
    var cat = $("hc-result-category");
    cat.textContent = r.category;
    cat.setAttribute("data-band", r.score <= 25 ? "low" : r.score <= 75 ? "mid" : "high");
    $("hc-unknown").hidden = r.unknown === 0;
    $("hc-unknown").textContent = r.unknown + " jawaban belum terukur. Ini bukan bukti bahwa kondisi bisnis buruk.";
    var rec = $("hc-recommendations");
    rec.replaceChildren();
    if (r.priority.length) {
      r.priority.forEach(function (i) {
        var a = aspects[i], art = document.createElement("article");
        art.innerHTML = '<span class="service-icon">' + icon(a.icon) + '</span><div><h4></h4><p></p></div>';
        art.querySelector("h4").textContent = a.name;
        art.querySelector("p").textContent = a.recommendation;
        rec.append(art);
      });
    } else {
      var p = document.createElement("p");
      p.textContent = "Pertahankan pemantauan rutin dan tinjau kembali saat kondisi usaha berubah.";
      rec.append(p);
    }
    $("hc-service").textContent = "Opsi diskusi: " + r.recommendation + ". Kebutuhan layanan perlu divalidasi lebih lanjut.";
    $("hc-saved").textContent = backend ? (followup ? "Permintaan follow-up sudah dicatat." : "Hasil disimpan. Kamu memilih tidak dihubungi.") : "Mode demo: hasil ini tidak disimpan ke database.";
    show("result");
  }
  $("hc-print").addEventListener("click", function () { window.print(); });
})();

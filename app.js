/* =====================================================================
   FILE: app.js  —  OTAK APLIKASI DI HP
   Mengatur: masuk, dashboard, pencarian, berita, insight, mode demo.
   Tidak perlu diubah. Pengaturan ada di config.js
   ===================================================================== */
(function () {
  'use strict';

  const CFG = window.APP_CONFIG || {};
  const DEMO = !CFG.API_URL;
  const KPI = CFG.KPI || [];
  const VERSI = '1.1.0';

  /* ---------------- alat bantu kecil ---------------- */
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('dp_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('dp_' + k, JSON.stringify(v)); } catch (e) { /* penuh */ } },
    del(k) { try { localStorage.removeItem('dp_' + k); } catch (e) { /* */ } }
  };
  const nf = new Intl.NumberFormat('id-ID');
  const nfc = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 2 });
  const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  function fmt(v, f, compact) {
    if (f === 'rupiah') return 'Rp ' + (compact || Math.abs(v) >= 1e9 ? nfc.format(v) : nf.format(Math.round(v)));
    return compact && Math.abs(v) >= 1e5 ? nfc.format(v) : nf.format(Math.round(v));
  }
  const pct = (a, t) => (t > 0 ? (a / t) * 100 : 0);
  const pctTxt = (p) => (Math.round(p * 10) / 10).toLocaleString('id-ID') + '%';
  const level = (p) => (p >= 100 ? 'good' : p >= 90 ? 'warn' : 'bad');
  function labelPeriode(p, pendek) {
    const m = /^(\d{4})-(\d{2})/.exec(p || '');
    if (!m) return p;
    return BULAN[+m[2] - 1] + ' ' + (pendek ? m[1].slice(2) : m[1]);
  }
  function ago(iso) {
    if (!iso) return '';
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (isNaN(s)) return '';
    if (s < 60) return 'baru saja';
    if (s < 3600) return Math.floor(s / 60) + ' menit lalu';
    if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
    return Math.floor(s / 86400) + ' hari lalu';
  }
  function md(t) {
    let html = '', list = false;
    esc(t).split('\n').forEach((raw) => {
      let l = raw.trim();
      const b = (s) => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
      if (/^[-*•]\s+/.test(l)) {
        if (!list) { html += '<ul>'; list = true; }
        html += '<li>' + b(l.replace(/^[-*•]\s+/, '')) + '</li>';
      } else {
        if (list) { html += '</ul>'; list = false; }
        if (!l) return;
        html += '<p>' + b(l.replace(/^#+\s*/, '')) + '</p>';
      }
    });
    return html + (list ? '</ul>' : '');
  }
  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2600);
  }
  const ILUS = {
    cari: '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" fill="#FDECEC"/><circle cx="54" cy="54" r="22" fill="#fff" stroke="#CC0000" stroke-width="6"/><path d="M70 70l18 18" stroke="#CC0000" stroke-width="8" stroke-linecap="round"/><circle cx="92" cy="30" r="5" fill="#CC0000" opacity=".35"/><circle cx="26" cy="86" r="4" fill="#CC0000" opacity=".25"/></svg>',
    kosong: '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" fill="#F4F4F6"/><rect x="34" y="32" width="52" height="60" rx="10" fill="#fff" stroke="#C9C9CF" stroke-width="4"/><path d="M46 52h28M46 64h20" stroke="#C9C9CF" stroke-width="4" stroke-linecap="round"/><circle cx="82" cy="84" r="14" fill="#CC0000"/><path d="M77 79l10 10M87 79l-10 10" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/></svg>',
    error: '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="56" fill="#FDECEC"/><path d="M60 30 92 86H28z" fill="#fff" stroke="#CC0000" stroke-width="5" stroke-linejoin="round"/><path d="M60 50v16" stroke="#CC0000" stroke-width="6" stroke-linecap="round"/><circle cx="60" cy="76" r="3.5" fill="#CC0000"/></svg>'
  };
  function empty(ilus, judul, teks, tombol) {
    return '<div class="empty">' + ILUS[ilus] + '<h3>' + esc(judul) + '</h3><p>' + esc(teks) + '</p>' + (tombol || '') + '</div>';
  }

  /* ---------------- data keadaan aplikasi ---------------- */
  const S = {
    kode: store.get('kode', ''),
    nama: store.get('nama', ''),
    meta: store.get('meta', null),
    dash: store.get('dash', null),
    dashAt: store.get('dashAt', 0),
    page: 'dashboard',
    f: { p: '', a: store.get('fa', ''), d: store.get('fd', '') },
    barMode: '',
    barAll: false,
    kpiSel: KPI[0] ? KPI[0].id : '',
    dept: '',
    kat: 'semua',
    area: store.get('area', ''),
    news: {},
    insight: null,
    ai: store.get('ai', null),
    searchCtl: null,
    q: ''
  };

  /* ---------------- penghubung ke server ---------------- */
  async function api(action, body, opt) {
    body = body || {}; opt = opt || {};
    if (DEMO) return Demo.handle(action, body);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), opt.timeout || 25000);
    if (opt.signal) opt.signal.addEventListener('abort', () => ctl.abort());
    try {
      const res = await fetch(CFG.API_URL, {
        method: 'POST',
        body: JSON.stringify(Object.assign({ action: action, kode: S.kode }, body)),
        signal: ctl.signal,
        redirect: 'follow'
      });
      const j = await res.json();
      if (!j.ok) {
        if (j.authError) { logout(); toast('Kode akses tidak berlaku lagi. Silakan masuk ulang.'); }
        throw new Error(j.error || 'Permintaan gagal.');
      }
      return j;
    } catch (e) {
      if (e.name === 'AbortError') {
        if (opt.signal && opt.signal.aborted) throw e;
        throw new Error('Server terlalu lama merespons. Coba lagi.');
      }
      if (e instanceof TypeError) throw new Error(navigator.onLine ? 'Tidak bisa terhubung ke server.' : 'Tidak ada koneksi internet.');
      throw e;
    } finally { clearTimeout(timer); }
  }

  /* ---------------- masuk / keluar ---------------- */
  function showLogin() {
    $('#main').classList.add('hidden');
    $('#login').classList.remove('hidden');
    if (DEMO) $('#loginErr').textContent = 'Mode demo: ketik kode apa saja (min. 6 karakter).';
    setTimeout(() => $('#kode').focus(), 300);
  }
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const kode = $('#kode').value.trim().toUpperCase();
    const btn = $('#loginBtn'), err = $('#loginErr');
    err.textContent = '';
    if (kode.length < 6) { err.textContent = 'Kode akses minimal 6 karakter.'; return; }
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner"></div><span>Memeriksa…</span>';
    try {
      S.kode = kode;
      const r = await api('login', { kode: kode });
      S.nama = r.nama; S.meta = r.meta;
      store.set('kode', kode); store.set('nama', r.nama); store.set('meta', r.meta);
      startApp();
    } catch (ex) {
      S.kode = '';
      err.textContent = ex.message;
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<span>Masuk</span>';
    }
  });
  function logout() {
    ['kode', 'nama', 'meta', 'dash', 'dashAt', 'ai', 'recent'].forEach(store.del);
    Object.assign(S, { kode: '', nama: '', meta: null, dash: null, ai: null, insight: null, news: {} });
    closeSheet();
    $('#kode').value = '';
    showLogin();
  }

  /* ---------------- navigasi ---------------- */
  const JUDUL = { dashboard: 'Dashboard Performance', cari: 'Cari Data', berita: 'Hot News Area', insight: 'Insight & Analisa AI' };
  function go(page) {
    if (!JUDUL[page]) page = 'dashboard';
    S.page = page;
    $$('.page').forEach((p) => p.classList.toggle('active', p.dataset.page === page));
    $$('.bottomnav button').forEach((b) => b.classList.toggle('active', b.dataset.nav === page));
    $('#pageTitle').textContent = JUDUL[page];
    window.scrollTo({ top: 0 });
    if (page === 'dashboard') loadDashboard();
    if (page === 'cari') initCari();
    if (page === 'berita') loadNews();
    if (page === 'insight') loadInsight();
  }
  $$('.bottomnav button').forEach((b) => b.addEventListener('click', () => {
    if (location.hash !== '#' + b.dataset.nav) location.hash = b.dataset.nav; else go(b.dataset.nav);
  }));
  window.addEventListener('hashchange', () => { if (S.kode) go(location.hash.slice(1)); });

  function startApp() {
    $('#login').classList.add('hidden');
    $('#main').classList.remove('hidden');
    const nm = (S.meta && S.meta.app) || CFG.NAMA_APP || 'DataPintar';
    $$('[data-appname]').forEach((el) => (el.textContent = nm));
    document.title = nm;
    const ini = (S.nama || 'A').trim().charAt(0).toUpperCase();
    $('#avatarTxt').textContent = ini; $('#sheetAvatar').textContent = ini;
    $('#sheetName').textContent = S.nama;
    $('#demoBadge').classList.toggle('hidden', !DEMO);
    $('#verTxt').textContent = 'Versi ' + VERSI + (DEMO ? ' · mode demo' : '');
    go(location.hash.slice(1) || 'dashboard');
    // segarkan info meta di belakang layar
    api('meta').then((r) => { S.meta = r.data; store.set('meta', r.data); }).catch(() => {});
  }

  /* =================================================================
     DASHBOARD
     ================================================================= */
  async function loadDashboard(paksa) {
    const body = $('#dashBody');
    if (S.dash) renderDashboard();
    else body.innerHTML = '<div class="skel skel-hero"></div><div style="height:14px"></div><div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div>';
    const basi = Date.now() - S.dashAt > 5 * 60 * 1000;
    if (!paksa && S.dash && !basi) return;
    try {
      const r = await api('dashboard');
      S.dash = r.data; S.dashAt = Date.now();
      store.set('dash', S.dash); store.set('dashAt', S.dashAt);
      if (S.page === 'dashboard') renderDashboard();
      if (paksa) toast('Dashboard diperbarui');
    } catch (e) {
      if (!S.dash) body.innerHTML = empty('error', 'Dashboard belum bisa dimuat', e.message, '<button class="btn btn-primary" id="dashRetry">Coba lagi</button>');
      else toast(e.message);
      const rb = $('#dashRetry'); if (rb) rb.onclick = () => loadDashboard(true);
    }
  }

  function agregat(rows) {
    const t = { ts: 0, as: 0, tu: 0, au: 0, tp: 0, ap: 0 };
    rows.forEach((r) => Object.keys(t).forEach((k) => (t[k] += +r[k] || 0)));
    return t;
  }

  function renderDashboard() {
    const d = S.dash, body = $('#dashBody');
    if (!d || !d.rows.length) {
      body.innerHTML = empty('kosong', 'Belum ada data performance', 'Isi tab "Performance" di spreadsheet, lalu tarik untuk memuat ulang.', '<button class="btn btn-primary" id="dashRetry">Muat ulang</button>');
      $('#dashRetry').onclick = () => loadDashboard(true);
      return;
    }
    if (!S.f.p || d.periodes.indexOf(S.f.p) === -1) S.f.p = d.periodes[d.periodes.length - 1];
    if (S.f.a && d.areas.indexOf(S.f.a) === -1) S.f.a = '';
    const adaDealer = !!(d.dealers && d.dealers.length);
    const opsiDealer = adaDealer ? dealerDi(S.f.a) : [];
    if (S.f.d && opsiDealer.indexOf(S.f.d) === -1) S.f.d = '';
    const rows = d.rows.filter((r) => r.p === S.f.p && cocok(r));
    const lingkup = S.f.d ? S.f.d + dealerArea(S.f.d) : S.f.a || (adaDealer ? 'Semua area & dealer' : 'Semua area');
    const tot = agregat(rows);
    const caps = KPI.map((k) => pct(tot[k.actual], tot[k.target]));
    const rata = caps.length ? caps.reduce((a, b) => a + b, 0) / caps.length : 0;
    const jam = new Date().getHours();
    const sapa = jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam';

    let h = '<div class="hero">' +
      '<div class="hero-top"><div><div class="hero-hi">' + sapa + ', ' + esc((S.nama || '').split(' ')[0]) + ' 👋</div>' +
      '<div class="hero-title">Performance ' + esc(labelPeriode(S.f.p)) + '</div>' +
      '<div class="hero-scope">📍 ' + esc(lingkup) + '</div></div></div>' +
      '<div class="hero-filters' + (adaDealer ? ' tiga' : '') + '">' +
      '<select class="select" id="fPer" aria-label="Periode">' + d.periodes.slice().reverse().map((p) => '<option value="' + esc(p) + '"' + (p === S.f.p ? ' selected' : '') + '>' + esc(labelPeriode(p)) + '</option>').join('') + '</select>' +
      '<select class="select" id="fArea" aria-label="Area"><option value="">Semua area</option>' + d.areas.map((a) => '<option' + (a === S.f.a ? ' selected' : '') + '>' + esc(a) + '</option>').join('') + '</select>' +
      (adaDealer ? '<select class="select" id="fDealer" aria-label="Dealer"><option value="">Semua dealer</option>' +
        opsiDealer.map((x) => '<option' + (x === S.f.d ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select>' : '') +
      (S.f.a || S.f.d ? '<button class="hero-reset" id="fReset">✕ Hapus filter</button>' : '') +
      '</div>' +
      '<div class="hero-overall"><div><div class="small">Rata-rata capaian ' + KPI.length + ' KPI</div><b>' + pctTxt(rata) + '</b></div>' +
      '<div style="margin-left:auto;text-align:right" class="small">' + (rata >= 100 ? '🎯 Target tercapai' : 'Kurang ' + pctTxt(100 - rata) + '<br>menuju target') + '</div></div>' +
      '<div class="updated">Diperbarui ' + ago(d.diperbarui) + ' · <a href="#" id="dashRef" style="color:#fff;font-weight:700">Muat ulang</a></div>' +
      '</div>';

    h += '<div class="kpis">' + KPI.map((k, i) => {
      const a = tot[k.actual], t = tot[k.target], p = caps[i], lv = level(p);
      const r = 32, keliling = 2 * Math.PI * r;
      const warna = lv === 'good' ? '#0F9D58' : lv === 'warn' ? '#E08600' : '#CC0000';
      const selisih = a - t;
      return '<div class="kpi">' +
        '<div class="ring"><svg viewBox="0 0 76 76"><circle class="trk" cx="38" cy="38" r="' + r + '"/>' +
        '<circle class="val" cx="38" cy="38" r="' + r + '" stroke="' + warna + '" stroke-dasharray="' + keliling + '" stroke-dashoffset="' + keliling + '" data-off="' + (keliling * (1 - Math.min(p, 100) / 100)) + '"/></svg>' +
        '<span class="c-' + lv + '">' + Math.round(p) + '%</span></div>' +
        '<div class="kpi-body"><div class="kpi-label">' + esc(k.label) + '</div>' +
        '<div class="kpi-actual">' + fmt(a, k.format, k.format === 'rupiah') + (k.satuan ? ' <small style="font-size:13px;color:#6B6F76;font-weight:600">' + esc(k.satuan) + '</small>' : '') + '</div>' +
        '<div class="kpi-target">Target ' + fmt(t, k.format, k.format === 'rupiah') + '</div>' +
        '<span class="gap ' + lv + '">' + (selisih >= 0 ? '▲ +' : '▼ ') + fmt(selisih, k.format, k.format === 'rupiah') + (selisih >= 0 ? ' di atas target' : ' dari target') + '</span>' +
        '</div></div>';
    }).join('') + '</div>';

    const mode = modeBar();
    h += '<div class="section-title"><h2 id="barsTitle">Capaian per ' + (mode === 'dealer' ? 'Dealer' : 'Area') + '</h2><span>' + esc(labelPeriode(S.f.p)) + '</span></div>' +
      '<div class="card"><div class="seg" id="kpiSeg">' + KPI.map((k) => '<button data-k="' + k.id + '"' + (k.id === S.kpiSel ? ' class="active"' : '') + '>' + esc(k.label) + '</button>').join('') + '</div>' +
      (adaDealer ? '<div class="mode-row"><button class="chip' + (mode === 'area' ? ' active' : '') + '" data-m="area">Per area</button><button class="chip' + (mode === 'dealer' ? ' active' : '') + '" data-m="dealer">Per dealer</button><span class="muted small">Ketuk baris untuk memfilter</span></div>' : '') +
      '<div class="bars" id="areaBars"></div></div>';

    h += '<div class="section-title"><h2>Tren Capaian</h2><span id="trendLbl"></span></div><div class="card trend" id="trend"></div>';
    body.innerHTML = h;

    $('#fPer').onchange = (e) => { S.f.p = e.target.value; renderDashboard(); };
    $('#fArea').onchange = (e) => { setFilter(e.target.value, ''); };
    if ($('#fDealer')) $('#fDealer').onchange = (e) => { setFilter(S.f.a, e.target.value); };
    if ($('#fReset')) $('#fReset').onclick = () => { S.barMode = ''; setFilter('', ''); };
    $$('.mode-row [data-m]').forEach((b) => (b.onclick = () => { S.barMode = b.dataset.m; S.barAll = false; renderDashboard(); }));
    $('#dashRef').onclick = (e) => { e.preventDefault(); loadDashboard(true); };
    $$('#kpiSeg button').forEach((b) => (b.onclick = () => { S.kpiSel = b.dataset.k; $$('#kpiSeg button').forEach((x) => x.classList.toggle('active', x === b)); renderBars(); renderTrend(); }));
    renderBars(); renderTrend();
    requestAnimationFrame(() => setTimeout(() => $$('.ring .val').forEach((c) => (c.style.strokeDashoffset = c.dataset.off)), 60));
  }

  /* ---- filter area & dealer ---- */
  function cocok(r) { return (!S.f.a || r.a === S.f.a) && (!S.f.d || r.d === S.f.d); }
  function dealerDi(area) {
    const set = {};
    S.dash.rows.forEach((r) => { if (r.d && (!area || r.a === area)) set[r.d] = 1; });
    return Object.keys(set).sort((x, y) => x.localeCompare(y, 'id'));
  }
  function dealerArea(nama) {
    const r = S.dash.rows.find((x) => x.d === nama);
    return r ? ' · ' + r.a : '';
  }
  function modeBar() {
    const adaDealer = !!(S.dash.dealers && S.dash.dealers.length);
    if (!adaDealer) return 'area';
    return S.barMode || (S.f.a || S.f.d ? 'dealer' : 'area');
  }
  function setFilter(a, dl) {
    S.f.a = a; S.f.d = dl; S.barAll = false;
    store.set('fa', a); store.set('fd', dl);
    renderDashboard();
  }

  function renderBars() {
    const d = S.dash, k = KPI.find((x) => x.id === S.kpiSel) || KPI[0];
    const mode = modeBar();
    let list;
    if (mode === 'dealer') {
      list = dealerDi(S.f.a).map((nama) => {
        const rs = d.rows.filter((r) => r.p === S.f.p && r.d === nama);
        const t = agregat(rs);
        return { key: nama, area: rs[0] ? rs[0].a : '', act: t[k.actual], tgt: t[k.target], p: pct(t[k.actual], t[k.target]) };
      });
    } else {
      list = d.areas.map((a) => {
        const t = agregat(d.rows.filter((r) => r.p === S.f.p && r.a === a));
        return { key: a, act: t[k.actual], tgt: t[k.target], p: pct(t[k.actual], t[k.target]) };
      });
    }
    list = list.filter((x) => x.tgt > 0 || x.act > 0).sort((x, y) => y.p - x.p);
    const pilih = mode === 'dealer' ? S.f.d : S.f.a;
    const BATAS = 12;
    const tampil = S.barAll ? list : list.slice(0, BATAS);
    const maks = Math.max(110, ...list.map((x) => x.p));
    $('#areaBars').innerHTML = list.length ? tampil.map((x, i) =>
      '<div class="bar-row tap' + (pilih === x.key ? ' sel' : '') + '" data-key="' + esc(x.key) + '"' + (pilih && pilih !== x.key ? ' style="opacity:.45"' : '') + '>' +
      '<div class="bar-head"><span>' + (mode === 'dealer' ? '<b class="rk">' + (i + 1) + '</b>' : '') + esc(x.key) + '</span><span class="c-' + level(x.p) + '">' + pctTxt(x.p) + '</span></div>' +
      '<div class="bar"><i class="' + (x.p >= 100 ? 'good' : '') + '" data-w="' + (x.p / maks * 100) + '"></i><span class="mark" style="left:' + (100 / maks * 100) + '%"></span></div>' +
      '<div class="bar-sub">' + fmt(x.act, k.format, true) + ' dari target ' + fmt(x.tgt, k.format, true) + (mode === 'dealer' && !S.f.a && x.area ? ' · ' + esc(x.area) : '') + '</div></div>'
    ).join('') + (list.length > BATAS ? '<button class="btn btn-ghost btn-block" id="barMore">' + (S.barAll ? 'Tampilkan lebih sedikit ▴' : 'Lihat semua ' + list.length + ' ' + (mode === 'dealer' ? 'dealer' : 'area') + ' ▾') + '</button>' : '')
      : '<p class="muted center">Tidak ada data untuk periode ini.</p>';
    $$('#areaBars .bar-row').forEach((el) => (el.onclick = () => {
      const key = el.dataset.key;
      if (mode === 'dealer') setFilter(S.f.a, S.f.d === key ? '' : key);
      else setFilter(S.f.a === key ? '' : key, '');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }));
    const bm = $('#barMore'); if (bm) bm.onclick = () => { S.barAll = !S.barAll; renderBars(); };
    requestAnimationFrame(() => setTimeout(() => $$('#areaBars i').forEach((i) => (i.style.width = i.dataset.w + '%')), 40));
  }

  function renderTrend() {
    const d = S.dash, k = KPI.find((x) => x.id === S.kpiSel) || KPI[0];
    const per = d.periodes.slice(-6);
    const pts = per.map((p) => { const t = agregat(d.rows.filter((r) => r.p === p && cocok(r))); return pct(t[k.actual], t[k.target]); });
    $('#trendLbl').textContent = k.label + ' · ' + (S.f.d || S.f.a || 'semua');
    if (per.length < 2) { $('#trend').innerHTML = '<p class="muted center small">Tren muncul setelah ada minimal 2 periode data.</p>'; return; }
    const W = 320, H = 150, pad = 18;
    const lo = Math.min(80, ...pts) - 5, hi = Math.max(110, ...pts) + 5;
    const x = (i) => pad + i * (W - pad * 2) / (per.length - 1);
    const y = (v) => H - pad - (v - lo) / (hi - lo) * (H - pad * 2);
    const line = pts.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
    const area = line + ' L' + x(pts.length - 1) + ' ' + (H - pad) + ' L' + x(0) + ' ' + (H - pad) + ' Z';
    $('#trend').innerHTML =
      '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Tren capaian">' +
      '<defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CC0000" stop-opacity=".22"/><stop offset="1" stop-color="#CC0000" stop-opacity="0"/></linearGradient></defs>' +
      '<line x1="' + pad + '" x2="' + (W - pad) + '" y1="' + y(100) + '" y2="' + y(100) + '" stroke="#16080A" stroke-opacity=".25" stroke-dasharray="4 4"/>' +
      '<text x="' + pad + '" y="' + (y(100) + 13) + '" font-size="9" fill="#6B6F76">target 100%</text>' +
      '<path d="' + area + '" fill="url(#tg)"/>' +
      '<path d="' + line + '" fill="none" stroke="#CC0000" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' +
      pts.map((v, i) => '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="4" fill="#fff" stroke="#CC0000" stroke-width="2.5" vector-effect="non-scaling-stroke"/>' +
        '<text x="' + x(i) + '" y="' + (y(v) - 9) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#1C1C1E">' + Math.round(v) + '%</text>').join('') +
      '</svg><div class="lbls">' + per.map((p) => '<span>' + esc(labelPeriode(p, true)) + '</span>').join('') + '</div>';
  }

  /* =================================================================
     PENCARIAN
     ================================================================= */
  let cariSiap = false, debounce;
  function initCari() {
    if (!cariSiap) {
      cariSiap = true;
      const q = $('#q');
      q.addEventListener('input', () => {
        $('#qClear').classList.toggle('hidden', !q.value);
        clearTimeout(debounce);
        debounce = setTimeout(() => cari(q.value), 450);
      });
      $('#searchForm').addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(debounce); cari(q.value, true); q.blur(); });
      $('#qClear').onclick = () => { q.value = ''; $('#qClear').classList.add('hidden'); cari(''); q.focus(); };
    }
    renderDeptChips();
    if (!S.q) renderCariAwal();
  }
  function renderDeptChips() {
    const depts = (S.meta && S.meta.depts) || [];
    $('#deptChips').innerHTML = ['', ...depts].map((d) => '<button class="chip' + (d === S.dept ? ' active' : '') + '" data-d="' + esc(d) + '">' + (d ? esc(d) : 'Semua departemen') + '</button>').join('');
    $$('#deptChips .chip').forEach((c) => (c.onclick = () => { S.dept = c.dataset.d; renderDeptChips(); if (S.q) cari(S.q, true); }));
  }
  function renderCariAwal() {
    const recent = store.get('recent', []);
    $('#searchBody').innerHTML =
      (recent.length ? '<div class="section-title"><h2>Pencarian terakhir</h2><span><a href="#" id="clrRecent" style="color:#CC0000">Hapus</a></span></div><div class="recent">' +
        recent.map((r) => '<button class="chip" data-q="' + esc(r) + '">🕘 ' + esc(r) + '</button>').join('') + '</div>' : '') +
      empty('cari', 'Cari data atau tanya apa saja', 'Ketik kata kunci (misal "vario bogor") untuk mencari, atau tulis pertanyaan lalu tekan Enter — AI akan menjawab dari data internal perusahaan.') +
      '<div class="section-title"><h2>Coba tanyakan</h2></div><div class="recent">' +
      CONTOH.map((c) => '<button class="chip" data-q="' + esc(c) + '">✨ ' + esc(c) + '</button>').join('') + '</div>';
    $$('#searchBody [data-q]').forEach((b) => (b.onclick = () => { $('#q').value = b.dataset.q; $('#qClear').classList.remove('hidden'); cari(b.dataset.q, true); }));
    const cr = $('#clrRecent'); if (cr) cr.onclick = (e) => { e.preventDefault(); store.del('recent'); renderCariAwal(); };
  }
  function simpanRecent(q) {
    const r = store.get('recent', []).filter((x) => x.toLowerCase() !== q.toLowerCase());
    r.unshift(q); store.set('recent', r.slice(0, 8));
  }
  function highlight(text, kata) {
    let h = esc(text);
    kata.forEach((k) => {
      if (k.length < 2) return;
      const re = new RegExp('(' + esc(k).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi');
      h = h.replace(re, '<mark>$1</mark>');
    });
    return h;
  }

  const CONTOH = ['Dealer mana capaian sales terendah bulan ini?', 'Berapa total actual sales Desember?', 'Bandingkan unit entry Banjarmasin dan Banjarbaru'];
  const POLA_TANYA = /\?\s*$|^(apa|apakah|berapa|siapa|mana|dimana|kapan|bagaimana|gimana|kenapa|mengapa|bandingkan|jelaskan|rangkum|ringkas|tolong|analisa|analisis|tampilkan|sebutkan)\b/i;
  const isTanya = (q) => POLA_TANYA.test(q) || q.trim().split(/\s+/).length >= 5;
  const aiAktif = () => DEMO || !!(S.meta && S.meta.aiAktif);

  async function cari(q, simpan) {
    q = String(q || '').trim();
    const tanyaAI = simpan === true && aiAktif() && isTanya(q);
    S.q = q;
    if (S.searchCtl) S.searchCtl.abort();
    if (q.length < 2) { if (!q) renderCariAwal(); return; }
    const ctl = (S.searchCtl = new AbortController());
    const body = $('#searchBody');
    body.innerHTML = '<div class="result-meta"><span class="loading-row" style="padding:0"><div class="spinner red"></div> Mencari…</span></div>' +
      '<div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div>';
    const t0 = performance.now();
    try {
      const r = await api('search', { q: q, dept: S.dept }, { signal: ctl.signal, timeout: 15000 });
      if (ctl.signal.aborted || S.q !== q) return;
      if (simpan !== false) simpanRecent(q);
      renderHasil(q, r.data, (performance.now() - t0) / 1000, tanyaAI);
      if (tanyaAI) analisaCari(q);
    } catch (e) {
      if (e.name === 'AbortError') return;
      body.innerHTML = empty('error', 'Pencarian gagal', e.message, '<button class="btn btn-primary" id="cRetry">Coba lagi</button>');
      $('#cRetry').onclick = () => cari(q, true);
    }
  }

  /* Angka dari teks: "1.234.567", "Rp 1.234", "12,5", "1,234" */
  function angka(x) {
    let t = String(x || '').replace(/[^\d,.\-]/g, '');
    if (!t) return NaN;
    if (t.indexOf(',') > -1 && t.indexOf('.') > -1) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    else if (/^-?\d{1,3}(,\d{3})+$/.test(t)) t = t.replace(/,/g, '');
    else t = t.replace(',', '.');
    return parseFloat(t);
  }
  /* Kolom berpasangan "Target X" + "Actual X" -> capaian X (sama seperti dashboard) */
  function capaianBaris(kolom, data) {
    const out = [];
    kolom.forEach((k, i) => {
      const m = /^target\s+(.+)$/i.exec(k.trim());
      if (!m) return;
      const j = kolom.findIndex((x) => x.trim().toLowerCase() === ('actual ' + m[1]).toLowerCase());
      if (j < 0) return;
      const t = angka(data[i]), a = angka(data[j]);
      if (!(t > 0) || isNaN(a)) return;
      out.push({ nama: m[1], p: a / t * 100 });
    });
    return out;
  }

  function renderHasil(q, d, detik, tanyaAI) {
    const body = $('#searchBody');
    const kata = q.toLowerCase().split(/\s+/).filter(Boolean);
    const aiOn = aiAktif();
    let h = '';
    if (d.masalah && d.masalah.length) h += '<div class="warnbox">⚠️ Sebagian sumber tidak terbaca: ' + esc(d.masalah.join('; ')) + '</div>';
    if (!d.total) {
      body.innerHTML = h + '<div id="aiCariBox"></div>' + (tanyaAI ? '' : empty('kosong', 'Tidak ditemukan', 'Tidak ada data yang cocok dengan "' + q + '". Coba kata yang lebih umum, periksa ejaan, atau pilih "Semua departemen".' + (aiOn ? ' Bisa juga minta AI membaca seluruh data.' : ''),
        aiOn ? '<button class="btn btn-primary" id="aiCari">✨ Tanya AI</button>' : ''));
      const ab0 = $('#aiCari'); if (ab0) ab0.onclick = () => analisaCari(q);
      return;
    }
    h += '<div class="result-meta"><span><b style="color:#1C1C1E">' + nf.format(d.total) + '</b> ' + (d.longgar ? 'data mendekati' : 'hasil') + ' · ' + detik.toFixed(1).replace('.', ',') + ' detik</span>' +
      (aiOn && !tanyaAI ? '<button class="chip" id="aiCari" style="border-color:#CC0000;color:#CC0000">✨ Tanya AI</button>' : '') + '</div>' +
      '<div id="aiCariBox"></div>' +
      (d.longgar ? '<p class="muted small" style="margin:-4px 4px 10px">Tidak ada yang cocok persis, ini data yang paling mendekati.</p>' : '');
    h += d.hasil.map((x, i) => {
      const pas = x.kolom.map((k, j) => ({ k: k, v: x.data[j] })).filter((o) => o.v !== '');
      const judul = pas.slice(0, 2).map((o) => o.v).join(' · ');
      const ringkas = pas.slice(2, 6);
      const sisa = pas.length - 6;
      return '<article class="result" data-i="' + i + '" style="animation-delay:' + Math.min(i, 10) * 30 + 'ms">' +
        '<div class="result-top"><span class="tag">' + esc(x.dept) + '</span><span class="tag dark">' + esc(x.tab) + ' · baris ' + x.baris + '</span></div>' +
        '<div class="result-title">' + highlight(judul, kata) + '</div>' +
        (() => { const cp = capaianBaris(x.kolom, x.data); return cp.length ? '<div class="cap-row">' + cp.map((c) => '<span class="cap ' + level(c.p) + '">' + esc(c.nama) + ' ' + pctTxt(c.p) + '</span>').join('') + '</div>' : ''; })() +
        '<dl class="kv">' + ringkas.map((o) => '<dt>' + esc(o.k) + '</dt><dd>' + highlight(o.v, kata) + '</dd>').join('') + '</dl>' +
        (sisa > 0 ? '<div class="more">Lihat ' + sisa + ' kolom lainnya ▾</div>' : '') +
        '</article>';
    }).join('');
    if (d.total > d.hasil.length) h += '<p class="muted center small">Menampilkan ' + d.hasil.length + ' teratas dari ' + nf.format(d.total) + '. Tambahkan kata kunci agar lebih tepat.</p>';
    h += '<p class="muted center small">Data diperbarui ' + ago(d.diperbarui) + '</p>';
    body.innerHTML = h;

    $$('#searchBody .result').forEach((el) => (el.onclick = () => {
      const x = d.hasil[+el.dataset.i];
      const pas = x.kolom.map((k, j) => ({ k: k, v: x.data[j] })).filter((o) => o.v !== '');
      const dl = el.querySelector('.kv'), more = el.querySelector('.more');
      if (!more) return;
      const buka = more.dataset.open !== '1';
      dl.innerHTML = (buka ? pas : pas.slice(2, 6)).map((o) => '<dt>' + esc(o.k) + '</dt><dd>' + highlight(o.v, kata) + '</dd>').join('');
      more.dataset.open = buka ? '1' : '0';
      more.textContent = buka ? 'Tutup ▴' : 'Lihat ' + (pas.length - 6) + ' kolom lainnya ▾';
    }));
    const ab = $('#aiCari');
    if (ab) ab.onclick = () => analisaCari(q);
  }

  async function analisaCari(q) {
    const box = $('#aiCariBox');
    if (!box) return;
    const ab = $('#aiCari'); if (ab) ab.remove();
    box.innerHTML = '<div class="ai-card ai-inline"><div class="ai-head"><div class="ai-dot">✨</div>Jawaban AI</div><div class="ai-text"><div class="loading-row" style="color:#fff;justify-content:flex-start;padding:8px 0"><div class="spinner"></div> AI sedang membaca data internal…</div></div></div>';
    try {
      const r = await api('ai', { mode: 'search', q: q }, { timeout: 60000 });
      if (S.q !== q) return;
      const d = r.data;
      box.innerHTML = '<div class="ai-card ai-inline"><div class="ai-head"><div class="ai-dot">✨</div><div>Jawaban AI<div class="small" style="font-weight:500;opacity:.75">' +
        (d.sumber && d.sumber.length ? 'Dari ' + d.sumber.length + ' tabel internal · ' + nf.format(d.baris || 0) + ' baris dibaca' : 'Dari data internal') + '</div></div></div>' +
        '<div class="ai-text">' + md(d.teks) + '</div>' +
        (d.sumber && d.sumber.length ? '<div class="ai-src">' + d.sumber.map((x) => '<span>' + esc(x) + '</span>').join('') + '</div>' : '') +
        '<div class="ai-note">Jawaban AI bisa keliru — cek kembali angka penting di hasil pencarian di bawah.</div></div>';
    } catch (e) {
      box.innerHTML = '<div class="warnbox">AI belum bisa menjawab: ' + esc(e.message) + '</div>';
    }
  }

  /* =================================================================
     BERITA
     ================================================================= */
  const KATEGORI = [['semua', 'Semua'], ['ekonomi', 'Ekonomi'], ['otomotif', 'Otomotif'], ['event', 'Event'], ['infrastruktur', 'Infrastruktur'], ['cuaca', 'Cuaca & Bencana']];
  let newsSiap = false;
  function loadNews(paksa) {
    const areas = (S.meta && S.meta.areas && S.meta.areas.length) ? S.meta.areas : [(S.meta && S.meta.areaDefault) || 'Indonesia'];
    if (!S.area || areas.indexOf(S.area) === -1) S.area = (S.meta && areas.indexOf(S.meta.areaDefault) > -1) ? S.meta.areaDefault : areas[0];
    if (!newsSiap) {
      newsSiap = true;
      $('#areaSel').onchange = (e) => { S.area = e.target.value; store.set('area', S.area); loadNews(); };
    }
    $('#areaSel').innerHTML = areas.map((a) => '<option' + (a === S.area ? ' selected' : '') + '>' + esc(a) + '</option>').join('');
    $('#newsChips').innerHTML = KATEGORI.map((k) => '<button class="chip' + (k[0] === S.kat ? ' active' : '') + '" data-k="' + k[0] + '">' + k[1] + '</button>').join('');
    $$('#newsChips .chip').forEach((c) => (c.onclick = () => { S.kat = c.dataset.k; loadNews(); }));
    fetchNews(paksa);
  }
  async function fetchNews(paksa) {
    const key = S.area + '|' + S.kat, body = $('#newsBody');
    const c = S.news[key];
    if (c && !paksa && Date.now() - c.at < 10 * 60 * 1000) return renderNews(c.data);
    body.innerHTML = '<div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div>';
    try {
      const r = await api('news', { area: S.area, kategori: S.kat }, { timeout: 20000 });
      S.news[key] = { at: Date.now(), data: r.data };
      if (S.area + '|' + S.kat === key) renderNews(r.data);
    } catch (e) {
      body.innerHTML = empty('error', 'Berita belum bisa dimuat', e.message, '<button class="btn btn-primary" id="nRetry">Coba lagi</button>');
      $('#nRetry').onclick = () => fetchNews(true);
    }
  }
  function renderNews(d) {
    const body = $('#newsBody');
    if (!d.items.length) {
      body.innerHTML = empty('kosong', 'Belum ada berita', 'Tidak ada berita ' + (S.kat === 'semua' ? '' : 'kategori ini ') + 'di ' + S.area + ' dalam 7 hari terakhir. Coba kategori "Semua" atau area lain.');
      return;
    }
    body.innerHTML = '<div class="result-meta"><span>' + d.items.length + ' berita · 7 hari terakhir</span><span>Sumber: Google News</span></div>' +
      d.items.map((n, i) => '<a class="news" href="' + esc(n.link) + '" target="_blank" rel="noopener noreferrer" style="animation-delay:' + Math.min(i, 10) * 30 + 'ms">' +
        '<div class="news-n">' + (i + 1) + '</div><div><h3>' + esc(n.judul) + '</h3><div class="src">' + esc(n.sumber || 'Berita') + (n.waktu ? ' · ' + ago(n.waktu) : '') + '</div></div></a>').join('');
  }

  /* =================================================================
     INSIGHT
     ================================================================= */
  async function loadInsight(paksa) {
    const body = $('#insightBody');
    if (S.insight && !paksa) return renderInsight();
    body.innerHTML = '<div class="skel" style="height:170px;border-radius:22px"></div><div style="height:14px"></div><div class="skel skel-card"></div><div class="skel skel-card"></div>';
    try {
      const r = await api('insight');
      S.insight = r.data;
      if (S.page === 'insight') renderInsight();
    } catch (e) {
      body.innerHTML = empty('error', 'Insight belum bisa dimuat', e.message, '<button class="btn btn-primary" id="iRetry">Coba lagi</button>');
      $('#iRetry').onclick = () => loadInsight(true);
    }
  }
  function rankList(list) {
    if (!list || !list.length) return '<p class="muted small">Belum ada data.</p>';
    const maks = list[0].jumlah || 1;
    return '<div class="list-rank">' + list.map((x, i) => '<div class="rank"><div class="no">' + (i + 1) + '</div><div class="nm">' + esc(x.nama) + '</div><div class="pc">' + pctTxt(x.persen) + '</div>' +
      '<div class="bar"><i data-w="' + (x.jumlah / maks * 100) + '"></i></div></div>').join('') + '</div>';
  }
  function renderInsight() {
    const d = S.insight, body = $('#insightBody');
    const aiOn = DEMO || (S.meta && S.meta.aiAktif);
    let h = '<div class="ai-card"><div class="ai-head"><div class="ai-dot">✨</div><div>Analisa AI<div class="small" style="font-weight:500;opacity:.75">' +
      (S.ai ? 'Dibuat ' + ago(S.ai.waktu) : 'Ringkasan kinerja, peluang & rekomendasi') + '</div></div></div>' +
      '<div class="ai-text" id="aiText">' + (S.ai ? md(S.ai.teks) : (aiOn ? '<p>Tekan tombol di bawah untuk meminta AI merangkum performance, profil pembeli, event, dan berita terkini menjadi saran yang siap disampaikan ke atasan.</p>' : '<p>Fitur AI belum diaktifkan admin (kunci API Gemini belum diisi).</p>')) + '</div>' +
      (aiOn ? '<button class="btn" id="aiBtn">' + (S.ai ? '🔄 Perbarui analisa' : '✨ Buat analisa AI') + '</button>' : '') + '</div>';

    if (d.catatan && d.catatan.length) h += '<div class="warnbox">⚠️ ' + esc(d.catatan.join(' · ')) + '</div>';

    h += '<div class="section-title"><h2>Pekerjaan Pembeli Terbanyak</h2><span>' + nf.format(d.jumlahData) + ' unit' + (d.rentangHari ? ' · ' + d.rentangHari + ' hari' : '') + '</span></div>' +
      '<div class="card">' + rankList(d.pekerjaan) + '</div>';

    h += '<div class="section-title"><h2>Terlaris</h2><span>' + (d.rentangHari ? d.rentangHari + ' hari terakhir' : 'semua data') + '</span></div><div class="grid2">' +
      '<div class="mini"><h4>Tipe motor</h4>' + (d.tipe.slice(0, 5).map((x) => '<div class="it"><span>' + esc(x.nama) + '</span><b>' + pctTxt(x.persen) + '</b></div>').join('') || '<p class="muted small">-</p>') + '</div>' +
      '<div class="mini"><h4>Area</h4>' + (d.area.slice(0, 5).map((x) => '<div class="it"><span>' + esc(x.nama) + '</span><b>' + nf.format(x.jumlah) + '</b></div>').join('') || '<p class="muted small">-</p>') + '</div></div>';

    h += '<div class="section-title"><h2>Event Mendatang</h2><span>Potensi penjualan</span></div><div class="card">' +
      (d.event.length ? d.event.map((e) => {
        const t = new Date(e.tanggal + 'T00:00:00');
        return '<div class="event"><div class="date-box"><b>' + t.getDate() + '</b><span>' + BULAN[t.getMonth()] + '</span></div>' +
          '<div style="flex:1;min-width:0"><div style="font-weight:700">' + esc(e.nama) + '</div><div class="small muted">' + esc(e.area) + (e.ket ? ' · ' + esc(e.ket) : '') + '</div></div>' +
          (e.potensi ? '<span class="pill' + (/tinggi/i.test(e.potensi) ? ' hot' : '') + '">' + esc(e.potensi) + '</span>' : '') + '</div>';
      }).join('') : '<p class="muted small center">Belum ada event terjadwal. Tambahkan di tab "Event".</p>') + '</div>';

    if (d.perhatian.length) {
      h += '<div class="section-title"><h2>Capaian Sales per ' + (d.per === 'dealer' ? 'Dealer' : 'Area') + '</h2><span>' + esc(labelPeriode(d.periode)) + '</span></div><div class="grid2">' +
        '<div class="mini"><h4>⚠️ Perlu perhatian</h4>' + d.perhatian.map((x) => '<div class="it"><span>' + esc(x.area) + '</span><b class="c-' + level(x.capaian) + '">' + pctTxt(x.capaian) + '</b></div>').join('') + '</div>' +
        '<div class="mini"><h4>🏆 Terbaik</h4>' + d.terbaik.map((x) => '<div class="it"><span>' + esc(x.area) + '</span><b class="c-' + level(x.capaian) + '">' + pctTxt(x.capaian) + '</b></div>').join('') + '</div></div>';
    }
    body.innerHTML = h;
    requestAnimationFrame(() => setTimeout(() => $$('#insightBody .bar i').forEach((i) => (i.style.width = i.dataset.w + '%')), 40));
    const b = $('#aiBtn');
    if (b) b.onclick = buatAI;
  }
  async function buatAI() {
    const b = $('#aiBtn');
    b.disabled = true;
    b.innerHTML = '<div class="spinner red"></div> AI sedang menganalisa…';
    $('#aiText').style.opacity = '.5';
    try {
      const r = await api('ai', { mode: 'insight', segarkan: !!S.ai }, { timeout: 60000 });
      S.ai = r.data; store.set('ai', S.ai);
      renderInsight();
      toast('Analisa AI siap');
    } catch (e) {
      toast(e.message);
      b.disabled = false;
      b.innerHTML = 'Coba lagi';
      $('#aiText').style.opacity = '1';
    }
  }

  /* =================================================================
     MENU AKUN, PASANG APLIKASI, OFFLINE
     ================================================================= */
  function openSheet() { $('#sheet').classList.remove('hidden'); }
  function closeSheet() { $('#sheet').classList.add('hidden'); }
  $('#avatarBtn').onclick = openSheet;
  $$('#sheet [data-close]').forEach((el) => (el.onclick = closeSheet));
  $('#logoutBtn').onclick = () => { if (confirm('Keluar dari aplikasi?')) logout(); };
  $('#refreshBtn').onclick = () => {
    closeSheet();
    S.dashAt = 0; S.insight = null; S.news = {};
    toast('Memuat ulang data…');
    go(S.page);
    if (S.page !== 'dashboard') loadDashboard(true);
  };

  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('#installBtn').classList.remove('hidden'); });
  $('#installBtn').onclick = async () => {
    if (!installEvt) return;
    installEvt.prompt();
    await installEvt.userChoice;
    installEvt = null; $('#installBtn').classList.add('hidden'); closeSheet();
  };
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (isIOS && !standalone) $('#iosTip').classList.remove('hidden');
  $('#iosTip').onclick = () => alert('Cara pasang di iPhone:\n\n1. Buka aplikasi ini di Safari\n2. Tekan tombol Bagikan (kotak dengan panah ke atas)\n3. Pilih "Tambah ke Layar Utama"\n4. Tekan "Tambah"');

  function cekOnline() { $('#offline').classList.toggle('hidden', navigator.onLine); }
  window.addEventListener('online', cekOnline);
  window.addEventListener('offline', cekOnline);
  cekOnline();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  /* =================================================================
     MODE DEMO — data contoh, dipakai bila API_URL di config.js kosong
     ================================================================= */
  const Demo = (function () {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const AREAS = ['Kabupaten Bogor', 'Kota Bandung', 'Kabupaten Bekasi', 'Jakarta Selatan'];
    const TIPE = ['BeAT', 'Vario 125', 'Vario 160', 'Scoopy', 'PCX 160', 'CBR150R', 'Revo', 'ADV 160'];
    const PEK = ['Karyawan Swasta', 'Wiraswasta', 'Pelajar/Mahasiswa', 'PNS', 'Ibu Rumah Tangga', 'Buruh Pabrik', 'Ojek Online'];
    const now = new Date();
    const periodes = [];
    for (let m = 5; m >= 0; m--) { const d = new Date(now.getFullYear(), now.getMonth() - m, 1); periodes.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')); }
    const DEALER = {
      'Kabupaten Bogor': ['Dealer Cibinong', 'Dealer Citeureup', 'Dealer Ciawi'],
      'Kota Bandung': ['Dealer Dago', 'Dealer Buah Batu'],
      'Kabupaten Bekasi': ['Dealer Cikarang', 'Dealer Tambun', 'Dealer Cibitung'],
      'Jakarta Selatan': ['Dealer Kemang', 'Dealer Pasar Minggu']
    };
    const rows = [];
    periodes.forEach((p, pi) => AREAS.forEach((a) => DEALER[a].forEach((dl) => {
      const ts = 100 + Math.round(rnd() * 80), tu = 300 + Math.round(rnd() * 120), tp = 12e7 + Math.round(rnd() * 5e7);
      const f = 0.82 + pi * 0.025 + rnd() * 0.18;
      rows.push({ p: p, a: a, d: dl, ts: ts, as: Math.round(ts * f), tu: tu, au: Math.round(tu * (0.86 + rnd() * 0.25)), tp: tp, ap: Math.round(tp * (0.8 + rnd() * 0.3)) });
    })));
    const penjualan = [];
    for (let i = 0; i < 160; i++) {
      const d = new Date(now); d.setDate(d.getDate() - Math.floor(rnd() * 85));
      penjualan.push([d.toISOString().slice(0, 10), AREAS[i % 4], pick(TIPE), PEK[Math.floor(Math.pow(rnd(), 1.7) * PEK.length)], String(1 + Math.floor(rnd() * 3)), 'SPK-' + (24000 + i)]);
    }
    const stok = [];
    TIPE.forEach((t) => AREAS.forEach((a, j) => stok.push([t, ['Hitam', 'Merah', 'Putih', 'Biru'][(j + t.length) % 4], 'Dealer ' + a.replace(/Kabupaten |Kota /, ''), String(Math.floor(rnd() * 40)), String(Math.floor(rnd() * 12)) + ' unit'])));
    const promo = [
      ['Cashback Akhir Tahun', 'Vario 160', 'Rp 1.500.000', 'Semua area', 'Desember'],
      ['DP Ringan 1 Juta', 'BeAT', 'DP mulai Rp 1.000.000', 'Kabupaten Bogor', 'Desember'],
      ['Gratis Servis 1 Tahun', 'Scoopy', 'Gratis jasa servis', 'Kota Bandung', 'Nov–Des'],
      ['Tukar Tambah', 'PCX 160', 'Potongan s.d. Rp 2.000.000', 'Jakarta Selatan', 'Desember']
    ];
    const tabel = [
      { dept: 'Sales', tab: 'Penjualan', header: ['Tanggal', 'Area', 'Tipe Motor', 'Pekerjaan', 'Jumlah', 'No. SPK'], rows: penjualan },
      { dept: 'Gudang', tab: 'Stok Unit', header: ['Tipe Motor', 'Warna', 'Dealer', 'Stok', 'Dalam Pengiriman'], rows: stok },
      { dept: 'Marketing', tab: 'Program Promo', header: ['Program', 'Tipe Motor', 'Benefit', 'Area', 'Periode'], rows: promo },
      { dept: 'Performance', tab: 'Performance', header: ['Periode', 'Area', 'Nama Dealer', 'Target Sales', 'Actual Sales', 'Target Unit Entry', 'Actual Unit Entry', 'Target Sales Part', 'Actual Sales Part'],
        rows: rows.map((r) => [r.p, r.a, r.d, nf.format(r.ts), nf.format(r.as), nf.format(r.tu), nf.format(r.au), nf.format(r.tp), nf.format(r.ap)]) }
    ];
    const delay = (ms) => new Promise((r) => setTimeout(r, ms));

    function search(q, dept, longgar) {
      const qn = q.toLowerCase();
      const UMUM = ['yang','di','ke','dari','dan','apa','apakah','berapa','siapa','mana','bagaimana','untuk','ini','itu','bulan','paling','tolong'];
      const kata = longgar ? qn.replace(/[?!.,]/g, ' ').split(/\s+/).filter((k) => k.length > 1 && UMUM.indexOf(k) < 0) : qn.split(/\s+/).filter(Boolean);
      const hit = [];
      tabel.forEach((t) => {
        if (dept && t.dept !== dept) return;
        const meta = (t.dept + ' ' + t.tab + ' ' + t.header.join(' ')).toLowerCase();
        t.rows.forEach((row, ri) => {
          const g0 = row.join(' | ').toLowerCase();
          if (!kata.some((k) => g0.indexOf(k) > -1)) return;
          const g = g0 + ' | ' + meta;
          if (longgar ? !kata.some((k) => g.indexOf(k) > -1) : !kata.every((k) => g.indexOf(k) > -1)) return;
          let s = g.indexOf(qn) > -1 ? 3 : 0;
          row.forEach((c) => { c = c.toLowerCase(); kata.forEach((k) => { s += c === k ? 6 : c.indexOf(k) === 0 ? 3 : c.indexOf(k) > -1 ? 1 : 0; }); });
          hit.push({ s: s, dept: t.dept, tab: t.tab, baris: ri + 2, kolom: t.header, data: row });
        });
      });
      hit.sort((a, b) => b.s - a.s || b.baris - a.baris);
      if (!hit.length && !longgar) { const l = search(q, dept, true); l.longgar = l.total > 0; return l; }
      return { total: hit.length, hasil: hit.slice(0, 60), diperbarui: new Date(Date.now() - 4 * 60000).toISOString(), masalah: [] };
    }
    function insight() {
      const cnt = (i) => { const o = {}; let tot = 0; penjualan.forEach((r) => { const n = +r[4]; o[r[i]] = (o[r[i]] || 0) + n; tot += n; }); return { o: o, tot: tot }; };
      const top = (c, n) => Object.keys(c.o).map((k) => ({ nama: k, jumlah: c.o[k], persen: Math.round(c.o[k] / c.tot * 1000) / 10 })).sort((a, b) => b.jumlah - a.jumlah).slice(0, n);
      const p = periodes[periodes.length - 1];
      const list = rows.filter((r) => r.p === p).map((r) => ({ area: r.d, capaian: Math.round(r.as / r.ts * 1000) / 10 })).sort((a, b) => a.capaian - b.capaian);
      const tgl = (h) => { const d = new Date(); d.setDate(d.getDate() + h); return d.toISOString().slice(0, 10); };
      return {
        pekerjaan: top(cnt(3), 6), tipe: top(cnt(2), 6), area: top(cnt(1), 5), jumlahData: cnt(3).tot, rentangHari: 90,
        event: [
          { tanggal: tgl(6), area: 'Kabupaten Bogor', nama: 'Bazar UMKM Cibinong', ket: 'Pameran 3 hari', potensi: 'Tinggi' },
          { tanggal: tgl(13), area: 'Kota Bandung', nama: 'Car Free Day Dago', ket: 'Booth test ride', potensi: 'Sedang' },
          { tanggal: tgl(24), area: 'Kabupaten Bekasi', nama: 'Job Fair Kawasan Industri', ket: 'Ribuan pekerja pabrik', potensi: 'Tinggi' }
        ],
        perhatian: list.slice(0, 3), terbaik: list.slice(-3).reverse(), periode: p, per: 'dealer', catatan: []
      };
    }
    function news(area, kat) {
      const nm = area.replace(/^(Kabupaten|Kota)\s+/, '');
      const judul = [
        'Pemkab ' + nm + ' umumkan perbaikan jalan utama rampung bulan ini',
        'Pameran otomotif digelar di pusat perbelanjaan ' + nm + ' akhir pekan',
        'UMKM ' + nm + ' catat kenaikan omzet jelang libur akhir tahun',
        'Pabrik baru di ' + nm + ' buka 2.000 lowongan kerja',
        'Festival kuliner ' + nm + ' diprediksi sedot puluhan ribu pengunjung',
        'BMKG: potensi hujan lebat di wilayah ' + nm + ' sepekan ke depan',
        'Harga kebutuhan pokok di pasar ' + nm + ' relatif stabil'
      ];
      const items = judul.filter((_, i) => kat === 'semua' || ({ ekonomi: [2, 3, 6], otomotif: [1], event: [1, 4], infrastruktur: [0, 3], cuaca: [5] }[kat] || []).indexOf(i) > -1)
        .map((j, i) => ({ judul: '[Contoh] ' + j, link: 'https://news.google.com/search?q=' + encodeURIComponent(nm) + '&hl=id&gl=ID&ceid=ID:id', sumber: 'Sumber contoh', waktu: new Date(Date.now() - (i * 5 + 1) * 3600e3).toISOString() }));
      return { area: area, kategori: kat, items: items };
    }
    function ai(mode, q) {
      if (mode === 'search') {
        const r = search(q, '');
        if (/sales|dealer|capaian/i.test(q)) {
          const p = periodes[periodes.length - 1];
          const ls = rows.filter((x) => x.p === p).map((x) => ({ d: x.d, c: Math.round(x.as / x.ts * 1000) / 10, a: x.as, t: x.ts })).sort((a, b) => a.c - b.c);
          return { teks: 'Capaian sales terendah bulan ini ada di **' + ls[0].d + '** (' + ls[0].c + '%: ' + ls[0].a + ' dari target ' + ls[0].t + ' unit).\n- Terendah kedua: ' + ls[1].d + ' (' + ls[1].c + '%)\n- Tertinggi: ' + ls[ls.length - 1].d + ' (' + ls[ls.length - 1].c + '%)\nSumber: Sales / Performance\nSaran: (contoh mode demo) fokuskan program penjualan ke ' + ls[0].d + '.', sumber: ['Sales / Performance'], baris: ls.length, waktu: new Date().toISOString() };
        }
        return { teks: '- Ditemukan **' + r.total + ' baris** yang cocok dengan "' + q + '".\n- Sebagian besar berasal dari departemen **' + (r.hasil[0] ? r.hasil[0].dept : '-') + '**.\n- (Mode demo) Pada aplikasi asli, AI Gemini akan merangkum angka kunci dan pola dari hasil ini.\nSaran: tambahkan nama area pada kata kunci untuk hasil yang lebih spesifik.', waktu: new Date().toISOString() };
      }
      const ins = insight();
      return { teks: '**Ringkasan Kinerja**\n- Capaian sales tertinggi di **' + ins.terbaik[0].area + '** (' + ins.terbaik[0].capaian + '%), terendah di **' + ins.perhatian[0].area + '** (' + ins.perhatian[0].capaian + '%).\n- Pembeli didominasi **' + ins.pekerjaan[0].nama + '** (' + ins.pekerjaan[0].persen + '%).\n\n**Peluang dari Berita & Event**\n- Job Fair Kawasan Industri Bekasi: sasaran tepat untuk segmen pekerja pabrik — siapkan program DP ringan.\n- Bazar UMKM Cibinong: buka booth test ride ' + ins.tipe[0].nama + '.\n\n**Rekomendasi Aksi**\n- Fokuskan tim sales tambahan ke ' + ins.perhatian[0].area + ' 2 minggu ke depan.\n- Pastikan stok ' + ins.tipe[0].nama + ' aman menjelang akhir tahun.\n\n(Contoh teks mode demo)', waktu: new Date().toISOString() };
    }
    return {
      async handle(action, b) {
        await delay(action === 'ai' ? 1400 : 250 + Math.random() * 350);
        if (action === 'login') return { ok: true, nama: 'Pengguna Demo', meta: { app: CFG.NAMA_APP || 'DataPintar', depts: tabel.map((t) => t.dept), areas: AREAS, areaDefault: AREAS[0], aiAktif: true } };
        if (action === 'meta') return { ok: true, data: { app: CFG.NAMA_APP || 'DataPintar', depts: tabel.map((t) => t.dept), areas: AREAS, areaDefault: AREAS[0], aiAktif: true } };
        if (action === 'dashboard') return { ok: true, data: { rows: rows, periodes: periodes, areas: AREAS, dealers: [].concat(...Object.values(DEALER)).sort(), diperbarui: new Date(Date.now() - 3 * 60000).toISOString() } };
        if (action === 'search') return { ok: true, data: search(b.q, b.dept) };
        if (action === 'news') return { ok: true, data: news(b.area, b.kategori) };
        if (action === 'insight') return { ok: true, data: insight() };
        if (action === 'ai') return { ok: true, data: ai(b.mode, b.q) };
        throw new Error('Aksi tidak dikenal');
      }
    };
  })();

  /* ---------------- mulai ---------------- */
  if (S.kode) startApp(); else showLogin();
})();

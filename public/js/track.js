'use strict';
/* DK Mini 4WD — lintasan. Satuan meter.
   Resmi (Tamiya): lebar jalur 11,5 cm, tinggi pagar 5 cm, oval dasar 306 × 144 cm, 3 lap ≈ 20 m,
   beda tinggi slope section 11 cm (dua keping: naik dan turun), bank 20°.
   Satu keping lurus 54 cm (keping HJH yang dipakai di lomba Indonesia juga 54 cm), tikungan per 45°,
   radius tengah 54 cm, jarak antarjalur 12 cm, ganti jalur sepanjang 3 keping lurus.
   Slope section diukur Mini4Science: alas 54 cm, sudut miring 15°, bentuknya tidak simetris, kaki curam dan puncak landai.
   Jalur layang dibuat dari slope section yang sama, jadi tingginya 11 cm.
   Jari-jari lengkung kaki dan puncak slope, bentuk ombak, dragon back, dan jembatan ganti jalur perkiraan.
   Tikungan radius 108 dan 162 cm bukan potongan JCJC: meniru tikungan lebar buatan panitia lomba. */
const PANEL = .54, R0 = .54, PITCH = .12, FENCE = .05, WB = .08, LC_LEN = 1.62, PL_L = 1.08, LC_RAMP = .54;   // LC_RAMP: panjang tanjakan jembatan ganti jalur   // PL_L: lurusan di tiap sisi rainbow changer, dua keping

const pT = { k: 't', l: 'Tinggi', u: 'cm', min: 2, max: 40, d: 11 };
const pPn = { k: 'pn', l: 'Panjang naik', u: 'cm', min: 20, max: 300, d: 54 };
const pPt = { k: 'pt', l: 'Panjang turun', u: 'cm', min: 20, max: 300, d: 54 };
const pP = { k: 'p', l: 'Panjang', u: 'cm', min: 20, max: 900, d: 54 };
const pA = { k: 'a', l: 'Sudut', u: '°', o: [45, 90, 135, 180], d: 90 };
const pBank = { k: 'bank', l: 'Bank', u: '°', o: [0, 20, 30], d: 0 };
const pR = { k: 'r', l: 'Radius', u: ' cm', o: [54, 108, 162], d: 54 };
const pH = { k: 'h', l: 'Bentuk', u: '', o: [1, 0], lb: ['Slope section', 'Papan lurus'], d: 1 };
const pSd = { k: 'sd', l: 'Sudut miring', u: '°', min: 8, max: 40, d: 12 };
const POT = {
  lurus:  { n: 'Lurus', p: [pP] },
  kiri:   { n: 'Belok kiri', p: [pA, pR, pBank] },
  kanan:  { n: 'Belok kanan', p: [pA, pR, pBank] },
  slope:  { n: 'Slope', p: [pT, pPn, pPt, pSd] },
  meja:   { n: 'Table top', p: [pT, pPn, { k: 'atas', l: 'Panjang atas', u: 'cm', min: 20, max: 500, d: 108 }, pPt, pSd] },
  dragon: { n: 'Dragon back', p: [{ ...pT, d: 8 }, { ...pP, min: 54, d: 108 }] },
  ombak:  { n: 'Ombak', p: [pP, { k: 'n', l: 'Jumlah gelombang', u: '', min: 1, max: 8, d: 3 }, { k: 't', l: 'Tinggi', u: 'cm', min: .5, max: 4, d: 1 }] },
  naik:   { n: 'Naik', p: [pT, pP, pH, pSd] },
  turun:  { n: 'Turun', p: [pT, pP, pH, pSd] },
  ganti:  { n: 'Ganti jalur', p: [{ k: 't', l: 'Tinggi jembatan', u: 'cm', min: 5, max: 15, d: 7 }] },
  // rainbow changer: putar balik 180° yang sekaligus ganti jalur. Dua keping lurus, tikungan 180°, dua keping lurus; satu jalur menyeberang lewat jembatan
  pelangi: { n: 'Rainbow changer', p: [{ k: 'arah', l: 'Arah putar', u: '', o: [1, 0], lb: ['Kiri', 'Kanan'], d: 1 }, { k: 't', l: 'Tinggi jembatan', u: 'cm', min: 5, max: 15, d: 7 }] }
};
/* Slope section dilihat dari samping: busur cekung di kaki, bidang miring, lalu busur cembung menuju dataran di puncak.
   pn = alas, t = tinggi (meter), sd = sudut bidang miring (derajat). Sudut dijepit supaya ketiga bagian itu muat di alasnya.
   Busur kaki mengambil 30% dari jumlah jari-jari dan busur puncak 70%: kaki curam, puncak landai. */
function profilSlope(pn, t, sd) {
  const g = Math.atan2(t, pn), th = Math.max(g * 1.03, Math.min(2 * g * .97, sd * Math.PI / 180)), c = Math.cos(th), sn = Math.sin(th);
  const Rs = (pn * sn - t * c) / (1 - c), ln = (t * sn - pn * (1 - c)) / (1 - c), R1 = Rs * .3, R2 = Rs * .7, x1 = R1 * sn, x2 = x1 + ln * c, y1 = R1 * (1 - c);
  const f = u => u <= 0 ? 0 : u >= pn ? t : u < x1 ? R1 - Math.sqrt(R1 * R1 - u * u) : u < x2 ? y1 + (u - x1) * sn / c : t - (R2 - Math.sqrt(Math.max(0, R2 * R2 - (pn - u) ** 2)));
  // kaki cekung setara patahan sebesar ini bagi spons rem dan undergard: bagian yang menggantung 3 cm di depan as turun (3 + 8) cm² / 2R
  return { f, th, xk: x1 / 2, dk: Math.min(th, Math.atan(.11 / (2 * R1))) };
}
const potBaru = j => { const o = { j }; for (const q of POT[j].p) o[q.k] = q.d; return o; };
const potPanjang = p => p.j == 'ganti' ? LC_LEN : p.j == 'pelangi' ? 2 * PL_L + Math.PI * R0 : p.j == 'kiri' || p.j == 'kanan' ? (p.r || 54) / 100 * p.a * Math.PI / 180
  : p.j == 'slope' ? (p.pn + p.pt) / 100 : p.j == 'meja' ? (p.pn + p.atas + p.pt) / 100 : p.p / 100;
const potTeks = p => {
  const c = v => String(+(+v).toFixed(1)).replace('.', ',');
  switch (p.j) {
    case 'lurus': return c(p.p) + ' cm';
    case 'kiri': case 'kanan': return p.a + '°' + (p.r > 54 ? ', radius ' + p.r + ' cm' : '') + (p.bank ? ', bank ' + p.bank + '°' : '');
    case 'slope': return 'tinggi ' + c(p.t) + ' cm, miring ' + c(p.sd || 12) + '°';
    case 'meja': return 'tinggi ' + c(p.t) + ' cm, atas ' + c(p.atas) + ' cm';
    case 'dragon': return 'tinggi ' + c(p.t) + ' cm, ' + c(p.p) + ' cm';
    case 'ombak': return p.n + ' gelombang, ' + c(p.t) + ' cm';
    case 'naik': case 'turun': return c(p.t) + ' cm sepanjang ' + c(p.p) + ' cm' + (p.h ? ', slope section' : ', papan lurus');
    case 'pelangi': return 'putar balik ' + (p.arah ? 'kiri' : 'kanan') + ', jembatan ' + c(p.t) + ' cm';
    default: return 'jembatan ' + c(p.t) + ' cm';
  }
};

const L_ = p => ({ j: 'lurus', p }), KI = (a, bank = 0, r = 54) => ({ j: 'kiri', a, bank, r }), KA = (a, bank = 0, r = 54) => ({ j: 'kanan', a, bank, r });
const NAIK = (t = 11, p = 54) => ({ j: 'naik', t, p, h: 1 }), TURUN = (t = 11, p = 54) => ({ j: 'turun', t, p, h: 1 });
const LAYOUT = [
  /* Disusun dari gambar Mini4WD Online Track Editor kiriman pemain: 23 lurus + start, 20 tikungan 45°, 6 slope section, 1 rainbow changer.
     Tiga table top; yang tengah menjadi jembatan di atas lurusan setelah tikungan S. */
  { id: 'contoh', nama: 'Tiga table top', ket: '23 lurus, 20 tikungan 45°, 6 slope section, rainbow changer', lap: 3,
    pot: [L_(162), KA(90), L_(54), NAIK(), L_(162), TURUN(), L_(54), KA(180), L_(54), KI(180), L_(54), NAIK(), L_(162), TURUN(), L_(54), KI(90), L_(54), { j: 'pelangi' },
      KA(90), KI(90), L_(54), KA(90), L_(108), NAIK(), L_(216), TURUN(), L_(54), KA(90), L_(54)] },
  /* Disusun dari gambar Mini4WD Online Track Editor kedua kiriman pemain: 19 lurus + start, 16 tikungan 45°, 6 slope section, 1 rainbow changer; panjang 3 lap 72,25 m
     menurut editor itu. Table top di sisi kanan, jalur layang yang berputar balik dan menyeberang di atas lurusan, lalu satu gunung. BTO lomba aslinya 13 detik (kata pemain).
     Semua tikungannya datar: kata pemain, di lintasan ini tidak ada tikungan yang naik (bank). Video lomba yang dipakai sebagai pembanding laju adalah lintasan lain. */
  { id: 'layang', nama: 'Layang putar balik', ket: '19 lurus, 16 tikungan 45°, 6 slope section, rainbow changer', lap: 3, bto: 13,
    pot: [L_(108), KI(90), L_(54), NAIK(), L_(162), TURUN(), L_(54), KI(90), L_(54), KA(45), { j: 'pelangi', arah: 0 }, KA(45), NAIK(), L_(216), KA(180), TURUN(), L_(108), KI(180),
      L_(54), NAIK(), TURUN(), L_(216), KI(90), L_(54)] },
  { id: 'seri', nama: 'Seri damper', ket: 'Table top, tikungan S, table top, ganti jalur, gunung, finis', lap: 3,
    pot: [L_(108), { j: 'meja', atas: 162 }, L_(162), KI(180), L_(54), KA(45), KI(45), L_(54), { j: 'meja', atas: 162 }, L_(108), { j: 'ganti' }, KI(45), KA(45), KI(180), L_(54), { j: 'slope' }, L_(98.7)] },
  { id: 'besar', nama: 'Sirkuit besar', ket: 'Lap 40 m: jalur layang 11 cm, tikungan lebar, table top, slope', lap: 3,
    pot: [L_(540), { j: 'meja' }, L_(216), KI(180, 20, 108), { j: 'ganti' }, L_(54), KA(45, 0, 108), KI(45, 0, 108), NAIK(), L_(324), KI(90), L_(387.3), KA(90), L_(216), TURUN(),
      { j: 'dragon', p: 162 }, L_(108), KA(180, 20, 108), L_(100), { j: 'slope' }, L_(214.7)] },
  { id: 'silang', nama: 'Silang layang', ket: 'Angka delapan, menyeberang lewat jalur layang 11 cm', lap: 3,
    pot: [L_(216), { j: 'slope' }, L_(270), KI(180, 20, 108), { j: 'ganti' }, NAIK(), L_(216), KI(90), L_(324), KA(90), L_(162), TURUN(), L_(108), KA(180, 20, 108), L_(270)] },
  { id: 'oval', nama: 'Oval dasar', ket: '1 set JCJC, persis ukuran resmi', lap: 9,
    pot: [L_(108), { j: 'ombak', t: .8 }, KI(180), { j: 'ganti' }, KI(180)] },
  { id: 'slope', nama: 'Slope pemula', ket: 'Satu slope 11 cm dan satu table top', lap: 6,
    pot: [L_(162), { j: 'slope' }, L_(216), KI(180), { j: 'ganti' }, L_(54), { j: 'meja' }, L_(54), KI(180)] },
  { id: 'teknik', nama: 'Teknikal', ket: 'Tikungan S, dragon back, dan ombak', lap: 6,
    pot: [L_(108), KI(45), KA(45), { j: 'dragon' }, { j: 'ombak' }, L_(108), KI(180), { j: 'ganti' }, KI(45), KA(45), L_(216), KI(180)] },
  { id: 'damper', nama: 'Kelas Damper', ket: 'Lurusan panjang, slope, table top, bank 20°', lap: 3,
    pot: [L_(270), { j: 'slope' }, L_(324), { j: 'dragon', p: 162 }, L_(162), KI(180, 20), { j: 'ganti' }, L_(54), { j: 'meja', atas: 162 }, L_(540), KI(180)] },
  { id: 'cepat', nama: 'Kecepatan', ket: 'Lurusan 7 panel dan tikungan bank 20°', lap: 6,
    pot: [L_(378), KI(180, 20), { j: 'ganti' }, L_(216), KI(180, 20)] }
];

/* Penutup otomatis: dari pose akhir kembali ke garis start memakai lurusan dan busur kelipatan 45°.
   Dicari urutan paling pendek dengan paling banyak 4 busur. */
function potTutup(x, y, th) {
  const R = R0, q = Math.PI / 4, opts = [];
  for (const s of [1, -1]) for (const n of [1, 2, 3, 4]) opts.push(s * n * q);
  const norm = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
  let best = null;
  const coba = seq => {
    let h = th; for (const a of seq) h += a;
    if (Math.abs(norm(h)) > 1e-6) return;
    let px = x, py = y, arc = 0; h = th;
    const dir = [[Math.cos(h), Math.sin(h)]];
    for (const a of seq) {
      const t = Math.sign(a);
      px += t * R * (Math.sin(h + a) - Math.sin(h)); py -= t * R * (Math.cos(h + a) - Math.cos(h));
      h += a; arc += Math.abs(a) * R; dir.push([Math.cos(h), Math.sin(h)]);
    }
    const bx = -px, by = -py, n = dir.length, cand = [];
    if (Math.hypot(bx, by) < 1e-4) cand.push(new Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      const d = dir[i], t = bx * d[0] + by * d[1];
      if (Math.abs(bx * d[1] - by * d[0]) < 1e-4 && t > 0) { const s = new Array(n).fill(0); s[i] = t; cand.push(s); }
      for (let j = i + 1; j < n; j++) {
        const f = dir[j], det = d[0] * f[1] - d[1] * f[0];
        if (Math.abs(det) < 1e-6) continue;
        const si = (bx * f[1] - by * f[0]) / det, sj = (d[0] * by - d[1] * bx) / det;
        if (si > -1e-6 && sj > -1e-6) { const s = new Array(n).fill(0); s[i] = Math.max(0, si); s[j] = Math.max(0, sj); cand.push(s); }
      }
    }
    for (const s of cand) {
      const len = arc + s.reduce((a, b) => a + b, 0) + seq.length * .2;
      if (!best || len < best.len - 1e-9) best = { len, seq, s };
    }
  };
  coba([]);
  for (const a of opts) { coba([a]); for (const b of opts) { coba([a, b]); for (const c of opts) coba([a, b, c]); } }
  if (!best) for (const a of opts) for (const b of opts) for (const c of opts) for (const d of opts) coba([a, b, c, d]);
  if (!best) return null;
  const out = [], lurus = v => { if (v > .005) out.push({ j: 'lurus', p: +(v * 100).toFixed(1), auto: 1 }); };
  best.seq.forEach((a, i) => { lurus(best.s[i]); out.push({ j: a > 0 ? 'kiri' : 'kanan', a: Math.round(Math.abs(a) * 180 / Math.PI), bank: 0, auto: 1 }); });
  lurus(best.s[best.seq.length]);
  return out;
}

/* Rakit lintasan dari daftar potongan menjadi tabel yang dibaca simulasi dan gambar 3D. */
function rakit(def) {
  const warn = [], pot = def.pot.map(p => ({ ...potBaru(p.j), ...p }));
  if (pot[0].j != 'lurus') pot.unshift(potBaru('lurus'));
  if (!pot.some(p => p.j == 'ganti' || p.j == 'pelangi')) { pot.push({ ...potBaru('ganti'), auto: 1 }); warn.push('Ganti jalur ditambahkan otomatis.'); }
  // pose dan level setelah potongan milik pengguna
  let x = 0, y = 0, h = 0, lv = 0, lvMin = 0;
  const maju = p => {
    const lurus = L => { x += Math.cos(h) * L; y += Math.sin(h) * L; };
    const busur = (t, deg, R) => { const a = t * deg * Math.PI / 180; x += t * R * (Math.sin(h + a) - Math.sin(h)); y -= t * R * (Math.cos(h + a) - Math.cos(h)); h += a; };
    if (p.j == 'kiri' || p.j == 'kanan') busur(p.j == 'kiri' ? 1 : -1, p.a, (p.r || 54) / 100);
    else if (p.j == 'pelangi') { lurus(PL_L); busur(p.arah ? 1 : -1, 180, R0); lurus(PL_L); }
    else lurus(potPanjang(p));
    if (p.j == 'naik') lv += p.t / 100; if (p.j == 'turun') lv -= p.t / 100;
    lvMin = Math.min(lvMin, lv);
  };
  pot.forEach(maju);
  if (Math.abs(lv) > 1e-6) {
    const t = Math.abs(lv) * 100, p = { j: lv > 0 ? 'turun' : 'naik', t: +t.toFixed(1), p: Math.max(54, Math.round(t * 12)), h: 1, auto: 1 };
    pot.push(p); maju(p); warn.push(`Lintasan belum kembali ke lantai, jadi ditambah "${POT[p.j].n} ${potTeks(p)}".`);
  }
  const tutup = Math.hypot(x, y) < .005 && Math.abs(Math.sin(h / 2)) < 1e-4 ? [] : potTutup(x, y, h);
  if (!tutup) { warn.push('Lintasan tidak bisa ditutup otomatis. Kurangi satu belokan.'); return { gagal: true, warn, pot }; }
  pot.push(...tutup);

  // potongan → ruas dengan profil tinggi
  const smooth = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
  const seg = [], halus = []; let s = 0, lc = null, lcH = 0, lcP = 0; lv = -lvMin;      // halus: kaki cekung slope section, [s, sudut setara patahan]
  for (const p of pot) {
    if (p.j == 'pelangi') {                        // tiga ruas: lurus, tikungan 180°, lurus. Pergantian jalur berlangsung di sepanjang ketiganya
      const s0 = s;
      for (const q of [{ j: 'lurus', p: PL_L * 100 }, { j: p.arah ? 'kiri' : 'kanan', a: 180, r: R0 * 100, bank: 0 }, { j: 'lurus', p: PL_L * 100 }]) {
        const Lq = potPanjang(q); seg.push({ p: q, asal: p, s0: s, s1: s + Lq, k: q.a ? (q.j == 'kiri' ? 1 : -1) / R0 : 0, bank: 0, lv, nodes: [[0, 0], [Lq, 0]], bump: null }); s += Lq;
      }
      if (!lc) { lc = [s0, s]; lcH = p.t / 100; lcP = 1; }
      continue;
    }
    const L = potPanjang(p), e = { p, s0: s, s1: s + L, k: 0, bank: 0, lv, nodes: [[0, 0], [L, 0]], bump: null };
    if (p.j == 'kiri' || p.j == 'kanan') { e.k = (p.j == 'kiri' ? 100 : -100) / (p.r || 54); e.bank = (p.bank || 0) * Math.PI / 180; }
    else if (p.j == 'slope' || p.j == 'meja') {                // slope section naik, dataran (table top), slope section turun
      const t = p.t / 100, a = p.pn / 100, b = p.pt / 100, N_ = profilSlope(a, t, p.sd), T_ = profilSlope(b, t, p.sd);
      e.bump = u => u < a ? N_.f(u) : u > L - b ? T_.f(L - u) : t;
      halus.push([s + N_.xk, N_.dk], [s + L - T_.xk, T_.dk]);
    }
    else if (p.j == 'naik' || p.j == 'turun') {
      const naik = p.j == 'naik', t = (naik ? 1 : -1) * p.t / 100;
      if (p.h) { const P = profilSlope(L, p.t / 100, p.sd); e.bump = naik ? P.f : u => P.f(L - u) - p.t / 100; halus.push([naik ? s + P.xk : s + L - P.xk, P.dk]); }
      else e.nodes = [[0, 0], [L, t]];
      lv += t;
    }
    else if (p.j == 'dragon') e.bump = u => p.t / 100 * Math.sin(Math.PI * u / L) ** 2;
    else if (p.j == 'ombak') e.bump = u => p.t / 200 * (1 - Math.cos(2 * Math.PI * p.n * u / L));
    else if (p.j == 'ganti' && !lc) { lc = [s, s + L]; lcH = p.t / 100; }
    seg.push(e); s += L;
  }
  const total = s, DS = .02, N = Math.round(total / DS), st = total / N;
  const lin = (nd, u) => { for (let i = 1; i < nd.length; i++) if (u <= nd[i][0] || i == nd.length - 1) { const a = nd[i - 1], b = nd[i]; return a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]); } return 0; };
  // patahan profil (untuk rem): [s, perubahan sudut], cekung bernilai positif
  const kinks = [], miring = [];
  for (const e of seg) for (let i = 1; i < e.nodes.length; i++) miring.push([e.s0 + e.nodes[i - 1][0], (e.nodes[i][1] - e.nodes[i - 1][1]) / (e.nodes[i][0] - e.nodes[i - 1][0])]);
  for (let i = 0; i < miring.length; i++) {
    const a = miring[(i + miring.length - 1) % miring.length][1], b = miring[i][1], d = Math.atan(b) - Math.atan(a);
    if (Math.abs(d) > .01) kinks.push([miring[i][0], d]);
  }
  kinks.push(...halus); kinks.sort((a, b) => a[0] - b[0]);
  // bank: lintasan mulai miring 54 cm sebelum tikungan dan penuh 31 cm di dalamnya, begitu juga saat keluar
  const banks = seg.filter(e => e.bank);
  const bankAt = v => {
    let b = 0;
    for (const e of banks) for (const sh of [0, total, -total]) {
      const w = v + sh, en = Math.min(smooth((w - e.s0 + .54) / .85), smooth((e.s1 + .54 - w) / .85)) * e.bank;
      if (en > Math.abs(b)) b = en * Math.sign(e.k);
    }
    return b;
  };
  // tabel garis tengah
  const X = new Float32Array(N), Y = new Float32Array(N), A = new Float32Array(N), K = new Float32Array(N), BK = new Float32Array(N), ZB = new Float32Array(N), SG = new Uint16Array(N);
  { let px = 0, py = 0, ph = 0, j = 0;
    for (let i = 0; i < N; i++) {
      const si = i * st;
      while (j < seg.length - 1 && si >= seg[j].s1) {
        const e = seg[j], L = e.s1 - e.s0;
        if (e.k) { const a = e.k * L, R = 1 / e.k; px += R * (Math.sin(ph + a) - Math.sin(ph)); py -= R * (Math.cos(ph + a) - Math.cos(ph)); ph += a; }
        else { px += Math.cos(ph) * L; py += Math.sin(ph) * L; }
        j++;
      }
      const e = seg[j], u = si - e.s0, L = e.s1 - e.s0;
      if (e.k) { const a = e.k * u, R = 1 / e.k; X[i] = px + R * (Math.sin(ph + a) - Math.sin(ph)); Y[i] = py - R * (Math.cos(ph + a) - Math.cos(ph)); A[i] = ph + a; }
      else { X[i] = px + Math.cos(ph) * u; Y[i] = py + Math.sin(ph) * u; A[i] = ph; }
      K[i] = e.k; SG[i] = j;
      let z = e.lv + lin(e.nodes, u) + (e.bump ? e.bump(u) : 0);
      BK[i] = bankAt(si); z += .19 * Math.sin(Math.abs(BK[i]));
      ZB[i] = z;
    }
  }
  const wrap = v => ((v % total) + total) % total;
  const at = (T, v) => { const f = wrap(v) / st, i = Math.floor(f) % N, u = f - Math.floor(f); return T[i] + (T[(i + 1) % N] - T[i]) * u; };
  const near = (T, v) => T[Math.floor(wrap(v) / st) % N];
  const D = [-PITCH, 0, PITCH];
  const lcU = v => { if (!lc) return 0; const w = wrap(v); return w <= lc[0] ? 0 : w >= lc[1] ? 1 : (w - lc[0]) / (lc[1] - lc[0]); };
  const off = (l, v) => D[l] + (D[(l + 1) % 3] - D[l]) * smooth(lcU(v));
  // versi tanpa lompat di garis start, untuk turunan
  const offC = (l, v) => off(l, Math.max(0, Math.min(total - 1e-6, v)));
  // tinggi permukaan tiap jalur; jalur 2 menyeberang lewat jembatan
  const HR = [0, 1, 2].map(() => new Float32Array(N)), HS = [0, 1, 2].map(() => new Float32Array(N)), S = [0, 1, 2].map(() => new Float32Array(N)), KL = [0, 1, 2].map(() => new Float32Array(N));
  const lcL = lc ? lc[1] - lc[0] : LC_LEN;
  for (let l = 0; l < 3; l++) {
    for (let i = 0; i < N; i++) { const v = i * st, u = lcU(v); HR[l][i] = ZB[i] - off(l, v) * Math.sin(BK[i]) + (l == 2 && u > 0 && u < 1 ? lcH * Math.min(smooth(u * lcL / LC_RAMP), smooth((1 - u) * lcL / LC_RAMP)) : 0); }
    const n = Math.max(1, Math.round(WB / 2 / st));
    for (let i = 0; i < N; i++) {
      const a = HR[l][(i + n) % N], b = HR[l][(i - n + N) % N], v = i * st, o = off(l, v), sc = Math.max(.3, 1 - K[i] * o);
      HS[l][i] = (a + b) / 2; S[l][i] = (a - b) / (2 * n * st) / sc;
      KL[l][i] = K[i] / sc + (offC(l, v + .06) - 2 * o + offC(l, v - .06)) / .0036;
    }
  }
  const pos = (l, v) => {
    const w = wrap(v), j = Math.floor(w / st) % N, r = w - j * st, h0 = A[j], k = K[j], a = h0 + k * r, d = off(l, w);
    return { x: X[j] + Math.cos(h0) * r - Math.sin(a) * d, y: Y[j] + Math.sin(h0) * r + Math.cos(a) * d, a: a + Math.atan((offC(l, w + .05) - offC(l, w - .05)) / .1) };
  };
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, zMax = 0;
  for (let i = 0; i < N; i++) { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); y0 = Math.min(y0, Y[i]); y1 = Math.max(y1, Y[i]); zMax = Math.max(zMax, ZB[i]); }
  // tumpang tindih di tinggi yang sama
  { const stp = Math.max(1, Math.round(.12 / st)); let hit = false;
    for (let i = 0; i < N && !hit; i += stp) for (let j = i + stp; j < N; j += stp) {
      const ds = Math.min((j - i) * st, total - (j - i) * st);
      // bertumpuk kalau hampir sama tinggi (bersebelahan terlalu rapat), atau menyilang dengan ruang di bawahnya kurang dari 7 cm (tinggi mobil paling besar)
      const jr = Math.hypot(X[i] - X[j], Y[i] - Y[j]), dz = Math.abs(ZB[i] - ZB[j]);
      if (ds > 1 && (jr < .3 && dz < .04 || jr < .17 && dz < .07)) { hit = true; break; }
    }
    if (hit) warn.push('Ada bagian lintasan yang bertumpuk. Jalur yang menyilang perlu ruang paling sedikit 7 cm di bawahnya; satu slope section menaikkan lintasan 11 cm.');
  }
  /* Keping: potongan fisik yang disambung satu per satu. Lurusan dipecah per 54 cm, tikungan per 45°, slope dan table top menjadi
     slope section naik, keping datar, dan slope section turun. Isi: [awal, akhir, ruas, 's' kalau slope section atau rintangan]. */
  const keping = [];
  for (const e of seg) {
    const L = e.s1 - e.s0, j = e.p.j, bt = [0], rint = j == 'naik' || j == 'turun' || j == 'slope' || j == 'dragon' || j == 'ombak';
    if (j == 'slope') bt.push(e.p.pn / 100, L);
    else if (j == 'meja') { const m = Math.max(1, Math.round(e.p.atas / 54)), a = e.p.pn / 100; for (let i = 0; i <= m; i++) bt.push(a + e.p.atas / 100 * i / m); bt.push(L); }
    else { const n = j == 'ganti' ? 1 : j == 'kiri' || j == 'kanan' ? Math.max(1, Math.round(e.p.a / 45)) : Math.max(1, Math.round(L / PANEL)); for (let i = 1; i <= n; i++) bt.push(L * i / n); }
    for (let i = 1; i < bt.length; i++) keping.push([e.s0 + bt[i - 1], e.s0 + bt[i], e, rint || j == 'meja' && (i == 1 || i == bt.length - 1) ? 's' : '']);
  }
  return {
    keping,
    L: total, N, st, laps: def.lap || 3, nama: def.nama || 'Lintasan', id: def.id || 'sendiri', seg, pot, kinks, lc, lcH, lcP, warn, zMax,
    bbox: { x0: x0 - .2, x1: x1 + .2, y0: y0 - .2, y1: y1 + .2 },
    y: (l, v) => at(HS[l], v), sl: (l, v) => at(S[l], v), hr: (l, v) => at(HR[l], v), kl: (l, v) => near(KL[l], v),
    k: v => near(K, v), bank: v => at(BK, v), off, pos, lcU, segAt: v => seg[near(SG, v)], wrap,
    key: JSON.stringify([def.pot, def.lap])
  };
}

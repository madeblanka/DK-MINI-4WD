'use strict';
/* DK Mini 4WD — sasis, plat, dan lubang sekrup.
   Resmi (Tamiya): ukuran, jarak sumbu roda, tread, berat, jarak ke lantai, dan daftar sasis yang cocok untuk tiap plat.
   Terukur (toyz.siso-lab.net, jangka sorong): lebar pasangan lubang roller 84,1 / 91,5 / 93,5 / 95,5 mm.
   Susunan sendiri: letak lubang pemasangan, disusun supaya pasangan plat dan sasis sesuai daftar resmi Tamiya. */

/* Satuan mm. x = jarak ke luar dari garis pasang bumper (depan) atau stay (belakang), z = jarak dari tengah, berlaku kiri dan kanan.
   w: 'r' = lubang roller, 'm' = lubang pasang. */
const L = (x, z, w = 'm') => ({ x, z, w });
const R19 = 42.05, R17 = 43.75, R13 = 45.75, R11 = 46.75, R9 = 47.75;
// kelompok lubang pasang di sasis
const LB_D = { umum: [L(0, 27)], lama: [L(-8, 9)], x: [L(-4, 13)], ar: [L(-3, 19)], pendek: [L(-10, 36), L(-4, 36)] };
const LB_B = { umum: [L(0, 0), L(0, 6)], lama: [L(-3, 9)], dua: [L(0, 15)] };

// posisi motor: B belakang, D depan, T tengah (poros ganda, kelas PRO)
// [nama, panjang, lebar, sumbu roda, tread depan, tread belakang, berat (g), jarak ke lantai, motor, gir, lubang depan, lubang belakang, lubang roller bawaan (z), dasar sasis di bawah as (mm), kekakuan bumper bawaan, keterangan]
const G5 = [5, 4.2, 4, 3.7, 3.5], GP = [4, 3.7, 3.5];
const SASIS = {
  s1:  ['Super-1',     131, 90, 80, 64, 64,     111.5, 5,   'B', [5, 4.2, 4, 3.5], ['umum', 'lama'],                      ['umum', 'lama'],        [38.5, 40.5],        9.8,  .93, 'Ringan, bumper depan lemah'],
  s2:  ['Super-II',    150, 97, 80, 64, 64,     115,   5.3, 'B', G5, ['umum', 'lama', 'x', 'ar'],                        ['umum', 'lama', 'dua'], [40.5, R19],         9.5,  1,   'Penerus Super-1, lubang paling lengkap'],
  sx:  ['Super X',     156, 92, 84, 70, 70,     111.8, 5.2, 'B', G5, ['umum', 'lama', 'x'],                              ['umum', 'lama', 'dua'], [40.5, R19],         9.6,  1.01, 'Sumbu roda terpanjang, stabil'],
  sxx: ['Super XX',    153, 98, 84, 70, 70,     119,   1.9, 'B', G5, ['umum', 'lama', 'x', 'ar', 'pendek'],              ['umum', 'lama', 'dua'], [R19],               10.4, 1.02, 'Super X yang lebih kaku dan rendah'],
  tz:  ['Super TZ',    147, 90, 82, 68, 68,     117.6, 5,   'B', G5, ['umum', 'lama'],                                   ['umum', 'lama'],        [38.5, 40.5],        9.8,  .97, 'Baterai rendah, dasar rata'],
  tzx: ['Super TZ-X',  148, 90, 82, 68, 68,     115.4, 5,   'B', G5, ['umum', 'lama', 'x'],                              ['umum', 'lama', 'dua'], [40.5, R19],         9.8,  1,   'TZ dengan stay dua titik'],
  vs:  ['VS',          145, 90, 80, 64, 69,     113.8, 5,   'B', G5, ['umum', 'lama', 'x', 'ar'],                        ['umum', 'lama', 'dua'], [40.5, R19],         9.8,  1,   'Ringkas dan lincah'],
  vz:  ['VZ',          158, 98, 80, 59.5, 65.5, 108.3, 2.5, 'B', G5, ['umum', 'lama', 'ar', 'pendek'],                   ['umum', 'lama', 'dua'], [R19],               9.8,  .98, 'Paling ringan di daftar ini'],
  ar:  ['AR',          155, 97, 82, 67, 67,     123.5, 5,   'B', G5, ['umum', 'ar', 'pendek'],                           ['umum', 'dua'],         [R19],               9.8,  1.03, 'Kaku, mudah dibongkar dari bawah'],
  sfm: ['Super FM',    144, 90, 83, 64, 64,     117.2, 5.5, 'D', G5, ['umum', 'lama'],                                   ['umum', 'lama'],        [38.5, 40.5],        9.3,  .97, 'Motor di depan'],
  fma: ['FM-A',        150, 97, 83, 59.5, 59.5, 117,   2.5, 'D', G5, ['umum', 'ar', 'pendek'],                           ['umum', 'dua'],         [R19],               9.8,  1.02, 'Motor di depan, hidung berat'],
  ms:  ['MS',          152, 92, 80, 67, 69,     124.7, 4,   'T', GP, ['umum', 'lama', 'x', 'ar', 'pendek'],              ['umum', 'lama', 'dua'], [R19],               9.8,  1.01, 'Motor di tengah, tiga bagian'],
  ma:  ['MA',          156, 97, 80, 59.5, 59.5, 125.9, 2.2, 'T', GP, ['umum', 'ar', 'pendek'],                           ['umum', 'dua'],         [R19],               10.1, 1.03, 'Motor di tengah, satu bagian'],
  me:  ['ME',          156, 97, 80, 60, 66,     117,   2.5, 'T', GP, ['umum', 'lama', 'pendek'],                         ['umum', 'lama', 'dua'], [R19],               9.8,  1.02, 'Motor di tengah, lebih ringan']
};
const PRO = c => SASIS[c.sasis][8] == 'T';
const MOTOR_PRO = ['tt2', 'at2', 'rt2', 'light', 'hyper', 'mach'];                    // yang ada versi poros gandanya
const motorCocok = (c, m) => PRO(c) ? MOTOR_PRO.includes(m) : m != 'mach';
const namaMotor = c => MOTOR[c.motor][0] + (PRO(c) && c.motor != 'mach' ? ' PRO' : '');

/* plat. d, b = boleh di depan, di belakang. bh = bahan yang tersedia. p = bentuk dari atas, setengah sisi kanan [x, z], dicerminkan ke kiri.
   potong = dua bilah terpisah. l = lubang. */
const RRR = [L(2, R13, 'r'), L(2, R9, 'r')];
const PLAT = {
  p193: { n: 'Reinforcing Plate', no: 15193, d: 1, b: 1, bh: ['frp', 'karbon', 'lame'], k: 'Stik lurus 91 × 7 mm. FRP 15193, HG karbon 15495', p: [[-3.5, 0], [-3.5, 45.5], [3.5, 45.5], [3.5, 0]],
    l: [L(0, 0), L(0, 6), L(0, 27), L(0, 36), L(0, R19, 'r')] },
  p530: { n: 'Reinforcing Plate 13/19mm Rollers', no: 15530, d: 1, b: 1, bh: ['frp', 'karbon', 'lame'], k: 'Stik untuk roller 13 atau 19 mm. Versi karbonnya 15497', p: [[-3.5, 0], [-3.5, 48], [0, 49.5], [3.5, 48], [3.5, 0]],
    l: [L(0, 0), L(0, 6), L(0, 27), L(0, 36), L(0, R19, 'r'), L(0, R13, 'r')] },
  p150: { n: 'FRP Mount Plate', no: 15150, d: 1, b: 1, bh: ['frp'], k: 'Untuk sasis lama, banyak lubang', p: [[-7, 0], [-7, 14], [-4, 24], [-4, 45.5], [3.5, 45.5], [3.5, 24], [7, 14], [7, 0]],
    l: [L(-4, 9), L(4, 9), L(0, 22), L(0, 31), L(0, R19, 'r')] },
  p394: { n: 'Multi Roller Setting Stay', no: 15394, d: 1, b: 1, bh: ['frp', 'karbon'], k: 'Lebar, lubang roller 9, 13, 19 mm', p: [[-5, 0], [-5, 12], [-3.5, 30], [-3, 49], [0, 50.5], [5.5, 50], [5.5, 34], [4, 12], [4, 0]],
    l: [L(0, 0), L(0, 6), L(0, 27), L(0, 36), L(1, R19, 'r'), ...RRR] },
  p472: { n: 'FRP Wide Front Plate (Fully Cowled)', no: 15472, d: 1, b: 0, bh: ['frp'], k: 'Melengkung mengikuti bodi', p: [[1, 0], [0, 12], [-4, 22], [-4, 34], [-2, 49], [1, 50.5], [6, 49], [9, 36], [10, 18], [10, 0]],
    l: [L(6, 0), L(6, 12), L(0, 27), L(3, 34), L(3, R19, 'r'), ...RRR] },
  p242: { n: 'Reinforcing Plate for Super X', no: 15242, d: 1, b: 0, bh: ['frp', 'karbon'], k: 'Penguat bumper seri Super X', p: [[-7, 0], [-7, 17], [-3.5, 26], [-3.5, 45.5], [3.5, 45.5], [3.5, 0]],
    l: [L(-4, 13), L(0, 13), L(0, 22), L(0, 31), L(0, R19, 'r')] },
  p451: { n: 'Wide Front Plate for AR Chassis', no: 15451, d: 1, b: 0, bh: ['frp', 'karbon'], k: 'Lubang roller 9, 11, 13, 19 mm', p: [[-1, 0], [-1, 13], [-6, 15], [-6, 24], [-3, 32], [-3, 49.5], [0, 51], [6, 50], [6, 0]],
    l: [L(-3, 19), L(2, 19), L(2, 10), L(1, 31), L(1, R19, 'r'), L(2, R13, 'r'), L(2, R11, 'r'), L(2, R9, 'r')] },
  p431: { n: 'FRP Reinforcing Plate (pendek)', no: 15431, d: 1, b: 1, bh: ['frp'], potong: 1, k: 'Dua bilah memanjang, menggeser plat lain ke luar', p: [[-13, 32.5], [-13, 39.5], [9, 39.5], [9, 32.5]],
    l: [L(-10, 36), L(-4, 36), L(0, 36), L(6, 36)] },
  p412: { n: 'Carbon Rear Stay 3-Point Attachment (akar)', no: 15412, d: 0, b: 1, bh: ['karbon'], k: 'Stay roller dobel 3 titik, dasar damper style. Geser: buntut pendek atau panjang', p: [[-4, 0], [-4, 19], [-3.5, 48], [0, 49.5], [4, 48], [4, 19], [9, 10], [9, 0]],
    l: [L(0, 0), L(0, 6), L(0, 15), L(5, 0), L(5, 6), L(5, 15), L(1, 22), L(1, 28), L(0, R19, 'r'), L(1, R13, 'r')] }
};
const BAHAN_BUMP = { frp: ['FRP', 1.9, 1], karbon: ['HG karbon', 1.6, 1.04], lame: ['HG red lamé', 1.6, 1.04] };   // [nama, g/cm³, pengali tahan guling]
const MAKS_LAPIS = 3, ZONA = [8, 32];          // pemberat hanya di bagian tengah stik (mm dari tengah); roller hanya di lubang paling pinggir
const REF = (c, depan) => (depan ? 29 : 33) - (SASIS[c.sasis][3] - 80) / 2;   // jarak as roda ke garis pasang (mm)

const uraiPlat = s => !s ? [] : s.split(',').map(a => { const [id, bh, x] = a.split(':'); return { id, bh, x: +x || 0 }; });
const tulisPlat = a => a.map(o => `${o.id}:${o.bh}:${o.x}`).join(',');
/* lubang pasang dan lubang roller milik sasis. Plat belakang menggantikan stay bawaan, jadi lubang roller bawaannya ikut hilang. */
function lubangSasis(c, depan, adaPlat = false) {
  const S = SASIS[c.sasis], m = S[depan ? 10 : 11].flatMap(k => (depan ? LB_D : LB_B)[k]);
  return [...m, ...(depan || !adaPlat ? S[12].map(z => L(depan ? 0 : 1, z, 'r')) : [])];
}
const lubangPlat = o => PLAT[o.id].l.map(h => ({ ...h, x: h.x + o.x }));
const buah = z => z ? 2 : 1;
/* Posisi yang mungkin untuk satu plat di atas dasar tertentu: geser maju-mundur sampai sedikitnya dua lubang bertemu (empat untuk plat yang terdiri dari dua bilah).
   Hasil: [{x, n, kena}], n = banyak sekrup, kena = lubang yang tersambung. Toleransi 0,5 mm karena lubang 2 mm agak longgar. */
function posisi(id, dasar) {
  const L0 = PLAT[id].l, calon = new Set();
  for (const a of dasar) for (const b of L0) if (Math.abs(a.z - b.z) < .5) calon.add(Math.round((a.x - b.x) * 2) / 2);
  const out = [];
  for (const x of calon) {
    if (Math.abs(x) > 14) continue;
    const kena = L0.filter(b => dasar.some(a => Math.hypot(a.x - b.x - x, a.z - b.z) < .5)), n = kena.reduce((s, h) => s + buah(h.z), 0);
    if (n >= (PLAT[id].potong ? 4 : 2)) out.push({ x, n, kena: kena.map(h => ({ ...h, x: h.x + x })) });
  }
  return out.sort((a, b) => a.x - b.x);
}
const dasarSampai = (c, depan, lapis, i) => [...lubangSasis(c, depan, true).filter(h => h.w == 'm' || depan), ...lapis.slice(0, i).flatMap(lubangPlat)];
/* Buang plat yang lubangnya tidak lagi bertemu; plat yang masih cocok di posisi lain digeser ke posisi terdekat. */
function sahkan(c, depan, s) {
  const out = [];
  for (const o of uraiPlat(s).slice(0, MAKS_LAPIS)) {
    const P = PLAT[o.id]; if (!P || !P[depan ? 'd' : 'b']) continue;
    if (!P.bh.includes(o.bh)) o.bh = P.bh[0];
    const q = posisi(o.id, dasarSampai(c, depan, out, out.length)); if (!q.length) continue;
    if (!q.some(a => a.x == o.x)) o.x = q.reduce((a, b) => Math.abs(b.x - o.x) < Math.abs(a.x - o.x) ? b : a).x;
    out.push(o);
  }
  return tulisPlat(out);
}
/* Luas plat (cm²) dari bentuk setengahnya. Berat memakai 62%-nya karena plat asli berlubang dan berlekuk (perkiraan). */
const luas = id => { const p = PLAT[id].p; let a = 0; p.forEach((q, i) => { const r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; }); return Math.abs(a) / 100; };
const memoP = new Map();
/* Hitung satu ujung mobil: lapisan plat, sekrup, lubang roller dan damper yang dipakai, berat, kekakuan. */
function ujung(c, depan) {
  const X = depan ? 'D' : 'B', dia = ROL[c['rol' + X]][1], key = [c.sasis, X, c['sus' + X], c['lub' + X], c['dmp' + X], dia].join('|');
  if (memoP.has(key)) return memoP.get(key);
  if (memoP.size > 3000) memoP.clear();
  const S = SASIS[c.sasis], lapis = uraiPlat(c['sus' + X]), semua = [], sekrup = [];
  lubangSasis(c, depan, lapis.length > 0).forEach((h, i) => semua.push({ ...h, src: -1, id: '-1.' + i }));
  lapis.forEach((o, i) => { const q = posisi(o.id, dasarSampai(c, depan, lapis, i)).find(a => a.x == o.x); o.n = q ? q.n : 0; if (q) sekrup.push(...q.kena.map(h => ({ ...h, src: i })));
    lubangPlat(o).forEach((h, j) => semua.push({ ...h, src: i, id: i + '.' + j })); });
  const dipakai = h => sekrup.some(q => Math.hypot(q.x - h.x, q.z - h.z) < .5);
  // roller: lubang roller mana pun. Otomatis = paling lebar yang tidak melewati 105 mm, di plat teratas
  const rol = semua.filter(h => h.w == 'r').map(h => ({ ...h, lebar: +(2 * h.z + dia).toFixed(1) })).sort((a, b) => a.z - b.z || a.src - b.src);
  const muat = rol.filter(h => h.lebar <= 105), oto = muat.length ? muat.reduce((a, b) => b.lebar > a.lebar || b.lebar == a.lebar && b.src > a.src ? b : a) : rol[0];
  const pr = rol.find(h => h.id == c['lub' + X]) || oto;
  // damper: lubang bebas yang tidak dipakai sekrup dan tidak bertabrakan dengan roller
  const dmp = semua.filter(h => h.z >= ZONA[0] && h.z <= ZONA[1] && !dipakai(h) && Math.hypot(h.x - pr.x, h.z - pr.z) > dia / 2 + 3 && (h.src >= 0 || !lapis.length)).sort((a, b) => a.z - b.z || a.x - b.x);
  const cari = depan ? 22 : 18, pd = dmp.find(h => h.id == c['dmp' + X]) || dmp.reduce((a, b) => !a || Math.abs(b.z - cari) + (b.src < 0 ? 4 : 0) < Math.abs(a.z - cari) + (a.src < 0 ? 4 : 0) ? b : a, null) || L(0, cari);
  let g = 1, kaku = S[14] * .94, gesek = 0, tepi = depan ? 4 : 5;
  if (lapis.length) {
    kaku = Math.max(...lapis.map(o => BAHAN_BUMP[o.bh][2])) * (1 + (S[14] - 1) * .4) + .012 * (lapis.length - 1) + (lapis[0].n >= 4 ? .01 : 0);
    for (const o of lapis) { const P = PLAT[o.id]; g += (P.g || luas(o.id) * 2 * .15 * .62 * BAHAN_BUMP[o.bh][1]) + o.n * .12; gesek += P.gesek || 0; tepi = Math.max(tepi, ...P.p.map(q => q[0] + o.x)); }
  }
  const r = { lapis, sekrup, rol, dmp, pr, pd, g, kaku: Math.min(1.08, kaku), gesek, tepi: Math.max(tepi, pr.x + dia / 2), otoR: !rol.some(h => h.id == c['lub' + X]), otoD: !dmp.some(h => h.id == c['dmp' + X]) };
  memoP.set(key, r); return r;
}
/* Rapikan sasis dan semua yang bergantung padanya. */
function rapiSasis(c) {
  if (!SASIS[c.sasis]) c.sasis = DEF.sasis;
  const S = SASIS[c.sasis];
  if (!S[9].includes(c.gir)) c.gir = S[9].reduce((a, b) => Math.abs(b - c.gir) < Math.abs(a - c.gir) ? b : a);
  if (!motorCocok(c, c.motor)) c.motor = c.motor == 'mach' ? 'hyper' : ['power', 'sprint', 'ultra', 'plasma'].includes(c.motor) ? 'mach' : 'light';
  c.susD = sahkan(c, true, c.susD) || 'p193:karbon:0';           // stik lurus muat di semua sasis
  c.susB = 'p412:karbon:' + (c.ekor == 'pendek' ? -5 : 0);      // akar selalu terpasang; buntut pendek = dimajukan 5 mm
}

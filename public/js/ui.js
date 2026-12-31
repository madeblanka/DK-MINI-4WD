'use strict';
/* DK Mini 4WD — garasi, editor lintasan, analisis, dan balapan. */
const B = document.body;
const koma = (v, d = 1) => String(+(+v).toFixed(d)).replace('.', ',');
const fmt = (n, d = 2) => n.toFixed(d).replace('.', ',');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const VER = 6;                                   // versi simpanan: versi baru memulai dari layout arena

/* ---------- Simpanan di browser ini ---------- */
const KUNCI = 'dkmini4wd', KUNCI_LAMA = 'tanjak3';   // kunci lama: nama game sebelumnya (Tanjak 4WD). Simpanan lama tetap terbaca, lalu disimpan di kunci baru
const sv = (() => { try { return JSON.parse(localStorage.getItem(KUNCI) || localStorage.getItem(KUNCI_LAMA)) || {}; } catch { return {}; } })();
const RKV = 3;                                   // versi garasi: 3 = semua part terpasang, tinggal disetel
const FIS = 11;                                   // versi fisika: 11 = tikungan kurang mengerem, roller belakang kecil lebih kencang di tikungan (uji timer FNToys); 10 = putaran dinamo dicocokkan dengan speed checker (Ultra-Dash break-in, gir 5:1 = 37 km/jam); 9 = patokan yang sama tetapi keliru memakai gir 3,5:1; 8 = dicocokkan dengan video lomba damper (gesekan tikungan, slope 12°, dinding jembatan); 7 = roller belakang ringless 13/17/19 dengan spacer atas, roller depan bawaan roller naga (6 = tegangan baterai susut selama balapan; 5 = dinamo per jenis sebagai motor DC, cengkeram menurut rasio selip). Catatan waktu dari versi lain dihapus
const muat = c => rapi({ ...DEF, ...(c && typeof c == 'object' ? rapi({ ...c }) : {}) });
/* Garasi: paling banyak 4 mobil, masing-masing dengan nama dan setelannya. Simpanan lama: setelan aktif jadi mobil 1, slot setelan jadi mobil berikutnya. */
const garasi = [0, 1, 2, 3].map(i => { const g = Array.isArray(sv.garasi) && sv.garasi[i]; return g && typeof g == 'object' && g.cfg ? { nama: String(g.nama || 'Mobil ' + (i + 1)).slice(0, 16), cfg: muat(g.cfg) } : null; });
if (!garasi.some(Boolean)) {
  garasi[0] = { nama: 'Mobil 1', cfg: muat(sv.cfg) };
  (Array.isArray(sv.slot) ? sv.slot : []).filter(c => c && typeof c == 'object').slice(0, 3).forEach((c, i) => { garasi[i + 1] = { nama: 'Mobil ' + (i + 2), cfg: muat(c) }; });
}
let aktif = garasi[sv.aktif] ? sv.aktif : garasi.findIndex(Boolean);
const cfg = { ...garasi[aktif].cfg };
const ta = sv.fis === FIS && sv.ta && typeof sv.ta == 'object' ? sv.ta : {};          // catatan time attack per lintasan: lima waktu terbaik
let jalurStart = [0, 1, 2].includes(sv.jalur) ? sv.jalur : 1, zoomG = 1, putarG = 0;
const rekor = sv.fis === FIS && sv.rekor && typeof sv.rekor == 'object' ? sv.rekor : {};
let snd = sv.snd !== false, trk = null, TR = null;
let nama = typeof sv.nama == 'string' && sv.nama.trim() ? sv.nama.trim().slice(0, 14) : 'Kamu';
let zoomI = [0, 1, 2, 3, 4].includes(sv.zoom) ? sv.zoom : 2, bodiLepas = sv.bodi !== false;   // di garasi bodi dilepas supaya komponen terlihat
suasana(sv.v === VER ? sv.tema : 'arena');
// mutu grafik: HP dan tablet mulai dari Ringan, komputer dari Tinggi. 'sendiri' = pemain mengatur efek satu per satu
const LAYAR_SENTUH = matchMedia('(pointer:coarse)').matches;
let mutu = ['ringan', 'sedang', 'tinggi', 'sendiri'].includes(sv.mutu) ? sv.mutu : LAYAR_SENTUH ? 'ringan' : 'tinggi';
if (mutu == 'sendiri') { if (sv.efek && typeof sv.efek == 'object') for (const k in efek) if (sv.efek[k] === false) efek[k] = false; terapkanEfek(); } else terapkanMutu(mutu);
const simpan = () => { garasi[aktif].cfg = { ...cfg }; try { localStorage.setItem(KUNCI, JSON.stringify({ v: VER, rk: RKV, fis: FIS, garasi, aktif, ta, jalur: jalurStart, snd, rekor, trk, nama, zoom: zoomI, tema, bodi: bodiLepas, efek, mutu })); } catch { } };
const sidik = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

let mode = 'garage', cars = [], show = null, shown = '', tab = 'sasis', snapCam = true;

/* ---------- Lintasan ---------- */
/* Buang isi yang tidak dikenal dari layout tersimpan, lalu jepit angkanya ke batas. */
function bersih(def) {
  const pot = [];
  for (const p of def.pot || []) {
    if (!p || !POT[p.j]) continue;
    const o = potBaru(p.j);
    for (const q of POT[p.j].p) { let v = +p[q.k]; if (!isFinite(v)) v = q.d; o[q.k] = q.o ? (q.o.includes(v) ? v : q.d) : Math.min(q.max, Math.max(q.min, v)); }
    pot.push(o);
  }
  if (!pot.length || pot[0].j != 'lurus') pot.unshift(potBaru('lurus'));
  if (pot[0].p < 54) pot[0].p = 54;              // kotak start perlu satu panel lurus
  if (!pot.some(p => p.j == 'ganti' || p.j == 'pelangi')) pot.push(potBaru('ganti'));
  return { id: def.id || 'sendiri', nama: def.nama || 'Buatan sendiri', lap: [3, 6, 9, 12].includes(def.lap) ? def.lap : 3, pot };
}
// waktu terbaik lomba sungguhan di layout bawaan ini (3 lap), kalau pemain pernah memberitahukannya; layout yang sudah diubah tidak punya
const btoAsli = () => { const l = LAYOUT.find(l => l.id == trk.id); return l && l.bto && TR.laps == 3 ? l.bto : 0; };
let petaLatar = null, petaXY = null;
function pasang(def) {
  const d = bersih(def), t = rakit(d);
  if (t.gagal) return t.warn.join(' ');
  trk = d; TR = t; dunia(TR); shown = ''; papan('DK MINI 4WD', '#ffcf40');
  petaLatar = document.createElement('canvas'); petaLatar.width = 300; petaLatar.height = 192; petaXY = peta(TR, petaLatar, 20, '#ffffff', 7);
  return '';
}

/* ---------- Isi tab garasi ---------- */
const MM = [[0, 'Tanpa'], [1.5, '1,5 mm'], [3, '3 mm']], REM = [[1, 'Tipis 1 mm'], [2, 'Sedang 2 mm'], [3, 'Tebal 3 mm']];
const dOpt = Object.entries(DAMP).filter(a => a[0] != 'kosong').map(([k, d]) => [k, d[0], d[1] ? `2 × ${koma(d[1])} g${d[2] ? '' : ', perkiraan'}` : '']);
const rOpt = Object.entries(ROL).map(([k, d]) => [k, d[0], d[8]]);
const kOpt = Object.entries(KOMPON).map(([k, a]) => [k, a[0], 'cengkeram ' + koma(a[2], 2)]), ukOpt = BAN.map(b => [b, NAMA_BAN[b], b + ' mm asli']);
const WARNA = [['#d9341a', 'Merah'], ['#1f6fd1', 'Biru'], ['#12a36b', 'Hijau'], ['#f39a1e', 'Jingga'], ['#e2df14', 'Kuning'], ['#7a3fc4', 'Ungu'], ['#f3f3ee', 'Putih'], ['#1f2a30', 'Hitam']];
const WARNA_SASIS = [['#232a30', 'Hitam'], ['#e9ecef', 'Putih'], ['#b3261e', 'Merah'], ['#1d4f9c', 'Biru'], ['#0f6b4a', 'Hijau'], ['#d69a1c', 'Kuning']];
const WARNA_VELG = [['#f0f0ea', 'Putih'], ['#1c1d1f', 'Hitam'], ['#ffc61a', 'Kuning'], ['#d9341a', 'Merah'], ['#1f6fd1', 'Biru'], ['#12a36b', 'Hijau']];
/* j = judul kelompok, k + o = kartu bergambar, k + t = pilihan teks, k + c = pilihan warna, s = tombol langkah, h = ukuran halus per 0,01 mm, w = saklar pakai atau tidak, u = susunan plat */
const vOpt = Object.entries(VELG).map(([k, a]) => [k, a[0], a[7]]), opsi = o => Object.entries(o).map(([k, a]) => [k, a[0]]), noOpt = o => Object.entries(o).map(([k, a]) => [k, a[0] + (a[3] ? ' · ' + a[3] : '')]);
const roda = (x, nm) => [
  { j: 'Roda ' + nm },
  { k: 'ban' + x, n: `Ukuran ban ${nm}`, d: '', o: ukOpt },
  { k: 'velg' + x, n: `Velg ${nm}`, d: '', o: vOpt, two: 1 },
  { h: 'vt' + x, n: `Bubut velg ${nm}`, d: 'Diameter pelek akhir, per 0,01 mm. Roda mengecil tanpa menipiskan karet' },
  { k: 'kom' + x, n: `Jenis ban ${nm}`, d: 'Makin keras makin kecil pantulannya. Ban licin selip saat start dan di tanjakan, tapi lincah di tikungan', o: kOpt },
  { k: 'putih' + x, n: `Warna ban ${nm}`, d: 'Hanya tampilan; sifat ban tetap mengikuti jenisnya', t: [[0, 'Sesuai jenisnya'], [1, 'Putih']] },
  { h: 'pot' + x, n: `Bubut ban ${nm}`, d: 'Diameter roda akhir, per 0,01 mm. Karet yang lebih tipis lebih sedikit memantul' },
  { k: 'balik' + x, n: `Pemasangan velg ${nm}`, d: '', t: [[0, 'Normal'], [1, 'Terbalik']] },
  { k: 'jrk' + x, n: `Jarak ban ${nm}`, d: 'Spacer di antara roda dan sasis. Mendorong roda ke luar', t: JARAK }];
const naga = x => c => ROL[c['rol' + x]][5] == 2;
const FORM = {
  sasis: [
    { k: 'sasis', n: 'Jenis sasis', d: '', o: Object.entries(SASIS).map(([k, s]) => [k, s[0], s[15]]) },
    { k: 'warnaSasis', n: 'Warna sasis', c: WARNA_SASIS },
    { k: 'warnaRol', n: 'Warna roller nium', d: 'Untuk roller depan dan belakang. Merah–biru: kiri biru, kanan merah, tiang di atas roller depan berwarna sebaliknya. Hanya tampilan', t: [['mb', 'Merah–biru'], ['perak', 'Perak'], ['emas', 'Emas']] },
    { j: 'Dinamo dan gir' },
    { k: 'motor', n: 'Dinamo', d: '', o: Object.entries(MOTOR).map(([k, m]) => [k, m[0], KELAS_MOTOR.tuned.includes(k) ? 'Tuned' : KELAS_MOTOR.dash.includes(k) ? 'Dash' : 'Dilarang lomba']) },
    { k: 'karakter', n: 'Karakter dinamo', d: 'Hasil break-in. Torsi: lebih kuat berakselerasi, putaran puncak turun. RPM: sebaliknya. Besarnya perkiraan', t: Object.entries(KARAKTER).map(([k, a]) => [k, a[0]]) },
    { k: 'gir', n: 'Gir', d: 'Angka kecil: kencang di lurusan, lambat berakselerasi', o: GIR.map(g => [g, koma(g) + ':1']) },
    { k: 'aki', n: 'Baterai', d: 'NiMH lebih ringan dan tegangannya tidak banyak turun saat dinamo menarik arus. Alkaline lebih berat; tegangan awalnya lebih tinggi tapi turun banyak di bawah beban, jadi start dan tarikannya lemah. Baterai yang baru dicas di atas 2,7 V kehilangan kelebihan tegangannya selama balapan, paling cepat dengan dinamo yang rakus arus', o: Object.entries(AKI).map(([k, a]) => [k, a[0], a[2] + ' g']) },
    { s: 'volt', n: 'Tegangan baterai', d: 'Tegangan tanpa beban. Makin tinggi makin kencang. Regulasi damper: sepasang baterai 1,2 V yang baru dicas boleh sampai 3,2 V' }],
  depan: [
    { u: 'D' },
    { j: 'Undergard' },
    { k: 'supD', n: 'Plat undergard', d: 'Plat Super X di bawah bumper. Karbon lebih ringan dan lebih kaku', t: noOpt(SUPX).filter(a => a[0] != 'tanpa'), pj: 1 },
    { k: 'spU', n: 'Spacer undergard', d: 'Makin tebal, undergard makin rendah: laju tertahan di kaki tanjakan dan lompatan lebih pendek. FNToys memakai satu ring di Super-II dan 3 mm di Super FM', t: SP_UNDER },
    { j: 'Roller depan' },
    { k: 'rolD', n: 'Jenis roller depan', d: 'Satu per sisi, di lubang paling pinggir. Regulasi damper: roller naga 13-12 atau ringless 13. Roller lain muncul di regulasi bebas', o: rOpt, two: 1 },
    { h: 'trimD', n: 'Ukuran roller depan', d: 'Kikis per 0,01 mm. Regulasi damper: paling banyak 0,5 mm', tk: 1 },
    { h: 'trimD2', n: 'Tingkat kecil roller depan', d: 'Hanya untuk roller naga', tk: 2 },
    { s: 'tekan', n: 'Derajat tiang roller', d: 'Tiang kanan dimiringkan ke depan sebesar ini, tiang kiri setengahnya. Makin miring makin menekan ke lintasan di tikungan, laju sedikit berkurang' },
    { k: 'kkD', n: 'Roller kanan', d: 'Karet mencengkeram pagar dan membantu di ganti jalur. Ringless lebih licin', t: [[0, 'Ringless'], [1, 'Karet']] },
    { k: 'amD', n: 'Permukaan roller depan', d: 'Dikasari: lebih menggigit pagar, lompatan sedikit lebih pendek', t: [[0, 'Halus'], [1, 'Dikasari']] },
    { k: 'spD', n: 'Spacer roller depan', d: '', t: MM },
    { j: 'Pemberat depan' },
    { k: 'depan', n: 'Jenis pemberat depan', d: 'Hidung lebih cepat turun', o: dOpt, two: 1 },
    { k: 'spPD', n: 'Spacer di bawah pemberat depan', d: '', t: SP_PD },
    { j: 'Tambahan' },
    { k: 'aero', n: 'Aerohimon', d: 'Pelat kecil di hidung. Angin menekannya, jadi hidung lebih cepat turun. Ukurannya perkiraan', t: [['tanpa', 'Tanpa'], ['pakai', 'Pakai']] },
    { k: 'remD', n: 'Spons rem depan', d: '', o: REM, w: 'pakaiD' }],
  tengah: [
    { k: 'sayap', n: 'Stay samping', d: 'Menentukan jarak pemberat dari tengah mobil', o: Object.entries(SAYAP_DAMPER).map(([k, a]) => [k, a[0], a[3]]) },
    { k: 'lubS', n: 'Lubang pemberat', d: 'Lubang depan memindahkan berat ke hidung, lubang belakang ke ekor', t: opsi(LUB_S) },
    { k: 'side', n: 'Jenis pemberat samping', d: 'Paling berperan meredam pantulan', o: dOpt, two: 1 },
    { k: 'tgS', n: 'Tinggi tiang', d: '', t: TIANG_B },
    { k: 'condong', n: 'Arah tiang', d: 'Condong ke depan memindahkan berat sedikit ke hidung, supaya lebih mudah nukik', t: [[0, 'Tegak'], [1, 'Condong ke depan']] },
    { k: 'spS', n: 'Posisi locknut', d: 'Locknut yang diturunkan memendekkan langkah semua pemberat', t: [[0, 'Di ujung tiang'], [3, 'Turun 3 mm'], [6, 'Turun 6 mm']] }],
  akar: [
    { k: 'ekor', n: 'Letak akar', d: 'Akar 15412 selalu terpasang. Long tail: roller dan pemberat lebih jauh ke belakang. Short tail: akar dimajukan 5 mm. Panjang mobil dihitung sampai tepi belakang brake stay', t: [['pendek', 'Short tail'], ['panjang', 'Long tail']] },
    { k: 'spA', n: 'Spacer akar', d: '', t: SP_AKAR },
    { j: 'Stik di atas akar' },
    { k: 'stikB', n: 'Jenis HG', d: 'Stik tempat roller belakang dipasang', t: noOpt(HG_STIK), pj: 1 },
    { k: 'lubSt', n: 'Lubang akar untuk stik', d: 'Lubang belakang memundurkan roller: lebih kokoh di tikungan, mobil lebih panjang', t: LUB_ST },
    { j: 'Super X dan brake stay' },
    { k: 'supB', n: 'Jenis Super X', d: 'Plat di bawah brake stay sebagai underguard belakang', t: noOpt(SUPX), pj: 1 },
    { k: 'brk', n: 'Jenis brake stay (breakpad)', d: 'Plat lebar di belakang-bawah stik roller, tempat spons rem ditempel. Pemberat belakang berdiri di lubangnya, tepat di belakang stik. Plat persegi digambar dari foto akar pemain; nama produknya belum saya pastikan', t: noOpt(BRK), pj: 1 },
    { j: 'Pemberat belakang' },
    { k: 'dmpBk', n: 'Lubang pemberat di brake stay', d: '', t: opsi(LUB_BK) },
    { k: 'belakang', n: 'Jenis pemberat belakang', d: 'Menahan hidung supaya tidak terlalu nukik', o: dOpt, two: 1 },
    { k: 'tgB', n: 'Tinggi tiang pemberat belakang', d: 'Tiang tinggi memberi langkah lebih besar: lebih meredam, titik berat sedikit naik', t: TIANG_B },
    { j: 'Roller belakang' },
    { k: 'rolB', n: 'Ukuran roller belakang', d: 'Ringless, dua per sisi: bawah dan atas, ukurannya sama. Makin besar roller makin mengerem di tikungan. Uji timer FNToys di lintasan yang isinya belokan: 13 paling kencang, 17 lebih lambat sekitar 0,9%, 19 sekitar 1,3%. 19 juga paling berat di ekor; 17 paling banyak dipakai', t: ROL_BLK.map(k => [k, ROL[k][1] + ' mm']) },
    { k: 'spL', n: 'Spacer bawah', d: 'Spacer di antara stik dan roller bawah. Makin tebal, roller bawah makin rendah: mobil harus terangkat lebih tinggi sebelum lepas dari pagar', t: SP_ATAS },
    { k: 'spB', n: 'Spacer atas', d: 'Spacer di bawah roller atas, di atas spacer 12 mm. Makin tebal, roller atas makin tinggi: lebih kuat menahan mobil yang miring, titik berat sedikit naik', t: SP_ATAS },
    { h: 'trimB', n: 'Kikis roller bawah', d: 'Diameter akhir, per 0,01 mm. Regulasi damper: paling banyak 0,5 mm', tk: 1 },
    { h: 'trimA', n: 'Kikis roller atas', d: 'Diameter akhir, per 0,01 mm', tk: 1 },
    { k: 'amB', n: 'Permukaan roller belakang', d: 'Dikasari di keempat roller, berguna di lintasan baru yang licin', t: [[0, 'Halus'], [1, 'Dikasari']] },
    { k: 'warnaRolB', n: 'Warna roller belakang', d: 'Untuk keempat roller belakang. Hanya tampilan', t: [['ikut', 'Sama dengan depan'], ['biru', 'Biru muda'], ['ungu', 'Ungu']] },
    { j: 'Spons rem' },
    { k: 'remB', n: 'Spons rem belakang', d: '', o: REM, w: 'pakaiB' }],
  roda: [...roda('D', 'depan'), ...roda('B', 'belakang'), { k: 'warnaVelg', n: 'Warna velg plastik', c: WARNA_VELG }],
  bodi: [
    { k: 'bodi', n: 'Bentuk bodi', d: 'Rancangan sendiri, bukan bodi Tamiya. Lebar hidung dan ekornya menentukan pemberat mana yang masih muat', o: Object.entries(BODI).map(([k, d]) => [k, d[0], d[1]]) },
    { k: 'warna', n: 'Warna bodi', c: WARNA }],
  cek: [], lintasan: [], analisis: []
};
/* tab: [id, nama, kamera garasi [sudut, jarak, tinggi, geser]] */
const TAB = [['sasis', 'Sasis & dinamo', null], ['depan', 'Depan', [.55, 2.2, 2.0, .3]], ['tengah', 'Tengah', [1.35, 2.4, 2.0, 0]], ['akar', 'Akar', [2.65, 2.2, 1.9, -.3]], ['roda', 'Velg & ban', [1.35, 2.5, 1.5, 0]],
  ['bodi', 'Bodi', null], ['cek', 'Cek', null], ['analisis', 'Analisis', null], ['lintasan', 'Lintasan', null]];
/* tombol langkah: st = besar langkah, daftar = nilai yang boleh, balik = tombol + mengurangi angka simpanan, aktif = kapan dipakai */
const LANGKAH = { volt: { st: .1, min: () => 2.4, max: () => 3.2, teks: c => koma(c.volt) + ' V' }, tekan: { st: 1, min: () => 0, max: () => 10, teks: c => c.tekan + '°' } };
/* ukuran halus: [diameter asli, batas pengecilan, kapan dipakai] */
const HALUS = {
  potD: [c => c.banD - c.vtD, c => potMaks(c, 'D'), () => true], potB: [c => c.banB - c.vtB, c => potMaks(c, 'B'), () => true],
  vtD: [c => VELG[c.velgD][3], () => VT_MAKS, () => true], vtB: [c => VELG[c.velgB][3], () => VT_MAKS, () => true],
  ...Object.fromEntries(['D', 'B', 'A'].map(X => ['trim' + X, [c => ROL[c['rol' + X]][1], () => ROL_TRIM, () => true]])), trimD2: [c => ROL[c.rolD][1] - 1, () => ROL_TRIM, naga('D')]      // tingkat kecil hanya ada di roller naga depan
};
const aturHalus = (k, dia) => { const [a, m] = HALUS[k]; if (isFinite(dia)) cfg[k] = +Math.min(m(cfg), Math.max(0, a(cfg) - dia)).toFixed(2); rapi(cfg); };
const langkah = (k, arah) => {                   // arah +1 atau −1 pada nilai simpanan
  const L = LANGKAH[k];
  cfg[k] = +Math.min(L.max(cfg), Math.max(L.min(cfg), cfg[k] + arah * L.st)).toFixed(2);
};
/* satu ujung mobil: gambar lubang dari atas, pilihan lubang, daftar lapisan, dan kartu plat */
const gbrPlat = (p, ay) => { const d = q => 'M' + q.map(a => `${a[1]} ${a[0] * ay}`).join('L') + 'Z';   // bentuk plat dari atas dengan semua lubangnya
  return `<svg class="gp" viewBox="-54 -17 108 34" aria-hidden="true">${(p.potong ? [1, -1].map(t => p.p.map(a => [a[0], a[1] * t])) : [setangkup(p.p)]).map(q => `<path d="${d(q)}"/>`).join('')}${p.l.map(h => (h.z ? [1, -1] : [1]).map(t => `<circle class="${h.w}" cx="${h.z * t}" cy="${h.x * ay}" r="1.5"/>`).join('')).join('')}</svg>`; };
const bagianPlat = X => { const dp = X == 'D', nm = dp ? 'depan' : 'belakang'; return `<h3>${dp ? 'Stik depan' : 'Akar belakang'}</h3><section class="f plt" data-u="${X}"><small>Ketuk lubang di gambar, atau pakai tombol di bawahnya. Emas: terisi sekrup. Biru: lubang roller, hanya di pinggir. Daerah jingga: tempat pemberat, agak ke tengah. Garis putus: batas lebar 105 mm.</small>
  <svg viewBox="-58 -21 116 42" role="img" aria-label="Lubang bumper ${nm} dari atas"></svg>
  <div class="seg md"><button data-md="rol">Ketuk untuk roller</button><button data-md="dmp">Ketuk untuk pemberat</button></div>
  ${[['rol', 'Lubang roller'], ['dmp', 'Lubang pemberat']].map(([k, n]) => `<label>${n} ${nm}</label><div class="stp"><button data-hl="${k}" data-ar="-1" aria-label="${n} ${nm} sebelumnya">‹</button><output data-o="${k}"></output><button data-hl="${k}" data-ar="1" aria-label="${n} ${nm} berikutnya">›</button></div>`).join('')}
  ${dp ? `<b>Lapisan terpasang</b><ol class="lps"></ol><p class="pesan" aria-live="polite"></p>
  <b>Tambah plat</b><div class="cards">${Object.entries(PLAT).filter(a => a[1].d).map(([k, p]) => `<button data-tp="${k}">${gbrPlat(p, -1)}${p.n}<small>${p.no || 'Umum'}</small><small class="ket"></small></button>`).join('')}</div>` : ''}</section>`; };
const bagian = s => s.j ? `<h3>${s.j}</h3>` : s.u ? bagianPlat(s.u)
  : s.h ? `<section class="f" data-f="${s.h}"><label for="h-${s.h}"><b>${s.n}</b></label><small>${s.d}</small><div class="hls">${[-.1, -.01].map(q => `<button data-h="${s.h}" data-q="${q}" aria-label="${s.n}: kurangi ${koma(-q, 2)} mm">−${koma(-q, 2)}</button>`).join('')}<input id="h-${s.h}" data-hi="${s.h}" inputmode="decimal" autocomplete="off">${[.01, .1].map(q => `<button data-h="${s.h}" data-q="${q}" aria-label="${s.n}: tambah ${koma(q, 2)} mm">+${koma(q, 2)}</button>`).join('')}</div><small class="ha"></small></section>`
  : s.s ? `<section class="f" data-f="${s.s}"><b>${s.n}</b><small>${s.d}</small><div class="stp"><button data-s="${s.s}" data-d="-1" aria-label="${s.n}: kurangi">−</button><output id="o-${s.s}"></output><button data-s="${s.s}" data-d="1" aria-label="${s.n}: tambah">+</button></div></section>`
  : s.c ? `<section class="f" data-f="${s.k}"><b>${s.n}</b><div class="seg cols">${s.c.map(([c, n]) => `<button data-k="${s.k}" data-v="${c}" aria-label="${n}" style="background:${c}"></button>`).join('')}</div></section>`
  : s.t ? `<section class="f" data-f="${s.k}"><b>${s.n}</b><small>${s.d}</small><div class="seg${s.pj ? ' pj' : ''}">${s.t.map(([v, l]) => `<button data-k="${s.k}" data-v="${v}">${l}</button>`).join('')}</div></section>`
  : `<section class="f" data-f="${s.k}"><div class="h"><b>${s.n}</b>${s.w ? `<button class="sw" role="switch" data-w="${s.w}" aria-label="${s.n}"></button>` : ''}</div><small>${s.d}</small><div class="cards${s.two ? ' two' : ''}">${s.o.map(([v, l, x]) => `<button data-k="${s.k}" data-v="${v}"><img alt="" data-i="${s.k}|${v}">${l}${x ? `<small class="${/lomba/.test(x) ? 'ban' : ''}">${x}</small>` : ''}</button>`).join('')}</div></section>`;
$('tabs').innerHTML = TAB.map(t => `<button data-t="${t[0]}">${t[1]}</button>`).join('');
$('form').innerHTML = TAB.map(t => `<div data-p="${t[0]}">` + FORM[t[0]].map(bagian).join('')
  + (t[0] == 'bodi' ? '<section class="f"><label for="nama"><b>Nama di papan balapan</b></label><input type="text" id="nama" maxlength="14" autocomplete="off" spellcheck="false"></section>' : '') + '</div>').join('');
/* Garasi ringkas: tiap setelan tampil sebagai satu baris berisi nama dan pilihan sekarang. Diketuk, baru pilihannya terbuka; setelan lain di tab itu menutup. */
for (const f of $('form').querySelectorAll('section.f')) {
  const plt = f.classList.contains('plt'), b = plt ? null : f.querySelector('b'), jd = plt ? (f.dataset.u == 'D' ? 'Susunan plat dan lubang' : 'Lubang roller dan pemberat') : b && b.textContent;
  if (!jd) continue;
  const j = document.createElement('button'); j.type = 'button'; j.className = 'jdl'; j.setAttribute('aria-expanded', 'false');
  j.innerHTML = `<b>${esc(jd)}</b><span class="nl"></span><i aria-hidden="true"></i>`;
  if (b) { b.hidden = true; const inp = f.querySelector('input'); if (inp && !inp.getAttribute('aria-label')) inp.setAttribute('aria-label', jd); }
  f.classList.add('lp'); f.prepend(j);
}
$('form').addEventListener('click', e => {
  const j = e.target.closest('.jdl'); if (!j) return;
  const f = j.parentNode, mau = !f.classList.contains('buka');
  for (const x of f.parentNode.querySelectorAll('.f.lp.buka')) { x.classList.remove('buka'); x.firstChild.setAttribute('aria-expanded', 'false'); }
  if (mau) { f.classList.add('buka'); j.setAttribute('aria-expanded', 'true'); j.scrollIntoView({ block: 'start' }); }
  play('saklar', .3);
});
/* isi ringkasan di tiap baris: pilihan yang sedang dipakai */
function ringkasForm() {
  for (const f of $('form').querySelectorAll('section.f.lp')) {
    const nl = f.firstChild.querySelector('.nl'), sw = f.querySelector('[data-w]'), p = f.querySelector('[data-v][aria-pressed=true]');
    let t = '';
    if (sw && sw.getAttribute('aria-checked') != 'true') t = 'Tidak dipakai';
    else if (f.classList.contains('plt')) t = [...f.querySelectorAll('output')].map(o => o.textContent.trim()).filter(Boolean).join(' · ');
    else if (p && p.parentNode.classList.contains('cols')) { nl.innerHTML = `<i class="wr" style="background:${esc(p.dataset.v)}"></i>`; continue; }
    else if (p) t = [...p.childNodes].filter(n => n.nodeType == 3).map(n => n.textContent).join(' ').trim() || p.textContent.trim();
    else { const o = f.querySelector('output'), i = f.querySelector('input[data-hi]'); t = o ? o.textContent.trim() : i && i.value ? i.value + ' mm' : ''; }
    nl.textContent = t;
  }
}
$('nama').value = nama;
$('nama').addEventListener('change', e => { nama = e.target.value.trim().slice(0, 14) || 'Kamu'; e.target.value = nama; simpan(); });
function buka(t) {
  tab = t; snapCam = false;
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.t == t);
  for (const p of $('form').children) p.hidden = p.dataset.p != t;
  $('cek').hidden = t != 'cek'; $('lin').hidden = t != 'lintasan'; $('ana').hidden = t != 'analisis'; $('opts').scrollTop = 0;
  if (TR) mobil();
}
/* Mobil pajangan di meja putar. Di tab Bodi bodinya selalu terpasang. */
function mobil() {
  if (mode != 'garage' && mode != 'lobi') return;
  const pakaiBodi = mode == 'garage' && tab == 'bodi' || !bodiLepas, key = JSON.stringify(cfg) + pakaiBodi;
  if (key != shown) { if (show) drop(show); show = carMesh(cfg.warna, cfg, pakaiBodi); show.position.copy(PED); shown = key; }
  $('bBodi').textContent = bodiLepas ? 'Pasang bodi' : 'Lepas bodi'; $('bBodi').hidden = tab == 'bodi';
}
$('bBodi').onclick = () => { bodiLepas = !bodiLepas; play('saklar', .35); mobil(); simpan(); };
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { buka(b.dataset.t); b.scrollIntoView({ block: 'nearest', inline: 'center' }); } };
$('form').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.w) cfg[b.dataset.w] = !cfg[b.dataset.w];
  else if (b.dataset.h) { const k = b.dataset.h; aturHalus(k, HALUS[k][0](cfg) - cfg[k] + +b.dataset.q); }
  else if (b.dataset.s) langkah(b.dataset.s, +b.dataset.d * (LANGKAH[b.dataset.s].balik ? -1 : 1));
  else if (b.dataset.k) { const v = b.dataset.v, k = b.dataset.k, lama = { ...cfg }; cfg[k] = isNaN(v) ? v : +v; if (k == 'aki') cfg.volt = AKI[cfg.aki][1]; rapi(cfg); if (k == 'sasis') pesanSasis(lama); }
  else return;
  play('saklar', .35); sync();
});

$('form').addEventListener('change', e => { const k = e.target.dataset.hi; if (!k) return; aturHalus(k, parseFloat(e.target.value.replace(',', '.'))); play('saklar', .35); sync(); });

/* ---------- Susunan plat ---------- */
const SVGW = { frp: '#22262b', karbon: '#3d4650', pvc: '#d5dade' };
let ketuk = { D: 'rol', B: 'rol' }, sasisMsg = '';
function pesanSasis(l) {                         // beri tahu apa yang ikut berubah saat sasis diganti
  const a = [];
  { const n = uraiPlat(l.susD).length - uraiPlat(cfg.susD).length; if (n > 0) a.push(`${n} stik depan dilepas karena lubangnya tidak cocok`); else if (uraiPlat(l.susD).map(o => o.id).join() != uraiPlat(cfg.susD).map(o => o.id).join()) a.push('stik depan diganti ke stik lurus'); }
  if (l.motor != cfg.motor) a.push('motor diganti ke ' + namaMotor(cfg)); if (l.gir != cfg.gir) a.push('gir diganti ke ' + koma(cfg.gir) + ':1');
  sasisMsg = a.length ? ' Ikut berubah: ' + a.join(', ') + '.' : '';
}
const namaSrc = (h, u) => h.src < 0 ? 'sasis' : `lapis ${h.src + 1}`;
function platUI() {
  for (const el of document.querySelectorAll('.plt')) {
    const X = el.dataset.u, dp = X == 'D', u = ujung(cfg, dp), ay = dp ? -1 : 1, dia = ROL[cfg['rol' + X]][1] - cfg['trim' + X];
    const S = SASIS[cfg.sasis], w = Math.max(...S[12]) + 3.5, dua = (h, f) => (h.z ? [1, -1] : [1]).map(t => f(h.z * t, h.x * ay)).join('');
    const jl = p => 'M' + p.map(q => `${q[1]} ${q[0] * ay}`).join('L') + 'Z', ada = u.lapis.length > 0;
    let g = [1, -1].map(t => `<rect class="zn" x="${t > 0 ? ZONA[0] : -ZONA[1]}" y="-21" width="${ZONA[1] - ZONA[0]}" height="42"/>`).join('') + `<path class="bts" d="M-52.5 -21V21M52.5 -21V21"/>`;
    g += `<path class="ss" d="${jl(setangkup(dp ? [[-20, 0], [-20, 15], [-9, 24], [-7, 38], [-4, w], [3.5, w], [5, 34], [5, 0]] : ada ? [[-20, 0], [-20, 19], [-4, 19], [4, 12], [4, 0]] : [[-20, 0], [-20, 19], [-4, 21], [-3, w], [5, w], [6, 18], [6, 0]]))}"/>`;
    for (const o of u.lapis) { const p = PLAT[o.id].p.map(q => [q[0] + o.x, q[1]]), a = `fill="${SVGW[o.bh]}"`; g += PLAT[o.id].potong ? [1, -1].map(t => `<path class="pl" ${a} d="${jl(p.map(q => [q[0], q[1] * t]))}"/>`).join('') : `<path class="pl" ${a} d="${jl(setangkup(p))}"/>`; }
    const semua = [...lubangSasis(cfg, dp, ada).map(h => ({ ...h, src: -1 })), ...u.lapis.flatMap(lubangPlat)];
    g += semua.map(h => dua(h, (x, y) => `<circle class="${h.w}" cx="${x}" cy="${y}" r="1"/>`)).join('') + u.sekrup.map(h => dua(h, (x, y) => `<circle class="sk" cx="${x}" cy="${y}" r="1.7"/>`)).join('');
    g += dua(u.pr, (x, y) => `<circle class="rl" cx="${x}" cy="${y}" r="${dia / 2}"/><circle class="rp" cx="${x}" cy="${y}" r="1.4"/>`);
    g += dua(u.pd, (x, y) => `<circle class="dp" cx="${x}" cy="${y}" r="4"/>`);
    el.querySelector('svg').innerHTML = g;
    for (const b of el.querySelectorAll('[data-md]')) b.setAttribute('aria-pressed', b.dataset.md == ketuk[X]);
    el.querySelector('[data-o=rol]').textContent = `${koma(u.pr.z * 2)} mm di ${namaSrc(u.pr)}, lebar mobil ${koma(u.pr.lebar - cfg['trim' + X], 2)} mm`;
    el.querySelector('[data-o=dmp]').textContent = u.dmp.length ? `${koma(u.pd.z * 2)} mm di ${namaSrc(u.pd)}` : 'Tidak ada lubang bebas di tengah';
    for (const b of el.querySelectorAll('[data-hl]')) { const d = b.dataset.hl == 'rol' ? [u.rol, u.pr] : [u.dmp, u.pd], i = d[0].findIndex(h => h.id == d[1].id) + +b.dataset.ar; b.disabled = i < 0 || i >= d[0].length; }
    if (!dp) continue;
    el.querySelector('.lps').innerHTML = `<li><span><b>Bumper ${S[0]}</b><small>${ada && !dp ? 'Stay bawaan dilepas' : 'Bawaan sasis'}</small></span></li>` + u.lapis.map((o, i) => { const P = PLAT[o.id], q = posisi(o.id, dasarSampai(cfg, dp, u.lapis, i)), n = q.findIndex(a => a.x == o.x);
      return `<li><span><b>${i + 1}. ${P.n}</b><small>${P.no ? P.no + ', ' : ''}${o.n} sekrup${o.x ? `, geser ${koma(Math.abs(o.x))} mm ke ${o.x > 0 ? 'luar' : 'dalam'}` : ''}</small></span><button data-bh="${i}" aria-label="Ganti bahan ${P.n}" ${P.bh.length < 2 ? 'disabled' : ''}>${BAHAN_BUMP[o.bh][0]}</button><button data-gs="${i}" data-ar="-1" aria-label="Geser ${P.n} ke dalam" ${n <= 0 ? 'disabled' : ''}>${dp ? '↓' : '↑'}</button><button data-gs="${i}" data-ar="1" aria-label="Geser ${P.n} ke luar" ${n >= q.length - 1 ? 'disabled' : ''}>${dp ? '↑' : '↓'}</button><button data-hp="${i}" aria-label="Lepas ${P.n}" ${u.lapis.length < 2 ? 'disabled' : ''}>✕</button></li>`; }).join('');
    for (const b of el.querySelectorAll('[data-tp]')) { const penuh = u.lapis.length >= MAKS_LAPIS, q = penuh ? [] : posisi(b.dataset.tp, dasarSampai(cfg, dp, u.lapis, u.lapis.length)); b.disabled = !q.length;
      b.lastElementChild.textContent = penuh ? 'Sudah 3 lapis' : q.length ? q.length > 1 ? `Cocok, ${q.length} posisi` : 'Cocok' : 'Lubang tidak cocok'; }
  }
}
function ubahPlat(X, fn) {
  const a = uraiPlat(cfg['sus' + X]), n = a.length, tambah = fn(a) || 0; cfg['sus' + X] = tulisPlat(a); cfg['lub' + X] = cfg['dmp' + X] = ''; rapi(cfg);
  const hilang = n + tambah - uraiPlat(cfg['sus' + X]).length;
  document.querySelector(`.plt[data-u=${X}] .pesan`).textContent = hilang > 0 ? `${hilang} plat di atasnya ikut lepas karena lubangnya tidak lagi bertemu.` : '';
}
$('form').addEventListener('click', e => {
  const el = e.target.closest('.plt'); if (!el) return;
  const X = el.dataset.u, dp = X == 'D', b = e.target.closest('button'), sv = e.target.closest('svg:not(.gp)');
  if (sv) {                                      // cari lubang terdekat dari titik ketukan, kiri dan kanan sama
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(sv.getScreenCTM().inverse()), u = ujung(cfg, dp), rol = ketuk[X] == 'rol';
    let m = 7, k = null; for (const h of rol ? u.rol : u.dmp) { const d = Math.hypot(Math.abs(p.x) - h.z, p.y * (dp ? -1 : 1) - h.x) - h.src * .01; if (d < m) { m = d; k = h; } }
    if (!k) return; cfg[(rol ? 'lub' : 'dmp') + X] = k.id;
  } else if (!b) return;
  else if (b.dataset.md) ketuk[X] = b.dataset.md;
  else if (b.dataset.hl) { const u = ujung(cfg, dp), rol = b.dataset.hl == 'rol', d = rol ? u.rol : u.dmp, i = d.findIndex(h => h.id == (rol ? u.pr : u.pd).id) + +b.dataset.ar; if (d[i]) cfg[(rol ? 'lub' : 'dmp') + X] = d[i].id; }
  else if (b.dataset.tp) ubahPlat(X, a => { const q = posisi(b.dataset.tp, dasarSampai(cfg, dp, a, a.length)).reduce((s, t) => t.n > s.n || t.n == s.n && Math.abs(t.x) < Math.abs(s.x) ? t : s); a.push({ id: b.dataset.tp, bh: PLAT[b.dataset.tp].bh[0], x: q.x }); return 1; });
  else if (b.dataset.bh) ubahPlat(X, a => { const o = a[b.dataset.bh], l = PLAT[o.id].bh; o.bh = l[(l.indexOf(o.bh) + 1) % l.length]; });
  else if (b.dataset.gs) ubahPlat(X, a => { const i = +b.dataset.gs, q = posisi(a[i].id, dasarSampai(cfg, dp, a, i)), n = q.findIndex(t => t.x == a[i].x) + +b.dataset.ar; if (q[n]) a[i].x = q[n].x; });
  else if (b.dataset.hp) ubahPlat(X, a => { a.splice(+b.dataset.hp, 1); return -1; });
  else return;
  play('saklar', .35); sync();
});

/* ---------- Tab Lintasan: layout siap pakai dan editor ---------- */
let pilih = -1;                                  // potongan yang sedang dibuka
const mini = {};
const gambarLayout = l => { if (!mini[l.id]) { const c = document.createElement('canvas'); c.width = 320; c.height = 200; peta(rakit(l), c, 20); mini[l.id] = c.toDataURL(); } return mini[l.id]; };
$('lapSeg').innerHTML = [3, 6, 9, 12].map(n => `<button data-lap="${n}">${n} lap</button>`).join('');
$('tambah').innerHTML = ['lurus', 'kiri', 'kanan', 'slope', 'meja', 'dragon', 'ombak', 'naik', 'turun'].map(j => `<button data-add="${j}">${POT[j].n}</button>`).join('');
function lintasanUI(pesan = '') {
  for (const b of $('tema').children) b.setAttribute('aria-pressed', b.dataset.tema == tema);
  $('lay').innerHTML = LAYOUT.map(l => `<button data-lay="${l.id}" aria-pressed="${trk.id == l.id}"><img alt="" src="${gambarLayout(l)}">${l.nama}<small>${l.ket}</small></button>`).join('');
  for (const b of $('lapSeg').children) b.setAttribute('aria-pressed', +b.dataset.lap == trk.lap);
  $('lapInfo').textContent = `Satu lap ${fmt(TR.L)} m, jadi balapan ini ${fmt(TR.L * TR.laps, 1)} m. Tiap lap mobil pindah jalur.`;
  const nG = trk.pot.filter(p => p.j == 'ganti' || p.j == 'pelangi').length;
  $('pots').innerHTML = trk.pot.map((p, i) => {
    const kunci = i == 0, par = i != pilih ? '' : '<div class="par">' + POT[p.j].p.map(q => q.o
      ? `<div class="pil"><label>${q.l}</label><div class="seg">${q.o.map((v, n) => `<button data-pk="${q.k}" data-pv="${v}" aria-pressed="${p[q.k] == v}">${q.lb ? q.lb[n] : v + q.u}</button>`).join('')}</div></div>`
      : `<label>${q.l}${q.u ? ' (' + q.u + ')' : ''}<input type="number" inputmode="decimal" id="pp-${i}-${q.k}" data-pk="${q.k}" min="${q.min}" max="${q.max}" step="any" value="${p[q.k]}"></label>`).join('') + '</div>';
    return `<li data-i="${i}" aria-current="${i == pilih}"><div class="row"><button class="nm" aria-expanded="${i == pilih}"><b>${i + 1}. ${POT[p.j].n}${kunci ? ' (start)' : ''}</b> <span>${potTeks(p)}</span></button>`
      + `<button class="ic" data-up aria-label="Naikkan urutan" ${i < 2 ? 'disabled' : ''}>↑</button><button class="ic" data-dn aria-label="Turunkan urutan" ${kunci || i == trk.pot.length - 1 ? 'disabled' : ''}>↓</button>`
      + `<button class="ic" data-del aria-label="Hapus potongan" ${kunci || (p.j == 'ganti' || p.j == 'pelangi') && nG < 2 ? 'disabled' : ''}>✕</button></div>${par}</li>`;
  }).join('');
  const auto = TR.pot.filter(p => p.auto);
  $('otomatis').textContent = auto.length ? 'Penutup otomatis: ' + auto.map(p => POT[p.j].n.toLowerCase() + ' ' + potTeks(p)).join(', ') + '.' : '';
  $('trkWarn').textContent = [pesan, ...TR.warn].filter(Boolean).join(' ');
}
/* Terapkan satu perubahan ke daftar potongan; kalau lintasannya tidak bisa dirakit, perubahan dibatalkan. */
function ubah(fn) {
  const pot = trk.pot.map(p => ({ ...p })); fn(pot);
  const pesan = pasang({ id: 'sendiri', nama: 'Buatan sendiri', lap: trk.lap, pot });
  lintasanUI(pesan); sync();
}
$('tema').onclick = e => { const b = e.target.closest('[data-tema]'); if (!b || b.dataset.tema == tema) return; suasana(b.dataset.tema); pasang(trk); play('saklar', .35); lintasanUI(); sync(); };
$('lay').onclick = e => { const b = e.target.closest('[data-lay]'); if (!b) return; pilih = -1; pasang(LAYOUT.find(l => l.id == b.dataset.lay)); play('saklar', .35); lintasanUI(); sync(); };
$('lapSeg').onclick = e => { const b = e.target.closest('[data-lap]'); if (!b) return; pasang({ ...trk, lap: +b.dataset.lap }); play('saklar', .35); lintasanUI(); sync(); };
$('tambah').onclick = e => { const b = e.target.closest('[data-add]'); if (!b) return; const at = pilih > 0 ? pilih + 1 : trk.pot.length; pilih = at; ubah(pot => pot.splice(at, 0, potBaru(b.dataset.add))); play('saklar', .35); };
$('pots').onclick = e => {
  const b = e.target.closest('button'), li = e.target.closest('li'); if (!b || !li) return;
  const i = +li.dataset.i;
  if (b.classList.contains('nm')) { pilih = pilih == i ? -1 : i; lintasanUI(); return; }
  if (b.dataset.pk) ubah(pot => { pot[i][b.dataset.pk] = +b.dataset.pv; });
  else if ('up' in b.dataset) { pilih = i - 1; ubah(pot => pot.splice(i - 1, 0, pot.splice(i, 1)[0])); }
  else if ('dn' in b.dataset) { pilih = i + 1; ubah(pot => pot.splice(i + 1, 0, pot.splice(i, 1)[0])); }
  else if ('del' in b.dataset) { pilih = -1; ubah(pot => pot.splice(i, 1)); }
  play('saklar', .35);
};
$('pots').addEventListener('change', e => { const li = e.target.closest('li'), k = e.target.dataset.pk; if (!li || !k) return; const v = parseFloat(e.target.value); if (isFinite(v)) ubah(pot => { pot[+li.dataset.i][k] = v; }); else lintasanUI(); });

/* ---------- Tab Cek: regulasi, angka sendiri, simpanan, sumber ---------- */
$('reg').onclick = e => { const b = e.target.closest('[data-reg]'); if (b && !b.disabled) { cfg.regulasi = b.dataset.reg; play('saklar', .35); sync(); } };
const ANGKA = ['xGir', 'xRpm', 'xTorsi', 'xEta', 'xBobot'];
for (const k of ANGKA) $(k).addEventListener('change', e => { const v = parseFloat(e.target.value), a = +e.target.min, b = +e.target.max; cfg[k] = isFinite(v) && v != 0 ? Math.min(b, Math.max(a, v)) : 0; sync(); });
const ukuranBan = c => { const a = c.banD - c.vtD - c.potD, b = c.banB - c.vtB - c.potB; return a == b ? koma(a, 2) : koma(a, 2) + '/' + koma(b, 2); };
const ringkas = c => `${SASIS[c.sasis][0]}, ${namaMotor(c)}, gir ${koma(c.gir)}:1, ban ${ukuranBan(c)} mm`;
const pakaiMobil = i => { garasi[aktif].cfg = { ...cfg }; aktif = i; for (const k in cfg) delete cfg[k]; Object.assign(cfg, muat(garasi[i].cfg)); };
let hapusI = -1;
function slots() {
  const penuh = garasi.every(Boolean), satu = garasi.filter(Boolean).length < 2;
  $('slots').innerHTML = garasi.map((g, i) => g
    ? `<div class="${i == aktif ? 'on' : ''}"><label>Mobil ${i + 1}<input type="text" maxlength="16" data-nm="${i}" value="${esc(g.nama)}" autocomplete="off" spellcheck="false"></label><small>${ringkas(i == aktif ? cfg : g.cfg)}</small><div class="b">${i == aktif ? '<span>Sedang dipakai</span>' : `<button data-l="${i}">Pakai</button>`}<button data-c="${i}" ${penuh ? 'disabled' : ''}>Salin</button><button data-x="${i}" ${satu ? 'disabled' : ''}>${hapusI == i ? 'Yakin hapus?' : 'Hapus'}</button></div></div>`
    : `<div class="ksg"><span>Slot ${i + 1} kosong</span><button data-n="${i}">Buat mobil baru</button><button data-f="${i}">FM-A kuning (foto)</button><button data-g="${i}">FM-A redlame 17 (foto)</button></div>`).join('');
}
$('slots').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.l) pakaiMobil(+d.l);
  else if (d.c) { const j = garasi.findIndex(g => !g); if (j < 0) return; garasi[j] = { nama: (garasi[d.c].nama + ' salinan').slice(0, 16), cfg: { ...(+d.c == aktif ? cfg : garasi[d.c].cfg) } }; }
  else if (d.n) { garasi[d.n] = { nama: 'Mobil ' + (+d.n + 1), cfg: rapi({ ...DEF }) }; pakaiMobil(+d.n); }
  else if (d.f) { garasi[d.f] = { nama: 'FM-A foto', cfg: rapi({ ...DEF, ...CONTOH_FMA }) }; pakaiMobil(+d.f); }      // setelan contoh dari foto mobil pemain
  else if (d.g) { garasi[d.g] = { nama: 'FM-A redlame 17', cfg: rapi({ ...DEF, ...CONTOH_FMA2 }) }; pakaiMobil(+d.g); }  // mobil kedua di foto: stik red lamé, roller 17
  else if (d.x) { const i = +d.x;
    if (hapusI != i) { hapusI = i; slots(); $('slots').querySelector(`[data-x="${i}"]`).focus(); return; }       // ketuk kedua baru menghapus
    garasi[i] = null; if (i == aktif) { aktif = garasi.findIndex(Boolean); for (const k in cfg) delete cfg[k]; Object.assign(cfg, muat(garasi[aktif].cfg)); } }
  else return;
  hapusI = -1; play('saklar', .35); slots(); sync();
};
$('slots').addEventListener('change', e => { const i = e.target.dataset.nm; if (i == null) return; garasi[i].nama = e.target.value.trim().slice(0, 16) || 'Mobil ' + (+i + 1); e.target.value = garasi[i].nama; sync(); });
$('kls').onclick = e => { const b = e.target.closest('[data-kls]'); if (b) { cfg.kelas = b.dataset.kls; play('saklar', .35); sync(); } };
$('bDef').onclick = () => { Object.assign(cfg, DEF, { sasis: cfg.sasis, warna: cfg.warna, regulasi: cfg.regulasi }); rapi(cfg); play('saklar', .35); sync(); };
$('sumber').querySelector('ul').innerHTML = SUMBER.map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${n}</a></li>`).join('');

/* ---------- Prediksi: simulasikan seluruh balapan tanpa gangguan, lalu gambar bagian tersulit ---------- */
const WHY = { tikungan: 'terguling di tikungan', lebar: 'terbang melewati pagar', nukik: 'mendarat nukik', mendongak: 'mendarat mendongak', keras: 'mendarat terlalu keras', berhenti: 'berhenti di lintasan' };
const MUTU = { mulus: 'mendarat mulus', kasar: 'mendarat kasar', klontang: 'klontang (memantul)', keluar: 'keluar lintasan' };
const TIP = {
  tikungan: 'Mobil terguling di tikungan. Atur spacer supaya tinggi roller dekat dengan titik berat, pakai roller naga atau stik karbon, atau kurangi kecepatan.',
  lebar: 'Mobil terbang melewati pagar. Kurangi kecepatan di tempat itu dengan gir yang angkanya lebih besar, atau tegangan lebih rendah. Ban kecil dan roller rendah juga membantu.',
  nukik: 'Hidung jatuh duluan. Pindahkan beban ke belakang: pemberat belakang lebih berat, pemberat depan lebih ringan, atau ubah spacer akar.',
  mendongak: 'Hidung terlalu naik. Pindahkan beban ke depan: pemberat depan lebih berat, tiang samping condong, atau ubah spacer akar.',
  keras: 'Benturan terlalu keras. Kurangi kecepatan sebelum lompatan dengan spacer undergard yang lebih tebal atau gir yang angkanya lebih besar.',
  berhenti: 'Mobil berhenti di lintasan. Spons rem menyeret lantai atau motor tidak kuat menanjak. Pakai spons lebih tipis atau gir yang angkanya lebih besar.'
};
const tempat = s => { const e = TR.segAt(s), u = TR.lcU(s); return u > 0 && u < 1 ? 'ganti jalur' : e.lv > .03 && e.p.j == 'lurus' ? 'jalur layang' : POT[e.p.j].n.toLowerCase(); };
const sikap = e => { const d = Math.round(Math.abs(e.mis) * 57.3); return d < 4 ? 'hidung datar' : e.mis < 0 ? `nukik ${d}°` : `mendongak ${d}°`; };
function preview() {
  const rec = [], c = simulasi(cfg, TR, 0, rec), berat = e => (e.q == 'klontang' ? 20 : e.q == 'kasar' ? 10 : 0) + e.len;
  let e = c.ev.find(x => x.q == 'keluar');
  if (!e && !c.out) e = [...c.ev].sort((a, b) => berat(b) - berat(a))[0];
  let d0, d1;
  if (e) { d1 = e.d; d0 = e.d - e.len; } else { d1 = c.out ? c.dist : Math.min(2, TR.L); d0 = d1 - .2; }
  let a = Math.max(0, d0 - 1), b = d1 + .9; if (b - a < 3) b = a + 3;
  const laneAt = d => Math.floor((START + d) / TR.L) % 3, sAt = d => (START + d) % TR.L;
  const pts = rec.filter(p => p[0] >= a && p[0] <= b);
  let lo = 1e9, top = -1e9; const sur = [];
  for (let d = a; d <= b; d += .03) { const h = TR.hr(laneAt(d), sAt(d)); sur.push([d, h]); if (h > top) top = h; if (h < lo) lo = h; }
  for (const p of pts) if (p[1] > top) top = p[1];
  top = Math.max(.04, top - lo);
  const kx = 400 / (b - a), ky = Math.min(kx * 4, 80 / top), X = d => (d - a) * kx, Y = y => 98 - (y - lo) * ky;
  const f = pts.filter(p => p[3]), n = Math.max(1, Math.floor(f.length / 5));
  $('jump').innerHTML = `<path class="lnt" d="M0 108V${Y(sur[0][1]).toFixed(1)}${sur.map(p => 'L' + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join('')}V108Z"/>`
    + `<polyline class="trj" points="${pts.map(p => X(p[0]).toFixed(1) + ',' + (Y(p[1]) - 7).toFixed(1)).join(' ')}"/>`
    + f.filter((p, i) => i % n == 0 || i == f.length - 1).map(p => `<g transform="translate(${X(p[0]).toFixed(1)} ${(Y(p[1]) - 7).toFixed(1)}) rotate(${(-Math.atan(Math.tan(p[2]) * ky / kx) * 57.3).toFixed(1)})"><rect x="-13" y="-7" width="26" height="8" rx="3" fill="${cfg.warna}" stroke="#eaf0f2"/><circle class="rd" cx="-7" cy="3" r="4"/><circle class="rd" cx="8" cy="3" r="4"/></g>`).join('');
  let t;
  if (c.out) t = `<b>Keluar di lap ${Math.floor(c.dist / TR.L) + 1}</b>: ${WHY[c.out]} di ${tempat(c.s)}` + (e ? `, setelah terbang ${koma(e.len)} m.` : '.');
  else t = `<b>Finis ${fmt(c.fin)} dtk.</b> ` + (e ? `Lompatan terberat di ${tempat(e.s - e.len)}: terbang ${koma(e.len)} m, ${sikap(e)}, ${MUTU[e.q]}.` : 'Tidak ada lompatan.');
  $('jtxt').innerHTML = t;
  return [c, rec];
}
/* Pembanding dari video lomba damper kiriman pemain (30 bingkai/dtk, 3 lap 12,43 dtk menurut papan waktunya). Posisi mobil terdepan diukur tiap bingkai
   pada foto tampak atas yang disusun dari videonya; skalanya dari panjang keping (54 cm) dan lebar jalur. Ketelitian sekitar ±8%. Angka video dalam km/jam:
   lurusan lantai 6,9–7,5 m/dtk, lurusan jalur layang ±6,8, tikungan 180° ±7 (velo) dan tikungan S sesudah table top ±6, slope dan table top 6,7–7,2,
   lompatan slope 2,4 m selama 0,35 dtk (sudut lepas ±12°), lap terbang 3,99 dan 4,17 dtk pada lap ±25,7 m.
   Angka mobil pemain: rata-rata menurut waktu di lap kedua dan seterusnya (lap pertama kalau mobil tidak sampai ke sana). */
function banding(c, rec, selang) {
  const L = TR.L, K = TR.keping, mulai = rec.length && rec[rec.length - 1][0] >= L * 1.5 ? L : 0, sum = {}, add = (k, v) => { const a = sum[k] || (sum[k] = [0, 0]); a[0] += v; a[1]++; };
  let ki = 0;
  for (const p of rec) { if (p[0] < mulai) continue;
    const s = (START + p[0]) % L; let n = 0; while (!(s >= K[ki][0] && s < K[ki][1]) && n++ <= K.length) ki = (ki + 1) % K.length;
    if (n > K.length) continue;
    const e = K[ki][2], j = e.p.j;
    add(K[ki][3] == 's' || j == 'slope' || j == 'meja' ? 'slope' : j == 'kiri' || j == 'kanan' ? 'tikungan' : j != 'lurus' ? 'lain' : e.lv > .03 ? 'layang' : 'lantai', p[5]); }
  const kj = k => sum[k] ? koma(sum[k][0] / sum[k][1] * 3.6) : '–', jauh = c.ev.reduce((m, e) => Math.max(m, e.len), 0), tb = selang.slice(1);
  return [['Lurusan di lantai', '25–27', kj('lantai')], ['Lurusan jalur layang', '±24', kj('layang')], ['Tikungan', '21–26', kj('tikungan')], ['Slope dan table top', '24–26', kj('slope')],
    ['Lompatan terjauh', '2,4 m', jauh ? koma(jauh, 1) + ' m' : '–'], ['Rata-rata lap terbang', '22–23', tb.length ? koma(L / (tb.reduce((a, b) => a + b, 0) / tb.length) * 3.6) : '–']];
}
/* ---------- Tab Analisis: angka utama, grafik kecepatan lap pertama, daftar lompatan, waktu tiap lap ---------- */
const PITA = { kiri: '#6aa0ff', kanan: '#6aa0ff', slope: '#ff6a45', meja: '#ff6a45', dragon: '#ff6a45', naik: '#3fd0c0', turun: '#3fd0c0', ganti: '#ffc61a', ombak: '#9aabb0' };
function analisis(c, rec, D) {
  const L = TR.L, vP = puncak(D) * 3.6, laps = [];
  rec.forEach((p, i) => { if (laps.length < TR.laps && p[0] >= (laps.length + 1) * L) laps.push((i * 4 + 1) / 240); });   // satu titik rekaman tiap 4 langkah simulasi
  if (c.fin != null) laps[TR.laps - 1] = c.fin;
  const selang = laps.map((t, i) => t - (laps[i - 1] || 0));
  // start: mobil perlu jarak untuk mencapai lajunya. Laju saat tiba di rintangan pertama dibandingkan dengan lap berikutnya di titik yang sama.
  const S = luncur(c.cfg, D), r1 = TR.keping.find(q => q[3] && q[0] > START), d1 = r1 ? r1[0] - START : 0, di = d => { const p = rec.find(p => p[0] >= d); return p ? koma(p[5] * 3.6) : '–'; };
  $('aStat').innerHTML = [['Speed checker', koma(cekLaju(D) * 3.6) + ' km/jam'], ['Estimasi lurusan panjang', koma(vP) + ' km/jam'], ['Berat mobil', Math.round(D.gram) + ' g'],
    ['3 m pertama dari start', S.t3 ? `${fmt(S.t3)} dtk` : 'Tidak sampai'], ['Laju setelah 3 m', S.t3 ? koma(S.v3 * 3.6) + ' km/jam' : '–'],
    ['Ban selip sejak dilepas', `${fmt(S.tSelip, 1)} dtk, ${koma(S.selip)} m`], ['90% laju puncak setelah', S.d90 != null ? koma(S.d90) + ' m' : 'Tidak tercapai'],
    ...(r1 ? [['Rintangan pertama dari start', koma(d1) + ' m'], ['Laju di sana, lap 1 / lap 2', `${di(d1)} / ${di(d1 + L)} km/jam`]] : []),
    ...(() => { const lp = n => c.ev.find(e => e.len > .25 && Math.floor((e.d - e.len) / L) == n), a = lp(0), b = lp(1); return a || b ? [['Lompatan pertama, lap 1 / lap 2', `${a ? koma(a.len, 2) : '–'} / ${b ? koma(b.len, 2) : '–'} m`], ['Sikap mendarat, lap 2', b ? sikap(b) : a ? sikap(a) : '–']] : []; })(), ['Cengkeram ban, menggigit / selip', `${koma(D.muT, 2)} / ${koma(D.muK, 2)}`], ['Tegangan baterai, start / finis', `${koma(D.V, 2)} / ${koma(c.volt, 2)} V`], ['Putaran roda di box start', S.putar > .1 ? koma(S.putar * 3.6, 0) + ' km/jam' : 'Tertahan'], ['Beban roda depan / belakang', `${Math.round(D.fD * 100)} / ${100 - Math.round(D.fD * 100)}%`],
    [c.out ? 'Prediksi' : 'Prediksi finis', c.out ? `Keluar di lap ${Math.floor(c.dist / L) + 1}` : fmt(c.fin) + ' dtk'], ['Lap tercepat', selang.length ? fmt(Math.min(...selang)) + ' dtk' : 'Belum ada'],
    ['Titik berat dari as belakang', Math.round(D.xcg * 1000) + ' mm'], ['Batas guling, tikungan 54 cm', koma(Math.sqrt(D.aTip * .54) * 3.6, 0) + ' km/jam']].map(a => `<div>${a[0]}<strong>${a[1]}</strong></div>`).join('');
  // grafik: kecepatan terhadap jarak di lap pertama
  const pts = rec.filter(p => p[0] <= L), vm = Math.max(vP, ...pts.map(p => p[5] * 3.6)) * 1.08, X = d => 32 + d / L * 362, Y = v => 118 - v / vm * 106;
  let h = `<text x="2" y="16">${Math.round(vm)}</text><text x="2" y="121">0</text><path d="M32 118H394" stroke="#2b3842"/><path d="M32 ${Y(vP).toFixed(1)}H394" stroke="#9aabb0" stroke-dasharray="3 5"/>`;
  h += `<polyline fill="none" stroke="#eaf0f2" stroke-width="2" points="${pts.map(p => X(p[0]).toFixed(1) + ',' + Y(p[5] * 3.6).toFixed(1)).join(' ')}"/>`;
  let run = [];
  const tutup = () => { if (run.length > 1) h += `<polyline fill="none" stroke="#ffc61a" stroke-width="4" stroke-linecap="round" points="${run.join(' ')}"/>`; run = []; };
  for (const p of pts) { if (p[3]) run.push(X(p[0]).toFixed(1) + ',' + Y(p[5] * 3.6).toFixed(1)); else tutup(); } tutup();
  let w0 = 0, wk = null;
  const warnaDi = d => { const s = (START + d) % L, e = TR.segAt(s), u = TR.lcU(s); return u > 0 && u < 1 ? PITA.ganti : PITA[e.p.j] || (e.lv > .03 ? PITA.naik : '#35424c'); };
  for (let d = 0; d <= L + .05; d += .05) { const k = d > L ? null : warnaDi(d); if (k != wk) { if (wk) h += `<rect x="${X(w0).toFixed(1)}" y="128" width="${Math.max(1, X(Math.min(d, L)) - X(w0)).toFixed(1)}" height="9" fill="${wk}"/>`; w0 = d; wk = k; } }
  $('aC').setAttribute('viewBox', '0 0 400 142'); $('aC').innerHTML = h;
  $('aCap').textContent = `Kecepatan (km/jam) sepanjang ${fmt(L, 1)} m. Garis kuning tebal: mobil sedang terbang. Garis putus: estimasi lurus. Pita bawah: biru tikungan, jingga tanjakan, hijau jalur layang, kuning ganti jalur.`;
  const ev = c.ev.filter(e => e.d - e.len < L);
  $('aEv').innerHTML = (ev.length ? ev.map(e => `<li class="${e.q == 'keluar' ? 'x' : ''}">${tempat(e.s - e.len)}<span>terbang ${koma(e.len, 2)} m, ${sikap(e)}, ${MUTU[e.q]}</span></li>`).join('') : '<li>Tidak ada lompatan<span></span></li>')
    + (c.out && c.dist < L && !ev.some(e => e.q == 'keluar') ? `<li class="x">${tempat(c.s)}<span>${WHY[c.out]}</span></li>` : '');
  $('aLap').innerHTML = selang.length ? selang.map((t, i) => `<li>Lap ${i + 1}<span>${fmt(t)} dtk</span></li>`).join('') : '<li>Mobil keluar sebelum satu lap<span></span></li>';
  $('aVid').innerHTML = '<li class="kp"><i></i><span>Video</span><span>Mobilmu</span></li>' + banding(c, rec, selang).map(a => `<li><i>${a[0]}</i><span>${a[1]}</span><strong>${a[2]}</strong></li>`).join('');
  const kl = c.ev.filter(e => e.q == 'klontang').length, ks = c.ev.filter(e => e.q == 'kasar');
  $('aTip').innerHTML = c.out ? `<b>Saran.</b> ${TIP[c.out]}` : kl ? `<b>Saran.</b> ${kl} kali klontang sepanjang balapan. Tambah pemberat samping, pakai ban yang lebih keras, atau kurangi kecepatan sebelum lompatan.`
    : ks.length ? `<b>Saran.</b> ${ks.length} pendaratan kasar. ` + TIP[ks[0].mis < 0 ? 'nukik' : 'mendongak'] : '<b>Saran.</b> Semua pendaratan mulus. Masih ada ruang: tipiskan spacer undergard, naikkan tegangan, atau pakai motor yang putarannya lebih tinggi.';
}

/* ---------- Samakan seluruh tampilan dengan setelan ---------- */
const motorTeks = m => `Pada beban anjuran: ${m[1].toLocaleString('id')} sampai ${m[2].toLocaleString('id')} rpm, torsi ${koma(m[3])} sampai ${koma(m[4])} mN·m, arus ${koma(m[5])} sampai ${koma(m[6])} A. Tanpa beban pada 3 V sekitar ${m[9].toLocaleString('id')} rpm.`;
function sync() {
  const kls = { damper: 'damper (IDC)', bmax: 'B-MAX', bebas: 'Bebas' }[cfg.regulasi], pr = periksa(cfg, cfg.regulasi == 'bebas' ? 'damper' : cfg.regulasi), no = pr.filter(p => !p.ok), bebas = cfg.regulasi == 'bebas', D = derive(cfg);
  $('scr').className = bebas ? 'bebas' : no.length ? 'no' : '';
  $('scr').firstElementChild.textContent = bebas ? (no.length ? `Regulasi bebas: ${no.length} hal tidak sesuai regulasi damper` : 'Regulasi bebas: mobil ini juga lolos regulasi damper') : no.length ? 'Scrutineering: tidak lolos (' + no.map(p => p.v).join(', ') + ')' : `Scrutineering ${kls}: lolos`;
  $('scr').children[1].innerHTML = pr.map(p => `<li class="${p.ok ? '' : 'x'}">${p.n}<b>${p.v} ${p.ok ? '✓' : '✗'}</b></li>`).join('');
  for (const b of $('reg').children) b.setAttribute('aria-pressed', b.dataset.reg == cfg.regulasi);
  const boleh = bebas || !no.length;
  $('bRace').disabled = $('bTour').disabled = !boleh;
  $('bRace').textContent = boleh ? `Balapan ${TR.laps} lap` : 'Tidak lolos: ' + no.map(p => p.v).join(', ');
  const St = luncur(cfg, D);
  document.querySelector('[data-f=motor] small').textContent = motorTeks(MOTOR[cfg.motor]) + (KELAS_MOTOR[cfg.kelas].includes(cfg.motor) ? '' : ' Tidak boleh di kelas ini.') + (PRO(cfg) ? ' Sasis ini memakai motor poros ganda (PRO).' : '')
    + ` Di mobil ini: tanpa beban ${(Math.round(D.N0 / 100) * 100).toLocaleString('id')} rpm, laju puncak di lintasan datar ${koma(puncak(D) * 3.6)} km/jam, 90% di antaranya baru tercapai setelah ${St.d90 != null ? koma(St.d90) + ' m' : 'lebih dari 12 detik'}; baterai menyisakan ${Math.round(D.sag * 100)}% torsi macet.`;
  for (const X of ['D', 'B']) document.querySelector(`[data-f=kom${X}] small`).textContent = `Makin keras makin kecil pantulannya. Ban licin lama selip saat turun dari box start, tapi lincah di tikungan. Cengkeram ban ini: ${koma(KOMPON[cfg['kom' + X]][2], 2)} selama menggigit, ${koma(KOMPON[cfg['kom' + X]][7], 2)} saat selip, ${koma(KOMPON[cfg['kom' + X]][7] * KOMPON[cfg['kom' + X]][8], 2)} saat roda berputar di tempat.`
    + (X == 'B' ? ` Turun dari box start sekarang: roda selip ${fmt(St.tSelip, 1)} dtk (${koma(St.selip)} m), 3 m pertama ${St.t3 ? fmt(St.t3) + ' dtk' : 'tidak tercapai'}. Beban roda depan ${Math.round(D.fD * 100)}%: ban di as yang lebih berat lebih menentukan.` : '');
  { const S = SASIS[cfg.sasis]; document.querySelector('[data-f=sasis] small').textContent = `${S[0]}: sumbu roda ${S[3]} mm, tread ${koma(S[4])}${S[5] != S[4] ? '/' + koma(S[5]) : ''} mm, motor di ${{ B: 'belakang', D: 'depan', T: 'tengah (poros ganda)' }[S[8]]}, gir ${S[9].map(g => koma(g)).join(', ')}. Beban roda depan mobil ini ${Math.round(D.fD * 100)}%.` + sasisMsg;
    for (const b of $('form').querySelectorAll('[data-k=gir]')) b.disabled = !S[9].includes(+b.dataset.v);
    for (const b of $('form').querySelectorAll('[data-k=motor]')) b.disabled = !motorCocok(cfg, b.dataset.v);
    document.querySelector('[data-f=gir] small').textContent = 'Angka kecil: kencang di lurusan, lambat berakselerasi.' + (S[9].length < GIR.length ? ` ${S[0]} memakai gir ${S[9].map(g => koma(g)).join(', ')}.` : ''); }
  platUI();
  const jarakRem = c => c == null ? '' : c <= 0 ? ' Spons menyeret lantai.' : ` Jarak spons ke lantai ${koma(c)} mm.`;
  document.querySelector('[data-f=remD] small').textContent = 'Spons ditempel di bawah sasis. Rakitan damper style FNToys tidak memakainya. Memotong laju di kaki tanjakan dan di kaki jembatan ganti jalur, jadi berguna kalau mobil terlalu kencang untuk jembatan itu.' + jarakRem(D.cF);
  document.querySelector('[data-f=remB] small').textContent = 'Memotong laju sedikit dan menahan hidung supaya tidak mendongak.' + jarakRem(D.cB);
  for (const b of $('form').querySelectorAll('[data-v]')) b.setAttribute('aria-pressed', String(cfg[b.dataset.k]) == b.dataset.v);
  for (const b of $('form').querySelectorAll('[data-w]')) { const on = cfg[b.dataset.w]; b.setAttribute('aria-checked', on); b.textContent = on ? 'Dipakai' : 'Tidak dipakai'; b.closest('.f').classList.toggle('off', !on); for (const x of b.closest('.f').querySelectorAll('.cards button')) x.disabled = !on; }
  for (const k in LANGKAH) { const L = LANGKAH[k]; $('o-' + k).textContent = L.teks(cfg);
    for (const b of document.querySelectorAll(`[data-s=${k}]`)) b.disabled = +b.dataset.d > 0 ? cfg[k] >= L.max(cfg) - 1e-9 : cfg[k] <= L.min(cfg) + 1e-9; }
  for (const k in HALUS) { const [a, m, pakai] = HALUS[k], el = $('h-' + k), sec = el.closest('.f'), on = pakai(cfg); sec.hidden = !on; if (!on) continue;
    el.value = (a(cfg) - cfg[k]).toFixed(2).replace('.', ','); sec.querySelector('.ha').textContent = `Asli ${koma(a(cfg))} mm` + (cfg[k] ? `, dikecilkan ${koma(cfg[k], 2)} mm` : '');
    for (const b of sec.querySelectorAll('[data-q]')) b.disabled = +b.dataset.q > 0 ? cfg[k] <= 1e-9 : cfg[k] >= m(cfg) - 1e-9; }
  document.querySelector('[data-f=spA] small').textContent = 'Menurut FNToys, akar yang lebih tinggi membuat Super FM makin nungging dan Super-II makin mangap. ' + (SASIS[cfg.sasis][8] == 'D' ? 'Sasis ini bermotor depan: makin tebal makin nungging.' : 'Di sasis ini: makin tebal makin mangap.');
  { const D2 = derive(cfg), w = document.querySelector('[data-f=rolD] small'); w.textContent = `Satu per sisi, di lubang paling pinggir. Lebar mobil sekarang ${koma(D2.lebar, 2)} mm, batasnya 105 mm.${cfg.regulasi == 'bebas' ? '' : ' Regulasi damper: roller naga 13-12 atau ringless 13. Roller lain ada di regulasi bebas.'}`; }
  const beda = Math.abs(D.dD - D.dB);
  document.querySelector('[data-f=banD] small').textContent = 'Ban depan yang lebih kecil dari belakang menurunkan hidung.';
  document.querySelector('[data-f=banB] small').textContent = 'Boleh berbeda dari depan. ' + (beda > .005 ? `Sekarang selisihnya ${koma(beda, 2)} mm: kedua as terhubung gir, jadi satu pasang roda sedikit selip.` : 'Sekarang sama besar, tidak ada selip.');
  for (const b of $('form').querySelectorAll('[data-k=rolD]')) b.hidden = cfg.regulasi != 'bebas' && !ROL_DPN.includes(b.dataset.v);   // regulasi damper: hanya roller depan yang umum dipakai
  for (const X of ['D', 'B']) { const V = VELG[cfg['velg' + X]], dp = X == 'D';
    for (const b of $('form').querySelectorAll(`[data-k=velg${X}]`)) b.disabled = VELG[b.dataset.v][1] != cfg['ban' + X];
    document.querySelector(`[data-f=velg${X}] small`).textContent = `Hanya velg yang cocok dengan ukuran ban. Pelek ${koma(V[2])} mm, ${V[6] == 'cf' ? 'karbon' : 'plastik'}. Tebal karet sekarang ${koma(dp ? D.tbD : D.tbB, 2)} mm.`;
    document.querySelector(`[data-f=balik${X}] small`).textContent = `Terbalik: roda masuk ${koma(V[5])} mm per sisi, tread menyempit. Tread sekarang ${koma(dp ? D.trD : D.trB)} mm.` + (D.naf.includes(dp ? 'depan' : 'belakang') ? ' Naf menggesek bearing: beri jarak.' : ''); }
  const lk = (t, k, sp) => koma(Math.max(0, t - sp - DAMP_UK[k][1] - cfg.spS));
  document.querySelector('[data-f=spPD] small').textContent = `Menaikkan posisi diam pemberat: titik berat sedikit naik dan langkahnya memendek. Langkah sekarang ${lk(28, cfg.depan, cfg.spPD)} mm; di bawah 8 mm redamannya berkurang.`;
  document.querySelector('[data-f=tgS] small').textContent = `Langkah pemberat sekarang ${lk(cfg.tgS, cfg.side, 0)} mm; di bawah 8 mm redamannya berkurang.`;
  document.querySelector('[data-f=dmpBk] small').textContent = `Lubang luar sedikit lebih meredam tapi lebih dekat ke ban, lubang dalam lebih dekat ke bodi. Langkah sekarang ${lk(cfg.tgB, cfg.belakang, 0)} mm.`;
  for (const b of $('kls').children) b.setAttribute('aria-pressed', b.dataset.kls == cfg.kelas);
  const wr = peringatan(cfg, D); $('warn').innerHTML = wr.map(t => `<li>${t}</li>`).join(''); $('warn').hidden = !wr.length;
  $('bSolo').disabled = !boleh; $('bSolo').textContent = boleh ? 'Time attack' : 'Tidak lolos';
  for (const k of ANGKA) if (document.activeElement != $(k)) $(k).value = cfg[k] || '';
  mobil();
  const [c, rec] = preview(), rk = rekor[sidik(TR.key)], vP = koma(cekLaju(D) * 3.6) + ' km/jam', gr = Math.round(D.gram) + ' g';
  analisis(c, rec, D);
  $('cV').textContent = vP; $('cG').textContent = gr;
  $('stats').innerHTML = [['Speed checker', vP], ['Berat', gr], ['Rekor time attack', rk ? fmt(rk) + ' dtk' : 'Belum ada']].map(a => `<div>${a[0]}<strong>${a[1]}</strong></div>`).join('');
  lobiUI(D, wr, boleh, no);
  ringkasForm();
  simpan();
  return c;
}

/* ---------- Suara ---------- */
/* Dinamo, ban selip, roller, gemuruh ban, dan sambungan keping disintesis langsung, supaya nadanya mengikuti putaran dinamo yang sebenarnya
   (putaran dinamo per detik = laju keliling roda / keliling ban × rasio gir). Benturan, penonton, dan tepuk tangan memakai rekaman.
   Suara baru boleh mulai dari dalam penanganan klik, jadi audio() dipanggil di setiap klik dan ketukan. */
let ac, master, buf = {}, lp = {}, syn = null;
const SF = { mendarat: 'mp3', klontang: 'mp3', keluar: 'mp3', saklar: 'mp3', penonton: 'mp3', tepuk: 'mp3' };
function audio() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ac = new AC(); } catch { ac = null; return; }
    const komp = ac.createDynamicsCompressor(); komp.threshold.value = -16; komp.knee.value = 12; komp.ratio.value = 4; komp.attack.value = .003; komp.release.value = .2;
    master = ac.createGain(); master.gain.value = snd ? 1 : 0; master.connect(komp); komp.connect(ac.destination);
    for (const k in SF) fetch(`audio/${k}.${SF[k]}`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => { buf[k] = b; if (k == 'penonton') loop('crowd', b); }).catch(() => { });
    try { syn = sintesis(); } catch { syn = null; }
  }
  if (ac.state != 'running' && ac.resume) { const p = ac.resume(); if (p && p.catch) p.catch(() => { }); }
}
function loop(n, b) { const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(p).connect(master); s.start(0, Math.random() * b.duration); lp[n] = { s, g, p }; }
function vol(n, g, rate, pan) { const l = lp[n]; if (!l) return; const t = ac.currentTime; l.g.gain.setTargetAtTime(g, t, .05); if (rate) l.s.playbackRate.setTargetAtTime(rate, t, .04); if (pan != null && l.p.pan) l.p.pan.setTargetAtTime(pan, t, .06); }
function play(k, v = .7, rate = 1) { if (!ac || !buf[k]) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[k]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g).connect(master); s.start(); }
/* Sumber suara yang terus berbunyi; kerasnya dan nadanya disetel mix() tiap bingkai. */
function sintesis() {
  const n = ac.sampleRate * 2, nb = ac.createBuffer(1, n, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const derau = ac.createBufferSource(); derau.buffer = nb; derau.loop = true; derau.start();          // derau putih; semua suara gesek dan gemuruh disaring dari sini
  const saring = (tipe, f, q, sumber = derau) => { const b = ac.createBiquadFilter(); b.type = tipe; b.frequency.value = f; b.Q.value = q; sumber.connect(b); return b; };
  const kuat = sumber => { const g = ac.createGain(); g.gain.value = 0; sumber.connect(g); g.connect(master); return g; };
  // dinamo: nada dasar = putaran per detik; nada atas ke-3 dan ke-6 dari komutator tiga kutub, ke-8 dan ke-16 dari pinion 8 gigi yang menggigit gir
  const im = new Float32Array(17), re = new Float32Array(17); for (const [h, v] of [[1, .5], [2, .3], [3, .42], [4, .12], [5, .07], [6, .45], [7, .05], [8, .55], [9, .08], [12, .18], [16, .24]]) im[h] = v;
  const gel = ac.createPeriodicWave(re, im);
  const dinamo = [0, 1, 2].map(() => { const o = ac.createOscillator(), o2 = ac.createOscillator(), campur = ac.createGain(), lpf = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
    o.setPeriodicWave(gel); o2.setPeriodicWave(gel); o.frequency.value = 200; o2.frequency.value = 202; campur.gain.value = .5; lpf.type = 'lowpass'; lpf.frequency.value = 6500; g.gain.value = 0;
    o.connect(campur); o2.connect(campur); campur.connect(lpf); lpf.connect(g); g.connect(p); p.connect(master); o.start(); o2.start(); return { o, o2, g, p }; });
  const desis = kuat(saring('bandpass', 5200, .8));                                                       // desis sikat dinamo
  const sF = saring('bandpass', 2000, 1.3), selip = kuat(sF), dF = saring('bandpass', 3000, 14), decit = kuat(dF);   // ban selip: desing lebar dan decit sempit
  const rF = saring('bandpass', 1150, 2.2), roller = kuat(rF), getar = ac.createOscillator(), dalam = ac.createGain();   // roller di pagar: derau menengah yang bergetar seirama putaran roller
  getar.type = 'sawtooth'; getar.frequency.value = 60; dalam.gain.value = 0; getar.connect(dalam); dalam.connect(roller.gain); getar.start();
  const gH = ac.createBiquadFilter(); gH.type = 'highpass'; gH.frequency.value = 220; saring('lowpass', 900, .7).connect(gH); const gemuruh = kuat(gH);   // gemuruh ban di lintasan plastik
  return { nb, dinamo, desis, sF, selip, dF, decit, rF, roller, getar, dalam, gemuruh, lat: 0, kp: -1, terbang: false };
}
const quiet = () => { for (const n in lp) vol(n, 0); if (syn) { const t = ac.currentTime; for (const g of [...syn.dinamo.map(d => d.g), syn.desis, syn.selip, syn.decit, syn.roller, syn.dalam, syn.gemuruh]) g.gain.setTargetAtTime(0, t, .03); } };
function hit(f, d = .12, v = .2) { if (!ac || !snd) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, ac.currentTime); o.frequency.exponentialRampToValueAtTime(f * .4, ac.currentTime + d); g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d); o.connect(g).connect(master); o.start(); o.stop(ac.currentTime + d); }
/* letup: letupan derau pendek lewat saringan. Dipakai untuk sambungan keping, roller menghantam pagar, dan lapisan plastik saat mendarat. */
function letup(f, q, v, lama = .03) { if (!syn || !snd) return; const t = ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = syn.nb; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + lama); s.connect(b); b.connect(g); g.connect(master); s.start(t, Math.random() * 1.5, lama + .03); }
/* denting: pemberat kuningan beradu dengan plat saat mendarat. Dua nada tinggi yang tidak selaras, cepat padam. */
function denting(v) { if (!syn || !snd) return; const t = ac.currentTime; for (const [f, k] of [[2950, 1], [4310, .6], [6120, .3]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * (.97 + Math.random() * .06); g.gain.setValueAtTime(v * k, t); g.gain.exponentialRampToValueAtTime(.0006, t + .16); o.connect(g); g.connect(master); o.start(t); o.stop(t + .18); } }
/* desir: saat roda lepas dari lintasan. Derau yang nadanya naik sebentar. */
function desir(v) { if (!syn || !snd) return; const t = ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = syn.nb; b.type = 'bandpass'; b.Q.value = .9; b.frequency.setValueAtTime(520, t); b.frequency.exponentialRampToValueAtTime(1700, t + .2);
  g.gain.setValueAtTime(.0008, t); g.gain.exponentialRampToValueAtTime(v, t + .05); g.gain.exponentialRampToValueAtTime(.0008, t + .26); s.connect(b); b.connect(g); g.connect(master); s.start(t, Math.random() * 1.5, .3); }
/* Suara saat mobil menyentuh lintasan lagi: dentum, plastik beradu, dan denting pemberat. keras = laju tegak saat menyentuh (m/dtk). */
function suaraDarat(c, keras, pantul) {
  const k = Math.min(1, keras / 2.6);
  hit(210, .09, .2 + .4 * k); letup(1750, 2, .16 + .45 * k, .05); if (c.D.md > 1) denting((.05 + .1 * k) * Math.min(1.4, c.D.md / 14));
  play(pantul ? 'klontang' : 'mendarat', pantul ? .9 : .3 + .5 * k, .9 + Math.random() * .2);
}
/* Disetel tiap bingkai menurut keadaan mobil. Nada dinamo mengikuti putaran roda: di box start roda melengking, saat ban menggigit nadanya turun,
   di udara naik lagi. Gemuruh ban dan ketukan sambungan berhenti selama mobil terbang. */
/* Di velo (jembatan ganti jalur, rainbow changer, tikungan bank) mobil di jalur jembatan sempat terangkat sekejap. Tanpa penanganan khusus itu terdengar
   seperti lompatan: dinamo meraung karena roda lepas beban, lalu ban mendecit saat menyentuh lintasan lagi. Karena itu selama di velo, dan sekejap
   sesudahnya, nada dinamo mengikuti laju mobil, decit ban dimatikan, dan gemuruh roda tetap terdengar: yang tersisa hanya suara roller. */
const veloSuara = c => {
  if (mode != 'race') return false;
  if (diVelo(c)) { c.tv = c.t; return c.vS = true; }
  if (!c.vS) return false;
  // baru keluar dari velo: tetap dianggap di velo sampai lompatan kecil dari jembatannya mendarat dan ban selesai selip, paling lama 0,35 dtk.
  // Lompatan berikutnya (misalnya slope tepat sesudah rainbow changer) sudah terdengar seperti biasa.
  const dariVelo = c.air ? lcDi(c.s - c.v * c.airT) : Math.abs(c.u - c.v) > .4;
  return c.vS = dariVelo && c.t - c.tv < .35;
}, uSuara = c => veloSuara(c) ? Math.min(c.u, c.v * 1.04) : c.u;
function mix() {
  vol('crowd', mode == 'count' ? .07 : .09);
  if (!syn) return;
  const t = ac.currentTime, set = (p, v, tc = .04) => p.setTargetAtTime(v, t, tc), balap = mode == 'race' || mode == 'count', jepit = (v, a, b) => Math.max(a, Math.min(b, v));
  for (let i = 0; i < 3; i++) {
    const c = balap ? cars[i] : null, d = syn.dinamo[i];
    if (!c || c.out || c.fin != null) { set(d.g.gain, 0, .08); continue; }
    const D = c.D, rps = Math.max(40, uSuara(c) / (6.2832 * D.r) * D.gear) * Math.sqrt(tempo), jauh = i ? cars[0].m.position.distanceTo(c.m.position) : 0, tarik = jepit(c.ft / (D.F0 * .6), 0, 1);
    set(d.o.frequency, rps, .03); set(d.o2.frequency, rps * 1.011, .03);
    set(d.g.gain, (i ? .16 : .3) * (.72 + .28 * tarik) * Math.min(1, .35 + rps / 300) / (1 + jauh * .12));     // dinamo yang sedang menarik lebih keras
    if (d.p.pan) set(d.p.pan, i ? jepit((c.lane - cars[0].lane) * .4, -.8, .8) : 0, .06);
  }
  const c = balap ? cars[0] : null, hidup = c && !c.out && c.fin == null, darat = hidup && !c.air, lari = darat && mode == 'race' && !(c.hold > 0);
  const vs = hidup && veloSuara(c), sel = darat && !vs ? Math.abs(c.u - c.v) : 0, s1 = Math.min(1, sel / 3.5), papan = hidup && c.box > 0 ? .45 : 1;             // di papan box start ban berputar di tempat: desingnya lebih pelan
  set(syn.sF.frequency, 1500 + 260 * sel, .05); set(syn.selip.gain, s1 * .34 * papan); set(syn.dF.frequency, 2500 + 150 * sel, .05); set(syn.decit.gain, s1 * s1 * .2 * papan);
  const velo = hidup && mode == 'race' && !(c.hold > 0) && diVelo(c), lat = velo ? Math.max(.55, Math.min(1, c.lat / 70)) : lari ? Math.min(1, c.lat / 70) : 0, v = hidup ? c.v : 0;
  set(syn.roller.gain, lat * .3); set(syn.dalam.gain, lat * .19); set(syn.getar.frequency, Math.min(240, 30 + v * 24.5), .05); set(syn.rF.frequency, 900 + v * 90, .08);
  set(syn.gemuruh.gain, lari || velo ? Math.min(1, v / 7) * .13 : 0, .03);
  set(syn.desis.gain, hidup ? Math.min(1, uSuara(c) / 9) * .05 : 0);
  if (!hidup || mode != 'race') { syn.lat = 0; syn.kp = -1; syn.terbang = false; return; }
  // kejadian sesaat: roller menghantam pagar di mulut tikungan, roda melewati sambungan keping, roda lepas dari lintasan
  if (lari && c.lat > 14 && syn.lat <= 14) { letup(1300, 2.5, Math.min(.45, .12 + v * .05), .045); hit(330, .05, .09 + v * .018); }
  syn.lat = lari ? c.lat : 0;
  if (lari) { const K = TR.keping; let i = syn.kp; if (i < 0 || i >= K.length || c.s < K[i][0] || c.s >= K[i][1]) { i = K.findIndex(q => c.s >= q[0] && c.s < q[1]); if (i >= 0 && syn.kp >= 0) letup(2300 + Math.random() * 500, 3, Math.min(.2, .05 + v * .02), .022); syn.kp = i; } }
  if (c.air && c.airT > .06 && !syn.terbang) { syn.terbang = true; if (!vs) desir(Math.min(.24, .06 + v * .024)); }
  if (!c.air) syn.terbang = false;
}
for (const e of ['pointerup', 'click', 'keydown']) addEventListener(e, audio, true);

/* ---------- Balapan ---------- */
const NM = ['Kilat Kuta', 'Ombak Sanur', 'Angin Kintamani', 'Jepun Merah', 'Kopi Kencang', 'Barong Turbo'], CL = ['#e8e4d8', '#f39a1e', '#12a36b', '#7a3fc4', '#d9341a', '#1f2a30'];
const HIJAU = 2.4;                               // detik dari SIAP sampai GO
let kind = 'race', tour = null, cd = 0, goT = 0, endT = 0, msgT = 0, tempo = 1, acc = 0, jeda = false, hudKey = '', lapKey = '', batKey = '';
// di jembatan ganti jalur, rainbow changer, atau tikungan bank ("velo"): mobil naik dituntun pagar, jadi yang terdengar hanya roller, tanpa suara dan efek lompat dan mendarat
const lcDi = s => { const w = ((s % TR.L) + TR.L) % TR.L, u = TR.lcU(w); return u > 0 && u < 1 || Math.abs(TR.bank(w)) > .03; }, diVelo = c => lcDi(c.s);
const TENANG = matchMedia('(prefers-reduced-motion:reduce)').matches;     // pengguna meminta gerak dikurangi: kamera tidak melebar, tidak tertinggal, tidak terguncang
let camI = TENANG ? 4 : 2;      // bawaan: mengikuti dari belakang mobil
let KAM_LAJU = 10, KAM_DEPAN = .35;                // kamera belakang: seberapa cepat arahnya mengejar arah lintasan (per detik), dan seberapa jauh di depan mobil arah itu dibidik (m)
let kamLaju = 0, guncang = 0, kamY = 0;                    // laju yang dihaluskan untuk kamera (0..1) dan sisa guncangan pendaratan
const say = (t, d = 1.4) => { $('msg').textContent = t; msgT = d; };
const jam = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
function start(k) {
  audio();
  if (k != 'solo' && !LAWAN.siap) { const dari = mode; $('bRace').textContent = $('lRace').textContent = 'Lawan sedang menyetel mobil…'; cariLawan(TR, () => { if (mode == dari) start(k); }); return; }
  if (k != 'tour') { tour = null; tourBtn(); } else if (!tour || tour.r >= 3) tour = { r: 0, p: {} };
  cars.forEach(buang); if (show) { drop(show); show = null; shown = ''; }
  const ln = k == 'solo' ? [jalurStart, (jalurStart + 1) % 3, (jalurStart + 2) % 3] : [0, 1, 2].sort(() => Math.random() - .5);   // time attack: jalur start dipilih pemain
  cars = [newCar(cfg, ln[0], TR, 1)]; cars[0].name = nama; cars[0].col = cfg.warna;
  if (k != 'solo') {
    const tingkat = tour ? [[0, 0], [1, 0], [2, 1]][tour.r] : [1, 1], kira = tour ? null : simulasi(cfg, TR, 0, null, ln[0]).fin;      // balapan cepat: satu lawan sedikit lebih cepat, satu sedikit lebih lambat dari perkiraan waktu pemain
    let nm = tour && tour.nm;
    if (!nm) { nm = NM.map((_, i) => i).filter(i => CL[i] != cfg.warna && NM[i] != nama).sort(() => Math.random() - .5).slice(0, 2); if (tour) tour.nm = nm; }
    nm.forEach((n, i) => { const c = newCar(tour ? pilihLawan(tingkat[i]) : pilihDekat(kira, [.985, 1.03][i]), ln[i + 1], TR, 1); c.name = NM[n]; c.col = CL[n] == cfg.warna ? '#ffffff' : CL[n]; cars.push(c); });
  }
  cars.forEach(c => { c.m = carMesh(c.col, c.cfg); c.sh = bayang(); c.jk = jejak(c != cars[0]); c.fxT = 0; c.darat = 0; c.laps = []; c.tagT = 0; }); FX.kosong();
  mode = 'count'; kind = k; cd = 0; goT = 0; endT = 0; acc = 0; snapCam = true; jeda = false; hudKey = lapKey = batKey = ''; guncang = 0;
  B.className = ''; $('panel').hidden = $('brand').hidden = $('res').hidden = $('jeda').hidden = $('lobi').hidden = $('grs').hidden = true; $('hud').hidden = false;
  $('venue').textContent = `${TEMA[tema].nama} · ${TR.nama}`; $('jenis').textContent = k == 'solo' ? 'Time attack · jalur ' + 'ABC'[jalurStart] : tour ? `Turnamen ${tour.r + 1}/3` : 'Balapan cepat';
  $('bCam').textContent = CAMS[camI]; papan('SIAP', '#ffcf40', 0); say(tour ? `Babak ${tour.r + 1} dari 3` : 'Siap', 1.6); size(); $('bPause').focus();
}
function garage() {
  mode = 'garage'; jeda = false; cars.forEach(buang); cars = []; FX.kosong(); snapCam = true;
  B.className = 'garage'; $('panel').hidden = $('brand').hidden = false; $('hud').hidden = $('res').hidden = $('jeda').hidden = $('lobi').hidden = true; quiet(); papan('DK MINI 4WD', '#ffcf40'); size(); sync();
}
function tourBtn() { $('bTour').textContent = 'Turnamen 3 babak'; $('bTour').onclick = () => { tour = null; start('tour'); }; }
$('bRace').onclick = () => start('race'); $('bSolo').onclick = () => start('solo'); tourBtn();
/* jeda: simulasi berhenti, suara dipelankan */
function setJeda(v) {
  if (mode != 'race' && mode != 'count' || jeda == v) return;
  jeda = v; $('jeda').hidden = !v;
  if (v) { quiet(); $('bLanjut').focus(); } else $('bPause').focus();
}
$('bPause').onclick = () => setJeda(true); $('bLanjut').onclick = () => setJeda(false);
$('bUlang').onclick = () => { jeda = false; start(kind); }; $('bKeluar').onclick = () => lobi();
document.addEventListener('visibilitychange', () => { if (document.hidden) setJeda(true); });
addEventListener('keydown', e => { if ((e.code == 'Escape' || e.code == 'KeyP') && !e.repeat && (mode == 'race' || mode == 'count')) { e.preventDefault(); setJeda(!jeda); } });
const CAMS = ['Atas', 'Isometrik', 'Belakang', 'Tribun', 'Seluruh'], ZOOM = [.55, .75, 1, 1.35, 1.8];
const ISO = new T.Vector3(-74, 84, 66);          // arah pandang tetap kamera isometrik
$('bCam').onclick = () => { camI = (camI + 1) % CAMS.length; $('bCam').textContent = CAMS[camI]; say('Kamera ' + CAMS[camI].toLowerCase(), .9); };
const zoom = d => { zoomI = Math.max(0, Math.min(4, zoomI + d)); $("bZi").disabled = zoomI == 0; $("bZo").disabled = zoomI == 4; if (d) simpan(); }; zoom(0);
$('bZi').onclick = () => zoom(-1); $('bZo').onclick = () => zoom(1);
$('bTempo').onclick = () => { tempo = tempo == 1 ? .5 : tempo == .5 ? .25 : 1; $('bTempo').textContent = { 1: '1×', .5: '½×', .25: '¼×' }[tempo]; };
const sb = () => { $('bSnd').setAttribute('aria-pressed', snd); }; sb();
$('bSnd').onclick = () => { snd = !snd; if (master) master.gain.value = snd ? 1 : 0; sb(); simpan(); };

const order = () => [...cars].sort((a, b) => (a.fin != null ? a.fin : 1e9) - (b.fin != null ? b.fin : 1e9) || (!!a.out - !!b.out) || b.dist - a.dist);
function result() {
  mode = 'result';
  for (const c of cars) while (!c.out && c.fin == null && c.t < 300) step(c, 1 / 240);
  quiet();
  const o = order(), me = cars[0], pl = o.indexOf(me) + 1, id = sidik(TR.key);
  let rec = false;
  if (kind == 'solo' && me.fin != null && (!rekor[id] || me.fin < rekor[id])) { rekor[id] = +me.fin.toFixed(3); rec = true; simpan(); }
  if (kind == 'solo' && me.fin != null && cfg.regulasi == 'damper') {      // papan catatan: lima waktu terbaik di lintasan ini
    const l = Array.isArray(ta[id]) ? ta[id] : []; l.push({ t: +me.fin.toFixed(3), m: garasi[aktif].nama, j: 'ABC'[jalurStart] }); l.sort((a, b) => a.t - b.t); ta[id] = l.slice(0, 5); simpan(); }
  if (tour) { o.forEach((c, i) => tour.p[c.name] = (tour.p[c.name] || 0) + (c.fin != null ? [5, 3, 1][i] : 0)); tour.r++; }
  const last = tour && tour.r >= 3;
  let h = me.out ? 'Keluar lintasan' : rec ? 'Rekor baru!' : kind == 'solo' ? 'Selesai' : pl == 1 ? 'Juara!' : `Posisi ${pl}`;
  if (last) { const top = Math.max(...Object.values(tour.p)); h = tour.p[me.name] == top ? 'Juara turnamen!' : 'Turnamen selesai'; }
  $('rT').textContent = h;
  $('rL').innerHTML = o.map((c, i) => `<li class="${c == me ? 'me' : ''}"><b>${c.fin != null ? i + 1 : '–'}</b>${esc(c.name)}<span>${c.fin != null ? fmt(c.fin) + ' dtk' : WHY[c.out] || 'belum finis'}${tour ? ` · ${tour.p[c.name]} poin` : ''}</span></li>`).join('');
  $('rLap').textContent = me.laps.length ? 'Waktu tiap lap: ' + me.laps.map((t, i) => fmt(t - (me.laps[i - 1] || 0))).join(' · ') + ' dtk' : '';
  const kl = me.ev.filter(e => e.q == 'klontang').length, ks = me.ev.filter(e => e.q == 'kasar'), w = ks.sort((a, b) => Math.abs(b.mis) - Math.abs(a.mis))[0];
  $('tip').textContent = me.out ? TIP[me.out] + ` Kejadiannya di ${tempat(me.s)}.`
    : kl ? `${kl} kali klontang: mobil memantul dan kehilangan laju. Tambah pemberat samping, pakai ban yang lebih keras, atau kurangi kecepatan sebelum lompatan.`
    : w ? `${ks.length} pendaratan kasar. ` + TIP[w.mis < 0 ? 'nukik' : 'mendongak']
    : 'Semua pendaratan mulus. Masih ada ruang: tipiskan spacer undergard, naikkan tegangan, atau pakai motor yang putarannya lebih tinggi.';
  const L = me.log, mt = Math.max(...L.map(p => p[0]), 1), mv = Math.max(...L.map(p => p[1]), 20) * 1.1;
  $('res').hidden = false;
  const wd = $('rC').clientWidth || 500, X = t => 34 + t / mt * (wd - 44), Y = v => 98 - v / mv * 88;
  $('rC').setAttribute('viewBox', `0 0 ${wd} 104`);
  $('rC').innerHTML = `<path d="M34 98H${wd - 10}" stroke="#2b3842"/><text x="0" y="16" font-size="13">${Math.round(mv)}</text><text x="0" y="102" font-size="13">0</text><polyline fill="none" stroke="#3fd0c0" stroke-width="2.5" points="${L.map(p => X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join(' ')}"/>`
    + me.ev.filter(e => e.q != 'mulus').map(e => `<circle cx="${X(e.t).toFixed(1)}" cy="90" r="5" fill="#ff8562"/>`).join('');
  $('cap').textContent = `Kecepatan (km/jam) selama ${fmt(mt, 1)} dtk. Titik jingga: pendaratan kasar, klontang, atau keluar.`;
  $('rB').innerHTML = '';
  const bt = (t, f, c) => { const b = document.createElement('button'); b.textContent = t; b.onclick = f; if (c) b.className = 'go'; $('rB').append(b); return b; };
  { const bto = btoAsli(); if (bto && me.fin != null) $('rLap').textContent += ` · BTO lomba asli ${fmt(bto)} dtk (${me.fin <= bto ? 'kamu lebih cepat ' + fmt(bto - me.fin) : 'selisih ' + fmt(me.fin - bto)} dtk)`; }
  if (kind == 'solo') { bt(me.out ? 'Ulangi' : 'Coba lagi', () => start('solo'), 1).focus(); bt('Setel mobil', garage); bt('Ke lobby', () => lobi()); return; }
  (tour && !last ? bt('Babak berikutnya', () => start('tour'), 1) : bt(tour ? 'Ulangi turnamen' : me.out ? 'Ulangi' : 'Balapan lagi', () => start(kind), 1)).focus();
  bt(tour && !last ? 'Setel dulu' : 'Ke garasi', () => { garage(); if (tour && tour.r < 3) { $('bTour').textContent = `Lanjut babak ${tour.r + 1}`; $('bTour').onclick = () => start('tour'); } });
  if (!tour) bt('Ke lobby', () => lobi());
}

/* ---------- Gambar tiap bingkai ---------- */
const mc = $('map').getContext('2d');
function hud() {
  const o = order(), me = cars[0];
  const baris = o.map((c, i) => [c == me, c.col, `${i + 1}. ${c.name}`, c.out ? 'CO' : c.fin != null ? fmt(c.fin) : mode == 'count' ? 'SIAP' : c.tagT > 0 ? 'KLONTANG' : 'RACE']), kunci = JSON.stringify(baris);
  if (kunci != hudKey) { hudKey = kunci; $('board').innerHTML = baris.map(r => `<li class="${r[0] ? 'me' : ''}"><i style="background:${r[1]}"></i><span>${esc(r[2])}</span><em class="${{ CO: 'o', KLONTANG: 'k', RACE: '', SIAP: '' }[r[3]] ?? 'f'}">${r[3]}</em></li>`).join(''); }
  $('spd').firstChild.textContent = me.out || me.fin != null ? 0 : Math.round(me.v * 3.6);
  $('spd').classList.toggle('selip', mode == 'race' && !me.out && me.fin == null && !me.air && me.u - me.v > .5);   // angka laju menguning selama ban selip
  { const v = me.volt || me.D.V, isi = Math.max(.04, Math.min(1, (v - 2.3) / .9)), kb = v.toFixed(2);      // baterai: batang penuh di 3,2 V, kosong di 2,3 V
    if (kb != batKey) { batKey = kb; const b = $('bat'); b.firstChild.firstChild.style.width = Math.round(isi * 100) + '%'; b.lastChild.textContent = koma(v, 2) + ' V'; b.className = v >= 2.75 ? '' : v >= 2.55 ? 's' : 'r'; } }
  // waktu tiap lap: yang sudah selesai dua desimal, lap berjalan satu desimal
  const n = me.laps.length, jalan = mode == 'race' && !me.out && me.fin == null && n < TR.laps, awal = Math.max(0, Math.min(n - 2, TR.laps - 3)), lk = n + '|' + (jalan ? (me.t - (me.laps[n - 1] || 0)).toFixed(1) : '') + mode;
  if (lk != lapKey) { lapKey = lk; let h = '';
    for (let i = awal; i < Math.min(TR.laps, awal + 3); i++) { const t = i < n ? fmt(me.laps[i] - (me.laps[i - 1] || 0)) : i == n && jalan ? fmt(me.t - (me.laps[n - 1] || 0), 1) : '–'; h += `<li class="${i == n && jalan ? 'n' : ''}"><span>${t}</span><small>LAP ${i + 1}/${TR.laps}</small></li>`; }
    $('laps').innerHTML = h; }
  mc.clearRect(0, 0, 300, 192); mc.drawImage(petaLatar, 0, 0);
  for (const c of [...cars].reverse()) { const p = TR.pos(c.lane, c.s); mc.fillStyle = c.col; mc.strokeStyle = '#fff'; mc.lineWidth = 3; mc.beginPath(); mc.arc(petaXY.X(p.x), petaXY.Y(p.y), c == me ? 10 : 8, 0, 7); mc.fill(); mc.stroke(); }
}
function place(c, dt) {
  const m = c.m;
  if (c.out) {                                   // terlempar: jatuh berguling di luar lintasan
    if (!c.fx) {
      const p = TR.pos(c.lane, c.s), k = TR.kl(c.lane, c.s), sd = Math.abs(k) > .1 ? -Math.sign(k) : Math.random() < .5 ? -1 : 1, q = c.v * U * .55;
      c.fx = { vx: Math.cos(p.a) * q - Math.sin(p.a) * sd * 9, vz: -Math.sin(p.a) * q - Math.cos(p.a) * sd * 9, vy: 13, r: [Math.random() * 8 - 4, Math.random() * 8 - 4, -7] };
      play('keluar', c == cars[0] ? .9 : .35, .9 + Math.random() * .2);
      if (c == cars[0]) say('Keluar! ' + WHY[c.out], 2.4);
    }
    const f = c.fx; f.vy -= 59 * dt; m.position.x += f.vx * dt; m.position.y += f.vy * dt; m.position.z += f.vz * dt;
    m.rotation.x += f.r[0] * dt; m.rotation.y += f.r[1] * dt; m.rotation.z += f.r[2] * dt;
    if (m.position.y < .35) { m.position.y = .35; f.vy = Math.abs(f.vy) * .4; f.vx *= .6; f.vz *= .6; f.r = f.r.map(r => r * .5); }
    (c.pc || (c.pc = new T.Vector3())).copy(m.position); if (c.sh) c.sh.visible = false;
    if (c.jk) { jejakMaju(c.jk, dt, false); c.jk.udara = false; }
    return;
  }
  if (c.fin != null) {                           // sudah finis: meluncur sampai berhenti
    c.s += c.v * dt; c.v = Math.max(0, c.v - 9 * dt); c.u = c.v; c.air = false;
    if (c.s >= TR.L) { c.s -= TR.L; c.lane = (c.lane + 1) % 3; }
    c.y = TR.y(c.lane, c.s); c.pitch = Math.atan(TR.sl(c.lane, c.s));
  }
  const p = TR.pos(c.lane, c.s), g = gerak(c, dt), sn = Math.sin(p.a), cs = Math.cos(p.a);
  // di lintasan, tinggi dan angguk mobil diambil dari tinggi lintasan di as depan dan as belakang, jadi hidung naik lebih dulu saat masuk tanjakan
  let y = c.y, pit = c.pitch;
  if (!c.air) { const hw = c.D.wb / 2, yf = TR.y(c.lane, c.s + hw), yb = TR.y(c.lane, c.s - hw); y = (yf + yb) / 2; pit = Math.atan2(yf - yb, c.D.wb); }
  if (c.box > 0 && gerb) { y += 2 * BOX.panjang * Math.sin(BOX.sudut) - (2 * BOX.panjang - c.box) * Math.sin(gerb.sudut); pit -= gerb.sudut; }   // masih di papan box start: ikut tinggi dan miring papan
  if (g.ud && !c.air && g.sudut != null) {       // baru mendarat: sikap terakhir di udara diteruskan ke pegas angguk supaya hidung tidak tiba-tiba rata, dan ban tertekan sebentar
    g.pit += g.sudut - pit; g.sudut = pit; g.vd = -Math.min(.45, (c.vn || 0) * .22);
  }
  g.ud = c.air;
  g.sudut = g.sudut == null ? pit : g.sudut + (pit - g.sudut) * Math.min(1, dt * (c.air ? 90 : 50));
  y += g.dy;
  if (c.sh) {                                    // bayangan di permukaan lintasan: makin tinggi mobil, makin pudar dan lebar, jadi tinggi lompatan terbaca
    const yl = TR.y(c.lane, c.s), h = Math.max(0, y - yl), k = 1 + Math.min(.6, h * 2.5);
    c.sh.visible = !(c.box > 0); c.sh.position.set(p.x * U, yl * U + .03, -p.y * U); c.sh.rotation.set(-Math.PI / 2, p.a, Math.atan(TR.sl(c.lane, c.s)));
    c.sh.scale.set(.84 * k, .55 * k, 1); c.sh.material.opacity = .44 * (1 - Math.min(.65, h * 4));
  }
  m.position.set((p.x - sn * g.z) * U, y * U, (-p.y - cs * g.z) * U); (c.pc || (c.pc = new T.Vector3())).set(p.x * U, y * U, -p.y * U);   // pc: titik tengah jalur, pegangan kamera supaya layar tidak ikut bergoyang
  m.rotation.set(-TR.bank(c.s) + (c.bump ? Math.sin(c.bump * 26) * .16 * c.bump : 0) + g.rol, p.a + g.yaw, g.sudut + g.pit);
  if (c.jk) {                                    // efek lompat dan mendarat, semuanya keluar dari as belakang
    const terbang = c.air && c.airT > .04 && c.fin == null && !diVelo(c) && !lcDi(c.s - c.v * c.airT), hw = c.D.wb * U / 2, bx = p.x * U - cs * hw, by = y * U + .03, bz = -p.y * U + sn * hw, v = c.v * U;
    if (terbang && !c.jk.udara && c.v > 1.5) {   // roda baru lepas dari bibir tanjakan: jejak dimulai dari bibirnya, ditambah semburan kecil
      const q = TR.pos(c.lane, c.s - c.v * c.airT), qs = Math.sin(q.a), qc = Math.cos(q.a);
      c.jk.pts = [{ x: q.x * U - qc * hw, y: TR.y(c.lane, c.s - c.v * c.airT) * U + .03, z: -q.y * U + qs * hw, rx: qs, rz: qc, t: Math.min(.1, c.airT * .5), kepala: 0 }];
      c.fxT = Math.max(c.fxT || 0, .05); c.fxK = Math.max(c.fxT > .05 ? c.fxK : 0, .5);
    }
    c.jk.udara = terbang; jejakMaju(c.jk, dt, terbang, bx, by, bz, sn, cs);
    if (c.fxT > 0 && dt > 0) {                   // semburan debu selama sekejap; percik bunga api sekali saja di awal
      c.fxA = (c.fxA || 0) + 130 * c.fxK * dt; const n = Math.floor(c.fxA); c.fxA -= n; c.fxT -= dt;
      FX.debu(bx, by - .03, bz, cs, -sn, sn, cs, v, n, c.fxK);
      if (c.fxP) { FX.percik(bx + cs * hw, by, bz - sn * hw, cs, -sn, sn, cs, v, c.fxP); c.fxP = 0; }
    }
  }
  m.wh.forEach(w => { w.rotation.z -= c.u * dt * 15; });       // roda berputar menurut putarannya sendiri: saat selip lebih cepat dari laju mobil
  for (const d of m.dm) { if (d.vy == null) d.vy = 0; if (c.air) d.position.y += (d.top - d.position.y) * Math.min(1, dt * 9); else { d.vy -= 9 * dt; d.position.y += d.vy * dt; if (d.position.y < d.y0) { d.position.y = d.y0; d.vy = d.vy < -.3 ? -d.vy * .4 : 0; } } }
}
/* Gerak bodi yang terlihat. Jalur selebar 115 mm dan mobil sekitar 104 mm, jadi ada ruang beberapa milimeter di kiri dan kanan.
   Ban membawa mobil lurus menurut arah hidungnya; yang membelokkannya hanya roller yang menyentuh pagar. Jadi di lurusan mobil berjalan
   sedikit serong dari pagar ke pagar, di mulut tikungan roller depan menghantam pagar luar lalu buntut ikut terlempar, di tikungan ia miring ke luar.
   Ban yang sedang selip hampir tidak menahan ke samping, jadi saat start buntut bergoyang. Makin licin ban, makin lama goyangannya reda.
   Saat ban mendorong hidung terangkat; di udara bodi sedikit terpuntir lalu bergoyang setelah mendarat.
   Hanya tampilan: hasil balapan tetap dari step(). z = geser ke kiri (m), yaw = hidung ke kiri terhadap arah jalur, rol = miring ke kanan, pit = hidung naik. */
function gerak(c, dt) {
  const g = c.g || (c.g = { z: (Math.random() - .5) * .004, vs: 0, yaw: 0, wy: 0, rol: 0, vr: 0, pit: 0, vp: 0, pv: c.v, ax: 0, kp: -1, air: false, fa: Math.random() * 6, sudut: null, cd: 0, dy: 0, vd: 0, ud: false });
  if (!(dt > 0) || c.out) return g;
  const D = c.D, v = c.v, darat = !c.air, ruang = Math.max(.0012, (.115 - Math.min(.1126, D.lebar / 1000)) / 2), k = darat ? TR.kl(c.lane, c.s) : 0;
  const lf = D.wb / 2 + .03, lr = D.wb / 2 + .035, K2 = .0021;                      // letak roller depan dan belakang dari titik tengah (m), kuadrat jari-jari girasi
  g.ax += (Math.max(-25, Math.min(25, (v - g.pv) / dt)) - g.ax) * Math.min(1, dt * 14); g.pv = v;
  const K = TR.keping; let i = g.kp;
  if (i < 0 || i >= K.length || c.s < K[i][0] || c.s >= K[i][1]) {                 // pindah keping: sambungan memberi hentakan kecil
    i = K.findIndex(q => c.s >= q[0] && c.s < q[1]);
    if (i >= 0 && g.kp >= 0 && darat) { const q = Math.min(1, v / 4); g.wy += (Math.random() - .5) * 3 * q; g.vr += (Math.random() - .5) * .8 * q; }
    g.kp = i;
  }
  if (c.air && !g.air) { g.vr += (Math.random() - .5) * .9; g.wy += (Math.random() - .5) * .5; }      // lepas landas: sedikit terpuntir
  g.air = c.air;
  const sel = darat ? Math.min(1, Math.abs(c.u - c.v) / 2.5) : 0, tahanBan = D.muK * G * (1 - .8 * sel);     // ban yang selip hampir tidak menahan ke samping
  const aS = darat ? tahanBan : 0, aY = darat ? tahanBan * (D.wb / 2) / K2 : 0, al = v * v * Math.abs(k), q = Math.min(1.05, al / D.aTip);
  const rolT = darat ? Math.sign(k) * Math.min(.13, .00045 * al + .1 * q * q * q) : 0, pitT = darat ? Math.max(-.05, Math.min(.05, g.ax * .006)) : 0;
  const kena = l => {                                                              // roller di jarak l dari titik tengah menyentuh pagar
    const zp = g.z + g.yaw * l, lim = zp > ruang ? ruang : zp < -ruang ? -ruang : null; if (lim == null) return;
    const w = 1 / (1 + l * l / K2), d = zp - lim, vp = v * g.yaw + g.vs + (g.wy - v * k) * l;
    g.z -= d * w; g.yaw -= d * w * l / K2;
    if (vp * d > 0) { const keras = Math.abs(vp) > .25, J = -(1 + (keras ? .35 : 0)) * vp * w; g.vs += J; g.wy += J * l / K2; if (keras && g.cd <= 0) { g.vr += -Math.sign(d) * Math.min(1, Math.abs(vp) * 1.6); g.cd = .2; } }   // hantaman keras: terpental dan sedikit terguncang
  };
  const n = Math.max(1, Math.min(16, Math.ceil(dt / .003))), h = dt / n;
  for (let j = 0; j < n; j++) {
    g.fa += h * (14 + 10 * sel); g.cd -= h;
    if (darat) {
      const ac = -v * v * k, tw = sel * 26 * Math.sin(g.fa);                         // terlempar ke luar tikungan; ban kiri dan kanan selip tidak sama rata
      if (g.vs == 0 && Math.abs(ac) <= aS) g.vs = 0; else { g.vs += ac * h; const sg = Math.sign(g.vs); g.vs -= sg * aS * h; if (g.vs * sg < 0) g.vs = 0; }
      g.wy += tw * h; { const sg = Math.sign(g.wy), red = aY * h; g.wy = Math.abs(g.wy) <= red ? 0 : g.wy - sg * red; }
      g.vr += ((rolT - g.rol) * 1156 - 27 * g.vr) * h; g.vp += ((pitT - g.pit) * 1600 - 40 * g.vp) * h;
    } else g.vp += (-g.pit * 400 - 30 * g.vp) * h;
    g.yaw += (g.wy - v * k) * h; g.z += (v * g.yaw + g.vs) * h;
    kena(lf); kena(-lr);
    g.rol = Math.max(-.3, Math.min(.3, g.rol + g.vr * h)); g.pit += g.vp * h;
    if (darat) { g.vd += (-g.dy * 3025 - 38 * g.vd) * h; g.dy = Math.max(-.0025, g.dy + g.vd * h); } else { g.dy = 0; g.vd = 0; }   // ban tertekan lalu memantul kecil setelah mendarat
  }
  if (!(Math.abs(g.yaw) < .2)) g.yaw = 0; if (!(Math.abs(g.z) < .02)) g.z = 0;     // pengaman
  return g;
}
/* Bayangan bulat di bawah mobil. Selain bayangan matahari (yang bisa dimatikan di HP), ini yang membuat tinggi lompatan terbaca dari kamera belakang. */
const geoBayang = new T.CircleGeometry(1, 24);
function bayang() { const o = new T.Mesh(geoBayang, new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .36, depthWrite: false, fog: false })); o.rotation.order = 'YZX'; o.renderOrder = 2; scene.add(o); return o; }
function buang(c) { drop(c.m); if (c.sh) { scene.remove(c.sh); c.sh.material.dispose(); c.sh = null; } if (c.jk) { scene.remove(c.jk.m); c.jk.m.geometry.dispose(); c.jk.m.material.dispose(); c.jk = null; } }
/* ---------- Efek lompat dan mendarat ----------
   Hanya tampilan; hasil balapan tetap dari step(). Mobil melaju sekitar 6 m per detik, jadi apa pun yang diam di lintasan sudah keluar layar
   dalam sepersekian detik. Karena itu semua efek ikut bersama mobil:
   - jejak: dua pita tipis dari roda belakang selama mobil melayang. Jarak pita ke lantai jalur memperlihatkan tinggi lompatan;
   - debu: semburan dari roda belakang saat roda lepas dari bibir tanjakan dan, lebih banyak, saat mendarat. Makin keras mendaratnya, makin banyak;
   - percik: bunga api kecil kalau mendarat kasar atau klontang;
   - kilat: pita terang di lantai jalur yang melebar dari bawah mobil pada saat roda menyentuh lintasan.
   Semuanya ringan: dua jaring bersama untuk butir, empat pita kilat, dan satu jaring jejak per mobil. */
const FX = (() => {
  const ND = 84, NP = 36, bahanFx = o => new T.MeshBasicMaterial(Object.assign({ transparent: true, depthWrite: false, fog: false }, o));
  const debu = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), bahanFx({ color: '#d3ccbe', opacity: .78 }), ND);
  const percik = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), bahanFx({ color: '#ffb640', opacity: .95, blending: T.AdditiveBlending }), NP);
  for (const m of [debu, percik]) { m.count = 0; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.renderOrder = 3; scene.add(m); }
  const geoKilat = new T.RingGeometry(.5, 1, 28), kilat = [];
  for (let i = 0; i < 4; i++) { const m = new T.Mesh(geoKilat, bahanFx({ color: '#8fe2ff', opacity: 0, side: T.DoubleSide })); m.rotation.order = 'YZX'; m.visible = false; m.renderOrder = 2; scene.add(m); kilat.push({ m, c: null, t: 9, T: 1, k: 0 }); }
  const D = [], P = [], o = new T.Object3D(), Z1 = new T.Vector3(0, 0, 1), arahP = new T.Vector3();
  const rnd = (a, b) => a + Math.random() * (b - a);
  return {
    kosong() { D.length = P.length = 0; debu.count = percik.count = 0; kilat.forEach(g => { g.t = 9; g.c = null; g.m.visible = false; }); },
    /* n butir debu dari kedua roda belakang. (x, y, z) titik tengah as belakang di lantai, f arah maju, r arah kanan, v laju mobil dalam satuan layar per detik.
       Butir mula-mula membawa hampir seluruh laju mobil lalu cepat tertahan udara: ia tertinggal ke belakang mobil selama sepersekian detik, cukup untuk terlihat. */
    debu(x, y, z, fx, fz, rx, rz, v, n, kuat) {
      for (let i = 0; i < n && D.length < ND; i++) { const sisi = Math.random() < .5 ? -1 : 1, mj = v * rnd(.84, .96), ke = sisi * rnd(.3, 2.2) * kuat;
        D.push({ x: x + rx * sisi * rnd(.3, .45), y: y + .05, z: z + rz * sisi * rnd(.3, .45), vx: fx * mj + rx * ke, vy: rnd(.7, 2.2) * kuat, vz: fz * mj + rz * ke, t: 0, T: rnd(.2, .32), r: rnd(.11, .2) * (.8 + .3 * kuat) }); } },
    percik(x, y, z, fx, fz, rx, rz, v, n) {
      for (let i = 0; i < n && P.length < NP; i++) { const sisi = Math.random() < .5 ? -1 : 1, mj = v * rnd(.72, 1.02), ke = sisi * rnd(.8, 5);
        P.push({ x: x + rx * sisi * rnd(0, .4), y: y + .05, z: z + rz * sisi * rnd(0, .4), vx: fx * mj + rx * ke, vy: rnd(2.2, 6), vz: fz * mj + rz * ke, t: 0, T: rnd(.18, .34) }); } },
    /* pita terang di lantai jalur di bawah mobil c, k = keras benturan 0..1 */
    kilat(c, k) { const g = kilat.reduce((a, b) => b.t / b.T > a.t / a.T ? b : a); g.c = c; g.t = 0; g.T = .3; g.k = k; g.m.visible = true; },
    maju(dt) {
      if (!(dt > 0)) return;
      let n = 0;
      for (let i = D.length - 1; i >= 0; i--) { const d = D[i]; d.t += dt; if (d.t >= d.T) { D.splice(i, 1); continue; }
        const rem = Math.exp(-6 * dt); d.vx *= rem; d.vz *= rem; d.vy = d.vy * Math.exp(-3 * dt) - 2.5 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; }
      for (const d of D) { const u = d.t / d.T, sk = d.r * (u < .22 ? .35 + .65 * u / .22 : 1 - (u - .22) / .78 * .92); o.position.set(d.x, d.y, d.z); o.quaternion.identity(); o.scale.setScalar(sk); o.updateMatrix(); debu.setMatrixAt(n++, o.matrix); }
      debu.count = n; if (n) debu.instanceMatrix.needsUpdate = true;
      n = 0;
      for (let i = P.length - 1; i >= 0; i--) { const d = P[i]; d.t += dt; if (d.t >= d.T) { P.splice(i, 1); continue; } d.vy -= 34 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; }
      for (const d of P) { const u = d.t / d.T, laju = Math.hypot(d.vx, d.vy, d.vz) || 1; arahP.set(d.vx / laju, d.vy / laju, d.vz / laju); o.position.set(d.x, d.y, d.z); o.quaternion.setFromUnitVectors(Z1, arahP);
        o.scale.set(.04, .04, (.16 + laju * .006) * (1 - u * .7)); o.updateMatrix(); percik.setMatrixAt(n++, o.matrix); }
      percik.count = n; if (n) percik.instanceMatrix.needsUpdate = true;
      for (const g of kilat) { if (!g.m.visible) continue; g.t += dt; const u = g.t / g.T, c = g.c; if (u >= 1 || !c || c.out || !c.m) { g.m.visible = false; g.c = null; continue; }
        const p = TR.pos(c.lane, c.s), e = 1 - (1 - u) * (1 - u);        // ikut mobil: memanjang ke depan dan belakang di dalam jalur, lebarnya tidak melewati pagar
        g.m.position.set(p.x * U, TR.y(c.lane, c.s) * U + .035, -p.y * U); g.m.rotation.set(-Math.PI / 2, p.a, Math.atan(TR.sl(c.lane, c.s)));
        g.m.scale.set(1 + (1.5 + 1.2 * g.k) * e, .5 + .06 * e, 1); g.m.material.opacity = (.7 + .25 * g.k) * (1 - u) * (1 - u); }
    }
  };
})();
/* Jejak di udara: dua pita tipis dari roda belakang. Titik kepala menempel di mobil selama melayang; titik-titik di belakangnya diam di tempat dan memudar.
   Warnanya biru muda terang supaya terlihat di atas keping merah, putih, maupun kuning. */
const JN = 14, J_UMUR = .17;
function jejak(redup) {
  const g = new T.BufferGeometry(), pos = new Float32Array(JN * 4 * 3), col = new Float32Array(JN * 4 * 4), idx = [], k = new T.Color('#2fc4ff');
  for (let r = 0; r < 2; r++) for (let i = 0; i < JN - 1; i++) { const a = (r * JN + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 4)); g.setIndex(idx);
  for (let i = 0; i < JN * 4; i++) { col[i * 4] = k.r; col[i * 4 + 1] = k.g; col[i * 4 + 2] = k.b; }
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide })); m.frustumCulled = false; m.visible = false; m.renderOrder = 3; scene.add(m);
  return { m, pts: [], pos, col, kuat: redup ? .5 : .85, udara: false };
}
function jejakMaju(jk, dt, aktif, x, y, z, rx, rz) {
  const P = jk.pts;
  for (const q of P) if (!q.kepala) q.t += dt;
  while (P.length && P[P.length - 1].t > J_UMUR) P.pop();
  if (aktif) {
    let h = P[0];
    if (!h || !h.kepala) { h = { kepala: 1, w: 0, t: 0 }; P.unshift(h); if (P.length > JN) P.length = JN; }
    h.x = x; h.y = y; h.z = z; h.rx = rx; h.rz = rz; h.w += dt;
    if (h.w > .021) h.kepala = 0;                // dibekukan dan mulai memudar; kepala baru dibuat di bingkai berikutnya
  } else if (P[0] && P[0].kepala) P[0].kepala = 0;
  if (P.length < 2) { jk.m.visible = false; return; }
  const pos = jk.pos, col = jk.col, HW = .39, W = .085;
  for (let r = 0; r < 2; r++) { const sisi = r ? 1 : -1;
    for (let i = 0; i < JN; i++) { const q = P[Math.min(i, P.length - 1)], a = (r * JN + i) * 2, cx = q.x + q.rx * sisi * HW, cz = q.z + q.rz * sisi * HW, al = i < P.length ? jk.kuat * (1 - q.t / J_UMUR) : 0;
      pos[a * 3] = cx - q.rx * W; pos[a * 3 + 1] = q.y; pos[a * 3 + 2] = cz - q.rz * W; pos[a * 3 + 3] = cx + q.rx * W; pos[a * 3 + 4] = q.y; pos[a * 3 + 5] = cz + q.rz * W;
      col[a * 4 + 3] = col[a * 4 + 7] = al; } }
  const at = jk.m.geometry.attributes; at.position.needsUpdate = at.color.needsUpdate = true; jk.m.visible = true;
}
const eye = new T.Vector3(), look = new T.Vector3(), arah = new T.Vector3(1, 0, 0), tmp = new T.Vector3();
/* kamera yang memuat seluruh lintasan; di layar tegak, sisi panjang lintasan dibuat tegak */
function kameraAtas() {
  const b = TR.bbox, cx = (b.x0 + b.x1) / 2 * U, cz = -(b.y0 + b.y1) / 2 * U, w = (b.x1 - b.x0) * U + 6, h = (b.y1 - b.y0) * U + 6;
  const vf = Math.tan(25 * Math.PI / 180), putar = (cam.aspect < 1) == (w > h), lebar = putar ? h : w, dalam = putar ? w : h;   // sisi panjang lintasan mengikuti sisi panjang layar
  const D = Math.max(lebar / (2 * vf * cam.aspect), dalam * 1.02 / (2 * vf)) * 1.08;
  if (putar) eye.set(cx - D * .42, D * .9, cz); else eye.set(cx, D * .9, cz + D * .42);
  look.set(cx, 0, cz); sunFit(cx, cz, Math.max(w, h) / 2 + 8);
}
function camera(dt) {
  let f = 50, cepat = 6, ikut = 14, pakai = cam; // kecepatan kamera dan arah pandang mengejar sasarannya; kamera yang dipakai
  if (mode == 'garage' || mode == 'lobi') {
    if (mode == 'garage' && tab == 'lintasan') kameraAtas();
    else {                                       // mobil di meja putar: geser untuk memutar, cubit atau roda tetikus untuk memperbesar
      const p = PED, z = mode == 'lobi' ? null : TAB.find(t => t[0] == tab)[2], now = performance.now(), a = (z ? z[0] + Math.sin(now * .0005) * .3 : .6 + now * .00025) + putarG, R = (z ? z[1] : 3.5) * (cam.aspect < 1 ? 1.22 : 1) * zoomG;
      const ly = (z ? .98 : 1.05) - (innerWidth < 720 ? .32 : 0) * zoomG, hy = z ? z[2] : 2.3;
      eye.set(p.x + Math.cos(a) * R, ly + (hy - ly) * zoomG, p.z + Math.sin(a) * R); look.set(p.x + (z ? z[3] : 0) * zoomG, ly, p.z); f = 42; cepat = 9; sunFit(p.x, p.z, 30);
    }
  } else {
    // kamera belakang membidik arah lintasan sedikit di depan mobil, supaya sudah lurus lagi begitu mobil keluar tikungan dan masuk tanjakan
    const c = cars[0], p = c.pc || c.m.position, a = TR.pos(c.lane, c.s + (camI == 2 && mode == 'race' ? KAM_DEPAN : 0)).a, tegak = cam.aspect < 1;
    if (mode == 'count') {                       // dari belakang kotak start, papan gerbang terlihat
      const q = TR.pos(1, START), y = TR.hr(1, START) * U; eye.set(q.x * U - (tegak ? 10.5 : 7.5), y + (tegak ? 9.5 : 6), -q.y * U); look.set(q.x * U + 3.6, y + 1, -q.y * U); arah.set(1, 0, 0); sunFit(p.x, p.z, 30);
    } else if (camI == 0 || camI == 2) {         // ikut dari atas-belakang atau dari belakang; arah pandang dihaluskan supaya tidak berayun di tikungan
      const bl = camI == 2;
      if (!c.out) {
        // belakang: kamera di belakang-atas mobil dan memandang jauh ke depan, jadi mobil tampak di bagian bawah layar dan lintasan di depannya terlihat
        /* Belakang: sudut pandang seperti kamera bawaan slope.id (diukur dari video pemain): kamera tepat di belakang mobil, menunduk sekitar 43° ke arah mobil,
           sudut pandang mendatar 72° (slope.id sekitar 80°), mobil sedikit di bawah tengah layar dan lintasan lurus ke atas. Arah kamera mengikuti arah lintasan, bukan arah mobil,
           jadi mobil yang miring atau tidak lurus saat lompat dan mendarat langsung terlihat. Tidak ada efek melebar atau guncangan di kamera ini.
           Atas: lebih tinggi dan sengaja tertinggal di tikungan; makin kencang makin mundur dan melebar. */
        kamLaju += ((TENANG || bl ? 0 : Math.min(1, c.v / 9)) - kamLaju) * (snapCam ? 1 : 1 - Math.exp(-dt * 2.5));
        const D = (bl ? 7.6 : (tegak ? 22 : 13.5) * (1 + .14 * kamLaju)) * ZOOM[zoomI], el = bl ? .745 : .96, gy = TR.hr(c.lane, c.s) * U;
        tmp.set(Math.cos(a), 0, -Math.sin(a)); arah.lerp(tmp, snapCam ? 1 : 1 - Math.exp(-dt * (bl ? KAM_LAJU : TENANG ? 4.2 : 2.4))).normalize();
        f = bl ? Math.max(42, Math.min(104, 2 * Math.atan(.727 / cam.aspect) * 57.2958)) : 50 + 13 * kamLaju;      // sudut pandang mendatar 72°: sedikit lebih sempit dari slope.id supaya tikungan rapat tidak memusingkan
        // tinggi kamera mengejar tinggi lintasan dengan pelan: saat mobil menaiki tanjakan ia terlihat naik di layar, dan saat turun terlihat turun, bukan rata
        kamY = snapCam || TENANG ? gy : kamY + (gy - kamY) * (1 - Math.exp(-dt * 2.4));
        eye.copy(p).addScaledVector(arah, -D * Math.cos(el)).setY(kamY + D * Math.sin(el)); look.copy(p).addScaledVector(arah, bl ? D * .49 : D * .2).setY(kamY + (bl ? 0 : .4));
        sunFit(p.x, p.z, Math.min(70, 26 + D));
      } else look.copy(p);
      cepat = bl ? 22 : TENANG ? 18 : 7; ikut = bl ? 26 : TENANG ? 24 : 11;      // belakang: kamera hampir kaku terhadap mobil; mobil hanya sedikit menjauh saat kencang
    } else if (camI == 1) {                      // isometrik (2.5D): sudut tetap, tanpa perspektif, hanya bergeser mengikuti mobil
      const H = (tegak ? 13 : 8) * ZOOM[zoomI];
      Object.assign(camO, { top: H, bottom: -H, left: -H * cam.aspect, right: H * cam.aspect }); camO.updateProjectionMatrix();
      look.set(p.x, TR.hr(c.lane, c.s) * U + .3, p.z); if (c.out) look.y = p.y; eye.copy(look).add(ISO);
      cepat = ikut = 16; pakai = camO; sunFit(p.x, p.z, Math.min(70, 22 + H * 2));
    } else if (camI == 3) {                      // tribun: titik tetap terdekat di sekeliling lintasan
      const b = TR.bbox, cx = (b.x0 + b.x1) / 2 * U, cz = -(b.y0 + b.y1) / 2 * U, rx = (b.x1 - b.x0) * U / 2 + 9, rz = (b.y1 - b.y0) * U / 2 + 9; let best = 1e9;
      for (let i = 0; i < 8; i++) { tmp.set(cx + Math.cos(i * .785) * rx, 8, cz + Math.sin(i * .785) * rz); const d = tmp.distanceToSquared(p); if (d < best) { best = d; eye.copy(tmp); } }
      look.copy(p); f = 30; cepat = 30; sunFit(p.x, p.z, 30);
    } else kameraAtas();
  }
  if (guncang > .002 && !TENANG && mode == 'race' && camI == 0) { eye.x += (Math.random() - .5) * guncang; eye.y += (Math.random() - .5) * guncang * 1.4; eye.z += (Math.random() - .5) * guncang; guncang *= Math.exp(-dt * 9); } else guncang = 0;
  const k = snapCam || !cam.target ? 1 : 1 - Math.exp(-dt * cepat);
  cam.position.lerp(eye, k); if (!cam.target) cam.target = look.clone(); cam.target.lerp(look, snapCam ? 1 : 1 - Math.exp(-dt * ikut)); snapCam = false;
  cam.lookAt(cam.target);
  if (cam.fov != f) { cam.fov = f; cam.updateProjectionMatrix(); }
  if (pakai == camO) { camO.position.copy(cam.position); camO.lookAt(cam.target); }
  kam = pakai;
}
function size() { const r = $('stage').getBoundingClientRect(); if (!r.width || !r.height) return; ren.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); }
const ro = new ResizeObserver(size); ro.observe($('stage'));

function tick(dt) {
  if (jeda) return;
  if (mode == 'count') {
    const b = cd; cd += dt;
    for (const t of [.5, 1.1, 1.7]) if (b < t && cd >= t) hit(440, .1);
    papan('SIAP', '#ffcf40', cd < .5 ? 0 : cd < 1.1 ? 1 : cd < 1.7 ? 2 : 3);
    if (cd >= HIJAU) {                           // palang turun, semua mobil lepas bersamaan
      cars.forEach(c => { c.hold = BOX.jatuh + Math.random() * .04; });   // papan butuh sekejap untuk jatuh
      mode = 'race'; acc = 0; goT = 0; hit(880, .35); play('saklar', .8); hit(190, .12, .3); letup(1500, 2, .3, .06); say('GO!', .9);   // palang terangkat, papan box start jatuh
    }
  }
  if (mode == 'race') {
    goT += dt; acc += dt * tempo;
    while (acc >= 1 / 240) {
      acc -= 1 / 240;
      for (const c of cars) {
        const n = c.darat; step(c, 1 / 240);
        while (c.laps.length < TR.laps && c.dist >= (c.laps.length + 1) * TR.L) c.laps.push(c.t - (c.dist - (c.laps.length + 1) * TR.L) / Math.max(c.vx, .1));
        if (c.darat > n && !c.out) {             // baru saja menyentuh lintasan
          const me = c == cars[0], e = c.ev[c.ev.length - 1], pantul = c.air, baru = e && c.t - e.t < .01, velo = diVelo(c) || baru && lcDi(START + e.d - e.len);
          if (!velo && (pantul || baru && e.air > .07)) {      // efek mendarat: kilat di lantai jalur sekarang, debu dan percik disemburkan dari roda di place()
            const k = Math.max(.25, Math.min(1, (c.vn || 0) / 2.4)); FX.kilat(c, k); c.fxT = .1 + .1 * k; c.fxK = .7 + .6 * k; c.fxP = pantul || baru && e.q == 'kasar' ? Math.round(5 + 6 * k) : 0;
          }
          if (velo) { /* naik atau turun velo, termasuk lompatan kecil yang mulai di atasnya: cukup suara roller */ }
          else if (pantul) { c.tagT = 1.2; if (me) { suaraDarat(c, c.vn, true); say('Klontang!', .9); guncang = .5; } else play('klontang', .25, .9 + Math.random() * .25); }
          else if (me && e && c.t - e.t < .01 && e.air > .1) { suaraDarat(c, c.vn, false); guncang = Math.max(guncang, Math.min(.4, .09 * (c.vn || 0))); if (e.air > .2) say(`${koma(e.len)} m · ${sikap(e)}${e.q == 'kasar' ? ' · kasar' : ''}`, 1); }
        }
      }
    }
    const me = cars[0];
    if (!me.selipTutup && !me.out) {             // catat sampai mana ban selip sejak start
      if (me.u - me.v > .05 && !me.air) me.selipD = me.dist;
      else if (me.t > .6) { me.selipTutup = 1; if (me.selipD > .4) say(`Selip ${fmt(me.t, 1)} dtk · ${koma(me.selipD)} m`, 1.4); }
    }
    for (const c of cars) if (c.tagT > 0) c.tagT -= dt * tempo;
    if (!me.out && me.fin == null && (!me.log.length || me.t - me.log[me.log.length - 1][0] > .08)) me.log.push([me.t, me.v * 3.6]);
    if (goT < 1) papan('GO!', '#3fe06a', 4); else papan(jam(me.fin != null ? me.fin : me.t), me.out ? '#ff5a3c' : '#ffcf40');
    if (me.out || me.fin != null || cars.every(c => c.out || c.fin != null)) {
      if (!endT && me.fin != null) { say('Finis!', 1.6); play('tepuk', .7); }
      endT += dt; const sisa = cars.some(c => !c.out && c.fin == null);
      if (endT > (sisa ? 6 : 2.2)) result();
    }
  }
  if (mode == 'race' || mode == 'count') hud();
  if (gerb) {                                    // box start: saat GO palang terangkat dan papan jatuh di engselnya
    const lepas = mode == 'race' || mode == 'result', q = gerb.palang.position; q.y += ((lepas ? gerb.y0 + 1 : gerb.y0) - q.y) * Math.min(1, dt * 24);
    gerb.sudut = lepas ? BOX.sudut * Math.min(1, (goT / BOX.jatuh) ** 2) : 0; gerb.eng.rotation.z = -gerb.sudut;
  }
  for (const c of cars) place(c, dt * (mode == 'race' ? tempo : 1));
  FX.maju(dt * (mode == 'race' ? tempo : 1));
  if (ac) mix();
  if (msgT > 0 && (msgT -= dt) <= 0) $('msg').textContent = '';
  if (mode == 'garage' || mode == 'lobi' || cars.length) camera(dt);
}
let prev = 0;
function frame(now) { const d = Math.min(.05, (now - prev) / 1000 || 0); requestAnimationFrame(frame); tick(d); jaga((now - prev) / 1000 || 0); prev = now;
  uG.sorak.value += ((cars.some(c => c.fin != null || c.out) ? 1 : mode == 'race' ? .25 : 0) - uG.sorak.value) * .05;
  gambar(fokusKam(), jeda ? 0 : d); }
/* jarak fokus mengikuti mobil sendiri; garasi dan tribun paling kabur, kamera belakang hampir tajam semua, kamera seluruh lintasan dan isometrik tajam semua */
function fokusKam() {
  if (mode == 'garage' || mode == 'lobi') return mode == 'garage' && tab == 'lintasan' ? [1, 0, 0] : [cam.position.distanceTo(cam.target), 1.5, 1.1];
  if (!cars.length || kam == camO || mode != 'count' && camI == 4) return [1, 0, 0];
  const d = cam.position.distanceTo(cars[0].m.position);
  return mode == 'count' ? [d, .45, 5] : camI == 2 ? [d * 1.6, .22, 9] : camI == 3 ? [d, .9, 3] : [d, .5, 6];      // kamera belakang: lintasan di depan mobil harus tetap tajam
}
/* ---------- Pilihan efek gambar ---------- */
function efekUI() {
  for (const id of ['mutu', 'mutuJ']) for (const b of $(id).children) b.setAttribute('aria-pressed', b.dataset.m == mutu);
  $('efek').innerHTML = EFEK.map(([k, n, d]) => `<button data-e="${k}" role="switch" aria-checked="${efek[k]}"><span><b>${n}</b><small>${d}${efek[k] && turun.has(k) ? ' Sedang dimatikan otomatis supaya lancar.' : ''}</small></span><i></i></button>`).join('');
}
$('efek').onclick = e => { const b = e.target.closest('[data-e]'); if (!b) return; const k = b.dataset.e;
  if (efek[k] && turun.has(k)) turun.delete(k); else { efek[k] = !efek[k]; turun.delete(k); }
  mutu = 'sendiri'; terapkanEfek(); efekUI(); $('efek').querySelector(`[data-e=${k}]`).focus(); play('saklar', .35); simpan(); };
const pilihMutu = e => { const b = e.target.closest('[data-m]'); if (!b) return; mutu = b.dataset.m; terapkanMutu(mutu); size(); efekUI(); play('saklar', .35); simpan(); };
$('mutu').onclick = $('mutuJ').onclick = pilihMutu;
saatTurun = efekUI; efekUI();

/* ---------- Lobby: pilih mobil, lihat dari dekat, mulai time attack ---------- */
function lobi() {
  mode = 'lobi'; jeda = false; cars.forEach(buang); cars = []; FX.kosong(); snapCam = true; shown = '';
  B.className = 'lobi'; $('panel').hidden = $('brand').hidden = $('hud').hidden = $('res').hidden = $('jeda').hidden = true; $('lobi').hidden = false;
  quiet(); papan('DK MINI 4WD', '#ffcf40'); size(); sync();
}
function lobiUI(D, wr, boleh, no) {
  const id = sidik(TR.key), rk = rekor[id], l = Array.isArray(ta[id]) ? ta[id] : [];
  $('lCar').innerHTML = `<b>${esc(garasi[aktif].nama)}</b><small>${SASIS[cfg.sasis][0]} · ${namaMotor(cfg)}</small>`;
  $('lPrev').disabled = $('lNext').disabled = garasi.filter(Boolean).length < 2;
  $('lNama').textContent = nama;
  $('lStat').innerHTML = [['Speed checker', koma(cekLaju(D) * 3.6) + ' km/jam'], ['Berat mobil', Math.round(D.gram) + ' g'], ['Rekor', rk ? fmt(rk) + ' dtk' : 'Belum ada']].map(a => `<div>${a[0]}<strong>${a[1]}</strong></div>`).join('');
  const pesan = [...(boleh ? [] : ['Tidak lolos scrutineering: ' + no.map(p => p.v).join(', ') + '.']), ...wr];
  $('lWarn').innerHTML = pesan.map(t => `<li>${t}</li>`).join(''); $('lWarn').hidden = !pesan.length;
  $('lTrk').textContent = TR.nama; $('lInfo').textContent = `${TR.laps} lap · ${koma(TR.L * TR.laps, 1)} m · ${TEMA[tema].nama}` + (btoAsli() ? ` · BTO lomba asli ${fmt(btoAsli())} dtk` : '');
  for (const b of $('lJalur').children) b.setAttribute('aria-pressed', +b.dataset.j == jalurStart);
  $('lGo').disabled = !boleh; $('lGo').textContent = boleh ? 'Mulai time attack' : 'Perbaiki mobil di garasi';
  $('lRace').disabled = !boleh; $('lRace').innerHTML = '<b>Balapan cepat</b><small>Lawan dua mobil, jalur diundi</small>';
  $('lRek').innerHTML = l.length ? l.map((r, i) => `<li><b>${i + 1}</b>${esc(r.m)}<small>jalur ${esc(r.j || '–')}</small><span>${fmt(+r.t)} dtk</span></li>`).join('')
    : '<li class="ksg">Belum ada catatan. Selesaikan satu time attack dengan mobil yang lolos scrutineering.</li>';
}
const gantiMobil = d => { let i = aktif; do i = (i + d + 4) % 4; while (!garasi[i]); if (i != aktif) { pakaiMobil(i); play('saklar', .35); sync(); } };
$('lPrev').onclick = () => gantiMobil(-1); $('lNext').onclick = () => gantiMobil(1);
let bukaDari = null;
const bukaGarasi = e => { bukaDari = e.currentTarget; hapusI = -1; slots(); $('gNama').value = nama; $('grs').hidden = false; $('gTutup').focus(); };
$('lCar').onclick = $('lNama').onclick = $('bMobil').onclick = bukaGarasi;
$('gTutup').onclick = () => { $('grs').hidden = true; if (bukaDari) bukaDari.focus(); };
$('gNama').addEventListener('change', e => { nama = e.target.value.trim().slice(0, 14) || 'Kamu'; e.target.value = $('nama').value = nama; sync(); });
$('lJalur').onclick = e => { const b = e.target.closest('[data-j]'); if (!b) return; jalurStart = +b.dataset.j; for (const x of $('lJalur').children) x.setAttribute('aria-pressed', x == b); play('saklar', .35); simpan(); };
$('lGo').onclick = () => start('solo');
$('lRace').onclick = () => start('race');
$('lGar').onclick = () => { garage(); buka(tab == 'lintasan' ? 'sasis' : tab); };
$('lLin').onclick = () => { garage(); buka('lintasan'); };
$('bLobi').onclick = () => lobi();
/* Mobil pajangan bisa diputar dan diperbesar: geser satu jari, cubit dua jari, roda tetikus, atau tombol + dan −. */
const ZG = [.42, 1.6], setZoomG = z => { zoomG = Math.max(ZG[0], Math.min(ZG[1], z)); $('lZi').disabled = zoomG <= ZG[0] + 1e-3; $('lZo').disabled = zoomG >= ZG[1] - 1e-3; };
$('lZi').onclick = () => setZoomG(zoomG * .8); $('lZo').onclick = () => setZoomG(zoomG * 1.25);
{ const st = $('stage'), jari = new Map(); let jarak0 = 0, z0 = 1;
  const bisa = () => mode == 'lobi' || mode == 'garage' && tab != 'lintasan', dua = () => { const [a, b] = [...jari.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  st.addEventListener('pointerdown', e => { if (!bisa()) return; jari.set(e.pointerId, [e.clientX, e.clientY]); try { st.setPointerCapture(e.pointerId); } catch { } if (jari.size == 2) { jarak0 = dua(); z0 = zoomG; } });
  st.addEventListener('pointermove', e => { const p = jari.get(e.pointerId); if (!p) return;
    if (jari.size == 1) putarG += (e.clientX - p[0]) * .01;
    jari.set(e.pointerId, [e.clientX, e.clientY]);
    if (jari.size == 2 && jarak0 > 10) setZoomG(z0 * jarak0 / Math.max(10, dua())); });
  const lepas = e => jari.delete(e.pointerId); st.addEventListener('pointerup', lepas); st.addEventListener('pointercancel', lepas);
  st.addEventListener('wheel', e => { if (!bisa()) return; e.preventDefault(); setZoomG(zoomG * Math.exp(e.deltaY * .0012)); }, { passive: false });
}
setZoomG(.8);

/* ---------- Mulai ---------- */
{ const lama = sv.v === VER && sv.trk && Array.isArray(sv.trk.pot) && sv.trk.pot.length ? sv.trk : null, bawaan = lama && LAYOUT.find(l => l.id == lama.id);
  if (lama && !bawaan && sv.fis !== FIS) lama.pot.forEach(p => { if (p && p.sd === 15) p.sd = 12; });      // sudut slope bawaan turun dari 15° ke 12° (ukuran dari video lomba); lintasan buatan pemain ikut
  const pakai = bawaan ? { ...bawaan, lap: lama.lap || bawaan.lap } : lama;      // layout bawaan selalu diambil dari versi terbaru, bukan dari salinan yang tersimpan
  if (!pakai || pasang(pakai)) pasang(LAYOUT[0]); }
buka(tab); slots(); lintasanUI(); size(); lobi(); snapCam = true;
requestAnimationFrame(frame);
setTimeout(() => gambarKartu($('form')), 60);

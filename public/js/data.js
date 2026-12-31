'use strict';
/* DK Mini 4WD — data komponen.
   Motor: lembar spesifikasi resmi Tamiya (rpm, torsi, dan arus pada beban anjuran; tegangan 2,4–3,0 V), ditambah rpm tanpa beban hasil ukur pemain.
   Lintasan: Japan Cup Junior Circuit (JCJC). Berat damper bertanda "perkiraan" bukan angka resmi. */
const G = 9.81;

// kunci: [nama, rpm min, rpm maks, torsi min, torsi maks (mN·m), arus min, arus maks (A), warna tutup, buatan Tamiya yang umum di lomba,
//         rpm tanpa beban pada 3 V]
// Enam angka pertama dari lembar resmi Tamiya (titik beban anjuran). Angka terakhir bukan angka Tamiya: Power-Dash dan Sprint-Dash dari pengukuran
// mini4wd-racemate (rata-rata 6–7 dinamo), Hyper-Dash 3 dari rentang yang diukur mini4-masters, sisanya perkiraan 1,5 × rpm beban anjuran.
const MOTOR = {
  tt2:    ['Torque-Tuned 2', 12300, 14700, 1.6, 2.0, 1.7, 2.0, '#f07a1c', 1, 20200],
  at2:    ['Atomic-Tuned 2', 12700, 14900, 1.5, 1.8, 1.8, 2.2, '#8d949a', 1, 20700],
  light:  ['Light-Dash',     14600, 17800, 1.3, 1.9, 1.5, 2.2, '#f4d21f', 1, 24300],
  hyper:  ['Hyper-Dash 3',   17200, 21200, 1.4, 1.9, 1.6, 3.0, '#d8281c', 1, 29000],
  power:  ['Power-Dash',     19900, 23600, 1.5, 2.0, 2.5, 3.3, '#1f9a4a', 1, 33100],
  sprint: ['Sprint-Dash',    20700, 27200, 1.3, 1.8, 2.8, 3.8, '#f3f3ee', 1, 38300],
  ultra:  ['Ultra-Dash',     24000, 27500, 1.4, 1.9, 4.0, 5.0, '#c79a2e', 0, 38600],
  plasma: ['Plasma-Dash',    25000, 28000, 1.4, 1.9, 4.1, 5.2, '#17181a', 0, 39800],
  rt2:    ['Rev-Tuned 2',    13400, 15200, 1.2, 1.5, 1.6, 2.0, '#2a66c9', 1, 21500],
  mach:   ['Mach-Dash PRO',  20000, 24500, 1.3, 1.8, 2.6, 3.5, '#8a2fc0', 1, 33400]
};
/* Kelistrikan tiap dinamo, dihitung dari tabel di atas. Titik beban anjuran (nilai tengah rentang) dianggap berlaku pada 2,4 V; rpm tanpa beban pada 3 V.
   Dinamo DC: tegangan = kt × putaran + arus × R, torsi = kt × (arus − I0). Tiga angka itu memberi kt (N·m/A), I0 (arus tanpa beban, A), dan R (hambatan lilitan dan sikat, Ω). */
const V_ANJURAN = 2.4;
function listrik(mt) {
  const T = (mt[3] + mt[4]) / 2e3, I = (mt[5] + mt[6]) / 2, wl = (mt[1] + mt[2]) / 2 * Math.PI / 30, w0 = mt[9] * Math.PI / 30;
  const b = (3 - V_ANJURAN) * I - T * wl, a = I * (w0 - wl), kt = (b + Math.sqrt(b * b + 4 * a * V_ANJURAN * T)) / (2 * a);
  return { kt, I0: I - T / kt, R: (V_ANJURAN - kt * wl) / I, T, I, wl };
}
const DINAMO = Object.fromEntries(Object.entries(MOTOR).map(([k, mt]) => [k, listrik(mt)]));
// kelas motor di Indonesia Damper Class: Tuned dan Dash. Menurut praktik lomba IDC sekarang, kelas Dash boleh sampai Ultra-Dash; Plasma-Dash tetap dilarang.
const KELAS_MOTOR = { tuned: ['tt2', 'at2', 'rt2'], dash: ['tt2', 'at2', 'rt2', 'light', 'hyper', 'power', 'sprint', 'mach', 'ultra'] };
const VOLT_IDC = 3.2;                           // sepasang baterai NiMH 1,2 V yang baru dicas boleh sampai 3,2 V
const GIR = [5, 4.2, 4, 3.7, 3.5];
const BAN = [25, 27, 31];                       // diameter asli (mm) sebelum dibubut: small, medium, large (perkiraan)
const NAMA_BAN = { 25: 'Small', 27: 'Medium', 31: 'Large' };
const BAN_MIN = 22;                             // batas bawah diameter ban di aturan resmi
// jenis roda, kunci: [nama, pantulan saat mendarat, cengkeram selama ban masih menggigit, gesekan di tikungan, warna, selisih berat sepasang (g),
//   1 = boleh di lomba resmi, cengkeram setelah ban selip, sisa cengkeram saat roda berputar di tempat (bagian dari angka sebelumnya)]
// Cengkeram ban yang selip bergantung pada rasio selip = beda laju roda dan mobil dibagi laju roda. Roda yang berputar di tempat (rasio 1) tinggal punya
// "sisa"-nya; makin dekat laju mobil ke laju roda, cengkeram kembali ke angka selipnya. Kompon keras dan licin kehilangan lebih banyak.
// Itu sebabnya mobil yang turun dari box start dengan roda melengking butuh waktu sebelum bisa menarik, sedangkan selip sesudah mendarat cepat pulih.
// Urutan dari yang paling mencengkeram dan memantul (soft) sampai yang paling licin (maroon). Menurut Tamiya, ban maroon (low friction)
// sekeras super hard, jadi pantulannya sama, tapi cengkeramnya lebih rendah. Ban yang sudah selip mencengkeram lebih lemah daripada ban yang masih menggigit,
// jadi roda yang lepas saat start terus berputar di tempat sampai laju mobil menyusul. Angka pantulan dan cengkeram sendiri perkiraan.
const KOMPON = {
  maroon: ['Low Friction (maroon)', .34, .60,  .009, '#541620', 0,    1, .50, .20],
  super:  ['Super Hard',     .34, .72,  .014, '#0c0d0e', 0,    1, .60, .22],
  keras:  ['Hard',           .40, .88,  .018, '#33373c', 0,    1, .72, .25],
  soft:   ['Soft',           .52, 1.20, .028, '#26272b', 0,    1, .98, .45],
  karet:  ['Normal',         .46, 1.05, .022, '#1c1d1f', 0,    1, .86, .40]
};
/* velg dengan nama produknya. kunci: [nama, ukuran ban yang cocok (25 small, 27 medium, 31 large), lebar pelek (mm), diameter pelek (mm),
   berat sepasang (g), keluar (mm, seberapa jauh roda menjorok ke luar; kalau velg dibalik roda masuk sejauh ini), bahan, keterangan].
   Nama dari kemasan Tamiya dan sebutan toko di Indonesia; ukuran, berat, dan keluar perkiraan. */
const VELG = {
  mercy: ['Small Dia. Narrow 3-Spoke Carbon Reinforced Wheels', 25, 8.5, 20,   2.6, 3,   'cf', 'Velg small carbon mercy. Kaku, biasa di depan dan dibalik'],
  n3:    ['Small Dia. Narrow 3-Spoke Wheels',                   25, 8.5, 20,   2.2, 2.5, 'pp', 'Velg small narrow 3 spoke. Plastik ringan, biasa di belakang'],
  sp5:   ['Small Dia. 5-Spoke Wheels',                          25, 10,  20,   2.9, 1.5, 'pp', 'Bawaan kit, pelek lebar'],
  fin:   ['Medium Dia. Fin Carbon Reinforced Wheels',           27, 9,   21.5, 3.1, 2,   'cf', 'Velg fin carbon medium'],
  ysp:   ['Medium Dia. Y-Spoke Carbon Reinforced Wheels',       27, 9,   21.5, 3.0, 2,   'cf', 'Velg Y spoke carbon medium'],
  dish:  ['Medium Dia. Dish Carbon Reinforced Wheels',          27, 9,   21.5, 3.3, 2,   'cf', 'Velg dish carbon medium'],
  lg5:   ['Large Dia. 5-Spoke Wheels',                          31, 10,  24,   3.6, 1.5, 'pp', 'Bawaan kit large']
};
const VT_MAKS = 1.5;                             // pelek paling banyak dibubut 1,5 mm
/* Box start: mobil diletakkan di papan yang terangkat, dinamo menyala, hidung ditahan palang. Papannya licin, jadi roda berputar kencang di tempat.
   Saat start palang terangkat dan papan jatuh menjadi turunan pendek ke lintasan. panjang = jarak yang ditempuh titik tengah mobil di papan (m),
   sudut = miring papan setelah jatuh, licin = cengkeram di papan dibanding di lintasan, jatuh = lama papan jatuh (dtk). Ukurannya perkiraan. */
const BOX = { panjang: .12, sudut: 12 * Math.PI / 180, licin: .4, jatuh: .09 };
const JARAK = [[0, 'Rapat'], [1.5, '1,5 mm'], [3, '3 mm']], SP_PD = [[0, 'Tanpa'], [1.5, '1,5 mm'], [3, '3 mm'], [6, '6 mm']];
const potMaks = (c, X) => Math.max(0, +Math.min(c['ban' + X] - c['vt' + X] - BAN_KECIL, c['ban' + X] - VELG[c['velg' + X]][3] - 1.6).toFixed(2));   // karet tersisa paling tipis 0,8 mm
const BAN_KECIL = 22;                            // ban bisa dibubut sampai 22 mm, per 0,01 mm
// kunci: [nama, tegangan awal dua baterai (V), berat dua baterai (g), warna, hambatan dalam sepasang baterai berikut pelat kontaknya (ohm, perkiraan), tegangan mapan, muatan susut]
// Tegangan yang disetel adalah tegangan tanpa beban. Begitu dinamo menarik arus, tegangan turun sebesar arus × hambatan dalam: alkaline turun jauh lebih banyak.
// Dua angka terakhir: tegangan mapan (V) dan muatan (ampere-detik) yang menghabiskan kira-kira dua pertiga kelebihan tegangan di atasnya. Baterai yang baru turun dari
// charger tegangannya tinggi, tapi kelebihan itu cepat habis begitu dipakai: tegangan = mapan + (awal − mapan) × e^(−muatan terpakai / angka ini). Keduanya perkiraan.
const AKI = { nimh: ['NiMH isi ulang', 2.8, 36, '#1f9a4a', .08, 2.7, 90], alkalin: ['Alkaline', 3.0, 46, '#c79a2e', .45, 2.9, 300] };
// roller dengan nama yang dipakai di toko dan komunitas Indonesia.
// kunci: [nama, diameter asli (mm), tambahan gesekan, cengkeram dinding (mm), berat sepasang (g), tingkat (2 = roller naga atau double roller),
//         rupa untuk gambar, 1 = buatan Tamiya, keterangan]
// "Roller naga": double roller 13-12 mm; tingkat atas yang lebih kecil baru menyentuh pagar saat mobil miring. Berat dan gesekan perkiraan.
const ROL = {
  pl13:   ['Plastic Roller 13mm',  13, .008,  0, .9,  1, 'pl',  1, 'Roller plastik bawaan kit'],
  lf16:   ['Low Friction Plastic Roller 16mm', 16, .003,  0, 1.1, 1, 'lf',  1, 'Low friction 16'],
  lf19:   ['Low Friction Plastic Roller 19mm', 19, .002,  0, 1.4, 1, 'lf',  1, 'Low friction 19'],
  al9:    ['9mm Aluminum Ball-Race Roller', 9,  .004,  0, 1.2, 1, 'al',  1, 'Nium 9 bearing'],
  al13:   ['13mm Aluminum Ball-Race Roller (Ringless)', 13, 0,     0, 2.0, 1, 'al',  1, 'Ringless 13'],
  pl17:   ['17mm Aluminum Roller w/Plastic Rings', 17, -.004, 0, 2.6, 1, 'alp', 1, '17 ring plastik'],
  rl17:   ['HG 17mm Aluminum Ball-Race Roller (Ringless)', 17, 0,     0, 2.9, 1, 'al',  1, 'Ringless 17'],
  pl19:   ['19mm Aluminum Roller w/Plastic Rings', 19, -.006, 0, 3.0, 1, 'alp', 1, '19 ring plastik'],
  rl19:   ['19mm Aluminum Ball-Race Roller (Ringless)', 19, 0,     0, 3.4, 1, 'al',  1, 'Ringless 19'],
  kr19:   ['19mm Aluminum Roller w/Rubber Rings', 19, .030,  1, 3.2, 1, 'alk', 1, '19 ring karet'],
  tf18:   ['Roller teflon 18 mm (aftermarket)', 18, -.008, 0, 1.6, 1, 'tf',  0, 'Paling licin, bukan Tamiya'],
  naga:   ['2-Stage Low Friction Plastic Roller (13-12mm)', 13, .003,  0, 1.6, 2, 'pl',  1, 'Roller naga plastik'],
  nagaK:  ['2-Stage Plastic Roller w/Rubber Rings (13-12mm)', 13, .016,  1, 2.0, 2, 'plk', 1, 'Roller naga karet'],
  dobel:  ['Lightweight Double Aluminum Roller (13-12mm)', 13, .002,  0, 3.2, 2, 'al',  1, 'Roller naga nium'],
  dobelK: ['Double Aluminum Roller w/Rubber Rings (13-12mm)', 13, .018, 1, 3.6, 2, 'alk', 1, 'Roller naga nium karet'],
  naga9:  ['Lightweight 2-Stage Aluminum Roller (9-8mm)', 9,  .005,  0, 2.0, 2, 'al',  1, 'Roller naga nium 9-8']
};
/* Setelan damper yang umum (FNToys, Unizan Toys, regulasi Loss Damper Pro 2026): di depan roller naga 13-12 atau ringless 13, satu per sisi;
   di belakang dua roller ringless per sisi, bawah dan atas, berukuran 13, 17, atau 19 mm. Roller atas duduk di atas spacer 12 mm ditambah
   "spacer atas" 1,5, 3, atau 6 mm. Roller bawah menggantung di bawah stik dengan "spacer bawah" 1,5, 3, atau 6 mm (FNToys memakai 3 mm).
   Pengaruh ukuran roller belakang di tikungan dihitung di sim.js (MUC_UKURAN) dari uji timer FNToys: makin besar makin mengerem. Angka gesekan di tabel ROL untuk
   ringless 13, 17, dan 19 karena itu sama (0). */
const ROL_BLK = ['al13', 'rl17', 'rl19'], ROL_DPN = ['dobel', 'naga', 'al13'], SP_ATAS = [[1.5, '1,5 mm'], [3, '3 mm'], [6, '6 mm']];
const ROL_TRIM = 1.5, ROL_IDC = .5;             // regulasi IDC: roller 13 mm boleh 12,5 sampai 13 mm, begitu juga ukuran lain
                           // tiap tingkat roller paling banyak dikecilkan 1,5 mm, per 0,01 mm
// kunci: [nama, berat per buah (g), 1 = angka resmi Tamiya]
const DAMP = {
  kosong:  ['Belum ada', 0, 1],
  slim:    ['Mass Damper Slim', 1.6, 0],
  koin:    ['Mass damper koin', 2.0, 0],
  pendek:  ['Mass Damper Cylinder (pendek)', 2.5, 1],
  mangkuk: ['Mass Damper Bowl', 3.4, 1],
  panjang: ['Mass Damper Cylinder', 4.2, 1],
  burger:  ['Mass damper burger (basic tune-up)', 5.6, 0],
  set:     ['Mass Damper Bowl + Cylinder', 7.6, 1],
  kotak:   ['Mass Damper Square 6×6×32mm', 8.3, 1],
  galon:   ['Mass Damper (Heavy)', 8.8, 1]                // Tamiya 15401: 8,8 g per buah
};
// ukuran pemberat untuk memeriksa tabrakan dan langkahnya: [jari-jari dari tiang (mm), tinggi (mm)]. Perkiraan.
const DAMP_UK = { slim: [4.5, 10], koin: [7, 4.8], pendek: [6.6, 6], mangkuk: [9.5, 7.5], panjang: [7.3, 14], burger: [8.2, 7], set: [9.5, 22], kotak: [16, 6], galon: [7.8, 18] };
/* bagian akar. Nama produk dari Tamiya; berat dan kekakuan perkiraan. kunci: [nama, berat (g), pengali kaku, keterangan] */
const BRK = { hg: ['HG Carbon Brake Stay 1.5mm', 2.1, 1.02, '15550'], persegi: ['Plat karbon HG persegi', 2.4, 1.02, ''], jcup: ['HG Carbon Rear Brake Stay 1.5mm J-Cup 2023', 2.1, 1.02, '95156'], frp: ['FRP Rear Brake Stay', 2.6, 1, '15518'], ar: ['AR Chassis Rear Brake Stay (plastik)', 1.6, .96, '15458'] };
const SUPX = { karbon: ['HG Carbon Reinforcing Plate for Super X 1.5mm', 1.9, 1.02, '95600'], frp: ['FRP Reinforcing Plate for Super X', 2.3, 1, '15242'], tanpa: ['Tanpa', 0, .97, ''] };
const HG_STIK = { karbon: ['HG Carbon Reinforcing Plate 1.5mm', 1.4, 1.02, '15495'], lame: ['HG Carbon Reinforcing Plate 1.5mm (Red Lamé)', 1.4, 1.02, 'edisi terbatas'], rrs: ['HG Carbon Rear Roller Stay 1.5mm J-CUP 2025', 1.7, 1.02, '95179'], frp: ['FRP Reinforcing Plate', 1.7, 1, '15193'] };
const LUB_S = { depan: ['Depan', 10], tengah: ['Tengah', 0], belakang: ['Belakang', -10] };                 // lubang pemberat di stay samping: [nama, geser dari tengah (mm)]
const LUB_BK = { dalam: ['Dalam', 9], tengah: ['Tengah', 18], luar: ['Luar', 27] }, BRK_X = 3;             // lubang pemberat di brake stay: [nama, jarak dari tengah (mm)]
/* Brake stay (breakpad) menurut foto akar pemain: plat lebar yang menggantung di belakang-bawah stik roller, pemberat belakang berdiri di atasnya tepat di belakang stik.
   BRK_GESER: pemberat digambar sejauh ini (mm) di belakang lubangnya, sama dengan letak massanya di hitungan titik berat. BRK_TEPI: tepi belakang plat dari lubang pemberat (mm);
   tepi ini ikut dihitung di panjang mobil. */
const BRK_GESER = 4, BRK_TEPI = 10;
const LUB_ST = [[1, 'Depan'], [2, 'Tengah'], [3, 'Belakang']];                                               // lubang akar tempat stik dipasang
// ruang bodi untuk memeriksa tabrakan dengan pemberat: [hidung (mm di depan as depan), setengah lebar hidung, ekor (mm di belakang as belakang), setengah lebar ekor]
const BODI_UK = { taji: [20, 9, 26, 21], sirip: [22, 11, 28, 23], bak: [24, 20, 30, 25] };
// stay samping (sayap), kunci: [nama, jarak pemberat dari tengah (mm), berat sepasang (g), keterangan]. Berat dan jarak perkiraan.
// angka kelima: pemberat digeser ke depan sejauh ini (mm). Stay ayun meniru mobil pemain (foto): lengan karbon rendah dengan dua batang penahan, pemberat tepat di belakang roda depan.
const SAYAP_DAMPER = { ar: ['AR Chassis Side Mass Damper Stay', 42, 2.4, 'Dari set damper AR, paling umum', 0], pendek: ['Reinforcing plate pendek', 39, 1.7, 'Ringan, pemberat lebih dekat ke tengah', 0], ma: ['MA Chassis Side Mass Damper Stay', 45, 3.0, 'Lebar, pemberat jauh dari tengah', 0],
  ayun: ['Lengan karbon samping (ayun)', 36, 2.8, 'Rendah, pemberat di belakang roda depan', 16] };
const SP_UNDER = [[.5, 'Satu ring'], [1.5, '1,5 mm'], [3, '3 mm']], SP_AKAR = [[4.5, '4,5 mm'], [6, '6 mm'], [6.7, '6,7 mm']], TIANG_B = [[25, '25 mm'], [30, '30 mm'], [35, '35 mm']];
// karakter dinamo hasil break-in, kunci: [nama, pengali putaran, pengali torsi]. Perkiraan.
const KARAKTER = { seimbang: ['Seimbang', 1, 1], torsi: ['Torsi', .96, 1.08], rpm: ['RPM', 1.04, .92] };
/* Setelan contoh yang dibaca dari foto mobil pemain (FM-A damper): roller naga nium merah–biru dengan tiang di depan, ringless 19 atas-bawah di belakang,
   pemberat mangkuk di depan, heavy di lengan samping, burger di belakang, velg 3 jari karbon dipasang terbalik, ban depan hitam dan ban belakang putih.
   Yang tidak terlihat di foto diisi dari cerita pemain (Ultra-Dash, gir 5:1) atau dibiarkan bawaan: jenis kompon ban, spons rem, ukuran spacer. */
const CONTOH_FMA = { sasis: 'fma', motor: 'ultra', gir: 5, rolD: 'dobel', kkD: 0, rolB: 'rl19', rolA: 'rl19', spB: 6, spL: 1.5, depan: 'mangkuk', side: 'galon', belakang: 'burger', sayap: 'ayun', tgB: 35, stikB: 'rrs', dmpBk: 'luar',
  komD: 'super', komB: 'super', putihD: 0, putihB: 1, velgD: 'mercy', velgB: 'mercy', balikD: 1, balikB: 1, jrkD: 1.5, jrkB: 1.5, warnaRol: 'mb', bodi: 'taji', warna: '#e2df14', warnaSasis: '#232a30' };
/* Mobil kedua di foto pemain: FM-A dengan stik red lamé dan roller ringless 17 biru muda di belakang, ban belakang maroon, pemberat mangkuk + silinder di lengan samping.
   Dinamo, gir, tegangan, dan ukuran spacer tidak terlihat di foto: diisi sama dengan mobil pertama. */
const CONTOH_FMA2 = { ...CONTOH_FMA, rolB: 'rl17', rolA: 'rl17', side: 'set', stikB: 'lame', komB: 'maroon', putihB: 0, warnaRolB: 'biru', warna: '#f3f3ee' };
// bodi rancangan sendiri, kunci: [nama, keterangan]. Bentuk bodi tidak ikut dihitung di fisika.
const BODI = { taji: ['Taji', 'Baji balap rendah'], sirip: ['Sirip', 'Badan jet bersirip ganda'], bak: ['Bak', 'Pikap dengan bak belakang'] };
const DEF = {
  sasis: 's2', motor: 'power', karakter: 'seimbang', gir: 4, aki: 'nimh', volt: 2.8,
  banD: 25, potD: .8, komD: 'maroon', banB: 25, potB: .8, komB: 'keras',
  velgD: 'mercy', vtD: 0, balikD: 1, jrkD: 1.5, velgB: 'n3', vtB: 0, balikB: 0, jrkB: 0,           // velg: jenis, pelek dibubut berapa mm, dipasang terbalik, jarak ke sasis   // ban: ukuran asli, dibubut berapa mm, jenis
  susD: 'p530:karbon:0', susB: '', ekor: 'panjang', lubD: '', lubB: '', dmpD: '', dmpB: '',      // susunan stik "kode:bahan:geser"; akar belakang (susB) selalu 15412, ekor = letaknya; lub, dmp = lubang roller dan pemberat (kosong = otomatis)
  spU: .5, aero: 'tanpa', tekan: 4,                                // spacer undergard, aerohimon, tekukan tiang roller kanan
  sayap: 'ar', condong: 1, spA: 6, tgB: 30, lubS: 'tengah', tgS: 30, spPD: 0,       // lubang dan tiang pemberat samping, spacer di bawah pemberat depan
  supD: 'karbon', supB: 'karbon', brk: 'hg', stikB: 'karbon', lubSt: 2, dmpBk: 'tengah', kelas: 'dash',   // plat Super X depan dan belakang, brake stay, stik HG di atas akar dan lubangnya, lubang pemberat di brake stay, kelas motor
                     // stay samping, tiangnya condong ke depan, spacer akar, tiang pemberat belakang
  rolD: 'dobel', trimD: 0, trimD2: 0, kkD: 1, amD: 0, spD: 0,       // roller depan. trim = tingkat besar, trim2 = tingkat kecil. kkD = karet di roller kanan, am = permukaan dikasari
  rolB: 'rl17', trimB: 0, trimB2: 0, rolA: 'rl17', trimA: 0, trimA2: 0, amB: 0, spB: 1.5, spL: 3,   // roller belakang bawah (B) dan atas (A), selalu sama jenisnya; spB = spacer atas, di bawah roller atas; spL = spacer bawah, di antara stik dan roller bawah
  depan: 'mangkuk', side: 'set', belakang: 'panjang', spS: 0,     // pemberat; spS = locknut diturunkan
  pakaiD: false, remD: 1, pakaiB: false, remB: 1,
  bodi: 'taji', warna: '#1f6fd1', warnaSasis: '#232a30', warnaVelg: '#f0f0ea', regulasi: 'damper',
  warnaRol: 'mb', putihD: 0, putihB: 0,                             // warna roller nium (mb = merah–biru, perak, emas) dan ban putih; hanya tampilan
  warnaRolB: 'ikut',                                                // warna roller belakang: ikut (sama dengan depan), biru (biru muda), ungu; hanya tampilan
  xGir: 0, xRpm: 0, xTorsi: 0, xEta: 0, xBobot: 0   // "angka sendiri": 0 berarti tidak dipakai
};
/* Rapikan setelan tersimpan: isi yang hilang, buang nilai yang tidak dikenal, lengkapi simpanan dari versi lama. */
function rapi(c) {
  if (c.sasis && !('spU' in c)) {                                     // simpanan sebelum ada undergard dan akar
    if (!('banD' in c) && c.ban) { c.banD = c.banB = c.ban; c.potD = c.potB = c.trimBan || 0; }
    for (const X of ['D', 'B']) { const a = { 24: 25, 26: 27 }[c['ban' + X]]; if (a) { c['ban' + X] = a; c['pot' + X] = (c['pot' + X] || 0) + 1; } }
    if (c.belakang == 'kotakL') c.belakang = 'galon'; if (c.side == 'kotakL') c.side = 'galon'; if (c.depan == 'kotakL') c.depan = 'galon';
    c.susD = (c.susD || '').replace(/pvc/g, 'frp').replace(/slide:[^,]*/g, '');
    c.regulasi = c.regulasi == 'bebas' ? 'bebas' : 'damper';
  }
  for (const k of ['depan', 'side', 'belakang']) if (c[k] == 'kosong') c[k] = DEF[k];
  if (!c.susD) c.susD = DEF.susD;
  for (const k of Object.keys(c)) if (!(k in DEF)) delete c[k];
  for (const k in DEF) if (typeof c[k] != typeof DEF[k]) c[k] = DEF[k];
  const p = (k, o) => { if (!(c[k] in o)) c[k] = DEF[k]; }, pil = (k, o) => { if (!o.some(a => a[0] == c[k])) c[k] = DEF[k]; };
  if (c.tekan > 10 || c.tekan < 0) c.tekan = DEF.tekan;
  p('velgD', VELG); p('velgB', VELG); p('brk', BRK); p('supD', SUPX); p('supB', SUPX); p('stikB', HG_STIK); p('lubS', LUB_S); p('dmpBk', LUB_BK);
  if (c.supD == 'tanpa') c.supD = DEF.supD;                           // undergard depan selalu ada
  if (!KELAS_MOTOR[c.kelas]) c.kelas = DEF.kelas;
  p('motor', MOTOR); p('aki', AKI); p('karakter', KARAKTER); p('bodi', BODI);
  for (const k of ['rolD', 'rolB', 'rolA']) p(k, ROL);
  if (!ROL_BLK.includes(c.rolB)) c.rolB = DEF.rolB;                    // roller belakang hanya 13, 17, atau 19 mm ringless; atas dan bawah sama
  c.rolA = c.rolB;
  if (c.regulasi != 'bebas' && !ROL_DPN.includes(c.rolD)) { if (/K$/.test(c.rolD)) c.kkD = 1; c.rolD = { dobelK: 'dobel', nagaK: 'naga' }[c.rolD] || DEF.rolD; }   // roller depan di regulasi damper: naga atau ringless 13; karet diatur lewat "roller kanan"
  if (!SP_ATAS.some(a => a[0] == c.spB)) c.spB = DEF.spB;
  if (!SP_ATAS.some(a => a[0] == c.spL)) c.spL = DEF.spL;
  for (const k of ['komD', 'komB']) p(k, KOMPON);
  for (const k of ['side', 'depan', 'belakang']) p(k, DAMP);
  if (!SAYAP_DAMPER[c.sayap]) c.sayap = DEF.sayap;
  if (!['mb', 'perak', 'emas'].includes(c.warnaRol)) c.warnaRol = DEF.warnaRol; if (!['ikut', 'biru', 'ungu'].includes(c.warnaRolB)) c.warnaRolB = DEF.warnaRolB; c.putihD = c.putihD ? 1 : 0; c.putihB = c.putihB ? 1 : 0;
  pil('spU', SP_UNDER); pil('spA', SP_AKAR); pil('tgB', TIANG_B); pil('tgS', TIANG_B); pil('spPD', SP_PD); pil('jrkD', JARAK); pil('jrkB', JARAK); pil('lubSt', LUB_ST);
  for (const k of ['banD', 'banB']) if (!BAN.includes(c[k])) c[k] = DEF[k];
  if (!GIR.includes(c.gir)) c.gir = DEF.gir;
  const lim = (k, a, b, st) => { c[k] = +Math.min(b, Math.max(a, Math.round(c[k] / st) * st)).toFixed(2); };
  for (const X of ['D', 'B']) { if (VELG[c['velg' + X]][1] != c['ban' + X]) c['velg' + X] = Object.keys(VELG).find(k => VELG[k][1] == c['ban' + X]); c['balik' + X] = c['balik' + X] ? 1 : 0;
    lim('vt' + X, 0, VT_MAKS, .01); lim('pot' + X, 0, potMaks(c, X), .01); }
  lim('tekan', 0, 10, 1);
  for (const X of ['D', 'B', 'A']) { lim('trim' + X, 0, ROL_TRIM, .01); lim('trim' + X + '2', 0, ROL_TRIM, .01); if (ROL[c['rol' + X]][5] != 2) c['trim' + X + '2'] = 0; }
  lim('volt', 2.4, 3.2, .1); c.volt = +c.volt.toFixed(1);
  if (!['damper', 'bebas'].includes(c.regulasi)) c.regulasi = 'damper';          // B-MAX belum dibuka
  if (c.ekor != 'pendek') c.ekor = 'panjang';
  rapiSasis(c);
  return c;
}
const SUMBER = [
  ['FNToys: perbandingan roller 13, 17, dan 19 bagian 2, lintasan datar yang isinya belokan (SFM, Power-Dash, gir 4,2:1: roller 13 11,73 dtk, 17 11,84, 19 11,88; makin besar roller makin lambat di belokan)', 'https://www.youtube.com/watch?v=SQGQ_W738x0'],
  ['FNToys: perbandingan roller 13, 17, dan 19 bagian 1, lintasan dengan table top (roller 19 lebih sulit di lompatan, 17 paling banyak dipakai)', 'https://www.youtube.com/watch?v=-SjVGEvDlJ8'],
  ['FNToys: regulasi Loss Damper Pro 2026 (roller 12-13 dan roller naga di depan; roller 13, 17, 19 di belakang; tebal HG dan stik lamé; lebar tapak ban)', 'https://www.youtube.com/watch?v=QG1S0OPCe08'],
  ['Unizan Toys: merakit akar side damper (akar, brake stay, Super X, spacer 6,7 mm, roller 13, 17, atau 19 atas dan bawah)', 'https://www.youtube.com/watch?v=p9ZqXRm2zbM'],
  ['Tamiya: Side Mass Damper Set for AR Chassis 15459 (mangkuk 3,4 g, silinder 4,2 g)', 'https://tamiya.com/english/products/15459/index.html'],
  ['mini4wd-racemate: pengukuran Sprint-Dash dan Power-Dash (rpm tanpa beban pada 3 V, rpm dan arus berbeban pada 2,3 V)', 'https://mini4wd-racemate.com/blog/post-779.html'],
  ['Tamiya: Hyper-Dash 3 Motor (rpm dan arus dinyatakan pada beban anjuran, tegangan 2,4–3,0 V)', 'https://tamiya.com/english/products/15477/index.html'],
  ['Mini4Science: perbandingan dinamo PRO di mobil dan oval yang sama (laju rata-rata tiap dinamo)', 'https://www.mini4science.com/'],
  ['Mini4Science: uji Hyper-Dash PRO di mobil 189 g, gir 4:1, ban 26,1 mm (rata-rata 5,8–6,1 m/dtk di oval 8,7 m, puncak 6,7–7,1 m/dtk, akselerasi dari diam 2,3–3,8 m/dtk²)', 'https://www.mini4science.com/2023/02/performance-of-tamiya-mini-4wd-hyper-dash-pro-motor/'],
  ['Mini4Science: uji gir 4:1, 3,7:1, 3,5:1 dengan Hyper-Dash PRO (akselerasi dari diam sekitar 6 m/dtk²)', 'https://www.mini4science.com/2023/05/best-matching-gear-set-for-hyper-dash-pro-spring2023/'],
  ['Tamiya: Low Friction Low-Profile Tire (ban maroon: keras, cengkeram rendah, mengurangi laju saat lompat)', 'https://tamiya.com/japan/products/95140/index.html'],
  ['Tamiya: sasis FM-A (motor depan, titik berat ke depan)', 'https://www.tamiya.com/english/products/18710/index.html'],
  ['Mini4WD Online Track Editor (alat penyusun gambar layout Tiga table top)', 'https://mini4wd-track-editor.pimentoso.com'],
  ['Tokopedia: track 3 jalur kepingan merk HJH, warna kuning dan biru', 'https://www.tokopedia.com/tokomini4wd/track-tamiya-3-jalur-kepinganpotongan-merk-hjh'],
  ['Mini4Science: Slope Jump Section mapped (alas 54 cm, sudut miring 15°, bentuk tidak simetris)', 'https://www.mini4science.com/2025/05/slope-jump-section-mapped/'],
  ['Tamiya: Japan Cup Junior Circuit Slope Section (beda tinggi 11 cm, dua keping)', 'https://www.tamiya.com/english/products/69570/index.html'],
  ['Lazada: track lurus HJH, panjang 54 cm per keping', 'https://www.lazada.co.id/products/track-tamiya-lurus-hjh-i8029060299.html'],
  ['IMI: Peraturan Nasional Mini 4WD Indonesia Damper Class (IDC)', 'https://imi-babel.id/web/wp-content/uploads/2023/02/PERATURAN_MINI-4WD-IMI-2023.pdf'],
  ['FNToys: Race Series 4 damper style Samarinda (susunan lintasan dan waktu BTO)', 'https://www.youtube.com/watch?v=gDggfTYDxo8'],
  ['FNToys: National Championship IDC Dash Series Round 4', 'https://www.youtube.com/watch?v=EfuOayajnHM'],
  ['Tamiya: HG Carbon Rear Brake Stay 1.5mm (95156)', 'https://www.tamiya.com/japan/products/95156/index.html'],
  ['Tamiya: HG Carbon Brake Stay 1.5mm (15550)', 'https://tamiya.com/english/products/15550/index.html'],
  ['Tamiya: HG Carbon Rear Roller Stay 1.5mm J-CUP 2025 (95179)', 'https://tamiya.com/japan/products/95179/index.html'],
  ['Tamiya: HG Carbon Reinforcing Plate for Super X 1.5mm (95600)', 'https://www.tamiyausa.com/shop/performance-parts/jr-hg-carbon-reinforcing-plate-6/for-super-x-chassis-15mm/'],
  ['Tamiya: HG Carbon Reinforcing Plate Set 1.5mm (15495)', 'https://tamiya.com/english/products/15495/index.html'],
  ['Tokopedia: velg small mercy carbon dan small narrow 3 spoke', 'https://www.tokopedia.com/find/velg-mercy-carbon-tamiya'],
  ['FNToys: panduan rakit SFM damper style 2025 (part, spacer, pemberat)', 'https://www.youtube.com/watch?v=1_Bg1qoGSjk'],
  ['FNToys: rakit dan setting damper style Super 2', 'https://www.youtube.com/watch?v=zgZTdfXe380'],
  ['FNToys: apa saja yang memengaruhi lompatan', 'https://www.youtube.com/watch?v=TlSK71rf1FM'],
  ['FNToys: mengatasi klontang di table top (ukuran roller 12-13)', 'https://www.youtube.com/watch?v=z-Lh2MxkMSc'],
  ['Tamiya: panduan sasis (ukuran, berat, rasio gir)', 'https://www.tamiya.com/japan/cms/mini4wd_chassis_select.html'],
  ['Tamiya: FRP Multi Roller Setting Stay 15394 (contoh daftar sasis yang cocok)', 'https://www.tamiya.com/english/products/15394/index.html'],
  ['Tamiya: FRP Wide Front Plate 15451', 'https://www.tamiya.com/english/products/15451/index.html'],
  ['siso-lab: ukuran lubang roller di plat FRP', 'http://toyz.siso-lab.net/m4wd-measure-frp-stay-rollers/'],
  ['Ukuran dan ciri sasis Super-1', 'https://w.atwiki.jp/mini_4wd/pages/79.html'],
  ['Tamiya: panduan motor (termasuk Mach-Dash PRO)', 'https://www.tamiya.com/cms/english/mini4wd/setupguide/motorguide.pdf'],
  ['Tamiya: Japan Cup Junior Circuit (ukuran lintasan)', 'https://www.tamiya.com/japan/products/69506/index.html'],
  ['Tamiya: panduan layout sirkuit', 'https://tamiya.com/japan/mini4wd/feature/2019/1206.html'],
  ['Tamiya: Hyper-Dash 3 (contoh lembar spesifikasi motor)', 'https://www.tamiya.com/japan/products/15477/index.html'],
  ['Tamiya: Mass Damper Square 6×6×32 mm, 8,3 g', 'https://tamiya.com/japan/products/95345/index.html'],
  ['Tamiya: panduan setelan dasar', 'https://tamiya.com/japan/cms/mini4wdsettingguide_basic.html'],
  ['Tamiya: aturan resmi lomba (ukuran mobil, ban wajib terpasang, bodi wajib terpasang)', 'https://tamiya.com/japan/mini4wd/regulation.html'],
  ['Aturan B-MAX GP (rangkuman)', 'https://monkeemods.com/blog/tamiya-mini-4wd-bmax-rules-2026'],
  ['Tamiya: ban low friction maroon, sekeras super hard dan lebih licin', 'https://www.tamiyausa.com/shop/tireswheels/jr-low-friction-lp-tire/'],
  ['Tamiya: double aluminum roller 13-12 mm, tingkat 12 mm menyentuh pagar di tikungan', 'https://tamiya.com/english/products/15398/index.html'],
  ['Mini4WD.id: roller naga (double roller 13-12 mm)', 'https://mini4wd.id/roller-dragon-tamiya/'],
  ['Tokopedia: ragam roller naga di pasaran', 'https://www.tokopedia.com/find/roller-naga-tamiya'],
  ['MONOist: model fisika mini 4WD', 'https://monoist.itmedia.co.jp/mn/articles/2207/19/news007_3.html']
];

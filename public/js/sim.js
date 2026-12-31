'use strict';
/* DK Mini 4WD — fisika. Satuan SI.
   Rumus dasar:
     kecepatan  v = rpm / 60 / rasio gir × π × diameter ban
     torsi motor DC turun lurus terhadap putaran: T = Ts × (1 − rpm / rpm0)
     gaya dorong F = T × rasio gir × efisiensi / jari-jari ban
     F = m·a + hambatan gelinding + hambatan udara + m·g·sin(kemiringan)
     tikungan: percepatan samping v² / R ditahan roller; lompatan: gerak peluru.
     aerohimon: gaya pelat datar ½ × ρ × luas × koefisien × v².
     roda depan dan belakang berbeda diameter: salah satu pasang selip, sasis miring.
   Start dan selip ban:
     putaran roda dan laju mobil dihitung terpisah. Selama gaya yang harus diteruskan ban masih di bawah cengkeram × beban, ban menggigit dan keduanya sama.
     Kalau lebih, ban lepas: gaya dorong tinggal cengkeram-selip × beban, roda berputar lebih cepat dari laju mobil sampai mobil menyusul.
     Di kotak start mobil ditahan palang dengan dinamo menyala; ban yang licin sudah berputar di tempat sebelum palang turun.
     Di udara roda tanpa beban berputar makin kencang, lalu mendorong sebentar saat mendarat.
     Saat ban mendorong, beban pindah ke roda belakang sebesar gaya dorong × tinggi titik berat / jarak sumbu.
     Lompatan: mobil lepas saat lintasan melengkung turun lebih cepat daripada gravitasi bisa mengikutinya, searah bidang di titik itu, lalu gerak peluru.
     Di udara: roda dan jangkar dinamo menambah putaran, sasis terpuntir berlawanan (hidung naik) sebesar (J roda + J jangkar × gir) / (r × m × k²) per m/dtk.
     Baterai: tegangan turun sebesar arus × hambatan dalam; dinamo dan baterai dihitung sebagai satu rangkaian (lihat derive).
     Cengkeram ban yang selip bergantung pada rasio selip s = beda laju / laju roda: μ = μ_selip × (sisa + (1 − sisa) × (1 − s²)). Roda berputar di tempat: s = 1.
     Box start: roda sudah berputar kencang di papan yang licin; papan jatuh jadi turunan pendek, lalu ban harus menggigit lintasan dari keadaan selip kencang.
   Dinamo: motor DC, V = kt × ω + I × R dan T = kt × (I − I0). kt, I0, R tiap dinamo dihitung di data.js dari titik beban anjuran Tamiya (dianggap pada 2,4 V)
     dan rpm tanpa beban pada 3 V. Dengan baterai ber-hambatan Rb: Ts = kt × (V / (R + Rb) − I0), ω0 = (V − I0 × (R + Rb)) / kt.
   Asumsi lain (bukan angka Tamiya): efisiensi gir 78%, kelembaman jangkar dinamo 0,9 g·cm², serta koefisien cengkeram, rem, pantulan, dan roller.
   Pembanding: Mini4Science mengukur mobil 189 g, gir 4:1, ban 26,1 mm, baterai NiMH di oval 8,66 m. Laju rata-rata: Hyper-Dash PRO 5,95, Mach-Dash PRO 6,17,
   Torque-Tuned 2 PRO 5,07 m/dtk. Hambatan gelinding dan gesekan tikungan disetel ke angka Hyper-Dash; model lalu memberi 6,14 dan 4,94 untuk dua lainnya.
   Pembanding kedua (dari pemain): BTO lomba asli di layout Layang putar balik 13 dtk untuk 3 lap; model ini sekitar 13,9 dtk dengan Ultra-Dash atau Power-Dash 3,2 V. */

/* Dinamo di game dianggap sudah break-in: putarannya sedikit di atas hitungan dari tabel dinamo. Angka 1,06 dicocokkan dengan ukuran pemain:
   Ultra-Dash yang sudah break-in dengan gir 5:1 terbaca sekitar 37 km/jam di speed checker (di sini: 3,2 V, ban 24,2 mm). Dengan angka 1,00 kombinasi itu
   terbaca 34,9 km/jam. (Sempat dipasang .80 karena gir "ijo biru" saya kira 3,5:1; pemain meluruskan bahwa itu 5:1.) */
const K_BREAKIN = 1.06;
const CR0 = .05, CRD = .03;                      // hambatan gelinding dasar (bagian dari berat) dan bagiannya yang berasal dari gir, as, dan bearing
function derive(c) {
  const mt = MOTOR[c.motor], V = c.volt, rD = ROL[c.rolD], rB = ROL[c.rolB], rA = ROL[c.rolA], kD = KOMPON[c.komD], kB = KOMPON[c.komB], kr = KARAKTER[c.karakter], vD = VELG[c.velgD], vB = VELG[c.velgB];
  /* Dinamo dan baterai sebagai satu rangkaian: arus = (V − kt × putaran) / (R + Rb), torsi = kt × (arus − I0). V tegangan baterai tanpa beban,
     Rb hambatan dalam baterai berikut kontaknya. Hasilnya tetap garis lurus: torsi macet Ts dan putaran tanpa beban N0 di dalam mobil.
     Dinamo ber-R kecil (Ultra-Dash, Plasma-Dash) garisnya landai, jadi torsinya masih besar di putaran tinggi, tapi paling dirugikan baterai yang lemah. */
  const dn = DINAMO[c.motor], Rm = dn.R, Rb = AKI[c.aki][4], kN = (c.xRpm > 0 ? c.xRpm * Math.PI / 30 / dn.wl : 1) * kr[1] * K_BREAKIN, kT = (c.xTorsi > 0 ? c.xTorsi / 1e3 / dn.T : 1) * kr[2];
  const N0 = Math.max(1, (V - dn.I0 * (Rm + Rb)) / dn.kt * 30 / Math.PI * kN), Ts = Math.max(1e-5, dn.kt * (V / (Rm + Rb) - dn.I0) * kT);
  const Nl = N0 * (1 - dn.T * kT / Ts), Tl = dn.T * kT, sag = Ts / (dn.kt * (V / Rm - dn.I0) * kT);      // putaran pada torsi anjuran; sag = bagian torsi macet yang tersisa karena baterai
  const gear = c.xGir > 0 ? c.xGir : c.gir, eta = c.xEta > 0 ? c.xEta / 100 : .78;
  // roda: pelek yang dibubut mengecilkan roda tanpa menipiskan karet; ban yang dibubut menipiskan karetnya
  const dD = c.banD - c.vtD - c.potD, dB = c.banB - c.vtB - c.potB, jD = dD / 2000, jB = dB / 2000;       // diameter (mm) dan jari-jari (m) roda depan dan belakang
  const tbD = (c.banD - vD[3] - c.potD) / 2, tbB = (c.banB - vB[3] - c.potB) / 2;                           // tebal karet (mm)
  const fk = t => .8 + .2 * Math.min(1.3, t / 2.5), fe = (t, v) => (.62 + .38 * Math.min(1.3, t / 2.5)) * (v[6] == 'cf' ? 1.02 : .97);   // karet tipis: cengkeram dan pantulan turun; pelek plastik sedikit meredam
  const S = SASIS[c.sasis], uD = ujung(c, true), uB = ujung(c, false), wb = S[3] / 1000, refD = REF(c, true), refB = REF(c, false), lebarD = uD.pr.lebar, lebarB = uB.pr.lebar, sy = SAYAP_DAMPER[c.sayap];
  // tread efektif: spacer mendorong roda ke luar, velg terbalik menariknya ke dalam. Velg terbalik tanpa spacer membuat naf menggesek bearing.
  const trD = S[4] + 2 * c.jrkD - (c.balikD ? 2 * vD[5] : 0), trB = S[5] + 2 * c.jrkB - (c.balikB ? 2 * vB[5] : 0);
  const naf = [c.balikD && c.jrkD < 1.5 ? 'depan' : '', c.balikB && c.jrkB < 1.5 ? 'belakang' : ''].filter(Boolean);
  const brk = BRK[c.brk], sxD = SUPX[c.supD], sxB = SUPX[c.supB], hg = HG_STIK[c.stikB], xSt = (c.lubSt - 2) * 4, xBk = BRK_X + (c.ekor == 'pendek' ? -5 : 0), xS = LUB_S[c.lubS][1] + (sy ? sy[4] || 0 : 0);
  // massa (gram): sasis+roda+gir 45, motor 17, baterai, bodi 12, plat dan sekrup 8
  const mS = DAMP[c.side][1] * 2, mF = DAMP[c.depan][1] * 2, mB = DAMP[c.belakang][1] * 2, aero = c.aero == 'pakai';
  const xD = uD.g - 3.4 + (aero ? .8 : 0) + sxD[1] - 1.9 + c.spPD * .1, xB = uB.g - 3.4 + c.tgB * .02 + brk[1] - 2.1 + sxB[1] - 1.9 + hg[1] - 1.4;   // tambahan di ujung depan dan belakang terhadap rakitan bawaan
  const roda = (ban, pot, k, v, vt, jr) => (ban - 24) * .45 - pot * .25 + k[5] / 2 + (v[4] - 2.4) - vt * .3 + jr * .12;   // selisih berat sepasang roda
  const base = 82 + S[6] - 115 + AKI[c.aki][2];                                            // berat sasis dari selisihnya terhadap Super-II
  const lain = roda(c.banD, c.potD, kD, vD, c.vtD, c.jrkD) + roda(c.banB, c.potB, kB, vB, c.vtB, c.jrkB) + (c.spD + c.spB + c.spL - 3) * .1 + c.spS * .1 + (sy ? sy[2] : 0) + (c.pakaiD ? .6 : 0) + (c.pakaiB ? .6 : 0) + (c.tgS - 30) * .04 + c.xBobot, mR = rB[4] + rA[4];
  const gram = base + lain + rD[4] + mR + mS + mF + mB + xD + xB, m = gram / 1000;
  const mRoda = Math.max(6, 10 + roda(c.banD, c.potD, kD, vD, c.vtD, c.jrkD) + roda(c.banB, c.potB, kB, vB, c.vtB, c.jrkB)) / 1000;   // empat roda berikut bannya (kg)
  // letak titik berat memanjang (dari as belakang) dan jari-jari girasi: menentukan putaran hidung saat lepas landas
  const xM = { B: -.001, T: .001, D: .0125 }[S[8]];         // motor di depan menggeser titik berat ke hidung (perkiraan)
  const bag = [[base + lain, wb / 2 + xM], [mF, wb + (refD + uD.pd.x) / 1000], [rD[4] + xD, wb + (refD + uD.pr.x) / 1000], [mS, wb / 2 + .001 + (c.condong ? .005 : 0) + xS / 1000], [mB, -(refB + xBk) / 1000 - .004], [mR + xB, -(refB + uB.pr.x + xSt) / 1000 - .004]];
  const xcg = bag.reduce((a, b) => a + b[0] * b[1], 0) / gram;
  const k2 = (base * (.525 * wb) ** 2 + bag.reduce((a, b) => a + b[0] * (b[1] - xcg) ** 2, 0)) / gram;
  const rho = xcg * wb / (k2 + xcg * xcg);
  // beban dan cengkeram tiap as. Kedua as terhubung gir, jadi kalau diameternya berbeda salah satu pasang roda harus selip
  const fD = Math.min(.75, Math.max(.25, xcg / wb)), wD = kD[2] * fk(tbD) * fD, wB = kB[2] * fk(tbB) * (1 - fD);
  const r = (wD * jD + wB * jB) / (wD + wB), selip = Math.abs(jD - jB) / r, seret = Math.min(wD, wB) * Math.min(1, selip / .12) * .5;
  const gD = [kD[2] * fk(tbD), kD[7] * fk(tbD), kD[8]], gB = [kB[2] * fk(tbB), kB[7] * fk(tbB), kB[8]];   // cengkeram tiap as: [masih menggigit, selip pelan, sisa saat selip kencang]
  // bagian yang berputar (jangkar dinamo lewat gir, dan roda) setara massa sebesar ini di keliling roda: makin besar, makin lama roda menaikkan putarannya
  const mr = 9e-8 * gear * gear / (r * r) + .64 * mRoda;
  /* Pemberat. Langkah bebas = tinggi tiang − spacer di bawahnya − tinggi pemberat − turunnya locknut; di bawah 8 mm redamannya berkurang, 0 berarti macet.
     Tabrakan dilihat dari atas: pemberat yang mengenai bodi atau ban tidak bisa naik turun, jadi tidak meredam. */
  const uk = k => DAMP_UK[k] || [6, 6], lang = (tiang, k, sp) => Math.max(0, Math.min(1, (tiang - sp - uk(k)[1] - c.spS) / 8));
  const bd = BODI_UK[c.bodi], tab = [], kena = (bagian, apa) => tab.push([bagian, apa]);
  { const x = refD + uD.pd.x, z = uD.pd.z, q = uk(c.depan)[0];
    if (x - q < bd[0] && z - q < bd[1]) kena('depan', 'bodi'); else if (x - q < dD / 2 + 1 && z + q > trD / 2 - vD[2] / 2 - 1) kena('depan', 'ban depan'); }
  { const z = sy[1], q = uk(c.side)[0];
    if (wb * 500 - Math.abs(xS) - q < Math.max(dD, dB) / 2 + 1 && z - q < Math.max(trD, trB) / 2 + 5) kena('samping', xS > 0 ? 'ban depan' : 'ban belakang'); }
  { const x = refB + xBk + BRK_GESER, z = LUB_BK[c.dmpBk][1], q = uk(c.belakang)[0];       // pemberat belakang berdiri BRK_GESER mm di belakang lubangnya, sama dengan gambar dan hitungan titik berat
    if (x - q < bd[2] && z - q < bd[3]) kena('belakang', 'bodi'); else if (x - q < dB / 2 + 1 && z + q > trB / 2 - vB[2] / 2 - 1) kena('belakang', 'ban belakang'); }
  const bebas = k => tab.some(t => t[0] == k) ? 0 : 1, lF = lang(28, c.depan, c.spPD) * bebas('depan'), lS = lang(c.tgS, c.side, 0) * bebas('samping'), lB = lang(c.tgB, c.belakang, 0) * bebas('belakang');
  // tinggi titik berat dan tinggi roller (mm dari as roda): makin jauh selisihnya, makin mudah terguling di tikungan.
  // Di belakang ada dua roller per sisi. Yang bawah menahan pagar, yang atas baru menyentuh saat mobil miring dan menahannya tetap tegak.
  // Roller bawah menggantung di bawah stik: makin tebal spacer bawahnya (c.spL), makin rendah rollernya, jadi mobil harus terangkat lebih tinggi sebelum lepas dari pagar.
  // Roller atas duduk di atas spacer 12 mm ditambah spacer atas (c.spB): makin tinggi, makin kuat menahan mobil yang miring, dan titik berat sedikit naik (besarnya perkiraan).
  const zF = .5 + c.spD + Math.max(0, uD.pr.src) * 1.5, zB = 4 + (c.spA - 6) - (c.spL - 3) + Math.max(0, uB.pr.src) * 1.5, hF = zF + (rD[5] == 2 ? 7.5 : 0);
  const zcg = ((base + lain) * 2.1 + mS * (9 + c.spS * .5 + (c.tgS - 30) * .1) + mF * (6 + c.spS * .5 + c.spPD) + mB * (10 + c.spS * .5 + (c.tgB - 30) * .1) + rD[4] * hF + rB[4] * zB + rA[4] * (zB + 12 + c.spB) + (uD.g - 3.4) + (uB.g - 3.4) * 5) / gram;
  let lever = zcg - (.55 * zF + .45 * zB);
  if (lever > 0) lever = Math.max(0, lever - c.tekan * .2);
  const dobel = (rD[5] == 2 ? 2 : 0) + (c.spB - 1.5) * .25 + .5, sempit = Math.max(0, 104 - (lebarD + lebarB) / 2);   // mobil lebih sempit dari 104 mm lebih goyah di antara pagar
  const leverEff = Math.max(1.6, Math.abs(lever) - dobel - (rD[3] + (rB[3] + rA[3]) / 2 + c.kkD * .5) / 2 + (c.trimD + (c.trimB + c.trimA) / 2) * .3 + sempit * .12);
  /* Ukuran roller belakang di tikungan, dari uji timer FNToys di lintasan datar yang isinya hanya belokan (SFM, Power-Dash, gir 4,2:1): roller 13 tercepat,
     17 lebih lambat 0,9%, 19 lebih lambat 1,3%. "Makin besar roller makin mengerem di belokan." Roller bawah menanggung 70%, roller atas 30%. */
  const ukB = (((rB[1] - c.trimB) - 13) * .7 + ((rA[1] - c.trimA) - 13) * .3) * MUC_UKURAN - .006;
  const kakuB = uB.kaku * (brk[2] + sxB[2] + hg[2]) / 3 * (1 + xSt * .004), kakuD = uD.kaku * sxD[2];     // plat di akar dan letak stik ikut menentukan kokohnya roller belakang
  const aTip = G * .040 * (1 + ((trD + trB) / 2 - 64) / 64 * .3) / (leverEff / 1000) * kakuD * kakuB * (1 + .015 * (c.amD + c.amB));
  // rem: jarak spons ke lantai (mm). Ban kecil menurunkan sasis; roda depan dan belakang yang berbeda memiringkannya.
  const lantaiD = dD / 2 - S[13] + (dD - dB) / 2 * .43, lantaiB = dB / 2 - S[13] + (dB - dD) / 2 * .46;
  const cF = c.pakaiD ? lantaiD - c.remD : null, cB = c.pakaiB ? lantaiB - c.remB : null, gN = lantaiD + 2.2 - c.spU;      // undergard menggantung di bawah bumper setebal spacernya
  const gc = Math.min(lantaiD, lantaiB, gN, cF == null ? 9 : cF, cB == null ? 9 : cB);
  // pemberat: makin besar massa yang bebas bergerak, makin kecil pantulan
  const md = mS * (c.sayap == 'ma' ? 1.08 : c.sayap == 'pendek' ? .92 : 1) * lS + mF * .8 * lF + mB * .8 * (1 + (c.tgB - 30) * .012) * (1 + (LUB_BK[c.dmpBk][1] - 18) * .004) * lB;
  const pantul = (k, t, v) => k[1] * fe(t, v) / (1 + md / 9);
  // aerohimon: pelat 14 × 44 mm miring 45° di hidung; gaya pelat datar = ½ × ρ × luas × 1,2 × v². Ukurannya perkiraan.
  const q = .6 * 1.2, AF = aero ? 6.2e-4 : 0, kA = -q * AF * .5 * (wb + .045 - xcg) / (m * k2);
  const arahA = S[8] == 'D' ? -1 : 1;                   // menurut FNToys: akar lebih tinggi membuat SFM (motor depan) makin nungging dan Super 2 (motor belakang) makin mangap
  return {
    gram, m, mr, me: m + mr, r, jD, jB, dD, dB, gear, eta, V, Nl, Tl, Ts, N0, sag, Rm, Rb,
    // garis dorong sebagai fungsi tegangan baterai: F0 = aF × V − bF, v0 = cV × V − dV; arus = (V − laju roda / cV) / Rs. Dipakai saat tegangan susut selama balapan
    aF: dn.kt * kT / (Rm + Rb) * gear * eta / r, bF: dn.kt * kT * dn.I0 * gear * eta / r, cV: kN / dn.kt / gear * r, dV: dn.I0 * (Rm + Rb) * kN / dn.kt / gear * r, Rs: Rm + Rb, Vp: AKI[c.aki][5], Q0: AKI[c.aki][6],
    F0: Ts * gear * eta / r, v0: N0 / 60 / gear * 6.2832 * r,                // gaya dorong saat roda diam (N) dan laju keliling roda tanpa beban (m/dtk)
    // hambatan gelinding total; crD bagian gir, as, dan bearing yang ditanggung dinamo (saat ban selip ia menahan putaran roda, bukan laju mobil)
    cr: CR0 + seret + naf.length * .012 + tab.filter(t => /ban/.test(t[1])).length * .03, crD: CRD, seret, cda: .0017 + q * AF * .5, aero: q * AF * .5, kA, miring: Math.atan((jD - jB) / wb),
    gD, gB, fD, wb, hcg: r + Math.max(0, zcg) / 1000, muK: gD[1] * fD + gB[1] * (1 - fD),
    // reaksi dinamo di udara: roda dan jangkar dinamo yang menambah putaran memuntir sasis ke arah sebaliknya. Tiap 1 m/dtk tambahan laju keliling roda
    // menambah putaran angguk sebesar ini (rad/dtk). Dinamo bertorsi besar, gir berangka besar, dan roda berat membuat hidung lebih terangkat.
    kR: (.64 * mRoda * r * r + 9e-8 * gear) / (r * m * k2), k2,
    // tikungan: gesekan roller sebanding gaya ke pagar (v²/R); ban ikut terseret ke samping karena keempat roda lurus, dan itu sebanding berat, bukan laju
    muT: wD + wB, muC: MUC0 + (rD[2] + (rB[2] * .7 + rA[2] * .3)) / 2 + ukB + c.tekan * MUC_TEKAN + uD.gesek + uB.gesek + (S[3] - 80) * .0005 + c.kkD * .018 + c.amD * .005 + c.amB * .003 + (trD - S[4]) * .0005,
    muS: (gD[1] * fD + gB[1] * (1 - fD)) * G * wb / 2,
    aTip, lever, zcg, rho, xcg, down: c.tekan * .0087, wAkar: arahA * (c.spA - 6) * .35,
    cF, cB, gc, gN, gesN: 1, drag: gc <= 0 ? 2.5 : 0, absF: (1 - Math.min(.6, mF * lF / 20)) * (1 - c.spU * .06),
    eD: pantul(kD, tbD, vD), eB: pantul(kB, tbB, vB), md, tab, naf, trD, trB, tbD, tbB, lF, lS, lB,
    /* Seberapa tinggi mobil boleh terangkat di tikungan atau ganti jalur sebelum lepas dari pagar. Kedua ujung harus tetap dituntun: begitu roller
       terbawah di salah satu ujung melewati bibir pagar, ujung itu terlempar ke luar. Jadi yang menentukan adalah ujung yang roller terbawahnya paling
       tinggi, biasanya ekor. Spacer bawah yang lebih tebal dan spacer akar yang lebih tipis menurunkan roller belakang dan menambah batas ini. */
    thr: FENCE + .0065 - Math.max(jD + zF / 1000, jB + zB / 1000) + c.kkD * .002 + c.amD * .003 + c.amB * .002,
    lebar: Math.max(lebarD - c.trimD, lebarB - c.trimB, 2 * uB.pr.z + rA[1] - c.trimA), lebarD, lebarB, panjang: S[3] + refD + refB + uD.tepi + Math.max(uB.tepi + Math.max(0, xSt), xBk + BRK_TEPI),
    tinggi: Math.round(Math.max(45 + Math.max(dD, dB) / 2, dB / 2 + 12 + c.tgB, Math.max(dD, dB) / 2 + 10 + c.tgS))
  };
}
/* Peringatan rakitan: hal yang tidak dilarang regulasi tapi merugikan mobil. */
function peringatan(c, D = derive(c)) {
  const a = D.tab.map(t => `Pemberat ${t[0]} kena ${t[1] == 'bodi' ? 'bodi ' + BODI[c.bodi][0] : t[1]}: tidak bisa naik turun, jadi tidak meredam.`);
  for (const [k, l, n] of [['depan', D.lF, 'depan'], ['side', D.lS, 'samping'], ['belakang', D.lB, 'belakang']]) if (!l && !D.tab.some(t => t[0] == n)) a.push(`Pemberat ${n} tidak punya langkah: tiangnya terlalu pendek untuk pemberat ini.`);
  for (const n of D.naf) a.push(`Velg ${n} terbalik tanpa jarak: naf menggesek bearing. Beri jarak 1,5 mm atau lebih.`);
  if (Math.min(D.tbD, D.tbB) < 1.2) a.push('Karet ban tinggal ' + String(+Math.min(D.tbD, D.tbB).toFixed(2)).replace('.', ',') + ' mm: cengkeram berkurang.');
  return a;
}
/* Laju di speed checker (m/dtk): roda berputar bebas di atas roller, yang menahan hanya gir, as, dan bearing. */
function cekLaju(D) { return Math.max(0, D.v0 * (1 - D.crD * D.m * G / D.F0)); }
/* Kecepatan puncak di lintasan datar: titik saat gaya dorong sama dengan hambatan. */
function puncak(D) {
  let lo = 0, hi = 30;
  for (let i = 0; i < 40; i++) {
    const v = (lo + hi) / 2, F = Math.min(D.muT * D.m * G, D.F0 * (1 - v / D.v0));
    if (F > D.cr * D.m * G + D.cda * v * v) lo = v; else hi = v;
  }
  return lo;
}
/* Start di lintasan datar dan lurus, turun dari box start: kapan dan seberapa cepat mobil melewati 1 m dan 3 m, berapa lama dan sampai jarak berapa
   roda selip, dan pada jarak berapa laju mencapai 90% laju puncak. putar = laju keliling roda di box sebelum dilepas. */
function luncur(cfg, D = derive(cfg)) {
  const c = { D, v: 0, u: 0, pw: 1, ft: 0, nz: G, kick: 0 }, vp = puncak(D), o = { vp, selip: 0, tSelip: 0, putar: 0 }, tg = Math.sin(BOX.sudut);
  tahan(c); o.putar = c.u;
  let t = BOX.jatuh, x = 0, box = true;
  while (t < 14 && !(o.d90 != null && x >= 3)) {
    dorong(c, (D.cr - D.crD) * D.m * G + D.cda * c.v * c.v - (box ? D.m * G * tg : 0), 1 / 240, box ? BOX.licin : 1); t += 1 / 240; x += c.v / 240;
    if (box && x >= BOX.panjang) { box = false; patah(c, BOX.sudut); }
    if (c.u - c.v > .05) { o.selip = x; o.tSelip = t; }
    if (o.t1 == null && x >= 1) { o.t1 = t; o.v1 = c.v; }
    if (o.t3 == null && x >= 3) { o.t3 = t; o.v3 = c.v; }
    if (o.d90 == null && c.v >= .9 * vp) { o.d90 = x; o.t90 = t; }
  }
  return o;
}
/* Pemeriksaan regulasi Indonesia Damper Class (IMI): ukuran mobil, kelas ban, ukuran roller, kelas motor, tegangan baterai, jumlah lapis stay.
   Rangkuman untuk game, aturan panitia bisa berbeda. */
const KLS_BAN = [[23, 24.5, 'Small'], [25.5, 26.5, 'Medium'], [29.5, 30.5, 'Large']];
const kelasBan = d => KLS_BAN.find(k => d >= k[0] - 1e-6 && d <= k[1] + 1e-6);
function periksa(c, reg = c.regulasi) {
  const D = derive(c), t = (n, v, ok) => ({ n, v, ok }), f = v => String(+v.toFixed(2)).replace('.', ','), tr = Math.max(c.trimD, c.trimD2, c.trimB, c.trimB2, c.trimA, c.trimA2);
  const teflon = [c.rolD, c.rolB, c.rolA].some(k => !ROL[k][7]), kb = kelasBan(D.dD) && kelasBan(D.dB), lapis = uraiPlat(c.susD).length;
  return [
    t('Lebar, di bawah 105 mm', f(D.lebar) + ' mm', D.lebar <= 105),
    t('Tinggi, di bawah 70 mm', D.tinggi + ' mm', D.tinggi <= 70),
    t('Panjang, di bawah 165 mm', f(D.panjang) + ' mm', D.panjang <= 165),
    t('Bobot, min. 90 g', Math.round(D.gram) + ' g', D.gram >= 90),
    t('Jarak ke lantai, min. 1 mm', D.gc >= 1 ? f(D.gc) + ' mm' : 'Jarak ke lantai ' + f(Math.max(0, D.gc)) + ' mm', D.gc >= 1),
    t('Ban small 23–24,5, medium 25,5–26,5, large 29,5–30,5 mm', kb ? (D.dD == D.dB ? f(D.dD) + ' mm' : `${f(D.dD)} dan ${f(D.dB)} mm`) : `Ban ${f(kelasBan(D.dD) ? D.dB : D.dD)} mm di luar ukuran`, !!kb),
    t('Roller paling banyak dikikis 0,5 mm', tr > ROL_IDC ? 'Roller −' + f(tr) + ' mm' : tr ? '−' + f(tr) + ' mm' : 'Asli', tr <= ROL_IDC + 1e-9),
    t('Roller sesuai peruntukan', teflon ? 'Roller teflon' : 'Ya', !teflon),
    t(c.kelas == 'tuned' ? 'Motor seri Tuned' : 'Motor sampai Ultra-Dash, tanpa Plasma-Dash', KELAS_MOTOR[c.kelas].includes(c.motor) ? namaMotor(c) : namaMotor(c) + ' dilarang', KELAS_MOTOR[c.kelas].includes(c.motor)),
    t('Baterai maks. 3,2 V sepasang', f(c.volt) + ' V', c.volt <= VOLT_IDC + 1e-9),
    t('Stay depan satu lapis', lapis > 1 ? lapis + ' lapis stay depan' : '1 lapis', lapis <= 1),
    t('Tanpa angka yang diubah sendiri', c.xEta || c.xBobot || c.xRpm || c.xTorsi || c.xGir ? 'Angka diubah' : 'Asli', !c.xEta && !c.xBobot && !c.xRpm && !c.xTorsi && !c.xGir)
  ];
}
const bolehBalap = c => c.regulasi == 'bebas' || periksa(c).every(p => p.ok);

const START = .2;
/* Gesekan dasar di tikungan (bagian dari percepatan ke samping yang menjadi hambatan). Dicocokkan dengan video lomba damper: mobil terdepan melewati
   tikungan 180° (velo maupun yang datar di jalur layang) hampir tanpa kehilangan laju, sekitar 7 m/dtk masuk dan keluar. Angka lama .088 memotong 15–20%.
   Dengan angka ini Ultra-Dash 3,2 V gir 5:1 di "Layang putar balik" punya lap terbang sekitar 3,85 dtk, setara mobil terdepan di video.
   Diturunkan lagi (.058 → .054, miring tiang .0035 → .002 per derajat) setelah pemain menilai mobil masih terlalu mengerem di tikungan, terutama dengan roller
   belakang 12-13 dan 17: Ultra-Dash 3,2 V gir 5:1 tanpa roller karet (roller belakang 17) sekarang kehilangan sekitar 2% laju di putar balik jalur layang, dulu sekitar 4%. Karena mobil tiba lebih kencang
   di jembatan ganti jalur, kelonggaran dindingnya ikut dinaikkan 1 cm (JCJC) dan 0,5 cm (rainbow changer) supaya tingkat kesulitannya tetap. */
const MUC0 = .054, MUC_TEKAN = .002, MUC_UKURAN = .0009;      // gesekan dasar; tambahan per derajat miring tiang roller depan; tambahan per mm diameter roller belakang di atas 13 mm
function newCar(cfg, lane, tr, noise = 0) {
  const r = () => (Math.random() * 2 - 1) * noise;
  const c = { cfg, D: derive(cfg), tr, lane, s: START, v: 0, u: 0, ft: 0, nz: G, vx: 0, y: tr.y(lane, START), vy: 0, pitch: 0, w: 0, air: false, airT: 0, b: 0, dist: 0, s0: 0,
    pw: 1 + r() * .03, wn: r() * .12, tn: 1 + r() * .05, hold: BOX.jatuh, box: BOX.panjang, t: 0, q: 0, amp: 0, ev: [], log: [], out: null, fin: null, bump: 0, kick: 0, ki: 0, slow: 0, lat: 0, press: 0, vmax: 0, goal: tr.L * tr.laps };
  c.volt = c.D.V; tahan(c);
  return c;
}
/* Cengkeram keempat ban saat ini (N): [selama menggigit, saat selip]. Beban depan berkurang saat ban mendorong (pindah ke belakang) dan bertambah di turunan.
   Saat selip, cengkeram turun lagi kalau beda laju roda dan mobil besar. licin = pengali permukaan (papan box start lebih licin dari lintasan). */
function cengkeram(c, licin = 1) {
  const D = c.D, fD = Math.max(.15, Math.min(.85, D.fD - c.ft / (D.m * G) * D.hcg / D.wb)), Nn = D.m * c.nz * licin;
  const sg = Math.min(1, Math.abs(c.u - c.v) / Math.max(.5, Math.abs(c.u), Math.abs(c.v))), e = 1 - sg * sg;      // rasio selip: 1 = roda berputar di tempat, 0 = menggigit
  return [(D.gD[0] * fD + D.gB[0] * (1 - fD)) * Nn, (D.gD[1] * (D.gD[2] + (1 - D.gD[2]) * e) * fD + D.gB[1] * (D.gB[2] + (1 - D.gB[2]) * e) * (1 - fD)) * Nn];
}
/* Di box start: mobil di papan yang licin, dinamo menyala, hidung ditahan palang. Roda dilepas dari putaran tanpa beban, lalu dicari putaran
   tempat dorongan dinamo seimbang dengan gesekan ban di papan. Ban yang sangat menggigit dengan dinamo lemah bisa menahan roda sampai diam. */
function tahan(c) {
  const D = c.D, F0 = D.F0 * c.pw, Fd = D.crD * D.m * G;
  c.v = 0; c.ft = 0; c.nz = G; c.u = Math.max(0, D.v0 * (1 - Fd / F0));
  for (let i = 0; i < 480 && c.u > 0; i++) {
    const [Fs, Fk] = cengkeram(c, BOX.licin), du = (F0 * (1 - c.u / D.v0) - Fk - Fd) / D.mr / 240;
    c.u += du; c.ft = Fk;
    if (c.u < .05 && F0 <= Fs) c.u = 0;
  }
  c.ft = 0;
}
/* Satu langkah gaya dorong di lintasan. u = laju keliling roda, v = laju mobil, Fres = hambatan pada mobil (N) di luar gesekan gir.
   Ban menggigit: roda dan mobil satu laju. Ban selip: masing-masing dihitung sendiri sampai lajunya bertemu lagi. */
function dorong(c, Fres, dt, licin = 1) {
  const D = c.D, Fm = u => D.F0 * c.pw * (1 - u / D.v0), Fd = D.crD * D.m * G, [Fs, Fk] = cengkeram(c, licin);
  let du = c.u - c.v, Ft = 0;
  if (Math.abs(du) < 2e-3) {
    const a = (Fm(c.v) - Fd - Fres) / (D.m + D.mr); Ft = D.m * a + Fres;
    if (Math.abs(Ft) <= Fs) { c.v += a * dt; c.u = c.v; du = 0; } else du = Ft > 0 ? 1 : -1;
  }
  if (du) {
    const dir = du > 0 ? 1 : -1; Ft = dir * Fk;
    c.v += (Ft - Fres) / D.m * dt; c.u += (Fm(c.u) - Ft - dir * Fd) / D.mr * dt;
    if ((c.u - c.v) * dir <= 0) c.u = c.v;
  }
  c.ft = Ft;
}
/* Patahan cekung (kaki tanjakan atau dasar turunan): spons rem menyentuh lantai, hidung terhentak naik. */
function patah(c, d) {
  const D = c.D, sn = Math.sin(d), tn = Math.tan(d);
  const fF = D.cF == null ? 0 : Math.max(0, Math.min(1, 1 - D.cF / (30 * tn))), fB = D.cB == null ? 0 : Math.max(0, Math.min(1, 1 - D.cB / (30 * sn)));
  // tanpa rem depan, bagian bawah bumper yang menggesek kaki tanjakan; laker stabilizer membuatnya bergulir
  const fN = D.cF == null ? Math.max(0, Math.min(1, 1 - D.gN / (30 * tn))) * D.gesN : 0;
  c.v *= 1 - .9 * sn * (.85 * fF + .35 * fB + .3 * fN) - .05 * sn;
  c.kick = .45 * c.v * sn * (1 - .75 * fB) * D.absF;
}
function step(c, dt) {
  if (c.out || c.fin != null) return;
  if (c.hold > 0) { c.hold -= dt; c.t += dt; return; }
  const D = c.D, tr = c.tr, l = c.lane, sl = tr.sl(l, c.s), akl = Math.abs(tr.kl(l, c.s)), diBox = c.box > 0 && !c.air;
  const sg = diBox ? sl - Math.tan(BOX.sudut) : sl, q = Math.sqrt(1 + sg * sg);                // di papan box start mobil menurun
  c.t += dt; c.bump = Math.max(0, c.bump - dt * 3);
  { // baterai: arus yang ditarik dinamo mengurangi muatan; kelebihan tegangan di atas tegangan mapan susut, dan garis dorong dinamo ikut turun
    c.amp = Math.max(0, (c.volt - c.u / D.cV) / D.Rs); c.q += c.amp * dt;
    if (D.V > D.Vp) { c.volt = D.Vp + (D.V - D.Vp) * Math.exp(-c.q / D.Q0); D.F0 = D.aF * c.volt - D.bF; D.v0 = D.cV * c.volt - D.dV; } }
  if (!c.air) {
    let Fres = (D.cr - D.crD) * D.m * G / q + D.cda * c.v * c.v + D.m * (G * sg / q + D.drag);   // gelinding, udara, tanjakan, sasis menyeret lantai
    c.lat = 0; c.press = 0;
    if (akl > .01) {
      const b = Math.abs(tr.bank(c.s)), al = Math.abs(c.v * c.v * akl * Math.cos(b) - G * Math.sin(b));
      Fres += D.m * (D.muC * al + D.muS * akl); c.lat = al; c.press = c.v * c.v * akl * Math.sin(b);
      if (al > D.aTip * c.tn) { c.out = 'tikungan'; return; }
    }
    dorong(c, Fres, dt, diBox ? BOX.licin : 1);
    if (c.v < .05) { if (c.u <= c.v + 2e-3) c.u = .05; c.v = .05; if ((c.slow += dt) > 1.5) { c.out = 'berhenti'; return; } } else c.slow = 0;
    c.vx = c.v / q;
    if (c.v > c.vmax) c.vmax = c.v;
  } else {
    const v2 = c.vx * c.vx + c.vy * c.vy;
    if (D.kA) c.w += Math.max(-40, Math.min(40, D.kA * v2)) * dt;
    c.vx -= D.cda * Math.sqrt(v2) * c.vx / D.m * dt;                                        // hambatan udara juga menahan laju mendatar selama terbang
    c.vy -= (G + D.aero * v2 / D.m) * dt; c.y += c.vy * dt; c.pitch += c.w * dt; c.airT += dt;
    { const du = (D.F0 * c.pw * (1 - c.u / D.v0) - D.crD * D.m * G) / D.mr * dt; c.u += du; c.w += D.kR * du; c.ft = 0; }   // roda tanpa beban: putarannya naik, dan sasis terpuntir berlawanan arah: hidung terangkat
    { // keluar lewat atas dinding: di tikungan, atau di jembatan ganti jalur. Jembatan rainbow changer berdinding tinggi (seperti di lintasan lomba), jadi batasnya lebih longgar
      // (dinding jembatan ganti jalur JCJC juga lebih tinggi dari dinding biasa; kelonggarannya berlaku sampai 35 cm setelah kaki jembatan, tempat mobil yang melayang mendarat)
      const jemb = l == 2 && tr.lc && tr.lcU(c.s) > 0 && tr.lcU(c.s - .35) < 1;
      if ((akl > .25 || jemb) && c.y - tr.y(l, c.s) > D.thr + .1 * Math.sin(Math.abs(tr.bank(c.s))) + (jemb ? (tr.lcP ? .05 : .04) : 0)) { c.out = 'lebar'; return; } }
  }
  const ds = c.vx * dt / Math.max(.3, 1 - tr.k(c.s) * tr.off(l, c.s));
  c.s += ds; c.dist += ds;
  if (diBox && (c.box -= ds) <= 0) { c.box = 0; patah(c, BOX.sudut); }                           // ujung papan box start: patahan cekung ke lintasan datar
  if (c.s >= tr.L) { c.s -= tr.L; c.lane = (l + 1) % 3; c.ki = 0; c.lcR = 0; }
  const l2 = c.lane, h = tr.y(l2, c.s), s2 = tr.sl(l2, c.s), K = tr.kinks;
  if (!c.air) {
    // kaki jembatan ganti jalur (hanya jalur yang menyeberang): spons rem menyentuh tanjakannya dan memotong laju. Tanjakannya landai, jadi hidung tidak terhentak.
    if (tr.lc && l2 == 2 && !c.lcR && c.s >= tr.lc[0] + .12 && c.s < tr.lc[0] + .4) { c.lcR = 1; const k0 = c.kick; patah(c, Math.atan(1.5 * tr.lcH / LC_RAMP)); c.kick = k0; }
    while (c.ki < K.length && K[c.ki][0] <= c.s + .07) { if (K[c.ki][1] > .02) patah(c, K[c.ki][1]); c.ki++; }
    c.kick *= Math.exp(-ds / .6);
    const tekan = G + D.down * c.lat + c.press + D.aero * c.v * c.v / D.m + c.v * (s2 - sl) / dt;     // percepatan yang menekan roda ke lintasan: berkurang di punggung tanjakan, bertambah di cekungan
    if (tekan < 0) {                                                                                  // roda tidak lagi menekan lintasan: lepas landas
      // lepas dari titik sebelumnya, searah bidang di titik itu. Tinggi mobil ikut maju satu langkah; tanpa ini mobil tertinggal di bawah bidang yang masih naik,
      // langsung dianggap mendarat lagi, dan baru benar-benar terbang dari puncak yang landai: semua lompatan jadi pendek dan sama
      c.air = true; c.airT = 0; c.b = 0; c.s0 = c.dist; c.vx = c.v / q; c.vy = c.v * sl / q; c.y += c.vy * dt; c.pitch = Math.atan(sl); c.nz = G;
      c.w = -G / Math.max(c.v, 1) * D.rho + c.kick + D.wAkar + c.wn;
    } else { c.y = h; c.pitch = Math.atan(s2); c.nz = Math.max(.25 * G, Math.min(2.5 * G, c.nz * .7 + tekan / Math.sqrt(1 + s2 * s2) * .3)); }
  } else if (c.y <= h) {
    const q2 = Math.sqrt(1 + s2 * s2), vt = (c.vx + c.vy * s2) / q2, vn = (c.vx * s2 - c.vy) / q2, mis = c.pitch - Math.atan(s2), am = Math.abs(mis);
    c.y = h; c.vn = vn; c.darat = (c.darat || 0) + 1;
    while (c.ki < K.length && K[c.ki][0] <= c.s + .07) c.ki++;
    if (c.airT < .08 && !c.b) { c.air = false; c.v = Math.max(vt, .05); c.pitch = Math.atan(s2); }
    else {
      const e = c.b ? c.ev[c.ev.length - 1] : { s: c.s, t: c.t, d: c.dist, lane: l2, air: c.airT, len: c.dist - c.s0, mis, hit: vn, q: am > .3 ? 'kasar' : 'mulus' };
      if (!c.b) c.ev.push(e);
      if (am > .65) { e.q = 'keluar'; c.out = mis < 0 ? 'nukik' : 'mendongak'; }
      else if (vn > 3.6) { e.q = 'keluar'; c.out = 'keras'; }
      else {
        const e0 = mis < -.08 ? D.eD : mis > .08 ? D.eB : (D.eD + D.eB) / 2;      // roda yang menyentuh lebih dulu menentukan pantulan
        const er = Math.min(.75, e0 * (1 + 1.3 * am)), vr = er * vn, v2 = Math.max(.3, vt - .12 * vn * (1 + er) - .22 * am * vt);
        if (vr > .55 && c.b < 6) {                                   // memantul lagi: klontang
          e.q = 'klontang'; c.b++; c.bump = 1; c.v = v2; c.vx = v2 / q2; c.vy = v2 * s2 / q2 + vr; c.w = -mis * 6 + c.wn; c.airT = 0;
        } else { c.air = false; c.v = v2; c.pitch = Math.atan(s2); }
      }
    }
  }
  if (c.dist >= c.goal) c.fin = c.t - (c.dist - c.goal) / Math.max(c.vx, .1);
}
/* Jalankan satu mobil sampai finis atau keluar. rekam: simpan lintasan terbang untuk gambar prediksi. */
function simulasi(cfg, tr, noise = 0, rekam = null, lane = 0) {
  const c = newCar(cfg, lane, tr, noise);
  let i = 0;
  while (!c.out && c.fin == null && c.t < 240) { step(c, 1 / 240); if (rekam && (i++ & 3) == 0) rekam.push([c.dist, c.y, c.pitch, c.air, c.lane, c.v]); }
  return c;
}
/* Rakitan damper style acak untuk lawan: semua bagiannya lengkap, ukuran ban dan roller sudah dibubut. */
function acak() {
  const R = a => a[Math.floor(Math.random() * a.length)], u = (a, b) => +(a + Math.random() * (b - a)).toFixed(2), naga = Object.keys(ROL).filter(k => ROL[k][5] == 2);
  const aki = R(['nimh', 'nimh', 'nimh', 'nimh', 'nimh', 'alkalin']), ban = R([25, 25, 27]), kom = R(['maroon', 'maroon', 'keras', 'super']), pot = u(.6, 1.5), bk = R(['al13', 'rl17', 'rl17', 'rl19']), vl = ban == 25 ? ['mercy', 'n3', 'sp5'] : ['fin', 'ysp', 'dish'], bl = R([0, 1]);
  return rapi({ ...DEF, sasis: R(Object.keys(SASIS)), motor: R(KELAS_MOTOR.dash), karakter: R(Object.keys(KARAKTER)), gir: R(GIR), aki, volt: aki == 'nimh' ? R([2.7, 2.8, 2.8, 2.9, 3, 3.1, 3.2]) : AKI[aki][1] - R([0, 0, .1, .2]),
    banD: ban, potD: pot, komD: kom, banB: ban, potB: pot, komB: R([kom, 'keras', 'super']), velgD: R(vl), velgB: R(vl), balikD: bl, jrkD: bl ? R([1.5, 3]) : R([0, 1.5]), balikB: 0, jrkB: R([0, 0, 1.5]),
    rolD: R(['dobel', 'dobel', 'naga', 'al13']), trimD: u(0, .2), rolB: bk, rolA: bk, trimB: u(0, .3), trimB2: u(0, .3), trimA: u(0, .3), trimA2: u(0, .3), kkD: R([0, 1]), amD: R([0, 1, 1]), amB: R([0, 1]), tekan: R([1, 3, 5, 7]), spD: R([0, 1.5]), spB: R([1.5, 1.5, 3, 6]), spL: R([1.5, 3, 3, 6]),
    spU: R([.5, 1.5, 3]), aero: R(['tanpa', 'tanpa', 'pakai']), sayap: R(Object.keys(SAYAP_DAMPER)), warnaRol: R(['mb', 'perak', 'emas']), warnaRolB: R(['ikut', 'ikut', 'biru', 'ungu']), putihB: R([0, 0, 1]), condong: R([0, 1]), spA: R([4.5, 6, 6.7]), tgB: R([25, 30, 35]), tgS: R([30, 35]), lubS: R(Object.keys(LUB_S)), dmpBk: R(Object.keys(LUB_BK)), brk: R(Object.keys(BRK)), lubSt: R([1, 2, 3]),
    side: R(['mangkuk', 'panjang', 'set', 'burger', 'kotak']), depan: R(['slim', 'koin', 'pendek', 'mangkuk', 'panjang']), belakang: R(['slim', 'koin', 'pendek', 'panjang']), spS: R([0, 0, 3]),
    susD: R(['p530:karbon:0', 'p530:frp:0', 'p394:karbon:0', 'p451:frp:0', 'p472:frp:0', 'p193:karbon:0']), ekor: R(['panjang', 'panjang', 'pendek']),
    bodi: R(Object.keys(BODI)), warnaVelg: R(['#f0f0ea', '#f0f0ea', '#ffc61a', '#1c1d1f', '#d9341a']) });
}
/* Cari setelan lawan untuk satu lintasan: coba banyak setelan acak, simpan yang finis, urutkan dari yang tercepat.
   Dikerjakan sedikit demi sedikit supaya layar tidak tersendat. */
const LAWAN = { key: '', kolam: [], siap: false, tunggu: [] };
function cariLawan(tr, selesai) {
  if (selesai) LAWAN.tunggu.push(selesai);
  const beres = () => { LAWAN.siap = true; const t = LAWAN.tunggu; LAWAN.tunggu = []; t.forEach(f => f()); };
  if (LAWAN.key == tr.key) { if (LAWAN.siap) beres(); return; }
  LAWAN.key = tr.key; LAWAN.kolam = []; LAWAN.siap = false;
  let n = 0;
  const kerja = () => {
    if (LAWAN.key != tr.key) return;
    const t0 = Date.now();
    while (Date.now() - t0 < 12 && n < 360 && LAWAN.kolam.length < 48) {
      n++; const c = acak();
      if (!periksa(c).every(p => p.ok)) continue;
      const a = simulasi(c, tr, 0, null, n % 3);
      if (a.fin == null) continue;
      const b = simulasi(c, tr, 1, null, (n + 1) % 3), d = simulasi(c, tr, 1, null, (n + 2) % 3);
      if (b.fin != null && d.fin != null) LAWAN.kolam.push([(a.fin + b.fin + d.fin) / 3, c]);
    }
    if (n < 360 && LAWAN.kolam.length < 48) setTimeout(kerja, 0);
    else { LAWAN.kolam.sort((a, b) => a[0] - b[0]); beres(); }
  };
  kerja();
}
/* Lawan yang waktunya paling dekat dengan waktu × faktor (salah satu dari tiga terdekat, supaya tidak selalu mobil yang sama).
   Kalau waktu pemain tidak diketahui (mobilnya keluar lintasan), dipakai lawan dari tengah kolam. */
function pilihDekat(waktu, faktor) {
  const k = LAWAN.kolam;
  if (!k.length) return rapi({ ...DEF, motor: 'tt2', gir: 5 });
  if (waktu == null) return pilihLawan(1);
  const urut = [...k].sort((a, b) => Math.abs(a[0] - waktu * faktor) - Math.abs(b[0] - waktu * faktor));
  return urut[Math.floor(Math.random() * Math.min(3, urut.length))][1];
}
/* tingkat 0 = santai, 1 = sedang, 2 = cepat */
function pilihLawan(tingkat) {
  const k = LAWAN.kolam;
  if (!k.length) return rapi({ ...DEF, motor: 'tt2', gir: 5 });
  const pos = [.75, .45, .15][tingkat] + (Math.random() - .5) * .2;
  return k[Math.max(0, Math.min(k.length - 1, Math.round(pos * (k.length - 1))))][1];
}

'use strict';
/* DK Mini 4WD — dunia 3D. Simulasi memakai meter; di gambar 1 satuan = 10 cm (meter × U). */
const T = THREE, U = 10, $ = i => document.getElementById(i);
T.ColorManagement.enabled = true;                 // cahaya dihitung di ruang warna linear, layar menerima sRGB

const scene = new T.Scene();
const cam = new T.PerspectiveCamera(50, 1, .1, 1400), ren = new T.WebGLRenderer({ antialias: true });
const camO = new T.OrthographicCamera(-1, 1, 1, -1, 1, 900);   // kamera isometrik: tanpa perspektif
let kam = cam;                                   // kamera yang sedang dipakai menggambar
/* Setelan gambar yang sama untuk layar utama dan untuk gambar kartu. */
const setelRender = r => { r.outputEncoding = T.sRGBEncoding; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; };
setelRender(ren);
ren.setPixelRatio(Math.min(2, devicePixelRatio)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
$('stage').append(ren.domElement);
const hemi = new T.HemisphereLight('#fff', '#000', .6), sun = new T.DirectionalLight('#fff', .6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
Object.assign(sun.shadow.camera, { near: 1, far: 260 }); scene.add(hemi, sun, sun.target);
/* Arahkan lampu utama dan luas bayangan ke satu titik. */
function sunFit(x, z, half) {
  sun.target.position.set(x, 0, z); sun.position.set(x - 38, 70, z + 42);
  const c = sun.shadow.camera;
  if (c.right != half) { c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix(); }
}
const kanvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), c); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; };
/* Peta lingkungan untuk pantulan di logam, karbon, dan cat: ruang studio sederhana dengan beberapa panel lampu.
   Tiap renderer perlu membuat petanya sendiri. */
function lingkungan(r) {
  const s = new T.Scene(), g = new T.BoxGeometry(1, 1, 1), bahanBuang = [];
  const kotak = (warna, kuat, sx, sy, sz, x, y, z, dalam) => { const m = new T.MeshBasicMaterial({ color: warna, side: dalam ? T.BackSide : T.FrontSide }); m.color.multiplyScalar(kuat); bahanBuang.push(m);
    const o = new T.Mesh(g, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); s.add(o); };
  kotak('#56616b', .45, 44, 26, 44, 0, 5, 0, true);                  // dinding dan langit-langit
  kotak('#1b2026', .45, 44, .4, 44, 0, -7.6, 0);                     // lantai gelap
  kotak('#ffffff', 6.5, 16, .3, 9, 0, 17.6, 0);                      // lampu besar di atas
  kotak('#fff2d6', 4, .3, 7, 12, -21.6, 6, 4); kotak('#dfeaff', 3.2, .3, 7, 12, 21.6, 6, -4);  // lampu samping hangat dan dingin
  kotak('#ffffff', 2.7, 12, 5, .3, 3, 5, 21.6); kotak('#ffe0a0', 1.8, 8, 3, .3, -5, 3, -21.6); // depan dan belakang
  const pm = new T.PMREMGenerator(r), t = pm.fromScene(s, .035).texture;
  pm.dispose(); g.dispose(); bahanBuang.forEach(m => m.dispose());
  return t;
}
scene.environment = lingkungan(ren);
/* Tempat balapan: arena dalam ruangan atau plaza terbuka. langit = warna atas, tengah, bawah. */
const TEMA = {
  arena: { nama: 'Arena DK', langit: ['#05070a', '#0b1016', '#1b232c'], kabut: ['#0b1016', 140, 620], hemi: ['#eef3f8', '#808a95', .45], sun: ['#ffffff', .62] },
  plaza: { nama: 'Plaza Bali', langit: ['#1f9fb2', '#7fd6d8', '#ffe9b8'], kabut: ['#bfe5dc', 160, 520], hemi: ['#e8fbff', '#c98a5e', .5], sun: ['#fff0cf', .62] }
};
let tema = 'arena';
function suasana(t) {
  tema = TEMA[t] ? t : 'arena';
  const m = TEMA[tema];
  if (scene.background) scene.background.dispose();
  scene.background = kanvas(4, 256, g => { const q = g.createLinearGradient(0, 0, 0, 256); [0, .55, 1].forEach((v, i) => q.addColorStop(v, m.langit[i])); g.fillStyle = q; g.fillRect(0, 0, 4, 256); });
  scene.fog = new T.Fog(...m.kabut);
  hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2]; sun.color.set(m.sun[0]); sun.intensity = m.sun[1];
}
suasana(tema);

const mat = (c, o) => new T.MeshLambertMaterial({ color: c, ...o });
/* bahan fisik. kasar: 0 licin seperti cermin, 1 kusam. logam: 1 memantulkan lingkungan seperti logam. */
const pbr = (c, kasar = .5, logam = 0, o) => new T.MeshStandardMaterial({ color: c, roughness: kasar, metalness: logam, ...o });
const ph = c => pbr(c, .45);                     // plastik polos
const cat = (c, o) => new T.MeshPhysicalMaterial({ color: c, roughness: .4, metalness: .05, clearcoat: 1, clearcoatRoughness: .08, ...o });   // cat berlapis bening
const terang = o => new T.MeshBasicMaterial({ toneMapped: false, ...o });   // benda yang menyala sendiri: layar, spanduk, lampu
const mesh = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, n = 16) => new T.CylinderGeometry(a, b, h, n);
const drop = g => { g.parent && g.parent.remove(g); g.traverse(o => { o.geometry && o.geometry.dispose(); [].concat(o.material || []).forEach(m => { m.map && m.map.dispose(); m.dispose(); }); }); };
const acakBenih = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- Lintasan dan suasana, dibangun ulang tiap lintasan berubah ---------- */
let dn = null, gerb = null;                      // grup dunia yang sedang dipakai, gerbang start
const PED = new T.Vector3();                     // alas pajang mobil di garasi
const ulang = t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; };
const ubin = ulang(kanvas(128, 128, g => {       // ubin terakota
  g.fillStyle = '#d98a5a'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#d17f50'; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64);
  g.strokeStyle = '#b96b40'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64); g.strokeRect(64, 64, 64, 64);
}));
const aspal = ulang(kanvas(128, 128, g => {      // lantai arena: gelap berbintik
  g.fillStyle = '#363c43'; g.fillRect(0, 0, 128, 128); const r = acakBenih(7);
  for (let i = 0; i < 500; i++) { g.fillStyle = r() < .5 ? '#3c434a' : '#30363c'; g.fillRect(r() * 128, r() * 128, 2 + r() * 3, 2 + r() * 3); }
}));
const KARBON = ulang(kanvas(16, 16, g => {       // anyaman karbon
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i - j + 8) % 4 < 2 ? '#30353b' : '#14161a'; g.fillRect(i * 4, j * 4, 4, 4); }
}));
KARBON.repeat.set(13, 13);
const spanduk = ulang(kanvas(512, 64, g => {     // papan keliling arena
  g.fillStyle = '#0d1216'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#ffc61a'; g.fillRect(0, 58, 512, 6);
  g.font = 'italic 800 40px Kanit,sans-serif'; g.textBaseline = 'middle'; g.fillText('DK MINI 4WD', 18, 30, 234);
  g.fillStyle = '#e9eef2'; g.font = '500 22px Kanit,sans-serif'; g.fillText('setel · lepas · mendarat', 262, 31);
}));

let bayangTeduh = null;                          // bayangan teduh di lantai untuk lintasan yang sedang dipasang (lihat buatJalur)
function buatJalur(tr, grp) {
  /* Tiap keping digambar sendiri: ada celah di sambungan, bibir di kedua ujungnya sedikit lebih gelap, dan ujungnya tertutup.
     Warna: slope section dan rintangan lompat merah. Jembatan ganti jalur, rainbow changer dan tikungan bank ("velo") putih.
     Lurusan dan tikungan biasa bergantian kuning, putih, merah. */
  const pos = [], col = [], uv = [], cc = h => new T.Color(h), redup = (k, f) => k.clone().multiplyScalar(f);
  const KUNING = redup(cc('#ffc400'), 1.2), MERAH = redup(cc('#d81e27'), 1.2), PVC = cc('#f4f6f5'), PVCb = redup(PVC, .8), PITA = cc('#aeb9c4'), PITAM = redup(MERAH, .68), CELAH = .0025, BIBIR = .012;
  // penampang satu jalur: pagar 5 cm, lantai 11,5 cm, dek setebal 1,2 cm
  const QX = [-.06, -.06, -.0575, -.0575, .0575, .0575, .06, .06], QW = [-.012, .05, .05, 0, 0, .05, .05, -.012];
  let u0 = 0, u1 = 0;                            // tekstur: u sepanjang satu keping, v melintang di lantai jalur; pagar memakai tepi yang bersih
  const put = (a, b, c, e, k, v = 0) => { for (const q of [a, b, c, a, c, e]) { pos.push(q[0], q[1], q[2]); col.push(k.r, k.g, k.b); } uv.push(u0, 0, u1, 0, u1, v, u0, 0, u1, v, u0, v); };
  const tutup = (r, k) => { for (const t of [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 7], [4, 5, 6], [4, 6, 7]]) { for (const i of t) { pos.push(r[i][0], r[i][1], r[i][2]); col.push(k.r, k.g, k.b); } uv.push(0, 0, 0, 0, 0, 0); } };
  const cincin = (l, s) => {
    s = Math.min(Math.max(s, 0), tr.L - 1e-4); const p = tr.pos(l, s), b = tr.bank(s), cb = Math.cos(b), sb = Math.sin(b), h = tr.hr(l, s), nx = -Math.sin(p.a), ny = Math.cos(p.a);
    return QX.map((q, j) => { const lat = q * cb + QW[j] * sb, up = h - q * sb + QW[j] * cb; return [(p.x + nx * lat) * U, up * U, -(p.y + ny * lat) * U]; });
  };
  // titik-titik lintasan untuk memeriksa apakah di bawah suatu tempat ada lintasan lain (di situ tidak boleh ada tiang atau dinding penopang)
  const tx = [], tz = [], th = [];
  for (let s = 0; s < tr.L; s += .1) { const p = tr.pos(1, s); tx.push(p.x * U); tz.push(-p.y * U); th.push(tr.hr(1, s)); }
  const kosongBawah = (x, z, hD) => { for (let i = 0; i < tx.length; i++) if (hD - th[i] > .06 && Math.hypot(tx[i] - x, tz[i] - z) < 2.7) return false; return true; };
  const DINDING = cc('#cfd6da'), LANTAI = -.06;
  /* Warna tiap keping ditentukan lebih dulu. Keping dengan warna tetap: slope dan rintangan (merah), velo (putih). Sisanya mengambil giliran
     kuning, putih, merah, tetapi tidak pernah sama dengan keping di depan atau di belakangnya: sambungan tetap terlihat dan slope yang merah
     tidak menyatu dengan lurusan di sebelahnya. */
  const KP = tr.keping, nK = KP.length, tetap = KP.map(([, , e, jn]) => jn == 's' ? MERAH : e.p.j == 'ganti' || e.asal && e.asal.j == 'pelangi' || e.bank ? PVC : null), warnaK = [], CAMPUR = [KUNING, PVC, MERAH];
  for (let i = 0, gil = 0; i < nK; i++) {
    if (tetap[i]) { warnaK[i] = tetap[i]; continue; }
    const sblm = i ? warnaK[i - 1] : tetap[nK - 1], ssdh = tetap[(i + 1) % nK] || (i == nK - 1 ? warnaK[0] : null);
    const atas = KP[i][2].lv > .03 || KP[i][2].p.j == 'meja';      // dek table top dan jalur layang: sebisa mungkin tidak merah, supaya tanjakan dan turunannya yang merah tetap menonjol
    for (let lolos = 0; lolos < 2 && !warnaK[i]; lolos++)
      for (let t = 0; t < 3; t++) { const w = CAMPUR[(gil + t) % 3]; if (w != sblm && w != ssdh && (lolos || !(atas && w == MERAH))) { warnaK[i] = w; gil = (gil + t + 1) % 3; break; } }
    if (!warnaK[i]) warnaK[i] = KUNING;
  }
  let iK = 0;
  for (const [a, b, e, jn] of tr.keping) {
    const j = e.p.j, dasar = warnaK[iK++], bibir = redup(dasar, .78), ujung = redup(dasar, .55), rok = redup(dasar, .7), garis = redup(dasar, .86);
    const dalam = b - a - 2 * (CELAH + BIBIR), n = Math.max(1, Math.ceil(dalam / .03)), ss = [a + CELAH];
    for (let i = 0; i <= n; i++) ss.push(a + CELAH + BIBIR + dalam * i / n);
    ss.push(b - CELAH);
    for (let l = 0; l < 3; l++) {
      let prev = cincin(l, ss[0]); tutup(prev, ujung);
      for (let i = 1; i < ss.length; i++) {
        const ring = cincin(l, ss[i]), sm = (ss[i - 1] + ss[i]) / 2, u = tr.lcU(sm), diLC = u > 0 && u < 1, tepi = i == 1 || i == ss.length - 1;
        u0 = (ss[i - 1] - a) / (b - a); u1 = (ss[i] - a) / (b - a);
        const k = diLC && l == 2 ? (tepi ? PVCb : PVC) : tepi ? bibir : dasar;   // jalur yang naik jembatan ganti jalur berwarna putih
        // slope dan jembatan yang menanjak atau menurun diberi pita selebar 4,5 cm: dari belakang, pita yang merapat menunjukkan bahwa lantainya miring
        const miring = !tepi && (jn == 's' || diLC && l == 2) && Math.abs(tr.sl(l, sm)) > .035;
        const fl = !tepi && j == 'ombak' && Math.floor(sm / .045) % 2 ? garis : miring && Math.floor((sm - a) / .045) % 2 ? (k == PVC ? PITA : PITAM) : k;
        for (let q = 0; q < 7; q++) put(prev[q], ring[q], ring[q + 1], prev[q + 1], q == 3 ? fl : k, q == 3 ? 1 : .03);
        // rok samping sampai dasar potongan (slope, table top, bank). Slope section ke jalur layang dan jalur layang berdiri di atas tiang.
        if (!diLC && j != 'naik' && j != 'turun') { const of = tr.off(l, sm), q = of < -.06 ? 0 : of > .06 ? 7 : -1, yb = e.lv * U;
          if (q >= 0 && (prev[q][1] > yb + .05 || ring[q][1] > yb + .05)) put([prev[q][0], yb, prev[q][2]], [ring[q][0], yb, ring[q][2]], ring[q], prev[q], rok); }
        /* Slope section dan jalur layang: dinding penopang putih dari lantai sampai dek di sisi luar, seperti table top dari papan PVC. Dari belakang-atas,
           dinding yang makin tinggi inilah yang membuat tanjakan dan table top terbaca sebagai benda yang terangkat, bukan gambar rata di lantai.
           Di tempat lintasan lain lewat di bawahnya, dinding dibiarkan terbuka. */
        if (!diLC && (j == 'naik' || j == 'turun' || e.lv > .03)) { const of = tr.off(l, sm), q = of < -.06 ? 0 : of > .06 ? 7 : -1;
          if (q >= 0 && (prev[q][1] > .3 || ring[q][1] > .3) && kosongBawah((prev[q][0] + ring[q][0]) / 2, (prev[q][2] + ring[q][2]) / 2, Math.min(prev[q][1], ring[q][1]) / U)) {
            const A0 = [prev[q][0], LANTAI, prev[q][2]], B0 = [ring[q][0], LANTAI, ring[q][2]];
            q == 0 ? put(B0, A0, prev[q], ring[q], DINDING) : put(A0, B0, ring[q], prev[q], DINDING); } }
        prev = ring;
      }
      tutup(prev, ujung);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  mesh(g, bahanJalur(), 0, 0, 0, grp);
  /* Bayangan di lantai untuk mutu Ringan, yang tidak punya bayangan lampu. Arah jatuhnya sama dengan lampu utama (lihat sunFit), sedikit dipanjangkan:
     makin tinggi lintasannya, makin jauh bayangannya jatuh ke samping. Dari kamera belakang inilah yang membuat tanjakan, table top dan jalur layang
     terbaca sebagai benda yang terangkat. Satu jaring diam, jadi hampir tidak membebani. */
  { const ps = [], cs = [], Y = -.045, A = .5, LX = .68, LZ = -.75;
    const tb = (a, b, c, d, ka, kb, kc, kd) => { for (const [q, al] of [[a, ka], [b, kb], [c, kc], [a, ka], [c, kc], [d, kd]]) { ps.push(q[0], Y, q[2]); cs.push(0, 0, 0, al); } };
    const geser = (q, nx, nz, w) => [q[0] + nx * w, 0, q[2] + nz * w];
    const ds = .03, tepi = (l, s) => { const r = cincin(l, s), h = Math.max(0, tr.hr(l, s)), n = Math.hypot(r[7][0] - r[0][0], r[7][2] - r[0][2]) || 1, nx = (r[7][0] - r[0][0]) / n, nz = (r[7][2] - r[0][2]) / n;
      const ke = nx * LX + nz * LZ, of = tr.off(l, s), wa = (Math.max(0, -ke) * h + .008) * U, wb = (Math.max(0, ke) * h + .008) * U;      // lebar bayangan di sisi kiri dan kanan
      return { h, a: r[0], b: r[7], la: of < -.06 ? [geser(r[0], -nx, -nz, wa * .72), geser(r[0], -nx, -nz, wa)] : null, lb: of > .06 ? [geser(r[7], nx, nz, wb * .72), geser(r[7], nx, nz, wb)] : null }; };
    for (let l = 0; l < 3; l++) { let p = tepi(l, 0);
      for (let s2 = ds; s2 < tr.L; s2 += ds) { const q = tepi(l, s2);
        if (p.h > .012 || q.h > .012) { const ka = Math.min(1, p.h / .03) * A, kb = Math.min(1, q.h / .03) * A;
          tb(p.a, q.a, q.b, p.b, ka, kb, kb, ka);
          if (p.la && q.la) { tb(p.la[0], q.la[0], q.a, p.a, ka, kb, kb, ka); tb(p.la[1], q.la[1], q.la[0], p.la[0], 0, 0, kb, ka); }
          if (p.lb && q.lb) { tb(p.b, q.b, q.lb[0], p.lb[0], ka, kb, kb, ka); tb(p.lb[0], q.lb[0], q.lb[1], p.lb[1], ka, kb, 0, 0); } }
        p = q; } }
    bayangTeduh = null;
    if (ps.length) { const gt = new T.BufferGeometry(); gt.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); gt.setAttribute('color', new T.Float32BufferAttribute(cs, 4));
      bayangTeduh = new T.Mesh(gt, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide })); bayangTeduh.renderOrder = 1;
      bayangTeduh.visible = typeof bayangLv != 'undefined' && bayangLv == 0; grp.add(bayangTeduh); } }
  const o = new T.Object3D(); o.rotation.order = 'YZX';
  // tiang jalur layang, tiap 54 cm, kecuali di tempat yang dilewati lintasan di bawahnya
  const tiang = [];
  for (let s = .27; s < tr.L; s += PANEL) {
    const e = tr.segAt(s), j = e.p.j, hD = tr.hr(1, s) - .012;
    if (!(e.lv > .03 || j == 'naik' || j == 'turun') || hD < .035) continue;
    const p = tr.pos(1, s), kk = [-1, 1].map(t => [(p.x - Math.sin(p.a) * t * .2) * U, -(p.y + Math.cos(p.a) * t * .2) * U]);
    if (kk.every(k => kosongBawah(k[0], k[1], hD))) tiang.push([p, hD * U, kk]);
  }
  if (tiang.length) {
    const besi = mat('#aab4b2'), kaki = new T.InstancedMesh(box(.26, 1, .26), besi, tiang.length * 2), palang = new T.InstancedMesh(box(.26, .2, 4.4), besi, tiang.length);
    tiang.forEach(([p, h, kk], i) => {
      o.rotation.set(0, p.a, 0); o.scale.set(1, 1, 1); o.position.set(p.x * U, h - .1, -p.y * U); o.updateMatrix(); palang.setMatrixAt(i, o.matrix);
      kk.forEach((k, n) => { o.scale.set(1, Math.max(.05, h - .2), 1); o.position.set(k[0], (h - .2) / 2, k[1]); o.updateMatrix(); kaki.setMatrixAt(i * 2 + n, o.matrix); });
    });
    kaki.castShadow = palang.castShadow = true; grp.add(kaki, palang);
  }
  // garis start kotak-kotak
  for (let l = 0; l < 3; l++) for (let i = 0; i < 10; i++) { const p = tr.pos(l, START + .11 + (i % 2) * .04), q = (Math.floor(i / 2) - 2) * .023 * U;
    mesh(box(.4, .02, .23), mat((i + Math.floor(i / 2)) % 2 ? '#fff' : '#1d2b2a'), p.x * U, .012, -p.y * U + q, grp).castShadow = false; }
}

function buatSuasana(tr, grp) {
  const b = tr.bbox, cx = (b.x0 + b.x1) / 2 * U, cz = -(b.y0 + b.y1) / 2 * U, w = (b.x1 - b.x0) * U, h = (b.y1 - b.y0) * U, rnd = acakBenih(Math.round(tr.L * 1000));
  // lantai plaza dan rumput
  const t = ubin.clone(); t.needsUpdate = true; t.repeat.set((w + 110) / 8.75, (h + 110) / 8.75);
  const pl = mesh(new T.PlaneGeometry(w + 110, h + 110), bahanLantai(t, false, cx, cz, w / 2, h / 2), cx, -.06, cz, grp); pl.rotation.x = -Math.PI / 2; pl.castShadow = false; lantai = pl;
  const gr = mesh(new T.PlaneGeometry(1800, 1800), mat('#6fae4c'), cx, -.25, cz, grp); gr.rotation.x = -Math.PI / 2; gr.castShadow = false;
  // titik-titik garis tengah, untuk menjaga jarak benda dari lintasan
  const px = [], pz = [], ps = [];
  for (let s = 0; s < tr.L; s += .1) { const p = tr.pos(1, s); px.push(p.x * U); pz.push(-p.y * U); ps.push(s); }
  const jarak = (x, z, sMin = -1, sMax = -1) => { let m = 1e9; for (let i = 0; i < px.length; i++) { if (ps[i] > sMin && ps[i] < sMax) continue; const d = Math.hypot(px[i] - x, pz[i] - z); if (d < m) m = d; } return m; };
  // alas pajang mobil (dipakai di garasi)
  PED.set((b.x0 - 1.2) * U, .82, cz);
  mesh(cyl(1.5, 1.7, .8, 40), mat('#ffc61a'), PED.x, .4, PED.z, grp); mesh(cyl(1.4, 1.4, .02, 40), mat('#fff'), PED.x, .81, PED.z, grp);
  const bata = mat('#c05a34'), batu = mat('#8d8a80'), emas = mat('#ffc61a');
  // candi bentar di atas lurusan start, kalau tidak menabrak bagian lintasan lain
  let gerbang = false;
  if (tr.seg[0].s1 > 1.4 && jarak(9.5, 6.4, -1, 2.2) > 7.5 && jarak(9.5, -6.4, -1, 2.2) > 7.5 && jarak(9.5, 6.4, tr.L - 1.5, tr.L + 1) > 7.5) {
    gerbang = true;
    for (const z of [1, -1]) {
      for (let i = 0; i < 7; i++) { const ww = 5.4 - i * .72; mesh(box(3.4 - i * .25, 1.9, ww), bata, 9.5, .95 + i * 1.9, z * (3.1 + ww / 2), grp); mesh(box(3.7 - i * .25, .3, ww + .35), batu, 9.5, 1.9 + i * 1.9, z * (3.1 + ww / 2 + .17), grp); }
      mesh(new T.ConeGeometry(.5, 1.6, 4), emas, 9.5, 14.4, z * 3.7, grp);
    }
  }
  const bebas = (x, z, r) => jarak(x, z) > r && Math.hypot(x - PED.x, z - PED.z) > 5 + r && !(gerbang && Math.abs(x - 9.5) < 3 + r && Math.abs(z) < 9.5 + r);
  // penjor di dua sisi panjang
  const bambu = mat('#d8c04a'), janur = mat('#ffe27a', { side: T.DoubleSide }), kain = mat('#fff');
  const penjor = (x, z, r) => {
    const g = new T.Group(), c = new T.CatmullRomCurve3([[0, 0, 0], [0, 9, 0], [.6, 15, 0], [3, 19, 0], [5.6, 18.4, 0]].map(a => new T.Vector3(...a)));
    mesh(new T.TubeGeometry(c, 24, .16, 6), bambu, 0, 0, 0, g);
    for (let i = 3; i < 15; i++) { const p = c.getPoint(i / 15); mesh(box(.08, 1.5, .5), i % 3 ? janur : kain, p.x + .2, p.y - .8, 0, g); }
    mesh(cyl(.5, .1, 2.6, 8), janur, 5.6, 16.9, 0, g); g.position.set(x, 0, z); g.rotation.y = r; grp.add(g);
  };
  for (let x = b.x0 * U - 4; x < b.x1 * U + 6; x += 21) { penjor(x, -b.y0 * U + 10.5, Math.PI / 2); penjor(x + 9, -b.y1 * U - 10.5, -Math.PI / 2); }
  // payung di sudut, penonton berbaris di sekeliling lintasan
  const xa = b.x0 * U, xb = b.x1 * U, za = -b.y1 * U, zb = -b.y0 * U, warnaP = ['#fff', '#e0401f', '#ffc61a', '#fff'];
  [[xa - 5, zb + 13], [xb + 5, zb + 13], [xb + 5, za - 13], [xa - 5, za - 13]].forEach(([x, z], n) => { if (!bebas(x, z, 5)) return;
    mesh(cyl(.14, .14, 7, 8), batu, x, 3.5, z, grp); mesh(new T.ConeGeometry(3.4, 1.7, 14), mat(warnaP[n]), x, 7.3, z, grp); mesh(cyl(3.42, 3.42, .5, 14, 1), emas, x, 6.35, z, grp); });
  const pts = [], baris = (x0, z0, x1, z1) => { const n = Math.floor(Math.hypot(x1 - x0, z1 - z0) / 1.35);
    for (let i = 0; i < n && pts.length < 420; i++) { const t = (i + .5) / n, x = x0 + (x1 - x0) * t + (rnd() - .5) * .5, z = z0 + (z1 - z0) * t + (rnd() - .5) * .5; if (rnd() < .86 && bebas(x, z, 3)) pts.push([x, z]); } };
  for (const o of [4, 5.4, 6.8]) { baris(xa - 2, zb + o, xb + 2, zb + o); baris(xa - 2, za - o, xb + 2, za - o); baris(xb + o, za, xb + o, zb); }
  penonton(pts.map(([x, z]) => [x, -.05, z]), 2.6, .95, grp, rnd);
  // gunung dan pohon kelapa di kejauhan
  for (const [x, z, r, hh, c] of [[95, -380, 190, 130, '#5d9aa0'], [-115, -390, 120, 60, '#74aeab'], [275, -340, 130, 58, '#74aeab']]) mesh(new T.ConeGeometry(r, hh, 28), mat(c), cx + x, hh / 2 - 4, cz + z, grp).castShadow = false;
  const batang = mat('#8a6a45'), daun = mat('#3f8f3c'), jauh = Math.max(w, h) / 2 + 80;
  for (let i = 0; i < 60; i++) { const a = rnd() * 6.3, q = jauh + rnd() * 90, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q;
    mesh(cyl(.35, .55, 12, 6), batang, x, 6, z, grp);
    for (let j = 0; j < 6; j++) mesh(new T.ConeGeometry(.9, 6.5, 4), daun, x + Math.cos(j * 1.05) * 2.6, 11.6, z + Math.sin(j * 1.05) * 2.6, grp).rotation.set(Math.sin(j * 1.05) * 1.9, 0, -Math.cos(j * 1.05) * 1.9); }
}
/* Arena dalam ruangan: lantai gelap, meja putar, tribun bertingkat di empat sisi, papan keliling. */
function buatArena(tr, grp) {
  const b = tr.bbox, x0 = b.x0 * U, x1 = b.x1 * U, z0 = -b.y1 * U, z1 = -b.y0 * U, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rnd = acakBenih(Math.round(tr.L * 1000));
  const diam = (g, m, x, y, z) => { const o = mesh(g, m, x, y, z, grp); o.castShadow = false; return o; };
  const t = aspal.clone(); t.needsUpdate = true; t.repeat.set(70, 70);
  lantai = diam(new T.PlaneGeometry(1100, 1100), bahanLantai(t, true, cx, cz, (x1 - x0) / 2, (z1 - z0) / 2), cx, -.06, cz); lantai.rotation.x = -Math.PI / 2;
  // meja putar untuk mobil di garasi
  PED.set(x0 - 9, .82, cz);
  mesh(cyl(1.62, 1.85, .66, 48), ph('#1a2026'), PED.x, .33, PED.z, grp); mesh(cyl(1.64, 1.64, .08, 48), mat('#ffc61a'), PED.x, .68, PED.z, grp); mesh(cyl(1.5, 1.5, .1, 48), mat('#5d6872'), PED.x, .76, PED.z, grp);
  // tribun: tiap baris satu undakan, kursi menghadap lintasan
  const D0 = 20, BARIS = 9, DALAM = 1.7, NAIKB = 1.05, undak = mat('#151a20'), kursi = [], orang = [];
  // sisi: [x awal, z awal, arah memanjang x, z, arah keluar x, z, panjang]
  const sisi = [[x0 - D0, z1 + D0, 1, 0, 0, 1, x1 - x0 + 2 * D0], [x1 + D0, z1 + D0, 0, -1, 1, 0, z1 - z0 + 2 * D0], [x1 + D0, z0 - D0, -1, 0, 0, -1, x1 - x0 + 2 * D0], [x0 - D0, z0 - D0, 0, 1, -1, 0, z1 - z0 + 2 * D0]];
  for (const [ox, oz, ax, az, nx, nz, len] of sisi) {
    const mx = ox + ax * len / 2, mz = oz + az * len / 2, sudut = Math.atan2(nx, nz);
    for (let r = 0; r < BARIS; r++) {
      const pj = len + 2 * r * DALAM, d = (r + .5) * DALAM, tg = NAIKB * (r + 1);
      diam(ax ? box(pj, tg, DALAM) : box(DALAM, tg, pj), undak, mx + nx * d, tg / 2 - .06, mz + nz * d);
      const n = Math.floor(pj / 1.28);
      for (let i = 0; i < n; i++) { const u = (i + .5 - n / 2) * 1.28; if (Math.abs(u % 16.64) < .7) continue;       // lorong tangga
        const k = [mx + ax * u + nx * d, tg - .06, mz + az * u + nz * d, sudut, Math.floor((u + 4000) / 16.64) % 2]; kursi.push(k); if (rnd() < .42) orang.push(k); }
    }
    const pn = spanduk.clone(); pn.needsUpdate = true; pn.repeat.set(Math.round(len / 18), 1);
    const sp = new T.Mesh(new T.PlaneGeometry(len, 1), terang({ map: pn })); sp.position.set(mx - nx * .03, .46, mz - nz * .03); sp.rotation.y = sudut + Math.PI; grp.add(sp);
    // dinding belakang dengan lampu memanjang
    const jauh = BARIS * DALAM + .6, pj = len + 2 * jauh;
    diam(ax ? box(pj, 16, 1.2) : box(1.2, 16, pj), mat('#0e1317'), mx + nx * jauh, 8, mz + nz * jauh);
    const lm = new T.Mesh(ax ? box(pj, .35, .1) : box(.1, .35, pj), terang({ color: '#ffe7ad' })); lm.position.set(mx + nx * (jauh - .7), 13.2, mz + nz * (jauh - .7)); grp.add(lm);
  }
  const o = new T.Object3D(), dudukan = new T.InstancedMesh(box(1.02, .14, .72), mat('#fff'), kursi.length), sandaran = new T.InstancedMesh(box(1.02, .78, .14), mat('#fff'), kursi.length);
  const warnaK = [new T.Color('#c9973f'), new T.Color('#1d7f8c')];
  kursi.forEach(([x, y, z, a, w], i) => {
    o.rotation.set(0, a, 0); o.position.set(x, y + .3, z); o.updateMatrix(); dudukan.setMatrixAt(i, o.matrix); dudukan.setColorAt(i, warnaK[w]);
    o.position.set(x + Math.sin(a) * .36, y + .66, z + Math.cos(a) * .36); o.updateMatrix(); sandaran.setMatrixAt(i, o.matrix); sandaran.setColorAt(i, warnaK[w]);
  });
  grp.add(dudukan, sandaran); penonton(orang.map(([x, y, z, a]) => [x - Math.sin(a) * .3, y, z - Math.cos(a) * .3]), 2, .62, grp, rnd);
}
/* Box start di atas lintasan. Tiga papan (satu per jalur) pada satu engsel di sisi belakang, terangkat setinggi pagar lintasan; mobil berdiri di atasnya
   dengan dinamo menyala dan hidung ditahan palang. Saat GO palang terangkat dan papan jatuh menjadi turunan pendek ke lantai lintasan.
   Di depannya gerbang dengan papan lampu. Rancangan sendiri; ukurannya dari BOX di data.js. */
function buatStart(tr, grp) {
  const p = tr.pos(1, START), g = new T.Group(), besi = pbr('#2a3138', .42, .7), emas = mat('#ffc61a'), pelat = pbr('#b9c4c9', .22, .35), gelap = pbr('#161b20', .5, .5);
  const Lp = BOX.panjang * 2 * U, H0 = Lp * Math.sin(BOX.sudut), xg = Lp / 2 + .22;              // panjang papan, tinggi engsel, letak gerbang
  g.position.set(p.x * U, tr.hr(1, START) * U, -p.y * U); g.rotation.y = p.a; grp.add(g);
  const eng = new T.Group(); eng.position.set(-Lp / 2, H0, 0); g.add(eng);                       // engsel: papan berputar turun di sumbu ini
  for (const z of [-1.2, 0, 1.2]) { mesh(box(Lp, .04, 1.07), pelat, Lp / 2, -.02, z, eng); mesh(box(.5, .012, .5), emas, Lp - .32, .004, z, eng).castShadow = false; }
  mesh(box(.1, .1, 3.9), besi, -Lp / 2, H0, 0, g);                                               // poros engsel
  mesh(box(.12, .62, 3.9), gelap, -Lp / 2 - .1, H0 + .31, 0, g);                                 // dinding belakang
  for (const z of [1, -1]) { mesh(box(Lp + .5, H0 + .75, .1), gelap, .05, (H0 + .75) / 2, z * 1.97, g); mesh(box(Lp + .5, .05, .12), emas, .05, H0 + .78, z * 1.97, g); }
  for (const z of [.6, -.6]) mesh(box(Lp * .8, .34, .04), gelap, -Lp * .1, H0 + .17, z, g);       // sekat antarjalur, di atas pagar lintasan
  for (const z of [1, -1]) mesh(box(.3, 3.1, .3), besi, xg, 1.55, z * 2.3, g);
  mesh(box(.3, .3, 4.9), besi, xg, 3.1, 0, g); mesh(box(.16, 1.56, 4.5), besi, xg, 2.2, 0, g);
  const tex = kanvas(512, 160, () => { }); tex.anisotropy = 4;
  const layar = new T.Mesh(new T.PlaneGeometry(4.4, 1.375), terang({ map: tex, fog: false })); layar.position.set(xg - .09, 2.2, 0); layar.rotation.y = -Math.PI / 2; g.add(layar);
  const palang = mesh(box(.06, .26, 3.7), emas, Lp / 2 - .12, H0 + .2, 0, g); palang.castShadow = false;
  return { tex, palang, eng, y0: H0 + .2, sudut: 0, kunci: '' };
}
/* Tulisan di papan gerbang. lampu: −1 tanpa lampu, 0 sampai 3 lampu merah menyala, 4 semua hijau. */
function papan(teks, warna, lampu = -1) {
  if (!gerb) return;
  const key = teks + warna + lampu; if (key == gerb.kunci) return; gerb.kunci = key;
  const g = gerb.tex.image.getContext('2d');
  g.fillStyle = '#05080a'; g.fillRect(0, 0, 512, 160); g.fillStyle = '#11171c'; g.fillRect(0, 0, 512, 44);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffc61a'; g.font = '600 27px Kanit,sans-serif';
  [3, 2, 1].forEach((n, i) => g.fillText('JALUR ' + n, 256 + (i - 1) * 134, 23));
  g.font = 'italic 800 88px Kanit,sans-serif'; const lbr = g.measureText(teks).width, maks = lampu < 0 ? 470 : 330;      // teks panjang (nama game) dikecilkan supaya muat di papan
  if (lbr > maks) g.font = `italic 800 ${Math.floor(88 * maks / lbr)}px Kanit,sans-serif`;
  g.fillStyle = warna; g.fillText(teks, lampu < 0 ? 256 : 190, 106);
  if (lampu >= 0) for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(378 + i * 46, 104, 17, 0, 7); g.fillStyle = lampu == 4 ? '#3fe06a' : i < lampu ? '#ff3b1f' : '#232b31'; g.fill(); }
  gerb.tex.needsUpdate = true;
}
function dunia(tr) {
  if (dn) drop(dn);
  dn = new T.Group(); scene.add(dn);
  buatJalur(tr, dn); (tema == 'arena' ? buatArena : buatSuasana)(tr, dn); gerb = buatStart(tr, dn);
}

/* ---------- Komponen mobil. Dipakai untuk mobil 3D dan untuk gambar kartu. ---------- */
const bahan = () => ({
  st: pbr('#d9dfe3', .3, 1), al: pbr('#bcc6cd', .26, 1), br: pbr('#dcae52', .3, 1), gold: pbr('#f3b61b', .3, 1),   // baja, aluminium, kuningan, aluminium anodis emas
  mr: pbr('#e3262e', .32, 1), bi: pbr('#1c76e8', .32, 1), bm: pbr('#2fb4ea', .3, 1), un: pbr('#8d57d8', .32, 1),   // aluminium anodis merah, biru, biru muda, ungu
  frp: pbr('#16181b', .6), blk: pbr('#1a1b1d', .78), wh: pbr('#f0f0ea', .42), abs: pbr('#2f363c', .5), pv: pbr('#dfe3e6', .45),   // FRP, karet, plastik putih, plastik sasis, PVC
  cf: new T.MeshPhysicalMaterial({ color: '#fff', map: KARBON, roughness: .5, metalness: .15, clearcoat: 1, clearcoatRoughness: .12 }),
  lm: new T.MeshPhysicalMaterial({ color: '#ff4a3d', map: KARBON, roughness: .42, metalness: .35, clearcoat: 1, clearcoatRoughness: .1 }) });   // karbon berlapis bening
const lathe = (p, n = 28) => new T.LatheGeometry(p.map(a => new T.Vector2(...a)), n);
const jalur = (pts, lubang = []) => { const s = new T.Shape(); pts.forEach((q, i) => i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1]));
  for (const [x, z, r] of lubang) { const h = new T.Path(); h.absarc(x, z, r, 0, 6.2832, true); s.holes.push(h); } return s; };
/* plat tipis dari bentuk tampak atas [x, z]; tepinya ditumpulkan supaya menangkap cahaya */
const platGeo = (s, t, tumpul = .004) => { const e = new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: tumpul > 0, bevelThickness: tumpul, bevelSize: tumpul, bevelSegments: 1, curveSegments: 8 }); e.rotateX(-Math.PI / 2); return e; };
/* ban: penampang diputar; q = perbandingan jari-jari velg terhadap jari-jari roda */
const banGeo = (() => { const memo = {}; return q => { const k = q.toFixed(2); return memo[k] || (memo[k] = lathe([[q, -.44], [q + (1 - q) * .7, -.5], [.97, -.42], [1, -.3], [1, .3], [.97, .42], [q + (1 - q) * .7, .5], [q, .44]], 36)); }; })();
/* muka velg: cakram dengan lubang sesuai modelnya */
const VELG_GEO = (() => {
  const cakram = lub => { const s = new T.Shape(); s.absarc(0, 0, 1, 0, 6.2832, false); lub(s);
    const g = new T.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelThickness: .04, bevelSize: .03, bevelSegments: 1, curveSegments: 18 }); g.translate(0, 0, -.05); return g; };
  const juring = (s, n, celah, r0, r1) => { for (let i = 0; i < n; i++) { const a0 = i * 6.2832 / n + celah, a1 = (i + 1) * 6.2832 / n - celah, h = new T.Path(); h.absarc(0, 0, r1, a0, a1, false); h.absarc(0, 0, r0, a1, a0, true); s.holes.push(h); } };
  return { n3: cakram(s => juring(s, 3, .2, .3, .84)), mercy: cakram(s => juring(s, 3, .26, .3, .84)), fin: cakram(s => juring(s, 12, .11, .34, .82)), ysp: cakram(s => juring(s, 6, .16, .3, .84)), dish: cakram(() => { }),
    jari5: cakram(s => juring(s, 5, .22, .38, .8)), jari12: cakram(s => juring(s, 12, .11, .34, .82)), polos: cakram(() => { }),
    lubang6: cakram(s => { for (let i = 0; i < 6; i++) { const h = new T.Path(); h.absarc(Math.cos(i * 1.0472) * .58, Math.sin(i * 1.0472) * .58, .17, 0, 6.2832, true); s.holes.push(h); } }) };
})();
/* roller, sumbu tegak, titik nol di dasar; trim = berapa mm diameternya dikecilkan.
   rupa: al aluminium ringless, alp aluminium ring plastik, alk aluminium ring karet, pl plastik, plk plastik dengan karet, lf plastik low friction, tf teflon.
   Roller naga (tingkat 2): tingkat bawah sebesar diameternya, tingkat atas 1 mm lebih kecil; karetnya ada di tingkat atas. */
function rolPart(k, m, p, trim = 0, trim2 = 0, bd = null) {
  const R = ROL[k], q = (R[1] - trim) / 200, H = .05, rupa = R[6], naga = R[5] == 2;
  const lfW = pbr(R[1] > 17 ? '#7a3fc4' : '#f08a3c', .4), plW = pbr(naga ? '#1d1f22' : '#e9e9e2', .45), tfW = pbr('#f4f4ee', .3);
  const nium = bd || m.gold, badan = rupa[0] == 'a' ? nium : rupa == 'lf' ? lfW : rupa == 'tf' ? tfW : plW;
  const ring = (y, r, luar, dalam, bearing) => {
    const w = r * .78;
    mesh(lathe([[w, -H / 2], [r * .97, -H / 2], [r, -H / 4], [r, H / 4], [r * .97, H / 2], [w, H / 2], [w, -H / 2]]), luar, 0, y, 0, p);
    mesh(cyl(w, w, H * .55, 24), dalam, 0, y, 0, p); mesh(cyl(Math.min(.03, r * .36), Math.min(.03, r * .36), H * .8, 18), bearing ? m.st : m.br, 0, y, 0, p);
    if (r > .05) for (let i = 0; i < 5; i++) mesh(cyl(r * .1, r * .1, H * .6, 8), m.blk, Math.cos(i * 1.257) * r * .57, y + .001, Math.sin(i * 1.257) * r * .57, p);
  };
  const karet = rupa == 'alk' || rupa == 'plk', bearing = rupa != 'pl' && rupa != 'plk' && rupa != 'lf';
  if (naga) {
    ring(H / 2, q, badan, badan, bearing); ring(H / 2 + .15, (R[1] - 1 - trim2) / 200, karet ? m.blk : badan, badan, bearing);
    mesh(cyl(Math.min(.04, q * .6), Math.min(.04, q * .6), .1, 14), badan, 0, H / 2 + .075, 0, p); return H + .15;
  }
  ring(H / 2, q, rupa == 'alp' ? m.wh : rupa == 'alk' ? m.blk : badan, rupa == 'alp' ? nium : rupa == 'alk' ? m.al : badan, bearing); return H;
}
/* pemberat damper, titik nol di dasar; melintang = batang kotak dipasang melintang mobil */
function dampPart(k, m, p, melintang) {
  const c = (a, h, y = 0) => mesh(cyl(a, a, h, 24), m.br, 0, y + h / 2, 0, p);
  if (k == 'slim') { c(.045, .1); return .1; }
  if (k == 'koin') { c(.07, .022); c(.07, .022, .026); return .048; }
  if (k == 'burger') { c(.082, .025); c(.07, .02, .025); c(.082, .025, .045); return .07; }
  if (k == 'galon') { c(.078, .15); c(.05, .03, .15); return .18; }
  if (k == 'set') { dampPart('mangkuk', m, p); const o = new T.Group(); o.position.y = .08; p.add(o); dampPart('panjang', m, o); return .22; }
  if (k == 'pendek') { c(.06, .06); c(.066, .012, .02); return .06; }
  if (k == 'panjang') { c(.066, .14); c(.073, .014, .02); c(.073, .014, .1); return .14; }
  if (k == 'mangkuk') { mesh(lathe([[0, 0], [.05, 0], [.095, .05], [.095, .075], [.075, .075], [.055, .045], [0, .045]]), Object.assign(m.br.clone(), { side: T.DoubleSide }), 0, 0, 0, p); return .075; }
  if (k == 'kotak') { const w = .06; mesh(box(melintang ? w : .32, w, melintang ? .32 : w), m.br, 0, w / 2, 0, p); return w; }
  return 0;
}
/* Bumper sasis, plat berlapis, dan sekrupnya, dari data lubang di plat.js. X mengubah mm dari garis pasang ke koordinat gambar. */
const XU = (depan, x) => depan ? .8 + x / 100 : -.83 - x / 100;
const setangkup = p => [...p, ...p.filter(q => q[1] > 0).map(q => [q[0], -q[1]]).reverse()];
const gariskan = (depan, p) => p.map(([x, z]) => [XU(depan, x), z / 100]);
const lubangGbr = (depan, ls) => ls.flatMap(h => (h.z ? [1, -1] : [1]).map(t => [XU(depan, h.x), t * h.z / 100, .011]));
function platMesh(o, depan, m, p, y = 0) {
  const P = PLAT[o.id], mt = bahanPlat(o.bh, m), geser = P.p.map(([x, z]) => [x + o.x, z]), ls = lubangPlat(o);
  if (P.potong) for (const t of [1, -1]) mesh(platGeo(jalur(gariskan(depan, geser).map(([x, z]) => [x, z * t]), ls.map(h => [XU(depan, h.x), t * h.z / 100, .011])), .015, .003), mt, 0, y, 0, p);
  else mesh(platGeo(jalur(gariskan(depan, setangkup(geser)), lubangGbr(depan, ls)), .015, .003), mt, 0, y, 0, p);
}
/* hasil: tinggi permukaan bumper; plat ke-i ada di atasnya, masing-masing setebal LAPIS */
const LAPIS = .022;
function bumperMesh(cf, depan, m, p, y, dk) {
  const u = ujung(cf, depan), S = SASIS[cf.sasis], ada = u.lapis.length > 0, t = .045, ls = lubangSasis(cf, depan, ada), w = Math.max(...S[12]) + 3.5, kuat = S[14];
  const bentuk = depan ? [[-16, 0], [-16, 15], [-9, 24], [kuat < .95 ? -3.5 : -7, 38], [-4, w], [3.5, w], [5, kuat < .95 ? 30 : 34], [5, 0]]
    : ada ? [[-13, 0], [-13, 19], [-4, 19], [4, 12], [4, 0]] : [[-13, 0], [-13, 19], [-4, 21], [-3, w], [5, w], [6, 18], [6, 0]];
  mesh(platGeo(jalur(gariskan(depan, setangkup(bentuk)), lubangGbr(depan, ls)), t, .004), dk, 0, y - t, 0, p);
  for (const z of depan ? [.2, -.2] : [.1, -.1]) mesh(box(.1, .05, .025), dk, XU(depan, -11), y + .01, z, p);     // rusuk penguat
  u.lapis.forEach((o, i) => platMesh(o, depan, m, p, y + i * LAPIS));
  for (const h of u.sekrup) for (const q of h.z ? [1, -1] : [1]) { const s = mesh(cyl(.021, .021, .014, 10), m.st, XU(depan, h.x), y + (h.src + 1) * LAPIS + .004, q * h.z / 100, p); s.castShadow = false; }
  return u;
}
const bahanPlat = (k, m) => k == 'karbon' || k == 'hg' || k == 'jcup' || k == 'persegi' || k == 'rrs' ? m.cf : k == 'lame' ? m.lm : k == 'ar' ? m.abs : m.frp;
const spPart = (mm, m, p) => { if (mm) mesh(cyl(.032, .032, mm / 100, 18), m.al, 0, mm / 200, 0, p); return mm / 100; };
const sekrup = (h, m, p, cap) => { mesh(cyl(.016, .016, h, 10), m.st, 0, h / 2, 0, p); cap ? mesh(new T.SphereGeometry(.034, 14, 10), cap, 0, h, 0, p) : mesh(cyl(.034, .034, .03, 6), m.st, 0, h, 0, p); };
/* roda: ban (kalau ada), laras velg, muka velg, naf. z = sisi luar (+1 atau −1), kom = jenis ban, wv = warna velg. */
function wheelPart(r, m, p, z = 1, kom = 'karet', wv = '#f0f0ea', velg = 'sp5', balik = 0, vt = 0, putih = 0) {
  const V = VELG[velg] || VELG.sp5, cf = V[6] == 'cf', warna = cf ? '#202326' : wv, putar = o => { o.rotation.x = Math.PI / 2; return o; }, bv = pbr(warna, cf ? .35 : .42, cf ? .2 : 0);
  const rv = Math.min(r * .93, (V[3] - vt) / 200), w = V[2] / 100, zm = z * (balik ? -1 : 1), geo = VELG_GEO[velg] || VELG_GEO.jari5;   // velg terbalik: mukanya menghadap ke dalam
  putar(mesh(banGeo(rv / r), pbr(putih ? '#ecebe4' : KOMPON[kom][4], putih ? .8 : .9, 0, { side: T.DoubleSide }), 0, 0, 0, p)).scale.set(r, w * 1.25, r);       // lebar ban sedikit di atas lebar pelek (dulu dua kalinya, sampai menembus rel sasis)
  putar(mesh(new T.CylinderGeometry(rv, rv, w * 1.12, 28, 1, true), pbr(warna, .5, 0, { side: T.DoubleSide }), 0, 0, 0, p));
  if (!balik) putar(mesh(cyl(rv * .97, rv * .97, .012, 24), pbr('#2a2f33', .6), 0, 0, -zm * .02, p));   // velg terbalik: jari-jarinya terlihat jauh di dalam, seperti di mobil asli
  mesh(geo, bv, 0, 0, zm * w * .36, p).scale.set(rv * 1.01, rv * 1.01, .22);
  putar(mesh(cyl(rv * .32, rv * .42, .07, 18), bv, 0, 0, zm * .05, p)); putar(mesh(cyl(.017, .017, .03, 6), m.st, 0, 0, z * (w * .5 + .012), p));
}
function motorPart(k, m, p) {
  const e = pbr(MOTOR[k][7], .42, .1), x = (g, mt, px) => { const o = mesh(g, mt, px, 0, 0, p); o.rotation.z = Math.PI / 2; return o; };
  x(cyl(.1, .1, .2, 28), m.al, 0).scale.z = .76; x(cyl(.102, .102, .09, 28), e, .02).scale.z = .76; x(cyl(.1, .1, .06, 28), e, -.13).scale.z = .76;
  x(cyl(.035, .035, .03, 16), m.st, .11); x(cyl(.011, .011, .14, 8), m.st, .17); x(cyl(.034, .034, .05, 8), m.br, .2);
  for (const z of [1, -1]) mesh(box(.05, .012, .03), m.br, -.18, 0, z * .04, p);
}
function gearPart(n, m, p) {
  const roda = (q, t, col, x) => {
    const s = new T.Shape(), bh = pbr(col, .48);
    for (let i = 0; i < t * 4; i++) { const a = i / (t * 4) * 6.2832, rr = i % 4 < 2 ? q : q * .86; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr, Math.sin(a) * rr); }
    const h = new T.Path(); h.absarc(0, 0, q * .14, 0, 6.3); s.holes.push(h);
    mesh(new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }), bh, x, 0, 0, p); mesh(cyl(q * .45, q * .45, .07, 20), bh, x, 0, .03, p).rotation.x = Math.PI / 2;
  };
  const col = { 5: ['#58b7e6', '#f0ede2'], 4.2: ['#8a4fc0', '#f0ede2'], 4: ['#2f74d0', '#f4d21f'], 3.7: ['#e8e8e2', '#d8281c'], 3.5: ['#1f9a4a', '#8fd0ee'] }[n];
  const a = .075 * (4.2 / n) ** 1.6, b = .15 * (n / 4.2) ** .6;
  roda(a, 12, col[0], -(a + b) * .5 - (b - a) / 2 + .02); roda(b, 24, col[1], (a + b) * .5 - (b - a) / 2 + .02);
}
function akiPart(k, m, p, pisah = .078) {
  for (const z of [1, -1]) { const o = new T.Group(); o.position.z = z * pisah; o.rotation.z = Math.PI / 2; p.add(o);
    mesh(cyl(.07, .07, .46, 24), pbr(AKI[k][3], .32, .35), 0, 0, 0, o); mesh(cyl(.071, .071, .08, 24), pbr(k == 'nimh' ? '#f3f3ee' : '#17181a', .35, .2), 0, .14, 0, o);
    mesh(cyl(.025, .025, .03, 12), m.st, 0, z * .245, 0, o); mesh(cyl(.066, .066, .012, 24), m.st, 0, -z * .236, 0, o); }
}
/* bodi = penampang yang ditarik dari hidung ke ekor: [x, setengah lebar, bawah, atas]. e kecil = penampang lebih kotak. */
function loft(st, mt, p, paint, ek = .62) {
  const n = 16, v = [], c = [], ix = [], W = new T.Color('#fff'), C = new T.Color(paint ? paint.c : '#fff');
  st.forEach(([x, w, lo, hi]) => { for (let j = 0; j <= n; j++) { const a = Math.PI * j / n, q = Math.cos(a), e = Math.sin(a);
    v.push(x, lo + (hi - lo) * e ** ek, Math.sign(q) * Math.abs(q) ** ek * w); const k = paint && paint.s && Math.abs(j - n / 2) <= 1 ? W : C; c.push(k.r, k.g, k.b); } });
  for (let i = 0; i < st.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
  if (paint) { mt = mt.clone(); mt.color.set('#fff'); mt.vertexColors = true; }
  mt.side = T.DoubleSide; return mesh(g, mt, 0, 0, 0, p);
}
const nomor = (() => { const m = {}; return n => { if (m[n]) return m[n]; const t = kanvas(128, 64, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#1d2b2a'; g.font = 'italic 800 50px Kanit,sans-serif'; g.textAlign = 'center'; g.fillText(n, 64, 50); });
  t.center.set(.5, .5); t.rotation = -Math.PI / 2; return m[n] = t; }; })();
/* plat nomor menghadap ke atas */
const platNomor = (n, b, w, d, x, y, z, p) => mesh(box(w, .014, d), [b, b, pbr('#fff', .45, 0, { map: nomor(n) }), b, b, b], x, y, z, p);

/* Tiga bodi rancangan sendiri. r = jari-jari ban, h = tinggi lantai sasis; semuanya tidak mengubah hitungan fisika. */
function bodiPart(k, color, r, h, g) {
  const b = cat(color), b0 = h + .05, t = r * 2, P = { c: color, s: true }, polos = { c: color };
  const kaca = () => new T.MeshPhysicalMaterial({ color: '#0b1a20', roughness: .06, metalness: .3, clearcoat: 1, clearcoatRoughness: .03 }), gelap = pbr('#262c31', .45, .6);
  const spatbor = (x, z, lebar, ek) => { const q = new T.Group(); q.position.z = z; g.add(q); const l = .17;
    loft([[x + l, .01, t - .03, t - .01], [x + l * .6, lebar * .8, t - .02, t + .045], [x, lebar, t - .01, t + .075], [x - l * .6, lebar * .8, t - .01, t + .06], [x - l, .01, t, t + .02]], cat(color), q, polos, ek); };
  if (k == 'sirip') {                            // badan jet: hidung runcing, kanopi di depan, sayap delta, sirip ganda
    loft([[.82, .015, b0 + .05, b0 + .07], [.72, .05, b0 + .02, b0 + .1], [.52, .09, b0, b0 + .16], [.28, .12, b0 - .01, b0 + .21], [.02, .14, b0 - .02, b0 + .25], [-.24, .14, b0 - .02, b0 + .25], [-.48, .12, b0 - .01, b0 + .22], [-.66, .08, b0 + .02, b0 + .18], [-.74, .03, b0 + .07, b0 + .14]], b, g, P);
    loft([[.44, .02, b0 + .13, b0 + .16], [.33, .07, b0 + .12, b0 + .25], [.17, .085, b0 + .13, b0 + .31], [0, .075, b0 + .14, b0 + .3], [-.15, .02, b0 + .17, b0 + .24]], kaca(), g);
    for (const z of [1, -1]) {
      const sy = mesh(platGeo(jalur([[.14, .11], [-.58, .11], [-.58, .47], [-.42, .47]]), .016, .003), b, 0, t + .014, 0, g); sy.scale.z = z;
      const e = new T.ExtrudeGeometry(jalur([[-.42, 0], [-.7, 0], [-.77, .21], [-.63, .21]]), { depth: .014, bevelEnabled: false });
      const sr = mesh(e, b, 0, b0 + .16, z * .1 - .007, g); sr.rotation.x = z * .32;
      mesh(box(.15, .012, .11), b, .56, b0 + .075, z * .14, g).rotation.y = z * -.25;
      const pd = new T.Group(); pd.position.z = z * .17; g.add(pd);
      loft([[-.02, .01, b0 + .03, b0 + .06], [-.1, .05, b0, b0 + .12], [-.3, .06, b0, b0 + .13], [-.46, .02, b0 + .03, b0 + .1]], cat(color), pd, polos);
      mesh(cyl(.035, .045, .07, 14), gelap, -.75, b0 + .115, z * .05, g).rotation.z = Math.PI / 2;
    }
    platNomor(7, b, .17, .2, -.3, b0 + .258, 0, g);
  } else if (k == 'bak') {                       // pikap: kap, kabin, bak terbuka, palang gulung
    const K = .3;
    loft([[.8, .13, b0 + .02, b0 + .11], [.74, .16, b0, b0 + .14], [.34, .17, b0, b0 + .17]], b, g, P, K);
    loft([[.36, .165, b0, b0 + .17], [.2, .165, b0, b0 + .33], [-.1, .165, b0, b0 + .34], [-.16, .165, b0, b0 + .19]], b, g, P, K);
    loft([[-.14, .17, b0, b0 + .19], [-.72, .17, b0, b0 + .19]], b, g, polos, K);
    mesh(box(.02, .085, .25), gelap, .8, b0 + .065, 0, g); mesh(box(.02, .19, .335), b, -.72, b0 + .095, 0, g);                    // kisi depan, pintu bak
    mesh(box(.5, .012, .27), pbr('#15181b', .8), -.44, b0 + .192, 0, g);                                                             // lantai bak
    mesh(box(.2, .012, .28), kaca(), .283, b0 + .262, 0, g).rotation.z = -Math.PI / 4;                                             // kaca depan
    mesh(box(.012, .09, .28), kaca(), -.135, b0 + .27, 0, g);                                                                      // kaca belakang
    for (const z of [1, -1]) {
      mesh(box(.24, .09, .012), kaca(), .05, b0 + .255, z * .166, g);
      mesh(box(.03, .17, .03), gelap, -.22, b0 + .27, z * .14, g); mesh(box(.03, .03, .03), pbr('#ffe9a8', .3, 0, { emissive: '#ffcf5a', emissiveIntensity: .8 }), .805, b0 + .08, z * .1, g);
      for (const x of [.42, -.4]) spatbor(x, z * .33, .1, .45);
    }
    mesh(box(.03, .03, .31), gelap, -.22, b0 + .355, 0, g);
    platNomor(5, b, .2, .2, .56, b0 + .163, 0, g);
  } else {                                       // taji: baji balap rendah dengan sayap belakang
    loft([[.8, .03, b0 + .02, b0 + .05], [.76, .07, b0, b0 + .08], [.6, .1, b0 - .01, b0 + .12], [.42, .12, b0 - .01, b0 + .16], [.22, .15, b0 - .02, b0 + .21], [.02, .17, b0 - .02, b0 + .25], [-.2, .17, b0 - .02, b0 + .25], [-.42, .14, b0 - .01, b0 + .21], [-.62, .1, b0 + .01, b0 + .17], [-.7, .03, b0 + .05, b0 + .13]], b, g, P);
    for (const z of [1, -1]) {
      const p = new T.Group(); p.position.z = z * .2; g.add(p);
      loft([[.22, .01, b0 + .02, b0 + .05], [.16, .07, b0 - .01, b0 + .11], [0, .1, b0 - .02, b0 + .15], [-.16, .09, b0 - .01, b0 + .14], [-.22, .02, b0 + .03, b0 + .09]], cat(color), p, polos);
      for (const x of [.42, -.4]) spatbor(x, z * .24, .075);
      mesh(box(.17, .17, .018), b, -.68, b0 + .24, z * .2, g).rotation.z = .25; mesh(box(.05, .16, .02), gelap, -.6, b0 + .18, z * .1, g);
    }
    loft([[.2, .02, b0 + .17, b0 + .2], [.1, .08, b0 + .15, b0 + .27], [-.04, .1, b0 + .15, b0 + .33], [-.18, .09, b0 + .15, b0 + .32], [-.32, .02, b0 + .17, b0 + .24]], kaca(), g);
    platNomor(4, b, .2, .44, -.68, b0 + .3, 0, g).rotation.z = .18;
  }
}

/* Mobil utuh. Proporsi mengikuti foto acuan mini 4WD; panjang 165 mm, lebar di roller sampai 105 mm.
   bodi = false: bodi dilepas supaya motor, gir, dan baterai terlihat. */
// sayap samping tiap sasis: [lebar dari tengah (mm), panjang (mm)]. Bentuk sasis disederhanakan.
const SAYAP = { s1: [30, 24], s2: [32, 32], sx: [35, 44], sxx: [36, 50], tz: [31, 38], tzx: [32, 42], vs: [31, 28], vz: [30, 34], ar: [37, 50], sfm: [31, 34], fma: [35, 46], ms: [35, 38], ma: [38, 50], me: [35, 44] };
const LANTAI_GEO = platGeo(jalur([[.63, .13], [.56, .18], [.36, .255], [-.3, .255], [-.5, .2], [-.66, .13], [-.66, -.13], [-.5, -.2], [-.3, -.255], [.36, -.255], [.56, -.18], [.63, -.13]]), .05, .008);
function carMesh(color, cf, bodi = true) {
  const SS = SASIS[cf.sasis], wb = SS[3] / 100, aD = .01 + wb / 2, aB = .01 - wb / 2, ky = wb / .8, tr_ = (X, t) => t + 2 * cf['jrk' + X] - (cf['balik' + X] ? 2 * VELG[cf['velg' + X]][5] : 0), zD = .37 + (tr_('D', SS[4]) - 64) / 200, zB = .37 + (tr_('B', SS[5]) - 64) / 200, pro = PRO(cf), bl = SS[8] == 'D' ? -1 : 1, mx = x => .01 + (x - .01) * bl;   // as depan dan belakang; bl membalik letak mesin untuk motor depan
  const m = bahan(), g = new T.Group(), s = new T.Group(), poros = new T.Group(), rD = (cf.banD - cf.vtD - cf.potD) / 200, rB = (cf.banB - cf.vtB - cf.potB) / 200, r = (rD + rB) / 2, h = r * .82, dia = r * 200, tahap = cf.tahap || 9;   // tahap lebih kecil dari 9: hanya sasis, roda, dan mesin (gambar kartu sasis)
  // roda depan dan belakang yang berbeda ukuran memiringkan sasis: seluruh isinya diputar di titik tengah antara kedua as
  poros.position.set(.01, r, 0); poros.rotation.z = Math.atan((rD - rB) / wb); s.position.set(-.01, -r, 0); poros.add(s); g.add(poros);
  const dk = pbr(cf.warnaSasis, .5), gf = new T.Group(), gb = new T.Group(); gf.position.x = aD + REF(cf, true) / 100 - .8; gb.position.x = aB - REF(cf, false) / 100 + .83; s.add(gf, gb);
  const sumbuZ = (geo, mt, x, y, z) => { const o = mesh(geo, mt, x, y, z, s); o.rotation.x = Math.PI / 2; return o; };
  // sasis: lantai, rel samping, sekat baterai, rumah gir depan, dudukan motor, penjepit baterai
  mesh(LANTAI_GEO, dk, -.02, h - .07, 0, s).scale.x = ky;
  { const [w, p] = SAYAP[cf.sasis], a = p / 200, b = w / 100;
    for (const z of [1, -1]) { mesh(platGeo(jalur([[a, .24], [a * .8, b], [-a * .8, b], [-a, .24]].map(([x, y]) => [x, y * z]), p > 40 ? [[a * .45, z * (b - .045), .016], [-a * .45, z * (b - .045), .016], [0, z * (b - .045), .016]] : [[0, z * (b - .03), .011]]), .03, .004), dk, .01, h - .045, 0, s);
      if (cf.sasis == 'ar' || cf.sasis == 'ma' || cf.sasis == 'sxx') mesh(box(p / 100 * .75, .05, .02), dk, .01, h, z * (b - .01), s); }
    if (cf.sasis == 'ms') for (const x of [.3, -.28]) mesh(box(.02, .17, .5), pbr('#0c0d0e', .7), x, h + .02, 0, s); }                 // MS: sambungan tiga bagian
  for (const z of [1, -1]) { mesh(box(1.04, .13, .035), dk, -.01, h + .02, z * .245, s); mesh(box(.3, .03, .12), dk, .01, h - .035, z * .3, s); }
  for (const x of pro ? [.27, -.25] : [.345, -.165]) mesh(box(.03, .16, .46), dk, mx(x), h + .035, 0, s);
  if (cf.sasis == 'fma') { const A = pbr('#ee5a12', .7); mesh(box(.3, .17, .42), A, mx(.44), h + .04, 0, s); mesh(box(.1, .05, .12), pbr('#16181b', .6), mx(.44), h + .13, .02, s); }   // FM-A: rumah saklar dan tutup gir belakang (part A)
  else mesh(box(.2, .15, .3), dk, mx(.49), h + .03, 0, s);
  mesh(pro ? box(.2, .15, .3) : box(.3, .06, .5), dk, pro ? -.47 : mx(-.33), pro ? h + .03 : h - .01, 0, s); mesh(box(.07, .02, pro ? .5 : .34), dk, mx(.09), h + .155, 0, s);
  // baterai membujur di tengah, motor melintang di belakang, gir di sisi kanan, as penggerak ke depan
  if (tahap >= 3) {
  const ak = new T.Group(); ak.position.set(pro ? .01 : mx(.09), h + .075, 0); s.add(ak); akiPart(cf.aki, m, ak, pro ? .185 : .078);
  for (const x of pro ? [.255, -.235] : [.33, -.15]) for (const z of pro ? [.185, -.185] : [.078, -.078]) mesh(box(.012, .09, .07), m.br, mx(x), h + .075, z, s);
  const mo = new T.Group(); if (pro) { mo.position.set(.01, h + .1, 0); mesh(cyl(.011, .011, .5, 8), m.st, .01, h + .1, 0, s).rotation.z = Math.PI / 2; } else { mo.position.set(mx(-.3), h + .115, .03); mo.rotation.y = Math.PI / 2; } s.add(mo); motorPart(cf.motor, m, mo);
  const gr = new T.Group(); gr.position.set(mx(-.33), r + .03, -.27); gr.scale.setScalar(.78); s.add(gr); gearPart(GIR.includes(cf.gir) ? cf.gir : 4, m, gr);
  if (!pro) mesh(cyl(.012, .012, wb + .04, 8), m.st, .01, h + .172, .1, s).rotation.z = Math.PI / 2;        // poros penggerak; sasis PRO tidak memakainya
  }
  if (tahap >= 2) { const jingga = pbr('#f08a3c', .45), krem = pbr('#e9d9a0', .45);
  for (const x of [aD, aB]) { sumbuZ(cyl(.013, .013, .76, 8), m.st, x, r, 0); sumbuZ(cyl(.05, .036, .036, 14), jingga, x, pro ? h + .1 : h + .172, pro ? .03 : .1); sumbuZ(cyl(.07, .07, .035, 16), krem, x, r, .12); } }
  // stay depan (undergard, stik) dan akar belakang
  const cs = { ...cf, susD: tahap >= 4 ? cf.susD : '', susB: tahap >= 6 ? cf.susB : '' };
  const yD = h - .02, yB = tahap >= 6 ? h + .12 + cf.spA / 100 : h + .06, uD = bumperMesh(cs, true, m, gf, yD, dk), uB = bumperMesh(cs, false, m, gb, yB, dk), tD = uD.lapis.length * LAPIS;
  if (tahap >= 4) {
    const yu = yD - .045 - cf.spU / 100 - .018;
    mesh(platGeo(jalur(gariskan(true, setangkup([[-12, 0], [-12, 14], [-3, 20], [-2, 33], [4, 33], [5, 14], [5, 0]])), lubangGbr(true, [L(0, 27), L(-6, 8)])), .015, .003), bahanPlat(cf.supD, m), 0, yu, 0, gf);
    for (const z of [1, -1]) mesh(cyl(.025, .025, cf.spU / 100 + .01, 12), m.al, XU(true, 0), yu + .018 + cf.spU / 200, z * .27, gf);
    if (cf.aero == 'pakai') { const o = mesh(box(.016, .14, .44), cat(color), XU(true, 6), yD + tD + .06, 0, gf); o.rotation.z = Math.PI / 4; }
  }
  if (tahap >= 6) for (const z of [1, -1]) { mesh(cyl(.028, .028, cf.spA / 100, 12), m.al, XU(false, 0), yB - .045 - cf.spA / 200, z * .06, gb); mesh(box(.12, .1, .03), dk, XU(false, -7), h + .03, z * .13, gb); }
  const xSt = (cf.lubSt - 2) * 4, xBk = BRK_X + (cf.ekor == 'pendek' ? -5 : 0), yk = yB - .055 - cf.spA / 100;
  if (tahap >= 6) {                              // brake stay dengan lubang pemberat, plat Super X di bawahnya, stik HG di atas akar
    /* Brake stay (breakpad) seperti di foto akar pemain: plat lebar yang menggantung di belakang-bawah stik roller. Pemberat belakang berdiri di atasnya,
       tepat di belakang stik, jadi bebas naik turun. Bentuknya menurut jenisnya: persegi (plat multi), berbahu (brake stay HG dan FRP), atau lebih sempit (plastik AR). */
    { const xf = xBk - 10, xe = xBk + BRK_TEPI, xd = xBk + BRK_GESER;
      const bt = cf.brk == 'persegi' ? [[xf + 2, 0], [xf + 2, 29.5], [xf + 3.5, 31], [xe - 1.5, 31], [xe, 29.5], [xe, 0]]
        : cf.brk == 'ar' ? [[xf, 0], [xf, 22], [xf + 4, 30], [xd, 31.5], [xe, 25], [xe, 0]] : [[xf, 0], [xf, 24], [xf + 3, 31], [xd - 3, 34], [xd + 3, 33.5], [xe, 28], [xe, 0]];
      const lb = [...Object.values(LUB_BK).map(a => L(xd, a[1])), ...(cf.brk == 'persegi' ? [L(xe - 2.5, 12), L(xe - 2.5, 22), L(xf + 5, 20), L(xf + 5, 26.5)] : [L(xe - 3, 13.5), L(xf + 4, 18)])];
      mesh(platGeo(jalur(gariskan(false, setangkup(bt)), lubangGbr(false, lb)), .015, .003), bahanPlat(cf.brk, m), 0, yk, 0, gb);
      for (const z of [1, -1]) mesh(cyl(.02, .02, yB - yk - .015, 10), m.br, XU(false, xBk - 2), (yB + yk + .015) / 2, z * .24, gb); }       // spacer kuningan di antara brake stay dan akar
    if (cf.supB != 'tanpa') mesh(platGeo(jalur(gariskan(false, setangkup([[-13, 0], [-13, 17], [-6, 25], [-6, 31], [0, 31], [0, 0]]))), .015, .003), bahanPlat(cf.supB, m), 0, yk - .02, 0, gb);
    const xs = uB.pr.x + xSt, pz = uB.pr.z, yS = yB + uB.lapis.length * LAPIS;
    // stik roller. Rear roller stay J-CUP 2025 (foto pemain): batang yang sedikit lebih lebar dengan dua telinga di sisi belakang dan garis hijau mint (tanpa logo)
    const stik = cf.stikB == 'rrs' ? [[xs - 4, 0], [xs - 4, pz + 4], [xs + 4, pz + 4], [xs + 4, 23], [xs + 6.5, 20], [xs + 6.5, 14], [xs + 5, 11], [xs + 5, 0]] : [[xs - 3.5, 0], [xs - 3.5, pz + 3.5], [xs + 3.5, pz + 3.5], [xs + 3.5, 0]];
    mesh(platGeo(jalur(gariskan(false, setangkup(stik)), lubangGbr(false, [L(xs, 6), L(xs, 15)])), .015, .003), bahanPlat(cf.stikB, m), 0, yS, 0, gb);
    if (cf.stikB == 'rrs') { const o = mesh(box(.012, .002, pz / 50 - .2), pbr('#8fe6d0', .5), XU(false, xs - 2.2), yS + .019, 0, gb); o.castShadow = false; }
  }
  // roller. Depan satu per sisi, tiang kanan ditekuk lebih banyak. Belakang dua per sisi: di bawah dan di atas akar
  const karet = new T.TorusGeometry(1, .16, 8, 28); karet.rotateX(Math.PI / 2);
  // warna roller nium: 'mb' meniru mobil pemain (kiri biru, kanan merah, tiang di atasnya berwarna sebaliknya; roller bawah belakang merah), 'perak', atau 'emas'.
  // warnaRolB mengganti warna keempat roller belakang saja: biru muda atau ungu (mobil kedua di foto pemain)
  const wRol = cf.warnaRol, wr = z => wRol == 'perak' ? m.al : wRol == 'emas' ? m.gold : z > 0 ? m.mr : m.bi, wrT = z => wRol == 'mb' ? wr(-z) : wr(z), wB = cf.warnaRolB == 'biru' ? m.bm : cf.warnaRolB == 'ungu' ? m.un : null, wrA = z => wB || wr(z), wrB = z => wB || (wRol == 'mb' ? m.mr : wr(z));
  if (tahap >= 7) for (const z of [1, -1]) {
    const o = new T.Group(); o.position.set(XU(true, uD.pr.x), yD + (uD.pr.src + 1) * LAPIS + .004, z * uD.pr.z / 100); gf.add(o); spPart(cf.spD, m, o);
    const e = new T.Group(); e.position.y = cf.spD / 100; o.add(e); const tg = rolPart(cf.rolD, m, e, cf.trimD, cf.trimD2, wr(z));
    if (cf.kkD && z > 0) { const q = (ROL[cf.rolD][1] - cf.trimD) / 200; mesh(karet, m.blk, 0, .025, 0, e).scale.set(q * .94, q * .5, q * .94); }
    { const yT = cf.spD / 100 + tg, hT = .2; mesh(cyl(.038, .038, .012, 16), m.al, 0, yT + .006, 0, o); mesh(cyl(.027, .027, hT, 16), wrT(z), 0, yT + .012 + hT / 2, 0, o); sekrup(yT + hT + .03, m, o); }   // tiang nium di atas roller, lalu mur
    o.rotation.z = -cf.tekan * (z > 0 ? .0175 : .0087);       // tiang kanan miring sebesar derajatnya, tiang kiri setengahnya
    const b = new T.Group(); b.position.set(XU(false, uB.pr.x + xSt), yB + (uB.pr.src + 2) * LAPIS + .004, z * uB.pr.z / 100); gb.add(b); spPart(12 + cf.spB, m, b);       // roller atas: di atas spacer 12 mm ditambah spacer atas
    const a = new T.Group(); a.position.y = .12 + cf.spB / 100; b.add(a); const tA = rolPart(cf.rolA, m, a, cf.trimA, cf.trimA2, wrA(z));
    const sl = cf.spL / 100, w = new T.Group(); w.position.y = -.02 - sl; b.add(w); w.rotation.x = Math.PI; const tB = rolPart(cf.rolB, m, w, cf.trimB, cf.trimB2, wrB(z));   // roller bawah: menggantung di bawah stik, diturunkan spacer bawah
    mesh(cyl(.032, .032, sl, 18), m.al, 0, -.02 - sl / 2, 0, b);
    sekrup(.12 + cf.spB / 100 + tA + .06, m, b); mesh(cyl(.016, .016, tB + .05 + sl, 10), m.st, 0, -.025 - (tB + sl) / 2, 0, b); mesh(cyl(.034, .034, .03, 6), m.st, 0, -.04 - sl - tB, 0, b);
  }
  // rem: spons menggantung sampai jarak tertentu dari lantai
  const rem = (pakai, t, warna, x, yPlat, grp) => { if (!pakai) return; const c = Math.max(.3, dia / 2 - 9.5 - t) / 100, a = (dia / 2 - 9.5) / 100;
    mesh(box(.1, t / 100, .5), pbr(warna, .95), x, c + t / 200, 0, grp); if (yPlat > a) mesh(box(.08, yPlat - a, .3), dk, x, (yPlat + a) / 2, 0, grp); };
  rem(cf.pakaiD, cf.remD, '#c0392b', .76, yD, gf); rem(cf.pakaiB, cf.remB, '#2b62c0', -.77, yB, gb);
  // pemberat kuningan yang bebas naik turun di tiang AO. Locknut (sp mm lebih rendah) membatasi langkahnya.
  g.dm = [];
  const taruh = (x, z, k, y, grp, melintang, tg = 30, condong = 0, sp = 0) => { const p = new T.Group(); p.position.set(x, y, z); p.rotation.z = -condong; grp.add(p); sekrup(tg / 100 + .02, m, p);
    if (tahap < 8 || k == 'kosong') return;
    if (cf.spS) mesh(cyl(.034, .034, .03, 6), m.st, 0, tg / 100 - cf.spS / 100, 0, p);
    const o = new T.Group(); p.add(o); const H = dampPart(k, m, o, melintang); if (sp) mesh(cyl(.03, .03, sp / 100, 14), m.al, 0, sp / 200, 0, p);
    o.position.y = o.y0 = .004 + sp / 100; o.top = Math.max(o.y0, tg / 100 - cf.spS / 100 - H); g.dm.push(o); };
  const sy = tahap >= 5 && SAYAP_DAMPER[cf.sayap];
  for (const z of [1, -1]) {
    if (sy && cf.sayap == 'ayun') {                // lengan karbon rendah di sisi sasis; pemberat duduk di ujung depannya, tepat di belakang roda depan
      const w = sy[1] / 100, y = h - .05, xo = .01 + (sy[4] + LUB_S[cf.lubS][1]) / 100, ke = (ax, ay, az, bx, by, bz, rr, mt) => { const A = new T.Vector3(ax, ay, az), B = new T.Vector3(bx, by, bz), o = mesh(cyl(rr, rr, A.distanceTo(B), 10), mt, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, s); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize()); };
      mesh(platGeo(jalur([[-.2, .23], [-.07, .23], [-.07, w - .045], [xo + .05, w - .045], [xo + .085, w], [xo + .05, w + .045], [-.2, w + .045]].map(([x, q]) => [x, q * z]), [[xo, z * w, .011], [-.135, z * .27, .011], [-.135, z * w, .011]]), .015, .003), m.cf, 0, y, 0, s);
      ke(.16, y + .05, z * .2, -.135, y + .03, z * w, .013, m.frp); ke(-.135, y + .03, z * w, -.3, y + .05, z * .24, .013, m.frp);       // dua batang penahan ke sasis
      for (const [x, q] of [[-.135, .27], [-.135, w]]) { const t = new T.Group(); t.position.set(x, y + .015, z * q); s.add(t); sekrup(.07, m, t); }
      taruh(xo, z * w, cf.side, y + .018, s, false, cf.tgS, cf.condong ? .1 : 0); }
    else if (sy) { const w = sy[1] / 100, y = h + .02, pl = cf.sayap == 'pendek' ? [[-.045, .22], [-.045, w + .05], [.045, w + .05], [.045, .22]] : cf.sayap == 'ma' ? [[-.2, .23], [-.16, w - .06], [-.08, w + .06], [.08, w + .06], [.16, w - .06], [.2, .23]] : [[-.17, .23], [-.13, .3], [-.05, w + .05], [.05, w + .05], [.13, .3], [.17, .23]];
      mesh(platGeo(jalur(pl.map(([x, q]) => [x + .01, q * z]), [[.01, z * (w - .1), .011], [-.09, z * .27, .011], [.11, z * .27, .011]].slice(0, cf.sayap == 'pendek' ? 1 : 3)), .015, .003), m.cf, 0, y, 0, s);
      for (const x of cf.sayap == 'pendek' ? [0] : [-.09, .11]) mesh(cyl(.026, .026, .03, 12), m.al, .01 + x, y - .015, z * .27, s);
      taruh(.01 + LUB_S[cf.lubS][1] / 100, z * w, cf.side, y + .018, s, false, cf.tgS, cf.condong ? .1 : 0); }
    if (tahap >= 4) taruh(XU(true, uD.pd.x), z * uD.pd.z / 100, cf.depan, yD + (uD.pd.src + 1 || 0) * LAPIS + .002, gf, true, 28, 0, cf.spPD);
    if (tahap >= 6) taruh(XU(false, xBk + BRK_GESER), z * LUB_BK[cf.dmpBk][1] / 100, cf.belakang, yk + .016, gb, true, cf.tgB);
  }
  if (bodi) { const o = new T.Group(); o.scale.x = ky; o.position.x = .01 * (1 - ky); s.add(o); bodiPart(cf.bodi, color, r, h, o); }
  // roda
  g.wh = [];
  if (tahap >= 2) for (const [x, rr, kom, zr, X] of [[aD, rD, cf.komD, zD, 'D'], [aB, rB, cf.komB, zB, 'B']]) for (const z of [1, -1]) { const o = new T.Group(); o.position.set(x, rr, z * zr); wheelPart(rr, m, o, z, kom, cf.warnaVelg, cf['velg' + X], cf['balik' + X], cf['vt' + X], cf['putih' + X]); g.add(o); g.wh.push(o); }
  g.rotation.order = 'YZX'; scene.add(g); return g;
}

/* Gambar kartu komponen: dirender sekali dari model 3D yang sama dengan yang terpasang di mobil. */
function gambarKartu(root) {
  let R;
  try { R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { return; }
  R.setSize(264, 198, false); setelRender(R);
  const S = new T.Scene(), C = new T.PerspectiveCamera(24, 4 / 3, .01, 20), l = new T.DirectionalLight('#fff', .75), m = bahan(), memo = {};
  S.environment = lingkungan(R); S.add(new T.HemisphereLight('#fff', '#9aa3ab', .75), l); l.position.set(1.5, 3, 2.5);
  // [lebar bidang, tinggi mata, sudut]: skala sama dalam satu kelompok supaya ukuran bisa dibandingkan
  const V = { motor: [.5, .55, .5], gir: [.52, .12, 0], aki: [.7, .5, .6], ban: [.5, .25, .6], kompon: [.5, .25, .6], rol: [.3, .75, .4], sp: [.3, .4, .4], dm: [.5, .5, .5], sayap: [.75, 1.0, 1.5708], tekan: [.62, .1, 0], rem: [.5, .12, .75],
    sasis: [1.95, .75, .8], kom: [.5, .25, .6], bodi: [1.9, .42, .95], velg: [.42, .2, .75] };
  const jenis = k => /^velg/.test(k) ? 'velg' : /^rol/.test(k) ? 'rol' : /^sp/.test(k) ? 'sp' : k == 'sasis' || k == 'sayap' ? k : /^ban/.test(k) ? 'ban' : /^kom/.test(k) ? 'kom'
    : /side|depan|belakang/.test(k) ? 'dm' : /^rem/.test(k) ? 'rem' : k;
  for (const im of root.querySelectorAll('[data-i]')) {
    const [k, v] = im.dataset.i.split('|'), j = jenis(k), id = (j == 'rem' ? k : j) + v;
    if (!memo[id]) {
      const g = new T.Group(); S.add(g);
      const kosong = () => { mesh(new T.TorusGeometry(.07, .008, 8, 40), ph('#c3ced3'), 0, 0, 0, g); mesh(box(.14, .014, .014), ph('#c3ced3'), 0, 0, 0, g).rotation.z = .8; g.rotation.y = V[j][2]; };
      if (k == 'motor') motorPart(v, m, g);
      else if (k == 'gir') gearPart(+v, m, g);
      else if (k == 'aki') akiPart(v, m, g);
      else if (j == 'velg') wheelPart(VELG[v][1] / 200 - .004, m, g, 1, 'keras', '#f0f0ea', v);
      else if (j == 'ban') wheelPart(v / 200, m, g, 1, 'karet', '#f0f0ea', Object.keys(VELG).find(k => VELG[k][1] == v));
      else if (j == 'kom') wheelPart(.125, m, g, 1, v, '#f0f0ea', 'n3');
      else if (j == 'sayap' && v == 'ayun') { const w = SAYAP_DAMPER[v][1] / 100; mesh(platGeo(jalur([[-.2, .23], [-.07, .23], [-.07, w - .045], [.21, w - .045], [.245, w], [.21, w + .045], [-.2, w + .045]], [[.16, w, .013], [-.135, w, .013], [-.135, .27, .013]]), .02, .004), ph('#c3ced3'), 0, 0, 0, g); }
      else if (j == 'sayap') { const w = SAYAP_DAMPER[v][1] / 100, b = v == 'ma' ? .2 : .17; mesh(platGeo(jalur(v == 'pendek' ? [[-.045, .22], [-.045, w + .05], [.045, w + .05], [.045, .22]] : v == 'ma' ? [[-.2, .23], [-.16, w - .06], [-.08, w + .06], [.08, w + .06], [.16, w - .06], [.2, .23]] : [[-b, .23], [-.13, .3], [-.05, w + .05], [.05, w + .05], [.13, .3], [b, .23]], [[0, w, .013]]), .02, .004), ph('#c3ced3'), 0, 0, 0, g); }
      else if (k == 'bodi') { bodiPart(v, '#e3e8ec', .13, .1066, g); for (const x of [.42, -.4]) for (const z of [1, -1]) { const o = new T.Group(); o.position.set(x, .13, z * .37); g.add(o); wheelPart(.13, m, o, z); } }
      else if (j == 'rol') rolPart(v, m, g);
      else if (j == 'sasis') g.add(carMesh('#1f6fd1', { ...rapi({ ...DEF, sasis: v, warnaSasis: '#59656f' }), tahap: 3, susD: '', susB: '' }, false));
      else if (j == 'sp') { if (+v) { spPart(+v, m, g); mesh(cyl(.017, .017, .002, 14), m.blk, 0, v / 100 + .001, 0, g); } else kosong(); }
      else if (j == 'dm') { if (v == 'kosong') kosong(); else for (const z of [-.1, .1]) { const o = new T.Group(); /^kotak/.test(v) ? o.position.z = z : o.position.x = z; g.add(o); const H = dampPart(v, m, o, false);
        if (/^kotak/.test(v)) for (const x of [-.12, 0, .12]) mesh(cyl(.02, .02, .004, 14), m.blk, x, H + .001, 0, o); else mesh(cyl(.02, .02, .004, 14), m.blk, 0, (v == 'mangkuk' ? .047 : H) + .001, 0, o); } }
      else if (k == 'tekan') { const o = new T.Group(); o.rotation.z = -v * .03; g.add(o); mesh(box(.3, .02, .2), m.frp, -.12, 0, 0, o);
        const q = new T.Group(); q.position.x = .02; o.add(q); sekrup(.2, m, q); const e = new T.Group(); e.position.set(.02, .01, 0); o.add(e); rolPart('al13', m, e); mesh(box(.5, .004, .004), ph('#bf3f22'), 0, -.11, 0, g); }
      else { mesh(box(.12, .022, .4), m.frp, 0, .011, 0, g); mesh(box(.1, v * .026 + .008, .35), pbr(k == 'remD' ? '#c0392b' : '#2b62c0', .95), 0, -(v * .026 + .008) / 2, 0, g); }
      const [w, ey, an] = V[j], c = new T.Box3().setFromObject(g).getCenter(new T.Vector3()), d = w / (2 * Math.tan(12 * Math.PI / 180) * 4 / 3) * 1.12;
      C.position.set(c.x + Math.sin(an) * d * Math.cos(ey), c.y + Math.sin(ey) * d, c.z + Math.cos(an) * d * Math.cos(ey)); C.lookAt(c);
      R.render(S, C); memo[id] = R.domElement.toDataURL(); S.remove(g);
    }
    im.src = memo[id];
  }
  S.environment.dispose(); R.dispose(); R.forceContextLoss();
}

/* Peta lintasan dari atas, untuk kartu layout dan peta kecil saat balapan. */
function peta(tr, cv, pad = 16, garis = '#e9eef2', tebal = 0) {
  const g = cv.getContext('2d'), b = tr.bbox, w = b.x1 - b.x0, h = b.y1 - b.y0, k = Math.min((cv.width - 2 * pad) / w, (cv.height - 2 * pad) / h);
  const X = x => (cv.width - w * k) / 2 + (x - b.x0) * k, Y = y => (cv.height + h * k) / 2 - (y - b.y0) * k;
  g.clearRect(0, 0, cv.width, cv.height); g.lineCap = g.lineJoin = 'round'; g.lineWidth = tebal || Math.max(5, .36 * k);
  const warna = e => e.p.j == 'ganti' ? '#ffc61a' : /slope|meja|dragon/.test(e.p.j) ? '#ff6a45' : /naik|turun/.test(e.p.j) || e.lv > .03 ? '#3fd0c0' : e.p.bank ? '#6aa0ff' : garis;
  for (const e of tr.seg) { g.strokeStyle = warna(e); g.beginPath(); for (let s = e.s0; s <= e.s1 + .03; s += .05) { const p = tr.pos(1, Math.min(s, e.s1, tr.L - 1e-4)); s == e.s0 ? g.moveTo(X(p.x), Y(p.y)) : g.lineTo(X(p.x), Y(p.y)); } g.stroke(); }
  return { X, Y, k };
}

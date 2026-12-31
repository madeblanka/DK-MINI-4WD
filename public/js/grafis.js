'use strict';
/* DK Mini 4WD — efek gambar: pantulan lantai, kamera fokus, cahaya berpendar, tekstur timbul, penonton bergerak.
   Tiap efek bisa dimatikan. Kalau HP kewalahan, efek terberat dimatikan sementara tanpa mengubah pilihan pemain. */
const EFEK = [
  ['pantul', 'Pantulan lantai', 'Kamera cermin menggambar arena sekali lagi di lantai. Paling berat.'],
  ['fokus', 'Kamera fokus', 'Mobil tajam, latar belakang kabur.'],
  ['pendar', 'Lampu berpendar', 'Lampu dan papan menyebarkan cahaya.'],
  ['timbul', 'Tekstur timbul', 'Goresan lintasan dan pori lantai menangkap cahaya.'],
  ['penonton', 'Penonton bergerak', 'Penonton melambai, lebih ramai saat ada yang finis.']
];
const efek = Object.fromEntries(EFEK.map(e => [e[0], true])), turun = new Set();      // turun = dimatikan otomatis
const nyala = k => efek[k] && !turun.has(k);
const uG = { cermin: { value: null }, mCermin: { value: new T.Matrix4() }, kPantul: { value: 0 }, timbul: { value: 1 }, waktu: { value: 0 }, sorak: { value: 0 } };

/* ---------- Normal map dari peta tinggi ---------- */
function petaTimbul(n, kuat, gambar) {
  const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#808080'; g.fillRect(0, 0, n, n); gambar(g, n);
  const a = g.getImageData(0, 0, n, n), t = new Float32Array(n * n), d = a.data;
  for (let i = 0; i < n * n; i++) t[i] = d[i * 4] / 255;
  const at = (x, y) => t[((y + n) % n) * n + (x + n) % n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * kuat, dy = (at(x, y + 1) - at(x, y - 1)) * kuat, l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    d[i] = (dx / l * .5 + .5) * 255; d[i + 1] = (dy / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255;
  }
  g.putImageData(a, 0, 0); const q = new T.CanvasTexture(c); q.wrapS = q.wrapT = T.RepeatWrapping; q.anisotropy = 8; return q;
}
const abu = (r, a) => { const v = r * 255 | 0; return `rgba(${v},${v},${v},${a})`; };
const NM_ASPAL = petaTimbul(256, 2.2, (g, n) => { const r = acakBenih(11); for (let i = 0; i < 5200; i++) { g.fillStyle = abu(r(), .4); const s = 1 + r() * 2.4; g.fillRect(r() * n, r() * n, s, s); } });
const NM_UBIN = petaTimbul(256, 3, (g, n) => { const r = acakBenih(12); for (let i = 0; i < 1600; i++) { g.fillStyle = abu(r(), .16); const s = 2 + r() * 6; g.fillRect(r() * n, r() * n, s, s); }
  g.strokeStyle = '#303030'; g.lineWidth = 5; for (const x of [0, n / 2, n]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, n); g.moveTo(0, x); g.lineTo(n, x); g.stroke(); } });
const NM_JALUR = petaTimbul(256, 1.5, (g, n) => { const r = acakBenih(13); for (let i = 0; i < 260; i++) { g.strokeStyle = abu(r(), .35); g.lineWidth = .6 + r(); const x = r() * n, y = r() * n, l = 20 + r() * 90; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (r() - .5) * 6); g.stroke(); } });
/* bekas ban di lantai jalur: u sepanjang lintasan, v melintang; tepi v = 0 bersih untuk pagar */
const TX_JALUR = ulang(kanvas(512, 128, g => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 128); const r = acakBenih(14);
  for (const y of [32, 96]) for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(40,44,48,${.02 + r() * .05})`; const x = r() * 512, l = 60 + r() * 240, yy = y + (r() - .5) * 20, h = 1 + r() * 5; g.fillRect(x, yy, l, h); g.fillRect(x - 512, yy, l, h); }
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(60,60,55,${r() * .13})`; g.fillRect(r() * 512, 10 + r() * 108, 1 + r() * 3, 1 + r() * 2); }
}));
const bahanTimbul = new Set();
function bahanJalur() {
  const m = new T.MeshStandardMaterial({ color: '#cfd3d6', vertexColors: true, side: T.DoubleSide, map: TX_JALUR, normalMap: NM_JALUR, roughness: .36, metalness: 0, envMapIntensity: .22 });
  m.userData.ns = .55; bahanTimbul.add(m); m.addEventListener('dispose', () => bahanTimbul.delete(m)); m.normalScale.setScalar(nyala('timbul') ? .55 : 0); return m;
}

/* ---------- Lantai yang memantul ---------- */
let lantai = null;
const YL = -.06;                                 // tinggi lantai di arena dan plaza
/* arena: lantai poles, lebih terang di sekitar lintasan. plaza: genangan sisa hujan. */
function bahanLantai(map, arena, cx, cz, rx, rz) {
  const m = new T.MeshLambertMaterial({ color: '#fff', map, normalMap: arena ? NM_ASPAL : NM_UBIN }), ns = arena ? .7 : .6;
  m.normalScale.setScalar(nyala('timbul') ? ns : 0); m.userData.ns = ns; bahanTimbul.add(m); m.addEventListener('dispose', () => bahanTimbul.delete(m));
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tCermin: uG.cermin, mCermin: uG.mCermin, kPantul: uG.kPantul, kTimbul: uG.timbul, uPusat: { value: new T.Vector4(cx, cz, rx, rz) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mCermin; varying vec4 vCermin; varying vec3 vDunia;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq = modelMatrix * vec4(transformed, 1.); vDunia = wq.xyz; vCermin = mCermin * wq;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D tCermin; uniform float kPantul, kTimbul; uniform vec4 uPusat; varying vec4 vCermin; varying vec3 vDunia;
float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <output_fragment>', `
{ vec3 pandang = isOrthographic ? vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z) : normalize(cameraPosition - vDunia);
  float miring = pow(1. - clamp(pandang.y, 0., 1.), 3.);
  vec2 gel = (texture2D(normalMap, vUv).xy - .5) * kTimbul;
  ${arena ? `vec2 q = max(abs(vDunia.xz - uPusat.xy) - uPusat.zw, 0.); outgoingLight *= mix(.6, 2.2, exp(-dot(q, q) / 190.));
  float kuat = .2 + .5 * miring; gel *= .011;`
    : `float air = smoothstep(.56, .64, ns(vDunia.xz * .085) * .72 + ns(vDunia.xz * .31) * .28); outgoingLight *= 1. - .5 * air * step(.001, kPantul);
  float kuat = air * (.42 + .5 * miring); gel *= .008;`}
  vec2 uvc = vCermin.xy / vCermin.w + gel;
  vec3 pan = texture2D(tCermin, uvc).rgb${arena ? ' * .5 + .25 * (texture2D(tCermin, uvc + vec2(.004, .003)).rgb + texture2D(tCermin, uvc - vec2(.004, .003)).rgb)' : ''};
  outgoingLight = mix(outgoingLight, pan, kuat * kPantul); }
#include <output_fragment>`);
  };
  m.customProgramCacheKey = () => 'lantai' + arena; return m;
}
const camC = new T.PerspectiveCamera(), rtC = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType }); uG.cermin.value = rtC.texture;
const mBias = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), v1 = new T.Vector3(), v2 = new T.Vector3(), v4 = new T.Vector4(), q4 = new T.Vector4(), bid = new T.Plane();
function gambarCermin() {
  // kamera dicerminkan terhadap lantai; bidang dekatnya dimiringkan supaya benda di bawah lantai terpotong
  kam.updateMatrixWorld(); v1.setFromMatrixPosition(kam.matrixWorld); if (v1.y <= YL + .05) return false;
  camC.position.set(v1.x, 2 * YL - v1.y, v1.z);
  kam.getWorldDirection(v2); v2.y *= -1; camC.up.set(0, 1, 0).applyQuaternion(kam.getWorldQuaternion(new T.Quaternion())); camC.up.y *= -1; camC.up.negate();
  camC.lookAt(v1.copy(camC.position).add(v2)); camC.updateMatrixWorld(); camC.matrixWorldInverse.copy(camC.matrixWorld).invert();
  camC.projectionMatrix.copy(kam.projectionMatrix);
  uG.mCermin.value.copy(mBias).multiply(camC.projectionMatrix).multiply(camC.matrixWorldInverse);
  bid.set(v2.set(0, 1, 0), -YL).applyMatrix4(camC.matrixWorldInverse); v4.set(bid.normal.x, bid.normal.y, bid.normal.z, bid.constant);
  const e = camC.projectionMatrix.elements;
  q4.set(Math.sign(v4.x), Math.sign(v4.y), 1, 1).applyMatrix4(new T.Matrix4().copy(camC.projectionMatrix).invert()); v4.multiplyScalar(2 / v4.dot(q4));
  e[2] = v4.x - e[3]; e[6] = v4.y - e[7]; e[10] = v4.z - e[11]; e[14] = v4.w - e[15];
  camC.projectionMatrixInverse.copy(camC.projectionMatrix).invert();
  const au = ren.shadowMap.autoUpdate; ren.shadowMap.autoUpdate = false; lantai.visible = false;
  ren.setRenderTarget(rtC); ren.render(scene, camC); ren.setRenderTarget(null);
  lantai.visible = true; ren.shadowMap.autoUpdate = au; return true;
}

/* ---------- Penonton: gambar 2D bertepi transparan, 4 bingkai gerak, selalu menghadap kamera ---------- */
const TX_ORANG = (() => {
  const W = 96, H = 144, baju = ['#f4f4f0', '#e0401f', '#ffc61a', '#1d7f8c', '#4a6fb5', '#f08fb0', '#2c3440', '#58a05a'], kulit = ['#8a5a3a', '#a86f48', '#c58a60'], cel = ['#26303c', '#3c4a63', '#5b5348'];
  const t = kanvas(W * 4, H * 8, g => { for (let v = 0; v < 8; v++) for (let f = 0; f < 4; f++) {
    g.save(); g.beginPath(); g.rect(f * W, v * H, W, H); g.clip(); g.translate(f * W + W / 2, v * H); g.lineCap = g.lineJoin = 'round';
    const k = kulit[v % 3], ny = [0, -3, 0, 2][f], ang = [.2, .75, 1, .6][f], dua = v % 3 != 1;
    const garis = (w, c, p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.stroke(); };
    garis(13, cel[v % 3], [[-8, 92], [-9, 139]]); garis(13, cel[v % 3], [[8, 92], [9, 139]]);
    g.translate(0, ny);
    for (const s of dua ? [-1, 1] : [1]) { const a = -1.15 + ang * 1.9, ex = s * (19 + 13 * Math.cos(a)), ey = 56 - 15 * Math.sin(a), hx = ex + s * (4 - 6 * ang), hy = ey - 20 * ang + 12 * (1 - ang); garis(9, k, [[ex, ey], [hx, hy]]); garis(11, baju[v], [[s * 16, 54], [ex, ey]]); g.fillStyle = k; g.beginPath(); g.arc(hx, hy, 6, 0, 7); g.fill(); }
    if (!dua) { garis(9, k, [[-21, 70], [-20, 88]]); garis(11, baju[v], [[-16, 54], [-21, 72]]); }
    g.fillStyle = baju[v]; g.beginPath(); g.roundRect ? g.roundRect(-20, 47, 40, 50, 11) : g.rect(-20, 47, 40, 50); g.fill();
    g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(6, 52, 13, 44);
    g.fillStyle = k; g.fillRect(-5, 40, 10, 10); g.beginPath(); g.ellipse(0, 30, 11.5, 14, 0, 0, 7); g.fill();
    g.fillStyle = v % 4 == 2 ? baju[(v + 3) % 8] : '#1b1715'; g.beginPath(); g.ellipse(0, 25, 13, 12.5, 0, Math.PI, 0); g.fill();
    if (v % 4 == 1) { g.fillRect(-13, 24, 5, 22); g.fillRect(8, 24, 5, 22); }
    g.fillStyle = '#1b1715'; g.fillRect(-6, 29, 3, 3); g.fillRect(3, 29, 3, 3); g.restore(); } });
  t.anisotropy = 4; return t;
})();
/* titik: [x, y, z] tempat kaki; tinggi dalam satuan dunia */
function penonton(titik, tinggi, terangnya, grp, rnd) {
  const geo = new T.PlaneGeometry(tinggi * 2 / 3, tinggi); geo.translate(0, tinggi / 2, 0);
  const m = new T.MeshBasicMaterial({ map: TX_ORANG, alphaTest: .5, side: T.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { waktu: uG.waktu, sorak: uG.sorak });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float waktu, sorak; attribute vec3 acak;')
      .replace('#include <uv_vertex>', `float langkah = waktu * (.7 + acak.y) + acak.x * 40.; float gerak = step(.72 - sorak * .7, fract(acak.x * 7. + floor(langkah * .25) * .37));
  float bk = floor(mod(langkah * (2.2 + sorak * 3.), 4.)) * gerak; vUv = vec2((uv.x + bk) / 4., (uv.y + acak.z) / 8.);`)
      .replace('#include <project_vertex>', `vec3 kanan = vec3(viewMatrix[0].x, viewMatrix[1].x, viewMatrix[2].x), atas = normalize(mix(vec3(0., 1., 0.), vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y), .45));
  vec3 kaki = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz; kaki.y += gerak * sorak * .22 * abs(sin(langkah * 5.));
  vec4 mvPosition = viewMatrix * vec4(kaki + kanan * position.x + atas * position.y, 1.); gl_Position = projectionMatrix * mvPosition;`);
  };
  const I = new T.InstancedMesh(geo, m, titik.length), M = new T.Matrix4(), ac = new Float32Array(titik.length * 3), c = new T.Color();
  titik.forEach(([x, y, z], i) => { M.setPosition(x, y, z); I.setMatrixAt(i, M); ac.set([rnd(), rnd(), Math.floor(rnd() * 8)], i * 3); I.setColorAt(i, c.setScalar(terangnya * (.8 + rnd() * .3))); });
  geo.setAttribute('acak', new T.InstancedBufferAttribute(ac, 3)); I.frustumCulled = false; grp.add(I); return I;
}

/* ---------- Fokus kamera dan pendar lampu ---------- */
const bisaPos = ren.capabilities.isWebGL2 && !!(ren.extensions.get('EXT_color_buffer_float') || ren.extensions.get('EXT_color_buffer_half_float'));
const rt = o => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false, ...o });
const rtU = rt({ depthBuffer: true, samples: 4 }), rtH = rt(), rtF = rt(), rtB = rt(), rtB2 = rt();
rtU.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
const sPos = new T.Scene(), cPos = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), layarP = new T.Mesh(new T.PlaneGeometry(2, 2)); layarP.frustumCulled = false; sPos.add(layarP);
const lulus = (u, fs) => new T.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false,
  vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v;\n' + fs });
const COC = `uniform sampler2D tD; uniform vec4 uK; uniform vec3 uF;
float coc(vec2 p){ if (uF.y <= 0.) return 0.; float z = texture2D(tD, p).x, d = uK.z > .5 ? mix(uK.x, uK.y, z) : uK.x * uK.y / (uK.y - z * (uK.y - uK.x)); return clamp(max(abs(d - uF.x) - uF.z, 0.) / d * uF.y, 0., 1.); }`;
const fK = new T.Vector4(), fF = new T.Vector3();
const pKecil = lulus({ tC: rtU.texture, tD: rtU.depthTexture, uK: fK, uF: fF }, `uniform sampler2D tC; ${COC} void main(){ gl_FragColor = vec4(min(texture2D(tC, v).rgb, vec3(4.)), coc(v)); }`);
const pFokus = lulus({ tC: rtH.texture, px: new T.Vector2(), jari: 1 }, `uniform sampler2D tC; uniform vec2 px; uniform float jari;
void main(){ vec4 c = texture2D(tC, v); vec3 s = c.rgb; float w = 1.; float a = 0.;
 for (int i = 1; i < 23; i++) { a += 2.39996; float r = sqrt(float(i) / 22.) * jari; vec4 q = texture2D(tC, v + vec2(cos(a), sin(a)) * r * px);
  float k = smoothstep(r - 1.5, r + .5, max(q.a, .0) * jari) * (1. + dot(q.rgb, vec3(.5))); s += q.rgb * k; w += k; }
 gl_FragColor = vec4(s / w, c.a); }`);
const pSaring = lulus({ tC: rtH.texture }, 'uniform sampler2D tC; void main(){ vec3 c = texture2D(tC, v).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.88, 1.02, l), 1.); }');
const pKabur = lulus({ tC: null, arah: new T.Vector2() }, `uniform sampler2D tC; uniform vec2 arah;
void main(){ vec3 s = texture2D(tC, v).rgb * .16; for (int i = 1; i < 7; i++) { float w = exp(-float(i * i) / 14.) * .16; s += (texture2D(tC, v + arah * float(i) * 1.5).rgb + texture2D(tC, v - arah * float(i) * 1.5).rgb) * w; } gl_FragColor = vec4(s, 1.); }`);
const pAkhir = lulus({ tC: rtU.texture, tF: rtF.texture, tB: rtB.texture, tD: rtU.depthTexture, uK: fK, uF: fF, pendar: 0 }, `uniform sampler2D tC, tF, tB; uniform float pendar; ${COC}
void main(){ vec3 c = texture2D(tC, v).rgb; float k = coc(v); if (k > 0.) c = mix(c, texture2D(tF, v).rgb, smoothstep(.04, .3, k));
 c += texture2D(tB, v).rgb * pendar; vec2 q = v - .5; c *= 1. - dot(q, q) * .42;
 c = clamp(c, 0., 1.); c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
 c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) / 255.; gl_FragColor = vec4(c, 1.); }`);
const lukis = (p, t) => { layarP.material = p; ren.setRenderTarget(t); ren.render(sPos, cPos); };
const uk = new T.Vector2(); let ukLama = '';
function ukuranRT() {
  ren.getDrawingBufferSize(uk); const k = uk.x + 'x' + uk.y; if (k == ukLama) return; ukLama = k;
  const w = uk.x, h = uk.y, b = n => Math.max(2, Math.round(n)), kc = Math.min(.5, 720 / Math.max(w, h));
  rtC.setSize(b(w * kc), b(h * kc)); rtU.setSize(w, h); rtH.setSize(b(w / 2), b(h / 2)); rtF.setSize(b(w / 2), b(h / 2)); rtB.setSize(b(w / 6), b(h / 6)); rtB2.setSize(b(w / 6), b(h / 6));
}

/* fokus: [jarak, kuat, daerah tajam]; kuat 0 = tanpa kabur */
function gambar(fokus, dt) {
  ukuranRT(); uG.waktu.value += dt;
  if (!nyala('penonton')) { uG.sorak.value = 0; uG.waktu.value = 0; }
  uG.kPantul.value = lantai && bisaPos && nyala('pantul') && gambarCermin() ? 1 : 0;
  const f = nyala('fokus') && fokus[1] > 0, p = nyala('pendar');
  if (!bisaPos || !f && !p) { ren.setRenderTarget(null); ren.render(scene, kam); return; }
  ren.setRenderTarget(rtU); ren.render(scene, kam);
  fK.set(kam.near, kam.far, kam.isOrthographicCamera ? 1 : 0, 0); fF.set(fokus[0], f ? fokus[1] : 0, fokus[2]);
  lukis(pKecil, rtH);
  if (f) { pFokus.uniforms.px.value.set(1 / rtH.width, 1 / rtH.height); pFokus.uniforms.jari.value = Math.max(4, rtH.height * .017); lukis(pFokus, rtF); }
  pAkhir.uniforms.pendar.value = p ? .55 : 0;
  if (p) { lukis(pSaring, rtB); const a = pKabur.uniforms; a.tC.value = rtB.texture; a.arah.value.set(1 / rtB.width, 0); lukis(pKabur, rtB2); a.tC.value = rtB2.texture; a.arah.value.set(0, 1 / rtB.height); lukis(pKabur, rtB); }
  lukis(pAkhir, null);
}
function terapkanEfek() { const n = nyala('timbul'); uG.timbul.value = n ? 1 : 0; bahanTimbul.forEach(m => m.normalScale.setScalar(n ? m.userData.ns : 0)); }

/* Mutu grafik: satu pilihan yang mengatur semua efek, bayangan, dan kerapatan gambar sekaligus.
   Ringan: tanpa efek dan tanpa bayangan lampu (bayangan bulat di bawah mobil tetap ada), gambar 1,25× titik layar. Di HP ini kira-kira sepertiga pekerjaan mutu Tinggi.
   [pantul, fokus, pendar, timbul, penonton], bayangan (0 mati, 1 biasa, 2 halus), batas kerapatan gambar */
const MUTU_GRAFIK = { ringan: [[0, 0, 0, 0, 1], 0, 1.25], sedang: [[0, 0, 1, 1, 1], 1, 1.5], tinggi: [[1, 1, 1, 1, 1], 2, 2] };
let bayangLv = 2;
function aturBayangan(lv) {
  if (lv == bayangLv) return; bayangLv = lv;
  ren.shadowMap.enabled = lv > 0; ren.shadowMap.type = lv == 2 ? T.PCFSoftShadowMap : T.PCFShadowMap;
  if (bayangTeduh) bayangTeduh.visible = lv == 0;       // tanpa bayangan lampu, bayangan teduh di lantai menggantikannya
  const n = lv == 2 ? 2048 : 1024; sun.shadow.mapSize.set(n, n); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  scene.traverse(o => { const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { x.needsUpdate = true; }); });
}
function terapkanMutu(nama) {
  const m = MUTU_GRAFIK[nama]; if (!m) return;
  EFEK.forEach((e, i) => { efek[e[0]] = !!m[0][i]; }); turun.clear();
  aturBayangan(m[1]); ren.setPixelRatio(Math.min(m[2], devicePixelRatio || 1)); terapkanEfek();
}

/* Penjaga kelancaran: kalau rata-rata di bawah 42 gambar per detik selama 1,5 detik, kurangi satu hal: efek terberat dulu, lalu bayangan lampu, lalu kerapatan gambar. */
let jagaT = 0, jagaN = 0, jagaMulai = 0, saatTurun = () => { };
function jaga(d) {
  if (d > .25 || document.hidden) { jagaT = jagaN = 0; jagaMulai = 0; return; }
  if ((jagaMulai += d) < 1.2) return;            // abaikan saat memuat
  jagaT += d; jagaN++; if (jagaT < 1.5) return;
  const fps = jagaN / jagaT; jagaT = jagaN = 0; if (fps >= 42) return;
  const k = ['pantul', 'fokus', 'pendar'].find(nyala);
  if (k) turun.add(k); else if (bayangLv > 0) aturBayangan(0); else if (ren.getPixelRatio() > 1) ren.setPixelRatio(Math.max(1, ren.getPixelRatio() - .25)); else return;
  jagaMulai = 0; saatTurun();
}

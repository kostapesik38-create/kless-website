/* Kleß Allround Service — the photos as one film, driven by the scroll.

   Each photo lives on screen for one stretch of the scroll and keeps moving all the while (a slow camera move across
   it: drift and push). Between two photos the next one opens out of the middle of the screen behind a ragged edge with
   a thin line of light, while the first is carried on towards the viewer: one picture grows into the next. Over all of
   it: a soft light that wanders, dust in the air, a little grain, the corners darkened. WebGL 2, no libraries. */

/* [photo, camera move: centre x, y and zoom at its start → at its end] */
const SHOTS = [
  ['assets/img/scene-1.webp', [0.52, 0.48, 1.04], [0.47, 0.52, 1.22]],   // the house at dusk
  ['assets/img/scene-4.webp', [0.62, 0.62, 1.10], [0.46, 0.58, 1.32]],   // the garage, full of things
  ['assets/img/scene-5.webp', [0.50, 0.40, 1.06], [0.53, 0.52, 1.30]],   // the van
  ['assets/img/scene-2.webp', [0.50, 0.42, 1.05], [0.52, 0.62, 1.28]],   // the mower in the grass
  ['assets/img/scene-3.webp', [0.66, 0.42, 1.10], [0.58, 0.50, 1.34]],   // the hedge
  ['assets/img/scene-6.webp', [0.52, 0.60, 1.18], [0.50, 0.54, 1.02]],   // the house at night
];
const N = SHOTS.length;
const SWAP = 0.6;        // the share of a stretch of scroll over which one photo turns into the next

const $ = (s) => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* ?rec: for making a recording frame by frame. Time no longer runs by itself: each frame is drawn by __film.step(dt),
   and what CSS would animate (the words coming and going, the preloader) is worked out here from that same time. */
const REC = new URLSearchParams(location.search).has('rec');
if (REC) document.documentElement.classList.add('rec');

const canvas = $('#film');
const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });

const VERT = `#version 300 es
in vec2 p; out vec2 vUv; void main() { vUv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D tA, tB; uniform vec2 uRes, uSizeA, uSizeB; uniform vec3 uCamA, uCamB; uniform float uMix, uTime, uMove;
in vec2 vUv; out vec4 outColor;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
// the photo under this point of the screen: covering the screen, centred on cam.xy, cam.z times nearer
vec3 photo(sampler2D t, vec2 size, vec3 cam, vec2 uv) {
  float sa = uRes.x / uRes.y, ia = size.x / size.y;
  vec2 s = sa > ia ? vec2(1.0, ia / sa) : vec2(sa / ia, 1.0);
  vec2 half_ = s * 0.5 / cam.z;
  vec2 c = clamp(cam.xy, half_, 1.0 - half_);
  vec2 q = (uv - 0.5) * s / cam.z + c;
  q.y = 1.0 - q.y;
  return texture(t, q).rgb;
}
void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 m = (uv - 0.5) * vec2(aspect, 1.0);
  float breath = 1.0 + 0.005 * sin(uTime * 0.25);                         // the picture breathes a little even when the scroll stands
  vec2 drift = vec2(sin(uTime * 0.07), cos(uTime * 0.06)) * 0.0018;   // the same for both photos: when one takes over from the other nothing jumps
  vec3 camA = vec3(uCamA.xy + drift, uCamA.z * breath * (1.0 + 0.12 * uMix));   // the first photo is carried on towards the viewer as it goes
  vec3 camB = vec3(uCamB.xy + drift, uCamB.z * breath * (1.0 + 0.09 * (1.0 - uMix) * (1.0 - uMix)));   // the next arrives from a little nearer and settles
  vec3 a = photo(tA, uSizeA, camA, uv);
  vec3 c = a;
  if (uMix > 0.001) {
    vec3 b = photo(tB, uSizeB, camB, uv);
    // the next photo opens from the middle in spreading blots, behind a ragged edge (the cloud stands still, only the level rises)
    float cloud = fbm(m * 2.2 + 3.7) * 0.72 + fbm(m * 7.0 + 1.3) * 0.28;
    float e = length(m) / length(vec2(aspect, 1.0)) * 1.1 + cloud * 0.45 - mix(-0.1, 1.25, uMix);
    float k = 1.0 - smoothstep(-0.16, 0.16, e);   // a wide, soft edge: the next photo seeps in rather than being cut out
    float on = smoothstep(0.0, 0.12, uMix) * (1.0 - smoothstep(0.85, 1.0, uMix));
    vec3 rim = vec3(1.0, 0.9, 0.75) * on * 0.22 * exp(-e * e / 0.006);   // only a soft glow where the two meet
    a = mix(a, a * vec3(0.86, 0.9, 1.0) * 0.9, 0.5 * on);                 // what is going dims and cools
    c = mix(a, b, k) + rim;
  }
  // a soft light wandering across the picture, warm
  vec2 lp = vec2(0.5 + 0.35 * sin(uTime * 0.07), 0.62 + 0.12 * cos(uTime * 0.05));
  c += vec3(1.0, 0.82, 0.6) * 0.07 * exp(-dot((uv - lp) * vec2(aspect, 1.0), (uv - lp) * vec2(aspect, 1.0)) * 3.0);
  // dust in the air: a few motes per cell, rising slowly, catching the light
  for (int l = 0; l < 2; l++) {
    float sc = l == 0 ? 26.0 : 48.0;
    vec2 g = uv * vec2(aspect, 1.0) * sc + vec2(0.0, -uTime * (l == 0 ? 0.35 : 0.2));
    vec2 id = floor(g), f = fract(g);
    float r = hash(id);
    if (r > 0.82) {
      vec2 at = vec2(hash(id + 3.1), hash(id + 7.7)) * 0.8 + 0.1 + 0.08 * vec2(sin(uTime * 0.6 + r * 9.0), cos(uTime * 0.5 + r * 7.0));
      float d = length(f - at);
      c += vec3(1.0, 0.92, 0.8) * smoothstep(l == 0 ? 0.09 : 0.06, 0.0, d) * (0.18 + 0.25 * hash(id + 1.9)) * (0.5 + 0.5 * sin(uTime * 1.3 + r * 30.0));
    }
  }
  // the brand's night in the shadows, a touch of contrast, the corners darkened, a fine grain
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(c, c * vec3(0.82, 0.92, 1.18), 0.28 * (1.0 - luma));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);
  c *= 1.0 - 0.45 * smoothstep(0.35, 0.95, length((uv - 0.5) * vec2(1.0, 0.85)));
  c += (hash(gl_FragCoord.xy + fract(uTime) * 91.7) - 0.5) * 0.03;
  outColor = vec4(c, 1.0);
}`;
function program() {
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram(); gl.attachShader(p, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}
const prog = program();
gl.useProgram(prog);
const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
const U = {}; for (const n of ['tA', 'tB', 'uRes', 'uSizeA', 'uSizeB', 'uCamA', 'uCamB', 'uMix', 'uTime', 'uMove']) U[n] = gl.getUniformLocation(prog, n);
gl.uniform1i(U.tA, 0); gl.uniform1i(U.tB, 1);

const textures = [];
function upload(bitmap) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return { t, w: bitmap.width, h: bitmap.height };
}

/* ---- Size ---- */
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
}
addEventListener('resize', resize);

/* ---- The interface ---- */
const scenes = [...document.querySelectorAll('.scene')];
const dots = [...document.querySelectorAll('#dots li')];
const bar = $('#progress'), hint = $('#hint');
let shown = -1;
const since = scenes.map(() => -99), state = scenes.map(() => false);
const outQuint = (t) => 1 - Math.pow(1 - clamp(t), 5);
function recWords() {   // (?rec) the words of each scene, as css/style.css would move them
  scenes.forEach((el, k) => [...el.children].forEach((c, j) => {
    const t = clock - since[k] - (state[k] ? 0.1 * j : 0);
    const a = state[k] ? outQuint(t / 1.0) : 1 - outQuint(t / 0.8), b = state[k] ? outQuint(t / 1.3) : 1 - outQuint(t / 1.0);
    c.style.opacity = a.toFixed(3); c.style.filter = `blur(${(6 * (1 - a)).toFixed(2)}px)`;
    c.style.transform = `translateY(${(26 * (1 - b)).toFixed(2)}px)${c.classList.contains('script') ? ' rotate(-2deg)' : ''}`;
  }));
}
function ui(s, p) {
  // a scene's words are up while its photo has the screen, and go as the next one starts to open
  const i = Math.min(N - 1, Math.floor(s));
  const into = s - i;
  const on = (i > 0 && into < 0.12) || (i < N - 1 && into > 1 - SWAP + 0.02) ? -1 : i;
  if (on !== shown) { shown = on; scenes.forEach((el, k) => { el.classList.toggle('is-on', k === on); if (state[k] !== (k === on)) { state[k] = k === on; since[k] = clock; } }); }
  if (REC) recWords();
  dots.forEach((d, k) => d.classList.toggle('is-on', k === i));
  bar.style.transform = `scaleX(${p.toFixed(4)})`;
  hint.style.opacity = p > 0.02 ? 0 : 1;
}
const max = () => document.documentElement.scrollHeight - innerHeight;
function go(i) { scrollTo({ top: (i ? i + 0.2 : 0) / N * max(), behavior: reduced ? 'auto' : 'smooth' }); }
document.querySelectorAll('[data-go]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); go(+a.dataset.go); }));
$('#logo').addEventListener('click', (e) => { e.preventDefault(); go(0); });

/* ---- The frame ---- */
let current = 0, last = performance.now(), clock = 0, held = null;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; clock += dt;
  const target = held ?? clamp(scrollY / Math.max(1, max()));
  current = reduced || held != null ? target : current + (target - current) * (1 - Math.exp(-dt * 3));
  if (Math.abs(target - current) < 1e-5) current = target;
  const s = current * N;                                   // 0 … N: which photo, and how far through it
  const k = Math.min(N - 1, Math.floor(s));
  const into = s - k;                                      // 0 … 1 through photo k
  const mix = k < N - 1 ? smooth(clamp((into - (1 - SWAP)) / SWAP)) : 0;
  const cam = (i) => { const [, c0, c1] = SHOTS[i], u = smooth(clamp((s - i + SWAP) / (1 + SWAP))); return [lerp(c0[0], c1[0], u), lerp(c0[1], c1[1], u), lerp(c0[2], c1[2], u)]; };
  const A = textures[k], B = textures[Math.min(N - 1, k + 1)];
  resize();
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.t);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B.t);
  gl.uniform2f(U.uRes, canvas.width, canvas.height);
  gl.uniform2f(U.uSizeA, A.w, A.h); gl.uniform2f(U.uSizeB, B.w, B.h);
  gl.uniform3f(U.uCamA, ...cam(k)); gl.uniform3f(U.uCamB, ...cam(Math.min(N - 1, k + 1)));
  gl.uniform1f(U.uMix, mix); gl.uniform1f(U.uTime, reduced ? 0 : clock);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  ui(s, current);
  if (!REC) requestAnimationFrame(frame);
}

/* ---- Loading ---- */
const pre = $('#pre'), preBar = $('#preBar'), preCount = $('#preCount');
let loaded = 0, showing = 0;
const t0 = performance.now();
function recPre() {   // (?rec) the preloader on the recording's clock: the logo rises, the bar fills, then it all fades
  const u = clamp(clock / 1.6), v = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
  preBar.style.width = `${v * 100}%`; preCount.textContent = String(Math.floor(v * 100)).padStart(3, '0');
  const r = outQuint(clock / 1.2); $('.pre__logo').style.opacity = r; $('.pre__logo').style.transform = `translateY(${14 * (1 - r)}px) scale(${0.97 + 0.03 * r})`;
  const f = clamp((clock - 1.95) / 1.0); pre.style.opacity = 1 - outQuint(f); pre.style.visibility = f >= 1 ? 'hidden' : 'visible';
}
if (!REC) (function tick(now) {
  const goal = Math.min(loaded / N, clamp((now - t0) / 1600)) * 100;
  showing += (goal - showing) * 0.12; if (goal >= 100 && showing > 99.5) showing = 100;
  preBar.style.width = `${showing}%`; preCount.textContent = String(Math.floor(showing)).padStart(3, '0');
  if (showing < 100) requestAnimationFrame(tick);
  else setTimeout(() => { pre.classList.add('is-done'); document.body.classList.remove('is-loading'); }, 350);
})(t0);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
scrollTo(0, 0);
Promise.all(SHOTS.map(async ([src], i) => {
  const blob = await (await fetch(src)).blob();
  textures[i] = upload(await createImageBitmap(blob));
  loaded++;
})).then(() => {
  if (!REC) requestAnimationFrame(frame);
  else document.body.classList.remove('is-loading');
  window.__film = { N, hold(p) { held = p; }, release() { held = null; },
    step(dt) { const now = last + dt * 1000; frame(now); recPre(); } };   // (?rec) draw one frame, dt seconds after the one before   // for recordings: hold the film at a scroll position (0…1)
});

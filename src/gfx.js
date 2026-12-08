// Lanterndelve — https://github.com/bboxy450/lanterndelve
// Origin and credit policy: https://github.com/bboxy450/lanterndelve/blob/main/ATTRIBUTION.md
// Copied from Lanternmarch (https://github.com/bboxy450/lanternmarch), the game this one shares an engine with.
// Reusing this? Keep this notice and credit it as "Copied from", "Adapted from" or "Inspired by" Lanterndelve.
//
// The "3D pixel art" look: draw the scene small into an HDR target, blur what is out of focus
// (tilt-shift), bloom the lights, tone-map, then snap colours to a few levels with an ordered
// dither and scale up with hard pixels.
// Inspired by Cinderwatch by Kevin Ngo (https://github.com/kevintngo/cinderwatch, MIT), which
// showed how well a low-resolution, dithered, tilt-shifted diorama reads. The code here is our own.

import * as THREE from '../vendor/three.module.min.js';
import { hash2 } from './util.js';

export const gfx = { renderer: null, iw: 2, ih: 2, dw: 2, dh: 2, rt: {}, mats: {}, time: 0, fade: 1, flash: 0, speed: 1 }; // speed: how fast waits, walks and fades run (?fast, for tests)

// Uniforms every lit material shares: time, and the fog-of-war texture of the adventure map.
const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
white.needsUpdate = true;
export const shared = {
  uTime: { value: 0 },
  uFog: { value: white },
  uFogRect: { value: new THREE.Vector4(0, 0, 1, 1) },
};
export const noFog = white;

const HASH = `
float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

// Lambert material with vertex colours plus two things done in the shader:
//  - "grain": each surface gets a blocky hash pattern in object space, so flat boxes look hand-pixelled
//  - fog of war: the map darkens where the hero has not been
export function litMaterial({ grain = 8, amount = 0.22 } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFog = shared.uFog; s.uniforms.uFogRect = shared.uFogRect;
    s.uniforms.uGrain = { value: new THREE.Vector2(grain, amount) };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON; varying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOP; varying vec3 vON; varying vec3 vWP;
uniform sampler2D uFog; uniform vec4 uFogRect; uniform vec2 uGrain;${HASH}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 gp = vOP - vON * 0.01;
  float g = hash13(floor(gp * uGrain.x)) * 0.65 + hash13(floor(gp * uGrain.x * 0.25) + 7.0) * 0.35;
  diffuseColor.rgb *= 1.0 + (g - 0.5) * uGrain.y * 2.0; }`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
{ float vis = texture2D(uFog, (vWP.xz - uFogRect.xy) / uFogRect.zw).r;
  float lum = dot(gl_FragColor.rgb, vec3(0.3, 0.5, 0.2));
  gl_FragColor.rgb = mix(vec3(0.002, 0.003, 0.007) + lum * vec3(0.10, 0.15, 0.30), gl_FragColor.rgb, vis * vis); }`);
  };
  return m;
}

// Unlit, for flames, windows and eyes. Colours above 1.0 feed the bloom.
export function glowMaterial() {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFog = shared.uFog; s.uniforms.uFogRect = shared.uFogRect;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform sampler2D uFog; uniform vec4 uFogRect;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
{ float vis = texture2D(uFog, (vWP.xz - uFogRect.xy) / uFogRect.zw).r; gl_FragColor.rgb *= vis * vis; }`);
  };
  return m;
}

const FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const BAYER = `
float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a){ return bayer4(0.5 * a) * 0.25 + bayer2(a); }`;
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: 'precision highp float; varying vec2 vUv;\n' + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });

export function initGfx(canvas) {
  const r = gfx.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  r.setPixelRatio(1);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.NoToneMapping;
  r.setClearColor(new THREE.Color(0x05070d), 1);

  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  gfx.fsScene = new THREE.Scene(); gfx.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  gfx.fsMesh = new THREE.Mesh(tri, null); gfx.fsMesh.frustumCulled = false; gfx.fsScene.add(gfx.fsMesh);

  const M = gfx.mats;
  // Tilt-shift: blur grows with distance (in depth) from the focus plane.
  M.dof = pass(`
uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 uPx; uniform vec4 uDof;
${BAYER}
float coc(float d){ return clamp((abs(d - uDof.x) - uDof.y) / uDof.z, 0.0, 1.0) * uDof.w; }
void main(){
  float c0 = coc(texture2D(tDepth, vUv).x);
  vec3 sum = texture2D(tColor, vUv).rgb; float tot = 1.0;
  if (c0 > 0.4) {
    float a = bayer4(gl_FragCoord.xy) * 6.2831853;
    for (int i = 0; i < 20; i++) {
      a += 2.39996323; float r = sqrt((float(i) + 0.5) / 20.0) * c0;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uPx;
      float w = 0.25 + coc(texture2D(tDepth, uv).x);
      sum += min(texture2D(tColor, uv).rgb, vec3(6.0)) * w; tot += w;
    }
  }
  gl_FragColor = vec4(sum / tot, 1.0);
}`, { tColor: { value: null }, tDepth: { value: null }, uPx: { value: new THREE.Vector2() }, uDof: { value: new THREE.Vector4(0.5, 0.02, 0.1, 6) } });

  M.bright = pass(`
uniform sampler2D tColor; uniform vec2 uPx;
void main(){
  vec3 c = (texture2D(tColor, vUv + uPx * vec2(-0.5)).rgb + texture2D(tColor, vUv + uPx * vec2(0.5, -0.5)).rgb
          + texture2D(tColor, vUv + uPx * vec2(-0.5, 0.5)).rgb + texture2D(tColor, vUv + uPx * vec2(0.5)).rgb) * 0.25;
  float l = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(min(c * smoothstep(0.85, 2.2, l), vec3(16.0)), 1.0);
}`, { tColor: { value: null }, uPx: { value: new THREE.Vector2() } });

  M.blur = pass(`
uniform sampler2D tColor; uniform vec2 uDir;
void main(){
  vec3 c = texture2D(tColor, vUv).rgb * 0.227027;
  c += (texture2D(tColor, vUv + uDir * 1.3846).rgb + texture2D(tColor, vUv - uDir * 1.3846).rgb) * 0.316216;
  c += (texture2D(tColor, vUv + uDir * 3.2308).rgb + texture2D(tColor, vUv - uDir * 3.2308).rgb) * 0.070270;
  gl_FragColor = vec4(c, 1.0);
}`, { tColor: { value: null }, uDir: { value: new THREE.Vector2() } });

  // Grade and quantise. uLook = exposure, saturation, vignette, colour levels.
  M.comp = pass(`
uniform sampler2D tColor; uniform sampler2D tBloomA; uniform sampler2D tBloomB;
uniform vec4 uLook; uniform vec3 uFade; uniform vec3 uTint;
${BAYER}
vec3 tone(vec3 x){ x = max(x, 0.0); return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main(){
  vec3 c = texture2D(tColor, vUv).rgb + texture2D(tBloomA, vUv).rgb * 0.30 + texture2D(tBloomB, vUv).rgb * 0.55;
  c *= uLook.x;
  float vig = smoothstep(1.05, 0.25, length((vUv - 0.5) * vec2(1.15, 1.0)) * 1.3);
  c *= mix(1.0 - uLook.z, 1.0, vig);
  c = tone(c);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uLook.y);
  c += vec3(0.008, 0.012, 0.026) * (1.0 - smoothstep(0.0, 0.25, l));
  c = pow(c, vec3(1.0 / 2.2));
  c = mix(c, uTint, uFade.y);
  c *= uFade.x;
  c += uFade.z;
  c = floor(c * uLook.w + bayer8(gl_FragCoord.xy)) / uLook.w;
  gl_FragColor = vec4(c, 1.0);
}`, {
    tColor: { value: null }, tBloomA: { value: null }, tBloomB: { value: null },
    uLook: { value: new THREE.Vector4(1.0, 1.08, 0.5, 20) }, uFade: { value: new THREE.Vector3(1, 0, 0) }, uTint: { value: new THREE.Vector3(0.6, 0.05, 0.05) },
  });

  // Scale up with crisp pixel edges at any size, plus a little film grain.
  M.up = pass(`
uniform sampler2D tColor; uniform vec2 uTex; uniform vec2 uOut; uniform float uSeed;
${HASH}
void main(){
  vec2 px = vUv * uTex, scale = max(uOut / uTex, vec2(1.0));
  vec2 f = clamp((fract(px) - 0.5) * scale, -0.5, 0.5) + 0.5;
  vec3 c = texture2D(tColor, (floor(px) + f) / uTex).rgb;
  c += (hash12(gl_FragCoord.xy + uSeed) - 0.5) * 0.028 * (1.0 - dot(c, vec3(0.333)) * 0.6);
  gl_FragColor = vec4(c, 1.0);
}`, { tColor: { value: null }, uTex: { value: new THREE.Vector2() }, uOut: { value: new THREE.Vector2() }, uSeed: { value: 0 } });

  resizeGfx();
  addEventListener('resize', resizeGfx);
}

export function resizeGfx() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const dw = Math.max(8, Math.floor(innerWidth * dpr)), dh = Math.max(8, Math.floor(innerHeight * dpr));
  gfx.dw = dw; gfx.dh = dh;
  gfx.renderer.setSize(dw, dh, false);
  // Around 430 lines of big pixels on a desktop, never fewer than 2 screen pixels each.
  const texel = Math.max(2, dh / 430);
  const ih = Math.max(180, Math.round(dh / texel)), iw = Math.max(8, Math.round(dw * ih / dh));
  gfx.iw = iw; gfx.ih = ih;
  for (const k in gfx.rt) { gfx.rt[k].depthTexture?.dispose(); gfx.rt[k].dispose(); }
  const mk = (w, h, type, filter, depth) => {
    const t = new THREE.WebGLRenderTarget(w, h, { type, format: THREE.RGBAFormat, minFilter: filter, magFilter: filter, depthBuffer: !!depth, stencilBuffer: false, generateMipmaps: false });
    if (depth) { t.depthTexture = new THREE.DepthTexture(w, h); t.depthTexture.type = THREE.UnsignedIntType; }
    return t;
  };
  const HF = THREE.HalfFloatType, LI = THREE.LinearFilter, NE = THREE.NearestFilter;
  const T = gfx.rt;
  T.scene = mk(iw, ih, HF, NE, true);
  T.dof = mk(iw, ih, HF, LI, false);
  T.bA = mk(iw >> 1, ih >> 1, HF, LI, false); T.bA2 = mk(iw >> 1, ih >> 1, HF, LI, false);
  T.bB = mk(iw >> 2, ih >> 2, HF, LI, false); T.bB2 = mk(iw >> 2, ih >> 2, HF, LI, false);
  T.final = mk(iw, ih, THREE.UnsignedByteType, LI, false);
}

function fs(mat, target) { gfx.fsMesh.material = mat; gfx.renderer.setRenderTarget(target); gfx.renderer.render(gfx.fsScene, gfx.fsCam); }

const _v = new THREE.Vector3();
// Draw one frame. `focus` is the world point that stays sharp; `blur` scales the tilt-shift.
export function renderScene(scene, cam, { focus, blur = 1, exposure = 1, range = 0.035 } = {}) {
  const r = gfx.renderer, M = gfx.mats, T = gfx.rt;
  shared.uTime.value = gfx.time;
  r.setRenderTarget(T.scene); r.render(scene, cam);
  const px = M.dof.uniforms.uPx.value.set(1 / gfx.iw, 1 / gfx.ih);
  let u = M.dof.uniforms;
  u.tColor.value = T.scene.texture; u.tDepth.value = T.scene.depthTexture;
  const fz = focus ? _v.copy(focus).project(cam).z * 0.5 + 0.5 : 0.5;
  u.uDof.value.set(fz, range, range * 2.6, gfx.ih * 0.016 * blur);
  fs(M.dof, T.dof);
  u = M.bright.uniforms; u.tColor.value = T.dof.texture; u.uPx.value.copy(px); fs(M.bright, T.bA);
  u = M.blur.uniforms;
  const blurPass = (a, b, k) => {
    u.tColor.value = a.texture; u.uDir.value.set(k / a.width, 0); fs(M.blur, b);
    u.tColor.value = b.texture; u.uDir.value.set(0, k / a.height); fs(M.blur, a);
  };
  blurPass(T.bA, T.bA2, 1);
  u.tColor.value = T.bA.texture; u.uDir.value.set(1 / T.bB.width, 0); fs(M.blur, T.bB2);
  u.tColor.value = T.bB2.texture; u.uDir.value.set(0, 1 / T.bB.height); fs(M.blur, T.bB);
  blurPass(T.bB, T.bB2, 1.6);
  u = M.comp.uniforms; u.tColor.value = T.dof.texture; u.tBloomA.value = T.bA.texture; u.tBloomB.value = T.bB.texture;
  u.uLook.value.x = exposure; u.uFade.value.set(gfx.fade, gfx.flash, 0);
  fs(M.comp, T.final);
  u = M.up.uniforms; u.tColor.value = T.final.texture; u.uTex.value.set(gfx.iw, gfx.ih); u.uOut.value.set(gfx.dw, gfx.dh); u.uSeed.value = (gfx.time * 60 % 997) * 7.13;
  fs(M.up, null);
}

// Render a small model to a pixel-art picture (card art, relic icons). Returns a data URL.
let iconKit = null;
// `bg: null` leaves the backdrop clear, `spin` turns the object, `canvas` returns the canvas instead of a data URL.
export function renderIcon(object, w = 72, h = 54, { bg = 0x1a1626, zoom = 1, spin = 0, canvas = false } = {}) {
  if (!iconKit) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0x8fa8ff, 0x2a1c18, 1.3));
    const key = new THREE.DirectionalLight(0xffd9a0, 3.2); key.position.set(-3, 5, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0x5f7dff, 1.6); rim.position.set(4, 2, -4); scene.add(rim);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
    cam.position.set(3.2, 3.0, 5); cam.lookAt(0, 0, 0);
    iconKit = { scene, cam, holder: new THREE.Group() };
    scene.add(iconKit.holder);
  }
  const { scene, cam, holder } = iconKit;
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  holder.clear(); holder.add(object); object.rotation.y = spin; object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  object.position.sub(c);
  const half = Math.max(sz.x, sz.y, sz.z) * 0.62 / zoom, aspect = w / h;
  cam.left = -half * aspect; cam.right = half * aspect; cam.top = half; cam.bottom = -half; cam.updateProjectionMatrix();
  const r = gfx.renderer, prevFog = shared.uFog.value;
  shared.uFog.value = white;
  scene.background = bg === null ? null : new THREE.Color(bg);
  const alpha = r.getClearAlpha(); if (bg === null) r.setClearAlpha(0);
  // glow colours are HDR for the bloom; an 8-bit picture needs them pulled back into range
  const glow = object.userData.glow?.material, keep = glow && glow.color.clone();
  if (glow) glow.color.setScalar(0.25);
  r.setRenderTarget(rt); r.render(scene, cam);
  if (glow) glow.color.copy(keep);
  const buf = new Uint8Array(w * h * 4);
  r.readRenderTargetPixels(rt, 0, 0, w, h, buf);
  r.setRenderTarget(null); rt.dispose(); shared.uFog.value = prevFog; r.setClearAlpha(alpha);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(w, h);
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = ((h - 1 - y) * w + x) * 4, d = (y * w + x) * 4, t = (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
    // a vertical glow behind the object keeps the art from sitting on a flat backdrop
    for (let k = 0; k < 3; k++) img.data[d + k] = Math.min(255, Math.floor((buf[s + k] / 255) * 14 + t) / 14 * 255);
    img.data[d + 3] = bg === null ? (buf[s + 3] > 100 ? 255 : 0) : 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas ? cv : cv.toDataURL();
}

export { THREE };

// What drifts in a region's air: fireflies, spores, embers, snow, rain. One pool of specks follows the camera.
const MOTES = { drift: [0.25, 0.15, 0, 0.05], rise: [0.2, 0.2, 0.7, 0.05], fall: [0.5, 0.2, -0.9, 0.055], rain: [0.1, 0.05, -9, 0.03] }; // [sway, wander, lift, size]
export class Motes {
  constructor(scene, n = 150, box = 9, top = 5) {
    this.box = box; this.top = top;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.p = Array.from({ length: n }, (_, i) => ({ x: (hash2(i, 1, 7) * 2 - 1) * box, y: hash2(i, 2, 7) * top, z: (hash2(i, 3, 7) * 2 - 1) * box, ph: i * 2.4 }));
    this.m = new THREE.Matrix4(); this.c = new THREE.Color(); this.now = new THREE.Color(0);
    scene.add(this.mesh);
  }
  update(dt, t, target, look) {
    const [hex, how] = look.mote, [sway, wander, lift, size] = MOTES[how], rain = how === 'rain';
    this.now.lerp(this.c.set(hex), 1 - Math.exp(-dt * 2));
    this.mesh.material.color.copy(this.now).multiplyScalar(how === 'fall' ? 1.1 : 2.2);
    this.p.forEach((p, i) => {
      p.y += lift * dt; p.x += Math.sin(t * 0.7 + p.ph) * sway * dt + (rain ? -2.2 * dt : 0); p.z += Math.cos(t * 0.5 + p.ph * 1.3) * wander * dt;
      if (p.y > this.top) p.y -= this.top; if (p.y < 0) p.y += this.top; if (p.x < -this.box) p.x += 2 * this.box; if (p.x > this.box) p.x -= 2 * this.box;
      const tw = how === 'drift' ? 0.4 + 0.6 * Math.max(0, Math.sin(t * 1.7 + p.ph)) : 1;
      this.m.makeScale(size * tw, size * (rain ? 9 : 1) * tw, size * tw).setPosition(target.x + p.x, p.y + 0.2, target.z + p.z);
      this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

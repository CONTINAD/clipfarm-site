// The farm: an endless tunnel of phones. Every ring is a slot reel that spins and lands.
import * as THREE from '../vendor/three.module.min.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { clipVert, clipFrag } from './clipshader.js?v=4';

const BONE = new THREE.Color('#ECE8DF');

export function createTunnel(canvas, opts = {}) {
  const small = innerWidth < 800;
  const reduce = opts.reduce;
  const RINGS = small ? 16 : 22;
  const PER = small ? 12 : 16;
  const R = small ? 3.6 : 4.6;
  const GAP = 2.15;
  const DEPTH = RINGS * GAP;
  const TILT = 0.62;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = BONE;
  scene.fog = new THREE.Fog(BONE, 13, DEPTH - 4);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;

  const camera = new THREE.PerspectiveCamera(small ? 70 : 56, 1, 0.1, 120);

  // phone body: rounded slab
  const W = 0.9, H = 1.62, RAD = 0.13;
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2 + RAD, -H / 2);
  shape.lineTo(W / 2 - RAD, -H / 2); shape.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + RAD);
  shape.lineTo(W / 2, H / 2 - RAD); shape.quadraticCurveTo(W / 2, H / 2, W / 2 - RAD, H / 2);
  shape.lineTo(-W / 2 + RAD, H / 2); shape.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - RAD);
  shape.lineTo(-W / 2, -H / 2 + RAD); shape.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + RAD, -H / 2);
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 3, curveSegments: 6 });
  bodyGeo.translate(0, 0, -0.07);
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.18, metalness: 0.55, envMapIntensity: 1.4 });
  const screenGeo = new THREE.PlaneGeometry(0.82, 1.5);
  const seeds = new Float32Array(RINGS * PER);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.floor(Math.random() * 16) + 0.5; // atlas tile per phone
  screenGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  // clip atlas: one 4x4 video of 16 real clips (Mixkit, see CREDITS.md), copied into a mipmapped canvas so far phones stay clean
  const TW = small ? 96 : 256, TH = Math.round(TW * 1.5 / 0.82);
  const atlas = document.createElement('canvas'); atlas.width = TW * 4; atlas.height = TH * 4;
  const actx = atlas.getContext('2d');
  const tex = new THREE.CanvasTexture(atlas);
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const vid = document.createElement('video');
  vid.muted = true; vid.loop = true; vid.playsInline = true; vid.preload = 'auto'; vid.crossOrigin = 'anonymous';
  vid.src = small ? 'assets/clips/atlas-s.mp4' : 'assets/clips/atlas.mp4';
  const poster = new Image(); poster.src = small ? 'assets/clips/atlas-s.jpg' : 'assets/clips/atlas.jpg';
  poster.onload = () => { if (vid.readyState < 2) { actx.drawImage(poster, 0, 0, atlas.width, atlas.height); tex.needsUpdate = true; } };
  if (!reduce) vid.play().catch(() => {});
  else vid.addEventListener('loadeddata', () => { actx.drawImage(vid, 0, 0, atlas.width, atlas.height); tex.needsUpdate = true; }, { once: true });
  let lastVT = -1;
  const paintAtlas = () => {
    if (vid.readyState < 2 || vid.currentTime === lastVT) return;
    lastVT = vid.currentTime;
    actx.drawImage(vid, 0, 0, atlas.width, atlas.height);
    tex.needsUpdate = true;
  };
  const uniforms = {
    uAtlas: { value: tex },
    uTime: { value: 0 }, uHot: { value: 0 },
    uFog: { value: new THREE.Vector3(BONE.r, BONE.g, BONE.b) },
    uFogNear: { value: 13 }, uFogFar: { value: DEPTH - 4 },
  };
  // the fog colour as written in CSS (shader writes raw sRGB values)
  uniforms.uFog.value.set(0xEC / 255, 0xE8 / 255, 0xDF / 255);
  const screenMat = new THREE.ShaderMaterial({ vertexShader: clipVert, fragmentShader: clipFrag, uniforms });

  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, RINGS * PER);
  const screens = new THREE.InstancedMesh(screenGeo, screenMat, RINGS * PER);
  bodies.frustumCulled = screens.frustumCulled = false;
  bodies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  screens.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(bodies, screens);

  // base orientation of each slot (ring angle 0), phones lean toward the camera
  const base = [];
  for (let j = 0; j < PER; j++) {
    const th = (j / PER) * Math.PI * 2;
    const n = new THREE.Vector3(-Math.cos(th), -Math.sin(th), 0);
    const k = new THREE.Vector3(0, 0, 1);
    const facing = n.clone().multiplyScalar(Math.cos(TILT)).add(k.clone().multiplyScalar(Math.sin(TILT)));
    const up = k.clone().multiplyScalar(-Math.cos(TILT)).add(n.clone().multiplyScalar(Math.sin(TILT)));
    const right = new THREE.Vector3().crossVectors(up, facing);
    const m = new THREE.Matrix4().makeBasis(right, up, facing);
    m.setPosition(Math.cos(th) * R, Math.sin(th) * R, 0);
    base.push(m);
  }

  const rings = [];
  for (let i = 0; i < RINGS; i++) {
    rings.push({ z: -i * GAP - 1.5, ang: Math.random() * 6.28, from: 0, to: 0, t0: 0, dur: 0, dir: i % 2 ? 1 : -1 });
    rings[i].from = rings[i].to = rings[i].ang;
  }

  const rz = new THREE.Matrix4(), tr = new THREE.Matrix4(), m = new THREE.Matrix4(), off = new THREE.Matrix4().makeTranslation(0, 0, 0.012);
  const state = { vel: 0, speed: 1.1, warp: 0, time: 0, running: true, visible: true, spinAt: 2.2, onLand: null, mx: 0, my: 0, cx: 0, cy: 0 };
  const easeOutBack = (x) => { const c1 = 1.25, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

  function spin() {
    const step = (Math.PI * 2) / PER;
    rings.forEach((r) => {
      r.from = r.ang;
      r.to = Math.round((r.ang + r.dir * step * (4 + Math.floor(Math.random() * 6))) / step) * step;
      r.t0 = state.time + Math.random() * 0.15 + Math.max(0, -r.z) * 0.028;
      r.dur = 1.1 + Math.random() * 0.25;
    });
    const last = Math.max(...rings.map((r) => r.t0 + r.dur));
    setTimeout(() => state.onLand && state.onLand(), (last - state.time) * 1000 * 0.75);
  }

  const stretch = new THREE.Matrix4();
  function layout() {
    const k = 1 + state.warp * state.warp * 5 + Math.abs(state.vel) * 0.35;
    stretch.makeScale(1 / Math.sqrt(k), k, 1);
    for (let i = 0; i < RINGS; i++) {
      const r = rings[i];
      rz.makeRotationZ(r.ang);
      tr.makeTranslation(0, 0, r.z);
      for (let j = 0; j < PER; j++) {
        m.multiplyMatrices(tr, rz).multiply(base[j]).multiply(stretch);
        bodies.setMatrixAt(i * PER + j, m);
        m.multiply(off);
        screens.setMatrixAt(i * PER + j, m);
      }
    }
    bodies.instanceMatrix.needsUpdate = screens.instanceMatrix.needsUpdate = true;
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  let last = performance.now(), frameN = 0;
  const frameTimes = [];
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (state.running && state.visible) {
      frame(dt);
      frameTimes.push(dt); if (frameTimes.length > 120) frameTimes.shift();
    }
    requestAnimationFrame(tick);
  }

  function frame(dt) {
    state.time += dt;
    uniforms.uTime.value = state.time;
    if ((frameN++ & 1) === 0) paintAtlas();
    const v = state.speed + state.warp * 38;
    for (const r of rings) {
      r.z += v * dt;
      if (r.z > 1.5) { r.z -= DEPTH; r.ang = r.from = r.to = r.to; }
      if (r.dur) {
        const k = Math.min(1, Math.max(0, (state.time - r.t0) / r.dur));
        r.ang = r.from + (r.to - r.from) * easeOutBack(k);
        if (k >= 1) { r.ang = r.to; r.dur = 0; }
      } else {
        r.ang += r.dir * dt * 0.03;
      }
      r.ang += r.dir * state.vel * dt * 2.2;
    }
    if (!reduce && state.time > state.spinAt && state.warp < 0.05) { spin(); state.spinAt = state.time + 4.6; }
    state.cx += (state.mx - state.cx) * 0.04; state.cy += (state.my - state.cy) * 0.04;
    camera.position.set(state.cx * 0.5, state.cy * 0.35, 0);
    camera.rotation.set(state.cy * 0.05, -state.cx * 0.07, state.time * 0.02 + state.warp * 1.4);
    camera.fov = (small ? 70 : 56) + state.warp * 30;
    camera.updateProjectionMatrix();
    layout();
    renderer.render(scene, camera);
  }

  // anchors for DOM tags: screen position of a phone (ring i, slot j)
  const tmp = new THREE.Vector3();
  function project(i, j) {
    const r = rings[i];
    rz.makeRotationZ(r.ang); tr.makeTranslation(0, 0, r.z);
    m.multiplyMatrices(tr, rz).multiply(base[j]);
    tmp.setFromMatrixPosition(m);
    const z = r.z;
    tmp.project(camera);
    return { x: (tmp.x * 0.5 + 0.5) * canvas.clientWidth, y: (-tmp.y * 0.5 + 0.5) * canvas.clientHeight, z, behind: tmp.z > 1 };
  }

  addEventListener('resize', resize);
  addEventListener('pointermove', (e) => { state.mx = (e.clientX / innerWidth - 0.5) * 2; state.my = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
  document.addEventListener('visibilitychange', () => { state.visible = !document.hidden; last = performance.now(); if (!reduce) (state.visible ? vid.play().catch(() => {}) : vid.pause()); });
  resize();
  layout();
  frame(0.016);
  if (!reduce) requestAnimationFrame(tick);

  return {
    state, rings, RINGS, PER, project, spin,
    setWarp: (w) => { state.warp = w; if (reduce) frame(0); },
    setRunning: (on) => { state.running = on; last = performance.now(); },
    fps: () => frameTimes.length ? 1 / (frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length) : 0,
    renderOnce: () => frame(0),
  };
}

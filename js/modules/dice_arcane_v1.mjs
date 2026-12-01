/* CHRONUS Arcane Dice v1 — apresentação 3D de resultados já calculados.
 * A animação consome somente {sides,value,determination}; nunca sorteia nem avalia resultados.
 */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/+esm';
import { gsap } from 'https://cdn.jsdelivr.net/npm/gsap@3.15.1/+esm';
import { createDieDefinition } from '../../dice-lab/dice-shapes.js';

const STAGE_ID = 'chronus-dice-stage';
const SCALE = 0.78;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer = null;
let scene = null;
let camera = null;
let world = null;
let active = [];
let raf = 0;
let lastFrame = 0;
let cleanupTimer = 0;
let revealCall = null;
let initialized = false;
let available = false;

let arcaneFx = null;
let stageRing = null;
let audioContext = null;

function playSpellSound() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    audioContext ||= new AudioContextClass();
    if (audioContext.state === 'suspended') audioContext.resume();
    const ctx = audioContext;
    const now = ctx.currentTime;

    // Sopro arcano: ruído filtrado que cresce e se dissolve em brilho.
    const length = Math.floor(ctx.sampleRate * 0.9);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.42);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.82);
    filter.Q.value = 0.7;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.13, now + 0.16);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    noise.connect(filter).connect(noiseGain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.92);

    // Duas notas cristalinas dão identidade de feitiço sem ficar estridentes.
    [392, 587.33].forEach((frequency, index) => {
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      tone.type = index ? 'sine' : 'triangle';
      tone.frequency.setValueAtTime(frequency * 0.72, now + 0.08);
      tone.frequency.exponentialRampToValueAtTime(frequency, now + 0.48);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(index ? 0.045 : 0.035, now + 0.22);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
      tone.connect(gain).connect(ctx.destination);
      tone.start(now + 0.04);
      tone.stop(now + 1.08);
    });

    // Pequeno impacto mágico sincronizado com a revelação dos resultados.
    const impact = ctx.createOscillator();
    const impactGain = ctx.createGain();
    impact.type = 'sine';
    impact.frequency.setValueAtTime(180, now + 1.58);
    impact.frequency.exponentialRampToValueAtTime(72, now + 1.92);
    impactGain.gain.setValueAtTime(0.0001, now + 1.58);
    impactGain.gain.exponentialRampToValueAtTime(0.12, now + 1.62);
    impactGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.0);
    impact.connect(impactGain).connect(ctx.destination);
    impact.start(now + 1.58);
    impact.stop(now + 2.02);
  } catch (error) {
    console.debug('CHRONUS Spell Audio: áudio indisponível neste navegador.', error);
  }
}

function createArcaneFx() {
  const group = new THREE.Group();
  const rings = [];
  [
    { radius: 1.75, color: 0x9b70ff, opacity: 0.82, speed: 0.42 },
    { radius: 2.08, color: 0xd7b66e, opacity: 0.92, speed: -0.28 },
    { radius: 2.42, color: 0x8055d8, opacity: 0.62, speed: 0.18 }
  ].forEach((spec, index) => {
    const mesh = new THREE.Mesh(
      new THREE.TorusGeometry(spec.radius, index === 1 ? 0.018 : 0.012, 8, 144),
      new THREE.MeshBasicMaterial({ color: spec.color, transparent: true, opacity: 0 })
    );
    mesh.rotation.x = Math.PI / 2;
    mesh.position.y = -0.075 + index * 0.004;
    mesh.userData = { baseOpacity: spec.opacity, speed: spec.speed };
    group.add(mesh);
    rings.push(mesh);
  });

  const runeMaterial = new THREE.LineBasicMaterial({ color: 0xf0d18a, transparent: true, opacity: 0 });
  for (let i = 0; i < 24; i += 1) {
    const angle = (i / 24) * Math.PI * 2;
    const radius = 2.08;
    const inner = new THREE.Vector3(Math.cos(angle) * (radius - 0.12), -0.055, Math.sin(angle) * (radius - 0.12));
    const outer = new THREE.Vector3(Math.cos(angle) * (radius + (i % 3 === 0 ? 0.16 : 0.07)), -0.055, Math.sin(angle) * (radius + (i % 3 === 0 ? 0.16 : 0.07)));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([inner, outer]), runeMaterial.clone());
    group.add(line);
  }

  const count = 220;
  const positions = new Float32Array(count * 3);
  const velocities = [];
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.2 + Math.random() * 2.0;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = -0.02 + Math.random() * 0.8;
    positions[i * 3 + 2] = Math.sin(angle) * radius;
    velocities.push({ rise: 0.25 + Math.random() * 0.85, drift: (Math.random() - 0.5) * 0.18 });
  }
  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const particleMaterial = new THREE.PointsMaterial({
    color: 0xd8b7ff, size: 0.085, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const particles = new THREE.Points(particleGeometry, particleMaterial);
  group.add(particles);
  scene.add(group);
  const glow = new THREE.PointLight(0x9c70ff, 0, 12);
  glow.position.set(0, 1.4, 0);
  scene.add(glow);
  return { group, rings, particles, velocities, glow, startedAt: 0 };
}

function igniteArcaneFx() {
  if (!arcaneFx) arcaneFx = createArcaneFx();
  arcaneFx.startedAt = performance.now();
  arcaneFx.group.visible = true;
  if (stageRing) stageRing.visible = true;
  document.getElementById(STAGE_ID)?.setAttribute('data-arcane-base-ring', 'visible');
  arcaneFx.glow.intensity = 12;
  arcaneFx.rings.forEach(ring => { ring.material.opacity = ring.userData.baseOpacity; });
  arcaneFx.group.children.forEach(child => {
    if (child.material && child.material.color && child.type === 'Line') child.material.opacity = 0.82;
  });
  arcaneFx.particles.material.opacity = 0.95;
}

function updateArcaneFx(now, dt) {
  if (!arcaneFx || !arcaneFx.startedAt) return;
  const elapsed = (now - arcaneFx.startedAt) / 1000;
  // Mantém a conjuração visível por pelo menos 7s após os dados assentarem (~2.43s após o início).
  // Só então inicia o desaparecimento suave dos anéis, runas, brilho e partículas.
  const fade = Math.max(0, 1 - Math.max(0, elapsed - 9.55) / 1.25);
  // Os próprios dados e suas faces acompanham o fade dos efeitos, sem alterar os valores.
  active.forEach(item => {
    item.mesh.traverse(object => {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.filter(Boolean).forEach(material => {
        if (material.userData.arcaneBaseOpacity === undefined) {
          material.userData.arcaneBaseOpacity = material.opacity ?? 1;
        }
        material.transparent = true;
        material.depthWrite = false;
        material.opacity = material.userData.arcaneBaseOpacity * fade;
      });
    });
  });
  if (stageRing) stageRing.material.opacity = 0.46 * fade;
  arcaneFx.rings.forEach(ring => {
    ring.rotation.z += ring.userData.speed * dt;
    ring.material.opacity = ring.userData.baseOpacity * fade * (0.82 + Math.sin(elapsed * 8) * 0.18);
  });
  arcaneFx.glow.intensity = 12 * fade * (0.75 + Math.sin(elapsed * 10) * 0.25);
  const attr = arcaneFx.particles.geometry.attributes.position;
  for (let i = 0; i < arcaneFx.velocities.length; i += 1) {
    const y = i * 3 + 1;
    attr.array[y] += arcaneFx.velocities[i].rise * dt;
    attr.array[i * 3] += arcaneFx.velocities[i].drift * dt;
    if (attr.array[y] > 2.8) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.1 + Math.random() * 2.0;
      attr.array[i * 3] = Math.cos(angle) * radius;
      attr.array[y] = 0;
      attr.array[i * 3 + 2] = Math.sin(angle) * radius;
    }
  }
  attr.needsUpdate = true;
  arcaneFx.particles.material.opacity = 0.95 * fade;
  if (elapsed > 10.85) {
    arcaneFx.group.visible = false;
    arcaneFx.glow.intensity = 0;
    if (stageRing) { stageRing.visible = false; stageRing.material.opacity = 0; }
    document.getElementById(STAGE_ID)?.setAttribute('data-arcane-base-ring', 'hidden');
    arcaneFx.startedAt = 0;
  }
}

function textureFor(value) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.font = '700 174px Georgia';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#f4d48b';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#fff0c8';
  ctx.fillText(String(value), 128, 132);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function disposeObjects() {
  revealCall?.kill?.();
  revealCall = null;
  active.forEach(item => {
    item.tween?.kill?.();
    world?.removeBody(item.body);
    scene?.remove(item.mesh);
    item.mesh.traverse(object => {
      object.geometry?.dispose?.();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.filter(Boolean).forEach(material => {
        material.map?.dispose?.();
        material.dispose?.();
      });
    });
  });
  active = [];
  gsap.killTweensOf(active);
}

function ensureScene() {
  if (available) return true;
  const stage = document.getElementById(STAGE_ID);
  if (!stage) return false;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    syncStageBounds();
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    stage.appendChild(renderer.domElement);
    stage.classList.add('is-arcane-3d');

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x090a0c, 0.035);
    camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 80);
    camera.position.set(0, 6.2, 12.5);
    camera.lookAt(0, 1.15, 0);
    if (window.innerWidth / window.innerHeight < 0.72) {
      camera.position.set(0, 12.5, 24);
      camera.lookAt(0, 1.1, 0);
    }
    scene.add(new THREE.HemisphereLight(0xc8d7ee, 0x49331f, 2.5));
    const key = new THREE.DirectionalLight(0xffdf9a, 4.2);
    key.position.set(-3, 8, 5);
    scene.add(key);
    const rim = new THREE.PointLight(0x9c70ff, 30, 18);
    rim.position.set(4, 3, -4);
    scene.add(rim);

    stageRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.65, 0.012, 8, 120),
      new THREE.MeshBasicMaterial({ color: 0xc5a05b, transparent: true, opacity: 0 })
    );
    stageRing.rotation.x = Math.PI / 2;
    stageRing.position.y = -0.12;
    stageRing.visible = false;
    scene.add(stageRing);

    world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
    world.broadphase = new CANNON.SAPBroadphase(world);
    world.allowSleep = true;
    world.defaultContactMaterial.friction = 0.34;
    world.defaultContactMaterial.restitution = 0.32;
    const floor = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    floor.position.y = -0.12;
    world.addBody(floor);

    window.addEventListener('resize', resize);
    window.addEventListener('scroll', resize, true);
    available = true;
    return true;
  } catch (error) {
    console.warn('CHRONUS Arcane Dice: WebGL indisponível; mantendo animação SVG.', error);
    stage.classList.remove('is-arcane-3d');
    renderer?.dispose?.();
    renderer = null;
    return false;
  }
}

function syncStageBounds() {
  const stage = document.getElementById(STAGE_ID);
  const controls = document.querySelector('.chronus-dice-controls');
  if (!stage || !controls || !renderer || !camera) return;
  const bounds = controls.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  Object.assign(stage.style, {
    left: `${bounds.left}px`, top: `${bounds.top}px`,
    width: `${bounds.width}px`, height: `${bounds.height}px`,
    right: 'auto', bottom: 'auto'
  });
  const portrait = bounds.width / bounds.height < 0.72;
  camera.aspect = bounds.width / bounds.height;
  camera.position.set(0, portrait ? 8.4 : 5.2, portrait ? 17 : 10.8);
  camera.lookAt(0, portrait ? 0.9 : 0.85, 0);
  camera.updateProjectionMatrix();
  renderer.setSize(Math.floor(bounds.width), Math.floor(bounds.height));
}

function resize() {
  syncStageBounds();
}

function finalOrientation(item) {
  const index = item.definition.values.indexOf(item.value);
  const normal = item.normals[index];
  const align = new THREE.Quaternion().setFromUnitVectors(normal, new THREE.Vector3(0, 1, 0));
  const up = new THREE.Vector3(0, 1, 0);
  const cameraUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  const desiredUp = cameraUp.addScaledVector(up, -cameraUp.dot(up)).normalize();
  const labelUp = item.labelUps[index].clone().applyQuaternion(align);
  labelUp.addScaledVector(up, -labelUp.dot(up)).normalize();
  const angle = Math.atan2(
    up.dot(new THREE.Vector3().crossVectors(labelUp, desiredUp)),
    labelUp.dot(desiredUp)
  );
  return new THREE.Quaternion().setFromAxisAngle(up, angle).multiply(align);
}

function makeDie(die, index, total) {
  const portrait = window.innerWidth / window.innerHeight < 0.72;
  const dieScale = portrait ? 0.86 : SCALE;
  const kind = 'd' + Number(die.sides);
  const definition = createDieDefinition(kind);
  const positions = [];
  definition.faces.forEach(face => {
    for (let i = 1; i < face.indices.length - 1; i += 1) {
      [face.indices[0], face.indices[i], face.indices[i + 1]].forEach(vertexIndex => {
        const vertex = definition.vertices[vertexIndex];
        positions.push(vertex[0] * dieScale, vertex[1] * dieScale, vertex[2] * dieScale);
      });
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshPhysicalMaterial({
    color: die.determination ? 0x65513b : 0x51432f,
    metalness: 0.5,
    roughness: 0.32,
    clearcoat: 0.72,
    clearcoatRoughness: 0.2,
    flatShading: true
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  scene.add(mesh);

  const normals = [];
  const labelUps = [];
  definition.faces.forEach((face, faceIndex) => {
    const normal = new THREE.Vector3(...face.normal).normalize();
    normals.push(normal);
    const points = face.indices.map(vertexIndex => {
      const vertex = definition.vertices[vertexIndex];
      return new THREE.Vector3(vertex[0] * dieScale, vertex[1] * dieScale, vertex[2] * dieScale);
    });
    const edge = new THREE.BufferGeometry().setFromPoints([...points, points[0]]);
    mesh.add(new THREE.Line(edge, new THREE.LineBasicMaterial({ color: 0xe5c47c, transparent: true, opacity: 0.9 })));

    const center = new THREE.Vector3(...face.centroid).multiplyScalar(dieScale);
    const labelSize = kind === 'd4' ? 0.66 : Math.max(0.28, Math.min(0.48, definition.inradius * dieScale * 0.86));
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(labelSize, labelSize),
      new THREE.MeshBasicMaterial({ map: textureFor(definition.values[faceIndex]), transparent: true, depthWrite: false, side: THREE.DoubleSide })
    );
    label.position.copy(center).addScaledVector(normal, 0.018);
    const screenUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    let labelUp = screenUp.clone().addScaledVector(normal, -screenUp.dot(normal));
    if (labelUp.lengthSq() < 0.0001) labelUp = new THREE.Vector3(0, 0, 1).addScaledVector(normal, -normal.z);
    labelUp.normalize();
    labelUps.push(labelUp.clone());
    const right = new THREE.Vector3().crossVectors(labelUp, normal).normalize();
    label.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, labelUp, normal));
    mesh.add(label);
  });

  const vertices = definition.vertices.map(vertex => new CANNON.Vec3(vertex[0] * dieScale, vertex[1] * dieScale, vertex[2] * dieScale));
  const shape = new CANNON.ConvexPolyhedron({ vertices, faces: definition.faces.map(face => face.indices) });
  const body = new CANNON.Body({
    mass: 1,
    shape,
    material: new CANNON.Material({ friction: 0.34, restitution: 0.32 }),
    linearDamping: 0.2,
    angularDamping: 0.18
  });
  const columns = portrait ? Math.min(2, total) : total;
  const rows = Math.ceil(total / columns);
  const column = index % columns;
  const row = Math.floor(index / columns);
  const x = (column - (columns - 1) / 2) * (portrait ? 3.0 : Math.min(2, 10 / Math.max(total, 1)));
  const z = portrait ? (row - (rows - 1) / 2) * 5.2 : 0;
  body.position.set(x + (Math.random() - 0.5) * 0.25, 3.2 + index * 0.12, z + (Math.random() - 0.5) * (portrait ? 0.12 : 0.35));
  body.velocity.set((Math.random() - 0.5) * 2.6, 1.2, (Math.random() - 0.5) * 2.6);
  body.angularVelocity.set(4 + Math.random() * 4, 4 + Math.random() * 5, 3 + Math.random() * 5);
  body.quaternion.setFromEuler(Math.random() * 2, Math.random() * 2, Math.random() * 2);
  world.addBody(body);
  mesh.position.set(body.position.x, body.position.y, body.position.z);
  return { mesh, body, definition, normals, labelUps, value: Number(die.value), x, z, dieScale };
}

function animateResult(dice) {
  if (!Array.isArray(dice) || !dice.length) return;
  playSpellSound();
  if (reducedMotion()) return;
  if (!ensureScene()) return;
  window.clearTimeout(cleanupTimer);
  disposeObjects();

  const values = dice.filter(item =>
    [4, 6, 8, 10, 12].includes(Number(item.sides)) &&
    Number.isInteger(Number(item.value)) &&
    Number(item.value) >= 1 &&
    Number(item.value) <= Number(item.sides)
  );
  if (!values.length) return;

  try {
    active = values.map((item, index) => makeDie(item, index, values.length));
    // O canvas pode reter o último frame do WebGL; reexibe somente durante a rolagem.
    if (renderer?.domElement) renderer.domElement.style.visibility = 'visible';
  } catch (error) {
    console.warn('CHRONUS Arcane Dice: falha na geometria; mantendo animação SVG.', error);
    document.getElementById(STAGE_ID)?.classList.remove('is-arcane-3d');
    disposeObjects();
    return;
  }

  syncStageBounds();
  igniteArcaneFx();

  if (!raf) {
    lastFrame = 0;
    raf = requestAnimationFrame(frame);
  }

  revealCall = gsap.delayedCall(1.65, () => {
    active.forEach(item => {
      const start = item.mesh.quaternion.clone();
      const target = finalOrientation(item);
      const proxy = { progress: 0 };
      const restY = item.definition.inradius * item.dieScale - 0.12 + 0.025;
      item.body.sleep();
      item.tween = gsap.to(proxy, {
        progress: 1,
        duration: 0.78,
        ease: 'power3.inOut',
        onUpdate: () => {
          item.mesh.quaternion.copy(start).slerp(target, proxy.progress);
          item.mesh.position.set(item.x, restY, item.z);
        },
        onComplete: () => {
          item.mesh.quaternion.copy(target);
          item.mesh.position.set(item.x, restY, item.z);
          item.body.position.set(item.x, restY, item.z);
          item.body.quaternion.set(target.x, target.y, target.z, target.w);
          item.body.velocity.setZero();
          item.body.angularVelocity.setZero();
        }
      });
    });
    cleanupTimer = window.setTimeout(() => {
      document.getElementById(STAGE_ID)?.classList.remove('is-active');
      disposeObjects();
      // Limpeza final explícita: não deixa pixels do último frame (incluindo linhas douradas) congelados.
      if (stageRing) { stageRing.visible = false; stageRing.material.opacity = 0; }
      if (arcaneFx) arcaneFx.group.visible = false;
      renderer?.clear(true, true, true);
      if (renderer?.domElement) renderer.domElement.style.visibility = 'hidden';
      document.getElementById(STAGE_ID)?.setAttribute('data-arcane-canvas', 'hidden');
      revealCall = null;
      cancelAnimationFrame(raf);
      raf = 0;
    // 7s de leitura após o assentamento dos dados + 1,25s para a saída visual.
    // O delayedCall começa no início da revelação; o tween leva 0,78s para assentar.
    }, 9680);
  });
  document.getElementById(STAGE_ID)?.classList.add('is-active');
}

function frame(now) {
  const dt = Math.min((now - lastFrame) / 1000 || 0, 1 / 30);
  lastFrame = now;
  if (world && active.length) {
    const moving = active.some(item => item.body.sleepState !== CANNON.Body.SLEEPING);
    if (moving) {
      world.step(1 / 60, dt, 3);
      active.forEach(item => {
        item.mesh.position.set(item.body.position.x, item.body.position.y, item.body.position.z);
        item.mesh.quaternion.set(item.body.quaternion.x, item.body.quaternion.y, item.body.quaternion.z, item.body.quaternion.w);
      });
    }
  }
  updateArcaneFx(now, dt);
  renderer?.render(scene, camera);
  raf = requestAnimationFrame(frame);
}

export function init() {
  if (initialized) return available;
  initialized = true;
  const stage = document.getElementById(STAGE_ID);
  if (!stage) return false;
  window.addEventListener('chronus:dice-result', event => {
    animateResult(event.detail?.dice);
  });
  window.addEventListener('pagehide', () => {
    window.clearTimeout(cleanupTimer);
    cancelAnimationFrame(raf);
    disposeObjects();
    if (audioContext && audioContext.state !== 'closed') audioContext.close();
    audioContext = null;
    if (arcaneFx) { scene?.remove(arcaneFx.group); scene?.remove(arcaneFx.glow); }
    if (stageRing) { scene?.remove(stageRing); stageRing.geometry.dispose(); stageRing.material.dispose(); }
    arcaneFx = null;
    stageRing = null;
    renderer?.dispose?.();
    renderer?.forceContextLoss?.();
    renderer = null;
    available = false;
  }, { once: true });
  return true;
}

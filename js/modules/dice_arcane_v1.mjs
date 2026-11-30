/* CHRONUS Arcane Dice v1 — apresentação 3D de resultados já calculados.
 * A animação consome somente {sides,value,determination}; nunca sorteia nem avalia resultados.
 */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/+esm';
import { gsap } from 'https://cdn.jsdelivr.net/npm/gsap@3.15.1/+esm';
import { createDieDefinition } from '../../dice-lab/dice-shapes.js';

const STAGE_ID = 'chronus-dice-stage';
const SCALE = 1.05;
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
    renderer.setSize(window.innerWidth, window.innerHeight);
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

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.65, 0.012, 8, 120),
      new THREE.MeshBasicMaterial({ color: 0xc5a05b, transparent: true, opacity: 0.46 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.12;
    scene.add(ring);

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

function resize() {
  if (!renderer || !camera) return;
  const portrait = window.innerWidth / window.innerHeight < 0.72;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.position.set(0, portrait ? 10.2 : 6.2, portrait ? 19.5 : 12.5);
  camera.lookAt(0, portrait ? 1.0 : 1.15, 0);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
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
  if (!Array.isArray(dice) || !dice.length || reducedMotion()) return;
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
  } catch (error) {
    console.warn('CHRONUS Arcane Dice: falha na geometria; mantendo animação SVG.', error);
    document.getElementById(STAGE_ID)?.classList.remove('is-arcane-3d');
    disposeObjects();
    return;
  }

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
      revealCall = null;
      cancelAnimationFrame(raf);
      raf = 0;
    }, 4300);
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
    renderer?.dispose?.();
    renderer?.forceContextLoss?.();
    renderer = null;
    available = false;
  }, { once: true });
  return true;
}

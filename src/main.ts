import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Game } from './engine/core/Game.js';
import { GameEngine } from './engine/api/GameEngine.js';
import { ConstraintType } from './engine/physics/types.js';
import { CharacterController } from './engine/physics/CharacterController.js';
import { PhysicsWorld } from './engine/physics/PhysicsWorld.js';
import { ParticleSystem } from './engine/renderer/Particles.js';
import { Camera } from './engine/camera/Camera.js';
import { Terrain } from './engine/renderer/Terrain.js';
import { Profiler } from './engine/debug/Profiler.js';
import { DebugController } from './engine/debug/DebugController.js';

// ============================================================
// INIT
// ============================================================
const game = new Game({ canvasId: 'game-canvas', antialias: true });
const scene = game.scene;
const threeCamera = game.camera;
const renderer = game.renderer;

const engine = new GameEngine();
engine.createScene({ name: 'sandbox', physics: { gravity: [0, -15, 0], substeps: 3 } });
const physWorld = (engine as any).physics as PhysicsWorld;

const cam = new Camera(window.innerWidth, window.innerHeight);
cam.setPosition(0, 12, 18).setTarget(0, 0, 0);
const particles = new ParticleSystem();
const profiler = new Profiler();
const debug = new DebugController();

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, threeCamera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.6, 0.3, 0.85);
composer.addPass(bloomPass);

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  threeCamera.aspect = w / h;
  threeCamera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  cam.resize(w, h);
});

// ============================================================
// CROSSHAIR (P0-2)
// ============================================================
const crosshair = document.createElement('div');
crosshair.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);pointer-events:none;z-index:200;';
crosshair.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.7)" stroke-width="1.5">
  <line x1="12" y1="4" x2="12" y2="10"/><line x1="12" y1="14" x2="12" y2="20"/>
  <line x1="4" y1="12" x2="10" y2="12"/><line x1="14" y1="12" x2="20" y2="12"/>
  <circle cx="12" cy="12" r="2" stroke-opacity="0.4"/>
</svg>`;
document.body.appendChild(crosshair);

// ============================================================
// AUDIO CONTEXT TOOLTIP
// ============================================================
const audioTip = document.createElement('div');
audioTip.style.cssText = 'position:fixed;bottom:50px;left:50%;transform:translateX(-50%);color:#fff;font:13px monospace;background:rgba(0,0,0,0.7);padding:6px 16px;border-radius:6px;z-index:200;pointer-events:none;transition:opacity 0.5s;';
audioTip.textContent = '点击画面启用声音';
document.body.appendChild(audioTip);

// ============================================================
// SCENE SETUP
// ============================================================
const terrain = new Terrain({ width: 30, depth: 30, segments: 30 });
const heightData = new Float32Array(31 * 31);
for (let i = 0; i < heightData.length; i++) {
  const ix = i % 31;
  const iz = Math.floor(i / 31);
  const x = (ix / 30) * 30 - 15;
  const z = (iz / 30) * 30 - 15;
  heightData[i] = Math.sin(x * 0.3) * Math.cos(z * 0.3) * 1.5 + Math.sin(x * 0.1 + z * 0.1) * 0.5;
}
terrain.setHeightMap(heightData);

const terrainGeo = new THREE.PlaneGeometry(30, 30, 30, 30);
terrainGeo.rotateX(-Math.PI / 2);
const terrainVerts = terrainGeo.attributes.position;
for (let i = 0; i < 31; i++) {
  for (let j = 0; j < 31; j++) {
    const idx = i * 31 + j;
    terrainVerts.setY(idx, terrain.getHeightAtVertex(j, i));
  }
}
terrainGeo.computeVertexNormals();
const terrainMesh = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ color: 0x3a5a3a, roughness: 0.8 }));
terrainMesh.receiveShadow = true;
scene.add(terrainMesh);

// Large flat ground physics body (covers full terrain area)
physWorld.createBody({ mass: 0, position: [0, -0.5, 0], shape: { type: 'box', size: [30, 1, 30] } });

const dirLight = new THREE.DirectionalLight(0xffeedd, 1.4);
dirLight.position.set(8, 20, 12);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
scene.add(dirLight);
scene.add(new THREE.AmbientLight(0x8899bb, 0.5));
const ptLight = new THREE.PointLight(0xff6633, 0.8, 25);
ptLight.position.set(-5, 6, -5);
scene.add(ptLight);
scene.add(new THREE.HemisphereLight(0x88aaff, 0x443322, 0.3));
scene.fog = new THREE.FogExp2(0x0a0a1a, 0.015);

// ============================================================
// CHARACTER
// ============================================================
const character = new CharacterController(physWorld, {
  position: [0, 3, 0], maxSpeed: 8, jumpForce: 12, acceleration: 30,
});
const charMesh = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.3, 1.5, 8, 16),
  new THREE.MeshStandardMaterial({ color: 0x44ee88, emissive: 0x114422 }),
);
charMesh.castShadow = true;
scene.add(charMesh);

// ============================================================
// CONSTRAINTS
// ============================================================
const ropeAnchor = physWorld.createBody({ mass: 0, position: [-6, 8, 0], shape: { type: 'sphere', radius: 0.2 } });
const ropeBall = physWorld.createBody({ mass: 2, position: [-6, 4, 0], shape: { type: 'sphere', radius: 0.5 } });
physWorld.createConstraint({ type: ConstraintType.ROPE, bodyA: ropeAnchor.id, bodyB: ropeBall.id, distance: 4, maxLength: 4 });
const anchorMesh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshStandardMaterial({ color: 0x888888 }));
anchorMesh.position.set(-6, 8, 0);
scene.add(anchorMesh);
const ropeBallMesh = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 16), new THREE.MeshStandardMaterial({ color: 0xee4444, emissive: 0x441111 }));
ropeBallMesh.castShadow = true;
scene.add(ropeBallMesh);
const ropeLine = new THREE.Line(
  new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-6, 8, 0), new THREE.Vector3(-6, 4, 0)]),
  new THREE.LineBasicMaterial({ color: 0xccaa44 }),
);
scene.add(ropeLine);

const springBase = physWorld.createBody({ mass: 0, position: [6, 0.5, 0], shape: { type: 'box', size: [2, 1, 2] } });
const springTop = physWorld.createBody({ mass: 1, position: [6, 2.5, 0], shape: { type: 'box', size: [1.5, 0.3, 1.5] } });
physWorld.createConstraint({ type: ConstraintType.SPRING, bodyA: springBase.id, bodyB: springTop.id, stiffness: 80, damping: 5, restLength: 1.5 });
const springBaseMesh = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 2), new THREE.MeshStandardMaterial({ color: 0x555566 }));
springBaseMesh.position.set(6, 0.5, 0);
scene.add(springBaseMesh);
const springTopMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.3, 1.5), new THREE.MeshStandardMaterial({ color: 0x44aacc, emissive: 0x112233 }));
springTopMesh.castShadow = true;
scene.add(springTopMesh);

const hingeFrame = physWorld.createBody({ mass: 0, position: [0, 2.5, -8], shape: { type: 'box', size: [3, 5, 0.5] } });
const hingeDoor = physWorld.createBody({ mass: 2, position: [1.5, 2.5, -8], shape: { type: 'box', size: [3, 4.5, 0.2] } });
physWorld.createConstraint({
  type: ConstraintType.HINGE, bodyA: hingeFrame.id, bodyB: hingeDoor.id,
  pivotA: [-1.5, 0, 0], pivotB: [-1.5, 0, 0], axisA: [0, 1, 0], axisB: [0, 1, 0],
});
const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(3, 4.5, 0.2), new THREE.MeshStandardMaterial({ color: 0x8B4513 }));
doorMesh.castShadow = true;
scene.add(doorMesh);

// ============================================================
// CONVEYOR BELT
// ============================================================
physWorld.createBody({
  mass: 0, position: [0, 0.05, 6], shape: { type: 'box', size: [8, 0.1, 2] },
  surfaceVelocity: [3, 0, 0],
});
const conveyorMesh = new THREE.Mesh(
  new THREE.BoxGeometry(8, 0.1, 2),
  new THREE.MeshStandardMaterial({ color: 0x446688, emissive: 0x112233 }),
);
conveyorMesh.position.set(0, 0.05, 6);
scene.add(conveyorMesh);
const conveyorArrows: THREE.Mesh[] = [];
for (let i = -3; i <= 3; i++) {
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.3, 4), new THREE.MeshStandardMaterial({ color: 0x88aacc }));
  arrow.rotation.z = -Math.PI / 2;
  arrow.position.set(i, 0.3, 6);
  scene.add(arrow);
  conveyorArrows.push(arrow);
}

// ============================================================
// GHOST PREVIEW (P1-5)
// ============================================================
const ghostMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false });
const ghostBox = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.7), ghostMat);
ghostBox.visible = false;
scene.add(ghostBox);
const ghostSphere = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 12), ghostMat.clone());
ghostSphere.visible = false;
scene.add(ghostSphere);

// ============================================================
// PARTICLES
// ============================================================
const MAX_PARTICLES = 500;
const particlePositions = new Float32Array(MAX_PARTICLES * 3);
const particleColors = new Float32Array(MAX_PARTICLES * 4);
const particleSizes = new Float32Array(MAX_PARTICLES);
const particleGeo = new THREE.BufferGeometry();
particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
particleGeo.setAttribute('color', new THREE.BufferAttribute(particleColors, 4));
particleGeo.setAttribute('size', new THREE.BufferAttribute(particleSizes, 1));
const particleMat = new THREE.PointsMaterial({
  size: 0.3, vertexColors: true, transparent: true, opacity: 0.8,
  blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
});
const particlePoints = new THREE.Points(particleGeo, particleMat);
scene.add(particlePoints);

const explosionEmitter = particles.addEmitter({
  emissionRate: 100, maxParticles: 300, lifetime: 1.5, speed: 6, spread: 1,
  direction: [0, 1, 0], gravity: [0, -5, 0],
  startColor: [1, 0.6, 0.2, 1], endColor: [1, 0.1, 0.0, 0], startSize: 0.5, endSize: 0.05,
});
const dustEmitter = particles.addEmitter({
  emissionRate: 30, maxParticles: 100, lifetime: 0.6, speed: 2, spread: 0.8,
  direction: [0, 1, 0], gravity: [0, -8, 0],
  startColor: [0.7, 0.7, 0.6, 0.6], endColor: [0.5, 0.5, 0.4, 0], startSize: 0.2, endSize: 0.05,
});

function syncParticles() {
  const allP = [...explosionEmitter.getParticles(), ...dustEmitter.getParticles()];
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const p = allP[i];
    if (p && p.active) {
      particlePositions[i * 3] = p.position[0];
      particlePositions[i * 3 + 1] = p.position[1];
      particlePositions[i * 3 + 2] = p.position[2];
      particleColors[i * 4] = p.color[0];
      particleColors[i * 4 + 1] = p.color[1];
      particleColors[i * 4 + 2] = p.color[2];
      particleColors[i * 4 + 3] = p.color[3];
      particleSizes[i] = p.size;
    } else {
      particlePositions[i * 3] = 0;
      particlePositions[i * 3 + 1] = -100;
      particlePositions[i * 3 + 2] = 0;
      particleSizes[i] = 0;
    }
  }
  particleGeo.attributes.position.needsUpdate = true;
  particleGeo.attributes.color.needsUpdate = true;
  particleGeo.attributes.size.needsUpdate = true;
}

// ============================================================
// AUDIO
// ============================================================
const audioCtx = new AudioContext();

function playSound(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.15) {
  if (audioCtx.state === 'suspended') return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playCollisionSound(impact: number) {
  const vol = Math.min(impact * 0.02, 0.3);
  playSound(200 + Math.random() * 200, 0.15, 'triangle', vol);
}

function playExplosionSound() {
  if (audioCtx.state === 'suspended') return;
  const bufferSize = audioCtx.sampleRate * 0.5;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.4, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.5);
  source.connect(gain);
  gain.connect(audioCtx.destination);
  source.start();
  playSound(80, 0.3, 'sine', 0.3);
}

function playJumpSound() {
  playSound(400, 0.1, 'sine', 0.1);
  setTimeout(() => playSound(600, 0.1, 'sine', 0.08), 50);
}

function playSpawnSound() {
  playSound(500 + Math.random() * 300, 0.08, 'square', 0.05);
}

function playFootstepSound() {
  playSound(80 + Math.random() * 40, 0.06, 'triangle', 0.04);
}

function playLandSound() {
  playSound(100, 0.15, 'sine', 0.12);
  playSound(60, 0.2, 'triangle', 0.08);
}

function playGrabSound() {
  playSound(800, 0.05, 'square', 0.06);
}

function playThrowSound() {
  playSound(300, 0.1, 'sawtooth', 0.08);
  playSound(600, 0.08, 'sine', 0.06);
}

// ============================================================
// SPAWNING (P1-8: max 50 objects + cleanup)
// ============================================================
const MAX_OBJECTS = 50;
const meshMap = new Map<string, THREE.Mesh>();
const spawnOrder: string[] = [];
const physIdToEntityId = new Map<string, string>();
const COLORS = [0xcc4444, 0x44aa88, 0x4488cc, 0xccaa44, 0xaa44cc, 0xcc8844, 0x44ccaa, 0xee6688];
function randomColor() { return COLORS[Math.floor(Math.random() * COLORS.length)]; }

function removeEntity(id: string) {
  if (id === grabbedId) {
    if (grabConstraintId !== null) physWorld.removeConstraint(grabConstraintId);
    const mesh = meshMap.get(id);
    if (mesh) (mesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
    grabbedId = null;
    grabConstraintId = null;
  }
  const mesh = meshMap.get(id);
  if (mesh) {
    scene.remove(mesh);
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
    meshMap.delete(id);
    const idx = spawnOrder.indexOf(id);
    if (idx >= 0) spawnOrder.splice(idx, 1);
  }
  const entity = engine.getEntity(id);
  const physId = entity ? (entity as any).physicsId : null;
  if (physId) physIdToEntityId.delete(String(physId));
  engine.removeEntity(id);
}

function enforceObjectLimit() {
  while (spawnOrder.length >= MAX_OBJECTS) {
    removeEntity(spawnOrder[0]);
  }
}

function spawnBox(x: number, y: number, z: number) {
  enforceObjectLimit();
  const size = 0.5 + Math.random() * 0.4;
  const id = engine.createEntity({ name: 'box', position: [x, y, z] });
  const body = physWorld.createBody({ mass: 1, position: [x, y, z], shape: { type: 'box', size: [size, size, size] } });
  const record = (engine as any).entities.get(id);
  if (record) record.physicsId = body.id;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshStandardMaterial({ color: randomColor(), roughness: 0.4 }));
  mesh.castShadow = true;
  scene.add(mesh);
  meshMap.set(id, mesh);
  spawnOrder.push(id);
  physIdToEntityId.set(String(body.id), id);
  playSpawnSound();
}

function spawnSphere(x: number, y: number, z: number) {
  enforceObjectLimit();
  const radius = 0.4;
  const id = engine.createEntity({ name: 'sphere', position: [x, y, z] });
  const body = physWorld.createBody({ mass: 2, position: [x, y, z], shape: { type: 'sphere', radius } });
  const record = (engine as any).entities.get(id);
  if (record) record.physicsId = body.id;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 16, 16), new THREE.MeshStandardMaterial({ color: randomColor(), metalness: 0.3 }));
  mesh.castShadow = true;
  scene.add(mesh);
  meshMap.set(id, mesh);
  spawnOrder.push(id);
  physIdToEntityId.set(String(body.id), id);
  playSpawnSound();
}

// ============================================================
// CAMERA ORBIT (P0-1: spherical coordinates)
// ============================================================
let camTheta = 0;
let camPhi = Math.PI / 5;
let camRadius = 18;
const CAM_RADIUS_MIN = 5;
const CAM_RADIUS_MAX = 40;
const CAM_PHI_MIN = 0.1;
const CAM_PHI_MAX = Math.PI / 2.2;
let isDragging = false;
let lastMouseX = 0;
let lastMouseY = 0;

renderer.domElement.addEventListener('mousedown', (e) => {
  if (e.button === 2) {
    isDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  }
});
window.addEventListener('mousemove', (e) => {
  if (!isDragging) return;
  const dx = e.clientX - lastMouseX;
  const dy = e.clientY - lastMouseY;
  camTheta -= dx * 0.005;
  camPhi = Math.max(CAM_PHI_MIN, Math.min(CAM_PHI_MAX, camPhi - dy * 0.005));
  lastMouseX = e.clientX;
  lastMouseY = e.clientY;
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 2) isDragging = false;
});
renderer.domElement.addEventListener('wheel', (e) => {
  e.preventDefault();
  camRadius = Math.max(CAM_RADIUS_MIN, Math.min(CAM_RADIUS_MAX, camRadius + e.deltaY * 0.02));
}, { passive: false });
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

// ============================================================
// INPUT
// ============================================================
const keys: Record<string, boolean> = {};
const justPressed = new Set<string>();

window.addEventListener('keydown', (e) => {
  if (!keys[e.code]) justPressed.add(e.code);
  keys[e.code] = true;
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
    audioTip.style.opacity = '0';
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; justPressed.clear(); });

// ============================================================
// GRAB / THROW (P0-3)
// ============================================================
let grabbedId: string | null = null;
let grabConstraintId: number | null = null;
const raycaster = new THREE.Raycaster();
const screenCenter = new THREE.Vector2(0, 0);
const fallbackPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const fallbackTarget = new THREE.Vector3();

function getCrosshairHit(): THREE.Vector3 | null {
  raycaster.setFromCamera(screenCenter, threeCamera);
  const hits = raycaster.intersectObject(terrainMesh);
  if (hits.length > 0) return hits[0].point;
  raycaster.ray.intersectPlane(fallbackPlane, fallbackTarget);
  return fallbackTarget.clone();
}

function getSpawnPos(): [number, number, number] {
  const hit = getCrosshairHit();
  if (hit) return [hit.x, Math.max(hit.y, 0) + 3, hit.z];
  const cp = character.body.position;
  return [cp[0], cp[1] + 3, cp[2]];
}

function grabOrThrow() {
  if (grabbedId) {
    // Throw
    const entity = engine.getEntity(grabbedId);
    if (entity) {
      const physId = (entity as any).physicsId;
      if (physId) {
        const body = physWorld.getBody(physId);
        if (body) {
          const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(threeCamera.quaternion).normalize();
          body._body.velocity.set(forward.x * 20, forward.y * 20 + 5, forward.z * 20);
        }
      }
    }
    if (grabConstraintId !== null) physWorld.removeConstraint(grabConstraintId);
    const mesh = meshMap.get(grabbedId);
    if (mesh) (mesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
    grabbedId = null;
    grabConstraintId = null;
    playThrowSound();
  } else {
    // Grab nearest object to character (within 8m)
    const cp = character.body.position;
    let closestId: string | null = null;
    let closestDist = Infinity;
    for (const [id] of meshMap) {
      const entity = engine.getEntity(id);
      if (entity) {
        const dx = entity.position[0] - cp[0];
        const dy = entity.position[1] - cp[1];
        const dz = entity.position[2] - cp[2];
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist < closestDist && dist < 8) {
          closestDist = dist;
          closestId = id;
        }
      }
    }
    if (closestId) {
      const entity = engine.getEntity(closestId);
      if (entity) {
        const physId = (entity as any).physicsId;
        if (physId) {
          const charBody = character.body;
          grabConstraintId = physWorld.createConstraint({
            type: ConstraintType.SPRING,
            bodyA: charBody.id,
            bodyB: physId,
            stiffness: 200,
            damping: 15,
            restLength: 3,
          }).id;
          grabbedId = closestId;
          const mesh = meshMap.get(closestId);
          if (mesh) (mesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x333366);
          playGrabSound();
        }
      }
    }
  }
}

// Mouse click → spawn at crosshair (P0-2)
let spawnOnMouseUp = false;
let spawnIsSphere = false;
renderer.domElement.addEventListener('mousedown', (e) => {
  if (e.button === 2) return;
  spawnIsSphere = e.shiftKey;
  spawnOnMouseUp = true;
});
renderer.domElement.addEventListener('mouseup', (e) => {
  if (e.button === 2 || !spawnOnMouseUp) return;
  spawnOnMouseUp = false;
  const pos = getSpawnPos();
  if (spawnIsSphere) spawnSphere(pos[0], pos[1], pos[2]);
  else spawnBox(pos[0], pos[1], pos[2]);
});

// ============================================================
// COLLISION EVENTS
// ============================================================
physWorld.onCollision((event) => {
  if (event.impactVelocity > 2) {
    playCollisionSound(event.impactVelocity);
    for (const bodyId of [event.bodyA.id, event.bodyB.id]) {
      const id = physIdToEntityId.get(bodyId);
      if (!id) continue;
      const mesh = meshMap.get(id);
      if (!mesh) continue;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.emissive.setHex(0xffffff);
      setTimeout(() => mat.emissive.setHex(id === grabbedId ? 0x333366 : 0x000000), 100);
    }
  }
});

physWorld.onConstraintBroken(() => {
  playSound(150, 0.4, 'sawtooth', 0.2);
  explosionEmitter.emit(20);
  if (grabbedId) {
    const mesh = meshMap.get(grabbedId);
    if (mesh) (mesh.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
    grabbedId = null;
    grabConstraintId = null;
  }
});

// ============================================================
// STATE
// ============================================================
let buoyancyAdded = false;
let windAdded = false;
let waterMesh: THREE.Mesh | null = null;
let wasGrounded = true;
let footstepTimer = 0;

function resetScene() {
  for (const id of [...spawnOrder]) removeEntity(id);
  meshMap.clear();
  spawnOrder.length = 0;
  character.body._body.position.set(0, 3, 0);
  character.body._body.velocity.set(0, 0, 0);
  character.stop();
  grabbedId = null;
  grabConstraintId = null;
}

// ============================================================
// SPATIAL QUERY VISUAL
// ============================================================
const rayHelper = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 5, 0xffff00);
rayHelper.visible = false;
scene.add(rayHelper);
const sphereHelper = new THREE.Mesh(
  new THREE.SphereGeometry(1, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0x44ff44, wireframe: true, transparent: true, opacity: 0.3 }),
);
sphereHelper.visible = false;
scene.add(sphereHelper);

// ============================================================
// HUD
// ============================================================
const hud = document.createElement('div');
hud.style.cssText = 'position:fixed;top:10px;left:10px;color:#0f0;font:12px monospace;pointer-events:none;z-index:100;line-height:1.5;background:rgba(0,0,0,0.6);padding:10px 14px;border-radius:8px;max-width:420px;';
document.body.appendChild(hud);

// ============================================================
// MAIN LOOP
// ============================================================
const PHYSICS_DT = 1 / 60;
let lastFrameTime = performance.now();
let physicsAccum = 0;
let lastHudText = '';

function animate() {
  requestAnimationFrame(animate);
  const frameStart = performance.now();
  const realDt = Math.min((frameStart - lastFrameTime) / 1000, 0.1);
  lastFrameTime = frameStart;
  physicsAccum = Math.min(physicsAccum + realDt, 0.25); // cap to prevent spiral of death

  // ---- Input (camera-relative movement) ----
  const rawX = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
  const rawZ = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);
  const sinT = Math.sin(camTheta);
  const cosT = Math.cos(camTheta);
  const moveX = rawX * cosT + rawZ * sinT;
  const moveZ = -rawX * sinT + rawZ * cosT;
  if (rawX !== 0 || rawZ !== 0) character.move([moveX, 0, moveZ]);
  else character.stop();

  if (justPressed.has('Space')) { character.jump(); playJumpSound(); }

  // P0-4: explosion at crosshair target
  if (justPressed.has('KeyE')) {
    const hit = getCrosshairHit();
    const cp = character.body.position;
    const pos: [number, number, number] = hit ? [hit.x, hit.y, hit.z] : [cp[0], cp[1], cp[2]];
    engine.applyExplosion({ position: pos, radius: 15, force: 80, upwardBias: 0.4 });
    explosionEmitter.position = pos;
    explosionEmitter.emit(50);
    playExplosionSound();
    cam.shake(0.8, 0.3);
  }

  if (justPressed.has('KeyR')) resetScene();

  if (justPressed.has('KeyB') && !buoyancyAdded) {
    engine.addBuoyancyZone({ position: [8, 0, 0], size: [6, 5, 6], waterLevel: 2.5, waterDensity: 2, flowDirection: [0, 0, 1], flowStrength: 3 });
    waterMesh = new THREE.Mesh(
      new THREE.BoxGeometry(6, 2.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x2288cc, transparent: true, opacity: 0.35, roughness: 0.1 }),
    );
    waterMesh.position.set(8, 1.25, 0);
    scene.add(waterMesh);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(6, 2.5, 6)),
      new THREE.LineBasicMaterial({ color: 0x44aaff, transparent: true, opacity: 0.5 }),
    );
    edges.position.set(8, 1.25, 0);
    scene.add(edges);
    buoyancyAdded = true;
  }

  if (justPressed.has('KeyF') && !windAdded) {
    engine.addForceZone({ position: [0, 0, 0], size: [30, 15, 30], force: [6, 0, 2], type: 'wind' });
    const windEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(30, 15, 30)),
      new THREE.LineBasicMaterial({ color: 0x88ccff, transparent: true, opacity: 0.2 }),
    );
    windEdges.position.set(0, 7.5, 0);
    scene.add(windEdges);
    windAdded = true;
  }

  if (justPressed.has('KeyG')) debug.toggleColliders();

  // P0-3: grab/throw
  if (justPressed.has('KeyQ') || justPressed.has('KeyM')) grabOrThrow();

  justPressed.clear();

  // ---- Physics (fixed timestep with accumulator) ----
  while (physicsAccum >= PHYSICS_DT) {
    character.update(PHYSICS_DT);
    engine.step(PHYSICS_DT);
    physicsAccum -= PHYSICS_DT;
  }

  // ---- Update subsystems ----
  particles.update(realDt);
  cam.update(realDt);
  profiler.beginSection('render');

  // ---- Sync character ----
  const cp = character.body.position;
  charMesh.position.set(cp[0], cp[1], cp[2]);

  // P2-10: footstep sounds + landing detection
  const charState = character.getState();
  if (charState.isGrounded && (rawX !== 0 || rawZ !== 0)) {
    footstepTimer -= realDt;
    if (footstepTimer <= 0) {
      playFootstepSound();
      footstepTimer = 0.3;
    }
  } else {
    footstepTimer = 0;
  }
  if (!wasGrounded && charState.isGrounded) {
    playLandSound();
    dustEmitter.position = [cp[0], cp[1], cp[2]];
    dustEmitter.emit(8);
  }
  wasGrounded = charState.isGrounded;

  // ---- Sync constraint meshes ----
  ropeBallMesh.position.set(ropeBall.position[0], ropeBall.position[1], ropeBall.position[2]);
  const ropePoints = ropeLine.geometry.attributes.position;
  ropePoints.setXYZ(0, ropeAnchor.position[0], ropeAnchor.position[1], ropeAnchor.position[2]);
  ropePoints.setXYZ(1, ropeBall.position[0], ropeBall.position[1], ropeBall.position[2]);
  ropePoints.needsUpdate = true;

  springTopMesh.position.set(springTop.position[0], springTop.position[1], springTop.position[2]);

  const dq = hingeDoor._body.quaternion;
  doorMesh.position.set(hingeDoor.position[0], hingeDoor.position[1], hingeDoor.position[2]);
  doorMesh.quaternion.set(dq.x, dq.y, dq.z, dq.w);
  // P1-7: door emissive pulse
  const doorPulse = Math.sin(performance.now() * 0.003) * 0.15 + 0.15;
  (doorMesh.material as THREE.MeshStandardMaterial).emissive.setRGB(doorPulse * 0.6, doorPulse * 0.3, 0);

  // ---- Sync spawned entities + cleanup (P1-8) ----
  const toRemove: string[] = [];
  for (const [id, mesh] of meshMap) {
    const entity = engine.getEntity(id);
    if (entity) {
      mesh.position.set(entity.position[0], entity.position[1], entity.position[2]);
      const physId = (entity as any).physicsId;
      if (physId) {
        const body = physWorld.getBody(physId);
        if (body) {
          const q = body._body.quaternion;
          mesh.quaternion.set(q.x, q.y, q.z, q.w);
          // Cleanup if fell below world
          if (body.position[1] < -20) toRemove.push(id);
        }
      }
    }
  }
  for (const id of toRemove) removeEntity(id);

  syncParticles();

  // P2-11: conveyor arrow animation
  const convTime = performance.now() * 0.001;
  for (let i = 0; i < conveyorArrows.length; i++) {
    const baseX = i - 3;
    conveyorArrows[i].position.x = baseX + ((convTime * 2 + i * 0.3) % 1.5) - 0.75;
  }

  // Water animation
  if (waterMesh) {
    waterMesh.position.y = 1.25 + Math.sin(performance.now() * 0.002) * 0.05;
  }

  // P1-5: ghost preview aligned with actual spawn position
  const ghostPos = getSpawnPos();
  ghostBox.position.set(ghostPos[0], ghostPos[1], ghostPos[2]);
  ghostBox.visible = true;
  ghostSphere.position.set(ghostPos[0], ghostPos[1], ghostPos[2]);
  ghostSphere.visible = !!keys['ShiftLeft'] || !!keys['ShiftRight'];
  if (ghostSphere.visible) ghostBox.visible = false;

  // ---- Camera (P0-1: orbit) + P2-12: clamp Y + shake ----
  const camTargetX = cp[0] + camRadius * Math.sin(camPhi) * Math.sin(camTheta);
  const camTargetY = cp[1] + camRadius * Math.cos(camPhi);
  const camTargetZ = cp[2] + camRadius * Math.sin(camPhi) * Math.cos(camTheta);
  const clampedY = Math.max(camTargetY, 3);
  threeCamera.position.set(camTargetX + cam.shakeOffsetX, clampedY + cam.shakeOffsetY, camTargetZ);
  threeCamera.lookAt(cp[0], cp[1] + 1, cp[2]);

  // Render
  composer.render();
  profiler.endSection('render');
  profiler.recordFrame(performance.now() - frameStart);

  // ---- Spatial query (T key held) ----
  if (keys['KeyT']) {
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(threeCamera.quaternion).normalize();
    const hitQ = engine.raycast([cp[0], cp[1], cp[2]], [cp[0] + dir.x * 15, cp[1] + dir.y * 15, cp[2] + dir.z * 15]);
    rayHelper.visible = !!hitQ;
    if (hitQ) {
      rayHelper.position.set(cp[0], cp[1], cp[2]);
      rayHelper.setDirection(dir);
      rayHelper.setLength(hitQ.distance, 0.3, 0.15);
    }
    engine.querySphere([cp[0], cp[1], cp[2]], 5);
    sphereHelper.visible = true;
    sphereHelper.position.set(cp[0], cp[1], cp[2]);
    sphereHelper.scale.setScalar(5);
  } else {
    rayHelper.visible = false;
    sphereHelper.visible = false;
  }

  // ---- HUD (update only when changed) ----
  const stats = profiler.getStats();
  const hudText = [
    `<b style="color:#4f8">MyGame Engine — Full Feature Demo</b>`,
    `FPS: ${stats.fps} | 物体: ${spawnOrder.length}/${MAX_OBJECTS} | Frame: ${stats.avgFrameTime.toFixed(1)}ms`,
    '',
    `<b>移动</b>  WASD | 空格 跳跃`,
    `<b>生成</b>  左键 方块 | Shift+左键 球体`,
    `<b>相机</b>  右键拖拽 旋转 | 滚轮 缩放`,
    `<b>抓取</b>  Q/中键 抓取/投掷`,
    `<b>物理</b>  E 爆炸(准星) | R 重置 | T 射线`,
    `<b>区域</b>  B 水域 | F 风力`,
    `<b>调试</b>  G 碰撞线框`,
    '',
    `角色: 地面=${charState.isGrounded} 速度=${charState.currentSpeed.toFixed(1)}`,
    grabbedId ? `<span style="color:#88f">抓取中: ${grabbedId}</span>` : '',
    windAdded ? '<span style="color:#8cf">风力: 开启</span>' : '',
    buoyancyAdded ? '<span style="color:#4af">水域: 开启 (8,0,0)</span>' : '',
  ].filter(Boolean).join('<br>');
  if (hudText !== lastHudText) {
    hud.innerHTML = hudText;
    lastHudText = hudText;
  }
}

animate();
console.log('[MyGame] Full Feature Demo started!');

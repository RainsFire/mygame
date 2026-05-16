import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { Game } from '../engine/core/Game.js';
import { PhysicsWorld } from '../engine/physics/PhysicsWorld.js';

// ============================================================
// INIT
// ============================================================
const game = new Game({ canvasId: 'game-canvas', antialias: true });
const scene = game.scene;
const camera = game.camera;
const renderer = game.renderer;

const physWorld = new PhysicsWorld({ gravity: [0, -10, 0] });
const cannonWorld = (physWorld as any).world;

// ============================================================
// TERRAIN HEIGHT FUNCTION
// ============================================================
const SIZE = 30, SEGS = 30, VC = SEGS + 1;

function heightAt(x: number, z: number): number {
  return Math.sin(x * 0.3) * Math.cos(z * 0.3) * 1.5 + Math.sin(x * 0.15 + z * 0.1) * 0.8;
}

// ============================================================
// VISUAL TERRAIN
// ============================================================
const tGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEGS, SEGS);
tGeo.rotateX(-Math.PI / 2);
const posAttr = tGeo.attributes.position;
for (let iz = 0; iz < VC; iz++) {
  for (let ix = 0; ix < VC; ix++) {
    const x = (ix / SEGS) * SIZE - SIZE / 2;
    const z = (iz / SEGS) * SIZE - SIZE / 2;
    posAttr.setY(iz * VC + ix, heightAt(x, z));
  }
}
posAttr.needsUpdate = true;
tGeo.computeVertexNormals();
const terrainMesh = new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ color: 0x5a7a5a, roughness: 0.9 }));
terrainMesh.receiveShadow = true;
scene.add(terrainMesh);

// ============================================================
// PHYSICAL TERRAIN — Box grid (stable collision)
// ============================================================
const GRID_STEP = SIZE / SEGS;
const BOX_H = 2.0;

for (let iz = 0; iz < SEGS; iz++) {
  const rowBody = new CANNON.Body({ mass: 0 });
  for (let ix = 0; ix < SEGS; ix++) {
    const x = (ix + 0.5) * GRID_STEP - SIZE / 2;
    const z = (iz + 0.5) * GRID_STEP - SIZE / 2;
    const h = heightAt(x, z);
    const boxShape = new CANNON.Box(new CANNON.Vec3(GRID_STEP * 0.55, BOX_H / 2, GRID_STEP * 0.55));
    rowBody.addShape(boxShape, new CANNON.Vec3(x, h - BOX_H / 2, z));
  }
  cannonWorld.addBody(rowBody);
}

// ============================================================
// LIGHTING
// ============================================================
const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
dirLight.position.set(10, 20, 10);
scene.add(dirLight);
scene.add(new THREE.AmbientLight(0xffffff, 0.4));

// ============================================================
// BOUNDARY WALLS
// ============================================================
const HALF = SIZE / 2;
const WALL_H = 10;
const WT = 1;
function addWall(px: number, pz: number, sx: number, sz: number) {
  const w = new CANNON.Body({ mass: 0 });
  w.addShape(new CANNON.Box(new CANNON.Vec3(sx, WALL_H, sz)));
  w.position.set(px, WALL_H / 2 - 2, pz);
  cannonWorld.addBody(w);
}
addWall(0, -HALF - WT / 2, HALF + WT, WT / 2);
addWall(0, HALF + WT / 2, HALF + WT, WT / 2);
addWall(-HALF - WT / 2, 0, WT / 2, HALF + WT);
addWall(HALF + WT / 2, 0, WT / 2, HALF + WT);

// ============================================================
// CHARACTER (Kinematic body for smooth movement)
// ============================================================
const CHAR_R = 0.5;
const charBody = new CANNON.Body({
  mass: 0,
  type: CANNON.Body.KINEMATIC,
  shape: new CANNON.Sphere(CHAR_R),
});
charBody.position.set(0, heightAt(0, 0) + CHAR_R, 0);
cannonWorld.addBody(charBody);

const charMesh = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.3, 1.0, 8, 12),
  new THREE.MeshStandardMaterial({ color: 0x55cc55 }),
);
charMesh.castShadow = true;
scene.add(charMesh);

// ============================================================
// OBJECT TRACKING SYSTEM
// ============================================================
interface ObjectInfo {
  id: number;
  name: string;
  type: 'box' | 'sphere';
  body: CANNON.Body;
  mesh: THREE.Mesh;
  spawnY: number;
  disappeared: boolean;
  disappearReason: string;
}

const objects: ObjectInfo[] = [];
let objectIdCounter = 0;

function spawnObject(type: 'box' | 'sphere', x: number, y: number, z: number, sizeOrRadius: number): ObjectInfo {
  const id = objectIdCounter++;
  const name = `${type === 'box' ? '方块' : '球体'}#${id}`;

  const body = new CANNON.Body({
    mass: type === 'box' ? 1 : 2,
    shape: type === 'box'
      ? new CANNON.Box(new CANNON.Vec3(sizeOrRadius, sizeOrRadius, sizeOrRadius))
      : new CANNON.Sphere(sizeOrRadius),
    linearDamping: 0.05,
    angularDamping: 0.05,
  });
  body.position.set(x, y, z);
  cannonWorld.addBody(body);

  const COLORS = [0xcc5555, 0x55aa77, 0x5588cc, 0xccaa55];
  const mesh = new THREE.Mesh(
    type === 'box' ? new THREE.BoxGeometry(sizeOrRadius * 2, sizeOrRadius * 2, sizeOrRadius * 2) : new THREE.SphereGeometry(sizeOrRadius, 12, 12),
    new THREE.MeshStandardMaterial({ color: COLORS[id % COLORS.length] }),
  );
  mesh.castShadow = true;
  scene.add(mesh);

  const info: ObjectInfo = { id, name, type, body, mesh, spawnY: y, disappeared: false, disappearReason: '' };
  objects.push(info);
  return info;
}

// ============================================================
// FIXED OBJECT SPAWNING (no randomness)
// ============================================================
// 10 boxes
const boxPositions = [
  [4, 3], [-3, -2], [2, -4], [0, 0], [5, 5],
  [-5, 3], [3, -5], [-4, 4], [6, 0], [0, 6],
];
for (let i = 0; i < 10; i++) {
  const [cx, cz] = boxPositions[i];
  const h = heightAt(cx, cz);
  spawnObject('box', cx, h + 1, cz, 0.25);
}

// 10 spheres
const spherePositions = [
  [4.5, 3.5], [-3.5, -2.5], [2.5, -4.5], [0.5, 0.5], [5.5, 5.5],
  [-5.5, 3.5], [3.5, -5.5], [-4.5, 4.5], [6.5, 0.5], [0.5, 6.5],
];
for (let i = 0; i < 10; i++) {
  const [cx, cz] = spherePositions[i];
  const h = heightAt(cx, cz);
  spawnObject('sphere', cx, h + 1, cz, 0.2);
}

// ============================================================
// OBJECT LIST PANEL (right side)
// ============================================================
const objectPanel = document.createElement('div');
objectPanel.id = 'object-panel';
objectPanel.style.cssText = 'position:fixed;top:10px;right:10px;width:180px;background:rgba(0,0,0,0.8);color:#fff;padding:10px;font-family:monospace;font-size:12px;overflow-y:auto;max-height:90vh;';
document.body.appendChild(objectPanel);

function updateObjectPanel() {
  let html = '<b>物体列表 (20个)</b><br>';
  for (const obj of objects) {
    const pos = obj.body.position;
    const groundH = heightAt(pos.x, pos.z);
    const onGround = Math.abs(pos.y - groundH - (obj.type === 'sphere' ? 0.2 : 0.25)) < 0.5;
    const statusIcon = obj.disappeared ? '❌消失' : (onGround ? '✓' : '✗悬空');
    const yStr = pos.y.toFixed(1);
    html += `${obj.name}: Y=${yStr} ${statusIcon}<br>`;
    if (obj.disappeared) {
      html += `<span style="color:#f66;font-size:10px;">原因: ${obj.disappearReason}</span><br>`;
    }
  }
  objectPanel.innerHTML = html;
}

// ============================================================
// DISAPPEARANCE TRACKING (for automated analysis)
// ============================================================
(window as any).__objectStats = {
  total: 20,
  disappeared: [] as { name: string; reason: string; finalY: number; finalPos: [number, number, number] }[],
};

function checkDisappearance() {
  for (const obj of objects) {
    if (obj.disappeared) continue;
    const pos = obj.body.position;

    // Check various disappearance conditions
    if (pos.y < -5) {
      obj.disappeared = true;
      obj.disappearReason = `穿透地形(Y=${pos.y.toFixed(2)}<-5)`;
      (window as any).__objectStats.disappeared.push({
        name: obj.name,
        reason: obj.disappearReason,
        finalY: pos.y,
        finalPos: [pos.x, pos.y, pos.z],
      });
      scene.remove(obj.mesh);
    } else if (Math.abs(pos.x) > SIZE + 5 || Math.abs(pos.z) > SIZE + 5) {
      obj.disappeared = true;
      obj.disappearReason = `超出边界(${pos.x.toFixed(1)},${pos.z.toFixed(1)})`;
      (window as any).__objectStats.disappeared.push({
        name: obj.name,
        reason: obj.disappearReason,
        finalY: pos.y,
        finalPos: [pos.x, pos.y, pos.z],
      });
      scene.remove(obj.mesh);
    } else if (Math.abs(pos.y) > 100) {
      obj.disappeared = true;
      obj.disappearReason = `爆炸飞走(Y=${pos.y.toFixed(1)})`;
      (window as any).__objectStats.disappeared.push({
        name: obj.name,
        reason: obj.disappearReason,
        finalY: pos.y,
        finalPos: [pos.x, pos.y, pos.z],
      });
      scene.remove(obj.mesh);
    }
  }
}

// ============================================================
// INPUT
// ============================================================
const keys: Record<string, boolean> = {};
window.addEventListener('keydown', (e) => { keys[e.code] = true; });
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

let lastClick = 0;
renderer.domElement.addEventListener('mousedown', (e) => {
  if (Date.now() - lastClick < 200) return;
  lastClick = Date.now();
  if (e.button === 0) applyImpulse('push');
  if (e.button === 2) applyImpulse('pull');
});
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

// ============================================================
// CAMERA
// ============================================================
const CAM_DIST = 8, CAM_H = 4;
let camTheta = 0;

// ============================================================
// IMPULSE
// ============================================================
const RANGE = 1.5;

function applyImpulse(mode: 'push' | 'pull') {
  const cp = charBody.position;
  const fwd = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), camTheta);
  const dir = mode === 'push' ? fwd : fwd.clone().negate();
  const strength = mode === 'push' ? 5 : 3;

  for (const obj of objects) {
    if (obj.disappeared) continue;
    const dx = obj.body.position.x - cp.x;
    const dz = obj.body.position.z - cp.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist > RANGE) continue;
    obj.body.applyImpulse(
      new CANNON.Vec3(dir.x * strength, mode === 'push' ? 1 : 0, dir.z * strength),
      new CANNON.Vec3(0, 0, 0),
    );
  }
}

// ============================================================
// HUD
// ============================================================
const hud = document.getElementById('hud')!;
let fps = 0, fc = 0, ft = 0;

// ============================================================
// MAIN LOOP
// ============================================================
const DT = 1 / 60;
const MOVE_SPEED = 5;
let lastT = performance.now();

function animate() {
  requestAnimationFrame(animate);
  const now = performance.now();
  const dt = Math.min((now - lastT) / 1000, 0.1);
  lastT = now;
  fc++; ft += dt;
  if (ft >= 1) { fps = fc; fc = 0; ft = 0; }

  // Physics step
  cannonWorld.step(DT, dt, 10);

  // Character movement (kinematic - set position directly)
  const mx = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
  const mz = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);

  if (mx || mz) {
    const sin = Math.sin(camTheta), cos = Math.cos(camTheta);
    const dx = mx * cos + mz * sin;
    const dz = -mx * sin + mz * cos;
    const len = Math.sqrt(dx * dx + dz * dz) || 1;
    charBody.position.x += (dx / len) * MOVE_SPEED * dt;
    charBody.position.z += (dz / len) * MOVE_SPEED * dt;
  }

  // Character height follows terrain
  charBody.position.y = heightAt(charBody.position.x, charBody.position.z) + CHAR_R;

  if (keys['KeyQ']) camTheta -= 0.04;
  if (keys['KeyE']) camTheta += 0.04;

  // Sync character mesh
  charMesh.position.set(charBody.position.x, charBody.position.y, charBody.position.z);

  // Sync objects
  for (const obj of objects) {
    if (obj.disappeared) continue;
    obj.mesh.position.set(obj.body.position.x, obj.body.position.y, obj.body.position.z);
    obj.mesh.quaternion.set(obj.body.quaternion.x, obj.body.quaternion.y, obj.body.quaternion.z, obj.body.quaternion.w);
  }

  // Check disappearance
  checkDisappearance();

  // Update object panel
  updateObjectPanel();

  // Camera
  const px = charBody.position.x, py = charBody.position.y, pz = charBody.position.z;
  const tx = px + CAM_DIST * Math.sin(camTheta);
  const ty = py + CAM_H;
  const tz = pz + CAM_DIST * Math.cos(camTheta);
  camera.position.lerp(new THREE.Vector3(tx, ty, tz), 1 - Math.pow(0.001, dt));
  camera.lookAt(px, py + 0.8, pz);

  renderer.render(scene, camera);

  const disappearedCount = objects.filter(o => o.disappeared).length;
  const speed = Math.sqrt(charBody.velocity.x ** 2 + charBody.velocity.z ** 2);
  hud.innerHTML = `WASD 移动 | Q/E 旋转 | 左键推 | 右键拉<br>
FPS: ${fps} | 物体: 20 | 消失: ${disappearedCount}`;
}

animate();
console.log('[G3] Pure demo ready — tracking 20 objects');
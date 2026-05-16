import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { Game } from '../engine/core/Game.js';

async function main() {
  await RAPIER.init();

  // ============================================================
  // THREE.JS SETUP
  // ============================================================
  const game = new Game({ canvasId: 'game-canvas', antialias: true });
  const scene = game.scene;
  const camera = game.camera;
  const renderer = game.renderer;

  // ============================================================
  // RAPIER WORLD
  // ============================================================
  const world = new RAPIER.World({ x: 0, y: -10, z: 0 });

  // ============================================================
  // TERRAIN HEIGHT FUNCTION
  // ============================================================
  const SIZE = 30, SEGS = 30, VC = SEGS + 1;

  function heightAt(x: number, z: number): number {
    return Math.sin(x * 0.3) * Math.cos(z * 0.3) * 1.5 + Math.sin(x * 0.15 + z * 0.1) * 0.8;
  }

  // ============================================================
  // BUILD HEIGHTFIELD DATA (shared by visual + physics)
  // ============================================================
  // Rapier heightfield: column-major heights[col * nrows + row]
  // Vertex at grid (row=iz, col=ix) has local position:
  //   x = (ix / SEGS) * SIZE - SIZE/2,  z = (iz / SEGS) * SIZE - SIZE/2
  //   y = heights[ix * VC + iz]
  const heights = new Float32Array(VC * VC);
  for (let iz = 0; iz < VC; iz++) {
    for (let ix = 0; ix < VC; ix++) {
      const x = (ix / SEGS) * SIZE - SIZE / 2;
      const z = (iz / SEGS) * SIZE - SIZE / 2;
      heights[ix * VC + iz] = heightAt(x, z);
    }
  }

  // ============================================================
  // VISUAL TERRAIN — vertex positions match Rapier heightfield
  // ============================================================
  const tGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEGS, SEGS);
  const posAttr = tGeo.attributes.position;
  // PlaneGeometry vertex i = (iy * VC + ix) in XY plane
  // Override each vertex to (x, height, z) in XZ plane
  for (let i = 0; i < posAttr.count; i++) {
    const ix = i % VC;
    const iz = Math.floor(i / VC);
    const x = (ix / SEGS) * SIZE - SIZE / 2;
    const z = (iz / SEGS) * SIZE - SIZE / 2;
    posAttr.setXYZ(i, x, heightAt(x, z), z);
  }
  posAttr.needsUpdate = true;
  tGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(
    tGeo,
    new THREE.MeshStandardMaterial({ color: 0x5a7a5a, roughness: 0.9, side: THREE.DoubleSide }),
  );
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // ============================================================
  // PHYSICAL TERRAIN — Rapier Trimesh (continuous curved surface)
  // ============================================================
  const GROUP_TERRAIN = (1 << 16) | 4;
  const GROUP_CHARACTER = (2 << 16) | 4;
  const GROUP_OBJECTS = (4 << 16) | 7;

  // Build trimesh from heightfield grid
  const terrainVerts = new Float32Array(VC * VC * 3);
  for (let iz = 0; iz < VC; iz++) {
    for (let ix = 0; ix < VC; ix++) {
      const i = (iz * VC + ix) * 3;
      terrainVerts[i] = (ix / SEGS) * SIZE - SIZE / 2;
      terrainVerts[i + 1] = heightAt((ix / SEGS) * SIZE - SIZE / 2, (iz / SEGS) * SIZE - SIZE / 2);
      terrainVerts[i + 2] = (iz / SEGS) * SIZE - SIZE / 2;
    }
  }
  const terrainIndices = new Uint32Array(SEGS * SEGS * 6);
  let ti = 0;
  for (let iz = 0; iz < SEGS; iz++) {
    for (let ix = 0; ix < SEGS; ix++) {
      const v00 = iz * VC + ix;
      const v01 = (iz + 1) * VC + ix;
      const v10 = iz * VC + ix + 1;
      const v11 = (iz + 1) * VC + ix + 1;
      // Two triangles per cell (CCW from above → normals pointing up)
      terrainIndices[ti++] = v00; terrainIndices[ti++] = v01; terrainIndices[ti++] = v10;
      terrainIndices[ti++] = v10; terrainIndices[ti++] = v01; terrainIndices[ti++] = v11;
    }
  }

  world.createCollider(
    RAPIER.ColliderDesc.trimesh(terrainVerts, terrainIndices)
      .setFriction(0.8)
      .setRestitution(0.1)
      .setCollisionGroups(GROUP_TERRAIN),
  );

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
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(sx, WALL_H, sz)
        .setTranslation(px, WALL_H / 2 - 2, pz)
        .setCollisionGroups(GROUP_TERRAIN),
    );
  }
  addWall(0, -HALF - WT / 2, HALF + WT, WT / 2);
  addWall(0, HALF + WT / 2, HALF + WT, WT / 2);
  addWall(-HALF - WT / 2, 0, WT / 2, HALF + WT);
  addWall(HALF + WT / 2, 0, WT / 2, HALF + WT);

  // ============================================================
  // CHARACTER (Kinematic position-based)
  // ============================================================
  const CHAR_R = 0.5;
  const charBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(0, heightAt(0, 0) + CHAR_R, 0),
  );
  world.createCollider(
    RAPIER.ColliderDesc.ball(CHAR_R)
      .setCollisionGroups(GROUP_CHARACTER),
    charBody,
  );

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
    type: 'box' | 'sphere' | 'cylinder' | 'cone';
    body: RAPIER.RigidBody;
    mesh: THREE.Mesh;
    spawnY: number;
    disappeared: boolean;
    disappearReason: string;
  }

  const objects: ObjectInfo[] = [];
  let objectIdCounter = 0;
  const COLORS = [0xcc5555, 0x55aa77, 0x5588cc, 0xccaa55];

  function spawnObject(
    type: 'box' | 'sphere' | 'cylinder' | 'cone',
    x: number, z: number, size: number,
  ): ObjectInfo {
    const id = objectIdCounter++;
    const typeNames: Record<string, string> = { box: '方块', sphere: '球体', cylinder: '圆柱', cone: '圆锥' };
    const name = `${typeNames[type]}#${id}`;
    const h = heightAt(x, z);

    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, h + 1, z)
        .setLinearDamping(0.05)
        .setAngularDamping(0.05),
    );

    let colliderDesc: RAPIER.ColliderDesc;
    let meshGeo: THREE.BufferGeometry;

    switch (type) {
      case 'box':
        colliderDesc = RAPIER.ColliderDesc.cuboid(size, size, size);
        meshGeo = new THREE.BoxGeometry(size * 2, size * 2, size * 2);
        break;
      case 'sphere':
        colliderDesc = RAPIER.ColliderDesc.ball(size);
        meshGeo = new THREE.SphereGeometry(size, 12, 12);
        break;
      case 'cylinder':
        colliderDesc = RAPIER.ColliderDesc.cylinder(size, size * 0.6);
        meshGeo = new THREE.CylinderGeometry(size * 0.6, size * 0.6, size * 2, 12);
        break;
      case 'cone':
        colliderDesc = RAPIER.ColliderDesc.cone(size, size * 0.6);
        meshGeo = new THREE.ConeGeometry(size * 0.6, size * 2, 12);
        break;
    }

    colliderDesc
      .setCollisionGroups(GROUP_OBJECTS)
      .setFriction(0.6)
      .setRestitution(0.3)
      .setDensity(type === 'box' ? 1 : 2);

    world.createCollider(colliderDesc, body);

    const mesh = new THREE.Mesh(
      meshGeo,
      new THREE.MeshStandardMaterial({ color: COLORS[id % COLORS.length] }),
    );
    mesh.castShadow = true;
    scene.add(mesh);

    const info: ObjectInfo = { id, name, type, body, mesh, spawnY: h + 1, disappeared: false, disappearReason: '' };
    objects.push(info);
    return info;
  }

  // ============================================================
  // FIXED OBJECT SPAWNING (20 objects: 5 each type)
  // ============================================================
  const boxPositions: [number, number][] = [
    [4, 3], [-3, -2], [2, -4], [0, 0], [5, 5],
  ];
  for (const [cx, cz] of boxPositions) {
    spawnObject('box', cx, cz, 0.25);
  }

  const spherePositions: [number, number][] = [
    [4.5, 3.5], [-3.5, -2.5], [2.5, -4.5], [0.5, 0.5], [5.5, 5.5],
  ];
  for (const [cx, cz] of spherePositions) {
    spawnObject('sphere', cx, cz, 0.2);
  }

  const cylinderPositions: [number, number][] = [
    [-5, 3], [3, -5], [-4, 4], [6, 0], [0, 6],
  ];
  for (const [cx, cz] of cylinderPositions) {
    spawnObject('cylinder', cx, cz, 0.25);
  }

  const conePositions: [number, number][] = [
    [-5.5, 3.5], [3.5, -5.5], [-4.5, 4.5], [6.5, 0.5], [0.5, 6.5],
  ];
  for (const [cx, cz] of conePositions) {
    spawnObject('cone', cx, cz, 0.2);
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
      const pos = obj.body.translation();
      const groundH = heightAt(pos.x, pos.z);
      const radius = obj.type === 'sphere' || obj.type === 'cone' ? 0.2 : 0.25;
      const onGround = Math.abs(pos.y - groundH - radius) < 0.5;
      const statusIcon = obj.disappeared ? '❌消失' : (onGround ? '✓' : '✗悬空');
      html += `${obj.name}: Y=${pos.y.toFixed(1)} ${statusIcon}<br>`;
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
      const pos = obj.body.translation();

      if (pos.y < -5) {
        obj.disappeared = true;
        obj.disappearReason = `穿透地形(Y=${pos.y.toFixed(2)}<-5)`;
        (window as any).__objectStats.disappeared.push({
          name: obj.name, reason: obj.disappearReason,
          finalY: pos.y, finalPos: [pos.x, pos.y, pos.z],
        });
        scene.remove(obj.mesh);
      } else if (Math.abs(pos.x) > SIZE + 5 || Math.abs(pos.z) > SIZE + 5) {
        obj.disappeared = true;
        obj.disappearReason = `超出边界(${pos.x.toFixed(1)},${pos.z.toFixed(1)})`;
        (window as any).__objectStats.disappeared.push({
          name: obj.name, reason: obj.disappearReason,
          finalY: pos.y, finalPos: [pos.x, pos.y, pos.z],
        });
        scene.remove(obj.mesh);
      } else if (Math.abs(pos.y) > 100) {
        obj.disappeared = true;
        obj.disappearReason = `爆炸飞走(Y=${pos.y.toFixed(1)})`;
        (window as any).__objectStats.disappeared.push({
          name: obj.name, reason: obj.disappearReason,
          finalY: pos.y, finalPos: [pos.x, pos.y, pos.z],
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
    const cp = charBody.translation();
    const fwd = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), camTheta);
    const dir = mode === 'push' ? fwd : fwd.clone().negate();
    const strength = mode === 'push' ? 5 : 3;

    for (const obj of objects) {
      if (obj.disappeared) continue;
      const pos = obj.body.translation();
      const dx = pos.x - cp.x;
      const dz = pos.z - cp.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > RANGE) continue;
      obj.body.applyImpulse(
        { x: dir.x * strength, y: mode === 'push' ? 1 : 0, z: dir.z * strength },
        true,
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
  const MOVE_SPEED = 5;
  let lastT = performance.now();

  function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    const dt = Math.min((now - lastT) / 1000, 0.1);
    lastT = now;
    fc++; ft += dt;
    if (ft >= 1) { fps = fc; fc = 0; ft = 0; }

    // Character movement (kinematic — set next position)
    const mx = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
    const mz = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);

    const charPos = charBody.translation();
    let newX = charPos.x;
    let newZ = charPos.z;

    if (mx || mz) {
      const sin = Math.sin(camTheta), cos = Math.cos(camTheta);
      const dx = mx * cos + mz * sin;
      const dz = -mx * sin + mz * cos;
      const len = Math.sqrt(dx * dx + dz * dz) || 1;
      newX += (dx / len) * MOVE_SPEED * dt;
      newZ += (dz / len) * MOVE_SPEED * dt;
    }

    if (keys['KeyQ']) camTheta -= 0.04;
    if (keys['KeyE']) camTheta += 0.04;

    const newY = heightAt(newX, newZ) + CHAR_R;
    charBody.setNextKinematicTranslation({ x: newX, y: newY, z: newZ });

    // Physics step
    world.step();

    // Sync character mesh
    const cp = charBody.translation();
    charMesh.position.set(cp.x, cp.y, cp.z);

    // Sync objects
    for (const obj of objects) {
      if (obj.disappeared) continue;
      const pos = obj.body.translation();
      const rot = obj.body.rotation();
      obj.mesh.position.set(pos.x, pos.y, pos.z);
      obj.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);
    }

    // Check disappearance
    checkDisappearance();

    // Update object panel
    updateObjectPanel();

    // Camera
    const tx = cp.x + CAM_DIST * Math.sin(camTheta);
    const ty = cp.y + CAM_H;
    const tz = cp.z + CAM_DIST * Math.cos(camTheta);
    camera.position.lerp(new THREE.Vector3(tx, ty, tz), 1 - Math.pow(0.001, dt));
    camera.lookAt(cp.x, cp.y + 0.8, cp.z);

    renderer.render(scene, camera);

    const disappearedCount = objects.filter(o => o.disappeared).length;
    hud.innerHTML = `WASD 移动 | Q/E 旋转 | 左键推 | 右键拉<br>
FPS: ${fps} | 物体: 20 | 消失: ${disappearedCount}`;
  }

  animate();
  console.log('[G3] Pure demo v2 (Rapier heightfield) ready — tracking 20 objects');
}

main().catch(console.error);

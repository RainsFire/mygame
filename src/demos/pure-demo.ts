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
      .setRestitution(0.3)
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
  // WATER — 体积水系统（物理层：全局水位 + 阿基米德浮力）
  // 渲染层：简单半透明平面（Gerstner波等视觉效果待引擎层实现）
  // ============================================================
  const WATER_BASE_LEVEL = -1.3;
  const WATER_CX = -6, WATER_CZ = -0.5;
  const WATER_RADIUS = 8.25;

  // 计算盆地面积（用于 Δh = V_displaced / A_basin）
  const WATER_RES = 300;
  const WATER_CELL_SIZE = WATER_RADIUS * 2 / WATER_RES;
  let basinArea = 0;
  for (let iz = 0; iz <= WATER_RES; iz++) {
    for (let ix = 0; ix <= WATER_RES; ix++) {
      const wx = WATER_CX + (ix / WATER_RES - 0.5) * WATER_RADIUS * 2;
      const wz = WATER_CZ + (iz / WATER_RES - 0.5) * WATER_RADIUS * 2;
      const dx = wx - WATER_CX, dz = wz - WATER_CZ;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const th = heightAt(wx, wz);
      if (dist <= WATER_RADIUS && th < WATER_BASE_LEVEL) {
        basinArea += WATER_CELL_SIZE * WATER_CELL_SIZE;
      }
    }
  }

  // 水面渲染：盆地内半透明平面
  const waterVerts: number[] = [];
  const waterIndices: number[] = [];
  const waterGridIndex: (number | null)[][] = [];
  for (let iz = 0; iz <= WATER_RES; iz++) {
    waterGridIndex[iz] = [];
    for (let ix = 0; ix <= WATER_RES; ix++) {
      const wx = WATER_CX + (ix / WATER_RES - 0.5) * WATER_RADIUS * 2;
      const wz = WATER_CZ + (iz / WATER_RES - 0.5) * WATER_RADIUS * 2;
      const dx = wx - WATER_CX, dz = wz - WATER_CZ;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const th = heightAt(wx, wz);
      if (dist <= WATER_RADIUS && th < WATER_BASE_LEVEL) {
        waterGridIndex[iz][ix] = waterVerts.length / 3;
        waterVerts.push(wx, WATER_BASE_LEVEL, wz);
      } else {
        waterGridIndex[iz][ix] = null;
      }
    }
  }
  for (let iz = 0; iz < WATER_RES; iz++) {
    for (let ix = 0; ix < WATER_RES; ix++) {
      const v00 = waterGridIndex[iz][ix];
      const v10 = waterGridIndex[iz][ix + 1];
      const v01 = waterGridIndex[iz + 1][ix];
      const v11 = waterGridIndex[iz + 1][ix + 1];
      if (v00 !== null && v10 !== null && v01 !== null) waterIndices.push(v00, v01, v10);
      if (v10 !== null && v01 !== null && v11 !== null) waterIndices.push(v10, v01, v11);
    }
  }

  const waterGeo = new THREE.BufferGeometry();
  const waterPosAttr = new THREE.Float32BufferAttribute(waterVerts, 3);
  waterGeo.setAttribute('position', waterPosAttr);
  waterGeo.setIndex(waterIndices);

  const waterMaterial = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color(0x2288cc) },
      uOpacity: { value: 0.55 },
      uWaterLevel: { value: WATER_BASE_LEVEL },
    },
    vertexShader: `
      uniform float uWaterLevel;
      varying vec3 vWorldPos;
      void main() {
        vec3 p = position;
        p.y = uWaterLevel;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vWorldPos;
      void main() {
        float depthFactor = clamp((-vWorldPos.y + 1.0) / 3.0, 0.0, 1.0);
        vec3 col = mix(uColor * 1.3, uColor * 0.6, depthFactor);
        gl_FragColor = vec4(col, uOpacity);
      }`,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMaterial);
  waterMesh.renderOrder = 1;
  waterMesh.frustumCulled = false;
  scene.add(waterMesh);

  // 动态水位（物体排开水 → 水位上升）
  let currentWaterLevel = WATER_BASE_LEVEL;
  function updateWaterLevel(displacedVolume: number): void {
    const deltaH = basinArea > 0 ? displacedVolume / basinArea : 0;
    currentWaterLevel = WATER_BASE_LEVEL + deltaH;
    waterMaterial.uniforms.uWaterLevel.value = currentWaterLevel;
  }

  // ============================================================
  // BOUNDARY WALLS (四面 + 天空顶，完全密封)
  // ============================================================
  const HALF = SIZE / 2;
  const WALL_H = 30; // 高度30，覆盖 y=-5 到 y=25
  const WT = 5; // 墙厚度5，防止高速隧穿
  const WALL_Y_CENTER = 10; // 墙中心 y=10，覆盖 [-5, 25]

  function addWall(px: number, pz: number, sx: number, sz: number) {
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(sx, WALL_H, sz)
        .setTranslation(px, WALL_Y_CENTER, pz)
        .setCollisionGroups(GROUP_TERRAIN),
    );
  }
  // 四面边界墙 (墙向外延伸 WT/2，包围地形)
  addWall(0, -HALF - WT / 2, HALF + WT, WT / 2);
  addWall(0, HALF + WT / 2, HALF + WT, WT / 2);
  addWall(-HALF - WT / 2, 0, WT / 2, HALF + WT);
  addWall(HALF + WT / 2, 0, WT / 2, HALF + WT);

  // 天空顶 (ceiling)
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(HALF + WT, WT / 2, HALF + WT)
      .setTranslation(0, 25, 0)
      .setCollisionGroups(GROUP_TERRAIN),
  );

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
    volume: number;
    crossSection: number;
    physRadius: number;
    density: number;
    mass: number;
    dragCd: number; // 形状阻力系数 (真实物理值)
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
        .setCcdEnabled(true)
        .setTranslation(x, h + 1, z)
        .setLinearDamping(0.05)
        .setAngularDamping(0.05)
        .setCanSleep(false), // 禁止休眠：防止物体在空中冻结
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

    // 密度 (kg/m³ in engine units): 球体轻于水(0.5)→漂浮, 其他重于水→下沉
    // 真实参考: 木材≈0.5, 石头≈2.5, 铁≈7.8 (相对于水=1.0)
    const densities: Record<string, number> = { box: 2.5, sphere: 0.5, cylinder: 2.0, cone: 1.8 };
    const density = densities[type];
    colliderDesc
      .setCollisionGroups(GROUP_OBJECTS)
      .setFriction(0.5)
      .setRestitution(0.6)
      .setDensity(density);

    world.createCollider(colliderDesc, body);

    // 物理属性：基于实际几何计算体积、截面积
    let volume: number, crossSection: number, physRadius: number;
    switch (type) {
      case 'box':
        volume = Math.pow(size * 2, 3);
        crossSection = Math.pow(size * 2, 2);
        physRadius = size; // half-extent for upright orientation
        break;
      case 'sphere':
        volume = (4 / 3) * Math.PI * Math.pow(size, 3);
        crossSection = Math.PI * Math.pow(size, 2);
        physRadius = size;
        break;
      case 'cylinder': {
        const r = size * 0.6;
        const halfH = size;
        volume = Math.PI * r * r * halfH * 2;
        crossSection = Math.PI * r * r;
        physRadius = halfH; // half-height for upright rest
        break;
      }
      case 'cone': {
        const r = size * 0.6;
        const halfH = size;
        volume = (1 / 3) * Math.PI * r * r * halfH * 2;
        crossSection = Math.PI * r * r;
        physRadius = halfH; // half-height for base-down rest
        break;
      }
    }

    const mesh = new THREE.Mesh(
      meshGeo,
      new THREE.MeshStandardMaterial({ color: COLORS[id % COLORS.length] }),
    );
    mesh.castShadow = true;
    scene.add(mesh);

    // 形状阻力系数 (真实流体力学值: 球体0.47, 方块1.05, 圆柱0.82, 圆锥0.50)
    const dragCoeffs: Record<string, number> = { box: 1.05, sphere: 0.47, cylinder: 0.82, cone: 0.50 };

    const objMass = density * volume;
    const info: ObjectInfo = {
      id, name, type, body, mesh, spawnY: h + 1, disappeared: false, disappearReason: '',
      volume, crossSection, physRadius, density, mass: objMass, dragCd: dragCoeffs[type],
    };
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
    [4.5, 3.5], [-6, -1], [2.5, -4.5], [-5.5, 0], [5.5, 5.5],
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
    [-7, -0.5], [3.5, -5.5], [-4.5, 4.5], [6.5, 0.5], [0.5, 6.5],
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
      const onGround = Math.abs(pos.y - groundH - obj.physRadius) < 0.5;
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

  // Charge system: hold mouse to charge, release to throw
  let chargeStart = 0;
  let chargeMode: 'push' | 'pull' | null = null;
  let chargeHud = document.createElement('div');
  chargeHud.style.cssText = 'position:fixed;bottom:60px;left:50%;transform:translateX(-50%);width:200px;height:20px;background:#333;border-radius:4px;overflow:hidden;display:none;';
  const chargeBar = document.createElement('div');
  chargeBar.style.cssText = 'height:100%;width:0%;background:#4a8;transition:width 0.05s;';
  chargeHud.appendChild(chargeBar);
  document.body.appendChild(chargeHud);

  renderer.domElement.addEventListener('mousedown', (e) => {
    if (chargeMode) return; // already charging
    chargeStart = performance.now();
    chargeMode = e.button === 0 ? 'push' : 'pull';
    chargeHud.style.display = 'block';
  });
  renderer.domElement.addEventListener('mouseup', () => {
    if (!chargeMode) return;
    const chargeTime = (performance.now() - chargeStart) / 1000; // seconds
    applyImpulse(chargeMode, chargeTime);
    chargeMode = null;
    chargeHud.style.display = 'none';
    chargeBar.style.width = '0%';
  });
  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

  // Charge physics: v = baseV + chargeRate × t, capped at maxV
  // Real throwing: baseball pitcher ~40 m/s, casual ~15 m/s
  const CHARGE_BASE_V = 5;    // light tap (m/s)
  const CHARGE_MAX_V = 30;    // full power throw (m/s)
  const CHARGE_RATE = 16;     // velocity gain per second (m/s/s)

  // ============================================================
  // CAMERA
  // ============================================================
  const CAM_DIST = 8, CAM_H = 4;
  let camTheta = 0;

  // ============================================================
  // IMPULSE
  // ============================================================
  const RANGE = 1.5;

  function applyImpulse(mode: 'push' | 'pull', chargeTime: number) {
    const cp = charBody.translation();
    const fwd = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), camTheta);
    const dir = mode === 'push' ? fwd : fwd.clone().negate();
    const targetV = mode === 'push'
      ? Math.min(CHARGE_BASE_V + CHARGE_RATE * chargeTime, CHARGE_MAX_V)
      : Math.min(CHARGE_BASE_V * 0.6 + CHARGE_RATE * 0.6 * chargeTime, CHARGE_MAX_V * 0.6);

    for (const obj of objects) {
      if (obj.disappeared) continue;
      const pos = obj.body.translation();
      const dx = pos.x - cp.x;
      const dz = pos.z - cp.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > RANGE) continue;
      const m = obj.mass;
      const liftV = mode === 'push' ? Math.min(1 + chargeTime * 2, 5) : 0;
      obj.body.applyImpulse(
        { x: dir.x * m * targetV, y: m * liftV, z: dir.z * m * targetV },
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
  const MOVE_SPEED = 7.5;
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

    if (keys['KeyQ']) camTheta += 0.04;
    if (keys['KeyE']) camTheta -= 0.04;

    const newY = heightAt(newX, newZ) + CHAR_R;
    charBody.setNextKinematicTranslation({ x: newX, y: newY, z: newZ });

    // Water physics — 体积水系统（物理稳定）
    // 浮力: F = ρ_water × V_submerged × g
    // 阻力: F = 0.5 × ρ_water × Cd × A × v²
    // 水位: 全局水位（物体排开水 → 水位上升）
    const WATER_DENSITY = 1.0;
    const waterLevel = currentWaterLevel;
    let totalDisplacedVolume = 0;

    for (const obj of objects) {
      if (obj.disappeared) continue;
      const pos = obj.body.translation();
      const dx = pos.x - WATER_CX;
      const dz = pos.z - WATER_CZ;
      const dist2D = Math.sqrt(dx * dx + dz * dz);
      if (dist2D > WATER_RADIUS) continue;

      const terrainHeight = heightAt(pos.x, pos.z);
      if (terrainHeight >= waterLevel) continue;

      const objBottom = pos.y - obj.physRadius;
      const objTop = pos.y + obj.physRadius;
      if (objBottom >= waterLevel) continue;

      // 浸没体积计算 (按形状几何公式)
      let submergedVolume: number;
      let submergedFraction: number;
      if (objTop <= waterLevel) {
        submergedVolume = obj.volume;
        submergedFraction = 1.0;
      } else {
        const submersionDepth = waterLevel - objBottom;
        if (obj.type === 'sphere') {
          const R = obj.physRadius;
          const h = Math.min(submersionDepth, 2 * R);
          submergedVolume = Math.PI * h * h * (3 * R - h) / 3;
          submergedFraction = submergedVolume / obj.volume;
        } else if (obj.type === 'cone') {
          const H = obj.physRadius * 2;
          const rSq = obj.crossSection;
          const h = Math.max(0, Math.min(submersionDepth, H));
          submergedVolume = rSq * h * (1 - h / H + h * h / (3 * H * H));
          submergedFraction = submergedVolume / obj.volume;
        } else {
          submergedFraction = Math.max(0, Math.min(1, submersionDepth / (obj.physRadius * 2)));
          submergedVolume = obj.volume * submergedFraction;
        }
      }

      // 累计排开体积
      totalDisplacedVolume += submergedVolume;

      // 浮力 impulse = ρ_water × V_submerged × g × dt
      const buoyancyImpulse = WATER_DENSITY * submergedVolume * 10 * dt;
      obj.body.applyImpulse({ x: 0, y: buoyancyImpulse, z: 0 }, true);

      // 流体阻力 impulse = 0.5 × ρ × Cd × A_submerged × v² × dt
      const vel = obj.body.linvel();
      const dragArea = obj.crossSection * submergedFraction;
      const dragScale = 0.5 * WATER_DENSITY * obj.dragCd * dragArea * dt;
      obj.body.applyImpulse({
        x: -dragScale * vel.x * Math.abs(vel.x),
        y: -dragScale * vel.y * Math.abs(vel.y),
        z: -dragScale * vel.z * Math.abs(vel.z),
      }, true);

      // 角阻力: τ = -ρ × L × V_sub × ω × dt
      const angVel = obj.body.angvel();
      const charLength = Math.pow(obj.volume, 1 / 3);
      const angK = WATER_DENSITY * charLength * submergedVolume * dt;
      obj.body.applyTorqueImpulse({
        x: -angK * angVel.x,
        y: -angK * angVel.y,
        z: -angK * angVel.z,
      }, true);
    }

    // 更新水位（物体排开水 → 水位上升）
    updateWaterLevel(totalDisplacedVolume);

        // Physics step
    world.step();

    // Safety: detect and correct severe terrain penetration
    // Only intervene when significantly below terrain (Rapier handles normal collision)
    for (const obj of objects) {
      if (obj.disappeared) continue;
      const pos = obj.body.translation();
      const groundH = heightAt(pos.x, pos.z);
      const minY = groundH + obj.physRadius;
      if (pos.y < minY - 1.0) {
        obj.body.setTranslation({ x: pos.x, y: minY, z: pos.z }, true);
        const vel = obj.body.linvel();
        if (vel.y < 0) obj.body.setLinvel({ x: vel.x, y: 0, z: vel.z }, true);
      }
    }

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
    hud.innerHTML = `WASD 移动 | Q/E 旋转 | 左键长按蓄力推 | 右键长按蓄力拉<br>
FPS: ${fps} | 物体: 20 | 消失: ${disappearedCount}`;

    // Update charge bar
    if (chargeMode) {
      const ct = (performance.now() - chargeStart) / 1000;
      const maxT = (CHARGE_MAX_V - CHARGE_BASE_V) / CHARGE_RATE;
      const pct = Math.min(ct / maxT, 1) * 100;
      chargeBar.style.width = `${pct}%`;
      chargeBar.style.background = pct > 80 ? '#c44' : pct > 50 ? '#ca4' : '#4a8';
    }
  }

  animate();
  console.log('[G3] Pure demo v5 (volumetric water) ready');
}

main().catch(console.error);

import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

async function main() {
  await RAPIER.init();

  // Renderer
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = false;
  renderer.setClearColor(0x87CEEB);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x87CEEB, 20, 50);
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 60);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Physics
  const world = new RAPIER.World({ x: 0, y: -10, z: 0 });

  // Terrain
  const SIZE = 20, SEGS = 20, VC = SEGS + 1;

  function heightAt(x: number, z: number): number {
    return Math.sin(x * 0.3) * Math.cos(z * 0.3) * 1.5 + Math.sin(x * 0.15 + z * 0.1) * 0.8;
  }

  // Visual terrain
  const tGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEGS, SEGS);
  const posAttr = tGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const ix = i % VC;
    const iz = Math.floor(i / VC);
    const x = (ix / SEGS) * SIZE - SIZE / 2;
    const z = (iz / SEGS) * SIZE - SIZE / 2;
    posAttr.setXYZ(i, x, heightAt(x, z), z);
  }
  posAttr.needsUpdate = true;
  tGeo.computeVertexNormals();
  scene.add(new THREE.Mesh(tGeo, new THREE.MeshStandardMaterial({ color: 0x5a7a5a, roughness: 0.9 })));

  // Physics terrain (trimesh)
  const GROUP_TERRAIN = (1 << 16) | 4;
  const GROUP_CHARACTER = (2 << 16) | 4;
  const GROUP_OBJECTS = (4 << 16) | 7;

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
      const v00 = iz * VC + ix, v01 = (iz + 1) * VC + ix, v10 = iz * VC + ix + 1, v11 = (iz + 1) * VC + ix + 1;
      terrainIndices[ti++] = v00; terrainIndices[ti++] = v01; terrainIndices[ti++] = v10;
      terrainIndices[ti++] = v10; terrainIndices[ti++] = v01; terrainIndices[ti++] = v11;
    }
  }
  world.createCollider(
    RAPIER.ColliderDesc.trimesh(terrainVerts, terrainIndices).setFriction(0.8).setRestitution(0.3).setCollisionGroups(GROUP_TERRAIN),
  );

  // Boundary walls
  const HALF = SIZE / 2;
  function addWall(px: number, pz: number, sx: number, sz: number) {
    world.createCollider(RAPIER.ColliderDesc.cuboid(sx, 15, sz).setTranslation(px, 7.5, pz).setCollisionGroups(GROUP_TERRAIN));
  }
  addWall(0, -HALF - 2.5, HALF + 2.5, 2.5);
  addWall(0, HALF + 2.5, HALF + 2.5, 2.5);
  addWall(-HALF - 2.5, 0, 2.5, HALF + 2.5);
  addWall(HALF + 2.5, 0, 2.5, HALF + 2.5);

  // Lighting
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.0);
  dirLight.position.set(10, 20, 10);
  scene.add(dirLight);
  scene.add(new THREE.AmbientLight(0xffffff, 0.4));

  // Character
  const CHAR_R = 0.5;
  const charBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, heightAt(0, 0) + CHAR_R, 0),
  );
  world.createCollider(RAPIER.ColliderDesc.ball(CHAR_R).setCollisionGroups(GROUP_CHARACTER), charBody);
  const charMesh = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.3, 1.0, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0x55cc55 }),
  );
  scene.add(charMesh);

  // Objects — just 5 spheres for simplicity
  const objInfos: { body: RAPIER.RigidBody; mesh: THREE.Mesh; mass: number; physRadius: number }[] = [];
  const COLORS = [0xcc5555, 0x55aa77, 0x5588cc, 0xccaa55, 0xcc55cc];
  const spawnPositions: [number, number][] = [[3, 2], [-2, -3], [1, 4], [-4, 1], [4, -2]];

  for (let i = 0; i < 5; i++) {
    const [cx, cz] = spawnPositions[i];
    const h = heightAt(cx, cz);
    const isBox = i % 2 === 0;
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setCcdEnabled(true).setTranslation(cx, h + 1.5, cz)
        .setLinearDamping(0.05).setAngularDamping(0.05).setCanSleep(false),
    );
    if (isBox) {
      world.createCollider(RAPIER.ColliderDesc.cuboid(0.3, 0.3, 0.3).setCollisionGroups(GROUP_OBJECTS).setFriction(0.5).setRestitution(0.6).setDensity(2.5), body);
    } else {
      world.createCollider(RAPIER.ColliderDesc.ball(0.25).setCollisionGroups(GROUP_OBJECTS).setFriction(0.5).setRestitution(0.6).setDensity(0.5), body);
    }
    const mesh = new THREE.Mesh(
      isBox ? new THREE.BoxGeometry(0.6, 0.6, 0.6) : new THREE.SphereGeometry(0.25, 8, 8),
      new THREE.MeshStandardMaterial({ color: COLORS[i] }),
    );
    scene.add(mesh);
    objInfos.push({
      body, mesh,
      mass: body.mass(),
      physRadius: isBox ? 0.3 : 0.25,
    });
  }

  // Touch controls
  let touchMoveX = 0, touchMoveZ = 0;
  let joystickTouchId = -1, cameraTouchId = -1;
  let cameraTouchStartX = 0, cameraTouchStartTheta = 0;

  // Joystick (left)
  const joyBase = document.createElement('div');
  joyBase.style.cssText = 'position:fixed;bottom:40px;left:30px;width:110px;height:110px;border-radius:50%;background:rgba(255,255,255,0.12);border:2px solid rgba(255,255,255,0.25);touch-action:none;';
  const joyKnob = document.createElement('div');
  joyKnob.style.cssText = 'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,0.45);pointer-events:none;';
  joyBase.appendChild(joyKnob);
  document.body.appendChild(joyBase);

  joyBase.addEventListener('touchstart', (e) => { e.preventDefault(); joystickTouchId = e.changedTouches[0].identifier; updateJoystick(e.changedTouches[0]); });
  joyBase.addEventListener('touchmove', (e) => { e.preventDefault(); for (let i = 0; i < e.changedTouches.length; i++) { if (e.changedTouches[i].identifier === joystickTouchId) { updateJoystick(e.changedTouches[i]); break; } } });
  joyBase.addEventListener('touchend', (e) => { for (let i = 0; i < e.changedTouches.length; i++) { if (e.changedTouches[i].identifier === joystickTouchId) { joystickTouchId = -1; touchMoveX = 0; touchMoveZ = 0; joyKnob.style.transform = 'translate(-50%,-50%)'; break; } } });

  function updateJoystick(t: Touch) {
    const rect = joyBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    const maxR = rect.width / 2 - 20;
    let dx = t.clientX - cx, dy = t.clientY - cy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > maxR) { dx = dx / dist * maxR; dy = dy / dist * maxR; }
    joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    touchMoveX = dx / maxR;
    touchMoveZ = dy / maxR;
  }

  // Push/Pull buttons (right)
  function makeBtn(label: string, color: string, mode: 'push' | 'pull') {
    const btn = document.createElement('div');
    btn.textContent = label;
    btn.style.cssText = `position:fixed;bottom:${mode === 'push' ? 40 : 100}px;right:24px;width:56px;height:48px;border-radius:10px;background:${color};color:#fff;font-size:16px;font-weight:bold;display:flex;align-items:center;justify-content:center;touch-action:none;user-select:none;`;
    btn.addEventListener('touchstart', (e) => { e.preventDefault(); applyImpulse(mode); });
    document.body.appendChild(btn);
  }
  makeBtn('推', 'rgba(80,160,80,0.7)', 'push');
  makeBtn('拉', 'rgba(80,80,200,0.7)', 'pull');

  // Camera swipe (canvas)
  let camTheta = 0;
  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1 && joystickTouchId === -1) {
      const t = e.changedTouches[0];
      cameraTouchId = t.identifier;
      cameraTouchStartX = t.clientX;
      cameraTouchStartTheta = camTheta;
    }
  });
  canvas.addEventListener('touchmove', (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === cameraTouchId) {
        camTheta = cameraTouchStartTheta - (e.changedTouches[i].clientX - cameraTouchStartX) * 0.005;
        break;
      }
    }
  });
  canvas.addEventListener('touchend', (e) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === cameraTouchId) { cameraTouchId = -1; break; }
    }
  });

  // Keyboard fallback for desktop testing
  const keys: Record<string, boolean> = {};
  window.addEventListener('keydown', (e) => { keys[e.code] = true; });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  canvas.addEventListener('mousedown', (e) => { if (e.button === 0) applyImpulse('push'); if (e.button === 2) applyImpulse('pull'); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Impulse
  const RANGE = 1.5;
  function applyImpulse(mode: 'push' | 'pull') {
    const cp = charBody.translation();
    const fwd = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), camTheta);
    const dir = mode === 'push' ? fwd : fwd.clone().negate();
    const targetV = mode === 'push' ? 30 : 18;
    for (const obj of objInfos) {
      const pos = obj.body.translation();
      const dx = pos.x - cp.x, dz = pos.z - cp.z;
      if (Math.sqrt(dx * dx + dz * dz) > RANGE) continue;
      const m = obj.mass;
      obj.body.applyImpulse({ x: dir.x * m * targetV, y: mode === 'push' ? m * 5 : 0, z: dir.z * m * targetV }, true);
    }
  }

  // Main loop
  const MOVE_SPEED = 7.5;
  const CAM_DIST = 6, CAM_H = 3;
  let lastT = performance.now();
  let fps = 0, fc = 0, ft = 0;
  const hud = document.getElementById('hud')!;

  function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    const dt = Math.min((now - lastT) / 1000, 0.1);
    lastT = now;
    fc++; ft += dt;
    if (ft >= 1) { fps = fc; fc = 0; ft = 0; }

    const mx = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) + touchMoveX;
    const mz = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) + touchMoveZ;

    const charPos = charBody.translation();
    let newX = charPos.x, newZ = charPos.z;
    if (mx || mz) {
      const sin = Math.sin(camTheta), cos = Math.cos(camTheta);
      const dx = mx * cos + mz * sin, dz = -mx * sin + mz * cos;
      const len = Math.sqrt(dx * dx + dz * dz) || 1;
      newX += (dx / len) * MOVE_SPEED * dt;
      newZ += (dz / len) * MOVE_SPEED * dt;
    }
    if (keys['KeyQ']) camTheta += 0.04;
    if (keys['KeyE']) camTheta -= 0.04;

    const newY = heightAt(newX, newZ) + CHAR_R;
    charBody.setNextKinematicTranslation({ x: newX, y: newY, z: newZ });

    world.step();

    // Sync meshes
    const cp = charBody.translation();
    charMesh.position.set(cp.x, cp.y, cp.z);
    for (const obj of objInfos) {
      const pos = obj.body.translation();
      const rot = obj.body.rotation();
      obj.mesh.position.set(pos.x, pos.y, pos.z);
      obj.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);
    }

    // Camera
    const tx = cp.x + CAM_DIST * Math.sin(camTheta);
    const ty = cp.y + CAM_H;
    const tz = cp.z + CAM_DIST * Math.cos(camTheta);
    camera.position.lerp(new THREE.Vector3(tx, ty, tz), 1 - Math.pow(0.001, dt));
    camera.lookAt(cp.x, cp.y + 0.8, cp.z);

    renderer.render(scene, camera);
    hud.textContent = `FPS: ${fps}`;
  }

  animate();
  console.log('[Mobile] Minimal demo ready');
}

main().catch(console.error);

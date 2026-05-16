# MyGame 引擎设计文档

> 本文档包含引擎全部设计：架构、诊断、风险、计划、测试（794 案例）。

---

## ⚠️ 最高优先级原则（不可违背）

**禁止人工设定物理参数，必须由物理定律推导。**

所有物理效果必须基于真实物理公式计算，不得使用人为常数、速度上限、或"调参"方式模拟物理行为：

| 物理效果 | 公式 | 说明 |
|---------|------|------|
| 浮力 | `F = ρ_water × V_submerged × g` | 阿基米德原理，V_submerged 由几何公式精确计算 |
| 浸没体积（球体） | `V = πh²(3R-h)/3` | 球冠体积公式 |
| 浸没体积（圆锥） | `V(h) = πR²h[1 - h/H + h²/(3H²)]` | 截锥体积分公式 |
| 浸没体积（方块/圆柱） | `V = A × h` | 截面积恒定，线性精确 |
| 流体阻力 | `F = 0.5 × ρ × Cd × A × v²` | Cd 按真实形状取值：球体0.47、方块1.05、圆柱0.82、圆锥0.50 |
| 角阻力 | `τ = -k × ρ × V_sub × ω` | k 由特征长度推导，非人为常数 |
| 密度 | 真实物质比例 | 木材≈0.5、石头≈2.5、铁≈7.8（相对于水=1.0） |
| 水体积 | 有限水体 | 水是有限体积，物体排开水导致水位变化 |

**违反此原则的代码必须立即修正。此原则优先级高于所有其他设计和实现决策。**

---

## 1. 项目概述

构建一个 **AI 优先的 HD-2D 物理世界引擎**（基于 Three.js + Cannon.js），实现物理驱动的交互（推、拉、堆叠、弹射、约束），配合 HD-2D 渲染效果（像素精灵 + 3D 环境 + 光影后处理），提供声明式 API 和调试工具。

**核心卖点：硬核物理逻辑 + 华丽画面效果 = 好玩又好看的游戏。**

**引擎哲学：物理层的深度决定了游戏的乐趣上限。** 物理不是装饰——它是玩法的基础设施。物体间的推、拉、碰撞、堆叠、弹射、约束构成游戏的核心交互循环；HD-2D 渲染则让这些交互看起来令人惊叹。两者叠加产生的"好玩又好看"是引擎的终极目标。

**当前阶段：仅开发引擎，不含游戏内容。**

### 1.1 核心需求

| 需求 | 确认内容 |
|------|---------|
| 引擎定位 | AI 优先，服务于 Claude Code 编码 |
| 画面目标 | 岐路旅人 HD-2D 水准（像素精灵 + 3D 环境 + 现代光影） |
| 渲染方案 | Three.js 后端（真 3D 渲染） |
| 素材来源 | AI 生成（像素精灵、音效、BGM） |
| 目标平台 | 近 5 年 Android 设备（Android 8.0+） |
| 发布渠道 | Google Play |

### 1.2 交付物

| 能力 | 说明 |
|------|------|
| 物理世界 | Cannon.js 刚体物理：推、拉、堆叠、弹射、绳索、弹簧 |
| HD-2D 渲染 | 像素精灵 + 3D 环境 + 光影后处理 |
| 声明式 API | AI 用 JSON 配置描述场景和物理属性 |
| 调试工具 | 实体检视器、物理体可视化、性能面板、截图 API、日志系统 |
| 跨平台 | 浏览器开发 + Capacitor 打包 Android |

---

## 2. 技术架构

### 2.1 整体架构

```
┌─────────────────────────────────────────────────────┐
│  5. 游戏层（后期开发）                                │
│     剧情引擎 │ 任务系统 │ 战斗系统 │ 对话系统          │
├─────────────────────────────────────────────────────┤
│  4. 服务层（声明式 API + 模块协调）                    │
│     SceneManager │ ResourceManager │ Animation       │
│     Tween │ Audio │ Input │ CharacterController      │
│     SpatialQuery                                     │
├─────────────────────────────────────────────────────┤
│  3. 渲染层（可选 — Three.js）                         │
│     Billboard Sprites │ Physics Mesh │ Lighting       │
│     PostProcess │ Particles │ Camera                  │
│     可完全禁用，引擎核心不依赖渲染也能正常运行           │
├─────────────────────────────────────────────────────┤
│  2. 物理层（独立 — Cannon.js）                        │
│     PhysicsWorld │ RigidBody │ Constraints │ Materials │
│     CollisionEvents │ CollisionFiltering              │
├─────────────────────────────────────────────────────┤
│  1. 核心层                                            │
│     Entity │ Component │ Transform │ Scene            │
│     GameLoop │ Logger │ EngineError │ ObjectPool      │
│     平台适配（Capacitor/Web/触摸/分辨率）              │
└─────────────────────────────────────────────────────┘

    ↕ 贯穿所有层 ↕
  诊断：Logger │ Profiler │ CrashReporter │ DebugAPI

  设计原则：
  • 渲染层是可选的"观察窗口"，物理层是"世界真实状态"
  • 没有渲染，引擎仍可运行（无头模式）
  • 物理层完全独立，不依赖渲染层
```

**层级依赖规则：**
- 上层可以依赖下层，下层不依赖上层
- 物理层（2）完全独立，不依赖渲染层（3）
- 渲染层（3）可选，读取物理层位置但不反向依赖
- 服务层（4）协调物理层和渲染层的同步（通过 Transform）

### 2.2 渲染管线

**渲染层是可选的。** 以下管线仅在渲染启用时执行。无头模式下 GameLoop 只运行 update（物理 + 逻辑），跳过 render。

```
[3D Scene Setup]
     ↓
[Billboard Sprites] ─→ 像素精灵作为 Plane 贴图，始终面向相机
     ↓
[Environment Mesh] ─→ 地形、建筑、植被
     ↓
[Light Pass] ─→ DirectionalLight + PointLights + AmbientLight + 阴影
     ↓
[Render to FBO]
     ↓
[Post-Processing] ─→ Bloom + DOF + ColorGrade + Vignette
     ↓
[UI Overlay] ─→ Canvas 2D 渲染对话框、菜单
     ↓
[Output to Screen]
```

**无头模式（rendering disabled）：**
- `GameLoop` 只执行 `update()`，跳过 `render()`
- 物理模拟正常推进，碰撞事件正常触发
- 所有 API 调用正常工作（createScene、createSprite、applyForce 等）
- 截图 API 返回空字符串，不报错
- CI 环境、服务端物理模拟使用此模式

### 2.3 Billboard 精灵方案

```typescript
const sprite = engine.createSprite({
  texture: 'hero_idle',
  normalMap: 'hero_normal',   // AI 从像素精灵生成
  position: [x, y, z],
  size: [32, 48],
  billboard: true,            // 始终面向相机
  receiveLight: true,
  castShadow: true,
});
```

### 2.4 游戏循环

```typescript
const FIXED_DT = 1/60;  // 60Hz 逻辑更新
let accumulator = 0;

function gameLoop(frameTime: number) {
  const dt = Math.min(frameTime, 0.25);  // 帧时间封顶
  accumulator += dt;

  while (accumulator >= FIXED_DT) {
    updateLogic(FIXED_DT);  // 固定步长：物理 + 组件 update
    accumulator -= FIXED_DT;
  }

  if (renderingEnabled) {
    interpolate(accumulator / FIXED_DT);  // 物理-渲染插值
    render();  // 可变渲染（仅渲染启用时）
  }
}
```

**无头模式下 `renderingEnabled = false`，循环简化为 `updateLogic` 循环，不创建 WebGL 上下文。**

---

## 3. 目录结构

```
src/
├── engine/
│   ├── core/             # [核心层] GameLoop, Scene, Entity, Component, Transform(3D), EngineError
│   ├── math/             # [核心层] Vector3（物理层/核心层用；Vector2/Matrix4/Color 用 Three.js 内置）
│   ├── utils/            # [核心层] Logger, RingBuffer, EventEmitter, ObjectPool
│   ├── physics/          # [物理层] Cannon.js：刚体/碰撞/约束/材质/碰撞过滤
│   ├── renderer/         # [渲染层·可选] Three.js：BillboardSprite, Environment, Lighting, PostProcess, Particles, PerformanceLevel
│   ├── camera/           # [渲染层·可选] Camera（跟随、抖动、缩放）
│   ├── animation/        # [服务层] 精灵帧动画 + Tween
│   ├── audio/            # [服务层] Web Audio API
│   ├── input/            # [服务层] Input（触摸摇杆 + 键盘）
│   ├── resources/        # [服务层] Resources（纹理加载/缓存/卸载）
│   ├── api/              # [服务层] 声明式 API + DebugAPI + CharacterController + SpatialQuery
│   └── debug/            # [诊断·贯穿] Profiler, CrashReporter, 检视器
├── demo/                 # 示例 Demo
│   ├── scenes/
│   └── assets/
└── tests/                # 测试（794 案例）
    ├── unit/
    └── integration/
```

---

## 4. 核心模块依赖

| 模块 | 依赖 | 状态 |
|------|------|------|
| GameLoop | 无 | 待开发 |
| Scene/Entity/Component | GameLoop | 待开发 |
| Transform(3D) | Math | 待开发 |
| **Math (Vector3)** | **无** | **待开发** |
| BillboardSprite | Three.js | 待开发 |
| Lighting | Three.js | 待开发 |
| PostProcess | Three.js, Lighting | 待开发 |
| Camera | Scene, Three.js | 待完善 |
| Input | 无 | 待完善 |
| Animation | Entity | 待完善 |
| Physics | Entity, Cannon.js | 待开发 |
| PhysicsWorld | Cannon.js | 待开发 |
| RigidBody | PhysicsWorld, Transform | 待开发 |
| Constraints | PhysicsWorld | 待开发 |
| Resources | Three.js | 待开发 |
| Audio | 无 | 待开发 |
| Particles | Three.js, ObjectPool | 待开发 |
| Logger | RingBuffer | 待开发 |
| RingBuffer | 无 | 待开发 |
| Profiler | Logger | 待开发 |
| CrashReporter | Logger | 待开发 |
| DebugAPI | Logger, Profiler, CrashReporter | 待开发 |
| EngineError | Logger | 待开发 |
| **EventEmitter** | **无** | **待开发** |
| **ObjectPool** | **无** | **待开发** |
| PerformanceLevel | 无 | 待开发 |

---

## 5. AI 优先设计

### 5.1 声明式 API

```typescript
// 创建场景（含物理世界）
const scene = engine.createScene({
  name: 'demo_scene',
  camera: { type: 'follow', target: 'player' },
  lighting: {
    directional: { direction: [-1, -1, -1], intensity: 0.8, castShadow: true },
    ambient: { intensity: 0.3 },
  },
  physics: {
    gravity: [0, -9.8, 0],  // 物理世界重力
    enabled: true,
  },
  postProcess: {
    bloom: { threshold: 0.6, intensity: 0.8 },
    dof: { focusDistance: 10, focusRange: 5 },
    enabled: engine.performance.level >= 2,
  },
});

// 创建物理精灵（可推、可堆叠、可弹射）
const box = engine.createSprite({
  texture: 'crate',
  normalMap: 'crate_normal',
  position: [10, 5, 0],
  size: [32, 32],
  billboard: false,  // 物理物体通常不用 Billboard
  physics: {
    type: 'dynamic',      // dynamic(受重力/力) | static(不动) | kinematic(程序控制)
    shape: 'box',         // box | sphere | capsule
    mass: 5,              // 质量
    friction: 0.3,        // 摩擦系数（0-1）
    restitution: 0.5,     // 弹性（0=不弹，1=完美弹）
  },
  receiveLight: true,
  castShadow: true,
});

// 创建约束（绳索连接两个物体）
engine.createConstraint({
  type: 'rope',
  bodyA: 'player',
  bodyB: 'platform',
  maxLength: 10,
});

// 创建弹簧
engine.createConstraint({
  type: 'spring',
  bodyA: 'platform',
  bodyB: null,  // 连接世界坐标系
  anchorB: [0, 10, 0],
  stiffness: 50,
  damping: 5,
});

// 施加力
engine.physics.applyForce('player', [100, 0, 0]);  // 向右推
engine.physics.applyImpulse('ball', [0, 500, 0]);   // 瞬间向上冲

// 创建角色（角色控制器）
const hero = engine.createSprite({
  texture: 'hero',
  position: [0, 0, 0],
  size: [32, 48],
  billboard: true,
  physics: {
    type: 'dynamic',
    shape: 'capsule',
    mass: 1,
    character: true,       // 启用角色控制器（见 5.23）
    fixedRotation: true,
  },
});

// 角色控制（移动、跳跃、着地检测）
const ctrl = hero.characterController;
engine.input.onJoystick((dir) => {
  ctrl.move([dir.x, 0, dir.y], 5);  // 自动处理物理力
});
engine.input.onKeyPress('SPACE', () => {
  if (ctrl.isGrounded) ctrl.jump(7);  // 只有着地时才能跳
});

// 碰撞过滤（子弹只碰敌人，不碰玩家）
const bullet = engine.createSprite({
  physics: {
    type: 'dynamic',
    shape: 'sphere',
    mass: 0.1,
    collisionGroup: BULLET,
    collisionMask: ENEMY | ENVIRONMENT,  // 见 5.22 碰撞过滤
  },
});

// 空间查询（检测附近的敌人）
const nearby = engine.physics.queryBodiesInRadius([hero.x, hero.y, hero.z], 10, {
  filter: { collisionGroup: ENEMY },
});

// 射线检测（前方是否有墙）
const hit = engine.physics.raycast([hero.x, hero.y + 1, hero.z], [0, 0, -1], 5);
if (hit && hit.distance < 2) {
  console.log('前方有障碍');
}

// 物理生命周期（暂停菜单）
engine.physics.pause();   // 冻结所有物理
engine.physics.resume();  // 恢复

// 运行时修改重力（反转重力关卡）
engine.physics.setGravity([0, 9.8, 0]);

// 输入
engine.input.onJoystick((direction) => {
  sprite.move(direction.x * 100, direction.y * 100);
});

// 调试
engine.debug.showColliders(true);
engine.debug.inspectEntity(sprite);
const screenshot = engine.screenshot();
```

### 5.2 调试工具

| 工具 | 功能 | 触发方式 |
|------|------|---------|
| 实体检视器 | 查看所有实体属性 | 点击实体 |
| 性能面板 | FPS、内存、Draw Call | 调试模式按钮 |
| 状态快照 | 保存当前游戏状态 | 自动每分钟 |
| 截图 API | `engine.screenshot()` | API 调用 |
| 日志查询 | `engine.debug.getLogs()` | API 调用 |
| 崩溃报告 | `engine.debug.getLastCrash()` | API 调用 |

### 5.3 结构化错误

```typescript
EngineError.throw('ENTITY_NOT_FOUND', {
  entityName: 'hero',
  scene: 'BattleScene',
  suggestion: 'Check if the entity was spawned before this call.',
});
```

**完整错误码表：**

| 错误码 | 场景 | 恢复策略 |
|--------|------|---------|
| ENTITY_NOT_FOUND | 引用不存在的实体 | 抛错 |
| SCENE_NOT_FOUND | 切换到不存在的场景 | 保持当前场景 |
| TEXTURE_LOAD_FAILED | 纹理加载失败（网络/文件不存在） | 使用占位纹理 |
| TEXTURE_INVALID_FORMAT | 纹理格式不支持 | 使用占位纹理 |
| AUDIO_LOAD_FAILED | 音频加载失败 | 静默跳过 |
| AUDIO_CONTEXT_FAILED | AudioContext 创建失败 | 禁用音频系统 |
| WEBGL_NOT_SUPPORTED | 设备不支持 WebGL2 | 降级 Canvas 2D |
| WEBGL_CONTEXT_LOST | 运行时 WebGL 上下文丢失 | 尝试重建 |
| SHADER_COMPILE_FAILED | Shader 编译失败 | 使用默认 Shader |
| SCENE_SWITCH_FAILED | 场景切换过程中异常 | 保持当前场景 |
| COMPONENT_ERROR | 组件 update/render 抛错 | 禁用该组件 |
| POSTPROCESS_INIT_FAILED | 后处理初始化失败 | 禁用后处理 |
| RESOURCE_UNLOAD_FAILED | 资源卸载失败 | 记录日志，继续 |
| OUT_OF_MEMORY | 内存不足 | 卸载 LRU 资源重试 |
| API_INVALID_PARAMS | API 参数无效 | 抛错并附带修正建议 |
| API_DESTROYED | 对已销毁对象调用方法 | 抛错 |
| CAPACITOR_FILE_ERROR | Android 文件读写失败 | 降级到 localStorage |

### 5.4 日志系统（Logger）

**设计目标：** AI 可通过日志快速定位问题，内存缓冲最近日志用于调试。

```typescript
enum LogLevel { DEBUG = 0, INFO, WARN, ERROR, FATAL }

interface LogEntry {
  timestamp: number;
  level: LogLevel;
  module: string;
  message: string;
  context?: Record<string, unknown>;
  stack?: string;
  frameNumber?: number;
}

class Logger {
  private buffer: RingBuffer<LogEntry>;   // 最近 1000 条
  private level: LogLevel;                // 当前级别

  setLevel(level: LogLevel): void;
  debug(module, message, context?): void;
  info(module, message, context?): void;
  warn(module, message, context?): void;
  error(module, message, context?): void;
  fatal(module, message, context?): void;

  getRecent(n: number): LogEntry[];
  filterByModule(module: string): LogEntry[];
  filterByLevel(level: LogLevel): LogEntry[];
  filterByTimeRange(start: number, end: number): LogEntry[];
  export(): string;                       // 导出为 JSON
  clear(): void;
}
```

**日志级别使用：**

| 级别 | 生产环境 | 开发环境 |
|------|---------|---------|
| DEBUG | 不输出 | console 输出 |
| INFO | console 输出 | console 输出 |
| WARN | console 输出 | console 输出 |
| ERROR | console 输出 + 内存 | console 输出 + 内存 |
| FATAL | console 输出 + 内存 + throw | console 输出 + 内存 + throw |

### 5.5 环形缓冲区（RingBuffer）

```typescript
class RingBuffer<T> {
  constructor(capacity: number);
  push(item: T): void;
  getRecent(n: number): T[];
  getAll(): T[];
  clear(): void;
}
```

### 5.6 性能剖析器（Profiler）

```typescript
interface FrameMetrics {
  frameNumber: number;
  frameTime: number;
  fps: number;
  memoryUsed: number;
}

class Profiler {
  recordFrame(metrics: FrameMetrics): void;
  getAverage(field: string): number;
  getFrameHistory(n: number): FrameMetrics[];
}
```

### 5.7 崩溃报告（CrashReporter）

```typescript
interface CrashReport {
  error: { code, message, stackTrace };
  recentLogs: LogEntry[];  // 最近 100 条
  timestamp: number;
}

class CrashReporter {
  static capture(error: Error): CrashReport;
  static getLastCrash(): CrashReport | null;
}
```

### 5.8 AI 调试 API（DebugAPI）

```typescript
interface DebugAPI {
  getLogs(filter?: { module?, level?, limit? }): LogEntry[];
  getPerformance(): { fps, avgFrameTime, drawCalls, memory };
  findBottleneck(): string;
  getLastCrash(): CrashReport | null;
  inspectEntity(entityId: number): EntityDebugInfo;
  snapshot(): GameStateSnapshot;
  screenshot(): string;
}
```

### 5.9 错误恢复策略

| 错误类型 | 恢复策略 | 日志级别 |
|---------|---------|---------|
| 纹理加载失败 | 使用占位纹理，继续运行 | ERROR + WARN |
| 音频加载失败 | 静默跳过 | WARN |
| WebGL 上下文丢失 | 尝试重建，失败降级 Canvas 2D | FATAL |
| 场景切换失败 | 停留当前场景，显示错误 | ERROR |
| 后处理初始化失败 | 禁用后处理 | WARN |
| 内存不足 | 卸载最久未用资源 | WARN |
| 帧率 < 15fps | 自动降低性能等级 | WARN |

### 5.10 设备性能检测算法

```typescript
class PerformanceLevel {
  static detect(): number {
    // 1. WebGL2 支持
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return 0;

    // 2. GPU 信息（通过 WEBGL_debug_renderer_info 扩展）
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuRenderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';

    // 3. 设备内存（Chrome only）
    const deviceMemory = (navigator as any).deviceMemory ?? 4; // GB

    // 4. 逻辑处理器数
    const cores = navigator.hardwareConcurrency ?? 4;

    // 5. DPR
    const dpr = window.devicePixelRatio ?? 1;

    // 6. 基准测试：1000 个三角形渲染耗时
    const benchmarkMs = runMicroBenchmark(gl);

    // 综合评分
    if (deviceMemory >= 8 && cores >= 8 && benchmarkMs < 2) return 3;  // 高端 PC
    if (deviceMemory >= 6 && cores >= 6 && benchmarkMs < 5) return 2;  // 高端 Android/PC
    if (deviceMemory >= 4 && cores >= 4 && benchmarkMs < 10) return 1; // 中端 Android
    return 0; // 低端
  }
}
```

### 5.11 法线贴图生成算法

从 2D 像素精灵自动生成法线贴图，用于 3D 光照：

```
输入：像素精灵 RGBA 图像
     ↓
[Step 1] 转灰度高度图 — 用亮度公式: h = 0.299R + 0.587G + 0.114B，alpha=0 区域高度=-1
     ↓
[Step 2] Sobel 边缘检测 — 计算水平和垂直梯度：
         dh/dx = H(x+1,y) - H(x-1,y)
         dh/dy = H(x,y+1) - H(x,y-1)
     ↓
[Step 3] 生成法线 — N = normalize(-dh/dx, -dh/dy, 1)
         映射到 [0,255]: R = (Nx+1)/2*255, G = (Ny+1)/2*255, B = (Nz+1)/2*255
     ↓
[Step 4] 深度强度参数 — 可调 strength (默认 2.0)，乘以梯度值控制凹凸程度
     ↓
输出：法线贴图 PNG（与原精灵同尺寸）
```

### 5.12 Billboard 排序实现

Three.js 中 Billboard 精灵的深度排序问题：

**问题：** Three.js 默认按物体中心到相机距离排序，Billboard 精灵作为 Plane 会产生遮挡错误（精灵交叉时）。

**方案：**
1. 所有 Billboard 精灵放入一个 Group，设置 `renderOrder`
2. 使用 `Object3D.onBeforeRender` 手动更新四元数面向相机
3. 排序策略：按精灵底部的 Y 坐标排序（等距视角下的 Painter's Algorithm）
4. 地面 Y=0 的精灵，底部 Y 值越大越后渲染（覆盖远处精灵）
5. 使用 `depthWrite: false` + `transparent: true` 避免深度冲突

```typescript
// 每帧排序
function sortBillboards(sprites: BillboardSprite[], camera: Camera) {
  sprites.sort((a, b) => {
    const bottomA = a.position.y - a.size.height / 2;
    const bottomB = b.position.y - b.size.height / 2;
    return bottomA - bottomB; // Y 值小的先画
  });
  sprites.forEach((s, i) => s.renderOrder = i);
}
```

### 5.13 触摸摇杆设计

```typescript
interface JoystickConfig {
  zone: HTMLElement;       // 触摸区域（左半屏）
  deadZone: number;        // 死区半径（默认 0.1，0-1 归一化）
  maxRadius: number;       // 摇杆最大偏移像素（默认 50）
  color: string;           // 摇杆颜色
}

// 实现：
// 1. touchstart → 记录初始触摸点作为摇杆中心
// 2. touchmove → 计算偏移，归一化到 [-1, 1]，死区内输出 (0, 0)
// 3. touchend → 输出归零
// 4. 多点触控：第一个触摸点为摇杆，第二个为动作按钮
// 5. 键盘映射：WASD/方向键 → 同样的 [-1, 1] 输出
```

### 5.14 精灵动画帧存储格式

```json
{
  "name": "hero",
  "texture": "assets/sprites/hero.png",
  "frameWidth": 32,
  "frameHeight": 48,
  "animations": {
    "idle":   { "frames": [0, 1, 2, 3], "duration": 0.15, "loop": true },
    "walk":   { "frames": [4, 5, 6, 7], "duration": 0.1,  "loop": true },
    "attack": { "frames": [8, 9, 10],   "duration": 0.08, "loop": false }
  }
}
```

- 纹理存储为图集（sprite sheet），所有帧水平排列
- UV 坐标由引擎根据 frameWidth/frameHeight 自动计算
- 法线贴图使用同图集布局（`hero_normal.png`）

### 5.15 占位纹理规格

纹理加载失败时 AI 自动生成的回退纹理，无需外部文件：

```typescript
class PlaceholderTexture {
  static readonly WIDTH = 32;
  static readonly HEIGHT = 32;
  static readonly COLOR_A = [255, 0, 220]; // 品红
  static readonly COLOR_B = [0, 0, 0];     // 黑

  static generate(): ImageData {
    const data = new Uint8ClampedArray(32 * 32 * 4);
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const i = (y * 32 + x) * 4;
        const isEven = ((x >> 2) + (y >> 2)) % 2 === 0;
        const c = isEven ? this.COLOR_A : this.COLOR_B;
        data[i] = c[0]; data[i+1] = c[1]; data[i+2] = c[2]; data[i+3] = 255;
      }
    }
    return new ImageData(data, 32, 32);
  }
}
```

**识别规则：** 任何纹理包含 32x32 品红棋盘格模式即为占位纹理，AI 截图验证时跳过质量检查。

### 5.18 AI 自动化渲染验证

AI 通过截图 + 像素比对验证渲染结果，无需人眼判断：

```typescript
interface RenderVerification {
  screenshot(): string;                           // Base64 PNG
  pixelAt(x: number, y: number): [number, number, number, number];
  avgColor(rect?: { x, y, w, h }): [number, number, number];
  dominantColors(n: number): [number, number, number][];
  histogram(): { r: number[], g: number[], b: number[], a: number[] };
}

// AI 验证流程（集成在冒烟测试中）：
// 1. engine.screenshot() → 获取 Base64 PNG
// 2. avgColor({x:0,y:0,w:W,h:H}) → 不全黑（场景已渲染）
// 3. pixelAt(spriteX, spriteY) → 非占位纹理颜色（精灵已加载）
// 4. dominantColors(3) → 包含预期主色（光照/后处理生效）
// 5. histogram().r 的非零占比 > 5%（画面有内容）
```

**验证标准（机器可判读）：**

| 检查项 | 通过条件 | 失败处理 |
|--------|---------|---------|
| 场景非空 | `avgColor()` 的亮度 > 10 | 渲染管线异常 |
| 精灵存在 | 指定坐标像素非背景色 | 精灵未加载 |
| 光照生效 | 同一精灵不同角度颜色差异 > 阈值 | 光照未接入 |
| 非占位纹理 | 像素不匹配品红棋盘格 | 纹理加载失败 |
| 后处理生效 | Bloom 区域亮度高于原始值 | 后处理未启用 |

### 5.19 Three.js 技术陷阱与缓解

| 陷阱 | 症状 | 缓解策略 |
|------|------|---------|
| WebGL Context Lost | 黑屏/崩溃 | `renderer.domElement.addEventListener('webglcontextlost', ...)` 释放资源并尝试重建；3 次重建失败降级 Canvas 2D |
| 阴影性能杀手 | 低端机 < 10fps | 性能等级 0-1 禁用阴影；等级 2 用低分辨率 Shadow Map（512）；等级 3 允许 1024 |
| WebView 内存限制 | Android WebView 单个页面约 512MB | `renderer.info.memory` 监控，超 400MB 触发 LRU 卸载；纹理池总量限制 |
| Three.js 版本 API 变更 | 升级后编译失败 | 锁定 `three@^0.160.0`，升级前全量测试 |
| Billboard + 透明排序错误 | 精灵闪烁/穿透 | 强制 `depthWrite: false` + `transparent: true` + Y 坐标 Painter's 排序 |
| ShaderMaterial 编译失败 | 黑屏/控制台错误 | try-catch 包裹 material 创建，失败回退 MeshBasicMaterial |
| 高 DPR 性能崩溃 | DPR 3.0 设备渲染 9x 像素 | `renderer.setPixelRatio(Math.min(dpr, 2))` 封顶 |

```typescript
// Context Lost 自动恢复
class ContextLostHandler {
  private retryCount = 0;
  private maxRetries = 3;

  init(renderer: THREE.WebGLRenderer): void {
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      Logger.fatal('renderer', 'WebGL context lost', { retryCount: this.retryCount });
      if (this.retryCount < this.maxRetries) {
        this.retryCount++;
        setTimeout(() => this.tryRestore(), 1000);
      } else {
        this.fallbackToCanvas2D();
      }
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.retryCount = 0;
      Logger.info('renderer', 'WebGL context restored');
    });
  }
}
```

### 5.20 模拟器测试基础设施

AI 无法持有物理设备，通过模拟器实现自动化真机验证：

```bash
# scripts/test-android.sh — AI 可执行的模拟器测试脚本
# 1. 启动模拟器: emulator -avd test_device -no-snapshot -gpu swiftshader
# 2. 编译 APK: cd android && ./gradlew assembleDebug
# 3. 安装: adb install app-debug.apk
# 4. 启动 + 日志: adb shell am start -n com.mygame/.MainActivity
# 5. 采集: adb logcat -s MyGameEngine > test-output.log
# 6. 等待 30s 后截屏: adb shell screencap /sdcard/test.png && adb pull /sdcard/test.png
# 7. 解析日志：提取 FPS/内存/错误信息
# 8. 关闭: adb shell am force-stop com.mygame && adb emu kill
```

**推荐 AVD 配置：**

| AVD 名称 | 模拟设备 | Android 版本 | RAM | GPU | 用途 |
|-----------|---------|-------------|-----|-----|------|
| `test_mid` | Pixel 4 | Android 11 | 2GB | swiftshader | 中端验证（G1） |
| `test_low` | Pixel 2 | Android 8 | 1.5GB | swiftshader | 低端验证 |
| `test_high` | Pixel 6 | Android 13 | 4GB | host (GPU) | 高端验证（G2） |

**CI 集成：** GitHub Actions 使用 `reactivecircus/android-emulator-runner` action 运行模拟器测试。

### 5.21 CI/CD 配置

```yaml
# .github/workflows/ci.yml
name: Engine CI
on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npm test -- --coverage
      - uses: actions/upload-artifact@v4
        with:
          name: coverage
          path: coverage/

  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npx eslint src/

  android-smoke:
    runs-on: macos-latest  # macOS 支持 Android 模拟器硬件加速
    needs: test
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - uses: reactivecircus/android-emulator-runner@v2
        with:
          api-level: 30
          target: default
          arch: x86_64
          script: |
            cd android && ./gradlew connectedDebugAndroidTest
```

### 5.22 物理引擎设计（Cannon.js）

**设计原则：硬核物理逻辑 + 华丽画面效果 = 好玩又好看。**

**引擎哲学：物理层的深度决定游戏的乐趣上限。** 物理不是装饰——每一条物理法则都是独立的小系统，组合时产生涌现式玩法。

#### 物理法则体系

引擎实现 **5 大类 13 条物理法则**，覆盖日常物理经验：

```
1. 运动法则
   ├── 重力      — 万物下落（Cannon.js world.gravity）
   ├── 加速度    — F=ma，力改变运动状态（applyForce）
   ├── 阻尼      — 空气/流体阻力使物体减速（linearDamping / angularDamping）
   └── 终端速度  — 下落速度有硬上限（maxVelocity）

2. 接触法则
   ├── 摩擦力    — 接触面的阻力：冰面=滑，泥地=黏，橡胶=涩（ContactMaterial.friction）
   ├── 弹力      — 碰撞反弹：铁=硬，橡胶=弹（ContactMaterial.restitution）
   ├── 传送带    — 表面运动带动物体（surfaceVelocity）
   └── 碰撞响应  — 动量守恒，力传导链（impactVelocity → 连锁反应）

3. 环境法则
   ├── 浮力      — 水中物体受向上力，木头浮、石头沉（buoyancy）
   ├── 力场区域  — 风/水流/上升气流/磁力，持续施加方向力（ForceZone）
   └── 爆炸      — 径向冲量，距离衰减（explosion）

4. 约束法则
   ├── 绳索      — 拉力，不超过最大长度（rope）
   ├── 弹簧      — 弹力+阻尼，振荡后稳定（spring）
   ├── 铰链      — 旋转轴+角度限制（hinge + limits）
   └── 断裂      — 力超过阈值时约束失效（breakingForce）

5. 优化法则
   ├── 睡眠      — 静止物体不计算（sleep）
   ├── CCD       — 高速物体防穿透（ccdSpeedThreshold）
   └── 性能分级  — 物理体数量限制（PERF_MAX_BODIES）
```

**涌现式组合示例：**
- 重力 + 浮力 + 阻尼 = 石头沉底，木头浮水面，羽毛缓慢飘落
- 摩擦力 + 传送带 + 碰撞 = 工厂流水线推箱子
- 爆炸 + 约束断裂 + 重力 = 炸断绳索桥，碎片飞散后落下
- 力场 + 碰撞过滤 + 角色控制 = 风区吹飞敌人但不吹飞玩家

#### 物理法则默认生效原则

**核心原则：物理法则默认全部生效，开发者调整参数，而不是开关法则。**

物理世界就像真实世界——重力始终存在，空气阻力始终存在，摩擦力始终存在。开发者改变的是参数值（重力多大、阻力多强），而不是开关法则本身。

| 法则 | 默认行为 | 默认值 | 开发者可调 |
|------|---------|--------|-----------|
| **重力** | 始终生效 | `[0, -9.8, 0]` | 方向和强度（零重力=设为[0,0,0]） |
| **加速度** | 始终生效 | F=ma 内置 | 施加的力的大小 |
| **阻尼（空气阻力）** | 始终生效 | `linearDamping=0.01` `angularDamping=0.05` | 阻尼值（0=无阻力） |
| **终端速度** | 始终生效（clamp） | `maxVelocity=50` `maxAngularVelocity=20` | 上限值 |
| **摩擦力** | 始终生效 | `friction=0.3` | 材质参数（冰=0.05，泥=0.9） |
| **弹力** | 始终生效 | `restitution=0.3` | 材质参数（橡胶=0.95，铁=0.1） |
| **碰撞响应** | 始终生效 | 动量守恒 | 碰撞层过滤 |
| **传送带** | 有 surfaceVelocity 时生效 | `[0,0,0]`（无效） | 设非零值即生效 |
| **浮力** | 区域内始终生效 | 创建区域即生效 | waterDensity、buoyancy 材质参数 |
| **力场** | 区域内始终生效 | 创建区域即生效 | force、falloff、collisionMask |
| **爆炸** | 调用时触发 | — | position、radius、force |
| **睡眠** | **默认启用** | `allowSleep=true` `sleepSpeedLimit=0.1` | 阈值（不建议关） |
| **CCD** | **默认启用** | `ccdSpeedThreshold=1.0` | 速度阈值（不建议关） |

**法则的三种生效模式：**

```
1. 全局始终生效（每帧自动计算）
   ├── 重力、加速度、阻尼、终端速度、摩擦力、弹力、碰撞响应
   └── 睡眠、CCD（优化法则，始终开启）

2. 区域生效（区域存在即始终检测）
   ├── 浮力（body 进入水域区域时自动计算）
   └── 力场（body 进入力场区域时自动施力）

3. 事件触发（按需调用）
   └── 爆炸、约束断裂
```

#### 物理世界架构

```
PhysicsWorld（单例，每个 Scene 一个）
  ├── CANNON.World（重力、迭代次数、碰撞矩阵）
  ├── RigidBody[]（每个有物理属性的实体对应一个）
  ├── Constraint[]（铰链、弹簧、绳索、距离约束）
  └── Material[]（摩擦/弹性材质对）

每帧同步：
  1. Cannon.js step() 推进物理模拟
  2. 读取 RigidBody.position/quaternion → 写回 Entity.transform
  3. 碰撞事件 → 触发游戏逻辑（音效、粒子、伤害）
```

#### 物理体类型

| 类型 | 说明 | 示例 |
|------|------|------|
| `dynamic` | 受重力/力/碰撞影响，自由运动 | 箱子、球、角色 |
| `static` | 不动，其他物体可以碰它 | 地面、墙壁、平台 |
| `kinematic` | 程序控制位置，但能推动 dynamic 物体 | 移动平台、电梯 |

#### 碰撞形状

| 形状 | 适用场景 | 精度/性能 |
|------|---------|----------|
| `box` | 箱子、平台、角色（简化） | 低精度，最快 |
| `sphere` | 球、石头 | 低精度，快 |
| `capsule` | 角色（更准确的碰撞体） | 中精度 |
| `cylinder` | 柱子、树干 | 中精度 |
| `convex` | 不规则物体（凸包） | 高精度，较慢 |
| `trimesh` | 地形、复杂几何（仅 static） | 最高精度，最慢 |

#### 材质系统

```typescript
// 物理材质（不同于渲染材质）
const ice = engine.physics.createMaterial('ice', { friction: 0.05, restitution: 0.8 });
const mud = engine.physics.createMaterial('mud', { friction: 0.9, restitution: 0.1 });
const rubber = engine.physics.createMaterial('rubber', { friction: 0.6, restitution: 0.95 });

// 材质对交互（可选，覆盖默认计算）
engine.physics.setContactMaterial(ice, rubber, {
  friction: 0.1,
  restitution: 0.9,
});
```

#### 约束类型

| 约束 | 参数 | 效果 |
|------|------|------|
| `rope` | maxLength | 绳索（拉直后不超出） |
| `spring` | stiffness, damping | 弹簧（来回振荡） |
| `hinge` | pivot, axis | 铰链（门、秋千） |
| `distance` | distance | 固定距离 |
| `lock` | — | 锁定相对位置和旋转 |
| `pointToPoint` | pivotA, pivotB | 点对点（布娃娃关节） |

#### 物理体渲染策略

物理体不是 Billboard（不应始终面向相机），需要独立的渲染方案。

**注意：渲染层是可选的。无头模式下不创建 Mesh，物理体只在内存中存在。**

| 物理体类型 | 渲染方式 | 说明 |
|-----------|---------|------|
| `box` | Three.js BoxGeometry + MeshStandardMaterial | 真正的 3D 方块，受光影影响 |
| `sphere` | Three.js SphereGeometry + MeshStandardMaterial | 真正的 3D 球体 |
| `capsule` | Three.js CapsuleGeometry + MeshStandardMaterial | 角色碰撞体可视化 |
| `cylinder` | Three.js CylinderGeometry + MeshStandardMaterial | 柱子 |
| 带纹理的物理体 | 物理形状 + 贴图 Mesh | 箱子贴上木箱纹理 |
| 无头模式 | 不创建 Mesh | 物理体只存在于 PhysicsWorld 中 |

```typescript
// 物理体渲染同步：每帧更新 Three.js Mesh 位置/旋转 = cannonBody.position;
mesh.quaternion.copy(cannonBody.quaternion);
```

**非物理的装饰物体（角色、树木）仍使用 Billboard Sprite。** 物理体使用 3D Mesh，两者共存在同一场景中。

#### 物理-渲染同步（防抖动）

固定步长物理 + 可变帧率渲染会产生视觉抖动，需要插值。

**这是跨层数据流：物理层（2）写入 Transform → 渲染层（3）读取 Transform。** 无头模式下跳过插值。

```typescript
// 每帧渲染时，插值上一物理状态和当前物理状态（仅渲染启用时）
const alpha = accumulator / FIXED_DT;  // 0.0 ~ 1.0

for (const entity of physicsEntities) {
  entity.transform.position = lerp(entity.prevPhysicsPos, entity.currPhysicsPos, alpha);
  entity.transform.rotation = slerp(entity.prevPhysicsRot, entity.currPhysicsRot, alpha);
}

// 物理步进时保存上一状态（无论是否渲染都需要保存，保证状态一致）
function physicsStep() {
  for (const entity of physicsEntities) {
    entity.prevPhysicsPos = entity.currPhysicsPos.clone();
    entity.prevPhysicsRot = entity.currPhysicsRot.clone();
  }
  world.step(FIXED_DT);
  for (const entity of physicsEntities) {
    entity.currPhysicsPos = entity.body.position.clone();
    entity.currPhysicsRot = entity.body.quaternion.clone();
  }
}
```

#### 碰撞事件

```typescript
// 碰撞事件驱动游戏逻辑
engine.physics.onCollision((event) => {
  // event.type: 'start' | 'stay' | 'end'
  // event.bodyA, event.bodyB: 碰撞双方
  // event.contact: 碰撞点、法线、穿透深度
  // event.impactVelocity: 撞击速度（用于计算伤害/音效大小）

  if (event.impactVelocity > 5) {
    engine.audio.play('hit_heavy', { volume: Math.min(event.impactVelocity / 10, 1) });
    engine.particles.emit('dust', event.contact.point, 10);
  }
});
```

#### Cannon.js API 适配层

设计层 API 与 Cannon.js 实际 API 的映射关系：

```typescript
// 设计层 API（声明式）              →  Cannon.js 实际 API
// ─────────────────────────────────────────────────────────
// createMaterial('ice', {...})       →  new CANNON.Material('ice')
//                                       （friction/restitution 在 ContactMaterial 上定义）
// setContactMaterial(a, b, {friction, restitution})
//                                    →  const cm = new CANNON.ContactMaterial(matA, matB, opts)
//                                       world.addContactMaterial(cm)
// createBody({shape:'box',mass:5})   →  const body = new CANNON.Body({mass:5})
//                                       body.addShape(new CANNON.Box(halfExtents))
// applyForce(id, [x,y,z])           →  body.applyForce(new CANNON.Vec3(x,y,z), worldPoint)
// applyImpulse(id, [x,y,z])         →  body.applyImpulse(new CANNON.Vec3(x,y,z), worldPoint)
// createConstraint({type:'spring'})  →  new CANNON.Spring(bodyA, bodyB, {stiffness, damping})
// createConstraint({type:'rope'})    →  new CANNON.DistanceConstraint(bodyA, bodyB, maxDist)
// createConstraint({type:'hinge'})   →  new CANNON.HingeConstraint(bodyA, bodyB, {pivotA, axisA, ...})
// sleep/wake                        →  body.allowSleep = true; body.sleepSpeedLimit = 0.1; body.sleepTimeLimit = 1.0
// CCD                               →  body.ccdSpeedThreshold = 1.0; body.ccdSweptSphereRadius = 0.5
```

#### 环境法则：浮力、力场、爆炸

**浮力** — 物体在水中受向上力，木头浮、石头沉：

```typescript
// 创建水面（static sensor + 浮力配置）
engine.physics.createBuoyancyZone({
  position: [0, 0, 0],      // 水面中心
  size: [100, 10, 100],      // 水域范围（AABB）
  waterLevel: 5,             // 水面高度（Y坐标）
  waterDensity: 1.0,         // 水密度（影响浮力大小）
  waterDrag: 3.0,            // 水中阻力（比空气大很多）
  flowDirection: [1, 0, 0],  // 水流方向（可选，河水/洋流）
  flowStrength: 2,           // 水流力度
});

// 浮力自动计算：
// F_buoyancy = waterDensity × g × submergedVolume × buoyancyFactor
// buoyancyFactor 由物体材质决定（木头>1 浮，石头<1 沉）
engine.physics.createMaterial('wood', { friction: 0.4, restitution: 0.2, buoyancy: 1.2 });
engine.physics.createMaterial('stone', { friction: 0.6, restitution: 0.1, buoyancy: 0.3 });
engine.physics.createMaterial('feather', { friction: 0.1, restitution: 0, buoyancy: 0.8 });
```

**力场区域** — 风、水流、上升气流、磁力的统一抽象：

```typescript
// 风区（持续向右吹）
engine.physics.createForceZone({
  position: [10, 5, 0],
  size: [20, 10, 10],         // 力场范围（AABB）
  force: [5, 0, 0],           // 力的方向和大小
  type: 'wind',               // wind / current / updraft / magnet
  falloff: 'linear',          // linear（边缘减弱）/ constant（均匀）
  collisionMask: PLAYER | ITEM, // 只影响特定碰撞层
});

// 上升气流（向上吹飞）
engine.physics.createForceZone({
  position: [0, 0, 5],
  size: [3, 15, 3],
  force: [0, 15, 0],
  type: 'updraft',
});

// 磁力（向中心吸引，距离衰减）
engine.physics.createForceZone({
  position: [0, 5, 0],
  radius: 10,                 // 球形范围（不用 AABB）
  force: [0, 0, 0],           // 方向=指向中心（自动计算）
  type: 'magnet',
  strength: 20,
  falloff: 'inverse_square',  // 距离平方反比（真实磁力）
  collisionMask: BULLET,      // 只吸引子弹（金属）
});
```

**爆炸力** — 径向冲量，距离衰减：

```typescript
// 在指定位置引爆
engine.physics.explode({
  position: [10, 2, 0],       // 爆炸中心
  radius: 15,                 // 影响半径
  force: 500,                 // 基础冲量
  falloff: 'inverse',         // inverse（1/r）/ inverse_square（1/r²）
  upwardBias: 0.3,            // 向上偏移（爆炸把东西炸飞，不是水平推）
});

// Cannon.js 适配：
// 遍历 radius 内所有 body：
//   distance = body.position.distanceTo(center)
//   direction = (body.position - center).normalized
//   impulse = force × (1 - distance/radius) × direction
//   impulse.y += force × upwardBias  // 向上偏移
//   body.applyImpulse(impulse)
```

#### 接触法则：阻尼与传送带

**阻尼（空气/流体阻力）** — 没有阻力，物体永远不停：

```typescript
// PhysicsConfig 中新增阻尼字段
engine.createSprite({
  physics: {
    type: 'dynamic',
    shape: 'sphere',
    mass: 1,
    linearDamping: 0.01,    // 线速度衰减（0=无阻力，0.5=强阻力）
    angularDamping: 0.05,   // 角速度衰减
  },
});

// Cannon.js 适配：
// body.linearDamping = config.linearDamping  （每帧 velocity *= (1 - damping)）
// body.angularDamping = config.angularDamping
// 不同环境的典型值：
//   空气中: linearDamping=0.01, angularDamping=0.05
//   水中:   linearDamping=0.5,  angularDamping=0.5（由 BuoyancyZone 自动设置）
//   太空:   linearDamping=0,    angularDamping=0
```

**终端速度** — 防止数值爆炸的硬上限：

```typescript
// PhysicsWorldConfig 或运行时设置
engine.physics.setMaxVelocity(50);  // 线速度上限
engine.physics.setMaxAngularVelocity(20);  // 角速度上限

// 每帧 clamp:
// if (body.velocity.length() > maxVelocity) {
//   body.velocity = body.velocity.normalized × maxVelocity;
// }
```

**传送带** — 表面运动带动物体：

```typescript
// 创建传送带（kinematic body + 表面速度）
engine.createSprite({
  physics: {
    type: 'kinematic',
    shape: 'box',
    surfaceVelocity: [2, 0, 0],  // 表面向右以速度 2 运动
  },
});

// 站在上面的物体会被带着向右走
// Cannon.js 适配：body.surfaceVelocity = new CANNON.Vec3(2, 0, 0)
```

#### 碰撞过滤（层级系统）

物理引擎需要碰撞分组，否则子弹不碰队友、传感器不碰墙壁。

```typescript
// 碰撞层：每个 body 有 collisionGroup 和 collisionMask（位掩码）
const PLAYER = 1;       // 0b0001
const ENEMY = 2;        // 0b0010
const BULLET = 4;       // 0b0100
const ENVIRONMENT = 8;  // 0b1000

// 玩家子弹只碰敌人和环境
engine.createSprite({
  physics: {
    type: 'dynamic',
    shape: 'sphere',
    mass: 0.1,
    collisionGroup: BULLET,
    collisionMask: ENEMY | ENVIRONMENT,  // 不碰 PLAYER
  },
});

// 传感器：触发事件但不产生物理响应
engine.createSprite({
  physics: {
    type: 'static',
    shape: 'box',
    isSensor: true,  // 只触发碰撞事件，不推开物体
    collisionGroup: 16,
    collisionMask: PLAYER,
  },
});

// 碰撞事件中可判断层级
engine.physics.onCollision((event) => {
  if (event.bodyA.collisionGroup & BULLET && event.bodyB.collisionGroup & ENEMY) {
    // 子弹命中敌人
  }
});
```

**规则：** 两个 body 碰撞的条件是 `(bodyA.collisionGroup & bodyB.collisionMask) !== 0 && (bodyB.collisionGroup & bodyA.collisionMask) !== 0`。

#### 约束管理

```typescript
// 创建约束并获取 ID
const ropeId = engine.createConstraint({
  type: 'rope',
  bodyA: 'player',
  bodyB: 'anchor',
  maxLength: 10,
});

// 查询约束状态
const rope = engine.physics.getConstraint(ropeId);
// → { type: 'rope', bodyA, bodyB, currentLength: 7.5, tension: 120, active: true }

// 运行时修改约束参数
engine.physics.setConstraintParams(ropeId, { maxLength: 15 });  // 绳索变长

// 铰链角度限制
const doorId = engine.createConstraint({
  type: 'hinge',
  bodyA: 'door',
  bodyB: 'wall',
  pivotA: [0, -1, 0],
  axisA: [0, 0, 1],
  limits: { min: -Math.PI / 2, max: Math.PI / 2 },  // 只能开 90°
});
engine.physics.setConstraintParams(doorId, { limits: { min: 0, max: Math.PI } });

// 销毁约束（绳索断裂、门被拆掉）
engine.physics.destroyConstraint(ropeId);

// 约束断裂事件（力超过阈值自动断裂）
engine.physics.onConstraintBroken((event) => {
  // event.constraintId, event.tension
  engine.audio.play('rope_snap');
});
```

#### 物理生命周期控制

```typescript
// 暂停/恢复物理（暂停菜单）
engine.physics.pause();   // 所有 body 冻结
engine.physics.resume();  // 恢复到暂停前的状态

// 运行时修改重力（零重力关卡、反转重力）
engine.physics.setGravity([0, 0, 0]);     // 零重力
engine.physics.setGravity([0, 9.8, 0]);   // 反重力
engine.physics.setGravity([0, -20, 0]);   // 增强重力

// 运行时调整物理步长
engine.physics.setFixedTimestep(1 / 30);  // 降低精度提升性能

// 物理时间缩放（慢动作）
engine.physics.setTimeScale(0.3);  // 30% 速度
engine.physics.setTimeScale(1.0);  // 恢复正常
```

#### 物理-Entity 生命周期绑定

```typescript
// Entity 销毁 → 关联 RigidBody 自动从 PhysicsWorld 移除
entity.destroy();
// → PhysicsWorld.bodies 减少，Three.js Mesh 从 scene 移除

// Entity 销毁 → 关联约束自动断开
const e1 = engine.createSprite({ physics: { ... } });
const e2 = engine.createSprite({ physics: { ... } });
engine.createConstraint({ type: 'rope', bodyA: e1.id, bodyB: e2.id });
e1.destroy();
// → 约束自动销毁，e2 不再被绳索连接

// 场景切换 → PhysicsWorld 自动清理
engine.switchScene('new_scene');
// → 旧场景所有 body、constraint、material 清除
// → 新场景创建干净的 PhysicsWorld

// 一个 Entity 多个碰撞形状（复合体）
engine.createSprite({
  physics: {
    type: 'dynamic',
    shapes: [                    // 复合形状
      { type: 'box', size: [2, 1, 1], offset: [0, 0, 0] },  // 主体
      { type: 'sphere', radius: 0.5, offset: [0, 1, 0] },   // 头部
    ],
    mass: 10,
  },
});
```

**绑定规则：**
1. Entity 销毁时，RigidBody 从 PhysicsWorld 移除（非物理 Entity 无影响）
2. 约束涉及的两个 Entity 任一销毁 → 约束自动断开
3. 场景 `onExit()` → 所有 PhysicsWorld 资源清除
4. 物理步进期间 Entity 被销毁 → 延迟到步进结束后移除（安全）
5. 复合体（多个 shape）共享一个 RigidBody，offset 相对 Entity 中心

#### 性能策略

| 策略 | 说明 |
|------|------|
| 物理分级 | 性能等级 0：最多 20 物体，等级 3：最多 200 物体 |
| 睡眠机制 | 不动的物体自动进入 sleep 状态，不参与计算 |
| 空间划分 | Cannon.js 内置 Broadphase（Naive / SAP / Grid） |
| 简化形状 | 远处物体用 sphere/box 代替 convex |
| 子步长 | 低端机 1 substep，高端机 2-3 substep |
| CCD | 仅对高速物体启用连续碰撞检测 |

### 5.23 角色控制器

物理驱动的游戏最常见的需求——角色移动、跳跃、着地检测。角色控制器封装底层物理力，提供直觉的 API。

```typescript
// 创建角色（自动使用 Capsule 碰撞体）
const hero = engine.createSprite({
  texture: 'hero',
  position: [0, 5, 0],
  size: [32, 48],
  billboard: true,
  physics: {
    type: 'dynamic',
    shape: 'capsule',
    mass: 1,
    fixedRotation: true,  // 角色不翻倒
    character: true,       // 启用角色控制器
  },
});

// 获取角色控制器
const ctrl = hero.characterController;

// 角色移动（自动处理加速、摩擦、最大速度）
ctrl.move([1, 0, 0], 5);   // 向右移动，速度 5
ctrl.move([0, 0, -1], 5);  // 向前移动

// 跳跃（自动检查着地状态）
if (ctrl.isGrounded) {
  ctrl.jump(7);  // 跳跃力 7
}

// 着地检测（基于向下的短射线）
ctrl.isGrounded;  // true/false

// 角色属性配置
ctrl.maxSpeed = 8;           // 最大水平速度
ctrl.acceleration = 30;      // 加速度
ctrl.deceleration = 20;      // 减速度（松开按键后）
ctrl.jumpForce = 7;          // 跳跃力
ctrl.airControl = 0.3;       // 空中控制力（0-1，1=完全控制）
ctrl.stepHeight = 0.5;       // 台阶高度（自动走上台阶）
ctrl.slopeLimit = 45;        // 坡度限制（度，超过则滑下）
ctrl.groundCheckDistance = 0.2; // 着地检测距离
```

**角色控制器的物理实现：**
- 移动：不直接设置速度，而是施加水平力（`applyForce`），配合摩擦自然减速
- 跳跃：瞬间施加向上冲量（`applyImpulse`）
- 着地检测：每帧向下发射短射线（raycast 0.2m），碰到物体 = 着地
- 空中控制：空中施加的力乘以 `airControl` 系数
- `fixedRotation: true`：锁定旋转，防止角色翻倒

### 5.24 空间查询 API

物理游戏中需要"知道附近有什么"——触发区域、AI 感知、爆炸范围、射线检测。

```typescript
// 范围查询：返回半径内的所有物理体
const nearby = engine.physics.queryBodiesInRadius(
  [hero.x, hero.y, hero.z],  // 中心点
  10,                         // 半径
);
// → RigidBody[]（不包含 sleeping 的 body，可通过选项包含）
nearby.forEach(body => {
  console.log(body.entity.name, 'is nearby');
});

// 范围查询选项
const allNearby = engine.physics.queryBodiesInRadius(center, 5, {
  includeSleeping: true,           // 包含休眠的 body
  filter: { collisionGroup: ENEMY }, // 只查敌人
});

// 盒子查询：返回 AABB 范围内的物理体
const inArea = engine.physics.queryBodiesInBox(
  [minX, minY, minZ],  // 最小角
  [maxX, maxY, maxZ],  // 最大角
);

// 射线检测：判断前方是否有墙、鼠标点击选取物体
const hit = engine.physics.raycast(
  [hero.x, hero.y + 1, hero.z],  // 起点（眼睛高度）
  [1, 0, 0],                       // 方向（归一化向量）
  20,                               // 最大距离
);
if (hit) {
  // hit.body → 碰到的物理体
  // hit.point → 碰撞点世界坐标 [x,y,z]
  // hit.normal → 碰撞面法线 [x,y,z]
  // hit.distance → 起点到碰撞点距离
  console.log('前方', hit.distance, '米处有', hit.body.entity.name);
}

// 射线检测带过滤
const enemyHit = engine.physics.raycast(origin, direction, 50, {
  collisionMask: ENEMY,  // 只检测敌人
});

// 批量射线（扇形检测）
const hits = engine.physics.raycastMultiple(origin, [
  { direction: [-0.5, 0, -1], maxDistance: 10 },
  { direction: [0, 0, -1], maxDistance: 10 },
  { direction: [0.5, 0, -1], maxDistance: 10 },
]);
```

**Cannon.js 适配：**
- `queryBodiesInRadius` → 遍历 `world.bodies`，计算距离
- `queryBodiesInBox` → 遍历 `world.bodies`，AABB 检测
- `raycast` → `CANNON.Ray` + `result`（Cannon.js 内置射线检测）
- 性能优化：空间查询使用 Cannon.js Broadphase 加速

### 5.25 常见玩法示例

展示如何用引擎 API 实现典型物理玩法，作为开发者理解引擎能力的入口。

#### 推箱子

```typescript
// 玩家碰撞箱子 → 箱子被推开
const player = engine.createSprite({
  texture: 'hero',
  physics: { type: 'dynamic', shape: 'capsule', mass: 1, character: true },
});
const box = engine.createSprite({
  texture: 'crate',
  physics: { type: 'dynamic', shape: 'box', mass: 5, friction: 0.5 },
});

// 无需额外代码——物理引擎自动处理碰撞推力
// 玩家质量 1 vs 箱子质量 5 → 推得慢
// 如果玩家加速冲撞 → 箱子飞出去
```

#### 绳索桥

```typescript
// 多段绳索连接木板
const segments = [];
for (let i = 0; i < 10; i++) {
  segments.push(engine.createSprite({
    texture: 'plank',
    position: [i * 2, 5, 0],
    physics: { type: 'dynamic', shape: 'box', mass: 2 },
  }));
}

// 首尾固定在静态柱子上
const leftPillar = engine.createSprite({
  position: [0, 5, 0],
  physics: { type: 'static', shape: 'box' },
});
const rightPillar = engine.createSprite({
  position: [20, 5, 0],
  physics: { type: 'static', shape: 'box' },
});

// 连接绳索
engine.createConstraint({ type: 'rope', bodyA: leftPillar.id, bodyB: segments[0].id, maxLength: 2.5 });
for (let i = 1; i < 10; i++) {
  engine.createConstraint({ type: 'rope', bodyA: segments[i-1].id, bodyB: segments[i].id, maxLength: 2.5 });
}
engine.createConstraint({ type: 'rope', bodyA: segments[9].id, bodyB: rightPillar.id, maxLength: 2.5 });
```

#### 跷跷板

```typescript
// 底座（静态三角形支撑）
const fulcrum = engine.createSprite({
  position: [0, 0, 0],
  physics: { type: 'static', shape: 'box' },
});

// 长板（动态，铰链连接底座）
const board = engine.createSprite({
  position: [0, 1, 0],
  physics: { type: 'dynamic', shape: 'box', mass: 10 },
});
engine.createConstraint({
  type: 'hinge',
  bodyA: fulcrum.id,
  bodyB: board.id,
  pivotA: [0, 0.5, 0],
  axisA: [0, 0, 1],  // 绕 Z 轴旋转
});

// 角色跳上板子 → 物理自动计算倾斜
```

#### 陷阱门（铰链 + 触发器）

```typescript
// 陷阱门
const trapDoor = engine.createSprite({
  position: [5, 0, 0],
  physics: { type: 'dynamic', shape: 'box', mass: 3 },
});
engine.createConstraint({
  type: 'hinge',
  bodyA: 'wall',
  bodyB: trapDoor.id,
  pivotA: [5, 0, 0],
  axisA: [0, 0, 1],
  limits: { min: -Math.PI / 2, max: 0 },  // 只能向下开 90°
});

// 触发器（玩家踩上去 → 门打开）
const trigger = engine.createSprite({
  position: [5, -0.5, 0],
  physics: { type: 'static', shape: 'box', isSensor: true, collisionMask: PLAYER },
});
engine.physics.onCollision((event) => {
  if (event.bodyA === trigger.physicsBody || event.bodyB === trigger.physicsBody) {
    // 玩家踩到触发器 → 移除门约束，让门在重力下打开
    engine.physics.destroyConstraint(doorConstraintId);
  }
});
```

#### 弹射台

```typescript
// 弹射台（弹簧连接地面）
const pad = engine.createSprite({
  position: [0, 0, 0],
  physics: { type: 'dynamic', shape: 'box', mass: 0.5 },
});
engine.createConstraint({
  type: 'spring',
  bodyA: 'ground',
  bodyB: pad.id,
  stiffness: 500,
  damping: 10,
});

// 角色踩上弹射台 → 重力压缩弹簧 → 弹簧反弹把角色弹飞
// 也可主动触发：
engine.physics.onCollision((event) => {
  if (event.bodyA === pad.physicsBody || event.bodyB === pad.physicsBody) {
    pad.physicsBody.applyImpulse([0, 50, 0]);
  }
});
```

---

## 6. 性能分级

| 等级 | 设备 | 后处理 | 分辨率 | 粒子数 | 物理体数 | Substep |
|------|------|--------|--------|--------|---------|---------|
| 0 | 低端 Android | 禁用 | DPR 1.0 | <50 | <20 | 1 |
| 1 | 中端 Android | Bloom only | DPR 1.5 | <200 | <50 | 1 |
| 2 | 高端 Android / PC | 全部 | DPR 2.0 | <500 | <100 | 2 |
| 3 | 高端 PC | 全部 + 增强 | DPR 2.0+ | <1000 | <200 | 3 |

---

## 7. 风险评估

### 7.1 风险矩阵

| # | 风险 | 概率 | 影响 | 应对策略 |
|---|------|------|------|---------|
| R1 | Three.js + WebView 性能不达标 | **高** | 高 | W1 真机测试，不达标切换 2D Canvas + TWA |
| R2 | AI 素材风格不一致 | 高 | 中 | 建立风格指南，批量生成筛选 |
| R3 | Billboard 精灵排序 bug | 中 | 中 | Y 坐标 Painter's Algorithm + depthWrite:false |
| R4 | 后处理低端机无法运行 | 高 | 中 | 性能分级，自动禁用 |
| R5 | Capacitor WebView 白屏/启动慢 | **高** | 中 | 启用硬件加速，限制 DPR≤2 |
| R6 | 内存泄漏 | 中 | 高 | 对象池 + 资源卸载机制 |
| R7 | WebGL Context Lost 导致黑屏 | 中 | 高 | 5.19 ContextLostHandler 自动恢复，3 次失败降级 Canvas 2D |
| R8 | 阴影导致低端机卡顿 | 高 | 中 | 性能等级 0-1 禁用阴影，等级 2 用 512 Shadow Map |
| R9 | WebView 内存超限（~512MB） | 中 | 高 | `renderer.info.memory` 监控 + 400MB 阈值触发 LRU 卸载 |
| R10 | 物理模拟不稳定（抖动/穿透） | 中 | 高 | Cannon.js 睡眠机制 + CCD + 子步长调优 + 物理体数量限制 |
| R11 | 物理计算拖慢帧率 | 中 | 中 | 性能分级控制物理体数量（20/50/100/200），sleep 自动休眠 |

### 7.2 关键决策点（Go/No-Go）

| 节点 | 任务 | 通过条件 | 不通过预案 |
|------|------|---------|-----------|
| **G1** | T-06 | 冒烟测试全绿 + avgColor 亮度 > 10 + FPS ≥ 30 | 切换 2D Canvas + 等距视角 |
| **G2** | T-20 | 模拟器 HD-2D 全效果可运行 + 性能分级生效 | 降低后处理复杂度 |
| **G3** | T-38 | 794 测试通过 + 兼容性 + 长时间运行通过 | 继续修复 |

### 7.3 行业教训

| 教训 | 本项目应对 |
|------|-----------|
| 技术债务积累 | 每周重构，单元测试覆盖核心模块 |
| 缺乏早期验证 | G1 必须第 1 周真机测试 |
| 过度承诺功能 | 只实现设计文档明确的功能 |

---

## 8. 开发计划

### 8.1 方法论：AI 驱动垂直切片 + TDD

**核心原则：AI 按任务（Task）推进，每个任务产出可验证的代码。新模块接入不破坏已有功能。**

每个模块的开发循环：
```
① 定义 TypeScript interface → ② 写测试（红）→ ③ 实现（绿）→ ④ 接入 demo → ⑤ git commit
```

有一条**冒烟测试**（smoke test）从 T-06 开始永远不能断——它验证最核心的渲染管线，**全部自动化，AI 每次提交前运行**：

```
Three.js 初始化 → 创建场景 → 添加精灵 + 光照 → 相机跟随 → 渲染 1 帧 → 截图
```

**冒烟测试自动化检查项（AI 可直接解读）：**

| 检查项 | 通过条件 | 失败处理 |
|--------|---------|---------|
| WebGL2 初始化 | renderer 不为 null，无 WebGL error | 记录 FATAL 日志，标记 G0 失败 |
| 渲染 1 帧 | canvas.toDataURL() 返回有效 PNG（>1KB） | 截图为空 → 检查 Shader 编译日志 |
| FPS ≥ 30 | 渲染 100 帧平均 ≥ 30fps | 记录性能瓶颈到 Profiler |
| 内存无泄漏 | 100 帧后 memoryUsed 增长 < 5MB | 记录 WARN 到 Logger |
| Logger 可用 | Logger.info() 写入缓冲区，getRecent() 返回正确 | 基础设施问题，优先修复 |
| WebGL 无错误 | gl.getError() 返回 0（NO_ERROR） | 记录具体错误码和上下文 |
| 截图 API | engine.screenshot() 返回 Base64 PNG | DebugAPI 不可用，标记降级 |

### 8.2 AI 任务模型

AI 工作方式与人类不同：
- **无时间概念** — 不用"天"或"周"，用任务复杂度（S/M/L）和依赖顺序
- **可并行** — 无依赖的任务可同时推进
- **即时验证** — 每个任务完成后自动运行测试确认

```
任务复杂度：
  S = 单模块，无外部依赖（~20 行实现 + ~15 测试）
  M = 单模块，有依赖（~80 行实现 + ~30 测试）
  L = 多模块集成（~200 行实现 + ~35 测试）
```

### 8.3 阶段总览

```
Phase 1: 垂直切片 + 基础设施
  T-01~T-14 | 14 个任务 | 目标：可运行的 3D demo + 冒烟测试 + G1

Phase 2: HD-2D 渲染 + 物理系统
  T-15~T-29 | 15 个任务 | 目标：渲染 + 物理双核心 + 角色控制器 + 空间查询 + G2

Phase 3: 完善 + 文档 + Demo
  T-30~T-39 | 9 个任务 | 目标：物理 Demo 可玩 + 794 测试通过 + G3
```

### 8.4 Phase 1：垂直切片 + 基础设施（T-01 ~ T-13）

**目标：最小可运行 demo + 冒烟测试 + G1 性能验证。基础设施先行（Logger → EngineError → 工具类）。**

| 任务 | 复杂度 | 模块 | 依赖 | 产出 | 验收 |
|------|--------|------|------|------|------|
| T-01 | S | 项目初始化 | 无 | `package.json` + Vite + Vitest + Three.js + ESLint + `.github/workflows/ci.yml`（5.21） | `npm test` 和 `npx eslint src/` 通过 |
| T-02 | M | **接口先行** | T-01 | 所有模块的 TypeScript interface/type 定义 | 编译通过 |
| T-03 | S | **RingBuffer** | T-02 | 环形缓冲区 | 15 测试绿 |
| T-04 | M | **Logger + EngineError** | T-03 | 日志系统 + 结构化错误 + 17 错误码 | 15+17=32 测试绿 |
| T-05 | L | **最薄切片** | T-02, T-04 | Three.js 初始化 + 方块 + 灯 + 相机 + Logger 接入 | 浏览器看到画面 |
| T-06 | L | **冒烟测试 + G1** | T-05 | 集成测试：8.1 全部检查项 + 截图验证（5.18） | **G1 通过** |
| T-07 | M | **Math (Vector3)** | T-02 | Vector3 基础运算 + 常用静态方法 | 15 测试绿 |
| T-08 | S | **EventEmitter + ObjectPool** | T-02 | 工具类 | 35 测试绿 |
| T-09 | M | **GameLoop + Scene** | T-04, T-07 | 固定步长循环 + 场景管理 | 60 测试绿 |
| T-10 | M | **Entity + Component + Transform(3D)** | T-09 | ECS 框架 | 90 测试绿 |
| T-11 | M | **Camera** | T-10 | 透视/正交相机 + 跟随 + 抖动 + 缩放 | 35 测试绿 |
| T-12 | M | **BillboardSprite** | T-11 | 精灵面向相机 + 占位纹理（5.17） + Y 坐标排序 | 25 测试绿 |
| T-13 | M | **Input（键盘）** | T-10 | 键盘输入 + 方向映射 | 35 测试绿 |

**Phase 1 依赖图：**
```
T-01 ──→ T-02 ──┬──→ T-07(Math) ──────────┐
                 ├──→ T-08(EventEmitter)   │
                 └──→ T-03(RingBuffer)     │
                        ↓                   │
                     T-04(Logger+Error)     │
                        ↓                   ↓
                     T-05(最薄切片) ──→ T-06(冒烟/G1)

T-04,T-07 ──→ T-09(GameLoop+Scene) ──→ T-10(ECS) ──→ T-11(Camera) ──→ T-12(Billboard)
T-10(ECS) ──→ T-13(Input)
```

**Phase 1 累计测试：** 347 案例
**可并行：** T-07(Math) / T-08(EventEmitter+ObjectPool) 互不依赖。

### 8.5 Phase 2：HD-2D 渲染 + 物理系统（T-15 ~ T-29）

**目标：渲染 + 物理双核心。物理体可推、拉、堆叠、弹射。**

| 任务 | 复杂度 | 模块 | 依赖 | 产出 | 验收 |
|------|--------|------|------|------|------|
| T-15 | M | **Lighting** | T-12 | 方向光 + 点光源 + 阴影 + 阴影分级策略（5.19） | 20 测试绿 |
| T-16 | M | **法线贴图生成** | T-07 | Sobel 算法（5.11）— 纯图像处理，不依赖光照系统 | 测试绿 |
| T-17 | M | **PerformanceLevel** | T-15 | 设备检测 + 分级（5.10）+ 物理体数量分级 | 15 测试绿 |
| T-18 | M | **PostProcess-Bloom** | T-17 | 泛光效果 | Bloom 测试绿 |
| T-19 | M | **PostProcess-DOF + ColorGrade + Vignette** | T-18 | 景深 + 调色 | 20 测试绿 |
| T-20 | L | **G2 验证** | T-19 | 模拟器测试（5.20）+ AI 截图验证（5.18） | **G2 通过** |
| T-21 | M | **Resources** | T-04, T-12 | 纹理加载/缓存/卸载/LRU + 占位纹理回退（5.17） | 30 测试绿 |
| T-22 | M | **Animation-1** | T-21, T-10 | SpriteAnimation + AnimationController | 27 测试绿 |
| T-23 | M | **Animation-2** | T-22 | Tween + TweenManager + Ease | 18 测试绿 |
| T-24 | M | **PhysicsWorld** | T-10 | Cannon.js 集成 + 重力 + 子步长 + 睡眠机制 | 20 测试绿 |
| T-25 | M | **RigidBody + Materials** | T-24 | 刚体创建 + 形状 + 质量 + 摩擦/弹性材质 | 25 测试绿 |
| T-26 | M | **Constraints** | T-25 | 绳索 + 弹簧 + 铰链 + 距离约束 | 15 测试绿 |
| T-27 | M | **Collision Events** | T-25 | 碰撞事件 + 力的传导 + 音效/粒子触发 | 10 测试绿 |
| T-28 | M | **Input（触摸摇杆）** | T-13 | 触摸 + 多点触控 + 死区（5.13） | 测试绿 |
| T-29 | S | **Environment** | T-15 | 3D 地形基础 | 15 测试绿 |

**Phase 2 依赖图：**
```
T-15(Lighting) ──→ T-16(法线贴图)
                ──→ T-17(PerfLevel) ──→ T-18(Bloom) ──→ T-19(DOF) ──→ T-20(G2)
                ──→ T-29(Environment)

T-04 + T-12 ──→ T-21(Resources) ──→ T-22(Animation) ──→ T-23(Animation-2)

T-10(ECS) ──→ T-24(PhysicsWorld) ──→ T-25(RigidBody) ──┬──→ T-26(Constraints)
                                                        └──→ T-27(CollisionEvents)
T-13 ──→ T-28(触摸摇杆)
```

**Phase 2 累计测试：** 287 案例
**可并行：** T-21~T-23(渲染链) / T-24~T-27(物理链) / T-28(触摸) / T-29(Environment)。

### 8.6 Phase 3：完善 + 文档 + Demo（T-30 ~ T-39）

**目标：所有功能模块补齐。EngineError 已在 T-04 完成，DebugAPI 可直接使用。**

| 任务 | 复杂度 | 模块 | 依赖 | 产出 | 验收 |
|------|--------|------|------|------|------|
| T-30 | M | **Particles** | T-08 | 粒子系统 + 对象池复用 + 碰撞触发粒子 | 15 测试绿 |
| T-31 | M | **Audio** | T-08 | Web Audio 播放/暂停/音量/淡入淡出 + 碰撞音效 | 25 测试绿 |
| T-33 | M | **Profiler** | T-04 | FPS + 内存 + 帧时间 + 物理计算耗时 | 15 测试绿 |
| T-34 | M | **CrashReporter** | T-04, T-33 | 崩溃捕获 + 状态快照 | 10 测试绿 |
| T-35 | M | **DebugAPI** | T-34 | 实体检视 + 物理体可视化 + 性能面板 + 截图验证（5.18） | 25 测试绿 |
| T-36 | L | **声明式 API** | T-35 | 整合所有模块（含物理配置） | 35 测试绿 |
| T-37 | L | **物理 Demo** | T-36 | 推箱子 + 堆叠 + 弹射 + 绳索 + 碰撞粒子/音效 | 物理交互可玩 |
| T-38 | L | **全量回归** | T-37 | 794 案例 + 兼容性（9.4）+ 长时间运行（9.5） | **G3 通过** |
| T-39 | M | **API 文档** | T-38 | 文档 | — |

**Phase 3 累计测试：** 160 案例
**三阶段总计：347 + 287 + 160 = 794 案例**

### 8.7 AI 工作流程

```
开始新任务前：
  1. git pull（确保在最新代码上工作）
  2. npm test（确认冒烟测试和所有已有测试通过）

开发任务时：
  3. 写 TypeScript interface（如未在 T-02 中定义）
  4. 写测试（expect 正确行为）
  5. 实现（让测试变绿）
  6. 接入 demo/index.html，运行冒烟测试
  7. 截图验证：avgColor 亮度 > 10 + 无占位纹理

完成后：
  8. npm test（全部测试通过）
  9. git commit（附模块名 + 测试数）
```

### 8.8 回退规则

| 情况 | 处理 |
|------|------|
| 新模块导致冒烟测试断 | 立即回退该模块，修复后重新接入 |
| 模拟器性能不达标 | 降级渲染（禁用后处理），不阻塞后续开发 |
| 两个模块互相依赖 | 用 interface 隔离，先 mock 后实现 |
| 某任务多次尝试失败 | 拆分为更小的子任务，逐个完成 |

---

## 9. 测试计划

### 9.1 测试框架

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/engine/**/*.ts'],
      thresholds: { statements: 95, branches: 90, functions: 95, lines: 95 },
    },
    setupFiles: ['./tests/setup.ts'],
    testTimeout: 10000,
  },
});
```

### 9.2 Mock 配置

```typescript
// tests/setup.ts
import { vi } from 'vitest';

// WebGL2 Mock
function createMockGL() {
  const fn = vi.fn;
  const constants = {
    TEXTURE_2D: 0x0DE1, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401,
    FLOAT: 0x1406, ARRAY_BUFFER: 0x8892, DYNAMIC_DRAW: 0x88E8,
    COLOR_BUFFER_BIT: 0x00004000, DEPTH_BUFFER_BIT: 0x00000100,
    BLEND: 0x0BE2, SRC_ALPHA: 0x0302, ONE_MINUS_SRC_ALPHA: 0x0303,
    DEPTH_TEST: 0x0B71, VERTEX_SHADER: 0x8B31, FRAGMENT_SHADER: 0x8B32,
    HIGH_FLOAT: 0x8DF2, COMPILE_STATUS: 0x8B81, LINK_STATUS: 0x8B82,
    FRAMEBUFFER: 0x8D40, COLOR_ATTACHMENT0: 0x8CE0,
    TEXTURE0: 0x84C0, NEAREST: 0x2600, LINEAR: 0x2601,
    CLAMP_TO_EDGE: 0x812F, TRIANGLES: 0x0004,
  };
  let texId = 1, bufId = 1, progId = 1;
  return {
    ...constants,
    createTexture: fn(() => texId++), createBuffer: fn(() => bufId++),
    createProgram: fn(() => progId++), createShader: fn(() => ({})),
    createFramebuffer: fn(() => ({})), createVertexArray: fn(() => ({})),
    createRenderbuffer: fn(() => ({})),
    deleteTexture: fn(), deleteBuffer: fn(), deleteProgram: fn(),
    bindTexture: fn(), bindBuffer: fn(), bindFramebuffer: fn(),
    texImage2D: fn(), texParameteri: fn(), bufferData: fn(),
    shaderSource: fn(), compileShader: fn(), attachShader: fn(), linkProgram: fn(),
    useProgram: fn(), getProgramParameter: fn(() => true),
    getShaderParameter: fn(() => true),
    getAttribLocation: fn(() => 0), getUniformLocation: fn(() => ({})),
    enableVertexAttribArray: fn(), vertexAttribPointer: fn(),
    uniform1i: fn(), uniform1f: fn(), uniform2f: fn(), uniform3f: fn(),
    uniformMatrix4fv: fn(),
    enable: fn(), disable: fn(), blendFunc: fn(), clearColor: fn(),
    clear: fn(), viewport: fn(), drawArrays: fn(), drawElements: fn(),
    getExtension: fn(() => ({})), getParameter: fn(() => ''),
    isContextLost: fn(() => false),
    canvas: { width: 800, height: 600, addEventListener: fn(), removeEventListener: fn() },
  };
}

const mockGL = createMockGL();
HTMLCanvasElement.prototype.getContext = vi.fn((type: string) => {
  if (type === 'webgl2' || type === 'webgl') return mockGL;
  if (type === '2d') return { fillRect: vi.fn(), clearRect: vi.fn() };
  return null;
}) as any;

// Web Audio Mock
(globalThis as any).AudioContext = vi.fn(() => ({
  createBufferSource: vi.fn(() => ({
    connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
    buffer: null, loop: false, playbackRate: { value: 1 },
  })),
  createGain: vi.fn(() => ({
    connect: vi.fn(), disconnect: vi.fn(),
    gain: { value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() },
  })),
  createBuffer: vi.fn(() => ({})),
  decodeAudioData: vi.fn(() => Promise.resolve({ duration: 1 })),
  close: vi.fn(), destination: {}, sampleRate: 44100,
  resume: vi.fn(() => Promise.resolve()),
}));

// Fetch Mock
(globalThis as any).fetch = vi.fn(() => Promise.resolve({
  ok: true, status: 200,
  arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
  json: () => Promise.resolve({}),
}));

// Image Mock
(globalThis as any).Image = class {
  width = 0; height = 0;
  onload: (() => void) | null = null;
  src = '';
  constructor() { setTimeout(() => { this.width = 64; this.height = 64; this.onload?.(); }, 0); }
};

// requestAnimationFrame Mock
(globalThis as any).requestAnimationFrame = vi.fn((cb: (t: number) => void) => {
  return setTimeout(() => cb(performance.now()), 16);
});
(globalThis as any).cancelAnimationFrame = vi.fn((id: number) => clearTimeout(id));

let _perfNow = 0;
(globalThis as any).performance = { now: vi.fn(() => { _perfNow += 16.67; return _perfNow; }) };

// Cannon.js Mock（物理引擎）
(globalThis as any).CANNON = {
  World: vi.fn(() => ({
    addBody: vi.fn(),
    removeBody: vi.fn(),
    addConstraint: vi.fn(),
    removeConstraint: vi.fn(),
    addContactMaterial: vi.fn(),
    step: vi.fn((dt: number) => { /* 模拟物理推进 */ }),
    gravity: { set: vi.fn((x: number, y: number, z: number) => { /* 模拟重力设置 */ }) },
    broadphase: { type: 'naive' },
    allowSleep: true,
    solver: { iterations: 10 },
    bodies: [],
    constraints: [],
  })),
  Body: vi.fn((options: any) => ({
    position: { x: 0, y: 0, z: 0, set: vi.fn(), copy: vi.fn(), clone: vi.fn(() => ({ x: 0, y: 0, z: 0 })) },
    quaternion: { x: 0, y: 0, z: 0, w: 1, set: vi.fn(), copy: vi.fn(), clone: vi.fn(() => ({ x: 0, y: 0, z: 0, w: 1 })) },
    velocity: { x: 0, y: 0, z: 0, set: vi.fn() },
    angularVelocity: { x: 0, y: 0, z: 0, set: vi.fn() },
    mass: options?.mass ?? 0,
    type: options?.type ?? 1, // 1=dynamic, 2=static, 4=kinematic
    addShape: vi.fn(),
    shapes: [],
    applyForce: vi.fn((force: any, point: any) => { /* 模拟力施加 */ }),
    applyImpulse: vi.fn((impulse: any, point: any) => { /* 模拟冲量 */ }),
    linearDamping: 0.01,
    angularDamping: 0.01,
    allowSleep: true,
    sleepSpeedLimit: 0.1,
    sleepTimeLimit: 1.0,
    sleepState: 0, // 0=awake, 1=sleepy, 2=sleeping
    wakeUp: vi.fn(),
    sleep: vi.fn(),
    ccdSpeedThreshold: options?.ccdSpeedThreshold ?? 0,
    ccdSweptSphereRadius: options?.ccdSweptSphereRadius ?? 0,
  })),
  Box: vi.fn((halfExtents: any) => ({ type: 'Box', halfExtents })),
  Sphere: vi.fn((radius: number) => ({ type: 'Sphere', radius })),
  Capsule: vi.fn((radius: number, height: number) => ({ type: 'Capsule', radius, height })),
  Cylinder: vi.fn((radiusTop: number, radiusBottom: number, height: number, segments: number) => ({ type: 'Cylinder' })),
  ConvexPolyhedron: vi.fn((vertices: any, faces: any) => ({ type: 'ConvexPolyhedron' })),
  Trimesh: vi.fn((vertices: any, indices: any) => ({ type: 'Trimesh' })),
  Material: vi.fn((name: string) => ({ name, id: Math.random() })),
  ContactMaterial: vi.fn((matA: any, matB: any, options: any) => ({
    materials: [matA, matB],
    friction: options?.friction ?? 0.3,
    restitution: options?.restitution ?? 0.3,
    contactEquationStiffness: 1e8,
    contactEquationRelaxation: 3,
  })),
  Vec3: vi.fn((x: number = 0, y: number = 0, z: number = 0) => ({ x, y, z, set: vi.fn(), copy: vi.fn(), clone: vi.fn(() => ({ x, y, z })) })),
  Quaternion: vi.fn((x: number = 0, y: number = 0, z: number = 0, w: number = 1) => ({ x, y, z, w, set: vi.fn(), copy: vi.fn(), clone: vi.fn() })),
  PointToPointConstraint: vi.fn((bodyA: any, pivotA: any, bodyB: any, pivotB: any) => ({ type: 'PointToPoint' })),
  DistanceConstraint: vi.fn((bodyA: any, bodyB: any, distance: number) => ({ type: 'Distance', distance })),
  HingeConstraint: vi.fn((bodyA: any, bodyB: any, options: any) => ({ type: 'Hinge' })),
  LockConstraint: vi.fn((bodyA: any, bodyB: any) => ({ type: 'Lock' })),
  Spring: vi.fn((bodyA: any, bodyB: any, options: any) => ({
    type: 'Spring',
    stiffness: options?.stiffness ?? 100,
    damping: options?.damping ?? 1,
    restLength: options?.restLength ?? 1,
  })),
};

```

### 9.3 测试维度

| 维度 | 类型 | 频率 | AI 执行方式 |
|------|------|------|------------|
| 单元测试 | Vitest 自动化 | 每次提交 | `npm test`，CI 自动运行 |
| 渲染验证 | AI 截图 + 像素分析（Section 5.18） | 每阶段 | `engine.screenshot()` + `avgColor()` + `pixelAt()` |
| 冒烟测试 | 自动化检查（Section 8.1） | 每次提交 | CI 运行，7 项检查全过 |
| 性能测试 | 模拟器自动（Section 5.20） | 每周 | `adb logcat` 采集 FPS/内存 |
| 兼容性测试 | AVD 多机型（Section 5.20） | G1/G2/G3 | GitHub Actions `android-emulator-runner` |
| 长时间运行 | 帧循环自动化（Section 9.5） | G2/G3 | 单独测试套件，非每次提交 |

### 9.3.1 测试隔离规则

每个测试文件必须遵循以下规则，确保测试之间互不干扰：

```typescript
// tests/setup.ts — afterEach 全局清理
afterEach(() => {
  // 1. 重置所有 Mock 调用记录
  vi.clearAllMocks();

  // 2. 重置 performance.now 计数器
  _perfNow = 0;

  // 3. 清空 Logger 缓冲区
  // Logger.clear() 在每个使用 Logger 的测试中手动调用
});

// 每个测试文件的开头：
beforeEach(() => {
  // 重置 Entity ID 计数器（如果暴露了 reset 方法）
  // 清空全局对象池
});
```

**规则：**
1. 每个测试用例独立运行，不依赖其他测试的执行结果
2. 不依赖测试执行顺序（Vitest 默认并行）
3. 全局状态（Logger、PhysicsWorld、Scene）在 beforeEach/afterEach 中清理
4. 物理测试每个用例创建独立的 PhysicsWorld 实例
5. 渲染测试每个用例创建独立的 Three.js Scene + Renderer

### 9.4 兼容性测试目标

| ID | 设备 | 目标 |
|----|------|------|
| C-01 | Samsung Galaxy S21 (Android 11) | ≥60fps |
| C-02 | Xiaomi Redmi Note 10 (Android 11) | ≥30fps |
| C-03 | OPPO A57 (Android 12) | ≥30fps |
| C-04 | Chrome 最新版 (PC) | ≥60fps |
| C-05 | Safari 最新版 (模拟) | ≥60fps |
| C-06 | WebView Chrome 90+ | ≥30fps |
| C-07 | 分辨率 720x1280 | UI 正常 |
| C-08 | 分辨率 1080x2400 | UI 正常 |
| C-09 | DPR 1.0 / 2.0 / 3.0 | Canvas 缩放正确 |

### 9.5 长时间运行测试

**执行方式：** Vitest 单独测试套件（`tests/stress/`），使用 `testTimeout: 300000`（5 分钟），仅在 CI 和手动触发时运行，不在每次提交时执行。

| ID | 测试案例 | 预期结果 | 自动化断言方式 |
|----|---------|---------|---------------|
| L-01 | GameLoop 运行 10000 帧（~2.8 分钟 @60fps） | `renderer.info.memory` 增长 < 2MB | 对比第 1 帧和第 10000 帧的 `renderer.info.memory.textures` |
| L-02 | 10000 帧 + 每 100 帧创建/销毁 10 个实体 | 无未捕获错误，Logger.error 数量 = 0 | `logger.filterByLevel('ERROR').length === 0` |
| L-03 | 反复场景切换 50 次 | `performance.memory.usedJSHeapSize` 回到初始 ±5MB | 记录初始值，循环切换后对比差值 |
| L-04 | 反复创建/销毁 1000 个实体（含物理体） | 弱引用 (WeakRef) 全部被 GC 回收 | `WeakRef.deref()` 返回 undefined |

**注意：** L-03 和 L-04 依赖 `performance.memory` API（仅 Chrome），在 jsdom 中使用估算值（`renderer.info.memory`）。真机验证在 G2/G3 节点执行。

### 9.6 测试案例统计

| 模块 | 案例数 |
|------|-------|
| Transform | 30 |
| Component | 25 |
| Entity | 35 |
| Scene | 30 |
| GameLoop/Game | 35 |
| Camera | 35 |
| Input | 35 |
| Animation | 45 |
| Physics | 115 |
| CharacterController | 15 |
| SpatialQuery | 15 |
| Resources | 30 |
| Audio | 25 |
| Debug | 25 |
| API | 35 |
| PerformanceLevel | 15 |
| BillboardSprite/Renderer | 25 |
| Particles | 15 |
| Math (Vector3) | 15 |
| EventEmitter | 20 |
| ObjectPool | 15 |
| Lighting | 20 |
| Environment | 15 |
| PostProcess | 17 |
| Logger | 15 |
| RingBuffer | 15 |
| Profiler | 15 |
| CrashReporter | 10 |
| EngineError | 17 |
| Integration | 35 |
| **合计** | **794** |

### 9.7 覆盖率目标

| 模块 | 行覆盖 | 分支覆盖 |
|------|--------|---------|
| core/ | ≥95% | ≥90% |
| renderer/ | ≥85% | ≥80% |
| math/ | ≥95% | ≥90% |
| utils/ | ≥95% | ≥90% |
| debug/ | ≥90% | ≥85% |
| **整体** | **≥93%** | **≥88%** |

### 9.8 测试文件组织

```
tests/
├── setup.ts
├── unit/
│   ├── core/ (transform, component, entity, scene, game)
│   ├── math/ (vector3)
│   ├── camera/
│   ├── input/
│   ├── animation/
│   ├── physics/
│   ├── resources/
│   ├── audio/
│   ├── debug/ (debug, profiler, crashreporter)
│   ├── api/
│   ├── renderer/ (billboard, particles, lighting, environment, postprocess, performance)
│   └── utils/ (logger, ringbuffer, eventemitter, objectpool)
├── integration/
│   └── engine.integration.test.ts
```

### 9.9 执行计划

| 阶段 | 任务范围 | 同步测试 |
|------|---------|---------|
| Phase 1 | T-01~T-13 | RingBuffer(15), EventEmitter(20), ObjectPool(15), Logger(15), EngineError(17), Math(15), GameLoop(35), Scene(30), Entity(35), Component(25), Transform(30), Camera(35), Billboard(25), Input(35) = **347 案例** |
| Phase 2 | T-15~T-29 | Lighting(20), PerfLevel(15), PostProcess(17), Resources(30), Animation(45), Physics(115), CharacterController(15), SpatialQuery(15), Environment(15) = **287 案例** |
| Phase 3 | T-30~T-39 | Particles(15), Audio(25), Profiler(15), CrashReporter(10), Debug(25), API(35), Integration(35) = **160 案例** |

**总计：347 + 287 + 160 = 794 案例**

### 9.10 详细测试案例

#### Transform — 30 案例

```
  T-001  默认值 x=0, y=0, scaleX=1, scaleY=1, rotation=0
  T-002  worldX 返回 x
  T-003  worldY 返回 y
  T-004  setPosition(100, 200) → x=100, y=200
  T-005  setPosition 返回 this（可链式调用 transform.setPosition(1,2).setScale(2)）
  T-006  setPosition(-50, -100) → x=-50, y=-100
  T-007  setPosition(0, 0) → x=0, y=0
  T-008  setPosition(1e9, 1e9) → x=1e9（不溢出）
  T-009  setPosition(NaN, 0) → 不抛错，位置保持原值不变
  T-010  setPosition(Infinity, 0) → 不抛错，位置保持原值不变
  T-011  setPosition(1.5, 2.7) → x=1.5, y=2.7（保留精度）
  T-012  setScale(2) → scaleX=2, scaleY=2
  T-013  setScale(2, 3) → scaleX=2, scaleY=3
  T-014  setScale 返回 this
  T-015  setScale(-1) → scaleX=-1（水平镜像）
  T-016  setScale(0) → scaleX=0, scaleY=0（允许零缩放）
  T-017  setScale(0.001) → scaleX=0.001（极小但有效）
  T-018  setScale(NaN) → 不抛错，缩放保持原值不变
  T-019  setRotation(0) → rotation=0
  T-020  setRotation(90) → rotation=PI/2（角度转弧度）
  T-021  setRotation(180) → rotation=PI
  T-022  setRotation(-90) → rotation=-PI/2
  T-023  setRotation 返回 this
  T-024  setRotation(NaN) → 不抛错，旋转保持原值不变
  T-025  translate(10, 20) → x+=10, y+=20
  T-026  translate(-5, -10) → x-=5, y-=10
  T-027  translate(0, 0) → 位置不变
  T-028  translate 返回 this
  T-029  translate(10, 20) 连续 3 次 → x+=30, y+=60
  T-030  setScale(0.001) 后 translate(100, 200) → x=100*0.001, y=200*0.001（缩放影响位移）
```

#### Component — 25 案例

```
  C-001  entity 默认 null, enabled 默认 true
  C-002  onAdd 在 addComponent 时被调用
  C-003  onRemove 在 removeComponent 时被调用
  C-004  添加后 entity 引用指向所属 Entity
  C-005  移除后 entity=null
  C-006  onAdd/onRemove 可被子类覆写（子类方法被调用）
  C-007  transform 返回 entity.transform
  C-008  entity=null 时 transform 返回 undefined
  C-009  enabled=true onUpdate 被调用（参数 dt > 0）
  C-010  enabled=false onUpdate 不被调用
  C-011  enabled=true onRender 被调用
  C-012  enabled=false onRender 不被调用
  C-013  运行时切换 enabled → 立即生效（下一帧符合新状态）
  C-014  连续切换 enabled 10 次 → 最终状态为最后一次设置的值
  C-015  onUpdate 接收 dt 参数且 dt > 0
  C-016  onRender 接收渲染参数（含 interpolation alpha）
  C-017  子类继承 Component → instanceof Component === true
  C-018  子类可访问 entity/enabled/transform
  C-019  多个子类实例的 entity/enabled 互不干扰
  C-020  子类 onUpdate 可调用 super.onUpdate(dt)
  C-021  enabled=false 仍可 get/set 自定义属性
  C-022  同一组件实例被 addComponent 两次 → 只添加一次，不抛错
  C-023  onAdd 抛错 → Entity 捕获错误，不中断添加流程
  C-024  onUpdate 抛错 → 被捕获并记入 Logger（ERROR 级别），游戏循环继续
  C-025  组件销毁后 onUpdate/onRender 不调用
```

#### Entity — 35 案例

```
  E-001  默认 name="entity", active=true, tag=""
  E-002  自定义 name → entity.name === "hero"
  E-003  id 自动递增（后创建的 id > 先创建的）
  E-004  transform 不为 null（自动创建）
  E-005  addComponent 返回组件，组件.entity 指向该实体
  E-006  onAdd 被调用
  E-007  添加 3 个不同类型组件 → components.length === 3
  E-008  添加同类型多个 → components.length 递增
  E-009  添加 100 个组件 → components.length === 100，遍历不超过 1ms
  E-010  removeComponent 成功 → components.length 减少
  E-011  onRemove 被调用，组件.entity=null
  E-012  移除不存在的组件 → 不抛错，components.length 不变
  E-013  移除后 components.length 减少
  E-014  移除中间组件 → 前后组件的 update 顺序不变
  E-015  getComponent(TestComponent) → 返回 TestComponent 实例
  E-016  getComponent(UnknownComponent) → 返回 undefined
  E-017  getComponent 同类型多个 → 返回第一个
  E-018  getComponents(TestComponent) → 返回所有匹配的数组
  E-019  getComponents(UnknownComponent) → 返回 []
  E-020  active=true → update 调用所有 enabled 组件的 onUpdate
  E-021  active=false → 无组件的 onUpdate 被调用
  E-022  组件 enabled=false → 该组件被跳过，其他组件正常
  E-023  update(0.016) → dt=0.016 正确传递到组件
  E-024  active=true → render 调用所有 enabled 组件的 onRender
  E-025  active=false → 无组件的 onRender 被调用
  E-026  destroy → 清除所有组件、active=false、components=[]
  E-027  destroy 后 addComponent → 不抛错，组件正常添加
  E-028  快速 add/remove 50 次 → 最终 components.length === 0
  E-029  组件 update 顺序与添加顺序一致（按 index 0→n）
  E-030  getComponent<TestComponent>() → 返回类型为 TestComponent
  E-031  tag 属性可读写 → entity.tag = "enemy"; entity.tag === "enemy"
  E-032  设置 tag 后 findEntitiesByTag("enemy") → 包含该实体
  E-033  destroy 后 update/render 不调用任何组件
  E-034  重复 destroy 两次 → 不抛错，不重复调用 onRemove
  E-035  创建 1000 个 Entity 后全部 destroy → components 全部为空
```

#### Scene — 30 案例

```
  S-001  name 正确, entities 默认 []
  S-002  createEntity 返回新实体并添加到 entities
  S-003  实体 id 唯一
  S-004  创建 500 个实体正常
  S-005  removeEntity 从列表移除并调用 destroy
  S-006  移除不存在的不报错
  S-007  findEntity 按 name 查找
  S-008  findEntity 未找到返回 undefined
  S-009  findEntitiesByTag 返回所有匹配
  S-010  findEntitiesByTag 无匹配返回 []
  S-011  update 更新所有实体
  S-012  render 渲染所有实体
  S-013  非活跃实体被跳过
  S-014  onEnter 在进入时调用
  S-015  onExit 在退出时调用
  S-016  旧 onExit 先于新 onEnter
  S-017  onExit 销毁所有实体
  S-018  空场景 update/render 正常
  S-019  1000 实体场景 update 正常
  S-020  快速创建/销毁 100 次无泄漏
  S-021  子类必须实现 onEnter
  S-022  removeEntity 后 entities.length 减少
  S-023  createEntity 可传入 name/tag
  S-024  场景切换过程中错误不崩溃
  S-025  getEntityById 返回正确实体
  S-026  getEntityById 不存在返回 undefined
  S-027  scene.entityCount 返回实体数
  S-028  removeAllEntities 清空
  S-029  entities 返回只读副本
  S-030  scene.paused=true 时 update 不调用
```

#### GameLoop/Game — 30 案例

```
  GL-001  创建 WebGL2 上下文
  GL-002  Canvas 不存在抛错
  GL-003  WebGL2 不支持抛错
  GL-004  scene 返回当前场景
  GL-005  fps 初始 0
  GL-006  start 后 running
  GL-007  stop 后不 running
  GL-008  重复 start 不启动多个
  GL-009  stop 未启动不崩溃
  GL-010  switchScene 切换场景
  GL-011  旧 onExit + 新 onEnter
  GL-012  null 场景不崩溃
  GL-013  快速 switchScene 5 次稳定
  GL-014  update 以固定步长调用
  GL-015  一帧内多次 update（低帧率补偿）
  GL-016  帧时间封顶 0.25s
  GL-017  运行 1 秒后 fps 更新
  GL-018  resize 更新 canvas 尺寸和 viewport
  GL-019  DPR > 1 正确缩放
  GL-020  resize 监听 window 事件
  GL-021  screenshot 返回 data URL
  GL-022  screenshot 以 "data:image/png" 开头
  GL-023  渲染场景中所有实体
  GL-024  无场景时渲染不崩溃
  GL-025  clearColor 正确设置背景
  GL-026  游戏循环用 requestAnimationFrame
  GL-027  frameNumber 递增
  GL-028  错误不中断游戏循环
  GL-029  destroy 清理资源
  GL-030  destroy 后 start 不崩溃
  GL-031  headless 模式启动 → 不创建 WebGL 上下文
  GL-032  headless 模式 update → 物理正常推进，帧号递增
  GL-033  headless 模式 screenshot → 返回空字符串，不报错
  GL-034  headless 模式物理碰撞 → 碰撞事件正常触发
  GL-035  headless → rendering 模式切换 → WebGL 按需初始化
```

#### Camera — 35 案例

```
  CAM-001~003  默认位置、构造设置 canvas
  CAM-004~007  setPosition: 设置目标、update 平滑移动、到达后停止
  CAM-008~012  follow: 跟随、stopFollow、目标变化更新、null 不崩溃
  CAM-013~018  shake: 偏移、衰减、归零、强度 0、负强度
  CAM-019~023  zoom: 放大、缩小、原始、0 不崩溃、负数不崩溃
  CAM-024~027  getViewMatrix: 16 元素、中心位置、zoom 影响、shake 偏移
  CAM-028~032  worldToScreen/screenToWorld: 原点映射、zoom 影响、可逆转换
  CAM-033~035  resize: 更新尺寸、视图矩阵正确、不影响位置
```

#### Input — 35 案例

```
  INP-001~011  键盘: keydown/keyup、justPressed/justReleased、多键、长按、特殊键
  INP-012~017  鼠标: mousedown/up、justPressed、mousemove
  INP-018~025  触摸: touchstart/move/end、touchCount、getTouch
  INP-026~030  endFrame: 清除 just 状态、保持持续状态
  INP-031~033  多点触控: 两点、释放减 1、三点
  INP-034~035  canvas 绑定: 绑定到传入 canvas、preventDefault
```

#### Animation — 45 案例

```
  ANI-001~016  SpriteAnimation: 存储、loop/非 loop、finished、update、reset、dt 边界
  ANI-017~027  AnimationController: add/play/切换、currentAnimation/currentFrame
  ANI-028~035  Tween: duration 补间、finished、onComplete、多属性、dt 边界
  ANI-036~041  TweenManager: add/update/clear、完成自动移除、100 tween 性能
  ANI-042~045  Ease 函数: linear/quadIn/quadOut/cubicOut 验证 (0)→0, (1)→1, 连续性
```

#### Physics — 70 案例

```
  PHY-001  PhysicsWorld 创建 → world.gravity 默认 [0,-9.8,0]
  PHY-002  world.setGravity([0, -20, 0]) → gravity.y === -20
  PHY-003  world.step(1/60) → 所有 body 位置更新
  PHY-004  子步长: world.step(1/60, {substeps:2}) → 每步内部执行 2 次子步长
  PHY-005  睡眠: body 静止超过 sleepTimeLimit → sleepState === 2(SLEEPING)
  PHY-006  唤醒: body.wakeUp() → sleepState === 0(AWAKE)
  PHY-007  world.destroy() → 清除所有 body 和 constraint
  PHY-008  两个 Scene 各有 PhysicsWorld → 互不影响
  PHY-009  空 world.step() → 无 body 时不报错
  PHY-010  world.timeScale = 0.5 → 物理速度减半
  PHY-011  dynamic body 创建 → type === CANNON.Body.DYNAMIC
  PHY-012  static body 创建 → type === CANNON.Body.STATIC, mass=0
  PHY-013  kinematic body 创建 → type === CANNON.Body.KINEMATIC, 受程序控制
  PHY-014  body mass=5 → body.mass === 5
  PHY-015  body shape=box → body.shapes[0] instanceof CANNON.Box
  PHY-016  body shape=sphere(radius=2) → 正确创建球体
  PHY-017  body shape=capsule → 正确创建
  PHY-018  物理位置同步: world.step() 后 entity.transform.position 近似 body.position
  PHY-019  物理旋转同步: entity.transform.rotation 近似 body.quaternion
  PHY-020  body.velocity → 读写正确
  PHY-021  body.angularVelocity → 读写正确
  PHY-022  body.applyForce([100,0,0]) → body.velocity.x 逐渐增大
  PHY-023  body.applyImpulse([0,500,0]) → body.velocity.y 瞬间增加
  PHY-024  body.applyTorque → angularVelocity 改变
  PHY-025  body mass=0 → static/kinematic 行为
  PHY-026  body position=NaN → 不抛错，位置保持原值
  PHY-027  body 销毁 → 从 world.bodies 移除
  PHY-028  Material 创建: createMaterial('ice') → CANNON.Material(name='ice')
  PHY-029  ContactMaterial 创建: friction=0.05, restitution=0.8 → cm.friction===0.05
  PHY-030  默认 ContactMaterial: friction=0.3, restitution=0.3
  PHY-031  覆盖 ContactMaterial: world.addContactMaterial(ice_rubber) → 使用自定义值
  PHY-032  未知 Material 组合 → 使用默认值
  PHY-033  friction=0 → 完全无摩擦（冰面）
  PHY-034  friction=1 → 最大摩擦
  PHY-035  restitution=0 → 完全不弹；restitution=1 → 完美弹性
  PHY-036  距离约束(bodyA, bodyB, maxDist=10) → 距离不超过 10
  PHY-037  弹簧(stiffness=50, damping=5) → 连接体来回振荡后稳定
  PHY-038  铰链(pivotA, axisA) → bodyB 绕轴旋转
  PHY-039  锁定约束 → 两个 body 相对位置/旋转固定
  PHY-040  点对点约束 → 可用于布娃娃关节
  PHY-041  单端约束(bodyB=null) → 连接到世界坐标点
  PHY-042  constraint.destroy() → 从 world.constraints 移除
  PHY-043  弹簧参数更新: stiffness 改变 → 行为立即变化
  PHY-044  约束无效参数(bodyA 不存在) → 不抛错，不创建约束
  PHY-045  同两个 body 多个约束 → 全部生效
  PHY-046  碰撞 start 事件 → 两个 body 首次接触时触发
  PHY-047  碰撞 stay 事件 → 持续接触时每帧触发
  PHY-048  碰撞 end 事件 → 分离时触发
  PHY-049  event.impactVelocity → 返回碰撞时的相对速度（数值 > 0）
  PHY-050  event.contact.point → 碰撞点世界坐标 [x,y,z]
  PHY-051  event.contact.normal → 碰撞法线方向（单位向量）
  PHY-052  3 个物体同时碰撞 → 每对触发独立事件
  PHY-053  static body 不触发自身碰撞事件
  PHY-054  无碰撞体的 Entity → 不产生碰撞事件
  PHY-055  碰撞事件顺序: start → (多帧 stay) → end
  PHY-056  创建 100 个 dynamic body → world.step() 耗时 < 5ms
  PHY-057  80% body 进入 sleep → world.step() 耗时显著下降（对比唤醒状态）
  PHY-058  性能等级 0: 创建第 21 个 body → 拒绝并记录 WARN
  PHY-059  CCD 启用: body 高速运动时不穿透 thin wall
  PHY-060  物理体数量超限 → createPhysicsBody 返回 null + Logger.warn
  PHY-061  物理+渲染同步: body 落地 → 对应 Mesh 的 y 坐标同步下降
  PHY-062  碰撞+音效: impactVelocity > 5 → 触发 audio.play()
  PHY-063  碰撞+粒子: 碰撞发生 → 在碰撞点发射 dust 粒子
  PHY-064  kinematic 平台向上移动 → 上面的 dynamic body 被抬起
  PHY-065  10 个箱子堆叠 → step 100 帧后高度稳定（不穿透地面）
  PHY-066  约束+动画: 弹簧连接的 body 播放动画 → 动画和物理同步
  PHY-067  场景切换 → 旧 PhysicsWorld 销毁，新 PhysicsWorld 干净创建
  PHY-068  body mass=-1 → 自动 clamp 为 0（static）
  PHY-069  body velocity=[1e6,0,0] → CCD 防穿透，不飞出边界
  PHY-070  body position=NaN 恢复 → 下一步正常物理计算
  PHY-071  collisionGroup 位掩码: group=1, mask=2 的 body 只碰 group=2 的 body
  PHY-072  collisionGroup 不重叠: group=1+mask=1 vs group=4+mask=4 → 无碰撞事件
  PHY-073  isSensor=true → 触发碰撞事件但不产生物理响应（不推开物体）
  PHY-074  运行时改变 collisionGroup → 下一帧生效
  PHY-075  sensor body + onCollision start/stay/end → 事件正常触发
  PHY-076  destroyConstraint(id) → world.constraints 减少
  PHY-077  getConstraint(id) → 返回 { type, bodyA, bodyB, active }
  PHY-078  getConstraint(无效id) → 返回 null
  PHY-079  setConstraintParams(id, { stiffness }) → 弹簧行为立即变化
  PHY-080  铰链 limits: { min: -PI/2, max: PI/2 } → 旋转不超过 ±90°
  PHY-081  destroyConstraint 已销毁的 → 无操作，不报错
  PHY-082  约束断裂事件: 张力超过阈值 → onConstraintBroken 触发
  PHY-083  pause() → 所有 body 冻结，step() 不更新位置
  PHY-084  resume() → body 从暂停位置继续运动
  PHY-085  pause→resume→状态保持: 位置/速度与暂停前一致
  PHY-086  setGravity([0,0,0]) → body 不下落（零重力）
  PHY-087  setGravity([0,9.8,0]) → body 向上飘（反重力）
  PHY-088  setTimeScale(0.3) → 物理速度为 30%
  PHY-089  Entity.destroy() → 关联 RigidBody 从 PhysicsWorld 移除
  PHY-090  Entity.destroy() → 关联约束自动断开，另一端 body 不受影响
  PHY-091  约束连接两个 Entity，destroy 一个 → 约束自动销毁
  PHY-092  100 Entity+物理全部 destroy → world.bodies.length === 0
  PHY-093  物理步进中 Entity 被销毁 → 延迟到步进结束后移除
  PHY-094  复合形状 shapes[] → body.shapes.length > 1
  PHY-095  scene.onExit() → PhysicsWorld 所有 body/constraint 清除
  PHY-096  linearDamping=0.5 → body 速度每帧衰减，最终停止
  PHY-097  angularDamping=0.5 → 角速度衰减
  PHY-098  linearDamping=0 → 无阻力，速度不变（太空）
  PHY-099  setMaxVelocity(50) → body.velocity.length() 不超过 50
  PHY-100  setMaxAngularVelocity(20) → angularVelocity 不超过 20
  PHY-101  surfaceVelocity=[2,0,0] kinematic → 上面的 dynamic body 被带着走
  PHY-102  createBuoyancyZone → body 低于 waterLevel 时受向上力
  PHY-103  木头(buoyancy=1.2) 在水中 → 浮在水面
  PHY-104  石头(buoyancy=0.3) 在水中 → 沉底
  PHY-105  waterDrag=3.0 → body 在水中速度衰减比空气中快
  PHY-106  flowDirection=[1,0,0] flowStrength=2 → body 在水中被水流推动
  PHY-107  createForceZone(wind) → 区域内 body 受风力
  PHY-108  createForceZone(updraft) → 区域内 body 被向上吹飞
  PHY-109  createForceZone(magnet) → 金属 body 被吸引向中心
  PHY-110  falloff=inverse_square → 距离越远力越小（1/r²）
  PHY-111  forceZone.collisionMask=PLAYER → 只有玩家层受影响
  PHY-112  explode({position, radius, force}) → 范围内 body 被径向弹开
  PHY-113  explosion falloff=inverse → 距离越远冲量越小
  PHY-114  explosion upwardBias=0.3 → body 被炸飞（偏向上方）
  PHY-115  explosion radius 外的 body → 不受影响
```

#### CharacterController — 15 案例

```
  CHA-001  move([1,0,0], 5) → body 水平速度逐渐增加（applyForce）
  CHA-002  move 停止输入 → body 因摩擦自然减速至 0
  CHA-003  isGrounded=true 当下方 0.2m 内有碰撞体
  CHA-004  isGrounded=false 当 body 在空中
  CHA-005  jump(7) 当 isGrounded=true → body.velocity.y 瞬间增加
  CHA-006  jump 当 isGrounded=false → 不跳跃（无操作）
  CHA-007  maxSpeed=8 → 水平速度不超过 8
  CHA-008  airControl=0.3 → 空中施加的力 = 地面的 30%
  CHA-009  fixedRotation=true → body.quaternion 始终不变
  CHA-010  角色走上台阶(stepHeight=0.5) → 自动抬升不卡住
  CHA-011  slopeLimit=45 → 坡度超过 45° 时角色滑下
  CHA-012  move([方向], 5) → 方向向量自动归一化
  CHA-013  无物理体的 Entity 调用 characterController → 返回 null
  CHA-014  角色撞墙 → 速度归零，isGrounded 不受影响
  CHA-015  角色站在移动平台(kinematic)上 → 跟随平台移动
```

#### SpatialQuery — 15 案例

```
  SPQ-001  queryBodiesInRadius(center, 10) → 返回半径内的 body 数组
  SPQ-002  queryBodiesInRadius 无结果 → 返回 []
  SPQ-003  queryBodiesInRadius { includeSleeping: true } → 包含休眠 body
  SPQ-004  queryBodiesInRadius { filter: { collisionGroup: ENEMY } } → 只返回敌人
  SPQ-005  queryBodiesInBox(min, max) → 返回 AABB 内的 body
  SPQ-006  queryBodiesInBox 无结果 → 返回 []
  SPQ-007  raycast(origin, direction, 20) 碰到 body → { body, point, normal, distance }
  SPQ-008  raycast 未碰到 → 返回 null
  SPQ-009  raycast { collisionMask: ENEMY } → 只检测敌人层
  SPQ-010  raycast hit.distance → 数值 > 0 且 <= maxDistance
  SPQ-011  raycast hit.normal → 单位向量（长度 === 1）
  SPQ-012  raycastMultiple 扇形检测 → 返回每条射线的 hit 结果数组
  SPQ-013  100 body 场景 queryBodiesInRadius → 耗时 < 1ms
  SPQ-014  100 body 场景 raycast → 耗时 < 0.5ms
  SPQ-015  空世界 queryBodiesInRadius + raycast → 不报错，返回 []/null
```

#### Resources — 30 案例

```
  RES-001~006  加载: loadTexture、缓存、失败、并发加载
  RES-007~010  卸载: unload、重加载、不存在、取消
  RES-011~014  缓存: 命中/区分/大小/清除
  RES-015~019  纹理图集: UV 解析、帧索引、自定义帧大小
  RES-020~022  内存: getMemoryUsage/累加/清零
  RES-023~025  批量: loadBatch 并行/部分失败/空数组
  RES-026~030  JSON/边界: loadJSON、50 纹理、超大纹理
```

#### Audio — 25 案例

```
  AUD-001~006  播放控制: play/pause/stop/从头/继续/自动加载
  AUD-007~011  音量: setVolume 0/0.5/1/超范围 clamp
  AUD-012~013  循环: loop true/false
  AUD-014~016  并发: 多音效/超限/BGM 单例
  AUD-017~019  预加载: preload/无延迟/不存在
  AUD-020~021  淡入淡出: fadeIn/fadeOut
  AUD-022~025  边界: 快速 play/stop、无 AudioContext 降级、空文件名
```

#### Debug — 25 案例

```
  DBG-001~006  实体检视器: inspectEntity 数据/组件/transform/active/100 实体性能
  DBG-007~010  碰撞可视化: showColliders 开关/绘制/无碰撞体
  DBG-011~015  性能面板: fps/drawCalls/entityCount/memory/实时
  DBG-016~018  截图: Base64 PNG/长度/前缀
  DBG-019~025  结构化错误/状态快照: EngineError code/context/suggestion/saveSnapshot/diffSnapshot
```

#### API — 35 案例

```
  API-001~006  createScene: 创建/光照/后处理/低性能禁用/无效配置
  API-007~018  createSprite: Billboard/纹理/法线贴图/位置/尺寸/动画/光照/阴影/缺参数
  API-019~022  createEnvironment: plane/材质/shadow/不支持类型
  API-023~025  input: onJoystick/onKeyPress
  API-026~029  performance: level 0-3/禁用/启用/覆盖
  API-030~035  销毁/验证: destroyScene/Sprite/已销毁/null/类型错误/range clamp
```

#### PerformanceLevel — 15 案例

```
  PERF-001~004  detect: 高端=3/中端=2/低端=1/极低=0
  PERF-005~008  动态调整: 后处理/粒子数/分辨率/覆盖
  PERF-009~015  能力查询: getCapabilities/isFeatureSupported/recommended 值/无 WebGL2
```

#### BillboardSprite/Renderer — 25 案例

```
  REN-001~020  Billboard 创建/面向相机/不变形/法线贴图/位置/尺寸/光照/阴影/隐藏/100 个/动画/翻转/透明度/失败/零尺寸/负坐标/深度排序/排序更新
  REN-021~025  PostProcess: Bloom/DOF/ColorGrade/关闭/顺序
```

#### Particles — 15 案例

```
  PRT-001~015  发射/生命周期/移除/上限/对象池/位置速度/重力/颜色渐变/大小/透明度/纹理/emit 0/大量/clear/计数器
```

#### Math — 15 案例

```
  M-001~015  Vector3: 构造/set/clone/copy/add/sub/mul/dot/cross/length/normalize(零)/lerp/distance/projectOnPlane/reflect
```

#### EventEmitter — 20 案例

```
  EVT-001~020  on/once/emit/无监听器/传参/顺序/off/未注册/removeAll/特定事件/listenerCount/重复 on/once+off/返回值/错误事件/100 监听器/ removeAll 清零/递归/抛错隔离
```

#### ObjectPool — 15 案例

```
  POOL-001~015  预分配/acquire/release/复用/耗尽创建/超量/clear/size/available/未 acquire/空池/100 次/内存稳定/重置状态/泄漏警告
```

#### Lighting — 20 案例

```
  LIT-001~020  Directional/Point/Ambient 创建/方向/强度/颜色/阴影/范围/衰减/多光源/禁用/移除/阴影参数/动态颜色/闪烁/10 个性能/无光源
```

#### Environment — 15 案例

```
  ENV-001~015  plane/size/material/receiveShadow/高度图/分段数/简化几何/GLTF/材质替换/位置/缩放/旋转/多对象/销毁/动画
```

#### PostProcess — 17 案例

```
  PP-001~017  Bloom threshold/intensity/radius/DOF focus+range+bokeh/ColorGrade contrast+saturation+brightness+tint/Vignette/链顺序/单独 Bloom/单独 DOF/全关/帧率影响/分辨率缩放
```

#### Logger — 15 案例

```
  LOG-001~006  默认 INFO/setLevel/debug/info/warn/error+stack/fatal
  LOG-007~012  context/module/timestamp/getRecent/filterByModule/filterByLevel/缓冲区满/1000 条内存
  LOG-013~015  frameNumber/entityId/clear
```

#### RingBuffer — 15 案例

```
  RBUF-001~015  构造/push/满后覆盖/getRecent/getRecent 超 size/getAll/clear/capacity/size/空/100 次/内存/泛型/迭代器/toJSON
```

#### Profiler — 15 案例

```
  PROF-001~005  recordFrame/fps/memory/drawCalls/getSummary
  PROF-006~010  reset/frameHistory(最近60帧)/并发/100 次/禁用开销 0
  PROF-011~015  嵌套 mark/end/长时间运行/Logger 集成/物理计算耗时
```

#### CrashReporter — 10 案例

```
  CRASH-001~005  capture/error.code/stackTrace/recentLogs/输出到 Logger
  CRASH-006~010  gameState 快照/systemInfo/profilerData/连续错误不崩溃/destroy 后不崩溃
```

#### EngineError — 17 案例

```
  ERR-001~003  结构化错误: code/message/context 正确/默认值/自定义 context
  ERR-004~006  suggestion: 附带修复建议/无 suggestion/多行建议
  ERR-007~009  throw/catch: EngineError.throw 抛错/try-catch 捕获/code 可读
  ERR-010~012  恢复策略: 每种错误码对应正确恢复策略/未知错误码默认抛错/恢复策略可覆盖
  ERR-013~015  Logger 集成: throw 自动记录 ERROR 日志/context 包含 entityId/frameNumber/批量验证所有错误码
  ERR-016~017  边界: 同一错误码连续 throw 两次不重复记录/destroy 后 throw 不崩溃
```

#### Integration — 35 案例

```
  INT-001  创建场景 → 创建实体 → 销毁场景 → 实体被清除（entityCount === 0）
  INT-002  场景 A → switchScene(B) → A.onExit() 先执行 → B.onEnter() 后执行 → A 的实体被销毁
  INT-003  快速 switchScene 5 次（A→B→A→C→B）→ 最终场景为 B，无残留实体
  INT-004  两个场景同时存在 → 互不干扰，各自独立更新
  INT-005  实体添加 AnimationComponent + PhysicsComponent → 两者 onUpdate 都被调用
  INT-006  AnimationComponent 更新帧 → PhysicsComponent 碰撞检测 → 顺序与添加顺序一致
  INT-007  同一实体 5 个组件 → 按添加顺序 update，中间组件 disable 不影响后续
  INT-008  camera.follow(entity) → entity 移动(100,0) → camera.position 平滑趋近 (100,0)
  INT-009  camera.shake(5, 0.3) → 5 帧内 camera 偏移衰减至 0
  INT-010  camera.zoom(2) → 画面放大 2 倍，getViewMatrix 正确反映
  INT-011  input.onJoystick → entity 移动方向正确（方向 [-1,1] 映射到世界坐标）
  INT-012  keyboard.press('W') → entity.translate(0, speed) → 位置更新
  INT-013  entity 移动进入碰撞体 → 碰撞事件触发 → entity 停止（速度归零）
  INT-014  resources.loadTexture('hero') → 创建精灵 → render 1 帧 → screenshot 非全黑
  INT-015  resources 替换精灵纹理 → render 1 帧 → screenshot 颜色变化
  INT-016  PostProcess 链: Bloom → DOF → ColorGrade → render → 截图亮度有变化
  INT-017  PostProcess 全部 disable → render → 截图与无后处理一致
  INT-018  60fps 渲染 + PostProcess → 帧率不低于无后处理时的 80%
  INT-019  物理碰撞 impactVelocity > 5 → audio.play('hit') 被调用
  INT-020  scene.onEnter() → audio.playBGM('field')；scene.onExit() → audio.stopBGM()
  INT-021  debug.inspectEntity(entity) → 返回 { name, components, transform, active, physicsBody }
  INT-022  profiler.recordFrame() → profiler.getSummary() 包含 physics 耗时
  INT-023  engine.screenshot() → 返回 Base64 PNG（长度 > 1000 字符）
  INT-024  performanceLevel = 0 → postProcess 全部禁用，物理体限制 20
  INT-025  运行时 performanceLevel 从 2 降为 0 → 后处理关闭，多余物理体销毁
  INT-026  纹理加载失败 → 使用占位纹理 → 精灵显示品红棋盘格 → Logger.error 记录
  INT-027  engine.createSprite({texture: null}) → API_INVALID_PARAMS 错误 + 修正建议
  INT-028  WebGL context lost → ContextLostHandler 尝试恢复 → 恢复后 scene 正常渲染
  INT-029  GameLoop 运行 1000 帧 → Logger 有 1000 条 frameNumber 递增的日志
  INT-030  反复 switchScene 20 次 → entityCount 回到 0（无实体泄漏）
  INT-031  创建 50 个实体 + destroy × 50 → ObjectPool 回收确认（可用对象数增加）
  INT-032  全流程: createScene → createSprite + physics → input → animate → render → screenshot
  INT-033  精灵 + 动画 + 物理碰撞 → 碰撞时动画切换 + 音效 + 粒子
  INT-034  截图验证: avgColor() 亮度 > 10 + dominantColors 包含场景主色
  INT-035  连续调用 API 100 次（创建/销毁/切换）→ 无未捕获错误，Logger.error 数量 = 0
```

---

## 10. Bug 分级

| 等级 | 定义 | 修复时限 | 示例 |
|------|------|---------|------|
| P0 致命 | 引擎无法运行或崩溃 | 立即 | Three.js 初始化失败 |
| P1 严重 | 核心功能不可用 | 24 小时 | Billboard 渲染错误 |
| P2 一般 | 功能异常但有替代方案 | 3 天 | 动画帧率略低 |
| P3 轻微 | 视觉/体验问题 | 下版本 | 调试面板 UI |

---

## 11. 技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| TypeScript | 5.x | 引擎语言 |
| Three.js | r160+ | 3D 渲染 |
| Cannon.js | 0.7+ | 刚体物理引擎 |
| Vite | 5.x | 开发服务器 |
| Vitest | 1.x | 单元测试 |
| Capacitor | 6.x | Android 打包 |
| ESLint | 9.x | 代码检查 |

---

## 12. 现有代码迁移

以下文件使用原始 WebGL2 编写，需用 Three.js 重写：

| 文件 | 当前状态 | 迁移方案 |
|------|---------|---------|
| `src/engine/core/Game.ts` | 使用 `WebGL2RenderingContext` | 重写：用 Three.js WebGLRenderer 替代 |
| `src/engine/renderer/SpriteRenderer.ts` | 手写 vertex/fragment shader | 删除：用 Three.js Sprite/Mesh + ShaderMaterial 替代 |
| `src/engine/core/Transform.ts` | 2D（x, y） | 扩展：添加 z 坐标，或直接用 Three.js Vector3 |
| `src/engine/camera/Camera.ts` | 2D viewMatrix | 重写：用 Three.js PerspectiveCamera/OrthographicCamera |
| `src/engine/input/Input.ts` | 基本可用 | 保留：添加触摸摇杆支持 |
| `src/engine/physics/Collision.ts` | AABB 2D 碰撞 | **替换：用 Cannon.js PhysicsWorld + RigidBody 替代** |
| `src/engine/animation/Animation.ts` | 基本可用 | 保留：无需修改 |

---

## 13. 运行方式

```bash
# 开发
npm run dev

# 测试
npm test

# 打包 Android
npx cap sync android
cd android && ./gradlew assembleDebug
```

---

## 14. 数据实体定义

### 14.1 概述

数据实体分为三类，职责不同、生命周期不同、修改权限不同：

| 类别 | 生命周期 | 修改权限 | 示例 |
|------|---------|---------|------|
| **Config（配置型）** | 创建时传入，随 Entity 销毁 | 只读或有限修改 | `SpriteConfig`, `PhysicsConfig` |
| **State（运行时状态）** | 每帧变化 | 引擎内部管理 | `Transform`, `RigidBodyState` |
| **Event（事件载荷）** | 一次性，回调参数 | 只读 | `CollisionEvent`, `InputEvent` |

三类数据实体与 5 层架构的映射关系：

| 层级 | Config（配置） | State（运行时） | Event（事件） |
|------|----------------|-----------------|---------------|
| **服务层(4)** | SceneConfig, TweenConfig, CharacterControllerConfig, ParticleEmitterConfig | SceneState, AnimationState, AudioChannelState, CharacterControllerState | SceneTransitionEvent, ResourceLoadEvent, PerformanceAlertEvent |
| **渲染层(3)** | SpriteConfig, LightConfig, PostProcessConfig, CameraConfig | CameraState, DebugState | — |
| **物理层(2)** | PhysicsConfig, ConstraintConfig, ShapeConfig | RigidBodyState, PhysicsWorldState, ConstraintState | CollisionEvent, ConstraintBrokenEvent |
| **核心层(1)** | — | Transform, Entity | KeyEvent, TouchEvent, JoystickEvent |

### 14.2 常量定义

#### 14.2.1 引擎常量

| 常量名 | 值 | 说明 |
|--------|-----|------|
| `ENGINE_VERSION` | `'0.1.0'` | 引擎版本号 |
| `DEFAULT_FPS` | `60` | 目标帧率 |
| `FIXED_DT` | `1 / 60` (≈0.01667) | 固定物理步长（秒） |
| `MAX_FRAME_TIME` | `0.25` | 帧时间封顶（秒），防止死亡螺旋 |
| `MAX_ENTITIES_PER_SCENE` | `1000` | 单场景最大实体数 |
| `MAX_COMPONENTS_PER_ENTITY` | `100` | 单实体最大组件数 |
| `PLACEHOLDER_TEXTURE_SIZE` | `32` | 占位纹理尺寸（32×32） |
| `LOG_BUFFER_SIZE` | `1000` | Logger 内存缓冲区条数 |
| `LOG_RETENTION_DAYS` | `180` | 日志保留天数 |
| `LOG_MAX_FILE_SIZE_MB` | `50` | 单个日志文件最大体积 |
| `CRASH_REPORT_MAX_SIZE_KB` | `512` | 崩溃报告最大体积 |
| `CONTEXT_LOST_MAX_RETRIES` | `3` | WebGL Context Lost 最大恢复次数 |
| `MEMORY_WARNING_THRESHOLD_MB` | `400` | 内存警告阈值（WebView 约 512MB 上限） |

#### 14.2.2 性能阈值

| 常量名 | Level 0 | Level 1 | Level 2 | Level 3 | 说明 |
|--------|---------|---------|---------|---------|------|
| `PERF_MAX_BODIES` | 20 | 50 | 100 | 200 | 物理体上限 |
| `PERF_MAX_PARTICLES` | 50 | 200 | 500 | 1000 | 粒子上限 |
| `PERF_MAX_LIGHTS` | 2 | 4 | 8 | 16 | 光源上限 |
| `PERF_SUBSTEPS` | 1 | 1 | 2 | 3 | 物理子步长 |
| `PERF_SHADOW_MAP_SIZE` | 0 | 0 | 512 | 1024 | 阴影贴图尺寸（0=禁用） |
| `PERF_DPR_CAP` | 1.0 | 1.5 | 2.0 | 2.0 | DPR 封顶 |
| `PERF_BLOOM_ENABLED` | false | true | true | true | Bloom 开关 |
| `PERF_DOF_ENABLED` | false | false | true | true | DOF 开关 |

#### 14.2.3 物理默认值

| 常量名 | 值 | 说明 |
|--------|-----|------|
| `DEFAULT_GRAVITY` | `[0, -9.8, 0]` | 默认重力加速度 |
| `DEFAULT_FRICTION` | `0.3` | 默认摩擦系数 |
| `DEFAULT_RESTITUTION` | `0.3` | 默认弹性系数 |
| `SLEEP_SPEED_LIMIT` | `0.1` | 进入睡眠的速度阈值 |
| `SLEEP_TIME_LIMIT` | `1.0` | 进入睡眠的静止时间（秒） |
| `CCD_SPEED_THRESHOLD` | `1.0` | CCD 启用速度阈值 |
| `CCD_SWEPT_SPHERE_RADIUS` | `0.5` | CCD 扫掠球半径 |
| `GROUND_CHECK_DISTANCE` | `0.2` | 角色着地检测距离 |
| `CHARACTER_DEFAULT_MAX_SPEED` | `8` | 角色默认最大速度 |
| `CHARACTER_DEFAULT_JUMP_FORCE` | `7` | 角色默认跳跃力 |
| `CHARACTER_DEFAULT_AIR_CONTROL` | `0.3` | 角色默认空中控制力 |
| `CHARACTER_DEFAULT_STEP_HEIGHT` | `0.5` | 角色默认台阶高度 |
| `DEFAULT_LINEAR_DAMPING` | `0.01` | 默认线速度阻尼（空气阻力） |
| `DEFAULT_ANGULAR_DAMPING` | `0.05` | 默认角速度阻尼 |
| `DEFAULT_MAX_VELOCITY` | `50` | 默认最大线速度（终端速度） |
| `DEFAULT_MAX_ANGULAR_VELOCITY` | `20` | 默认最大角速度 |
| `DEFAULT_SLEEP_ENABLED` | `true` | 睡眠默认启用 |
| `DEFAULT_CCD_ENABLED` | `true` | CCD 默认启用 |
| `DEFAULT_WATER_DRAG` | `3.0` | 水中默认阻力 |
| `DEFAULT_WATER_DENSITY` | `1.0` | 水的默认密度 |
| `DEFAULT_EXPLOSION_UPWARD_BIAS` | `0.3` | 爆炸默认向上偏移 |

#### 14.2.4 碰撞层常量

```typescript
const CollisionLayer = {
  DEFAULT:   0b0000_0001,  // 1  — 默认层，与所有层碰撞
  PLAYER:    0b0000_0010,  // 2  — 玩家
  ENEMY:     0b0000_0100,  // 4  — 敌人
  BULLET:    0b0000_1000,  // 8  — 子弹
  ENVIRONMENT: 0b0001_0000, // 16 — 地形/墙壁
  SENSOR:    0b0010_0000,  // 32 — 触发器（传感器）
  ITEM:      0b0100_0000,  // 64 — 物品
  ALL:       0b0111_1111,  // 127 — 与所有层碰撞
} as const;
```

### 14.3 枚举类型

#### 14.3.1 错误码枚举（EngineError — 17 个）

| 枚举值 | code | 含义 | 触发场景 | 恢复策略 |
|--------|------|------|---------|---------|
| `WEBGL_INIT_FAILED` | ERR-001 | WebGL 初始化失败 | 浏览器不支持 WebGL2 | 降级 Canvas 2D |
| `WEBGL_CONTEXT_LOST` | ERR-002 | WebGL 上下文丢失 | GPU 崩溃/浏览器回收 | 自动重试最多 3 次 |
| `SCENE_NOT_FOUND` | ERR-003 | 场景不存在 | 引用已销毁的场景名 | 创建新场景 |
| `ENTITY_DESTROYED` | ERR-004 | 实体已销毁 | 操作已 destroy 的 Entity | 忽略操作 |
| `TEXTURE_LOAD_FAILED` | ERR-005 | 纹理加载失败 | 网络/文件不存在 | 使用占位纹理 |
| `AUDIO_INIT_FAILED` | ERR-006 | 音频初始化失败 | 浏览器限制 AudioContext | 静默模式 |
| `PHYSICS_BODY_LIMIT` | ERR-007 | 物理体超限 | 超过性能等级上限 | 拒绝创建 |
| `PHYSICS_CONSTRAINT_INVALID` | ERR-008 | 约束参数无效 | body 不存在/参数错误 | 不创建约束 |
| `API_INVALID_PARAMS` | ERR-009 | API 参数无效 | null/undefined/类型错误 | 返回 null + 日志建议 |
| `RESOURCE_NOT_FOUND` | ERR-010 | 资源不存在 | 引用未加载的资源名 | 尝试加载 → 失败用占位 |
| `MEMORY_WARNING` | ERR-011 | 内存警告 | 超过 400MB 阈值 | LRU 卸载最旧资源 |
| `ANIMATION_NOT_FOUND` | ERR-012 | 动画不存在 | 播放未注册的动画名 | 使用默认动画 |
| `PERFORMANCE_DEGRADED` | ERR-013 | 性能降级 | FPS 持续 < 30 | 自动降低性能等级 |
| `SHADER_COMPILE_FAILED` | ERR-014 | Shader 编译失败 | 后处理 Shader 错误 | 禁用该后处理 |
| `CAPACITOR_UNAVAILABLE` | ERR-015 | Capacitor 不可用 | 非 Android 环境 | 降级 Web API |
| `LOG_WRITE_FAILED` | ERR-016 | 日志写入失败 | console 不可用 | 静默跳过 |
| `SCREENSHOT_FAILED` | ERR-017 | 截图失败 | Canvas 被污染/内存不足 | 返回空字符串 |

#### 14.3.2 物理枚举

```typescript
enum PhysicsBodyType {
  DYNAMIC    = 1,  // 受重力/力影响
  STATIC     = 2,  // 不动，mass=0
  KINEMATIC  = 4,  // 程序控制位置
}

enum PhysicsShapeType {
  BOX       = 'box',
  SPHERE    = 'sphere',
  CAPSULE   = 'capsule',
  CYLINDER  = 'cylinder',
  CONVEX    = 'convex',
  TRIMESH   = 'trimesh',   // 仅 static
}

enum PhysicsBodyState {
  AWAKE   = 0,  // 活跃，参与物理计算
  SLEEPING = 2,  // 休眠，不参与计算（Cannon.js 用 2）
  FROZEN  = 3,  // 冻结（pause 状态），不参与计算
}

enum ConstraintType {
  ROPE          = 'rope',
  SPRING        = 'spring',
  HINGE         = 'hinge',
  DISTANCE      = 'distance',
  LOCK          = 'lock',
  POINT_TO_POINT = 'pointToPoint',
}

enum CollisionEventType {
  START = 'start',
  STAY  = 'stay',
  END   = 'end',
}
```

#### 14.3.3 通用枚举

```typescript
enum LogLevel {
  DEBUG = 0,
  INFO  = 1,
  WARN  = 2,
  ERROR = 3,
  FATAL = 4,
}

enum PerformanceLevel {
  LOW    = 0,  // 低端 Android
  MEDIUM = 1,  // 中端 Android
  HIGH   = 2,  // 高端 Android / PC
  ULTRA  = 3,  // 高端 PC
}

enum LightType {
  DIRECTIONAL = 'directional',
  POINT       = 'point',
  AMBIENT     = 'ambient',
}

enum CameraMode {
  FOLLOW = 'follow',
  FIXED  = 'fixed',
}

enum AnimationLoopMode {
  ONCE      = 'once',
  LOOP      = 'loop',
  PING_PONG = 'pingPong',
}

enum TweenEaseType {
  LINEAR    = 'linear',
  QUAD_IN   = 'quadIn',
  QUAD_OUT  = 'quadOut',
  CUBIC_IN  = 'cubicIn',
  CUBIC_OUT = 'cubicOut',
  ELASTIC   = 'elastic',
  BOUNCE    = 'bounce',
}

enum AudioState {
  STOPPED = 'stopped',
  PLAYING = 'playing',
  PAUSED  = 'paused',
}

enum ResourceState {
  UNLOADED = 'unloaded',
  LOADING  = 'loading',
  LOADED   = 'loaded',
  ERROR    = 'error',
  UNLOADING = 'unloading',
}

enum SceneState {
  LOADING  = 'loading',
  ENTERING = 'entering',
  RUNNING  = 'running',
  EXITING  = 'exiting',
  DESTROYED = 'destroyed',
}

enum EntityState {
  CREATING  = 'creating',
  ACTIVE    = 'active',
  DESTROYING = 'destroying',
  DESTROYED  = 'destroyed',
}
```

### 14.4 Config 接口（配置型）

配置型接口用于 API 调用时传入参数，创建后只读或有限修改。

#### 14.4.1 SceneConfig — 场景配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `name` | 场景名称 | string | — | `'scene'` | 否 | — | 用于 findScene |
| `camera` | 相机配置 | CameraConfig | — | `{ type: 'fixed' }` | 否 | — | 见 14.4.6 |
| `lighting` | 光照配置 | LightingConfig | — | `{ ambient: { intensity: 0.3 } }` | 否 | — | 见 14.4.5 |
| `physics` | 物理配置 | PhysicsWorldConfig | — | `{ gravity: [0,-9.8,0], enabled: true }` | 否 | — | 见 14.4.2 |
| `postProcess` | 后处理配置 | PostProcessConfig | — | — | 否 | — | 见 14.4.7 |
| `background` | 背景色 | [r,g,b] | f32×3 | `[0.1, 0.1, 0.15]` | 否 | — | RGB 0~1 |

#### 14.4.2 PhysicsWorldConfig — 物理世界配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `enabled` | 是否启用物理 | boolean | — | `true` | 否 | — | false 则跳过物理计算 |
| `gravity` | 重力加速度 | [x,y,z] | f32×3 | `[0, -9.8, 0]` | 否 | enabled=true | 运行时可修改 |
| `timeScale` | 时间缩放 | number | f32 | `1.0` | 否 | enabled=true | 0.5 = 半速物理 |
| `substeps` | 子步长数 | number | int | `1` | 否 | enabled=true | 高端机 2~3 |
| `fixedTimestep` | 固定步长 | number | f32 | `1/60` | 否 | enabled=true | 通常不修改 |
| `maxVelocity` | 最大线速度 | number | f32 | `50` | 否 | — | 终端速度上限，防止数值爆炸 |
| `maxAngularVelocity` | 最大角速度 | number | f32 | `20` | 否 | — | — |

#### 14.4.3 PhysicsConfig — 物理体配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `type` | 物理类型 | PhysicsBodyType | enum | `'dynamic'` | 是 | — | dynamic/static/kinematic |
| `shape` | 碰撞形状 | PhysicsShapeType \| ShapeConfig[] | enum/obj | `'box'` | 是 | — | 单形状或复合形状数组 |
| `mass` | 质量 | number | f32 | `1` | 否 | type=dynamic | static 自动设为 0 |
| `friction` | 摩擦系数 | number | f32 | `0.3` | 否 | — | 0=滑冰，1=橡胶 |
| `restitution` | 弹性系数 | number | f32 | `0.3` | 否 | — | 0=不弹，1=完美弹 |
| `collisionGroup` | 碰撞组 | number | int16 | `1` | 否 | — | 位掩码，见 14.2.4 |
| `collisionMask` | 碰撞掩码 | number | int16 | `127` (ALL) | 否 | — | 与哪些组碰撞 |
| `isSensor` | 是否传感器 | boolean | — | `false` | 否 | — | 只触发事件，不产生物理响应 |
| `fixedRotation` | 锁定旋转 | boolean | — | `false` | 否 | — | 角色通常为 true |
| `character` | 启用角色控制器 | boolean | — | `false` | 否 | — | 启用后返回 characterController |
| `ccd` | 启用连续碰撞检测 | boolean | — | `false` | 否 | — | 高速物体防穿透 |
| `material` | 物理材质名 | string | — | — | 否 | — | 引用 PhysicsMaterial |
| `linearDamping` | 线速度阻尼 | number | f32 | `0.01` | 否 | — | 0=无阻力，0.5=强阻力 |
| `angularDamping` | 角速度阻尼 | number | f32 | `0.05` | 否 | — | — |
| `surfaceVelocity` | 表面速度（传送带） | [x,y,z] | f32×3 | `[0,0,0]` | 否 | type=kinematic | 站在上面的物体被带动 |

#### 14.4.4 ShapeConfig — 复合形状配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `type` | 形状类型 | PhysicsShapeType | enum | — | 是 | — | box/sphere/capsule/cylinder |
| `size` | 尺寸（box） | [x,y,z] | f32×3 | `[1,1,1]` | 否 | type=box | 半尺寸 |
| `radius` | 半径（sphere/capsule） | number | f32 | `0.5` | 否 | type=sphere/capsule | — |
| `height` | 高度（capsule） | number | f32 | `1` | 否 | type=capsule | — |
| `offset` | 相对实体中心的偏移 | [x,y,z] | f32×3 | `[0,0,0]` | 否 | — | 复合形状时使用 |

#### 14.4.5 LightConfig — 光照配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `directional` | 平行光配置 | DirectionalLightConfig | — | — | 否 | — | 太阳光 |
| `point` | 点光源数组 | PointLightConfig[] | — | `[]` | 否 | — | 火把、灯泡 |
| `ambient` | 环境光配置 | AmbientLightConfig | — | `{ intensity: 0.3 }` | 否 | — | 整体照亮 |

**DirectionalLightConfig**

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `direction` | 光照方向 | [x,y,z] | f32×3 | `[-1, -1, -1]` | 否 | — | 归一化向量 |
| `intensity` | 强度 | number | f32 | `1.0` | 否 | — | 0~2 |
| `color` | 颜色 | [r,g,b] | f32×3 | `[1, 1, 1]` | 否 | — | RGB 0~1，白色 |
| `castShadow` | 投射阴影 | boolean | — | `false` | 否 | perfLevel≥2 | 性能开销大 |

**PointLightConfig**

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `position` | 位置 | [x,y,z] | f32×3 | `[0, 0, 0]` | 是 | — | 世界坐标 |
| `intensity` | 强度 | number | f32 | `1.0` | 否 | — | — |
| `color` | 颜色 | [r,g,b] | f32×3 | `[1, 1, 1]` | 否 | — | — |
| `distance` | 影响距离 | number | f32 | `10` | 否 | — | 超出则衰减为 0 |
| `decay` | 衰减系数 | number | f32 | `2` | 否 | — | 物理正确的衰减 |

#### 14.4.6 CameraConfig — 相机配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `type` | 相机模式 | CameraMode | enum | `'fixed'` | 是 | — | follow/fixed |
| `target` | 跟随目标 | string \| Entity | — | — | 否 | type=follow | 实体名或 Entity 引用 |
| `offset` | 相对目标偏移 | [x,y,z] | f32×3 | `[0, 5, 10]` | 否 | type=follow | 相机在目标后上方 |
| `smoothness` | 跟随平滑度 | number | f32 | `0.1` | 否 | type=follow | 0=瞬移，1=极慢 |
| `fov` | 视角 | number | f32 | `60` | 否 | — | 度数，透视相机 |
| `near` | 近裁面 | number | f32 | `0.1` | 否 | — | — |
| `far` | 远裁面 | number | f32 | `1000` | 否 | — | — |
| `zoom` | 缩放 | number | f32 | `1.0` | 否 | — | 正交相机用 |

#### 14.4.7 PostProcessConfig — 后处理配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `enabled` | 是否启用 | boolean | — | `true` | 否 | perfLevel≥1 | — |
| `bloom` | Bloom 配置 | BloomConfig | — | — | 否 | enabled | 泛光效果 |
| `dof` | 景深配置 | DOFConfig | — | — | 否 | enabled, perfLevel≥2 | 模糊远景 |
| `colorGrade` | 调色配置 | ColorGradeConfig | — | — | 否 | enabled | — |
| `vignette` | 暗角配置 | VignetteConfig | — | — | 否 | enabled | — |

**BloomConfig**

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `threshold` | 亮度阈值 | number | f32 | `0.6` | 否 | — | 超过此值产生泛光 |
| `intensity` | 泛光强度 | number | f32 | `0.8` | 否 | — | — |
| `radius` | 泛光半径 | number | f32 | `0.5` | 否 | — | — |

**DOFConfig**

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `focusDistance` | 聚焦距离 | number | f32 | `10` | 否 | — | 相机到聚焦点的距离 |
| `focusRange` | 聚焦范围 | number | f32 | `5` | 否 | — | 范围内清晰 |
| `bokehScale` | 散斑缩放 | number | f32 | `1.0` | 否 | — | 光斑大小 |

**ColorGradeConfig**

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `contrast` | 对比度 | number | f32 | `1.0` | 否 | — | 0~2 |
| `saturation` | 饱和度 | number | f32 | `1.0` | 否 | — | 0~2 |
| `brightness` | 亮度 | number | f32 | `0` | 否 | — | -1~1 |
| `tint` | 色调 | [r,g,b] | f32×3 | `[1, 1, 1]` | 否 | — | 整体色调 |

#### 14.4.8 SpriteConfig — 精灵配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `texture` | 纹理名 | string | — | — | 是* | — | *或使用占位纹理 |
| `normalMap` | 法线贴图 | string | — | — | 否 | texture | 凹凸效果 |
| `position` | 初始位置 | [x,y,z] | f32×3 | `[0, 0, 0]` | 否 | — | 世界坐标 |
| `rotation` | 初始旋转 | [x,y,z,w] | f32×4 | `[0, 0, 0, 1]` | 否 | — | 四元数 |
| `scale` | 缩放 | [x,y,z] | f32×3 | `[1, 1, 1]` | 否 | — | — |
| `size` | 精灵尺寸 | [w,h] | f32×2 | `[32, 32]` | 否 | — | 像素尺寸 |
| `billboard` | 是否 Billboard | boolean | — | `true` | 否 | — | 始终面向相机 |
| `receiveLight` | 接收光照 | boolean | — | `false` | 否 | — | — |
| `castShadow` | 投射阴影 | boolean | — | `false` | 否 | receiveLight, perfLevel≥2 | — |
| `opacity` | 透明度 | number | f32 | `1.0` | 否 | — | 0~1 |
| `visible` | 是否可见 | boolean | — | `true` | 否 | — | — |
| `animation` | 初始动画 | string | — | — | 否 | texture | 动画名 |
| `physics` | 物理配置 | PhysicsConfig | — | — | 否 | — | 见 14.4.3 |

#### 14.4.9 ConstraintConfig — 约束配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `type` | 约束类型 | ConstraintType | enum | — | 是 | — | rope/spring/hinge/etc. |
| `bodyA` | 物理体A | string \| Entity | — | — | 是 | — | 实体名或 Entity 引用 |
| `bodyB` | 物理体B | string \| Entity \| null | — | — | 否 | — | null 则连接世界坐标 |
| `pivotA` | A端锚点 | [x,y,z] | f32×3 | `[0,0,0]` | 否 | — | 相对 bodyA 局部坐标 |
| `pivotB` | B端锚点 | [x,y,z] | f32×3 | `[0,0,0]` | 否 | — | 相对 bodyB 局部坐标 |
| `axisA` | A端旋转轴 | [x,y,z] | f32×3 | `[0,1,0]` | 否 | type=hinge | — |
| `axisB` | B端旋转轴 | [x,y,z] | f32×3 | `[0,1,0]` | 否 | type=hinge | — |
| `maxLength` | 最大长度 | number | f32 | `10` | 否 | type=rope/distance | — |
| `stiffness` | 刚度 | number | f32 | `50` | 否 | type=spring | 弹簧硬度 |
| `damping` | 阻尼 | number | f32 | `5` | 否 | type=spring | 弹簧阻尼 |
| `limits` | 角度限制 | { min, max } | f32×2 | — | 否 | type=hinge | 弧度 |

#### 14.4.10 CharacterControllerConfig — 角色控制器配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `maxSpeed` | 最大水平速度 | number | f32 | `8` | 否 | — | — |
| `acceleration` | 加速度 | number | f32 | `30` | 否 | — | 地面加速 |
| `deceleration` | 减速度 | number | f32 | `20` | 否 | — | 松开按键后减速 |
| `jumpForce` | 跳跃力 | number | f32 | `7` | 否 | — | impulse 大小 |
| `airControl` | 空中控制力 | number | f32 | `0.3` | 否 | — | 0~1，空中施加力的比例 |
| `stepHeight` | 台阶高度 | number | f32 | `0.5` | 否 | — | 自动走上台阶 |
| `slopeLimit` | 坡度限制 | number | f32 | `45` | 否 | — | 度数，超过则滑下 |
| `groundCheckDistance` | 着地检测距离 | number | f32 | `0.2` | 否 | — | 向下射线长度 |

#### 14.4.11 TweenConfig — 补间动画配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `target` | 目标对象 | object | — | — | 是 | — | 包含要补间的属性 |
| `properties` | 目标属性值 | object | — | — | 是 | — | 如 `{ x: 100, opacity: 1 }` |
| `duration` | 持续时间 | number | f32 | `1.0` | 是 | — | 秒 |
| `ease` | 缓动函数 | TweenEaseType | enum | `'linear'` | 否 | — | 见 14.3.3 |
| `loop` | 循环模式 | AnimationLoopMode | enum | `'once'` | 否 | — | — |
| `delay` | 延迟开始 | number | f32 | `0` | 否 | — | 秒 |
| `onComplete` | 完成回调 | () => void | — | — | 否 | — | — |
| `onUpdate` | 每帧回调 | (progress: f32) => void | — | — | 否 | — | progress 0~1 |

#### 14.4.12 ParticleEmitterConfig — 粒子发射器配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `texture` | 粒子纹理 | string | — | — | 是 | — | — |
| `emissionRate` | 发射速率 | number | f32 | `10` | 否 | — | 每秒粒子数 |
| `maxParticles` | 最大粒子数 | number | int | `100` | 否 | — | 受性能等级限制 |
| `lifetime` | 生命周期 | number | f32 | `1.0` | 否 | — | 秒 |
| `lifetimeVariance` | 生命周期变化 | number | f32 | `0` | 否 | — | ±随机值 |
| `speed` | 初始速度 | number | f32 | `1` | 否 | — | — |
| `speedVariance` | 速度变化 | number | f32 | `0` | 否 | — | — |
| `direction` | 发射方向 | [x,y,z] | f32×3 | `[0, 1, 0]` | 否 | — | — |
| `spread` | 发射角度扩散 | number | f32 | `0` | 否 | — | 度数 |
| `gravity` | 重力影响 | [x,y,z] | f32×3 | `[0, -9.8, 0]` | 否 | — | — |
| `startColor` | 起始颜色 | [r,g,b,a] | f32×4 | `[1,1,1,1]` | 否 | — | — |
| `endColor` | 结束颜色 | [r,g,b,a] | f32×4 | `[1,1,1,0]` | 否 | — | — |
| `startSize` | 起始尺寸 | number | f32 | `1` | 否 | — | — |
| `endSize` | 结束尺寸 | number | f32 | `1` | 否 | — | — |

#### 14.4.13 BuoyancyZoneConfig — 浮力区域配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `position` | 区域中心 | [x,y,z] | f32×3 | — | 是 | — | 世界坐标 |
| `size` | 区域范围 | [x,y,z] | f32×3 | — | 是 | — | AABB 尺寸 |
| `waterLevel` | 水面高度 | number | f32 | — | 是 | — | Y 坐标，body 低于此值受浮力 |
| `waterDensity` | 水密度 | number | f32 | `1.0` | 否 | — | 影响浮力大小 |
| `waterDrag` | 水中阻力 | number | f32 | `3.0` | 否 | — | 进入水中自动增大 body.damping |
| `flowDirection` | 水流方向 | [x,y,z] | f32×3 | `[0,0,0]` | 否 | — | 归一化方向 |
| `flowStrength` | 水流力度 | number | f32 | `0` | 否 | — | — |

#### 14.4.14 ForceZoneConfig — 力场区域配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `position` | 区域中心 | [x,y,z] | f32×3 | — | 是 | — | 世界坐标 |
| `size` | 区域范围（AABB） | [x,y,z] | f32×3 | — | 否* | — | *与 radius 二选一 |
| `radius` | 球形半径 | number | f32 | — | 否* | — | 磁力等球形区域 |
| `force` | 力的方向和大小 | [x,y,z] | f32×3 | — | 是 | type≠magnet | magnet 类型自动计算方向 |
| `type` | 力场类型 | 'wind' \| 'current' \| 'updraft' \| 'magnet' | enum | — | 是 | — | — |
| `strength` | 力的强度 | number | f32 | — | 否 | type=magnet | 磁力专用 |
| `falloff` | 衰减方式 | 'constant' \| 'linear' \| 'inverse' \| 'inverse_square' | enum | `'constant'` | 否 | — | constant=均匀，inverse=1/r |
| `collisionMask` | 影响的碰撞层 | number | int16 | `127` (ALL) | 否 | — | 只对特定层的物体施力 |

#### 14.4.15 ExplosionConfig — 爆炸配置

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `position` | 爆炸中心 | [x,y,z] | f32×3 | — | 是 | — | 世界坐标 |
| `radius` | 影响半径 | number | f32 | — | 是 | — | 超出范围不受影响 |
| `force` | 基础冲量 | number | f32 | — | 是 | — | — |
| `falloff` | 衰减方式 | 'linear' \| 'inverse' \| 'inverse_square' | enum | `'inverse'` | 否 | — | — |
| `upwardBias` | 向上偏移 | number | f32 | `0.3` | 否 | — | 爆炸把东西炸飞，不是水平推 |

### 14.5 State 接口（运行时状态）

运行时状态由引擎内部管理，每帧可能变化。外部只读，通过 API 方法间接修改。

#### 14.5.1 Transform — 空间变换（每帧更新）

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `x` | X 坐标 | number | f32 | `0` | 是 | — | 世界坐标 |
| `y` | Y 坐标 | number | f32 | `0` | 是 | — | — |
| `z` | Z 坐标 | number | f32 | `0` | 是 | — | — |
| `rotationX` | X 轴旋转 | number | f32 (rad) | `0` | 是 | — | 欧拉角 |
| `rotationY` | Y 轴旋转 | number | f32 (rad) | `0` | 是 | — | — |
| `rotationZ` | Z 轴旋转 | number | f32 (rad) | `0` | 是 | — | — |
| `scaleX` | X 缩放 | number | f32 | `1` | 是 | — | 负值=镜像 |
| `scaleY` | Y 缩放 | number | f32 | `1` | 是 | — | — |
| `scaleZ` | Z 缩放 | number | f32 | `1` | 是 | — | — |
| `worldX` | 世界X | number | f32 (readonly) | — | 是 | parent transform | 只读，有父级时计算 |
| `worldY` | 世界Y | number | f32 (readonly) | — | 是 | parent transform | — |
| `worldZ` | 世界Z | number | f32 (readonly) | — | 是 | parent transform | — |

#### 14.5.2 Entity — 实体运行时状态

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `id` | 唯一标识 | number | int32 (auto) | 自增 | 是 | — | 自动分配，不重复 |
| `name` | 实体名称 | string | — | `'entity'` | 是 | — | 可重复 |
| `tag` | 标签 | string | — | `''` | 是 | — | 用于分组查找 |
| `active` | 是否激活 | boolean | — | `true` | 是 | — | false 时跳过 update/render |
| `state` | 生命周期状态 | EntityState | enum | `ACTIVE` | 是 | — | 见 14.8 状态转换图 |
| `transform` | 空间变换 | Transform | obj | 自动创建 | 是 | — | 见 14.5.1 |
| `components` | 组件列表 | Component[] | — | `[]` | 是 | — | 添加顺序即 update 顺序 |
| `physicsBody` | 物理体引用 | RigidBodyState \| null | — | `null` | 是 | physics config | 有物理配置时非 null |
| `mesh` | 渲染 Mesh 引用 | Three.Mesh \| null | — | `null` | 是 | — | Three.js 渲染对象 |
| `characterController` | 角色控制器 | CharacterControllerState \| null | — | `null` | 是 | physics.character=true | — |

#### 14.5.3 RigidBodyState — 物理体运行时状态

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `id` | 物理体 ID | string | — | 自动生成 | 是 | — | 格式：`body_{entityId}` |
| `entityId` | 关联实体 ID | number | int32 | — | 是 | — | 反向引用 |
| `cannonBody` | Cannon.js Body | CANNON.Body | — | — | 是 | — | 底层物理对象 |
| `bodyType` | 物理类型 | PhysicsBodyType | enum | — | 是 | — | — |
| `bodyState` | 运行状态 | PhysicsBodyState | enum | `AWAKE` | 是 | — | awake/sleeping/frozen |
| `velocity` | 线速度 | [x,y,z] | f32×3 | `[0,0,0]` | 是 | bodyState≠frozen | 每帧从 cannonBody 同步 |
| `angularVelocity` | 角速度 | [x,y,z] | f32×3 | `[0,0,0]` | 是 | bodyState≠frozen | — |
| `prevPosition` | 上一物理帧位置 | [x,y,z] | f32×3 | — | 是 | — | 用于插值防抖动 |
| `currPosition` | 当前物理帧位置 | [x,y,z] | f32×3 | — | 是 | — | — |
| `prevRotation` | 上一物理帧旋转 | [x,y,z,w] | f32×4 | — | 是 | — | 四元数 |
| `currRotation` | 当前物理帧旋转 | [x,y,z,w] | f32×4 | — | 是 | — | — |
| `collisionGroup` | 碰撞组 | number | int16 | `1` | 是 | — | 运行时修改生效 |
| `collisionMask` | 碰撞掩码 | number | int16 | `127` | 是 | — | — |

#### 14.5.4 CharacterControllerState — 角色控制器运行时状态

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `isGrounded` | 是否着地 | boolean | — | `false` | 是 | — | 每帧射线检测更新 |
| `groundBody` | 脚下的物理体 | RigidBodyState \| null | — | `null` | 是 | isGrounded | 站在移动平台上使用 |
| `groundNormal` | 地面法线 | [x,y,z] | f32×3 | `[0,1,0]` | 是 | isGrounded | 用于坡度判断 |
| `moveDirection` | 当前移动方向 | [x,y,z] | f32×3 | `[0,0,0]` | 是 | — | 归一化后 |
| `currentSpeed` | 当前水平速度 | number | f32 | `0` | 是 | — | 标量 |
| `isJumping` | 是否在跳跃中 | boolean | — | `false` | 是 | — | — |
| `config` | 控制器配置 | CharacterControllerConfig | obj | — | 是 | — | 见 14.4.10 |

#### 14.5.5 CameraState — 相机运行时状态

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `position` | 当前位置 | [x,y,z] | f32×3 | `[0, 5, 10]` | 是 | — | 平滑插值后的位置 |
| `targetPosition` | 目标位置 | [x,y,z] | f32×3 | — | 是 | type=follow | 跟随目标计算得出 |
| `rotation` | 旋转 | [x,y,z,w] | f32×4 | `[0,0,0,1]` | 是 | — | 四元数 |
| `zoom` | 当前缩放 | number | f32 | `1.0` | 是 | — | — |
| `shakeOffset` | 抖动偏移 | [x,y] | f32×2 | `[0, 0]` | 是 | — | 衰减至 0 |
| `shakeIntensity` | 抖动强度 | number | f32 | `0` | 是 | — | — |
| `shakeDuration` | 抖动剩余时间 | number | f32 | `0` | 是 | — | 秒 |
| `followTarget` | 跟随目标 | Entity \| null | — | `null` | 是 | — | — |
| `threeCamera` | Three.js 相机 | PerspectiveCamera \| OrthographicCamera | — | — | 是 | — | 底层渲染对象 |

#### 14.5.6 AnimationState — 动画运行时状态

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `currentAnimation` | 当前动画名 | string \| null | — | `null` | 是 | — | — |
| `currentFrame` | 当前帧索引 | number | int | `0` | 是 | — | 0-based |
| `frameTime` | 帧累计时间 | number | f32 | `0` | 是 | — | 秒 |
| `isPlaying` | 是否播放中 | boolean | — | `false` | 是 | — | — |
| `loopCount` | 循环次数 | number | int | `0` | 是 | — | — |
| `speed` | 播放速度 | number | f32 | `1.0` | 是 | — | 0.5=半速 |
| `isFinished` | 是否播放完毕 | boolean | — | `false` | 是 | loop=once | — |

#### 14.5.7 AudioChannelState — 音频通道状态

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `id` | 音频 ID | string | — | 自动生成 | 是 | — | — |
| `name` | 音频资源名 | string | — | — | 是 | — | — |
| `state` | 播放状态 | AudioState | enum | `STOPPED` | 是 | — | stopped/playing/paused |
| `volume` | 音量 | number | f32 | `1.0` | 是 | — | 0~1 |
| `loop` | 是否循环 | boolean | — | `false` | 是 | — | BGM 通常为 true |
| `position` | 播放位置 | number | f32 | `0` | 是 | state≠stopped | 秒 |
| `duration` | 总时长 | number | f32 | `0` | 是 | — | 秒 |
| `fadeTarget` | 淡入淡出目标音量 | number \| null | f32 | `null` | 否 | — | 非 null 时正在淡变 |
| `fadeSpeed` | 淡变速度 | number | f32 | `1.0` | 否 | fadeTarget≠null | — |

#### 14.5.8 ResourceState — 资源加载状态

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `name` | 资源名 | string | — | — | 是 | — | — |
| `url` | 资源 URL | string | — | — | 是 | — | — |
| `state` | 加载状态 | ResourceState | enum | `UNLOADED` | 是 | — | 见 14.8 状态转换图 |
| `type` | 资源类型 | 'texture' \| 'audio' \| 'json' \| 'atlas' | enum | — | 是 | — | — |
| `data` | 加载后的数据 | Texture \| AudioBuffer \| object | — | `null` | 是 | state=LOADED | — |
| `refCount` | 引用计数 | number | int | `0` | 是 | — | 0 时可卸载 |
| `memoryBytes` | 占用内存 | number | int | `0` | 是 | — | 用于 LRU 决策 |
| `lastAccessTime` | 最后访问时间 | number | f64 (ms) | `0` | 是 | — | 用于 LRU 排序 |
| `error` | 加载错误 | Error \| null | — | `null` | 是 | state=ERROR | — |

#### 14.5.9 SceneState — 场景运行时状态

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `name` | 场景名 | string | — | `'scene'` | 是 | — | — |
| `state` | 生命周期状态 | SceneState | enum | `RUNNING` | 是 | — | 见 14.8 状态转换图 |
| `entities` | 实体列表 | Entity[] | — | `[]` | 是 | — | — |
| `entityCount` | 实体数量 | number | int | `0` | 是 | — | — |
| `physicsWorld` | 物理世界 | PhysicsWorldState \| null | — | `null` | 是 | physics.enabled | — |
| `paused` | 是否暂停 | boolean | — | `false` | 是 | — | true 时跳过 update |

#### 14.5.10 PhysicsWorldState — 物理世界运行时状态

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `cannonWorld` | Cannon.js World | CANNON.World | — | — | 是 | — | 底层物理世界 |
| `gravity` | 当前重力 | [x,y,z] | f32×3 | `[0,-9.8,0]` | 是 | — | 运行时可修改 |
| `bodies` | 物理体列表 | RigidBodyState[] | — | `[]` | 是 | — | — |
| `constraints` | 约束列表 | ConstraintState[] | — | `[]` | 是 | — | — |
| `materials` | 物理材质 | Map<string, CANNON.Material> | — | `new Map()` | 是 | — | — |
| `contactMaterials` | 材质交互 | CANNON.ContactMaterial[] | — | `[]` | 是 | — | — |
| `accumulator` | 时间累积器 | number | f32 | `0` | 是 | — | 用于插值同步 |
| `isPaused` | 是否暂停 | boolean | — | `false` | 是 | — | — |
| `timeScale` | 时间缩放 | number | f32 | `1.0` | 是 | — | — |
| `fixedTimestep` | 固定步长 | number | f32 | `1/60` | 是 | — | — |
| `substeps` | 子步长数 | number | int | `1` | 是 | — | — |

#### 14.5.11 ConstraintState — 约束运行时状态

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `id` | 约束 ID | string | — | 自动生成 | 是 | — | — |
| `type` | 约束类型 | ConstraintType | enum | — | 是 | — | — |
| `bodyA` | 物理体 A | RigidBodyState | — | — | 是 | — | — |
| `bodyB` | 物理体 B | RigidBodyState \| null | — | — | 否 | — | null = 世界坐标 |
| `cannonConstraint` | Cannon.js 约束 | CANNON.Constraint \| CANNON.Spring | — | — | 是 | — | 底层对象 |
| `active` | 是否生效 | boolean | — | `true` | 是 | — | — |
| `tension` | 当前张力 | number | f32 | `0` | 是 | — | 弹簧/绳索当前力 |
| `breakingForce` | 断裂阈值 | number | f32 | `Infinity` | 否 | — | 超过则自动断裂 |

#### 14.5.12 DebugState — 调试运行时状态

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `showColliders` | 显示碰撞体 | boolean | — | `false` | 是 | — | — |
| `showFPS` | 显示帧率 | boolean | — | `false` | 是 | — | — |
| `showProfiler` | 显示性能面板 | boolean | — | `false` | 是 | — | — |
| `inspectedEntity` | 检视的实体 | Entity \| null | — | `null` | 是 | — | — |
| `physicsDebugMeshes` | 物理调试 Mesh | Three.Mesh[] | — | `[]` | 是 | — | 碰撞体线框 |

#### 14.5.13 BuoyancyZoneState — 浮力区域运行时状态

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `id` | 区域 ID | string | — | 自动生成 | 是 | — | — |
| `position` | 区域中心 | [x,y,z] | f32×3 | — | 是 | — | — |
| `size` | 区域范围 | [x,y,z] | f32×3 | — | 是 | — | — |
| `waterLevel` | 水面高度 | number | f32 | — | 是 | — | — |
| `bodiesInside` | 区域内物体 | RigidBodyState[] | — | `[]` | 是 | — | 每帧更新 |
| `flowDirection` | 水流方向 | [x,y,z] | f32×3 | `[0,0,0]` | 是 | — | — |
| `active` | 是否启用 | boolean | — | `true` | 是 | — | — |

#### 14.5.14 ForceZoneState — 力场区域运行时状态

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `id` | 区域 ID | string | — | 自动生成 | 是 | — | — |
| `position` | 区域中心 | [x,y,z] | f32×3 | — | 是 | — | — |
| `size` | AABB 范围 | [x,y,z] \| null | f32×3 | `null` | 否 | — | 与 radius 二选一 |
| `radius` | 球形半径 | number \| null | f32 | `null` | 否 | — | — |
| `force` | 力向量 | [x,y,z] | f32×3 | — | 是 | type≠magnet | — |
| `type` | 力场类型 | 'wind' \| 'current' \| 'updraft' \| 'magnet' | enum | — | 是 | — | — |
| `bodiesInside` | 区域内物体 | RigidBodyState[] | — | `[]` | 是 | — | 每帧更新 |
| `active` | 是否启用 | boolean | — | `true` | 是 | — | — |

### 14.6 Event 接口（事件载荷）

事件载荷是一次性数据，在回调中使用。所有字段只读。

#### 14.6.1 CollisionEvent — 碰撞事件

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `type` | 事件类型 | CollisionEventType | enum | — | 是 | — | start/stay/end |
| `bodyA` | 碰撞体 A | RigidBodyState | — | — | 是 | — | — |
| `bodyB` | 碰撞体 B | RigidBodyState | — | — | 是 | — | — |
| `contact` | 碰撞点信息 | ContactInfo | — | — | 是 | type≠end | — |
| `impactVelocity` | 撞击速度 | number | f32 | `0` | 是 | — | 用于伤害/音效计算 |

**ContactInfo**

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `point` | 碰撞点世界坐标 | [x,y,z] | f32×3 | — | 是 | — | — |
| `normal` | 碰撞法线 | [x,y,z] | f32×3 | — | 是 | — | 单位向量，A→B 方向 |
| `depth` | 穿透深度 | number | f32 | — | 是 | — | > 0 表示重叠 |

#### 14.6.2 ConstraintBrokenEvent — 约束断裂事件

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `constraintId` | 约束 ID | string | — | — | 是 | — | — |
| `type` | 约束类型 | ConstraintType | enum | — | 是 | — | — |
| `tension` | 断裂时的张力 | number | f32 | — | 是 | — | 超过 breakingForce |
| `bodyA` | 物理体 A | RigidBodyState | — | — | 是 | — | — |
| `bodyB` | 物理体 B | RigidBodyState \| null | — | — | 否 | — | — |

#### 14.6.3 KeyEvent — 键盘事件

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `key` | 按键 | string | — | — | 是 | — | 如 'W', 'Space', 'ArrowUp' |
| `code` | 物理按键码 | string | — | — | 是 | — | 如 'KeyW', 'Space' |
| `pressed` | 是否按下 | boolean | — | — | 是 | — | true=keydown, false=keyup |
| `repeat` | 是否长按重复 | boolean | — | `false` | 是 | — | — |
| `alt` | Alt 键 | boolean | — | `false` | 是 | — | — |
| `ctrl` | Ctrl 键 | boolean | — | `false` | 是 | — | — |
| `shift` | Shift 键 | boolean | — | `false` | 是 | — | — |

#### 14.6.4 TouchEvent — 触摸事件

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `type` | 事件类型 | 'start' \| 'move' \| 'end' | enum | — | 是 | — | — |
| `touches` | 触摸点列表 | TouchPoint[] | — | — | 是 | — | 支持多点触控 |
| `touchCount` | 触摸点数量 | number | int | — | 是 | — | — |

**TouchPoint**

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `id` | 触摸点 ID | number | int | — | 是 | — | 多点触控标识 |
| `x` | 屏幕 X | number | f32 | — | 是 | — | 像素 |
| `y` | 屏幕 Y | number | f32 | — | 是 | — | 像素 |
| `prevX` | 上一帧 X | number | f32 | — | 是 | — | 用于计算方向 |
| `prevY` | 上一帧 Y | number | f32 | — | 是 | — | — |

#### 14.6.5 JoystickEvent — 摇杆事件

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `x` | 水平方向 | number | f32 | `0` | 是 | — | -1（左）~ 1（右） |
| `y` | 垂直方向 | number | f32 | `0` | 是 | — | -1（下）~ 1（上） |
| `magnitude` | 力度 | number | f32 | `0` | 是 | — | 0~1，轻推 vs 重推 |
| `isActive` | 是否在操控 | boolean | — | — | 是 | — | 松开后为 false |

#### 14.6.6 SceneTransitionEvent — 场景切换事件

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `from` | 旧场景名 | string \| null | — | — | 是 | — | null = 首次进入 |
| `to` | 新场景名 | string | — | — | 是 | — | — |
| `phase` | 切换阶段 | 'exit' \| 'enter' \| 'complete' | enum | — | 是 | — | — |
| `duration` | 切换耗时 | number | f32 (ms) | — | 是 | phase=complete | 性能监控用 |

#### 14.6.7 ResourceLoadEvent — 资源加载事件

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `name` | 资源名 | string | — | — | 是 | — | — |
| `type` | 资源类型 | 'texture' \| 'audio' \| 'json' \| 'atlas' | enum | — | 是 | — | — |
| `success` | 是否成功 | boolean | — | — | 是 | — | — |
| `error` | 错误信息 | string \| null | — | `null` | 否 | success=false | — |
| `duration` | 加载耗时 | number | f32 (ms) | — | 是 | — | 性能监控用 |
| `memoryBytes` | 占用内存 | number | int | `0` | 是 | success=true | — |

#### 14.6.8 PerformanceAlertEvent — 性能告警事件

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `type` | 告警类型 | 'fps_low' \| 'memory_high' \| 'frame_spike' | enum | — | 是 | — | — |
| `value` | 当前值 | number | f32 | — | 是 | — | FPS / 内存MB / 帧时间ms |
| `threshold` | 阈值 | number | f32 | — | 是 | — | — |
| `frameNumber` | 帧号 | number | int | — | 是 | — | 定位问题 |
| `suggestion` | 建议 | string | — | — | 是 | — | 自动降级建议 |

#### 14.6.9 CrashReportData — 崩溃报告数据

| 字段名 | 中文含义 | 类型 | 精度 | 默认值 | 非空 | 依赖 | 备注 |
|--------|---------|------|------|--------|------|------|------|
| `id` | 报告 ID | string | — | 自动生成 | 是 | — | UUID |
| `timestamp` | 崩溃时间 | number | f64 (ms) | — | 是 | — | Unix 时间戳 |
| `error` | 错误信息 | { code, message, stack } | — | — | 是 | — | EngineError 信息 |
| `systemInfo` | 系统信息 | { ua, platform, gpu, memory, screen } | — | — | 是 | — | — |
| `gameState` | 游戏状态快照 | { scene, entityCount, physics, perf } | — | — | 是 | — | — |
| `recentLogs` | 最近日志 | LogEntry[] | — | — | 是 | — | 最后 50 条 |
| `profilerData` | 性能数据 | ProfileFrame[] | — | — | 是 | — | 最后 60 帧 |
| `sent` | 是否已上报 | boolean | — | `false` | 是 | — | — |

### 14.7 状态转换图

#### 14.7.1 Entity 生命周期

```
  createEntity()
       │
       ▼
  ┌──────────┐
  │ CREATING │  构造函数执行，组件初始化
  └────┬─────┘
       │ onAdd() 完成
       ▼
  ┌──────────┐  active=true
  │  ACTIVE  │◄──────────────────────────┐
  └────┬─────┘                            │
       │ entity.destroy()                 │
       ▼                                  │
  ┌───────────┐                           │
  │ DESTROYING│  onRemove() 调用，清理组件  │
  └────┬──────┘                           │
       │ 清理完成                          │
       ▼                                  │
  ┌───────────┐                           │
  │ DESTROYED │  不可恢复，操作被忽略        │
  └───────────┘                           │
                                          │
  规则：                                   │
  • active=false 时 ACTIVE 状态下跳过 update/render │
  • active=true 可重新激活（仍为 ACTIVE 状态）     │
  • DESTROYED 后 addComponent() 不报错但无效      │
  • 重复 destroy() → 不重复调用 onRemove()        │
```

#### 14.7.2 PhysicsBody 生命周期

```
                     createPhysicsBody()
                           │
                           ▼
                     ┌───────────┐
                ┌───►│   AWAKE   │◄──────┐
                │    └─────┬─────┘       │
                │          │             │
                │   速度 > threshold     │ body.wakeUp()
                │          │             │ 或 applyForce/Impulse
                │          ▼             │
                │    ┌───────────┐       │
                │    │  SLEEPING │───────┘
                │    └─────┬─────┘
                │          │             body 静止超过 sleepTimeLimit
                │          │             自动进入 SLEEPING
                │          │
                │          │ engine.physics.pause()
                │          ▼
                │    ┌───────────┐
                │    │  FROZEN   │  所有 body 冻结
                │    └─────┬─────┘
                │          │ engine.physics.resume()
                │          ▼
                │    ┌───────────┐
                └────│   AWAKE   │  恢复到暂停前的物理状态
                     └───────────┘

  规则：
  • AWAKE → SLEEPING：自动，body 静止超过 sleepTimeLimit
  • SLEEPING → AWAKE：施加力/碰撞/手动唤醒
  • 任何状态 → FROZEN：physics.pause()
  • FROZEN → AWAKE：physics.resume()
  • Entity.destroy() → body 从 world 移除（脱离状态机）
```

#### 14.7.3 Scene 生命周期

```
  createScene() / switchScene()
       │
       ▼
  ┌──────────┐
  │ LOADING  │  加载资源、初始化物理世界
  └────┬─────┘
       │ 资源就绪
       ▼
  ┌──────────┐
  │ ENTERING │  onEnter() 调用，创建实体
  └────┬─────┘
       │ onEnter() 完成
       ▼
  ┌──────────┐  scene.paused=false
  │ RUNNING  │◄──────┐
  └────┬─────┘       │
       │              │ scene.paused=true
       │              │ → update 跳过，render 继续
       │              │ scene.paused=false
       │              ├───────┘
       │ switchScene() 或 destroyScene()
       ▼
  ┌──────────┐
  │ EXITING  │  onExit() 调用，销毁所有实体 + 物理世界
  └────┬─────┘
       │ onExit() 完成
       ▼
  ┌───────────┐
  │ DESTROYED │  不可恢复
  └───────────┘

  规则：
  • switchScene()：旧场景 EXITING → 新场景 LOADING → ENTERING → RUNNING
  • EXITING 时自动清除：所有 Entity、PhysicsWorld、Constraints
  • RUNNING + paused=true 时：物理暂停，渲染继续（显示暂停菜单）
  • 快速切换 A→B→C→B：每次完整走 EXITING→LOADING→ENTERING→RUNNING
```

#### 14.7.4 Resource 生命周期

```
  resources.loadTexture('hero')
       │
       ▼
  ┌───────────┐
  │ UNLOADED  │  初始状态
  └────┬──────┘
       │ load() 调用
       ▼
  ┌───────────┐
  │  LOADING  │  网络/文件加载中
  └────┬──────┘
       │
       ├─── 成功 ───►  ┌──────────┐
       │               │  LOADED  │◄──────┐
       │               └────┬─────┘       │
       │                    │ unload()     │ load() 再次调用
       │                    │ refCount=0   │
       │                    ▼              │
       │               ┌───────────┐      │
       │               │ UNLOADING │──────┘
       │               └───────────┘
       │
       └─── 失败 ───►  ┌──────────┐
                       │  ERROR   │  使用占位纹理替代
                       └────┬─────┘
                            │ load() 重试
                            ▼
                       ┌───────────┐
                       │  LOADING  │  重新加载
                       └───────────┘

  规则：
  • refCount > 0 时不可卸载（有精灵引用）
  • LRU 策略：refCount=0 + 内存超过阈值 → 自动卸载最久未访问的
  • ERROR 状态下 API 使用占位纹理，不报错
  • UNLOADING 期间该资源的引用者使用最后一帧数据
```

#### 14.7.5 Audio 生命周期

```
  audio.play('bgm_field')
       │
       ▼
  ┌──────────┐
  │ STOPPED  │  初始状态 / stop() 后
  └────┬─────┘
       │ play() 调用
       ▼
  ┌──────────┐
  │ PLAYING  │◄──────┐
  └────┬─────┘       │
       │              │ resume()
       │ pause()      │
       ▼              │
  ┌──────────┐       │
  │  PAUSED  │───────┘
  └────┬─────┘
       │ stop()
       ▼
  ┌──────────┐
  │ STOPPED  │
  └──────────┘

  规则：
  • PLAYING → 播放完毕（非 loop）→ 自动 STOPPED
  • BGM 单例：playBGM() 自动 stop 当前 BGM 再播放新的
  • 音效并发限制：同时播放数 ≤ 性能等级阈值
  • 超限时：停止最早的音效，播放新的
  • fadeIn：STOPPED → PLAYING 过程中 volume 从 0 渐增
  • fadeOut：PLAYING → STOPPED 过程中 volume 渐减至 0 后 stop
  • AudioContext 不可用时：静默模式，所有操作 no-op
```

#### 14.7.6 GameLoop 生命周期

```
  new Game(canvas)
       │
       ▼
  ┌─────────┐
  │ CREATED │  WebGL 初始化完成
  └────┬────┘
       │ start()
       ▼
  ┌─────────┐
  │ RUNNING │◄──────┐
  └────┬────┘       │
       │              │ （每帧循环）
       │              │ requestAnimationFrame
       │              ├───────┘
       │ stop()
       ▼
  ┌─────────┐
  │ STOPPED │  不再调用 rAF
  └────┬────┘
       │ destroy()
       ▼
  ┌──────────┐
  │ DESTROYED│  清理 Three.js 资源，不可恢复
  └──────────┘

  规则：
  • RUNNING 时每帧：update(固定步长) → interpolate → render → rAF
  • 重复 start() → 忽略（不启动多个 rAF 循环）
  • stop() 后再 start() → 从 STOPPED 继续
  • DESTROYED 后 start() → 不崩溃但不运行
  • 错误不中断循环：捕获异常 → Logger.error → 继续下一帧
```
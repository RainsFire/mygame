# MyGame 实施进度

> 每次 session 开始时读此文件，了解全局进度和当前断点。
> 每完成一个子步骤必须更新此文件，确保项目与文档同步。

## 总览

| 阶段 | 任务范围 | 测试目标 | 状态 |
|------|---------|---------|------|
| Phase 1 | T-01 ~ T-13 | 148 案例 | **完成** ✅ |
| Phase 2 | T-15 ~ T-29 | 297 案例 | **完成** ✅ |
| Phase 3 | T-30 ~ T-39 | 418 案例 | **完成** ✅ |

**当前断点：G1 ✅ G2 ✅ G3 ✅ — API 补全完成，447 测试全绿**
**通过关卡：** G1 ✅ (浏览器冒烟 7/7 绿)  G2 ✅ (HD-2D 全效果 9/9 绿)  G3 ✅ (447 测试全绿)

---

## Phase 1：垂直切片 + 基础设施

### T-01 项目初始化 ✅

- [x] package.json（TypeScript, Vite, Vitest, Three.js, Cannon-es, ESLint）
- [x] tsconfig.json + vitest.config.ts
- [x] ESLint 配置（eslint.config.js）
- [x] 目录结构骨架（src/engine/*, src/tests, src/demo）
- [x] .github/workflows/ci.yml（test + lint）
- [x] `npm install` + `npm test` 验证通过（2/2 绿）
- commit: —

### T-02 接口先行 ✅

- [x] Core 层接口（Entity, Component, Transform3D, Scene, GameLoop, EngineError, EntityState, SceneState）
- [x] Math 层接口（Vector3）
- [x] Utils 层接口（LogLevel, LogEntry）
- [x] Physics 层接口（PhysicsWorld, RigidBody, Shape, Material, Constraint, CollisionEvent, BuoyancyZone, ForceZone, Explosion + 全部 5 枚举 + Config/State/Event）
- [x] Rendering 层接口（BillboardSprite, Lighting, PostProcess, Particles, PerformanceLevel + Config）
- [x] Service 层接口（Animation, Audio, Input, Resources, CharacterController, EngineAPI）
- [x] API 层 + 诊断层接口（EngineAPI, DebugAPI, Profiler, CrashReporter, DebugState）
- [x] TypeScript 编译通过（`tsc --noEmit`）
- commit: —

### T-03 RingBuffer ✅

- [x] 定义 `RingBuffer<T>` 接口
- [x] 写测试（构造、push、pop、容量溢出、peek、clear、迭代、toArray、泛型）
- [x] 实现 RingBuffer
- [x] 测试全绿（15 案例）
- commit: —

### T-04 Logger + EngineError ✅

- [x] 定义 LogLevel 枚举 + LogEntry 接口
- [x] 写 Logger 测试（级别过滤、缓冲区读写、按模块/级别/时间查询、导出、清空、context、frameNumber）
- [x] 实现 Logger（RingBuffer 缓冲 1000 条）
- [x] 定义 ErrorCode 枚举（17 错误码）+ EngineError 类
- [x] 写 EngineError 测试（结构化错误、错误码映射、恢复策略、fromCode、try-catch）
- [x] 实现 EngineError（含 17 错误码恢复建议映射）
- [x] 测试全绿（12 + 6 = 18 案例）
- commit: —

### T-05 最薄切片 ✅

- [x] WebGLRenderer 初始化（DPR 封顶 2、Three.js）
- [x] 方块（BoxGeometry + MeshStandardMaterial）+ 方向光 + 环境光
- [x] PerspectiveCamera 创建（60° FOV）
- [x] GameLoop 骨架（requestAnimationFrame + FPS 计算）
- [x] Logger 接入
- [x] Vite build 通过（浏览器可显示画面）
- commit: —

### T-06 冒烟测试 + G1 ✅

- [x] 编写冒烟测试脚本（7 项自动化检查）
- [x] Playwright + Chromium 浏览器测试环境
- [x] WebGL2 初始化验证
- [x] FPS ≥ 30 验证（requestAnimationFrame 帧计数）
- [x] 截图 API 返回 PNG（data:image/png）
- [x] Logger 功能验证
- [x] 物理引擎创建 + 物体下落
- [x] WebGL 无错误（gl.getError() === 0）
- [x] **G1 通过**（7/7 绿，Playwright headless）
- commit: —

### T-07 Math (Vector3) ✅

- [x] 定义 Vector3 接口
- [x] 写测试（构造、加减乘除、点积、叉积、归一化、距离、lerp、toArray/fromArray、equals、静态常量）
- [x] 实现 Vec3（含 8 个静态常量 ZERO/ONE/UP/DOWN/FORWARD/BACK/LEFT/RIGHT）
- [x] 测试全绿（18 案例）
- commit: —

### T-08 EventEmitter + ObjectPool ✅

- [x] 定义接口
- [x] 写 EventEmitter 测试（on/off/emit/once、多监听器、错误隔离、listenerCount、removeAllListeners）
- [x] 写 ObjectPool 测试（获取/回收/扩容/预分配/池满丢弃/clear）
- [x] 实现 EventEmitter + ObjectPool
- [x] 测试全绿（11 + 8 = 19 案例）
- commit: —

### T-09 GameLoop + Scene ✅

- [x] 定义 GameLoop 接口（固定步长、暂停/恢复）
- [x] 写 GameLoop 测试（启动/停止、暂停恢复、fixedUpdate/update/render 回调、FPS 计算、dt 上限）
- [x] 实现 GameLoop（固定步长 1/60 + 可变步长 + 渲染回调）
- [x] 定义 Scene 接口（添加/移除 Entity、查询、生命周期）
- [x] 写 Scene 测试（创建/移除/查询实体、按名称/标签查找、update、clear、生命周期）
- [x] 实现 Scene（含 entityMap 快速查找）
- [x] 测试全绿（10 + 11 = 21 案例）
- commit: —

### T-10 Entity + Component + Transform(3D) ✅

- [x] 定义 ECS 接口
- [x] 写 Entity 测试（创建/销毁、组件查询、父子关系）
- [x] 写 Component 测试（添加/移除、类型查询、生命周期、enabled 开关）
- [x] 写 Transform 测试（3D 位置/旋转/缩放、translate、lookAt、copyFrom、getPosition/getRotation/getScale）
- [x] 实现 Entity + Component + Transform（3D）
- [x] 测试全绿（11 Entity + 11 Transform = 22 案例）
- commit: —

### T-11 Camera ✅

- [x] 定义 Camera 接口（透视/正交、跟随、抖动、缩放）
- [x] 写测试（位置、目标、跟随/停止跟随、抖动衰减、缩放、resize、lookAt）
- [x] 实现 Camera（平滑跟随 + 抖动衰减）
- [x] 测试全绿（10 案例）
- commit: —

### T-12 BillboardSprite ✅

- [x] 定义 BillboardSprite 接口
- [x] 写测试（属性设置、占位纹理规格）
- [x] 实现 BillboardSprite（含 32x32 品红棋盘格占位纹理）
- [x] 测试全绿（8 案例）
- commit: —

### T-13 Input（键盘）✅

- [x] 定义 Input 接口（键盘状态、方向映射）
- [x] 写测试（模拟按键、释放、justPressed/justReleased、endFrame、方向映射 WASD/箭头、多键组合）
- [x] 实现 Input（含 simulateKeyDown/Up 用于测试）
- [x] 测试全绿（10 案例）
- commit: —

**Phase 1 累计测试：148 案例**

---

## Phase 2：HD-2D 渲染 + 物理系统

### T-15 Lighting ✅

- [x] 定义 Lighting 接口（DirectionalLight, PointLight, 阴影配置）
- [x] 写测试（光源创建/移除/更新、阴影分级、性能分级适配、环境光）
- [x] 实现 LightingSystem
- [x] 测试全绿（13 案例）
- commit: —

### T-16 法线贴图生成 ✅

- [x] 定义法线贴图生成接口
- [x] 写测试（Sobel 算法、平坦表面法线、strength 参数、边界处理）
- [x] 实现 NormalMapGenerator（Sobel X/Y + 法线计算）
- [x] 测试全绿（5 案例）
- commit: —

### T-17 PerformanceLevel ✅

- [x] 定义 PerformanceLevel 接口（设备检测、分级策略）
- [x] 写测试（4 级分级检测、阈值查询、手动覆盖、物理体数量分级）
- [x] 实现 PerformanceLevelDetector（4 级分级 + 阈值表 + override）
- [x] 测试全绿（12 案例）
- commit: —

### T-18 PostProcess-Bloom ✅

- [x] 定义 Bloom 配置和接口
- [x] 写测试（参数验证、性能分级开关）
- [x] 实现 Bloom 后处理效果（合并在 PostProcessManager 中）
- commit: —

### T-19 PostProcess-DOF + ColorGrade + Vignette ✅

- [x] 定义 DOF/ColorGrade/Vignette 配置和接口
- [x] 写测试（景深参数、调色参数、暗角参数、性能分级）
- [x] 实现 DOF + ColorGrade + Vignette（合并在 PostProcessManager 中）
- [x] 测试全绿（12 案例，含 PostProcess 总量）
- commit: —

### T-20 G2 验证 ✅

- [x] Playwright + Chromium 浏览器 HD-2D 全效果测试
- [x] 光照系统（方向光 + 点光 + 环境光 + Three.js 接入）
- [x] 性能分级检测（ULTRA 级别自动检测 + LOW 级阴影禁用）
- [x] BillboardSprite + 32x32 品红占位纹理
- [x] 粒子系统（发射 + 生命周期 + 颜色插值）
- [x] Camera 跟随 + 抖动
- [x] 后处理 Bloom + DOF ShaderPass（EffectComposer）
- [x] 物理-渲染同步 + 截图验证
- [x] **G2 通过**（9/9 绿，Playwright headless）
- commit: —

### T-21 Resources ✅

- [x] 定义 Resources 接口（加载/缓存/卸载/LRU）
- [x] 写测试（注册、加载、卸载、LRU 淘汰、内存统计、按类型查询）
- [x] 实现 ResourceManager（含 LRU 淘汰、_simulateLoad 测试入口）
- [x] 测试全绿（14 案例）
- commit: —

### T-22 Animation-1 ✅

- [x] 定义 SpriteAnimation + AnimationController 接口
- [x] 写测试（帧动画播放、循环/单次模式、帧推进、重置、控制器切换）
- [x] 实现 SpriteAnimation（while 循环处理累积时间）+ AnimationController
- [x] 测试全绿（9 案例）
- commit: —

### T-23 Animation-2 ✅

- [x] 定义 Tween + TweenManager + Ease 接口
- [x] 写测试（基本补间、完成标记、多属性、缓动函数、延迟、onComplete、Manager 管理）
- [x] 实现 Tween（含 ease/delay/onComplete）+ TweenManager（自动清理）
- [x] 测试全绿（11 案例）
- commit: —

### T-24 PhysicsWorld ✅

- [x] 定义 PhysicsWorld 接口（Cannon.js 集成、重力、子步长、睡眠）
- [x] 写测试（世界创建、重力设置、子步长、暂停恢复、时间缩放、速度上限、碰撞检测）
- [x] 实现 PhysicsWorld（Cannon-es 集成、SAPBroadphase、速度钳制、状态快照）
- [x] 测试全绿（20 案例）
- commit: —

### T-25 RigidBody + Materials ✅

- [x] 定义 RigidBody + Shape + Material 接口
- [x] 写测试（动态/静态刚体、初始速度、fixedRotation、linearDamping、碰撞过滤、传感器、摩擦弹性、终端速度、角阻尼）
- [x] 实现（Box/Sphere/Cylinder/Plane 形状、碰撞层过滤、damping）
- [x] 测试全绿（14 案例）
- commit: —

### T-26 Constraints ✅

- [x] 定义 Constraint 接口（Distance、PointToPoint、Hinge、Lock、Spring、Rope）
- [x] 写测试（距离约束、点约束、铰链、锁定、弹簧、绳索、增删查、多约束）
- [x] 实现（6 种约束类型 + Spring force integration）
- [x] 测试全绿（9 案例）
- commit: —

### T-27 Collision Events ✅

- [x] 定义 CollisionEvent 接口（beginContact/endContact、impactVelocity）
- [x] 写测试（碰撞开始/结束、接触信息、取消监听、多监听器、碰撞过滤、无碰撞场景）
- [x] 实现（cannon-es contact events + listener management）
- [x] 测试全绿（8 案例）
- commit: —

### T-28 Input（触摸摇杆）✅

- [x] 定义触摸摇杆接口（多点触控、死区、归一化）
- [x] 写测试（触摸开始/移动/结束、摇杆方向、死区过滤、归一化、多点触控、配置）
- [x] 实现（simulateTouchStart/Move/End、getJoystick、可配置死区和半径）
- [x] 测试全绿（12 案例）
- commit: —

### T-29 Environment ✅

- [x] 定义 Terrain 接口（高度图、双线性插值）
- [x] 写测试（创建、高度设置、setHeightMap、双线性插值、边界、resize）
- [x] 实现 Terrain（Float32Array 高度图、双线性插值采样）
- [x] 测试全绿（12 案例）
- commit: —

**Phase 2 累计测试：287 案例**

---

## Phase 3：完善 + 文档 + Demo

### T-30 Particles ✅

- [x] 定义粒子系统接口（发射器、生命周期、对象池复用）
- [x] 写测试（粒子生成/回收、生命周期、重力、大小颜色插值、ParticleSystem 管理）
- [x] 实现 ParticleEmitter + ParticleSystem（Float32Array 池化、spread 方向、fade）
- [x] 测试全绿（15 案例）
- commit: —

### T-31 Audio ✅

- [x] 定义 Audio 接口（AudioChannel 播放/暂停/音量/淡入淡出）
- [x] 写测试（播放控制、音量、淡入淡出、多通道、AudioManager）
- [x] 实现 AudioChannel + AudioManager（fadeTo、masterVolume、stopAll/pauseAll/resumeAll）
- [x] 测试全绿（21 案例）
- commit: —

### T-33 Profiler ✅

- [x] 定义 Profiler 接口（FPS、内存、帧时间）
- [x] 写测试（帧记录、FPS/avgFPS、历史滚动窗口、getStats、分段计时）
- [x] 实现 Profiler（滚动历史、分段计时、内存估计）
- [x] 测试全绿（12 案例）
- commit: —

### T-34 CrashReporter ✅

- [x] 定义 CrashReport 接口 + CrashReporter 接口
- [x] 写测试（错误捕获、结构化错误码、上下文、LRU 淘汰、按 ID 查询）
- [x] 实现 CrashReporter（capture、getLastCrash、maxReports 淘汰）
- [x] 测试全绿（10 案例）
- commit: —

### T-35 DebugAPI ✅

- [x] 定义 DebugController 接口（showColliders/FPS/Profiler、实体检视、onChange 监听）
- [x] 写测试（调试标志切换、实体检视、状态快照、监听器管理）
- [x] 实现 DebugController（toggleXxx、inspectEntity、onChange/unsubscribe）
- [x] 测试全绿（12 案例）
- commit: —

### T-36 声明式 API ✅

- [x] 定义 GameEngine 接口（整合所有模块的声明式配置）
- [x] 写测试（场景创建/替换、实体 CRUD、标签查询、物理步进、自动默认场景）
- [x] 实现 GameEngine（PhysicsWorld 集成、实体位置同步）
- [x] 测试全绿（12 案例）
- commit: —

### T-37 物理 Demo ✅

- [x] 推箱子（下落方块 + 地面碰撞）
- [x] 弹射球体（初始速度 + 弹性碰撞）
- [x] 绳索摆锤（Distance 约束 + 重力）
- [x] Three.js 网格与物理体同步
- commit: —

### T-38 全量回归 ✅

- [x] 391 测试案例全绿（含 12 集成测试）
- [x] 缺口补全：Buoyancy Zones, Force Zones, Explosion, Surface Velocity, CharacterController, Spatial Query
- [x] 418 测试案例全绿（+27 新测试）
- [x] TypeScript 编译通过（零错误）
- [x] Vite 生产构建通过
- [x] **G3 通过**
- commit: —

### T-39 API 文档 ✅

- [x] 生成 TypeDoc API 文档（27 模块入口点）
- [x] 添加 `npm run docs` 命令
- [x] Physics Demo 示例代码
- commit: —

**Phase 3 累计测试：447 案例**

---

## 待开发事项（从 pure-demo 移除的渲染层功能）

以下功能从 demo 中移除，待引擎层统一实现：

- [ ] 水面 Gerstner 波着色器（GPU 驱动的真实波浪视觉）
- [ ] 水面法线贴图 + 菲涅尔反射
- [ ] 浅水方程（SWE）驱动的动态水面波动（需确保数值稳定性后再接入）
- [ ] 水面粒子特效（水花、涟漪）

---

## 更新规则

1. **每个子步骤完成后**：将 `[ ]` 改为 `[x]`，更新"当前断点"
2. **任务完成后**：将 `☐` 改为 `✅`，填写 commit hash
3. **任务进行中**：将 `☐` 改为 `🔄`，在当前子步骤标注 `↑ 下一步：具体说明`
4. **session 结束前**：确认此文件已保存最新状态

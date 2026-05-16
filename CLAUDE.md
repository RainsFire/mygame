# MyGame — AI-First 3D Game Engine

## ⚠️ 最高优先级原则（不可违背）

**禁止人工设定物理参数，必须由物理定律推导。**

所有物理效果必须基于真实物理公式计算：
- 浮力：阿基米德原理 `F = ρ_water × V_submerged × g`（浸没体积由几何公式精确计算）
- 阻力：流体阻力公式 `F = 0.5 × ρ × Cd × A × v²`（Cd 按真实形状取值：球体0.47、方块1.05、圆柱0.82、圆锥0.50）
- 角阻力：斯托克斯旋转阻力 `τ = -k × ρ × V_submerged × ω`（k由特征长度推导）
- 密度：真实物质密度（木材≈0.5、石头≈2.5、铁≈7.8，相对于水=1.0）

**违反此原则的代码必须立即修正。**

### 原则二：物理稳定，视觉真实

**物理层追求数值稳定，视觉层追求感官真实，两者解耦独立实现。**

- 物理计算使用简单可靠的模型（全局水位、静态碰撞体），确保不爆炸、不穿透、不抖动
- 视觉效果用 GPU 着色器模拟真实感（Gerstner 波、法线贴图、菲涅尔反射），不影响物理稳定性
- 浮力/阻力等物理交互基于物理层的稳定数据，不依赖视觉层的状态

**反例：用浅水方程同时驱动物理和视觉 → 数值不稳定导致水面爆炸。**
**正例：物理用全局水位做浮力，视觉用 Gerstner 波渲染波浪 → 稳定且好看。**

---

## 项目目标

构建一个 **AI 优先的 HD-2D 物理世界引擎**（基于 Three.js + Cannon.js），实现像素精灵 + 3D 环境 + 光影后处理 + 物理驱动的交互，提供声明式 API 和调试工具。

**核心卖点：硬核物理逻辑 + 华丽画面效果 = 好玩又好看的游戏。**

**引擎哲学：物理稳定，视觉真实。** 物理是玩法基础设施，渲染是观察窗口。物理追求数值稳定，视觉追求感官真实，两者解耦独立实现。

**当前阶段：仅开发引擎，不含游戏内容。**

## 技术栈

| 技术 | 用途 |
|------|------|
| TypeScript | 引擎语言 |
| Three.js | 3D 渲染后端（Billboard 精灵 + 光照 + 后处理） |
| Cannon.js | 物理引擎（刚体、碰撞、约束、力传导） |
| Vite | 开发服务器 + 构建 |
| Vitest | 单元测试 |
| Capacitor | Android 打包（验证引擎跨平台能力） |

## AI 优先设计原则

1. **声明式 API** — AI 用 JSON 配置描述场景，引擎负责渲染和优化
2. **可视化调试** — 实体检视器、碰撞可视化、性能面板
3. **截图验证** — `engine.screenshot()` + 像素比对（avgColor/pixelAt/histogram），AI 自动验证渲染结果
4. **热重载** — Vite 自动刷新，修改即时生效
5. **结构化错误** — 错误带实体 ID、场景坐标、修复建议
6. **日志系统** — 内存缓冲最近日志，AI 可查询分析快速定位问题
7. **崩溃报告** — 自动收集错误、状态、日志、性能数据，便于修复
8. **占位纹理** — 32x32 品红棋盘格，AI 生成无需外部文件，截图验证时自动识别
9. **Three.js 防御** — ContextLost 自动恢复、阴影分级、DPR 封顶、内存监控
10. **CI/CD** — GitHub Actions 每次 push 自动测试 + ESLint + 模拟器验证

## 引擎架构

5 层分层。**渲染层是可选的"观察窗口"，物理层是独立的"世界规则"。没有渲染，引擎仍可运行。**

```
5. Game Layer        游戏层（后期开发）
4. Service Layer     服务层（API + 场景/资源/动画/音频/输入/角色控制）
3. Rendering Layer   渲染层（可选，Three.js）
2. Physics Layer     物理层（独立，Cannon.js）
1. Core Layer        核心层（Entity/Component/Transform/Scene/GameLoop + 平台适配）
   ↕ 贯穿所有层 ↕    诊断（Logger/Profiler/CrashReporter/DebugAPI）
```

**目录结构：**
```
src/
├── engine/
│   ├── core/             # 核心层：GameLoop, Scene, Entity, Component, Transform, EngineError
│   ├── math/             # 核心层：Vector3
│   ├── utils/            # 核心层：Logger, RingBuffer, EventEmitter, ObjectPool
│   ├── physics/          # 物理层：Cannon.js 刚体物理、碰撞过滤
│   ├── renderer/         # 渲染层（可选）：Three.js BillboardSprite, Environment, Lighting, PostProcess, Particles, PerformanceLevel
│   ├── camera/           # 渲染层（可选）：Camera（跟随、抖动、缩放）
│   ├── animation/        # 服务层：精灵帧动画 + Tween
│   ├── audio/            # 服务层：Web Audio API
│   ├── input/            # 服务层：Input（触摸摇杆 + 键盘）
│   ├── resources/        # 服务层：Resources（纹理加载/缓存/卸载）
│   ├── api/              # 服务层：声明式 API + DebugAPI + CharacterController + SpatialQuery
│   └── debug/            # 诊断·贯穿：Debug（检视器、可视化、Profiler、CrashReporter）
├── demo/                 # 示例 Demo（验证引擎能力）
└── tests/                # 测试（391 案例）
```

## 文档

- **[docs/design.md](docs/design.md)** — 全部设计：架构、诊断系统、风险评估、开发计划（39 个 AI 任务）、测试计划（794 案例）

## 开发方法论

**AI 驱动垂直切片 + TDD：每个任务产出可验证的代码。**

每个模块的开发循环：
```
① 定义 interface → ② 写测试（红）→ ③ 实现（绿）→ ④ 接入 demo → ⑤ AI 截图验证 → ⑥ git commit
```

有一条**冒烟测试**从 T-06 开始永远不能断，验证核心渲染管线（7 项自动化检查：WebGL/FPS/内存/Logger/截图等）。

AI 每次提交前自动运行：`npm test`（单元测试）+ 冒烟测试 + CI（GitHub Actions）。

详细计划见 [docs/design.md](docs/design.md) 第 8 节。

## 开发进度

详见 **[PROGRESS.md](PROGRESS.md)** — 每个 session 开始时读此文件了解断点。

## 关键决策点

| 节点 | 任务 | 验收条件 |
|------|------|---------|
| G1 性能验证 | **T-06** | 冒烟测试全绿 + FPS ≥ 30 |
| G2 渲染完成 | T-20 | 模拟器 HD-2D 全效果 + 性能分级生效 |
| G3 引擎完成 | T-38 | 391 测试通过 |

## 运行方式

```bash
# 开发（浏览器）
npm run dev

# 测试
npm test

# 生成 API 文档
npm run docs

# 打包 Android（验证跨平台）
npx cap sync android
cd android && ./gradlew assembleDebug
```
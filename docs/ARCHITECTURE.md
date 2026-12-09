# 架构设计

> 状态：v0.2 编辑器深化  
> 适用范围：当前仓库（本地优先单页应用）  
> 目标读者：前端工程师、后续接手者、准备扩展后端的同学

---

## 1. 设计目标

解幕的架构围绕五个目标：

1. **领域逻辑可测试、可复用**：项目模型、相机数学、路径序列不依赖 React 或浏览器 DOM。
2. **渲染与编辑解耦**：场景对象只负责“长什么样”，画布只负责“在哪里、以什么比例显示”。
3. **交互可逆**：移动、缩放、改属性都经过统一的项目操作与历史记录。
4. **本地优先**：没有服务器也能完成创建、编辑、保存、导入、导出、演示。
5. **为云端化留出接缝**：仓储、文件服务、演示序列都是独立模块，后续可替换实现。

非目标（v0.2 明确不做）：多人实时协作、服务端渲染、PDF/视频导出、移动端完整编辑器。

---

## 2. 分层与依赖方向

```text
┌─────────────────────────────────────────────────────────────┐
│ apps/web                                                    │
│                                                             │
│  features/home    features/editor    features/presenter     │
│        │                │                   │               │
│        └────────┬───────┴─────────┬─────────┘               │
│                 ▼                 ▼                         │
│          store/ (Zustand)    services/ (本地仓储、文件)       │
│                 │                 │                         │
│                 └────────┬────────┘                         │
│                          ▼                                  │
│              components/ + lib/ + styles/                   │
└──────────────────────────┬──────────────────────────────────┘
                           │ 只依赖公开 API
                           ▼
┌─────────────────────────────────────────────────────────────┐
│ packages/core                                               │
│                                                             │
│  model/schema  model/factories  model/operations            │
│  model/validate                                             │
│  camera  geometry  easing  presentation  ids                │
│                                                             │
│  无 React / 无 DOM / 无 localStorage                         │
└─────────────────────────────────────────────────────────────┘
```

依赖规则：

- `packages/core` **不得**导入 `apps/web` 或任何 React 包。
- `apps/web` 只能通过 `@jiemu/core` 的 `index.ts` 公共出口使用领域能力。
- 功能模块之间不直接互相导入；共享能力下沉到 `components`、`lib`、`services` 或 `store`。
- 样式按页面聚合，统一由 `styles/index.css` 引入，避免组件级散落样式。

---

## 3. 领域内核（packages/core）

### 3.1 Schema 与类型

`model/schema.ts` 使用 Zod 定义唯一事实来源：

- `Project`、`Frame`、`SceneObject`（text / shape / image 判别联合）
- `PathStep`、`PathTarget`、`Transition`、`ProjectSettings`
- 枚举：缓动、字体、字重、对齐、形状、图片适配
- 所有数值范围（字号、缩放、时长、透明度等）

TypeScript 类型由 `z.infer` 推导，避免“类型与校验两份定义”。

### 3.2 工厂

`model/factories.ts` 负责创建合法默认值：

- `createProject`、`createFrame`、`createTextObject`、`createShapeObject`、`createImageObject`、`createPathStep`
- `frameTarget`、`objectTarget`、`rectTarget`：构造路径目标，`createPathStep` 也接受旧式框架 id 字符串。
- `createSampleProject`：完整示例，覆盖多框架、深浅背景、文字、形状、路径与不同转场。
- `duplicateProject`：为文档、框架、对象、路径节点重建 id，供“副本”和“导入”使用。

### 3.3 纯操作

`model/operations.ts` 是编辑行为的唯一入口。典型操作：

| 操作 | 说明 |
| --- | --- |
| `addFrame` / `deleteFrame` | 维护框架、子对象、路径的一致性 |
| `patchFrame` | 修改框架；移动时默认携带子对象，缩放时可选择不移动子对象 |
| `addObject` / `patchObject` / `deleteObjects` | 对象增删改 |
| `addPathStep` / `removeFrameFromPath` / `removePathStep` / `reorderPath` / `patchPathStep` | 镜头路径；`addPathStep` 接受 `PathTarget`，并按目标去重 |
| `addTextAt` / `addShapeAt` | 在指定世界坐标创建对象 |
| `duplicateObject` / `duplicateFrame` | 复制并重建 id |
| `reorderObject` | 调整层级：前移、后移、置顶、置底 |
| `updateTitle` / `updateSettings` / `updateCanvasBackground` | 文档级设置 |

所有操作接收 `Project`、返回新的 `Project`，不修改入参。`touch()` 统一更新 `updatedAt`。

### 3.4 相机数学

`camera.ts` 定义相机：

```ts
interface Camera {
  x: number;      // 视口中心对应的世界坐标
  y: number;
  zoom: number;   // 每个世界单位对应多少屏幕像素
}
```

核心函数：

- `worldToScreen` / `screenToWorld`
- `zoomCameraAt`：以屏幕点为锚缩放，锚点下的世界坐标保持不动
- `fitRectToViewport`：把世界矩形适配进视口，支持边距
- `interpolateCamera`：位置线性插值，缩放走对数空间；`dip` 在中段额外拉远
- `clampZoom`：限制在 `0.02 ~ 8`

对数缩放保证“放大一倍”和“缩小一半”在感知上对称，避免线性 zoom 带来的突兀。

### 3.5 路径与演示序列

`presentation.ts` 是演示模式的领域入口：

```ts
interface PathStop {
  step: PathStep;
  stepIndex: number;
  target: PathTarget;
  rect: Rect;          // 相机取景的世界矩形
  frame: Frame | null; // 缩略图/上下文最相关的页面框架
  label: string;
}

getPathStops(project)            // 解析路径目标
getPresentationSequence(project) // 演示顺序，空路径回退
cameraForPathStop(stop, viewport) // 按 stop.padding 生成目标相机
```

规则：

- `frame` 目标取框架矩形，`object` 目标取对象包围盒，`rect` 目标直接使用保存的矩形；`getPathTargetRect` 负责统一解析。
- 路径非空：按 `project.path` 顺序解析目标，跳过已删除的引用。
- 路径为空：回退到 `project.frames` 顺序，保证导入的旧文档仍可演示；回退站的 `stepIndex` 为 `-1`。
- `getStepTransition(project, stepIndex)`：返回该站的时长、缓动、景深；越界时回退默认转场。
- `cameraForPathStop` 使用步骤自己的 `padding`，框架/对象/区域站点的留白可以不同。
- `cameraForProject` 用于概览与编辑器初始镜头；`cameraForFrame` 仍服务于单选聚焦等框架场景。

### 3.6 校验与规范化

`model/validate.ts` 分四层：

1. **JSON 解析**：`parseProjectJson` 捕获语法错误。
2. **版本迁移**：`migrateProject` 接受 v1/v2；v1 路径步骤的 `frameId` 在校验前改写为 `target`。
3. **Schema 校验**：Zod 检查字段、类型、范围、版本。
4. **规范化**：`normalizeProject` 修复非致命问题：
   - 对象指向不存在的框架 → `frameId = null`
   - 路径指向不存在的框架/对象，或重复目标 → 移除
   - 有框架但路径为空 → 按框架顺序补默认路径
   - 空标题 → “未命名演示”
   - 重复 id → 直接拒绝（属于不可自动修复的数据损坏）

版本策略：当前导出 `version: 2`；导入接受 `1`、`2` 或缺失版本，未知版本在迁移入口显式拒绝，不做静默兼容。

---

## 4. Web 应用架构

### 4.1 路由

| 路径 | 页面 | 职责 |
| --- | --- | --- |
| `/` | `HomePage` | 项目索引、新建、导入、示例、副本、导出、删除 |
| `/editor/:projectId` | `EditorPage` | 加载项目、自动保存、键盘、编辑器外壳 |
| `/present/:projectId` | `PresenterPage` | 只读演示、相机补间、概览、结束页 |

`App.tsx` 仅负责路由装配；页面内部自行处理加载态与缺失态。

### 4.2 状态管理

#### `editorStore`

编辑器唯一可变状态源，基于 Zustand：

```text
project        当前文档
camera         相机
viewport       画布视口尺寸
selection      { type: 'frame' | 'object', id, ids } | null
tool           select | hand | frame
editingTextId  正在编辑的文本对象
previewStepIndex / previewPlaying  编辑器镜头预览（运行时，不落盘）
activePathStepId  当前检查的路径站点
past / future  撤销/重做栈（上限 100）
revision       每次项目变化递增，驱动自动保存
interactionStart / lastCoalesce  交互事务与属性连续修改合并
```

写操作分三类：

- `apply(recipe, options)`：产生可撤销的新版本；属性修改用 `coalesceKey` 合并连续输入。
- `applyTransient(recipe)`：更新项目但不入历史；用于拖拽过程中的实时预览。
- `beginInteraction` / `endInteraction`：一次拖拽/缩放从开始到结束只产生一个历史记录。

多选时 `selection.ids` 保存全部成员，`selection.id` 指向主选对象以兼容单选组件。画布拖拽、批量方向键微调与批量删除都以 `ids` 为单位，并在一次交互中只提交一个撤销步骤。

相机动画也由 store 管理，使用 `requestAnimationFrame` 与 `cancelCameraAnimation`，避免多个动画叠加。

编辑器预览复用同一套相机与路径函数：`previewPathStep` 立即对焦，“试飞”播放入场动画，`scrubToPathStep` 切换站点，“从这一站播放”连续播放后续站点。`previewStepIndex` / `previewPlaying` 只存在于运行时，刷新后回到普通编辑状态。

#### `uiStore`

只放全局 UI 状态：面板开关、快捷键弹窗、Toast 队列。与项目数据解耦。

### 4.3 渲染方案：DOM/CSS 世界层

解幕选择 **DOM + CSS transform** 而不是 Canvas 2D / WebGL：

```text
.canvas-stage                  视口，overflow: hidden
└─ .canvas-world               世界层
   transform: translate3d(...) scale(...)
   transform-origin: 0 0
   ├─ .frame-block             框架背景/边框
   └─ .scene-object            文本/形状/图片
```

优势：

- 文字由浏览器排版，任意缩放下都清晰，可直接 `contentEditable` 编辑。
- CSS 处理阴影、圆角、渐变、图片裁切，开发成本低。
- 选区、控制点、HUD 可以是普通 DOM，事件与可访问性更自然。

代价：

- 对象数量很大时 DOM 节点多，需要后续虚拟化或分帧渲染。
- 复杂滤镜/混合模式性能不如 Canvas/WebGL。

相机到 CSS 的映射在 `lib/cameraStyle.ts`：

```ts
offsetX = viewport.width / 2 - camera.x * camera.zoom
offsetY = viewport.height / 2 - camera.y * camera.zoom
transform = `translate3d(offsetX, offsetY, 0) scale(camera.zoom)`
```

点阵网格不是世界层的一部分，而是屏幕层背景，根据相机计算间距和偏移；这样网格永远清晰，也能随缩放淡出。

### 4.4 编辑器交互管线

```text
pointerdown
  ├─ 命中控制点 → resize
  ├─ 命中对象/框架 → move
  ├─ 抓手工具 / 空格 → pan
  └─ 空白 → 清空选择 / 框选（后续）
        │
        ▼
  dragRef 保存起始世界坐标、起始矩形、模式
        │
pointermove
  ├─ screenToWorld 把屏幕位移换算成世界位移
  ├─ patchFrame / patchObject（transient）
  └─ 更新相机（pan）
        │
pointerup
  ├─ endInteraction() 把起始快照写入历史
  └─ 清空 dragRef
```

缩放使用 `SelectionOverlay` 的八个控制点；框架缩放时不移动子对象（`patchFrame(..., { moveChildren: false })`），对象缩放保持矩形合法。

键盘交互在 `useEditorKeyboard`：

- 打字目标（input/textarea/contenteditable）中不触发工具快捷键。
- `T/R/F` 创建对象前 `preventDefault`，避免快捷键字符被输入到刚获得焦点的文本对象。
- 移动/缩放结束后才写历史，避免每个 pointermove 都产生撤销步骤。

### 4.5 自动保存

`useAutosave(project, revision)`：

1. 项目或 revision 变化 → 标记 `saving`，启动 700 ms 定时器。
2. 定时器触发 → `projectRepository.save(project)`（异步 IndexedDB 写入）→ `saved`。
3. 连续修改通过 Promise 队列串行化，避免旧保存覆盖新保存。
4. 失败 → `error` + Toast；存储用量达到配额 80% 时提示导出备份。
5. 进入演示、返回工作台前显式 `saveNow()`，避免异步 IndexedDB 让下一个页面读到旧版本。
6. SPA 路由卸载时清理保存；`visibilitychange`、`pagehide` 与组件卸载 → 尽力保存。
7. `Ctrl/Cmd + S` 手动保存。

保存会刷新 `updatedAt`，首页按最近编辑排序。每次保存还可能写入一个自动快照。仓储写入成功后会通知首页重新读取；首页从往返缓存恢复时也会刷新，避免显示旧标题或旧框架数。

### 4.6 本地仓储

`services/projectDb.ts` 封装 IndexedDB（数据库 `jiemu.local`），`services/projectRepository.ts` 提供业务 API：

- `projects`：完整项目记录 `{ id, project, updatedAt }`
- `snapshots`：快照记录 `{ id, projectId, createdAt, project }`，索引 `byProject`
- `meta`：迁移与播种标记

特性：

- 旧版 `jiemu.*` / `awes.*` localStorage 数据在首次初始化时迁移；项目写入成功后才删除旧键。
- 单个文档解析失败时跳过，不影响其他项目。
- 每个项目最多保留 10 个快照，最小间隔 60 秒；恢复前强制保存当前版本。
- 导入时先校验再 `duplicateProject`，保证新 id。
- 删除项目时同步清理它的全部快照。
- 数据库不可用或配额不足时抛出中文错误，由 UI 提示。

这一层是未来替换为 HTTP API 的主要接缝。

### 4.7 导入 / 导出 / 图片

- `.jiemu.json`：`serializeProject` 输出格式化 JSON（`version: 2`）；导入走 `parseProjectJson`，v1 文档自动迁移到 v2，兼容旧 `.awes.json`。
- 文件名经过 `safeFilename` 清洗。
- 图片在浏览器内压缩：大小 ≤ 3.5 MB，最长边 ≤ 960×720，转为 Data URL，存入对象 `src`。
- 图片也随项目 JSON 导出，因此文件可能较大；这是本地优先的取舍。

---

## 5. 演示模式架构

### 5.1 组件

```text
PresenterPage
├─ PresenterStage          只读世界层 + 相机 transform
├─ watermark / hint        轻量 HUD
├─ progress bar            百分比进度
├─ PresenterControls       退出、上一站/下一站、概览、全屏
├─ overview                缩略图网格，点击跳转
├─ notes overlay           按 N 显示当前站演讲者备注
└─ end card                结束页
```

`PresenterStage` 只渲染框架底色与对象，不渲染编辑器标签、选区和网格。它复用 `SceneObjectVisual`，保证编辑与演示的视觉一致。

### 5.2 相机补间

`useCameraTween`：

- `animateTo(target, { duration, easing, dip })`
- `setImmediate(camera)` 用于初始定位、窗口尺寸变化、reduced motion
- 每帧调用 `interpolateCamera`，完成后精确落到目标值
- 组件卸载取消 `requestAnimationFrame`

转场参数来自 `getStepTransition(project, item.stepIndex)`。路径为空时使用项目默认转场。

### 5.3 导航状态机

```text
stepIndex / ended / overview
   │
   ├─ next: 若 overview → 回到当前站
   │        若 ended → 不动作
   │        若最后一站 → ended = true
   │        否则 → goToStep(index + 1)
   ├─ prev: 若 ended → 关闭结束页并回到最后一站
   │        若 overview → 关闭概览
   │        否则 → 上一站
   ├─ O: 打开概览（相机 fit 全部）；再次按回到当前站
   ├─ Home / End: 第一站 / 最后一站
   └─ Esc: 概览中关闭概览，否则退出到编辑器
```

概览覆盖层使用半透明深色 + 背景模糊；缩略图复用 `ScenePreview`，点击直接 `goToStep`。

### 5.4 可访问性与降级

- 所有 HUD 按钮有 `aria-label`，支持键盘焦点。
- 演示区域 `aria-hidden`，避免屏幕阅读器朗读大量装饰对象。
- `prefers-reduced-motion: reduce` 时相机瞬时切换，CSS 动画关闭。
- 视口尺寸由 `ResizeObserver` 驱动；初次测量完成前不渲染舞台，避免相机跳变。

---

## 6. 样式架构

```text
styles/
├─ tokens.css     设计变量：颜色、字体、圆角、阴影、缓动
├─ base.css       重置、全局元素、tooltip、动画 keyframes
├─ ui.css         按钮、输入、菜单、模态、Toast、场景对象
├─ home.css       首页
├─ editor.css     编辑器外壳、画布、面板、Inspector
├─ presenter.css  演示舞台、控制条、概览、结束页
└─ index.css      统一 @import
```

约定：

- 页面级 class 使用 BEM 风格（`block__element--modifier`）。
- 状态 class 使用 `is-*`（`is-selected`、`is-dragging`、`is-active`）。
- 颜色、阴影、圆角尽量走 CSS 变量；深色编辑器与暖色纸张共用同一套 token。
- 编辑器与演示模式共享 `.scene-*` 视觉，但容器样式分开，避免互相污染。

---

## 7. 错误处理与边界

| 场景 | 处理 |
| --- | --- |
| 浏览器存储不可用（隐私模式/配额） | 抛出 `StorageUnavailableError`，Toast 提示 |
| 项目不存在 | 编辑器/演示页显示缺失态，返回工作台 |
| 导入 JSON 非法 | `ProjectValidationError`，Toast 显示前几条具体问题 |
| 图片过大/无法解析 | 拒绝并提示压缩后重试 |
| 文档版本不支持 | 明确拒绝，不静默降级 |
| 路径引用失效 | `normalizeProject` 移除无效步骤 |
| 路径目标重复 | 保留第一个站点，移除后续重复目标 |
| 演讲者备注为空 | 浮层显示空状态提示，不影响演示 |
| 对象引用已删除框架 | 自动变为自由对象（`frameId: null`） |
| 自动保存失败 | 状态变为“保存失败”，不阻塞继续编辑 |

---

## 8. 性能与可扩展性

### 当前策略

- 世界层只渲染一次项目对象；相机变化只改一个 transform，避免逐对象重排。
- `will-change: transform` 用于演示世界层，减少合成抖动。
- 缩略图使用 SVG `ScenePreview`，与主画布解耦。
- 属性输入使用 `coalesceKey` 合并连续修改，避免历史栈爆炸。
- 自动保存防抖 700 ms。
- 多选对齐/分布/层级/吸附均为 core 纯函数；500 对象基准用于防止算法回退。
- 智能参考线阈值按屏幕像素（`6 / camera.zoom`）换算，缩放时手感稳定。

### 已知瓶颈

- 对象数量达到数千时，DOM 节点与 SVG 缩略图会成为瓶颈。
- 每个项目卡片都渲染完整 SVG 预览，项目很多时首页成本上升。
- 大图片 Data URL 会增加 JSON 体积和 IndexedDB 配额压力。

### 演进方向

1. 首页缩略图缓存为 Blob/ImageBitmap，或服务端生成。
2. 画布对象按视口分块渲染（空间索引 + 虚拟化）。
3. 演示模式在对象很多时切换到 Canvas/WebGL 渲染层，文本仍保留 DOM 叠层。
4. 图片迁移到 IndexedDB 或对象存储，项目 JSON 只保存引用。
5. 协作阶段引入 CRDT 后，将 `apply` 改为命令/事务，支持远端合并。

---

## 9. 关键权衡

| 决策 | 选择 | 原因 | 代价 |
| --- | --- | --- | --- |
| 渲染 | DOM/CSS 世界层 | 文字清晰、编辑简单、可访问性好 | 大量对象时性能受限 |
| 数据 | 全局对象数组 + `frameId` | 对象可跨框架移动，模型简单 | 需要显式维护引用一致性 |
| 状态 | Zustand 单 store | 逻辑集中、易调试、无 Provider 嵌套 | 大项目需注意选择器粒度 |
| 历史 | 完整项目快照 | 实现简单、可靠、易恢复 | 大文档内存占用高 |
| 存储 | IndexedDB + 自动快照 | 容量更大、异步、可恢复 | 仍受浏览器配额限制、需处理加载/失败态 |
| 演示 | rAF 相机补间 | 流畅、可控、支持 dip | 复杂时间线能力有限 |
| 校验 | Zod + 规范化 | 导入安全、错误可读 | 包体积增加（可接受） |

---

## 10. 扩展接缝

后续功能建议从这些位置接入：

- **新对象类型**：`schema.ts` 判别联合 → `factories.ts` → `operations.ts` → `SceneObjectVisual` → Inspector。
- **新转场/缓动**：`EASING_NAMES`、`applyEasing`、`options.ts`、`getStepTransition`。
- **云端存储**：实现与 `projectRepository` 同形的异步仓储，替换 `services`。
- **协作**：把 `editorStore.apply` 包装为命令层，接入 Yjs/Automerge。
- **导出**：新增 `services/export/*`，复用 `getPresentationSequence` 与相机函数逐帧渲染。
- **模板中心**：复用 `createSampleProject` 与 `duplicateProject`，增加模板元数据。

---

## 11. 验证基线

```bash
npm run typecheck   # core + web
npm run test        # 84 tests，含 500 对象性能基线
npm run test:e2e    # 12 个 Playwright 浏览器用例
npm run build       # 类型检查 + Vite 生产构建
```

浏览器冒烟路径：

```text
首页 → 新建项目 → 多选/框选 → 对齐/分布/参考线 → 图层锁定/隐藏
→ 文本列表/内边距/自动高度 → 图片焦点 → 自动保存 → 刷新
→ 对象入路径 → 编辑器预览/scrub → 备注 → 演示 → 下一站 → 概览 → 结束页 → 导出/导入
```

任何架构改动都应至少保持以上路径无控制台错误。

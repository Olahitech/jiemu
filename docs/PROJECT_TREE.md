# 项目树与文件职责

> 状态：v0.3  
> 根目录：`jiemu/`（品牌为解幕 Jiemu）  
> 原则：领域内核与 UI 分离；页面按功能聚合；共享能力下沉

---

## 1. 完整项目树

```text
jiemu/
├─ .editorconfig
├─ .gitattributes
├─ .github/
│  └─ workflows/
│     └─ ci.yml
├─ .gitignore
├─ .nvmrc
├─ user-data/                # 个人导出与素材，Git 忽略（仅 README.md/.gitkeep 跟踪）
├─ package.json
├─ package-lock.json
├─ playwright.config.ts
├─ tsconfig.base.json
├─ README.md
├─ apps/
│  └─ web/
│     ├─ index.html
│     ├─ package.json
│     ├─ tsconfig.json
│     ├─ tsconfig.node.json
│     ├─ vite.config.ts
│     ├─ public/
│     │  └─ favicon.svg
│     └─ src/
│        ├─ App.tsx
│        ├─ main.tsx
│        ├─ components/
│        │  ├─ brand/
│        │  │  └─ Logo.tsx
│        │  ├─ scene/
│        │  │  ├─ FrameClip.tsx
│        │  │  ├─ MindmapDiagram.tsx
│        │  │  ├─ PathStopPreview.tsx
│        │  │  ├─ SceneObjectVisual.tsx
│        │  │  ├─ ScenePreview.tsx
│        │  │  ├─ ShapeGlyph.tsx
│        │  │  └─ shapeGeometry.ts
│        │  └─ ui/
│        │     ├─ Button.tsx
│        │     ├─ ColorField.tsx
│        │     ├─ Field.tsx
│        │     ├─ IconButton.tsx
│        │     ├─ InspectorSection.tsx
│        │     ├─ Kbd.tsx
│        │     ├─ Menu.tsx
│        │     ├─ Modal.tsx
│        │     ├─ NumberField.tsx
│        │     ├─ SegmentedControl.tsx
│        │     ├─ SelectField.tsx
│        │     ├─ SliderField.tsx
│        │     ├─ TextInput.tsx
│        │     ├─ Toaster.tsx
│        │     ├─ TooltipLayer.tsx
│        │     └─ Toggle.tsx
│        ├─ features/
│        │  ├─ home/
│        │  │  ├─ HeroCanvas.tsx
│        │  │  ├─ HomePage.tsx
│        │  │  └─ ProjectCard.tsx
│        │  ├─ editor/
│        │  │  ├─ CanvasEmptyState.tsx
│        │  │  ├─ CanvasMinimap.tsx
│        │  │  ├─ CanvasObject.tsx
│        │  │  ├─ CanvasStage.tsx
│        │  │  ├─ EditorHeader.tsx
│        │  │  ├─ EditorPage.tsx
│        │  │  ├─ EditorPreviewBar.tsx
│        │  │  ├─ FrameBlock.tsx
│        │  │  ├─ FramesPanel.tsx
│        │  │  ├─ GapGuides.tsx
│        │  │  ├─ LayersPanel.tsx
│        │  │  ├─ LeftPanel.tsx
│        │  │  ├─ MindmapEditor.tsx
│        │  │  ├─ MindmapsPanel.tsx
│        │  │  ├─ SelectionOverlay.tsx
│        │  │  ├─ ShortcutsDialog.tsx
│        │  │  ├─ SnapshotDialog.tsx
│        │  │  ├─ ToolRail.tsx
│        │  │  ├─ ZoomDock.tsx
│        │  │  ├─ hooks/
│        │  │  │  ├─ useAutosave.ts
│        │  │  │  └─ useEditorKeyboard.ts
│        │  │  └─ inspector/
│        │  │     ├─ DocumentInspector.tsx
│        │  │     ├─ FrameInspector.tsx
│        │  │     ├─ Inspector.tsx
│        │  │     ├─ MultiInspector.tsx
│        │  │     ├─ ObjectInspector.tsx
│        │  │     ├─ PathStepEditor.tsx
│        │  │     ├─ PathStepInspector.tsx
│        │  │     └─ options.ts
│        │  └─ presenter/
│        │     ├─ PresenterControls.tsx
│        │     ├─ PresenterPage.tsx
│        │     ├─ PresenterStage.tsx
│        │     ├─ useCameraTween.ts
│        │     ├─ useFullscreen.ts
│        │     └─ usePresentationOrientation.ts
│        ├─ lib/
│        │  ├─ cameraStyle.ts
│        │  ├─ cn.ts
│        │  ├─ color.ts
│        │  ├─ dom.ts
│        │  ├─ format.ts
│        │  └─ orientation.ts
│        ├─ services/
│        │  ├─ projectDb.ts
│        │  ├─ projectFiles.ts
│        │  └─ projectRepository.ts
│        ├─ store/
│        │  ├─ editorStore.ts
│        │  └─ uiStore.ts
│        └─ styles/
│           ├─ base.css
│           ├─ editor.css
│           ├─ home.css
│           ├─ index.css
│           ├─ presenter.css
│           ├─ tokens.css
│           └─ ui.css
├─ packages/
│  └─ core/
│     ├─ package.json
│     ├─ tsconfig.json
│     └─ src/
│        ├─ camera.ts
│        ├─ easing.ts
│        ├─ geometry.ts
│        ├─ ids.ts
│        ├─ index.ts
│        ├─ presentation.ts
│        ├─ model/
│        │  ├─ arrange.ts
│        │  ├─ factories.ts
│        │  ├─ mindmap.ts
│        │  ├─ operations.ts
│        │  ├─ schema.ts
│        │  ├─ snap.ts
│        │  └─ validate.ts
│        └─ __tests__/
│           ├─ arrange.test.ts
│           ├─ camera.test.ts
│           ├─ geometry.test.ts
│           ├─ mindmap.test.ts
│           ├─ operations.test.ts
│           ├─ performance.test.ts
│           └─ validate.test.ts
├─ tests/
│  └─ e2e/
│     ├─ editor.spec.ts
│     └─ mobile.spec.ts
└─ docs/
   ├─ ARCHITECTURE.md
   ├─ BACKEND_PLAN.md
   ├─ DATA_MODEL.md
   ├─ DECISIONS.md
   ├─ DESIGN_SYSTEM.md
   ├─ PROJECT_TREE.md
   └─ ROADMAP.md
```

> `node_modules/`、`dist/`、`coverage/` 为生成物，未列入。

---

## 2. 根目录

| 文件 | 职责 |
| --- | --- |
| `package.json` | npm workspaces、根脚本、Node 版本要求、Vite 版本 override |
| `package-lock.json` | 锁定依赖；不要手工编辑 |
| `tsconfig.base.json` | 两个 workspace 共享的严格 TypeScript 配置 |
| `.editorconfig` | UTF-8、LF、2 空格、去除行尾空白（Markdown 除外） |
| `.gitattributes` | 统一 LF 换行，标记二进制图片 |
| `.gitignore` | 忽略依赖、构建、覆盖率、环境变量、日志、编辑器目录、Playwright 报告 |
| `.nvmrc` | 建议 Node 24；`engines` 要求 ≥ 20.19 |
| `playwright.config.ts` | e2e 构建/预览、浏览器选择、CI 重试与报告 |
| `.github/workflows/ci.yml` | 干净环境 `npm ci` → typecheck → test → build → Playwright |
| `tests/e2e/editor.spec.ts` | 浏览器冒烟：多选、对齐、图层、框选、文本增强、图片焦点、框架裁剪、间距输入、小地图、窄屏、对象镜头与脑图创建/编辑/演示/持久化 |
| `tests/e2e/mobile.spec.ts` | 手机演示：自动横屏请求、旋转失败兜底、继续竖屏、滑动切换与视口旋转恢复 |
| `README.md` | 产品说明、快速开始、功能基线、命令、文档索引 |

根脚本：

| 命令 | 实际执行 |
| --- | --- |
| `npm run dev` | `@jiemu/web` 的 Vite |
| `npm run build` | `@jiemu/web` 的类型检查 + 生产构建 |
| `npm run preview` | 预览 `apps/web/dist` |
| `npm run typecheck` | core → web 顺序类型检查 |
| `npm run test` | core 的 Vitest 单次运行（含性能基线） |
| `npm run test:watch` | core 的 Vitest 监听 |
| `npm run test:e2e` | Playwright 构建 + 浏览器冒烟 |
| `npm run test:e2e:ui` | Playwright UI 模式 |

---

## 3. apps/web

### 3.1 构建与入口

| 文件 | 职责 |
| --- | --- |
| `index.html` | HTML 外壳、`#root`、页面标题与 meta |
| `vite.config.ts` | React 插件、`@` 与 `@jiemu/core` 别名、5173 固定端口、ES2022 构建 |
| `tsconfig.json` | Web 应用类型检查，继承根配置，路径别名 |
| `tsconfig.node.json` | Vite 配置文件的 Node 环境类型检查 |
| `public/favicon.svg` | 站点图标 |
| `src/main.tsx` | React 根渲染、StrictMode、全局样式入口 |
| `src/App.tsx` | BrowserRouter、三条路由、未知路径回首页 |

路由：

| 路径 | 组件 |
| --- | --- |
| `/` | `HomePage` |
| `/editor/:projectId` | `EditorPage` |
| `/present/:projectId` | `PresenterPage` |
| `*` | 重定向 `/` |

### 3.2 components/brand

| 文件 | 职责 |
| --- | --- |
| `Logo.tsx` | SVG 品牌标、字标、`light/dark` 两种色调、尺寸参数 |

### 3.3 components/scene

| 文件 | 职责 |
| --- | --- |
| `SceneObjectVisual.tsx` | 文本/形状/图片/脑图的统一只读视觉；文本 `contentEditable` 编辑、内边距、项目符号/编号；图片焦点 `object-position`；脑图静态渲染；可选路径站号徽标 |
| `MindmapDiagram.tsx` | 脑图静态渲染：共享 `layoutMindmap` 的节点、连线和折叠徽标；用于画布、演示、路径缩略图与首页缩略图 |
| `FrameClip.tsx` | 页面框架的视觉裁剪容器：外层使用框架矩形，内层反向偏移，子对象继续使用世界坐标 |
| `PathStopPreview.tsx` | 路径站点缩略图：框架站直接取景，对象/区域站按目标矩形增加上下文边距 |
| `ScenePreview.tsx` | SVG 缩略图，支持框架或显式 `view` 取景，按 `clipContent` 生成 `clipPath`、过滤隐藏对象、近似图片焦点、渲染脑图；用于首页卡片、路径面板、演示概览 |
| `ShapeGlyph.tsx` | 图表形状的 SVG 渲染与标签叠加；编辑器画布和形状库共用 |
| `shapeGeometry.ts` | 菱形、胶囊、六边形、数据库、便签、云、文档、角色、箭头等形状的纯路径生成，不依赖 React |

这些组件是编辑器和演示模式共享的视觉层，不包含拖拽、选择或持久化逻辑。

### 3.4 components/ui

| 文件 | 职责 |
| --- | --- |
| `Button.tsx` | 5 种变体、3 种尺寸、图标、加载态、块级 |
| `IconButton.tsx` | 图标按钮、三种尺寸、激活态、tooltip |
| `TextInput.tsx` | 文本输入、提交/失焦回调、标题编辑 |
| `NumberField.tsx` | 数值输入、步进、范围约束 |
| `ColorField.tsx` | 色块、十六进制、原生取色器 |
| `Field.tsx` | 标签 + 提示 + 控件的字段容器 |
| `InspectorSection.tsx` | 属性面板分组标题与内容 |
| `SegmentedControl.tsx` | 2–4 个互斥选项 |
| `SelectField.tsx` | 下拉选择 |
| `SliderField.tsx` | 滑块 + 数值显示 |
| `Toggle.tsx` | 开关 |
| `Menu.tsx` | Portal 到 body 的下拉菜单：fixed 定位、自动翻转、图标、快捷键、分隔线、方向键与外点关闭 |
| `Modal.tsx` | 遮罩、焦点管理、Esc 关闭、页脚 |
| `Toaster.tsx` | Toast 队列渲染、成功/错误样式 |
| `TooltipLayer.tsx` | 全局 `data-tooltip` 浮层：body Portal、fixed 定位、视口翻转与边缘夹取 |
| `Kbd.tsx` | 快捷键键帽 |

### 3.5 features/home

| 文件 | 职责 |
| --- | --- |
| `HomePage.tsx` | 工作台：播种、列表、新建、示例、导入、副本、导出、删除、空状态 |
| `ProjectCard.tsx` | 项目卡片、SVG 缩略图、菜单操作、元信息 |
| `HeroCanvas.tsx` | 首页右侧装饰性演示窗，使用示例场景与镜头语言 |

### 3.6 features/editor

| 文件 | 职责 |
| --- | --- |
| `EditorPage.tsx` | 路由加载、缺失态、自动保存、键盘接线、编辑器外壳 |
| `EditorHeader.tsx` | Logo、标题、保存状态、撤销重做、面板开关、文件菜单、历史版本、演示入口 |
| `EditorPreviewBar.tsx` | 编辑器镜头预览条：站点标签、上一站/下一站、播放/暂停、scrub、从当前站播放、退出预览 |
| `SnapshotDialog.tsx` | 本地历史版本列表、存储用量、恢复前保存当前版本 |
| `CanvasStage.tsx` | 画布交互编排：平移、缩放、多选拖拽、空白框选、智能参考线、间距提示、框架裁剪与小地图；双击脑图进入全屏编辑 |
| `CanvasObject.tsx` | 画布上的对象包装：选择、路径双击、Enter 文本编辑、文本提交、自动高度测量、占位文本全选 |
| `MindmapEditor.tsx` | 全屏脑图编辑器：节点行内编辑、子/同级主题、折叠、拖拽改父级、分支颜色、备注、方向、缩放/平移与适配窗口 |
| `CanvasMinimap.tsx` | 项目 bounds 缩略图、页面/取景框、对象、视口矩形、点击/拖拽导航与收起 |
| `GapGuides.tsx` | 等间距吸附的间距线、端点与数值标签，缩放时保持屏幕尺寸 |
| `FrameBlock.tsx` | 框架视觉与指针事件；路径编号标签随缩放反向补偿 |
| `SelectionOverlay.tsx` | 单选/多选轮廓、多选数量徽标、八个缩放控制点、锁定虚线；脑图隐藏缩放手柄 |
| `FramesPanel.tsx` | 镜头路径内容：框架/对象/区域站点、缩略图、时长与备注标记、点击对焦、拖拽排序、移出/加入路径、未入路径框架 |
| `LeftPanel.tsx` | 左侧「镜头 / 图层 / 脑图」tab 容器 |
| `LayersPanel.tsx` | 倒序图层列表、拖拽排序、锁定/隐藏、定位、双击聚焦；脑图双击直接打开编辑器 |
| `MindmapsPanel.tsx` | 脑图导航：列表、主题数与可见数、方向、加入路径、打开编辑器、新建双向/向右脑图 |
| `ToolRail.tsx` | 选择/抓手、文本/形状/框架/图片/脑图工具；从所选文本生成脑图 |
| `ZoomDock.tsx` | 缩小/百分比/放大/适应全部/实际大小 |
| `CanvasEmptyState.tsx` | 无框架时的画布引导 |
| `ShortcutsDialog.tsx` | 编辑器快捷键帮助，含脑图模式快捷键 |
| `hooks/useAutosave.ts` | 700 ms 防抖保存、手动保存、演示/返回前强制保存、卸载/关闭前尽力保存、失败 Toast |
| `hooks/useEditorKeyboard.ts` | 工具、创建（含 `M` 脑图）、全选、批量删除/复制/微调、撤销、缩放、演示、帮助、Enter 文本编辑、Esc 退出预览；脑图模式隔离画布快捷键 |

Inspector：

| 文件 | 职责 |
| --- | --- |
| `Inspector.tsx` | 根据选择装配文档/框架/对象/多选/自由区域面板 |
| `DocumentInspector.tsx` | 标题、画布背景、主题色、默认转场、网格 |
| `FrameInspector.tsx` | 框架名称、位置尺寸、背景、边框、圆角、阴影、镜头语言 |
| `ObjectInspector.tsx` | 通用位置尺寸/透明度/锁定/隐藏；文本、形状、图片、脑图专属属性；镜头语言、层级与操作 |
| `MultiInspector.tsx` | 多选对齐/分布、批量锁定/隐藏、加入路径/创建取景框、复制/删除 |
| `PathStepEditor.tsx` | 框架/对象/区域共享的站点编辑器：排序、时长、缓动、景深、边距、备注、试飞/连续播放 |
| `PathStepInspector.tsx` | 自由区域站点的检查器：区域坐标与尺寸、镜头语言 |
| `options.ts` | 缓动、字体、字重、垂直对齐选项与时长/景深范围 |

### 3.7 features/presenter

| 文件 | 职责 |
| --- | --- |
| `PresenterPage.tsx` | 演示状态机：站点、结束、概览、备注浮层、键盘、触摸滑动、全屏、横屏引导、进度、URL 标题 |
| `PresenterStage.tsx` | 只读世界层、框架与对象渲染、相机 transform |
| `PresenterControls.tsx` | 退出、上一站/下一站、概览、全屏、计数 |
| `useCameraTween.ts` | rAF 相机补间、立即定位、卸载取消 |
| `useFullscreen.ts` | 全屏 API 封装、状态同步、进入时尝试横屏锁定、退出时解锁 |
| `usePresentationOrientation.ts` | 竖屏状态、自动横屏失败提示、继续竖屏与悬浮横屏入口 |

### 3.8 lib

| 文件 | 职责 |
| --- | --- |
| `cameraStyle.ts` | 世界层 transform、点阵网格样式、缩放 CSS 变量 |
| `cn.ts` | `clsx` 封装，合并条件 class |
| `color.ts` | 颜色亮度、浅色判断、十六进制校验与取色器转换 |
| `dom.ts` | 输入目标判断、文件读取、图片尺寸、文本下载 |
| `format.ts` | 相对时间、日期、缩放百分比、截断、框架数量 |
| `orientation.ts` | 触摸/竖屏检测、全屏与 Screen Orientation 锁定、演示入口手势预请求 |

### 3.9 services

| 文件 | 职责 |
| --- | --- |
| `projectDb.ts` | IndexedDB `jiemu.local` 连接、stores/index、读写与事务封装 |
| `projectRepository.ts` | 项目列表/读写、旧存储迁移、示例播种、快照恢复、副本、导入、删除、配额错误 |
| `projectFiles.ts` | 图片校验/压缩/尺寸读取、`.jiemu.json` 下载 |

`projectRepository` 是未来替换为 HTTP 仓储的主要接缝；页面与 store 不直接操作 IndexedDB 或 localStorage。

### 3.10 store

| 文件 | 职责 |
| --- | --- |
| `editorStore.ts` | 当前项目、相机、视口、选择、工具、文本编辑、脑图模式与节点编辑、撤销/重做、项目操作封装 |
| `uiStore.ts` | 面板开关、快捷键弹窗、Toast 队列 |

`editorStore` 是编辑器唯一可变项目状态源；所有项目修改经 `apply` / `applyTransient` / `beginInteraction` / `endInteraction`。

### 3.11 styles

| 文件 | 职责 |
| --- | --- |
| `tokens.css` | 颜色、字体、圆角、阴影、缓动、顶栏高度 |
| `base.css` | 重置、全局元素、焦点、选区、tooltip、通用 keyframes |
| `ui.css` | 品牌、按钮、图标按钮、字段、输入、菜单、模态、Toast、场景对象 |
| `home.css` | 首页导航、Hero、功能、工作流、项目网格、CTA、页脚、响应式 |
| `editor.css` | 编辑器外壳、顶栏、面板、画布、工具栏、选区、HUD、Inspector、响应式 |
| `presenter.css` | 演示舞台、HUD、控制条、概览、结束页、响应式 |
| `index.css` | 统一 `@import`，顺序为 tokens → base → ui → pages |

---

## 4. packages/core

### 4.1 领域模型

| 文件 | 职责 |
| --- | --- |
| `model/schema.ts` | Zod 唯一事实来源：Project、Frame、SceneObject 判别联合（文本/形状/图片/脑图）、PathStep、Transition、枚举与范围；导出推断类型 |
| `model/factories.ts` | 合法默认值工厂、脑图工厂与从文本生成、示例项目、深复制并重建 id |
| `model/mindmap.ts` | 脑图纯函数：树查询、可见节点、双向/向右布局、根锚定重排、增删改、拖拽改父级、分支颜色、折叠与方向 |
| `model/operations.ts` | 纯项目操作：框架/对象/路径增删改、脑图对象更新、层级、复制、文档设置、查询辅助 |
| `model/arrange.ts` | 多选对齐、等距分布与固定间距重排，框架移动时携带子对象 |
| `model/snap.ts` | 智能参考线吸附计算：边缘/中心、等间距复用、间距引导数据、最近候选、阈值 |
| `model/validate.ts` | JSON 解析、schema 校验、唯一 id 检查、规范化、版本迁移入口 |

### 4.2 数学与运行时

| 文件 | 职责 |
| --- | --- |
| `camera.ts` | 世界/屏幕转换、锚点缩放、适配视口、相机插值、对数 zoom、dip、范围限制 |
| `geometry.ts` | 点/尺寸/矩形、中心/边界、命中、重叠、并集、八向缩放 |
| `easing.ts` | `linear/smooth/glide/dramatic` 四条曲线与中文标签 |
| `presentation.ts` | 演示序列、步骤转场、框架/项目/选区相机、概览相机 |
| `ids.ts` | 带前缀的稳定 id、ISO 时间 |
| `index.ts` | 唯一公共出口；web 只能从这里导入 |

### 4.3 测试

| 文件 | 覆盖 |
| --- | --- |
| `__tests__/camera.test.ts` | 坐标转换、锚点缩放、适配、插值、dip、范围 |
| `__tests__/geometry.test.ts` | 命中、矩形并集、八向缩放、边界 |
| `__tests__/operations.test.ts` | 框架/对象/路径增删改、复制、层级、默认路径、锁定/隐藏/焦点补丁 |
| `__tests__/arrange.test.ts` | 对齐、分布、固定间距重排、框架携带子对象、等间距吸附、间距引导、最近候选与阈值 |
| `__tests__/mindmap.test.ts` | 脑图工厂、从文本生成、树增删改、循环保护、分支颜色、折叠/可见性、双向/向右布局、根锚定重排、导入重排与非法树拒绝 |
| `__tests__/validate.test.ts` | schema、重复 id、失效引用、路径清理、迁移、v0.2 默认值与 `clipContent`、序列化 |
| `__tests__/performance.test.ts` | 500 对象对齐/分布/层级/吸附基准与阈值 |

当前共 99 个测试，8 个测试文件。

---

## 5. docs

| 文件 | 内容 |
| --- | --- |
| `ARCHITECTURE.md` | 分层、渲染、交互、状态、演示、自动保存、性能、权衡 |
| `DATA_MODEL.md` | 字段、坐标、不变量、校验、JSON 示例、存储布局 |
| `ROADMAP.md` | v0.1 → v1.0 的阶段、日期、交付物、验收、风险 |
| `DESIGN_SYSTEM.md` | 品牌、色彩、字体、间距、组件、页面、动效、可访问性 |
| `PROJECT_TREE.md` | 本文件：完整树、职责、命名、扩展流程 |
| `BACKEND_PLAN.md` | 账号、云存储、协作、资源、导出、安全、成本 |
| `DECISIONS.md` | 关键技术决策（ADR 摘要） |

---

## 6. 命名约定

### 6.1 文件与目录

| 类型 | 约定 | 示例 |
| --- | --- | --- |
| React 组件 | PascalCase + `.tsx` | `SelectionOverlay.tsx` |
| Hook | `use` + PascalCase + `.ts` | `useAutosave.ts` |
| Store | camelCase + `Store.ts` | `editorStore.ts` |
| 服务 | camelCase + `.ts` | `projectRepository.ts` |
| 纯函数模块 | camelCase + `.ts` | `cameraStyle.ts` |
| 样式 | kebab/lowercase + `.css` | `presenter.css` |
| 测试 | `*.test.ts`，放在 `__tests__` | `camera.test.ts` |
| 目录 | lowercase，按领域 | `features/editor` |

### 6.2 代码

- 应用代码全部使用**命名导出**，不使用 default export（Vite 等配置文件按工具要求例外）。
- 类型导入使用 `import type`（`verbatimModuleSyntax` 已开启）。
- 组件 props 接口命名为 `XxxProps`，不导出除非跨模块复用。
- CSS class 使用 BEM：`.path-item__index`、`.project-card--new`。
- 状态 class 使用 `is-*`：`.is-selected`、`.is-dragging`、`.is-active`。
- 动态数据使用 `data-*`：`data-object-id`、`data-frame-id`。
- 事件处理函数使用 `handleXxx` / `onXxx`；store action 使用动词：`addFrame`、`patchObject`。

### 6.3 id 前缀

| 实体 | 前缀 |
| --- | --- |
| 项目 | `doc_` |
| 框架 | `frame_` |
| 场景对象 | `obj_` |
| 脑图节点 | `mm_` |
| 路径步骤 | `step_` |
| Toast | `toast_` |

id 由 `crypto.randomUUID()` 去连字符后截取 14 位，加前缀；项目内必须唯一。

### 6.4 导入别名

```ts
import { createFrame } from '@jiemu/core';   // 领域内核
import { Button } from '@/components/ui/Button'; // Web 内部
```

禁止：

- 从 `@jiemu/core/src/...` 深层导入。
- 从 `features/home` 导入 `features/editor` 的内部组件。
- 在 core 中导入 React、DOM、localStorage。

---

## 7. 分层与依赖规则

```text
features/home ─┐
features/editor ├─→ components / lib / services / store ─→ @jiemu/core
features/presenter ┘
```

规则：

1. `packages/core` 不依赖 `apps/web`、React、DOM、浏览器存储。
2. `apps/web` 只通过 `@jiemu/core` 的 `index.ts` 使用领域能力。
3. 功能模块之间不直接互相导入；共享逻辑下沉。
4. `services` 不导入 React；`store` 可以导入 services 和 core。
5. `components/scene` 只负责视觉，不导入 store。
6. 页面样式集中在 `styles/`，不新增 CSS Module 或 styled-components，除非团队明确迁移。
7. 新增依赖前先判断能否用现有工具或平台 API 完成。

---

## 8. 新增功能的标准流程

以“新增对象类型（例如箭头）”为例：

1. **模型**：`schema.ts` 扩展判别联合；`factories.ts` 给默认值；`operations.ts` 确保复制/删除/层级兼容；`validate.ts` 检查迁移。
2. **测试**：在 `__tests__` 增加工厂、操作、校验用例。
3. **状态**：在 `editorStore` 增加创建/更新 action；必要时扩展选择类型。
4. **视觉**：`SceneObjectVisual.tsx` 增加渲染分支；`ScenePreview.tsx` 确认缩略图可见。
5. **编辑**：`CanvasObject` / `CanvasStage` 支持选择、拖拽、缩放；`Inspector` 增加属性。
6. **工具**：`ToolRail`、`useEditorKeyboard`、快捷键帮助。
7. **持久化**：确认 JSON 序列化、导入导出、旧文档读取。
8. **文档**：更新 `DATA_MODEL.md`、`DESIGN_SYSTEM.md`、`PROJECT_TREE.md`。
9. **验证**：typecheck、test、build、浏览器冒烟、性能基准。

新增页面：

1. `App.tsx` 加路由。
2. `features/<name>/` 放页面与子组件。
3. `styles/<name>.css` 并在 `index.css` 引入。
4. 处理加载、缺失、空、错误四种状态。
5. 更新文档与测试。

新增服务：

1. 先定义接口，再写本地实现。
2. 页面只依赖接口，不直接依赖存储细节。
3. 为失败路径写 Toast/错误态。
4. 如果未来会走网络，避免同步 API 形状锁死。

---

## 9. 文件所有权建议

| 区域 | 主要负责人 | 评审重点 |
| --- | --- | --- |
| `packages/core/model` | 领域/前端 | 不变量、迁移、纯函数 |
| `packages/core/camera`、`geometry` | 前端 | 数学正确性、边界、性能 |
| `apps/web/features/editor` | 前端 | 交互、撤销、选择一致性 |
| `apps/web/features/presenter` | 前端 | 相机、键盘、全屏、降级 |
| `apps/web/features/home` | 前端/设计 | 首屏、空状态、项目操作 |
| `apps/web/styles` | 设计/前端 | token、对比度、响应式 |
| `apps/web/services` | 前端/后端 | 存储、导入导出、错误处理 |
| `docs` | 全员 | 与实现同步 |

---

## 10. 常见改动放在哪里

| 需求 | 位置 |
| --- | --- |
| 新增快捷键 | `useEditorKeyboard.ts` + `ShortcutsDialog.tsx` + README |
| 新增缓动 | `easing.ts` + `schema.ts` 枚举 + `options.ts` |
| 修改相机手感 | `camera.ts` + `useCameraTween.ts` + 测试 |
| 新增属性 | `schema.ts` + factory + operations + Inspector + 测试 |
| 修改保存策略 | `useAutosave.ts` + `projectRepository.ts` |
| 新增导入格式 | `services/projectFiles.ts` + `validate.ts` |
| 修改首页布局 | `home.css` + `HomePage.tsx` |
| 新增演示控制 | `PresenterPage.tsx` + `PresenterControls.tsx` + `presenter.css` |
| 新增设计 token | `tokens.css` + `DESIGN_SYSTEM.md` |
| 新增文档 | `docs/` + README 文档表 |

---

## 11. 相关文档

- [ARCHITECTURE.md](ARCHITECTURE.md)
- [DATA_MODEL.md](DATA_MODEL.md)
- [ROADMAP.md](ROADMAP.md)
- [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)
- [BACKEND_PLAN.md](BACKEND_PLAN.md)
- [DECISIONS.md](DECISIONS.md)

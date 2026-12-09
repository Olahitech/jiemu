# 解幕 Jiemu

[![License: FSL-1.1-ALv2](https://img.shields.io/badge/license-FSL--1.1--ALv2-blue.svg)](LICENSE)
[![Deploy to GitHub Pages](https://github.com/Olahitech/jiemu/actions/workflows/pages.yml/badge.svg)](https://github.com/Olahitech/jiemu/actions/workflows/pages.yml)

**程序员的思维画布，不做 PPT。**

**在线体验：** https://olahitech.github.io/jiemu/  
**源码仓库：** https://github.com/Olahitech/jiemu

解幕（Jiemu）是程序员的思维画布，不是 PPT 制作器。内容不是被切成一张张 16:9 幻灯片，而是铺在同一张可缩放的世界画布上；框架是取景框，路径是镜头顺序，转场是叙事节奏。它基于标准 Web 技术构建，天然跨平台——Windows、macOS、Linux、Android、鸿蒙等系统只要有现代浏览器就能运行，同一套代码无需为每个平台单独开发。界面由 HTML/CSS/SVG 等开放语言描述，对 AI 天然友好：AI 能直接理解布局、样式与动效并快速生成和迭代，让美观的页面与转场更容易被创造出来。

当前仓库是 **v0.3 路径与脑图增强版（P0 进行中）**：在 v0.2 的基础上，镜头路径从“框架目标”扩展为框架 / 对象 / 自由区域三种目标，支持双击对象入路径、编辑器内预览与单步 scrub、站点级演讲者备注、v1 → v2 数据迁移，以及新的脑图对象与全屏脑图编辑模式。PDF/PNG 导出、模板中心与主题预设仍在计划中。打开浏览器就能创建、编辑、保存和演示一个完整的空间叙事项目。

---

## 1. 当前版本能做什么

### 首页与本地项目管理

- 首次访问自动播种一个完整的示例演示（5 个框架 / 55 个场景对象）。
- 新建空白演示，或随时重新创建一个完整示例。
- 项目卡片展示实时缩略图、更新时间、框架数量和主题色。
- 支持打开编辑、直接演示、创建副本、导出 `.jiemu.json`、删除。
- 支持从 `.jiemu.json` 导入为全新项目（自动重建所有 id，避免覆盖本地内容；兼容旧 `.awes.json`）。
- 项目与自动快照保存在浏览器 `IndexedDB`，不依赖服务器。

### 无限画布编辑器

- 世界画布平移、滚轮/触控板缩放、适应全部、100% 实际大小。
- 镜头路径面板：框架 / 对象 / 自由区域三种站点，缩略图、对象数量、每站时长与备注标记，支持拖拽排序、移出/加入路径。
- 双击画布对象即可把对象加入路径并按包围盒取景；多选后可把整组内容作为一个自由区域站点加入。每个站点可单独调整取景边距。
- 编辑器预览条：点击路径项立即对焦，支持上一站/下一站、单步 scrub、“试飞这一站”和“从当前站播放”，无需反复进入演示试错。
- 每个路径站点可填写演讲者备注，演示中按 `N` 查看或隐藏，观众舞台默认不显示。
- 框架与对象的选择、移动、八向缩放、方向键微调（`Shift` 加速）。
- 注意力取景框：按 `F` 在画布任意位置拖拽圈选（`Shift` 锁定方形，任意比例），演示时镜头只对准该区域，不渲染卡片；`C` 用当前选区自动取景，`Shift + F` 添加页面框架。
- 多选与批量编辑：`Shift` 点击追加/移除选择，`Ctrl/Cmd + A` 全选；批量移动、删除、复制与方向键微调。
- 空白处拖拽框选；只命中可见、未锁定的对象。
- 左/中/右、上/中/下六向对齐，以及水平/垂直等距分布。
- 拖动时显示智能参考线，按屏幕像素吸附到对象与框架的边缘/中心；同排/同列还会复用已有间距并显示间距线与数值，按住 `Alt` 临时关闭吸附。
- 多选检查器提供水平/垂直间距数值输入，按固定间距重排，框架移动时携带子对象。
- 页面框架可开启“裁剪内容”，超出框架的对象在编辑器、缩略图和演示中统一裁切，但世界坐标与归属保持不变。
- 画布小地图展示项目范围、页面/取景框、对象缩略与当前视口，支持点击/拖拽导航和收起。
- 图层面板：倒序展示叠放层级，支持拖拽排序、锁定、隐藏、定位到画布与双击聚焦。
- 文本、形状、图片、脑图、框架的添加与属性编辑。
- 脑图对象：双向或向右自动布局，双击进入全屏脑图模式；支持子/同级主题、行内编辑、折叠、拖拽改父级、分支颜色、备注与从所选文本生成。脑图可整体移动、加入镜头路径，并出现在画布、演示和缩略图中。
- 图表元素库：矩形、椭圆、菱形、胶囊、六边形、数据库、便签、云、文档、角色、箭头；形状可编辑标签文案、字号、字重、颜色、对齐与内边距，箭头支持四向切换。
- 文本对象支持画布内直接编辑：选中后按 `Enter` 进入，或 `Alt` + 双击文本；新建文本后会直接聚焦输入。
- 文本增强：内边距、项目符号/编号、自动高度；输入法组合期间不触发工具快捷键。
- 图片增强：填充/完整裁切、焦点 X/Y 构图、替换图片与替代文本。
- 图片在导入时压缩并转为 Data URL，单张上限 3.5 MB，最长边 960×720。
- 锁定对象仍可在画布与图层面板中选中，但不能拖动或缩放；隐藏对象不出现在编辑器、缩略图和演示中。
- 撤销/重做（100 步）、面板开关、文件菜单、快捷键帮助。
- 700 ms 防抖自动保存；进入演示或返回工作台前强制保存，关闭页面时尽力保存。
- 本地历史版本：每个项目自动保留最近 10 个快照，可从「文件 → 历史版本」恢复。
- 明确的保存状态：已保存 / 保存中 / 保存失败，以及存储配额紧张提示。

### 演示模式

- 相机沿镜头路径逐站飞行，时长、缓动、景深与取景边距取自每个 `PathStep`；目标可以是框架、对象或自由区域。
- 对数空间缩放 + 中段 `dip` 拉远，形成“飞越画布”的空间感；景深按真实时间展开，不会被 `glide` 等缓动压缩到开头几帧。
- 页面框架渲染为卡片；取景框与对象/区域目标在演示中完全隐形，只作为镜头目标。
- 检查器提供“试飞这一站”和“从这一站播放”，编辑器的预览条可 scrub 任意站点。
- 每个站点可写演讲者备注，按 `N` 显示或隐藏；备注不会出现在观众舞台。
- 支持 `prefers-reduced-motion`，自动降级为瞬时切换。
- 键盘导航、全屏、进度条、顶部水印与快捷键提示。
- `O` 打开全站概览，点击任意站点飞过去。
- 演示结束页、重新播放、回到编辑器。
- 空路径自动回退到框架顺序；无框架时给出明确空状态。

### 工程基础

- npm workspaces monorepo，领域模型与 UI 严格分层。
- `packages/core` 不依赖 React，可独立测试与复用。
- Zod 校验 + 数据规范化 + 版本迁移入口。
- TypeScript 严格模式、99 个 core 单元测试、13 个 Playwright 浏览器用例、生产构建通过。
- GitHub Actions 在干净环境执行 typecheck、test、build 与浏览器冒烟。
- 500 对象纯操作性能基线，覆盖对齐、分布、层级调整与吸附计算。

---

## 2. 快速开始

### 环境要求

- Node.js **>= 20.19.0**（见 `package.json` 的 `engines`）
- npm（随 Node 安装）

### 安装与启动

```bash
npm install
npm run dev
```

打开终端中 Vite 输出的地址（默认 `http://localhost:5173`）。首次访问会自动创建一个示例项目。

### Windows 快速脚本

项目根目录提供可直接双击的脚本，脚本名即用途：

| 脚本 | 用途 |
| --- | --- |
| `启动开发服务器.cmd` | 启动开发服务器 `http://127.0.0.1:5173`，自动打开浏览器 |
| `关闭开发服务器.cmd` | 关闭 5173 端口上的本项目开发服务器 |
| `启动生产预览.cmd` | 启动生产预览 `http://127.0.0.1:4173`，自动打开浏览器 |
| `关闭生产预览.cmd` | 关闭 4173 端口上的本项目生产预览 |
| `关闭全部服务.cmd` | 同时关闭开发服务器和生产预览 |

说明：

- 首次启动若缺少 `node_modules`，会自动执行 `npm ci`。
- 生产预览使用现有 `apps/web/dist`；构建缺失时会自动执行 `npm run build`，代码改动后请先手动重新构建。
- 启动日志和 PID 保存在 `.run/`，该目录不会提交到 Git。
- 关闭脚本只结束本项目的进程；端口被其他程序占用时会提示并跳过。

### 常用命令

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 启动 Web 开发服务器 |
| `npm run build` | 先做类型检查，再构建生产包到 `apps/web/dist` |
| `npm run preview` | 预览生产构建 |
| `npm run typecheck` | 检查 core 与 web 两个 workspace |
| `npm run test` | 运行 core 的 Vitest 单元测试（含 500 对象性能基线） |
| `npm run test:watch` | 监听模式运行 core 测试 |
| `npm run test:e2e` | 构建并以本机 Chrome 运行 Playwright 冒烟 |
| `npm run test:e2e:ui` | 打开 Playwright UI 调试浏览器用例 |

CI 或本机没有 Chrome 时：本机 e2e 默认使用已安装的 Google Chrome；CI 使用 Playwright Chromium。新环境首次运行 CI 前执行：

```bash
npx playwright install --with-deps chromium
```

指定端口时，把参数传给 workspace 脚本：

```bash
npm run dev -w @jiemu/web -- --port 5174
```

### 技术栈

- React 19 + React Router 7
- TypeScript 5.9（strict）
- Vite 7.3.8
- Zustand 5
- Zod 4
- lucide-react
- Vitest 4
- Playwright 1.65

> 根 `package.json` 使用 `overrides` 固定 Vite 7.3.8。升级 Vite 前请先验证 Windows 下 Rolldown/原生绑定是否可用。

---

## 3. 项目结构

```text
jiemu/
├─ .github/
│  └─ workflows/ci.yml          # typecheck / test / build / Playwright
├─ user-data/                    # 个人导出与素材，Git 忽略（仅 README/.gitkeep 跟踪）
├─ apps/
│  └─ web/                       # React 单页应用
│     ├─ public/favicon.svg
│     └─ src/
│        ├─ components/          # 品牌、场景渲染、通用 UI
│        ├─ features/
│        │  ├─ home/             # 首页与项目工作台
│        │  ├─ editor/           # 画布、镜头/图层、Inspector、快捷键
│        │  └─ presenter/        # 演示舞台、相机补间、控制条
│        ├─ lib/                 # 相机样式、颜色、DOM、格式化
│        ├─ services/            # IndexedDB 仓储、快照、文件导入导出、图片处理
│        ├─ store/               # 编辑器状态与 UI 状态
│        ├─ styles/              # tokens / base / ui / 页面样式
│        ├─ App.tsx
│        └─ main.tsx
├─ packages/
│  └─ core/                      # 无 React 依赖的领域内核
│     └─ src/
│        ├─ model/               # schema / factories / operations / arrange / snap / validate
│        ├─ __tests__/           # 相机、几何、操作、排列、校验、性能
│        ├─ camera.ts
│        ├─ easing.ts
│        ├─ geometry.ts
│        ├─ ids.ts
│        ├─ presentation.ts
│        └─ index.ts
├─ tests/
│  └─ e2e/
│     └─ editor.spec.ts          # 多选、对齐、图层、文本、图片焦点
├─ docs/                         # 架构、数据模型、路线图、设计系统…
├─ playwright.config.ts
├─ package.json
└─ tsconfig.base.json
```

完整文件树与职责说明见 [docs/PROJECT_TREE.md](docs/PROJECT_TREE.md)。

---

## 4. 使用方式

### 创建与保存

1. 在首页点击“新建演示”或“开始创作”。
2. 新项目自带一个起始框架，可直接开始添加内容。
3. 所有修改在 700 ms 后自动保存到当前浏览器的 IndexedDB。
4. 需要带走项目时，打开卡片菜单或编辑器“文件”菜单导出 `.jiemu.json`。
5. 需要回退时，打开“文件 → 历史版本”，恢复最近 10 个本地快照之一。

> 本地优先意味着：**清除浏览器站点数据会删除项目**。重要演示请导出到 `user-data/` 或你自己的备份位置。

### 键盘快捷键

**编辑器**

| 快捷键 | 动作 |
| --- | --- |
| `V` / `H` | 选择工具 / 抓手工具 |
| `T` | 添加文本 |
| `R` | 添加形状 |
| `F` | 圈选取景框 |
| `Shift + F` | 添加页面框架 |
| `C` | 用所选内容创建取景框 |
| `P` | 开始演示 |
| `?` | 打开快捷键帮助 |
| `Ctrl/Cmd + S` | 立即保存 |
| `Ctrl/Cmd + Z` | 撤销 |
| `Ctrl/Cmd + Shift + Z` / `Ctrl + Y` | 重做 |
| `Ctrl/Cmd + D` | 复制当前选择 |
| `Ctrl/Cmd + A` | 全选当前页对象 |
| `Delete` / `Backspace` | 删除当前选择 |
| `0` | 适应全部内容 |
| `1` | 100% 实际大小 |
| `+` / `-` | 放大 / 缩小 |
| `方向键` | 微调 1 px；按住 `Shift` 为 10 px；多选时批量移动 |
| `Shift + 点击` | 追加或移除选择 |
| `Alt + 拖动` | 临时关闭智能参考线吸附 |
| `Esc` | 退出取景工具 / 退出文本编辑 / 取消选择 |

**演示**

| 快捷键 | 动作 |
| --- | --- |
| `→` / `Space` / `PageDown` | 下一站 |
| `←` / `PageUp` | 上一站 |
| `Home` / `End` | 第一站 / 最后一站 |
| `O` | 打开或关闭概览 |
| `F` | 进入或退出全屏 |
| `Esc` | 关闭概览，或退出演示 |

---

## 5. 数据与存储

当前版本没有后端。所有项目保存在浏览器 IndexedDB（数据库 `jiemu.local`）：

| Store | 内容 |
| --- | --- |
| `projects` | 完整项目文档，记录结构 `{ id, project, updatedAt }` |
| `snapshots` | 本地历史版本，按 `projectId` 建立索引，每个项目最多 10 个 |
| `meta` | 迁移与播种标记 |

旧版 `jiemu.*` / `awes.*` 的 localStorage 数据会在首次打开时一次性迁移到 IndexedDB。只有项目成功写入后才会移除旧键；迁移失败时保留原始数据，已有项目不会因为存储升级丢失。

快照策略：每次保存时，如果距上一个快照超过 60 秒，就保留当前版本；恢复历史版本前会强制保存当前版本，因此误操作也能找回。快照只存在当前浏览器，不会随 `.jiemu.json` 导出。

本地用户数据目录：

- `user-data/`：导出的 `.jiemu.json`、图片素材和备份的约定目录，除 `README.md` 与 `.gitkeep` 占位文件外全部被 Git 忽略。
- 任意 `*.jiemu.json` 都不会被提交；重要项目请自行导出并备份到仓库外。

项目文件格式（节选）：

```json
{
  "version": 2,
  "id": "doc_xxx",
  "title": "产品发布",
  "canvas": { "background": "#eae2d4" },
  "frames": [],
  "objects": [],
  "path": [
    {
      "id": "step_xxx",
      "target": { "type": "object", "objectId": "obj_xxx" },
      "duration": 1100,
      "easing": "smooth",
      "dip": 0.22,
      "padding": 0.14,
      "notes": "停顿两秒，再进入结论。"
    }
  ],
  "settings": {
    "accent": "#ff6b45",
    "defaultTransition": { "duration": 1100, "easing": "smooth", "dip": 0.22 },
    "showGrid": true
  }
}
```

导入 v1 文件时会自动把 `path[].frameId` 迁移为 `target`，路径顺序、时长、缓动和景深保持不变。完整字段、坐标约定与不变量见 [docs/DATA_MODEL.md](docs/DATA_MODEL.md)。

---

## 6. 测试与质量

```bash
npm run typecheck
npm run test
npm run test:e2e
npm run build
```

当前基线（2026-12-08）：

- `@jiemu/core` 99 个单元测试全部通过（相机、几何、操作、排列、等间距吸附、框架裁剪默认值、路径目标/迁移、脑图树/布局、校验与 500 对象性能）。
- 13 个 Playwright 浏览器用例通过：多选/对齐/图层/框选，文本列表/内边距/自动高度/图片焦点，旧存储迁移到 IndexedDB，历史快照恢复，演示/返回工作台/浏览器后退前保存，首页菜单与 tooltip 浮层，图表元素标签/箭头，框架裁剪/间距输入/小地图导航，1100 px 窄屏无横向溢出，取景框演示，对象入路径/编辑器预览/演讲者备注，以及脑图创建/编辑/拖拽/颜色/备注/方向/演示/持久化。
- core 与 web 类型检查通过，Vite 生产构建通过。
- 500 对象 core 纯操作基准：对齐 < 1 ms、分布约 14 ms、层级调整 < 1 ms、100 次吸附约 22 ms（Windows 11 / Node 24 / Vitest 4）。
- GitHub Actions 在 Linux 上从 `npm ci` 开始执行完整校验；浏览器帧率仍为手工验证项。
- 已用真实浏览器冒烟验证：首页 → 新建项目 → 自动保存 → 刷新持久化 → 历史快照恢复 → 立即演示/返回工作台 → 导出/导入无回归。

---

## 7. 已知边界

- **桌面优先**：编辑器针对 ≥ 1024 px 宽度优化，1024–1180 px 已做面板与 HUD 收窄；更窄的移动端目前只保证首页和演示的基本可用。
- **本地单机**：没有账号、云同步、协作或评论；版本历史仅限当前浏览器最近 10 个自动快照。
- **存储有限**：IndexedDB 受浏览器配额限制，图片仍以 Data URL 存储，适合轻量演示，不适合大量高清素材；空间紧张时会出现配额提示。
- **多选边界**：当前多选不混合框架与对象；框架与对象需分别选择。
- **导出格式**：当前只有 `.jiemu.json`，导入兼容旧 `.awes.json`；尚未支持 PDF、PPTX 或视频。
- **字体**：使用系统字体回退；尚未内置品牌字体或字体上传。
- **富文本**：文本对象是整段样式，项目符号/编号按行渲染；尚未支持局部加粗、颜色或链接。
- **性能证据**：已有 500 对象 core 纯操作基准；浏览器 30 fps 目标仍需在目标设备上手工记录。
- **对比度**：主按钮白字在珊瑚色上的对比度约 3:1，尚未达到普通字号 AA。

这些边界与后续排期见 [docs/ROADMAP.md](docs/ROADMAP.md)。

---

## 8. 文档

| 文档 | 内容 |
| --- | --- |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | 分层架构、渲染与交互管线、状态管理、关键权衡 |
| [DATA_MODEL.md](docs/DATA_MODEL.md) | 项目 JSON、实体字段、坐标系统、校验与迁移 |
| [ROADMAP.md](docs/ROADMAP.md) | 从 v0.1 到 v1.0 的阶段计划、交付状态、性能基线与风险 |
| [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | 品牌、色彩、字体、间距、动效与页面规范 |
| [PROJECT_TREE.md](docs/PROJECT_TREE.md) | 完整项目树、文件职责、命名约定 |
| [BACKEND_PLAN.md](docs/BACKEND_PLAN.md) | 云端化、账号、协作、存储与导出服务方案 |
| [DECISIONS.md](docs/DECISIONS.md) | 已做出的关键技术决策（ADR 摘要） |

---

## 9. 产品原则

1. **空间优先**：先决定内容在画布上的位置，再决定镜头如何经过它。
2. **镜头即叙事**：转场不是装饰，时长、缓动和景深都服务于表达。
3. **本地优先**：没有网络、没有账号，也能完整创作和演示。
4. **渐进增强**：先保证内容清晰可读，再叠加动效与空间感。
5. **可逆编辑**：每一次修改都可以撤销，自动保存不应让人焦虑。

---

## 10. 许可证

本项目采用 [Functional Source License 1.1, ALv2 Future License](https://fsl.software/)（SPDX：`FSL-1.1-ALv2`）。

- 可用于内部使用、非商业教育、非商业研究，以及为授权用户提供专业服务。
- 不得将本项目用于与解幕构成竞争的商业产品或服务。
- 每个版本在发布满两年后自动转为 Apache License 2.0。

完整条款见 [LICENSE](LICENSE)。

---

© 2026 解幕 Jiemu · 本地优先 · 无需账号

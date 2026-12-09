# 数据模型

> 状态：v0.3 / `version: 2`
> 事实来源：`packages/core/src/model/schema.ts`  
> 校验入口：`packages/core/src/model/validate.ts`

---

## 1. 总览

一个解幕项目就是一份自包含的 JSON 文档。它包含：

```text
Project
├─ canvas     画布背景
├─ frames[]   框架（取景框）
├─ objects[]  场景对象（文本 / 形状 / 图片 / 脑图）
├─ path[]     镜头路径（有序站点）
└─ settings   主题与默认转场
```

所有实体都有稳定的字符串 id，id 在项目内唯一。对象与框架是**多对一引用**，路径与取景目标是**有序引用**，均不是嵌套结构。

```ts
interface Project {
  version: 2;
  id: string;
  title: string;
  createdAt: string;   // ISO 8601
  updatedAt: string;   // ISO 8601
  canvas: CanvasSettings;
  frames: Frame[];
  objects: SceneObject[];
  path: PathStep[];
  settings: ProjectSettings;
}
```

---

## 2. 实体

### 2.1 Project

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| `version` | `2` | 字面量 | 数据结构版本；导入时接受 v1 并自动迁移 |
| `id` | string | 1–100 字符 | 文档 id，前缀 `doc_` |
| `title` | string | ≤ 160 字符 | 空标题会被规范化为“未命名演示” |
| `createdAt` | string | ISO 时间 | 创建时间 |
| `updatedAt` | string | ISO 时间 | 最近修改时间；每次纯操作与保存都会刷新 |
| `canvas` | object | — | 画布设置 |
| `frames` | Frame[] | ≤ 1000 | 框架集合 |
| `objects` | SceneObject[] | ≤ 10000 | 对象集合 |
| `path` | PathStep[] | ≤ 1000 | 演示顺序 |
| `settings` | object | — | 主题与默认转场 |

### 2.2 CanvasSettings

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `background` | string | 画布底色，默认 `#ece5d8` |

画布本身是无限的，没有宽高；背景色只用于编辑器舞台与演示舞台。

### 2.3 Frame

框架是画布上的“取景框”，不是对象的父容器。它决定演示时镜头对准的矩形区域。

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `id` | string | `frame_*` | 唯一 id |
| `name` | string | `新框架` / `新取景框` | 显示在路径面板与画布标签 |
| `mode` | `'page' \| 'camera'` | `'page'` | 页面框架或注意力取景框 |
| `x`, `y` | number | `0` | 世界坐标左上角 |
| `width`, `height` | number | `1440 × 810` / `960 × 540` | 世界单位尺寸，最小 1 |
| `background` | string | `#fffdf8` / `transparent` | 页面底色；取景框不渲染 |
| `borderColor` | string | `#e3dacb` / 强调色 | 边框颜色 |
| `borderWidth` | number | `1` / `1.5` | 0–40 |
| `radius` | number | `24` / `12` | 0–400 |
| `shadow` | boolean | `true` / `false` | 页面是否显示投影 |
| `clipContent` | boolean | `false` | 页面框架是否裁剪超出内容；仅影响渲染，不改变坐标与归属 |

两种框架共享同一套矩形与路径模型：

- **页面框架（`page`）** 承载内容，以自己的底色、边框和投影出现在画布与演示中。对象通过 `frameId` 归属页面。
- **取景框（`camera`）** 只表达注意力。它可以在画布上任意圈选、任意比例，不需要包住完整页面；编辑时显示虚线，演示时不绘制底色、边框或投影，只把镜头对准该矩形。它的入镜内容按几何重叠计算，不改变对象归属。

旧项目没有 `mode` 字段时由 schema 自动补为 `page`；没有 `clipContent` 时补为 `false`。示例项目中的页面尺寸为 1600×900、1200×760、1500×900 等，用来验证不同镜头比例。

### 2.4 SceneObject 公共字段

```ts
interface ObjectBase {
  id: string;              // obj_*
  name: string;            // 1–120 字符
  frameId: string | null;  // 所属框架；null 表示自由对象
  x: number;               // 世界坐标
  y: number;
  width: number;           // ≥ 1
  height: number;          // ≥ 1
  opacity: number;         // 0–1
  locked: boolean;         // 锁定后不可拖动/缩放
  hidden: boolean;         // 隐藏后不参与渲染
}
```

- `frameId` 只是归属标记，**不参与坐标计算**。对象坐标始终是世界坐标。
- 数组中的顺序就是绘制顺序：索引越大越靠上。
- `opacity` 作用在对象根节点，文本/形状/图片统一。
- `locked` 对象仍可被选中，但不能在画布上拖动或缩放。
- `hidden` 对象在编辑器、缩略图和演示中都不渲染，但仍保留在数据与图层面板中。

### 2.5 TextObject

```ts
interface TextObject extends ObjectBase {
  type: 'text';
  text: string;            // ≤ 20000 字符
  style: TextStyle;
}
```

`TextStyle`：

| 字段 | 类型 | 默认值 | 约束 |
| --- | --- | --- | --- |
| `fontFamily` | `sans \| serif \| mono` | `sans` | 映射到 CSS 变量 |
| `fontSize` | number | `48` | 6–600（世界单位） |
| `fontWeight` | `300 \| 400 \| 500 \| 600 \| 700 \| 800` | `600` | — |
| `lineHeight` | number | `1.2` | 0.6–3 |
| `letterSpacing` | number | `0` | -20–80 |
| `color` | string | `#1b1712` | 任意 CSS 颜色字符串 |
| `align` | `left \| center \| right` | `left` | 水平对齐 |
| `verticalAlign` | `top \| middle \| bottom` | `top` | 垂直对齐 |
| `italic` | boolean | `false` | — |
| `padding` | number | `0` | 0–200（世界单位） |
| `listStyle` | `none \| bullet \| number` | `none` | 按行渲染项目符号或编号 |
| `autoHeight` | boolean | `false` | 编辑器中按内容自动调整文本框高度 |

文本使用 `white-space: pre-wrap` 与 `overflow-wrap: break-word`，换行符会被保留。`listStyle` 不修改原始 `text`，只在渲染层按换行拆行并添加标记；进入画布内编辑时显示原文。`autoHeight` 只在编辑器中测量 `.scene-text__content` 的 `scrollHeight`，并把 `padding * 2` 计入高度；保存后的 `height` 仍是普通数值，演示与缩略图不重新测量。

> 新建文本时默认内容为“输入文本”。在编辑器中创建后会聚焦并全选，输入即替换；已有文本在选中后按 `Enter` 进入编辑，或 `Alt` + 双击文本进入编辑。直接双击对象会把它加入镜头路径。

### 2.6 ShapeObject

```ts
interface ShapeObject extends ObjectBase {
  type: 'shape';
  shape:
    | 'rect' | 'ellipse' | 'diamond' | 'pill' | 'hexagon'
    | 'cylinder' | 'note' | 'cloud' | 'document' | 'actor' | 'arrow';
  direction: 'right' | 'left' | 'up' | 'down'; // 仅箭头使用，其他形状忽略
  label: string;                                // ≤ 2,000，空字符串表示不显示
  labelStyle: ShapeLabelStyle;
  style: ShapeStyle;
}
```

`ShapeStyle`：

| 字段 | 默认值 | 约束 | 说明 |
| --- | --- | --- | --- |
| `fill` | `#ff6b45` | 颜色字符串 | 填充 |
| `stroke` | `transparent` | 颜色字符串 | 描边 |
| `strokeWidth` | `0` | 0–40 | 0 表示无描边 |
| `radius` | `18` | 0–400 | 矩形使用；胶囊固定按半高圆角渲染；其他形状忽略 |

`ShapeLabelStyle`：

| 字段 | 默认值 | 约束 | 说明 |
| --- | --- | --- | --- |
| `color` | `#1b1712` | 颜色字符串 | 标签颜色 |
| `fontSize` | `28` | 6–300 | 标签字号 |
| `fontWeight` | `600` | 300–800 | 标签字重 |
| `align` | `center` | `left` / `center` / `right` | 水平对齐 |
| `padding` | `24` | 0–200 | 标签与形状边缘的内边距 |

形状与标签统一用 SVG 路径渲染，编辑器画布、缩略图和形状库共享 `shapeGeometry.ts` 的几何结果。椭圆按 50% 圆角处理；胶囊的圆角取高度一半；角色标签固定在图形底部，其余形状标签默认垂直居中。旧项目缺少 `direction`、`label`、`labelStyle` 时由 Zod 默认值补齐。

新增形状的默认尺寸、填充、描边和示例标签来自 `SHAPE_PRESETS`，创建时可直接使用，也可在 Inspector 中继续覆盖。

### 2.7 ImageObject

```ts
interface ImageObject extends ObjectBase {
  type: 'image';
  src: string;             // Data URL，≤ 8,000,000 字符
  alt: string;             // ≤ 500 字符
  fit: 'cover' | 'contain';
  focusX: number;          // 0–1，默认 0.5
  focusY: number;          // 0–1，默认 0.5
  style: ImageStyle;
}
```

`ImageStyle`：`radius`、`borderColor`、`borderWidth`。

`focusX` / `focusY` 映射到 CSS `object-position` 的百分比。使用 `fit: 'cover'` 时，焦点决定裁掉画面的哪一侧；`contain` 时影响留白对齐。编辑器与演示使用精确的 `object-position`；首页缩略图为简化 SVG，按九宫格近似焦点。

图片在导入时会被压缩为 Data URL 并限制尺寸。图片会随项目 JSON 一起导出。

### 2.8 MindmapObject

脑图是一个内嵌树结构的场景对象，用于把大纲、流程和想法整理成可整体移动、可加入镜头路径的视觉对象。

```ts
interface MindmapNode {
  id: string;              // mm_*，仅在单张脑图内唯一
  parentId: string | null; // 根节点为 null
  text: string;            // ≤ 4,000 字符
  note: string;            // ≤ 4,000 字符，仅编辑者可见
  color: string;           // 分支颜色
  collapsed: boolean;      // 折叠后隐藏后代，但不删除数据
}

interface MindmapData {
  rootId: string;
  direction: 'both' | 'right';
  nodes: MindmapNode[];    // 1–1,000 个节点
}

interface MindmapObject extends ObjectBase {
  type: 'mindmap';
  map: MindmapData;
}
```

- `rootId` 必须指向 `nodes` 中的根节点；根节点 `parentId` 必须为 `null`。schema 同时拒绝重复节点 id、缺失父级、自引用和循环父子关系。
- 节点文本与备注上限均为 4,000 字符；对象名称仍遵循公共上限 120 字符。
- `direction: 'both'` 让一级分支交替向左右展开；`'right'` 全部向右展开。布局是 core 的纯函数 `layoutMindmap`，画布、演示、缩略图和全屏编辑器共用同一结果。
- 布局常量：画布内边距 `28`、列间距 `88`、兄弟子树间距 `18`；根节点字号 `17`、子节点字号 `13`，长文本自动换行。
- 脑图对象的宽高由内容自动计算，画布上不提供缩放手柄，Inspector 也不允许直接改宽高。编辑树以后，`reflowMindmapObject` 会保持根节点世界中心不变，并重新计算对象 `x/y/width/height`。
- `collapsed` 只影响布局与渲染；被折叠的后代仍保存在 `nodes` 中，展开后立即可见。
- 分支颜色应用到当前节点及其全部后代。拖拽节点可以改变父级，但不能把节点拖到自己的后代下。
- 从文本创建时，第一个非空行作为根主题，其余行作为一级分支，最多读取 200 行。
- 脑图作为普通对象参与选择、层级、复制、导入导出和 `object` 路径目标；演示与缩略图通过同一静态渲染器显示。
- 新增对象类型不提升项目版本：项目仍为 `version: 2`，旧文档无需迁移；导入脑图后会按布局重新计算几何尺寸。

### 2.9 PathStep

路径是演示顺序的唯一事实来源。同一目标在路径中最多出现一次。

```ts
type PathTarget =
  | { type: 'frame'; frameId: string }
  | { type: 'object'; objectId: string }
  | { type: 'rect'; x: number; y: number; width: number; height: number };

interface PathStep {
  id: string;        // step_*
  target: PathTarget;
  duration: number;  // 0–10000 ms
  easing: 'linear' | 'smooth' | 'glide' | 'dramatic';
  dip: number;       // 0–1.5，中段拉远强度
  padding: number;   // 0–0.45，取景目标四周的留白比例
  notes: string;     // ≤ 4,000 字符，演讲者备注
}
```

- `frame` 目标按框架矩形取景；`object` 目标按对象包围盒取景；`rect` 目标按画布上的任意矩形取景，不要求实体引用。
- `duration` 是飞到该站所需时间；`easing` 作用于相机进度；`dip` 在中段临时拉远，形成“飞越画布”的纵深感。
- `padding` 表示视口四周留白占短边的比例。新建站点的默认值：框架 `0.06`、对象 `0.14`、自由区域 `0.1`。
- `notes` 只用于演示者提示，不在观众舞台渲染；演示中按 `N` 显示或隐藏。
- 去重键：`frame:<id>`、`object:<id>`、`rect:x,y,w,h`。
- 路径顺序就是演示顺序。删除对象会移除引用它的 object 步骤；删除框架会移除 frame 步骤，以及该框架内对象对应的 object 步骤。
- 路径为空时，演示会回退为 `frames` 数组顺序；此时每站的 `stepIndex` 为 `-1`，`padding` 使用默认值。

### 2.10 ProjectSettings

```ts
interface ProjectSettings {
  accent: string;           // 主题强调色，默认 #ff6b45
  defaultTransition: Transition;
  showGrid: boolean;        // 编辑器点阵网格开关
}

interface Transition {
  duration: number;
  easing: EasingName;
  dip: number;
}
```

新建框架、复制框架、补默认路径时都会使用 `defaultTransition`。

---

## 3. 坐标系统

### 3.1 世界坐标

- 画布是二维无限平面，单位是无量纲的“世界单位”。
- 框架和对象共享同一个世界坐标空间。
- 框架 `(x, y, width, height)` 表示它在世界中的矩形。
- 对象 `(x, y, width, height)` 表示它在世界中的矩形。
- 对象在视觉上位于框架内，是因为创作者把它的世界坐标放在了框架矩形内；模型不强制裁剪或父子变换。`clipContent` 只是页面框架的渲染开关，命中测试、选择与图层面板仍使用完整世界矩形。

### 3.2 相机

```ts
interface Camera {
  x: number;    // 视口中心的世界坐标
  y: number;
  zoom: number; // 屏幕像素 / 世界单位
}
```

相机不持久化，只存在于运行时。编辑器与演示模式各自维护相机。

屏幕映射：

```text
screenX = (worldX - camera.x) * zoom + viewport.width / 2
screenY = (worldY - camera.y) * zoom + viewport.height / 2
```

缩放范围：`0.02 ~ 8`。

### 3.3 移动与缩放框架

- `patchFrame` 默认在修改 `x/y` 时同步移动所有 `frameId` 指向它的对象。
- 如果只是修改 `width/height`，不会移动子对象；对象保持自己的世界坐标。
- 对象可以在框架之间移动：修改 `frameId` 即可，坐标无需换算。
- 取景框没有 `frameId` 子对象，移动或缩放它只改变镜头注意力，不移动画布内容。
- `getFrameContents(project, frame)` 统一读取框架内容：页面按 `frameId` 归属，取景框按矩形重叠。

### 3.4 为什么示例使用局部坐标

`createSampleProject` 内部用“框架内局部坐标”书写内容，最后统一加上框架的 `x/y`，转换为世界坐标后存入项目。这样示例源码更易读，但**保存后的 JSON 永远是世界坐标**。

---

## 4. 不变量

以下规则由 schema、操作与规范化共同保证：

1. 文档内 `frame.id`、`object.id`、`pathStep.id` 各自唯一。
2. `path[].target` 中的 `frameId` / `objectId` 必须指向存在的实体；`rect` 目标的宽高 ≥ 1。同一目标最多出现一次。
3. 对象可以指向不存在的框架吗？**不允许长期存在**：导入时会被改为 `frameId: null`。
4. 框架宽高、对象宽高 ≥ 1。
5. `duration ≥ 0`，`zoom` 在合法范围内，透明度 0–1。
6. `locked` / `hidden` 默认 `false`；隐藏对象不参与渲染，但保留在数组中。
7. 文本 `padding` 在 0–200，`listStyle` 为 `none | bullet | number`；图片焦点在 0–1。
8. 脑图必须有存在的根节点，节点 id 在单张脑图内唯一，父子引用构成无环树；根节点不能有父级。
9. 有框架但没有路径时，导入/读取会补全默认路径。
10. `version` 必须是 2；导入时接受 1 或缺失版本，并在校验前迁移到 2。
11. 删除框架时，其对象和路径节点一起删除。
12. 删除对象时，只移除引用它的 object 路径步骤，不影响框架或其他路径步骤。
13. 脑图宽高由布局自动计算；导入和树编辑后会重排，不依赖存储的旧尺寸。
14. 每次修改都会刷新 `updatedAt`。

---

## 5. 校验与迁移流程

```text
JSON 字符串
   │ JSON.parse
   ▼
unknown
   │ 版本检查（1 / 2，缺失按 1）
   │ v1 路径步骤：frameId → { type: 'frame', frameId }
   ▼
projectSchema.safeParse（按 version: 2 校验）
   │ 失败 → ProjectValidationError（带前 4 条 issue）
   ▼
normalizeProject
   │ 唯一 id 检查
   │ 修复 frameId
   │ 清理失效/重复的路径目标
   │ 补全空路径
   │ 脑图按纯布局重排几何
   │ 修复空标题与时间
   ▼
Project（合法）
```

错误示例：

```text
项目数据无效：frames.0.width: Too small；path.1.target.width: Too small
```

版本策略：

- 当前 `version: 2`；`migrateProject` 接受 `1`、`2` 或缺失版本。
- v1 → v2 的迁移只改写路径步骤：`frameId` 变为 `{ type: 'frame', frameId }`，路径顺序、时长、缓动和景深保持不变；新增的 `padding` / `notes` 使用 schema 默认值。
- 修改已是 v2 的文档不会再次迁移，导出始终写 `version: 2`。
- 未来新增字段时，优先提供默认值并保持向后兼容。
- 不兼容变更必须再次提升版本号，并在 `migrateProject` 中写显式迁移函数。
- 未知版本直接拒绝，避免静默破坏数据。

---

## 6. 完整示例（节选）

```json
{
  "version": 2,
  "id": "doc_bad1b27b65c44c",
  "title": "解幕示例 · 产品发布",
  "createdAt": "2026-11-25T01:00:00.000Z",
  "updatedAt": "2026-11-25T01:10:00.000Z",
  "canvas": { "background": "#eae2d4" },
  "frames": [
    {
      "id": "frame_open",
      "name": "开场",
      "x": 0,
      "y": 0,
      "width": 1600,
      "height": 900,
      "background": "#fbf6ec",
      "borderColor": "#e7ddcc",
      "borderWidth": 1,
      "radius": 24,
      "shadow": true
    }
  ],
  "objects": [
    {
      "id": "obj_title",
      "type": "text",
      "name": "主标题",
      "frameId": "frame_open",
      "x": 104,
      "y": 148,
      "width": 1180,
      "height": 310,
      "opacity": 1,
      "locked": false,
      "hidden": false,
      "text": "让每一次表达，\n都有纵深。",
      "style": {
        "fontFamily": "serif",
        "fontSize": 108,
        "fontWeight": 700,
        "lineHeight": 1.07,
        "letterSpacing": -2,
        "color": "#19140f",
        "align": "left",
        "verticalAlign": "top",
        "italic": false,
        "padding": 0,
        "listStyle": "none",
        "autoHeight": false
      }
    },
    {
      "id": "obj_circle",
      "type": "shape",
      "name": "强调圆",
      "frameId": "frame_open",
      "x": 1210,
      "y": 470,
      "width": 250,
      "height": 250,
      "opacity": 0.95,
      "locked": false,
      "hidden": false,
      "shape": "ellipse",
      "style": {
        "fill": "#ff6b45",
        "stroke": "transparent",
        "strokeWidth": 0,
        "radius": 18
      }
    }
  ],
  "path": [
    {
      "id": "step_open",
      "target": { "type": "frame", "frameId": "frame_open" },
      "duration": 900,
      "easing": "smooth",
      "dip": 0.1,
      "padding": 0.06,
      "notes": "开场停顿两秒，再进入产品名。"
    },
    {
      "id": "step_highlight",
      "target": { "type": "object", "objectId": "obj_circle" },
      "duration": 1100,
      "easing": "glide",
      "dip": 0.22,
      "padding": 0.14,
      "notes": "强调增长曲线。"
    }
  ],
  "settings": {
    "accent": "#ff6b45",
    "defaultTransition": {
      "duration": 1100,
      "easing": "smooth",
      "dip": 0.22
    },
    "showGrid": true
  }
}
```

---

## 7. 本地存储布局

浏览器 IndexedDB 数据库：`jiemu.local`（version 1）。

| Store | Key / Index | 值 | 说明 |
| --- | --- | --- | --- |
| `projects` | keyPath `id` | `{ id, project, updatedAt }` | 完整项目文档 |
| `snapshots` | keyPath `id`，index `byProject(projectId)` | `{ id, projectId, createdAt, project }` | 自动历史版本，每项目最多 10 个 |
| `meta` | keyPath `key` | `{ key, value }` | 迁移与播种标记 |

`ProjectSummary` 由 `projects` 记录即时计算，不再单独维护索引：

```ts
interface ProjectSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  frameCount: number;
  objectCount: number;
  accent: string;
}
```

单个项目记录损坏时只跳过该项目，不影响其他项目。旧版 `jiemu.*` / `awes.*` localStorage 数据会在首次初始化时迁移；只有项目成功写入 IndexedDB 后才会删除旧键，失败时保留原始数据。

---

## 8. 文件格式

扩展名：`.jiemu.json`（导入兼容旧 `.awes.json`）  
MIME：`application/json`  
编码：UTF-8  
内容：`Project` 的格式化 JSON

导入流程会：

1. 校验 JSON 与 schema。
2. 规范化引用。
3. 用 `duplicateProject` 重建所有 id。
4. 标题追加“· 导入”。
5. 保存为新文档，不覆盖原项目。

---

## 9. 演化注意事项

添加字段时：

- 给 schema 默认值；Zod `.default()` 或在工厂里补齐。v0.2 的 `locked`、`hidden`、`padding`、`listStyle`、`autoHeight`、`focusX`、`focusY`、`clipContent` 都通过 schema 默认值兼容旧文档。
- 旧文档读取时通过 `projectSchema` 解析补齐默认值，再由 `normalizeProject` 修正引用与路径。
- 首页摘要若需要新字段，修改 `summarize` 即可；摘要不单独落盘。
- 图片类大字段不要放入 `meta` 或快照摘要。

添加对象类型时：

- 扩展 `sceneObjectSchema` 判别联合。
- 补 `SceneObjectVisual`、`ScenePreview`、Inspector。
- 检查复制、删除、层级、导出是否自动兼容。
- 若对象自带内部结构（如 `mindmap.map`），为它提供纯布局/校验函数，并在导入规范化时重算几何。

添加路径能力时：

- 保持 `path` 有序数组的简单语义。
- 需要分支/非线性叙事时，引入新的 `timeline` 结构并提升版本号，不要重载 `PathStep`。

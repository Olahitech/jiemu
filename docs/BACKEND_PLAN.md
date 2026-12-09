# 后端与云端化方案

> 状态：RFC / 尚未实现  
> 适用范围：v0.4 云端基础、v1.0 发布  
> 目标读者：全栈、后端、运维、安全、产品

---

## 1. 当前状态与目标

当前（v0.2 / P0）是**纯本地单页应用**：

- 项目、自动快照与元数据存在浏览器 IndexedDB（`jiemu.local`）。
- 图片以 Data URL 存在项目 JSON 中。
- 没有账号、云同步、分享或云端版本历史；本地仅保留最近 10 个自动快照。
- `projectRepository` 是唯一的持久化接缝，页面不直接操作存储。

云端阶段要解决五件事：

1. **账号**：用户可以登录，并在多设备间找回项目。
2. **可靠存储**：项目与图片不再受浏览器本地配额限制。
3. **分享**：只读链接可以在未登录浏览器打开。
4. **恢复**：误删、覆盖、冲突后可以回到历史版本。
5. **导出**：PDF/PNG 在服务端稳定生成，不依赖用户浏览器性能。

明确不在 v0.4 做：

- 实时共同编辑（只做技术验证）。
- 评论、通知、计费。
- PPTX/视频导出。
- 移动端编辑器。
- 白标/私有化部署。

---

## 2. 设计原则

1. **本地优先不变**：未登录仍能完整创作、演示、导出；云端是增强，不是前提。
2. **服务端保存快照，不保存“最后一次按键”**：客户端继续做 700 ms 防抖，服务端以完整文档 + revision 为事实。
3. **先乐观并发，后 CRDT**：单人跨设备用 `revision` 冲突检测；实时协作单独设计，不混入 v0.4。
4. **数据可带走**：任何云端项目都能导出 `.jiemu.json`；删除账号前提供导出。
5. **契约共享**：服务端复用 `packages/core` 的 Zod schema，避免前后端两套校验。
6. **托管优先**：早期用托管 Postgres/对象存储/队列，减少运维面；保留迁移到自托管的可能。
7. **默认安全**：分享令牌哈希、最小权限、输入限制、CSP、审计日志。
8. **可回滚**：功能开关、双写过渡、旧本地模式保留至少两个版本。

---

## 3. 目标架构

```text
┌──────────────────────────────────────────────────────────────────┐
│ Browser                                                          │
│  React SPA                                                       │
│  ├─ IndexedDB repository（离线/未登录）                             │
│  ├─ IndexedDB cache + outbox（已登录/离线）                        │
│  └─ fetch / WebSocket                                            │
└───────────────┬───────────────────────────────┬──────────────────┘
                │ HTTPS                          │ WSS（协作，后续）
                ▼                                ▼
┌──────────────────────────────┐   ┌───────────────────────────────┐
│ CDN / Edge                   │   │ Realtime Gateway              │
│ 静态资源、分享页缓存、图片     │   │ Yjs / Hocuspocus（v1.0 beta）  │
└───────────────┬──────────────┘   └───────────────┬───────────────┘
                │                                  │
                ▼                                  ▼
┌──────────────────────────────────────────────────────────────────┐
│ API（TypeScript / Node）                                          │
│  auth · projects · versions · share · assets · exports · comments │
│  Zod contract · authorization · rate limit · audit               │
└───────┬──────────────────┬──────────────────┬────────────────────┘
        │                  │                  │
        ▼                  ▼                  ▼
┌───────────────┐  ┌───────────────┐  ┌───────────────────────────┐
│ PostgreSQL    │  │ Redis         │  │ S3-compatible Storage      │
│ 元数据/快照    │  │ 队列/限流/缓存 │  │ 图片/导出文件              │
└───────────────┘  └───────┬───────┘  └───────────────────────────┘
                           │
                           ▼
                  ┌─────────────────────┐
                  │ Workers             │
                  │ 图片转码 · PDF 导出  │
                  │ 清理 · 邮件          │
                  └─────────────────────┘
```

关键边界：

- **API 不直接处理大文件**：图片走预签名直传对象存储；导出文件由 worker 写入对象存储，API 只发签名下载链接。
- **分享页读路径独立**：公开分享只读，不暴露编辑器 API；可加 CDN 缓存。
- **协作网关独立**：WebSocket 长连接不占用普通 API 的并发模型；后续可单独扩缩容。

---

## 4. 技术选型建议

以下为**建议**，不是已锁定的决策。选型时要优先考虑团队熟悉度、托管可用性和中国大陆/海外部署区域。

| 层 | 建议 | 理由 |
| --- | --- | --- |
| API | TypeScript + Fastify（或 Hono） | 与前端共享类型/Zod；轻量、可部署到多种平台 |
| 校验 | `packages/core` 的 Zod schema | 单一事实来源，导入与 API 共用 |
| 数据库 | PostgreSQL 16+ | JSONB、事务、索引、PITR、成熟托管 |
| ORM/查询 | Drizzle 或 Prisma | 迁移可审查；避免重型 ActiveRecord |
| 认证 | 托管/自托管 OIDC（Better Auth / Auth.js 一类） | 魔法链接、OAuth、会话管理 |
| 对象存储 | S3 兼容：Cloudflare R2 / 阿里云 OSS / MinIO | 预签名、CDN、生命周期、低成本 |
| 图片处理 | `sharp` worker | 转码、缩略图、EXIF 清理、限制像素 |
| 队列 | Redis + BullMQ | 导出、转码、邮件、清理；重试与延迟任务 |
| PDF 导出 | Playwright + 固定版本 Chromium | 复用真实 DOM 渲染，保真度高 |
| 实时协作 | Yjs + Hocuspocus（v1.0 beta） | CRDT、离线合并、生态成熟 |
| 部署 | Docker + Fly.io / Render / 阿里云 | 早期单区域；按需水平扩展 |
| 监控 | Sentry + OpenTelemetry + 托管日志 | 前端错误、API 追踪、指标 |
| CI/CD | GitHub Actions | typecheck/test/build、迁移检查、预览环境 |

建议目录（未来）：

```text
apps/
├─ web/                 # 现有 SPA
├─ api/                 # HTTP API
└─ worker/              # 图片/导出/清理
packages/
├─ core/                # 领域模型（前后端共享）
├─ contracts/           # API DTO、错误码（可选）
└─ config/              # 环境变量校验（可选）
```

---

## 5. 服务端数据模型

> 所有表使用 `created_at`、`updated_at`；软删除使用 `deleted_at`。id 使用 UUID 或 `doc_` 风格的稳定字符串。

### 5.1 账号与工作区

| 表 | 关键字段 | 说明 |
| --- | --- | --- |
| `users` | `id`, `email`, `name`, `avatar_url`, `email_verified_at` | 账号 |
| `sessions` | `id`, `user_id`, `token_hash`, `expires_at`, `ip`, `user_agent` | 服务端会话 |
| `workspaces` | `id`, `name`, `owner_id`, `plan` | 个人/团队空间 |
| `workspace_members` | `workspace_id`, `user_id`, `role` | `owner/editor/viewer` |
| `invitations` | `workspace_id`, `email`, `role`, `token_hash`, `expires_at` | 邀请 |

### 5.2 项目

| 表 | 关键字段 | 说明 |
| --- | --- | --- |
| `projects` | `id`, `workspace_id`, `title`, `owner_id`, `data jsonb`, `revision bigint`, `visibility`, `deleted_at` | 当前快照 |
| `project_versions` | `id`, `project_id`, `revision`, `data jsonb`, `created_by`, `reason` | 不可变历史 |
| `project_members` | `project_id`, `user_id`, `role` | 项目级共享（可选） |
| `project_collab_state` | `project_id`, `ydoc bytea`, `updated_at` | 协作状态（v1.0） |

约束：

- `projects.revision` 每次成功写入 +1；客户端用 `If-Match` 或 `baseRevision`。
- `projects.data` 必须通过共享 Zod 校验，大小上限建议 10 MB（不含资源）。
- `project_versions` 唯一 `(project_id, revision)`；至少保留 30 天。
- 列表查询只读 `title/updated_at/revision/visibility`，不读 `data`。
- 软删除后 30 天硬删除；期间可恢复。

### 5.3 资源

| 表 | 关键字段 | 说明 |
| --- | --- | --- |
| `assets` | `id`, `workspace_id`, `project_id`, `storage_key`, `sha256`, `mime`, `bytes`, `width`, `height`, `variants jsonb`, `status` | 图片元数据 |
| `asset_references` | `asset_id`, `project_id`, `object_id` | 引用关系（可选，便于清理） |

资源不直接存数据库；数据库只存对象存储 key 与元数据。

### 5.4 分享、评论、导出

| 表 | 关键字段 | 说明 |
| --- | --- | --- |
| `share_links` | `id`, `project_id`, `token_hash`, `role`, `password_hash`, `expires_at`, `revoked_at`, `created_by` | 分享令牌 |
| `comments` | `id`, `project_id`, `anchor jsonb`, `author_id`, `body`, `resolved_at` | 评论/标注 |
| `exports` | `id`, `project_id`, `format`, `status`, `storage_key`, `error`, `created_by`, `completed_at` | 导出任务 |
| `audit_logs` | `id`, `workspace_id`, `actor_id`, `action`, `target`, `metadata`, `created_at` | 安全审计 |

`anchor` 示例：

```json
{ "type": "object", "frameId": "frame_x", "objectId": "obj_y" }
```

### 5.5 索引建议

```sql
CREATE INDEX projects_workspace_updated
  ON projects (workspace_id, updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX project_versions_unique
  ON project_versions (project_id, revision);

CREATE INDEX share_links_token
  ON share_links (token_hash)
  WHERE revoked_at IS NULL;

CREATE INDEX assets_project
  ON assets (project_id, created_at DESC);

CREATE INDEX exports_status
  ON exports (status, created_at);
```

---

## 6. API 设计

### 6.1 约定

- 前缀：`/v1`。
- 认证：HttpOnly + Secure + SameSite=Lax 会话 Cookie；OAuth 回调后建立会话。
- 变更请求：`Content-Type: application/json`，CSRF 双提交令牌。
- 幂等：创建/导入/导出支持 `Idempotency-Key`，服务端保留 24 小时结果。
- 并发：项目写入使用 `If-Match: "<revision>"` 或 body `baseRevision`。
- 分页：cursor + limit，默认 20，最大 100。
- 错误：RFC 9457 Problem Details + 稳定 `code`，前端按 code 显示中文。
- 时间：ISO 8601 UTC。
- 请求 ID：`X-Request-Id` 贯穿日志。

错误示例：

```json
{
  "type": "https://jiemu.app/errors/revision-conflict",
  "title": "Revision conflict",
  "status": 409,
  "code": "REVISION_CONFLICT",
  "detail": "The project was updated on another device.",
  "instance": "/v1/projects/doc_x",
  "currentRevision": 42
}
```

### 6.2 认证

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/v1/auth/magic-link` | 发送登录邮件；速率限制 |
| `GET` | `/v1/auth/callback` | 验证魔法链接，建立会话 |
| `GET` | `/v1/auth/oauth/:provider` | OAuth 开始 |
| `GET` | `/v1/auth/oauth/:provider/callback` | OAuth 回调 |
| `POST` | `/v1/auth/logout` | 注销当前会话 |
| `GET` | `/v1/me` | 当前用户与工作区 |
| `DELETE` | `/v1/me` | 申请删除账号（30 天冷静期） |

### 6.3 项目

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/v1/projects` | 列表；按 `updated_at` 倒序 |
| `POST` | `/v1/projects` | 创建；支持从模板/导入 |
| `GET` | `/v1/projects/:id` | 读取快照 + `revision` + 当前角色 |
| `PUT` | `/v1/projects/:id` | 全量保存；`If-Match` 必填 |
| `POST` | `/v1/projects/:id/duplicate` | 复制为新项目 |
| `DELETE` | `/v1/projects/:id` | 软删除 |
| `POST` | `/v1/projects/:id/restore` | 从软删除恢复 |
| `GET` | `/v1/projects/:id/versions` | 版本列表（不含完整 data） |
| `GET` | `/v1/projects/:id/versions/:revision` | 读取指定版本 |
| `POST` | `/v1/projects/:id/versions/:revision/restore` | 恢复为新 revision |

保存请求示例：

```http
PUT /v1/projects/doc_x
If-Match: "41"
Content-Type: application/json

{ "project": { "version": 2, "id": "doc_x", "...": "..." } }
```

成功：

```json
{ "revision": 42, "updatedAt": "2027-02-26T10:00:00.000Z" }
```

### 6.4 资源

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/v1/assets/presign` | 申请上传；返回 assetId、URL、headers、过期时间 |
| `POST` | `/v1/assets/:id/complete` | 确认上传；触发转码 |
| `GET` | `/v1/assets/:id` | 获取变体 URL 与元数据 |
| `DELETE` | `/v1/assets/:id` | 软删除；无引用后清理 |

上传流程：

```text
1. 客户端校验类型/大小/像素
2. POST /assets/presign  { filename, mime, bytes, width, height, projectId }
3. 直接 PUT 到对象存储（带服务端返回的 headers）
4. POST /assets/:id/complete
5. Worker 校验 magic bytes、清理 EXIF、生成 320/1600/original 变体
6. 客户端轮询或收到 asset.ready 后替换临时预览
```

### 6.5 分享

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/v1/projects/:id/share-links` | 创建；返回一次性明文 token |
| `GET` | `/v1/projects/:id/share-links` | 列出（不返回明文 token） |
| `DELETE` | `/v1/share-links/:id` | 立即撤销 |
| `GET` | `/v1/share/:token` | 公开读取只读快照 |
| `POST` | `/v1/share/:token/unlock` | 密码校验，换短时会话 |

公开分享页路由建议：`/s/:token`，由 SPA 渲染只读演示，不进入编辑器。

### 6.6 导出与评论

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `POST` | `/v1/projects/:id/exports` | `{ format: 'pdf' / 'png' }`，返回任务 |
| `GET` | `/v1/exports/:id` | 状态、进度、签名下载 URL |
| `GET` | `/v1/projects/:id/comments` | 评论列表（v1.0） |
| `POST` | `/v1/projects/:id/comments` | 新建评论 |
| `PATCH` | `/v1/comments/:id` | 解决/编辑 |
| `WS` | `/v1/projects/:id/collab` | 实时协作（v1.0 beta） |

---

## 7. 同步与冲突

### 7.1 单人跨设备（v0.4）

采用**服务端快照 + 乐观并发**：

```text
客户端编辑
  → 700 ms 防抖
  → 若已有请求在飞，排队“最新快照”
  → PUT baseRevision = 上次成功 revision
  → 200：更新本地 revision
  → 409：暂停自动保存，拉取最新版本
        ├─ 本地无未保存改动：直接用云端
        ├─ 有改动：展示冲突面板
        │   ├─ 保留我的（强制新 revision，需确认）
        │   ├─ 使用云端（丢弃本地草稿，可先导出）
        │   └─ 导出我的草稿
        └─ 不做静默字段级合并
```

为什么不在 v0.4 做自动合并：

- 项目是数组 + 引用的文档，字段级合并容易产生“对象重复/路径错乱”。
- 先保证不丢数据、可解释、可恢复；自动合并留给 CRDT。
- 冲突面板必须显示“最后修改设备/时间”，让用户能判断。

离线：

- 每个项目在 IndexedDB 保存：`project`、`baseRevision`、`dirty`、`updatedAt`、`pendingAssets`。
- 只保留每个项目的**最新快照**，不为每次按键排队，避免回放风暴。
- 重连后按项目串行上传；失败指数退避；用户可手动重试。
- 多标签页用 `BroadcastChannel` 或 `navigator.locks` 选主，避免两个标签同时保存。
- 关闭页面前尽力写 IndexedDB；不承诺网络请求一定完成。

### 7.2 实时协作（v1.0 beta）

建议使用 Yjs/Hocuspocus，但必须先解决**数组模型与 CRDT 的映射**：

| 当前模型 | 协作模型建议 |
| --- | --- |
| `frames: Frame[]` | `Y.Map<id, Frame>` + `Y.Array<frameId>` 维护顺序 |
| `objects: SceneObject[]` | `Y.Map<id, SceneObject>` + `Y.Array<objectId>` 维护层级 |
| `path: PathStep[]` | `Y.Array<stepId>` + `Y.Map<id, PathStep>` |
| 文档设置 | `Y.Map` 标量字段 |

原则：

- 实体按 id 存储，避免数组索引位移导致误合并。
- 顺序使用独立有序列表；拖拽排序用 move 操作，不重建整个数组。
- `Project` 仍是对外投影：编辑器读 `Project`，协作层负责 `Y.Doc → Project`。
- 服务端每 30 s 或每 200 次更新持久化一次快照；关闭连接时再持久化。
- Awareness 只存光标/选择/在线状态，不持久化。
- 撤销/重做按用户作用域，不能撤销别人的操作。
- 权限在 WebSocket 握手时校验；只读用户不能发送更新。
- 冲突不再弹窗；但“删除对象同时别人编辑”需要有明确的 tombstone 语义。

**风险控制：**

- v0.4 先做 spike：把示例项目映射到 Y.Doc，验证 2 个客户端同时移动对象、删除框架、调整路径。
- 如果映射成本过高，v1.0 只开放“评论 + 在线状态 + 邀请”，实时共同编辑顺延到 v1.1。
- 不把协作状态作为唯一副本；定期快照 + 导出始终可用。

### 7.3 本地项目迁移

```text
用户登录
  → 列出本地 IndexedDB 项目
  → 用户勾选/全选
  → 逐个：
      1. 读取并校验
      2. 生成迁移 id（保留原 id 作为 sourceId）
      3. 上传图片资产（如有）
      4. 创建云项目（Idempotency-Key = hash(project.id + updatedAt)）
      5. 成功后标记 local.migrated = true，保留本地副本 30 天
  → 失败：记录原因，允许重试；不删除本地
```

要求：

- 幂等：重复执行不产生重复项目。
- 可恢复：任何一步失败都不丢本地数据。
- 可核对：迁移后比较对象数、框架数、路径数、资源哈希。
- 可退出：用户可以选择“仅使用本地”，不强制登录。

---

## 8. 资源与图片

### 8.1 限制建议

| 项 | 限制 |
| --- | --- |
| 单张原图 | 10 MB |
| 单项目资源 | 500 MB（付费可提高） |
| 单图像素 | ≤ 40 MP |
| 允许格式 | JPEG、PNG、WebP、AVIF；SVG 需清洗或拒绝 |
| 变体 | thumb 320、display 1600、original |
| 处理 | 自动旋转、EXIF 清理、色彩空间转换、去重 |

### 8.2 安全

- 校验 **magic bytes**，不只信 `Content-Type` 和扩展名。
- 限制解码像素，防止 decompression bomb。
- SVG 可能包含脚本/外链；云端默认**拒绝 SVG**，或使用严格白名单清洗后栅格化。
- 图片 URL 使用签名 + 短过期；公开分享页可用 CDN 公开只读 URL。
- 上传后先进入 `pending`，转码成功才可被项目引用；失败给出明确错误。
- 孤儿资源由定时任务清理：无引用且超过 24 小时。

### 8.3 从 Data URL 迁移

- 识别 `src` 以 `data:image/` 开头的对象。
- 解码 → 校验 → 上传 → 替换为 `asset:<id>` 或 URL。
- 迁移期间保留原 Data URL 作为回退；成功后写回新引用。
- 导出 `.jiemu.json` 时，云端项目可选择“内嵌资源”或“引用资源”；为保证可移植，默认内嵌小图，超过阈值时提示。

---

## 9. 导出服务

### 9.1 PDF / PNG

```text
POST /exports
  → 入队（BullMQ）
  → Worker 启动固定版本 Chromium
  → 打开受控的只读渲染页
  → 等待字体、图片、布局稳定
  → 逐站截图/打印
  → 合并 PDF / 打包 PNG
  → 上传对象存储
  → 更新 exports.status = ready
  → 客户端轮询/SSE 获取签名 URL
```

要求：

- 每个路径步骤一页；页面比例取框架比例，默认 16:9。
- 文本尽量保持矢量/可选中；图片按目标分辨率渲染。
- 固定 Chromium 与字体版本；升级时跑黄金截图对比。
- 单任务超时 5 分钟；失败重试 2 次；错误信息可读。
- 导出文件保留 7 天，之后自动清理。
- 大项目限制：最多 200 站、单页 8000 万像素，超出时提示分批导出。

### 9.2 后续格式

| 格式 | 计划 | 说明 |
| --- | --- | --- |
| PPTX | v1.x | 文本/形状可编辑；需要独立的布局映射，不复用 PDF 管线 |
| MP4 | v1.x | 逐帧捕获 + ffmpeg；成本高，按需付费 |
| 讲义 | v1.0 | 缩略图 + 备注，PDF 子格式 |
| 图片包 | v0.3 | 已有 PNG 导出，云端做打包 |

---

## 10. 分享与权限

### 10.1 角色

| 角色 | 查看 | 演示 | 编辑 | 管理分享 | 删除 |
| --- | --- | --- | --- | --- | --- |
| `viewer` | ✓ | ✓ | — | — | — |
| `commenter` | ✓ | ✓ | 评论 | — | — |
| `editor` | ✓ | ✓ | ✓ | — | — |
| `owner` | ✓ | ✓ | ✓ | ✓ | ✓ |

### 10.2 分享链接

- 令牌：32 字节随机，base64url；数据库只存 SHA-256 哈希。
- 可选密码：Argon2id 哈希；解锁后发短时 HttpOnly Cookie。
- 可选过期：1 天 / 7 天 / 30 天 / 永久（付费）。
- 撤销立即生效；CDN 分享页缓存 TTL ≤ 60 s，撤销时主动 purge。
- 分享页 `noindex, nofollow`；不暴露 owner 邮箱、内部 id。
- 访问日志只记录聚合指标，不记录 IP 与个人行为（除非用户开启分析并同意）。
- 公开分享默认只读；需要登录才能评论/编辑。

### 10.3 授权检查

每次请求检查：

1. 会话有效？
2. 用户是否属于项目所在 workspace？
3. 角色是否允许该动作？
4. 项目是否已删除/冻结？
5. 分享链接是否过期/撤销/密码已验证？

建议在 API 层做统一 `authorize(projectId, action)`，数据库层用约束/RLS 做纵深防御。

---

## 11. 安全与合规

### 11.1 威胁与措施

| 威胁 | 措施 |
| --- | --- |
| 会话劫持 | HttpOnly/Secure/SameSite Cookie；短会话 + 轮换；异常登录提示 |
| CSRF | SameSite=Lax + 双提交令牌；变更只接受 JSON |
| XSS | 文本只按文本渲染；链接协议白名单；CSP；SVG 清洗/拒绝 |
| 越权 | 每个资源查 workspace/project 角色；不信任客户端 id |
| 分享令牌泄漏 | 哈希存储、可撤销、可过期、可选密码、速率限制 |
| 暴力破解/滥用 | 登录与分享解锁限流；IP/账号双维度；验证码按需 |
| 图片攻击 | magic bytes、像素上限、转码、EXIF 清理、隔离 worker |
| JSON 炸弹 | 请求体 10 MB 上限、对象/框架/路径数量上限、Zod 深度校验 |
| SSRF | 不提供“从 URL 导入图片”；只接受上传 |
| 依赖漏洞 | 锁定版本、Dependabot/Renovate、CI 审计 |
| 数据丢失 | PITR、每日备份、恢复演练、软删除、版本历史 |
| 内部误操作 | 审计日志、最小权限、生产变更双人复核 |

### 11.2 隐私与合规

- 提供“导出我的数据”和“删除我的账号”；删除有 30 天冷静期。
- 隐私政策说明：存储内容、日志、Cookie、第三方处理者。
- 默认不接入广告追踪；分析需明确开关。
- 若面向中国大陆：评估 ICP 备案、PIPL、数据出境与本地化要求。
- 若面向全球：评估 GDPR/CCPA、数据处理协议（DPA）、区域存储。
- 邮件：SPF、DKIM、DMARC；退订与投诉处理。
- 备份加密；密钥放密钥管理服务，不写进镜像/仓库。

### 11.3 安全响应

- 建立 `security@` 渠道与漏洞披露政策。
- P0 事件：15 分钟内响应，2 小时内止损，24 小时内初步复盘。
- 分享链接滥用：支持一键撤销全部链接、冻结项目、保留审计。
- 每季度做一次依赖审计与权限复核。

---

## 12. 成本估算

> 仅为量级估算，单位美元/月，不含人力、税费与支付通道费。实际取决于区域、流量、图片数量和导出频率。

假设：

- 免费用户 3 个项目、100 MB 资源、7 天版本历史。
- 付费用户 100 个项目、10 GB 资源、90 天版本历史。
- 平均项目 2 MB JSON + 20 MB 图片；PDF 导出占活跃用户 10%。

| 阶段 | 用户规模 | API/DB | 存储/CDN | 队列/监控 | 估算 |
| --- | --- | --- | --- | --- | --- |
| 开发/内测 | < 20 | $0–20 | $0–5 | $0–10 | **$0–35** |
| 邀请 beta | 100 MAU | $15–40 | $5–15 | $10–25 | **$30–80** |
| 早期增长 | 1,000 MAU | $60–150 | $30–80 | $30–80 | **$120–310** |
| 规模化 | 10,000 MAU | $300–800 | $200–600 | $150–400 | **$650–1,800** |

成本控制：

- 图片转码为 WebP/AVIF，限制原图与变体数量。
- 内容哈希去重；同一图片多项目引用只存一份。
- 导出文件 7 天清理；免费用户排队优先级较低。
- 版本历史按计划保留；免费用户只保留每日快照。
- 设置月度预算告警；对象存储生命周期规则。
- 早期单区域、单数据库；读写分离与多区域留到有明确需求。

---

## 13. 可观测性与运维

### 13.1 指标

| 类别 | 指标 |
| --- | --- |
| API | 请求量、p50/p95/p99、5xx 率、409 率、限流命中 |
| 保存 | 自动保存成功率、平均 revision 间隔、冲突率 |
| 认证 | 登录成功率、魔法链接送达率、OAuth 失败率 |
| 资源 | 上传成功率、转码时长、失败原因、存储增长 |
| 导出 | 队列长度、成功率、p95 时长、失败重试 |
| 协作 | WS 连接数、重连率、更新延迟、快照持久化失败 |
| 业务 | 日活、项目创建、演示开始、分享打开、导出 |

### 13.2 日志与追踪

- 结构化 JSON 日志，含 `requestId`、`userId`（哈希/内部 id）、`projectId`、`route`、`status`、`latency`。
- 不记录项目正文、分享明文令牌、密码、完整邮箱。
- OpenTelemetry 串联 API → DB → 队列 → worker。
- 前端 Sentry 捕获异常与面包屑；过滤用户内容。

### 13.3 SLO

| 指标 | beta 目标 | 1.0 目标 |
| --- | --- | --- |
| API 月可用性 | 99.5% | 99.9% |
| 项目读取 p95 | < 800 ms | < 500 ms |
| 保存 p95 | < 500 ms | < 300 ms |
| 分享页首屏 p95 | < 2 s | < 1.5 s |
| PDF 导出成功率 | ≥ 95% | ≥ 98% |
| PDF 导出 p95 | < 60 s | < 30 s |
| RPO | ≤ 15 min | ≤ 5 min |
| RTO | ≤ 2 h | ≤ 1 h |

### 13.4 备份与恢复

- Postgres 每日全量 + PITR；对象存储开启版本/生命周期。
- 每季度做一次恢复演练，记录实际 RPO/RTO。
- 迁移脚本只前进；破坏性变更使用“扩展 → 双写 → 回填 → 切换 → 清理”。
- 生产发布使用功能开关；数据库迁移与代码发布解耦。

### 13.5 运行手册

至少包含：

- 服务起不来、数据库连接耗尽、队列积压。
- 分享链接被滥用、账号被盗、图片上传攻击。
- 导出 worker 卡死、Chromium 崩溃。
- 备份恢复、密钥轮换、证书续期。
- 回滚上一版本与关闭协作入口。

---

## 14. 交付阶段

| 阶段 | 时间 | 交付 | 退出标准 |
| --- | --- | --- | --- |
| 0. 设计 | 2027-01-23 → 01-29 | 数据模型、API 契约、威胁模型、迁移脚本草案 | 评审通过；无未决 P0 安全问题 |
| 1. 基础 | 01-29 → 02-05 | 账号、会话、workspace、项目 CRUD、数据库 | 登录/创建/读取/保存在预发环境打通 |
| 2. 迁移与资源 | 02-05 → 02-19 | 本地迁移、预签名上传、转码、配额 | 100 个项目迁移幂等；资源哈希一致 |
| 3. 同步与分享 | 02-19 → 03-05 | 离线缓存、冲突面板、分享链接、版本历史 | 断网恢复、撤销、恢复版本通过验收 |
| 4. 导出与运维 | 03-05 → 03-12 | PDF 队列、监控、备份、运行手册 | 导出成功率 ≥95%；恢复演练通过 |
| 5. Beta | 03-12 → 04-09 | 邀请制 beta、反馈修复 | 无数据丢失；P0/P1 清零 |
| 6. 发布 | 04-09 → 04-16 | v1.0 云功能 | SLO、安全、合规检查通过 |

---

## 15. 测试策略

| 层 | 内容 |
| --- | --- |
| 契约 | 共享 Zod schema；API DTO 快照；错误码稳定性 |
| 单元 | 权限判断、令牌哈希、迁移映射、冲突状态机 |
| 集成 | 真实 Postgres + MinIO + Redis；项目 CRUD、分享、版本恢复 |
| E2E | 登录 → 迁移 → 编辑 → 刷新 → 分享 → 撤销 → 导出 |
| 迁移 | 固定 fixture：v0.1/v0.2/v0.3 文档各 20 份；重复执行 |
| 负载 | 100 并发保存、50 并发分享页、20 个导出任务 |
| 安全 | 越权、CSRF、XSS、SVG、令牌枚举、速率限制 |
| 恢复 | 从备份恢复到新环境，校验项目/资源完整性 |

发布前必须跑：

```text
typecheck + unit + integration + e2e + migration fixture + smoke
```

---

## 16. 风险与缓解

| 风险 | 影响 | 缓解 |
| --- | --- | --- |
| 云端化范围过大 | 延期、质量下降 | 只做单人跨设备 + 只读分享；协作放 beta |
| 迁移丢数据 | 信任崩塌 | 只读本地、幂等、保留副本、哈希校验、可回滚 |
| 冲突处理体验差 | 用户不敢用 | 明确冲突面板、默认导出草稿、后续 CRDT |
| 认证/分享漏洞 | 严重安全事件 | 专项评审、令牌哈希、限流、审计、渗透测试 |
| PDF 保真度不足 | 交付质量差 | 固定 Chromium、黄金截图、字体嵌入 |
| 存储成本失控 | 毛利下降 | 配额、转码、去重、生命周期、预算告警 |
| CRDT 与数组模型不兼容 | 协作延期 | 提前 spike；失败则降级为评论/在线状态 |
| 邮件送达率低 | 登录失败 | 可靠邮件服务、SPF/DKIM/DMARC、备用 OAuth |
| 区域合规 | 无法上线 | 提前确定目标市场与托管区域 |
| 单人运维 | 故障恢复慢 | 托管服务、运行手册、备份演练、告警 |

---

## 17. 待决策

1. **目标市场与托管区域**：中国大陆、海外，还是双区域？直接影响备案、延迟、支付与数据合规。
2. **认证实现**：托管服务还是自托管 OIDC？是否支持微信/手机号？
3. **数据库访问层**：Drizzle 还是 Prisma？团队熟悉度优先。
4. **免费额度**：项目数、资源、版本历史、导出次数。
5. **协作上线时间**：v1.0 beta 还是 v1.1？以 spike 结果为准。
6. **PPTX 需求强度**：是否值得为可编辑导出投入独立管线？
7. **是否提供白标/私有化**：会影响架构的多租户与部署方式。
8. **分析能力**：是否需要观看数据？隐私默认值与合规。
9. **自定义域名与品牌**：是否属于 1.0 范围。
10. **数据驻留**：是否承诺区域存储；跨区备份策略。

---

## 18. 相关文档

- [ARCHITECTURE.md](ARCHITECTURE.md)：当前本地架构与扩展接缝。
- [DATA_MODEL.md](DATA_MODEL.md)：项目 JSON、坐标与迁移。
- [ROADMAP.md](ROADMAP.md)：v0.4/v1.0 排期与验收。
- [DECISIONS.md](DECISIONS.md)：已做出的本地优先、DOM 渲染等决策。
- [PROJECT_TREE.md](PROJECT_TREE.md)：当前代码位置与未来 `apps/api`、`apps/worker` 建议。

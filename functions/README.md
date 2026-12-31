# Cloudflare Pages Functions 与 KV 绑定说明

本目录下的 `functions/` 为站点提供后端能力（收藏笔记），
随 GitHub 推送由 Cloudflare Pages 自动部署，**无需额外构建**。

## 你只需做一步（一次性）

代码已经写好，但需要一个 KV 存储空间。请在 Cloudflare 后台完成绑定：

1. 打开 Cloudflare 控制台 → 你的 **Pages 项目** → **设置 → Functions → KV 命名空间绑定**。
2. 点击「添加绑定」：
   - 变量名称（Binding）填：**`KB_KV`**（必须与代码里的 `env.KB_KV` 完全一致）
   - 命名空间：选「创建一个新的」或已有的，命名为 `kb-kv` 即可。
3. 保存。之后每次 `git push` 部署后，接口自动可用。

## 接口

- `GET  /api/favorites` —— 取当前用户的收藏笔记 ID 列表
- `POST /api/favorites` —— 收藏/取消收藏，body：`{ "id": "welcome", "action": "add" | "remove" }`

## 用户身份（P0-2 安全加固）

身份判定顺序（详见仓库根目录 `SECURITY-AUDIT.md` 第五节）：

1. **已登录用户**：Cloudflare Access 注入 `Cf-Access-Authenticated-User-Email` → 身份 `email:<邮箱>`。
   安全性依赖生产环境确认 Access 覆盖 `/api/*` 且剥离外部同名头。
2. **匿名用户**：服务端签发 `HttpOnly` Cookie `kb_sid`（HMAC 签名，30 天有效）。
   前端 JS 无法读写，客户端**无法伪造他人身份**。
3. **首次访问**：服务端根据 `x-visitor-id` 一次性认领旧匿名 ID（KV key 不变，历史收藏
   自动兼容）；同一 vid 被认领后，无有效 Cookie 的再次请求一律 401 拒绝，防止越权。

环境变量（生产必配）：
- `ANON_SECRET`：签名密钥，至少 32 字节随机串。轮换用 `新密钥|旧密钥` 格式，
  旧密钥保留一个有效期后再移除。未配置时仅用开发常量，**仅限本地预览**。
- `KB_KV`：KV 命名空间绑定（变量名不可改）。

前端 `fetch` 为同源请求，浏览器自动携带 `kb_sid` Cookie，无需改动调用代码。
单元测试：`node scripts/test-auth.mjs`（14 项，含跨用户隔离与伪造身份拒绝）。

## 费用

Cloudflare 免费额度即可覆盖：Pages Functions 约 10 万次请求/天，
KV 每天 10 万读 / 1 千写、1GB 存储，个人站点完全够用。

## CPA 题目收藏（跨设备）

新增独立接口，不修改笔记收藏已有数据或匿名兼容规则：

- `GET /api/cpa-favorites` → `{scope, favorites: [id, ...]}`，仅当前 Access 登录账号可读取。
- `POST /api/cpa-favorites` → `{scope, operations: [{id, action: "add" | "remove"}, ...]}`，每批最多 20 个有效的 CPA 题目 ID。
- 使用现有 `KB_KV` 和 `ANON_SECRET`，**无需新增绑定或服务**。每题独立 KV 键，取消收藏删除对应键，不覆盖其他题目的收藏。匿名访问不使用账号同步。
- 题目 ID 白名单由 `node scripts/cpa-favorite-ids.mjs --write` 生成；新增、删除 CPA 题后请重新生成并提交。身份测试会检查白名单与题库完全一致。
- 静态本地预览没有 Functions，收藏仅保存在当前浏览器；正式登录后可以主动选择导入旧浏览器收藏。旧数据未记录所属账号，故不自动上传。未发送的云端操作按账号标识保存，重新连接时只重放当前账号的队列，不将旧账号的数据合入另一个账号。轮换签名密钥前建议完成待同步操作；轮换不影响云端收藏本身。
- KV 最终一致性意味着其他设备可能短时间看不到新修改；网络失败时前端保留未确认修改，并提供重试。成功响应不立即回读可能仍陈旧的副本。两台设备同时修改**同一道**题仍遵循 KV 的最终写入结果。
- 上线前人工核实 Access 覆盖 `/api/cpa-favorites`（已有 `/api/*` 规则应涵盖它）及所有部署域名，且剥离外部伪造的身份头。代码层测试不能代替部署配置核实。接口响应禁止缓存，Service Worker 不缓存任何 `/api/` 请求。

复核：`npm run test:auth` 包含隔离、旧账号拒绝、分页、ID 白名单、笔记收藏独立性、离线迁移、反向点击和重试测试。

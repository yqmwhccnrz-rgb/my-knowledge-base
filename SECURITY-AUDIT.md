# 安全审计说明（API 身份边界与数据隔离）

> 对应 PRD 3.5「API 身份与数据安全审计」。本文区分**代码层已验证**与**必须人工在 Cloudflare 控制台核实**两类结论；未验证项一律不宣称安全。

## 一、API 现状（代码层）

| API | 身份来源 | 数据隔离 | 输入校验 |
| --- | --- | --- | --- |
| `GET/POST /api/favorites` | `_helpers.js:getUserId()` | KV key = `fav:<userId>` | id 正则、`action` 白名单、上限 200 条 |

代码层已确认的安全措施：
- `getUserId()` 优先取 `Cf-Access-Authenticated-User-Email`，缺失时回退 `x-visitor-id`，且后者经正则校验，非法值统一回退 `anon`
- 匿名 ID 格式 `v_[A-Za-z0-9_-]{1,64}`，无法构造 KV key 注入
- 所有 POST 显式校验类型，避免 `Number(null)` 等绕过
- 错误响应不泄露环境变量或堆栈
- `sw.js` 明确跳过 `/api/`，私人响应不会进入公共缓存

## 二、威胁模型

| 威胁 | 现有防护 | 残余风险 | 验证状态 |
| --- | --- | --- | --- |
| T1 伪造他人邮箱身份读收藏 | 依赖 Access 注入头 | **若 `/api/*` 未被 Access 覆盖，任意人可伪造 `Cf-Access-Authenticated-User-Email` 头冒充他人** | ❌ 无法代码验证，需人工检查 |
| T2 匿名者换 ID 读他人数据 | ID 格式校验 + anon 回退 | 匿名 ID 本质是自选标识，不同 `v_*` 仍是不同数据空间，但**无法证明"同一匿名者"** | ⚠️ 设计如此，属预期 |
| T3 超长/畸形输入打爆 KV | 正则 + 长度上限 + 条数上限 | 未见明显问题 | ✅ 代码层已验证 |
| T4 私人数据被 SW 缓存 | `sw.js` 跳过 `/api/` | 无 | ✅ 代码层已验证 |
| T5 错误响应泄露内部信息 | 固定错误文案 | 无 | ✅ 代码层已验证 |

## 三、必须人工核实的部署项（Cloudflare 控制台）

1. **Access 是否覆盖 `/api/favorites`**（最关键）
   - 打开 Cloudflare Zero Trust → Access → Applications，确认应用规则包含 `my-knowledge-base-e0h.pages.dev/api/*`，而不只是站点根路径
   - 若只保护页面、未保护 Functions 路径，则 T1 成立：任何人可直接 POST 带伪造邮箱头读写他人 KV
   - 检查是否存在绕过 Access 的部署域名（如 `*.pages.dev` 预览域名）
2. **真实身份头是否不可伪造**：确认 `Cf-Access-Authenticated-User-Email` 只由 Access 注入，Cloudflare 会剥离外部同名请求头
3. **KV 绑定 `KB_KV` 是否仅绑定给本 Pages 项目**
4. **预览部署（preview deployments）是否同样受 Access 保护**

## 四、身份边界测试（可在部署后执行）

```bash
# 1. 匿名请求：应返回空或 anon 数据，不得返回他人数据
curl -s https://my-knowledge-base-e0h.pages.dev/api/favorites

# 2. 伪造身份头：若 Access 生效，应被拦截或忽略；若返回他人数据则 T1 成立
curl -s -H 'Cf-Access-Authenticated-User-Email: victim@example.com' \
  https://my-knowledge-base-e0h.pages.dev/api/favorites

# 3. 非法 visitor ID：应回退 anon
curl -s -H 'x-visitor-id: ../../etc/passwd' \
  https://my-knowledge-base-e0h.pages.dev/api/favorites

# 4. 越权写入：用户 A 不应能修改用户 B 的收藏
```

预期：#2 在未登录时应被 Access 拦截（401/重定向）；#3 返回 anon 数据而非报错。

## 五、P0-2 安全设计 v2：服务端签发凭证（已实施）

### 5.1 问题与目标
现状 `getUserId()` 直接采信客户端 `x-visitor-id` 头（仅正则校验），**任何人都可伪造任意 `v_*` ID 读写他人 KV 数据**；该 ID 从未由服务端签发，不能作为身份凭证。目标：改成服务端签发、可验证、带有效期与作用域的匿名凭证，同时**兼容旧数据**（不更换 KV key 规则）。

### 5.2 身份判定顺序（兼容迁移）
1. **已认证用户**：存在合法格式的 `Cf-Access-Authenticated-User-Email` → `email:<邮箱>`。该头由 Cloudflare Access 注入；**安全性依赖第三节要求的人工核实**（Access 覆盖 `/api/*` 且剥离外部同名头）。代码层额外做邮箱格式校验。
2. **可信匿名用户**：读 `HttpOnly` Cookie `kb_sid`，HMAC 验签通过 + 未过期 + scope 匹配 → `vid:<payload.v>`。Cookie 由服务端签发，前端 JS 无法读写，故客户端无法指定他人身份。
3. **首次匿名 / 兼容认领**：无有效 Cookie 时，才读 `x-visitor-id`：
   - 若为合法格式，且 KV 中**该 vid 尚未被认领**（`claim:<vid>` 不存在）→ 认领该 vid（写入 claim），签发 Cookie，身份 `vid:<vid>`。旧收藏因 key 不变而自动延续。
   - 若该 vid 已被认领但请求无有效 Cookie → **401 拒绝**（攻击者拿到受害者 vid 也无法再次认领）。
   - 若无 header → 服务端生成新 `v_<uuid>`，签发 Cookie。
   - KV 未绑定（本地预览）时跳过认领检查，仅按 header 签发，便于本地开发。

### 5.3 凭证格式与密钥
- Token：`base64url(payload).base64url(HMAC-SHA256(sigInput, secret))`
- payload：`{ v: vid, iat, exp, scope: "kb" }`，有效期 30 天；`sigInput` 含 scope 防跨用途重放。
- 密钥 `ANON_SECRET`（环境变量），支持 `key1|key2` 形式轮换：首个用于签发，全部用于验签。
- Cookie 属性：`HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`。

### 5.4 残余风险与人工核实（不宣称已彻底安全）
- **A1**：已认证路径仍信任 Access 头，若 Access 未覆盖 `/api/*`，T1 依然成立。必须按第三节核实；生产建议校验 Access JWT 签名（`Cf-Access-Jwt-Assertion`）。
- **A2**：匿名认领只防"已认领 vid 被再次认领"；受害者首次认领前的窗口内，理论上有极小的竞态。UUID 随机性使提前猜测不可行。
- **A3**：`ANON_SECRET` 未配置时用内置开发常量（仅本地预览可用）；生产必须配置，否则凭证可被伪造。部署清单见第六节。
- **A4**：同一浏览器多用户共享 Cookie 时无法区分匿名身份——匿名机制的固有边界。

### 5.5 部署要求（生产）
- 配置 Cloudflare Pages 环境变量 `ANON_SECRET`（至少 32 字节随机串）；轮换时在前面追加新密钥，旧密钥保留一个有效期后再移除。
- 确认 Access 覆盖 `/api/*`；否则已认证路径不可信。

## 六、结论

- 代码层输入校验、KV 隔离、缓存边界、签名凭证与用户隔离**已验证通过**（见测试输出）
- **Access 身份边界仍未验证**（配置不在仓库内），必须按第三节人工检查；已认证路径安全性以此为前提，**不宣称线上已彻底安全**
- 匿名数据从"任意伪造 ID"升级为"服务端签发 + 认领防重放 + 有效期"，旧 KV key 规则不变，历史数据自动兼容

## 七、CPA 收藏独立身份边界

`/api/cpa-favorites` 仅接受 Access 登录邮箱，匿名签名 Cookie 与访客 ID 均无权访问。按账号与题目 ID 构造独立 KV 键，服务端白名单只允许实际 CPA 题目；单批最多 20 个无重复操作，禁止跨源 POST。服务端以现有签名密钥签发当前账号的不可读同步标识，POST 必须与当次经认证的身份相符，防止切换账号后误传旧队列。返回 `private, no-store`，Service Worker 排除 API；跨账号的云端收藏不在客户端持久化缓存。旧本地收藏无可验证的账号归属，由用户明确选择导入，不自动合并。

本接口同样依赖第三节所述的 Access 保护边界，尤其新增路径 `/api/cpa-favorites` 和所有预览域名。未在生产验证 Access 配置；不能宣称部署安全。KV 最终一致性与同一题目的并发修改仍是既有平台限制。代码层单元测试由 `npm run test:auth` 执行，覆盖身份隔离、旧账号操作拒绝、输入校验、旧笔记收藏不受影响；不接触生产 KV。

## 八、笔记收藏独立记录（第二代接口）

笔记收藏继续兼容 `fav:<userId>` 旧数组，只读作为基线，不删除也不批量改写；新增记录使用 `note-fav:<SHA256(userId)>:<noteId>`，取消收藏保留独立墓碑，避免旧收藏复活。读取通过 KV 分页元数据合并有效覆盖项；不同笔记的并发写入不再覆盖同一个列表。笔记 ID 由实际笔记清单生成并在测试中校验。旧客户端 GET 可读取合并结果，但无当前 scope 的旧 POST 被拒绝（需要刷新页面）。新客户端每次打开页面或重新可见时确认认证身份，读取和写入均不跨账号复用缓存，写入响应仅确认单条操作。KV 最终一致性、同一笔记并发操作及每键写入频率限制仍存在；未在真实生产 KV 做写入测试，Access 部署边界要求不变。

## 九、匿名凭证异常恢复

非法百分号编码、过期、篡改或缺失的匿名凭证都不能证明旧访客归属。已认领访客收到明确的 401（ANON_SESSION_UNAVAILABLE）而非 500；401 不修改 Cookie（避免旧请求覆盖新会话），新会话签发成功后才替换；不删除旧认领记录或收藏，也不允许只凭访客 ID 续签。客户端区分 Access 登录失效与匿名状态，不自动换身份；用户明确点击「建立新匿名会话」才生成新的随机访客 ID、重新认证。新匿名会话不会继承旧收藏，原始有效签名仍可访问原数据。单元测试模拟旧数据、畸形 Cookie、过期/篡改/缺失凭证、新身份及 Access 优先级；未操作生产数据。

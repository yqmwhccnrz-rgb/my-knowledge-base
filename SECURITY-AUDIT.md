# 安全审计说明（API 身份边界与数据隔离）

> 对应 PRD 3.5「API 身份与数据安全审计」。本文区分**代码层已验证**与**必须人工在 Cloudflare 控制台核实**两类结论；未验证项一律不宣称安全。

## 一、API 现状（代码层）

| API | 身份来源 | 数据隔离 | 输入校验 |
| --- | --- | --- | --- |
| `GET/POST /api/favorites` | `_helpers.js:getUserId()` | KV key = `fav:<userId>` | id 正则、`action` 白名单、上限 200 条 |
| `GET/POST /api/records` | 同上 | KV key = `rec:<userId>` | note 正则、score/total 类型与范围、上限 50 条 |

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

1. **Access 是否覆盖 `/api/favorites` 与 `/api/records`**（最关键）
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

## 五、结论

- 代码层输入校验、KV 隔离、缓存边界**已验证通过**
- **Access 身份边界未验证**（配置不在仓库内），必须按第三节人工检查；在此之前**不宣称 API 已安全**
- 本文不修改任何 API 代码；如人工检查发现 T1 成立，再单独提交修复（优先在服务层校验 Access 签发的 JWT，而非信任请求头）

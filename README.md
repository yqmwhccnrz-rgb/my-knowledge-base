# 我的知识库

把大学课程笔记、CPA 备考和英语训练放在一起。按章节查知识点，做题后看解析，再用错题本安排复习。

[访问网站](https://my-knowledge-base-e0h.pages.dev/) · [课程笔记](docs/notes/) · [CPA 刷题](https://my-knowledge-base-e0h.pages.dev/cpa-practice) · [英语练习](https://my-knowledge-base-e0h.pages.dev/reading)

在线访问需邮箱验证。课程笔记可直接在 GitHub 阅读。

## 学习内容

| 方向 | 内容 |
| --- | --- |
| 数学与经管 | 高等数学、利息理论、微观经济学、宏观经济学、计量经济学、金融学、证券投资学 |
| CPA 六科 | 会计、审计、税法、经济法、财务成本管理、公司战略与风险管理 |
| 计算机与编程 | 408 四科、数据库、C、Java、Python、MATLAB |
| 数据科学 | 数据挖掘、机器学习、机器学习理论 |
| 英语 | 四六级词组、阅读、翻译、写作、听力与听写 |

## 练习与复习

- **课程练习** · 25 门课程共 4,490 道题。普通题库 2,638 道，支持逐题练习和模拟测试。
- **CPA 刷题** · 独立题库 1,852 道，按科目和章节顺序练习，或每次随机抽一题。可查看解析、收藏题目。
- **错题复习** · 根据掌握程度安排下次复习，通过知识图谱查找相关章节。错题保存在当前浏览器，换设备前请先导出。

## 本地运行

安装 Node.js 和 npm 后，在仓库根目录执行：

```bash
npm ci
npm run dev
```

本地地址固定为 <http://localhost:5190>。提交前运行 `npm run validate` 和 `npm run build`。如需预览构建产物，先停止开发服务，再运行 `npm run preview`，两者共用同一端口。

<details>
<summary>内容维护与部署</summary>

- **笔记** · 直接编辑 [docs/notes](docs/notes/)，公式使用 KaTeX。不要用 `scripts/notes_source/` 的历史归档覆盖正文。请勿上传 CPA 原始教材、讲义、习题答案或文本提取件。
- **数据** · [课程注册表](docs/public/data/subjects.json) 管理科目，[题库](docs/public/data/questions.json) 保存习题。英语材料位于同目录的 `reading.json`、`listening.json` 和 `dictation.json`。
- **部署** · VitePress + Vue 3。Cloudflare Pages 从 `main` 分支执行 `npm run build`，发布目录为 `docs/.vitepress/dist/`。
- **云端功能** · 笔记收藏与答题记录依赖 Pages Functions。本地静态预览不运行这些接口。生产环境需绑定 `KB_KV`、配置 `ANON_SECRET` 并确认 Cloudflare Access 覆盖 `/api/*`。

[内容审查记录](CONTENT-AUDIT.md) · [部署安全检查](SECURITY-AUDIT.md)

</details>

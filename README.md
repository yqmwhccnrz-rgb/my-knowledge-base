# 我的知识库

把大学课程笔记、CPA 备考和英语训练放在一起。按章节查知识点，做题后看解析。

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

## 课程练习

- **课程练习** · 25 门课程共 4,727 道题。普通题库 2,726 道，支持逐题练习和模拟测试。
- **CPA 刷题** · 独立题库 2,001 道，按科目和章节顺序练习，或每次随机抽一题。可查看解析、收藏题目；收藏仅保存在当前浏览器，不跨设备同步。

## 本地运行

安装 Node.js 和 npm 后，在仓库根目录执行：

```bash
npm ci
npm run dev
```

本地地址固定为 <http://localhost:5190>。提交前运行 `npm run test:notes`、`npm run validate` 和 `npm run build`。`validate` 会通过 `prevalidate` 自动执行 `npm run sync`，生成未入库的题库分片、阅读和听力资源后再校验；独立运行依赖这些文件的专项测试前，先执行 `npm run sync`。如需预览构建产物，先停止开发服务，再运行 `npm run preview`，两者共用同一端口。

<details>
<summary>内容维护与部署</summary>

- **笔记** · 直接编辑 [docs/notes](docs/notes/)，公式使用 KaTeX。修改后执行 `npm run check:notes`，按[笔记编写与核对流程](NOTE-AUTHORING.md)确认差异。不要用 `scripts/notes_source/` 的历史归档覆盖正文。请勿上传 CPA 原始教材、讲义、习题答案或文本提取件。
- **数据** · [课程注册表](docs/public/data/subjects.json) 管理科目，[题库](docs/public/data/questions.json) 保存习题。英语材料位于同目录的 `reading.json`、`listening.json` 和 `dictation.json`。
- **听力分篇** · 原录音与 `listening.json` 保留整套内容。[切点表](scripts/listening-cuts.json) 以秒记录原录音时长和各篇正文起止时间，顺序与英文标题一致。修改录音后同步核对切点、译文标题和题号。调整双语分句时，同步更新[字幕对应表](scripts/listening-pairs.json)，每篇按顺序记录各组的 `[英文句数, 中文句数]`，中文题目单独展示。运行 `npm run sync` 会用 FFmpeg 无重编码切分音频并校验题目和时间戳，生成的 `docs/public/listening/clips/` 无需提交。
- **部署** · VitePress + Vue 3。Cloudflare Pages 从 `main` 分支执行 `npm run build`，发布目录为 `docs/.vitepress/dist/`。
- **本机收藏** · 笔记与 CPA 题目收藏保存在当前浏览器，不依赖账号、网络或 Cloudflare 配置，不跨设备同步。旧本机 CPA 收藏继续显示，原云端收藏与待发送账号队列保留，不自动读取或上传。后端接口保留供安全恢复或将来重新启用；如要启用云端收藏，需绑定原有 `KB_KV`、配置原有 `ANON_SECRET` 并确认 Cloudflare Access 覆盖 `/api/*`。新增 CPA 题后运行 `node scripts/cpa-favorite-ids.mjs --write` 更新收藏白名单。 新增笔记后运行 `node scripts/note-favorite-ids.mjs --write` 更新笔记收藏白名单。

**批量导出 A4 讲义**

在项目根目录运行以下命令，先生成每门课的打印稿。最后两步可选，用于添加目录页码、章节页眉和书签，检查分页并打包。请将字体路径换成本机支持中文的 TrueType 字体。

```sh
npm run build
npx playwright install chromium
node scripts/print-notes.mjs ../print-notes
python3 -m pip install 'pypdf>=6,<7' lxml reportlab 'pypdfium2>=5,<6'
python3 scripts/package-notes.py ../print-notes "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
```

[内容审查记录](CONTENT-AUDIT.md) · [部署安全检查](SECURITY-AUDIT.md) · [维护交接记录](MAINTENANCE.md)

</details>

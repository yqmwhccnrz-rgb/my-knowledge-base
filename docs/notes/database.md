---
summary: "数据库原理及应用 全面详解笔记，共 17 章：数据库系统概述、关系数据库、SQL 与 MySQL 基础、数据库创建与管理、数据表管理与数据操纵、数据查询、视图与索引、安全性管理、并发控制与封锁、备份还原与日志、数据库设计概述与需求分析、关系模式规范化理论、概念结构与逻辑结构设计、物理设计与运行维护、存储过程与函数、触发器与事件、编程语言连接 MySQL。覆盖三级模式两级映像、关系代数与完整性约束、DDL/DML/DQL/DCL、多表连接与子查询、B+树索引与最左前缀、事务 ACID 与隔离级别、MVCC 与两段锁、备份恢复与 binlog/redo/undo、函数依赖与 1NF-BCNF-4NF、ER 图向关系模式转换、数据库设计六阶段、存储过程/触发器/事件与预处理防注入。含 12 处工作示例、8 道跨章综合题、大量可运行 SQL 示例、语法速查与 92 条易错点，并对课件中的缺漏与笔误作了补充修正。"
---

# 数据库原理及应用笔记

::: info 笔记概要
- **所属课程**：数据库原理及应用（计算机类 / 软件工程等专业核心基础课）。
- **课程主线**　用关系模型描述数据，用 SQL 操作和查询数据，用索引、事务和日志保证性能与可靠性。示例以 MySQL 8.4、InnoDB 为主，版本差异另标。
- **手算重点**　关系代数、查询结果、函数依赖与范式分解、事务调度可串行化。
- **实践重点**　从需求画出 E-R 图，转换为表，定义约束，再验证查询和事务。第 6 章的样例数据供各章复用。
:::

## 全书目录

| 章 | 主题 | 核心考点 |
| --- | --- | --- |
| 1 | 数据库系统概述 | 数据/信息/DB/DBMS/DBS、数据管理三阶段、三级模式两级映像、数据独立性 |
| 2 | 关系数据库 | 关系与关系模式、码、三类完整性、关系代数八运算、关系演算 |
| 3 | SQL 与 MySQL 基础 | SQL 特点与分类（DDL/DML/DQL/DCL）、MySQL 体系与执行流程 |
| 4 | 数据库创建和管理 | 存储引擎、CREATE/ALTER/DROP DATABASE、字符集与校对规则 |
| 5 | 数据表管理与数据操纵 | 数据类型、六类约束、CREATE/ALTER TABLE、INSERT/UPDATE/DELETE |
| 6 | 数据查询 | SELECT 子句与执行顺序、WHERE、GROUP BY/HAVING、连接、子查询、集合运算 |
| 7 | 视图和索引 | 视图定义与可更新条件、B+树索引、聚簇/二级索引、最左前缀与覆盖索引 |
| 8 | 数据库安全性管理 | 用户/权限/角色、GRANT/REVOKE、权限层级、SQL 注入与最小权限 |
| 9 | 并发控制与封锁 | 事务 ACID、四类并发异常、四种隔离级别、X/S 锁、三级封锁协议、2PL、MVCC |
| 10 | 备份还原和日志管理 | 备份分类、mysqldump、binlog/redo/undo、恢复与主从复制 |
| 11 | 数据库设计与需求分析 | 设计六阶段、需求分析、数据流图与数据字典 |
| 12 | 关系模式规范化理论 | 函数依赖、Armstrong 公理、1NF-BCNF-4NF、无损连接与保持依赖分解 |
| 13 | 概念结构与逻辑结构设计 | ER 图、联系类型、冲突合并、ER 向关系模式转换 |
| 14 | 物理设计、实施与运维 | 索引选择、聚簇与分区、实施、试运行与维护、性能调优 |
| 15 | 存储过程与函数 | 编程基础、内置函数、存储过程、自定义函数、游标 |
| 16 | 触发器和事件 | 触发器 BEFORE/AFTER、NEW/OLD、事件调度器 |
| 17 | 编程语言连接 MySQL | 连接 API、游标、事务、预处理语句、连接池 |
| 综 | 综合例题精讲 | 跨章 SQL、规范化、ER 设计、事务调度大题 |
| 附 A / B | 速查 | SQL 语法公式速查表、92 条易错点清单 |

---

## 第 1 章 数据库系统概述

### 1.1 基本概念与数据管理技术的发展（★★）

| 概念 | 含义 |
| --- | --- |
| 数据 Data | 描述事物的符号记录（数字、文字、图像、音频…），是信息的载体 |
| 信息 Information | 数据经加工后对人有用的知识；具有可感知、可存储、可传递、可加工等特征 |
| 数据库 DB | **长期存储**在计算机内、**有组织**、**可共享**、**统一管理**的相关数据集合 |
| 数据库管理系统 DBMS | 位于用户与 OS 之间的一层数据管理软件：定义、操纵、控制、维护数据库 |
| 数据库系统 DBS | 数据库 + DBMS + 应用系统 + 数据库管理员 DBA + 用户 + 硬件/软件平台 |
| 数据处理 | 对数据进行收集、存储、加工、传播；**数据管理**是其中的核心（分类、组织、编码、存储、检索、维护） |

| 阶段 | 特点 | 问题 |
| --- | --- | --- |
| 人工管理（20 世纪 50 年代前） | 数据不保存、由应用程序自带、无专门软件 | 数据不共享、冗余大、数据与程序不独立 |
| 文件系统（50 年代后期–60 年代） | 数据以文件长期保存、由文件系统管理 | 共享性差、冗余大、**数据与程序独立性差**、文件间无联系 |
| **数据库系统（60 年代后期起）** | 数据结构化、共享性高冗余低、**数据独立性高**、由 DBMS 统一管理与控制 | 需要专门的软件与 DBA，系统复杂 |

DBMS 的主要功能：① 数据定义（DDL）；② 数据操纵（DML）；③ 数据库运行管理（并发、安全、完整性、事务）；④ 建立与维护（转储、恢复、重组织、性能监视）；⑤ 数据通信与转换。

::: tip DBA 的职责（常考简答）
- **设计**　参与制定模式、存储结构和存取策略，维护完整性约束。
- **运行**　管理用户授权与审计，监测性能、调优和重组数据。
- **恢复**　制订备份和恢复策略，定期验证能否恢复到目标时点。
:::

例如学生用选课系统提交请求（应用），DBMS 检查外键和重复选课，符合规则才把记录写入数据库。应用、DBMS 和存放的数据分属不同层次。

### 1.2 三级模式结构与两级映像（★★★）

| 层次 | 又称 | 描述 | 数量 |
| --- | --- | --- | --- |
| **外模式** | 子模式 / 用户模式 | 某个用户或应用看到并使用的**局部**数据的逻辑结构与特征 | 每个数据库可有多个 |
| **模式** | 概念模式 / 逻辑模式 | 全体数据的**整体**逻辑结构与特征，是所有用户的公共数据视图 | **只有一个** |
| **内模式** | 存储模式 | 数据的物理存储结构与存储方式（索引、压缩、加密、记录格式） | **只有一个** |

**两级映像**：
- **外模式／模式映像**体现**逻辑独立性**。例如把一张表拆成两张，只要能通过视图提供原有字段和含义，原来的查询就不用改。若删掉应用依赖的信息且无法还原，映像也无法补回。
- **模式／内模式映像**支持物理独立性。例如只增加索引或改变文件布局，表的逻辑定义和查询可保持不变。若更换引擎同时改变了事务或外键支持，还要检查业务语义。

::: tip 两级映像与数据独立性的因果链条
答题标准链条：三级模式 → 两级映像 → 数据独立性。
其中「模式只有一个、内模式只有一个、外模式可有多个」是高频选择题考点；另外「视图」正是外模式在 SQL 中的实现手段（第 7 章）。
:::

::: danger 易错 · 数据独立性
- 「逻辑独立性」是**外模式/模式**映像给的；「物理独立性」是**模式/内模式**映像给的，别对调。
- 数据独立性 ≠ 数据不被修改，而是「**上一层不必随下一层改动而改写**」；应用程序基于外模式编写。
- 三级模式是**体系结构**概念；「关系模式」是第 2 章的**数据结构**概念，二者别混。
:::

### 1.3 数据模型与三个世界（★★）

| 世界 | 概念 | 对应模型 |
| --- | --- | --- |
| 现实世界 | 客观存在的事物及其联系 | — |
| 信息世界 | 实体、属性、联系、码、实体型、实体集 | **概念模型（E-R 模型）** |
| 计算机世界 | 记录、字段（数据项）、文件、关键字 | **逻辑模型 / 物理模型** |

数据模型三要素：**数据结构**（静态特性）、**数据操作**（动态特性）、**数据的完整性约束**（约束条件）。

| 模型 | 结构 | 适用范围与限制 |
| --- | --- | --- |
| 层次模型 | 树形（一对多） | 查询效率高；不能直接表示多对多、插入删除限制多 |
| 网状模型 | 图（可多对多） | 能表示复杂联系；结构复杂、编程需了解物理路径 |
| **关系模型** | 二维表 | 数学基础扎实、结构简单、数据独立性高、集合操作；查询需优化 |
| 面向对象 / 对象关系 | 对象、类、继承 | 适合复杂数据类型；实现复杂 |
| E-R 模型 | 实体-联系图 | 属**概念模型**，用于设计阶段而非 DBMS 实现 |

::: tip 现代数据库生态：NoSQL、NewSQL 与选型
- **NoSQL** 包括键值（Redis）、文档（MongoDB）、列族（HBase、Cassandra）、图（Neo4j）。数据模型不能直接推出一致性保证，具体要看读写配置和故障条件。
- **CAP**　发生网络分区时，无法同时保证操作看起来按一个符合实时先后关系的顺序执行（线性一致性）和每个非故障节点收到的请求都能得到有效响应（可用性）。例如两侧断联，一侧完成写入，另一侧只能等消息或冒险读到旧值。这里的 C 与 ACID 中的 C 含义不同。
- **BASE** 指基本可用、软状态、最终一致。在没有新写入且副本持续同步的条件下，副本最终趋于一致。
- **NewSQL / 分布式**：TiDB、OceanBase、CockroachDB、PolarDB；兼顾 SQL/ACID 与分布式扩展，常基于 Raft/Paxos + 分布式事务。
- **国产数据库**：达梦 DM、人大金仓 KingbaseES、openGauss、OceanBase、TiDB、PolarDB、GaussDB、TDSQL；多用于信创与政企核心系统。
- 云数据库 / HTAP / 湖仓一体：RDS、Serverless DB、Aurora；OLTP 与 OLAP 融合（TiDB TiFlash）、Lakehouse（Iceberg/Hudi/Delta Lake）。
- **按访问方式选型**　订单事务常用关系库，热点键值缓存可用 Redis，文档检索可用 MongoDB，全文检索可用 Elasticsearch。
- **按负载选型**　时序指标可用 InfluxDB，关系路径分析可用 Neo4j，大规模聚合可用 ClickHouse。分布式事务还需比较跨节点延迟与可用性。
- **选型三问**：① 是否需要 ACID 强事务？② 数据规模与增长是否需要**水平扩展**？③ 查询模式是**点查/范围**还是大规模聚合？此外要考虑运维能力、生态兼容（如 MySQL 协议）、成本与国产化要求。
:::

**试一试**　数据库更换物理存储方式，应用仍使用原来的表和字段，体现哪种数据独立性？

<details class="kb-reveal">
<summary>查看解析</summary>

物理数据独立性。内模式变化通过模式与内模式之间的映像隔离，逻辑模式可以不变。

</details>

---

## 第 2 章 关系数据库

### 2.1 关系模型的基本概念（★★★）

| 术语 | 定义 | SQL 对应 |
| --- | --- | --- |
| 域 Domain | 一组具有相同数据类型的值的集合 | 数据类型 + 取值约束 |
| 元组 Tuple | 笛卡尔积中的一个元素 | 一行 / 一条记录 |
| 属性 Attribute | 关系的一列，有属性名和对应的取值域 | 字段 / 列 |
| 关系 Relation | $D_{1} \times D_{2} \times \cdots \times D_{n}$ 的**有限子集**，即元组的集合 | SQL 表允许重复行，需另设约束或去重 |
| 关系模式 | `R(U, D, DOM, F)`，常简写 $R(A_{1}, A_{2}, \cdots, A_{n})$ | `CREATE TABLE` 的表结构 |
| 关系数据库模式 | 全体关系模式的集合 | 数据库 schema |

**模式和实例**　$U$ 是属性集，$D$ 是这些属性使用的域的集合，$DOM$ 指定每个属性的域，$F$ 表示本模式的依赖约束。某一时刻符合模式的元组集合叫关系实例。属性数是度，元组数是基数。

**关系的六条性质**

- 同一列来自同一域。不同列可以同域，但属性名要不同。
- 在按属性名识别的模型里，交换列的展示次序或行的次序不改变关系。
- 元组互不重复。按本课程的 1NF 约定，每个分量是一个原子值。

候选码要求能唯一标识元组，且不能再删去属性。选定主码后检查实体完整性，外码检查参照完整性，取值范围和业务规则另用用户定义约束。

### 2.2 码与三类完整性约束（★★★）

| 码 | 定义 |
| --- | --- |
| 超码 Superkey | 能唯一标识元组的属性集（可能含多余属性） |
| 候选码 Candidate key | 最小的超码（去掉任一属性即不再唯一），可有多个 |
| **主码 Primary key** | 从候选码中选定的一个，用于唯一标识元组 |
| 主属性 / 非主属性 | 包含在**任一候选码**中的属性 / 其余属性 |
| 全码 All-key | 关系模式的全部属性构成候选码 |
| **外码 Foreign key** | 本关系中用于引用另一关系或本关系的**候选码**的属性（组）；可以是候选码的一部分或单独属性，SQL 中通常引用主码或 `UNIQUE` 列 |

| 完整性 | 规则 | 违反示例 |
| --- | --- | --- |
| **实体完整性** | 主码的所有分量均不能取 NULL，**整个主码值（组合）唯一**；联合主键的单独分量可以重复 | 学生表插入两条相同学号 |
| 参照完整性 | 非空外码须匹配被引用的键。InnoDB 中组合外键只要有一列为 NULL，就不要求整组匹配，前提是列允许为空 | SC 表引用不存在的学号 |
| **用户定义完整性** | 针对具体应用的语义约束（NOT NULL/UNIQUE/CHECK/触发器） | 年龄为 −5、成绩 > 100 |

::: danger 易错 · 参照完整性与外码
- 外码**不一定**是本关系主码的一部分，也可以与其他外码组成主码（如 SC 表的 `(Sno, Cno)`）。
- 外码可以为 NULL（表示"暂未关联"），但若该外码同时是主码属性，则不能为 NULL（受实体完整性约束）。
- 违反参照完整性时的处理：`RESTRICT/NO ACTION`（拒绝）、`CASCADE`（级联）、`SET NULL`（置空，相关列须允许 NULL）。
- InnoDB 的可空 `UNIQUE` 列可以存多个 NULL。要把一个候选码落实为唯一且非空的列组，除唯一约束外还需每个分量都设 `NOT NULL`。
:::

### 2.3 关系代数（★★★）

关系代数是**过程化**的查询语言，运算对象与结果都是关系（封闭性）。并、差、交要求两关系**并相容**（属性数目相同且对应域相同）；笛卡尔积不要求两关系相容，但必要时重命名属性以避免歧义。

| 运算 | 记号 | 含义 |
| --- | --- | --- |
| 并 | $R \cup S$ | 属于 $R$ 或 $S$ 的元组（去重） |
| 差 | $R- S$ | 属于 $R$ 但不属于 $S$ 的元组 |
| 交 | $R \cap S$ | 同时属于两者的元组，$R \cap S= R-(R- S)$ |
| 笛卡尔积 | $R \times S$ | $R$ 的每个元组与 $S$ 的每个元组拼接；基数 $=\lvert R\rvert\times\lvert S\rvert$，度数为属性数之和 |
| **选择** | $\sigma_{F}(R)$ | 按条件 $F$ **选行**（水平方向） |
| **投影** | $\pi_{A}(R)$ | 选出指定属性**列**并**去重**（垂直方向） |
| **连接** | $R ⋈_{A\theta B} S$ | $\sigma_{\text{条件}}(R\times S)$；等值连接、自然连接（自动按同名属性等值并去掉重复列） |
| **除** | $R \div S$ | 找出"与 $S$ 中所有值都配对"的 $R$ 中属性值，常用来表达"全部/所有" |

选择筛行，投影取列，连接按条件组合元组。并、交、差要求关系相容，笛卡尔积列出所有配对，除法用于查询满足全部指定条件的对象。

::: tip 工作示例 · 用关系代数写查询（教学库 S / C / SC）
下文用 $S$ 表示 Student、$C$ 表示 Course，$SC$ 表示选课表。先确定要保留的行，再投影出所需列。

1. **CS 系学生姓名**。先选出 CS 系的行。

   $\pi_{\mathrm{Sname}}(\sigma_{\mathrm{Sdept}=\text{'CS'}}(S))$

2. **数据库成绩超过 80 的学生姓名**。先按学号、课程号连接三张表，记为 $J=S\bowtie SC\bowtie C$。

   $\pi_{\mathrm{Sname}}(\sigma_{\mathrm{Cname}=\text{'数据库'}\,\land\,\mathrm{Grade}>80}(J))$

3. **选齐全部课程的学号**。以选课表里出现过的学生为候选，除数为全部课程号。

   $\pi_{\mathrm{Sno,Cno}}(SC)\div\pi_{\mathrm{Cno}}(C)$

4. **一门课也没选的学生姓名**。先用学号做差，得 $U=\pi_{\mathrm{Sno}}(S)-\pi_{\mathrm{Sno}}(SC)$，再查 $\pi_{\mathrm{Sname}}(S\bowtie U)$。若先对姓名做差，可能误删同名学生。

**要点**：自然连接会**自动按同名属性**拼接并去掉重复列；若两表没有同名属性却直接写 `⋈`，结果退化为笛卡尔积，是常见错误。除运算几乎总对应 SQL 中的 `NOT EXISTS … NOT EXISTS` 双重否定或 `GROUP BY + HAVING COUNT` 写法。
:::

**关系演算**用谓词说明元组需要满足什么条件。元组演算用元组变量（如 ALPHA），域演算用分量变量（如 QBE）。在集合语义下，经典关系代数与安全的关系演算表达能力相同。SQL 能表达这些基本查询，因而具有关系完备性，还支持重复行、空值、聚合等。

元组演算写作 $\{t\mid P(t)\}$，域演算写作 $\{x_1,\ldots,x_n\mid P(x_1,\ldots,x_n)\}$。安全性限制变量的取值来源，使查询不依赖数据库之外任意大的域。例如“所有不是在册学生的姓名”若没有候选名单，取补集就没有确定边界。

::: tip 连接运算的三个易漏点
- **等值连接**按指定的列做等值比较，列名可以不同。**自然连接**匹配所有同名列，每对同名列只保留一列。
- **外连接**：左外连接保留左表全部元组、右表无匹配补 NULL；另有右外连接、全外连接（MySQL 不直接支持 FULL OUTER JOIN；可用左连接结果 UNION ALL 右表未匹配的行，避免 UNION 误删重复记录）。
- **悬浮元组**：自然连接中因无匹配而被丢弃的元组；外连接正是为保留它们。
:::

### 2.4 关系代数与 SQL 对照

| 关系代数 | SQL |
| --- | --- |
| $\sigma_{F}(R)$ | `SELECT * FROM R WHERE F` |
| $\pi_{A}(R)$ | `SELECT DISTINCT A FROM R` |
| $R \cup S$ | `SELECT … FROM R UNION SELECT … FROM S` |
| $R- S$ | `SELECT … FROM R EXCEPT SELECT … FROM S`（MySQL 8.0.31 起原生支持，更早版本模拟集合差时，外层用 `SELECT DISTINCT` 去重，相关 `NOT EXISTS` 逐列比较。可空列用 MySQL 的 `<=>`，使两个 NULL 也能匹配） |
| $R \cap S$ | `INTERSECT`（MySQL 8.0.31 起原生支持，更早版本用 `INNER JOIN` / `IN`） |
| $R \times S$ | `CROSS JOIN` |
| `R ⋈ S` | 自然连接用 `NATURAL JOIN`。用 `JOIN ... ON` 时要写全同名列条件并选出不重复的列 |
| `R ÷ S` | 双重 `NOT EXISTS` 或 `GROUP BY + HAVING COUNT(DISTINCT)` |
| $\gamma_{G, agg}(R)$ | `SELECT G, agg(…) FROM R GROUP BY G`（分组聚合是关系代数的扩展） |

<div class="study-case">

**例题 · 除运算的两种 SQL 写法**

查询「选修了全部课程的学生学号」：

<details class="kb-reveal">
<summary>查看解析</summary>

```sql
-- 写法 A：双重否定（严格对应除运算）
SELECT DISTINCT s.Sno FROM SC s
WHERE NOT EXISTS (
  SELECT 1 FROM Course c
  WHERE NOT EXISTS (SELECT 1 FROM SC x WHERE x.Sno=s.Sno AND x.Cno=c.Cno));
-- 写法 B：计数法（假定 Course.Cno 唯一且 SC.Cno 有有效外键；与 A 一样以 SC 中已有学号为候选）
SELECT Sno FROM SC GROUP BY Sno
HAVING COUNT(DISTINCT Cno) = (SELECT COUNT(*) FROM Course);
```

若题目以全体学生为候选，把写法 A 的外层 `FROM SC s` 改成 `FROM Student s`。当没有任何课程时，所有在册学生都符合“没有漏选”的条件。计数法需用 `Student LEFT JOIN SC`，计选课号而非 `COUNT(*)`。

上表中用连接模拟交、差时，须按全部对应列比较并去重。若 SQL 列可空，应考虑用 MySQL 的 `<=>` 使两侧 NULL 能匹配。

教学库上两种写法在本例都返回**空集**（无人选修全部 4 门课）。若课程只剩 1、2、3 且有效选课表也相应调整，李勇（选 1、2、3）才会被选出。

</details>

</div>

**试一试**　一名学生可选多门课，每门课可有多名学生，且同一门课只能选一次。选课表能只用学号作主键吗？

<details class="kb-reveal">
<summary>查看解析</summary>

不能。学号会重复，可用学号和课程号组成联合主键。两列还分别引用学生表与课程表。

</details>

---

## 第 3 章 SQL 的基本概念和 MySQL 简介

### 3.1 SQL 的特点与分类（★★★）

SQL（Structured Query Language）是关系数据库的**标准语言**，集 DDL、DML、DQL、DCL 于一体，高度非过程化（说「要什么」而非「怎么取」），面向集合操作，可独立使用也可嵌入宿主语言。

| 类别 | 全称 | 主要语句 | 作用对象 |
| --- | --- | --- | --- |
| **DDL** 数据定义 | Data Definition Language | `CREATE / ALTER / DROP / TRUNCATE` | 表、视图、索引、数据库等**结构** |
| **DML** 数据操纵 | Data Manipulation Language | `INSERT / UPDATE / DELETE` | 表中的数据 |
| **DQL** 数据查询 | Data Query Language | `SELECT`（有时归入 DML） | 数据检索 |
| **DCL** 数据控制 | Data Control Language | `GRANT / REVOKE` | 权限 |
| **TCL** 事务控制 | Transaction Control Language | `START TRANSACTION / COMMIT / ROLLBACK / SAVEPOINT` | 事务 |

数据定义改变结构，数据操纵读写记录，权限语句管理访问，事务语句控制提交或回滚。MySQL 接收查询后解析、优化并执行，通过存储引擎访问记录。

::: tip TCL 与 DDL 隐式提交：两个易漏要点
- **MySQL 的普通 DDL** 多会隐式提交。`TRUNCATE TABLE` 清表、重置自增起点，不能用 `ROLLBACK` 撤销。InnoDB 的 `DELETE` 在事务提交前可以回滚。
- **原子 DDL** 让受支持的定义操作在崩溃恢复后全部生效或全部撤销。它不赋予用户回滚 DDL 的能力。
:::

### 3.2 MySQL 体系结构与一条 SQL 的执行路径（★★★）

客户端 → 连接与认证 → SQL 解析、优化和执行 → 存储引擎 → 数据页与日志。MySQL 8.0 已移除服务层查询缓存，InnoDB 仍有缓冲池缓存数据页。

| 步骤 | 做什么 |
| --- | --- |
| 连接 | 建立连接并认证，例如通过 TCP 或本地套接字。表和列权限的变化在下一请求生效，库级通常在下一次 `USE`，静态全局权限需新连接，动态全局权限可立即生效 |
| 解析 | 做词法与语法分析，形成解析树 |
| 预处理 | 解析表名和列名、检查语义与权限，处理视图引用 |
| **优化** | 基于代价选择索引、决定连接顺序与算法、改写子查询；`EXPLAIN` 可查看执行计划 |
| 执行 | 调用存储引擎 API 逐行取数，返回结果集 |

::: danger 易错 · SQL 标准与 MySQL 方言
- SQL 标准用 `||` 拼接字符串，MySQL 用 `CONCAT()`（除非开启 `PIPES_AS_CONCAT`）。
- MySQL 的 `LIMIT n OFFSET m`（或 `LIMIT m, n`）是方言，标准 SQL 用 `OFFSET … FETCH FIRST … ROWS ONLY`。
- 反引号 `` ` `` 是 MySQL 标识符引用符，标准 SQL 用双引号；字符串统一用单引号。
- `ONLY_FULL_GROUP_BY` 默认开启。非聚合列需要出现在分组列中、能由分组列唯一确定，或符合单值限制等条件。它和控制非法值处理的严格模式是不同开关。
:::

### 3.3 MySQL 8.0 重要新特性

| 特性 | 说明 |
| --- | --- |
| **CTE 与递归 CTE** | `WITH cte AS (…) SELECT …`；`WITH RECURSIVE` 处理树形/层级数据 |
| **窗口函数** | `ROW_NUMBER()`、`RANK`、`DENSE_RANK`、`LAG`、`LEAD`、`SUM() OVER(PARTITION BY …)`，不折叠行 |
| JSON 增强 | JSON 类型在 5.7 已引入。8.0 增加 `JSON_TABLE` 等，8.0.13 起支持函数索引，例如对提取且转为可索引类型的值建索引 |
| 角色、原子 DDL、降序索引、不可见索引 | 权限批量管理、DDL 崩溃安全、排序优化、索引灰度下线 |
| 默认排序规则 `utf8mb4_0900_ai_ci` | `utf8mb4` 最多用 4 字节编码一个字符，`ai` 忽略重音差异，`ci` 忽略大小写差异 |
| 移除查询缓存 | 高并发下命中率低且锁竞争严重，改用应用层缓存（Redis） |
| 检查约束、执行计划和不可见列 | 8.0.16 起执行 `CHECK`，8.0.18 起支持 `EXPLAIN ANALYZE`，8.0.23 起支持不可见列 |

::: tip 工作示例 · 窗口函数：每系选课成绩排名（每条选课记录单独排名；不是学生综合成绩）
```sql
SELECT Sno, Cno, Sdept, Grade,
       RANK() OVER (PARTITION BY Sdept ORDER BY Grade DESC) AS rk
FROM SC JOIN Student USING(Sno)
WHERE Grade IS NOT NULL;
```
`RANK` 并列后跳号（1、1、3），`DENSE_RANK` 不跳号（1、1、2）。`ROW_NUMBER` 逐条编号，想让同分记录的编号可复现，需再按学号、课程号等打破并列。窗口内排序不保证结果集显示顺序。
:::

**试一试**　创建课程表和向课程表插入一行，分别属于哪类 SQL 操作？

<details class="kb-reveal">
<summary>查看解析</summary>

CREATE TABLE 定义表结构，属于 DDL。INSERT 写入数据，属于 DML。

</details>

---

## 第 4 章 数据库的创建和管理

### 4.1 存储引擎（★★★）

**存储引擎**决定数据如何存储、如何建索引、如何更新与查询，是 MySQL 插件式体系的核心。

| 引擎 | 事务 | 锁粒度 | 外键 | 索引结构 | 适用 |
| --- | --- | --- | --- | --- | --- |
| InnoDB（MySQL 5.5+ 默认） | ✔ ACID | **行锁** + MVCC | ✔ | 聚簇 B+树 | OLTP、高并发写、需事务/崩溃恢复 |
| MyISAM | ✘ | 表锁 | ✘ | 非聚簇 B 树索引 | 只读/读多写少、全文索引（旧版）、`COUNT(*)` 快 |
| MEMORY | ✘ | 表锁 | ✘ | 默认哈希，也支持 B 树 | 临时表、缓存；重启丢数据 |
| ARCHIVE | ✘ | 行锁 | ✘ | 自增列可建索引 | 压缩归档日志，只支持 INSERT/SELECT |
| CSV | ✘ | 表锁 | ✘ | — | 以 CSV 文件存，便于交换 |

```sql
SHOW ENGINES;                                   -- 查看支持的引擎
SHOW VARIABLES LIKE 'default_storage_engine';  -- 查看默认引擎
CREATE TABLE t (id INT) ENGINE = InnoDB;       -- 建表时指定
-- ALTER TABLE t ENGINE = MyISAM;        -- 转换会重建表，且失去事务支持
```
InnoDB 的四大特性：事务（ACID）、行级锁、外键、崩溃恢复（redo/undo）；这也是它与 MyISAM 最常考的区别。

存储引擎影响事务、锁和索引能力，字符集决定编码，排序规则决定字符串如何比较。排查乱码时分别检查连接、库、表和列的配置。

::: tip 深挖 · InnoDB 索引底层：B+树、聚簇索引与回表
**B+ 树为何适合范围查询**　内部页用键和指针导航，一个页能指向很多子页。叶页之间有序相连，找到范围起点后可沿叶页扫描。树高取决于行宽、键宽和页填充情况，实际磁盘读取次数还取决于缓存命中。

**聚簇索引（clustered index） vs 二级索引**：
- **聚簇索引**　InnoDB 按主键、首个各列都非空的唯一索引、隐式 6 字节行号的顺序确定聚簇键。每张表只有一棵聚簇索引，叶页存行记录，大字段可能放在页外。
- **二级索引**　常规二级 B+ 树的叶记录含索引列和定位行所需的聚簇键。普通索引与唯一索引都可能是二级索引。
- **回表**：用二级索引查到主键后，还要再查一次聚簇索引才能拿到完整行 → 两次 B+树查找。**覆盖索引**（查询列都包含在索引里，用 `EXPLAIN` 看到 `Using index`）通常可减少回表，是重要优化手段。

**可能使普通 B+ 树范围查找无法利用索引的情形**：对列做函数/运算、隐式类型转换、以通配符开头的 `LIKE '%x'`、不满足最左前缀、`OR` 连接非索引列。可用 `EXPLAIN` 看 `type` 列（如 `system`、`const`、`eq_ref`、`ref`、`range`、`index`、`ALL`）判断，但不代表一定不能使用任何索引；函数索引、覆盖扫描、Index Merge、Skip Scan 等与版本和成本有关。

**页与缓冲池**：InnoDB 默认页 16KB，数据按页读写；Buffer Pool 缓存热点页，命中则免磁盘 I/O。索引设计的核心就是**减少访问的页数**。
:::

### 4.2 数据库管理语句（★★）

```sql
CREATE DATABASE IF NOT EXISTS teaching
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_0900_ai_ci;      -- MySQL 8.0 默认
SHOW DATABASES;
SHOW CREATE DATABASE teaching;
ALTER DATABASE teaching DEFAULT CHARACTER SET utf8mb4;
USE teaching;
-- DROP DATABASE IF EXISTS teaching;    -- 删除整库，仅在确实要清理实验库时单独执行
```

| 概念 | 说明 |
| --- | --- |
| 字符集 charset | 字符与二进制编码的映射；MySQL 的 `utf8` 实为 **utf8mb3**（最多 3 字节），**存不了 emoji 与部分生僻字**，应统一用 **utf8mb4**（每字符最多 4 字节） |
| 校对规则 collation | 同一字符集内比较与排序的规则；`_ci` 大小写不敏感、`_cs` 敏感、`_bin` 按二进制比较 |
| 层级 | 服务器 → 数据库 → 表 → 列，未显式指定时逐层继承 |

::: danger 易错 · 字符集与建库
- `DROP DATABASE` 会删除库中**所有表与数据**且不可回滚；生产环境必须先备份。
- 「改了库的默认字符集」**不会**自动转换已有表/列的字符集，需 `ALTER TABLE … CONVERT TO CHARACTER SET utf8mb4`。
- 关联列的字符集或排序规则不兼容，可能发生隐式转换、无法按预期用索引，甚至报 `Illegal mix of collations`。统一字符集后仍要检查排序规则。
:::

**试一试**　连接 MySQL 后，在不限定库名的情况下建表，怎样先确认当前选择的数据库？

<details class="kb-reveal">
<summary>查看解析</summary>

执行 `SELECT DATABASE();` 检查当前默认库。若尚未选库，先用 USE 指定，或在表名前显式写出库名。

</details>

---

## 第 5 章 数据表的管理和表中数据操纵

### 5.1 常用数据类型（★★）

| 类别 | 类型 | 要点 |
| --- | --- | --- |
| 整数 | `TINYINT`、`SMALLINT`、`MEDIUMINT`、`INT`、`BIGINT` | 依次占 1、2、3、4、8 字节。旧写法 `INT(11)` 的 11 是显示宽度，不限制数值范围，8.0.17 起不再推荐 |
| 定点/浮点 | `DECIMAL(M,D)` / `FLOAT` / `DOUBLE` | M 为总位数，D 为小数位数。金额可用 `DECIMAL(10,2)` 或整数分，浮点数不适合精确记账 |
| 字符串 | `CHAR(n)` / `VARCHAR(n)` / `TEXT` / `BLOB` | `CHAR` 定长、末尾空格处理不同；`VARCHAR` 变长需 1~2 字节记长度；CHAR/VARCHAR 的 n 在现代 MySQL 中为字符数而非字节数（TEXT/BLOB 类型的长度规则不同） |
| 日期时间 | `DATE / TIME / DATETIME / TIMESTAMP / YEAR` | `TIMESTAMP` 按会话时区与 UTC 相互转换，基础 4 字节，范围约 1970–2038。`DATETIME` 保留日期时间字段，不随读取会话的时区改变 |
| 枚举集合 | `ENUM / SET` | `ENUM` 单选，按序号存。`SET` 可从预定义成员中选零个或多个 |
| 其他 | `JSON`（5.7+）、`BOOLEAN`（=TINYINT(1)）、`BIT` | `JSON` 列可用 Generated Column + 索引优化 |

> **DATETIME 存储口径**：MySQL 5.6.4+ 的 `DATETIME` 通常占 **5 字节**；`DATETIME(p)` 再按小数秒精度 p 增加 **0/1/2/3 字节**（p=0 加 0，p=1~2 加 1，p=3~4 加 2，p=5~6 加 3，依据 MySQL 官方存储要求表）。传统教材/旧版常写 8 字节；考试按题设口径作答。

先按业务范围选类型。主键标识行，外键约束引用，唯一约束限制重复，非空约束排除空值，默认值处理省略输入，检查约束验证条件。默认值本身不限制显式输入。

### 5.2 六类列约束与建表（★★★）

| 约束 | 写法 | 作用 |
| --- | --- | --- |
| `PRIMARY KEY` | 列级或表级 | 实体完整性；自动 `NOT NULL` + `UNIQUE`；**每表最多一个**（可组合多列） |
| `FOREIGN KEY … REFERENCES …` | 表级 | 参照完整性；建议被参照列为主键或唯一非空键，两表均需支持外键。旧版 InnoDB 非唯一被引用索引为非标准扩展，8.4 默认限制且已废弃 |
| `UNIQUE` | 列级/表级 | 唯一性；**允许多个 `NULL`**（MySQL） |
| `NOT NULL` | 列级 | 禁止 `NULL` |
| `DEFAULT` | 列级 | 未给值时填默认值 |
| `CHECK` | 列级/表级 | 检查约束（MySQL 8.0.16 起生效；条件需为 TRUE 或 UNKNOWN，若也要拒绝 NULL 另加 NOT NULL） |


```sql
-- 在空的教学库中建表，Student、Course、SC 的外键列须有兼容的类型、字符集和排序规则
CREATE TABLE Student (
  Sno   CHAR(7)      PRIMARY KEY,
  Sname VARCHAR(20)  NOT NULL,
  Ssex  ENUM('男','女'),  -- 未知时允许 NULL
  Sage  SMALLINT     CHECK (Sage BETWEEN 10 AND 60),
  Sdept VARCHAR(20)  DEFAULT 'CS'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE Course (
  Cno     CHAR(2) PRIMARY KEY,
  Cname   VARCHAR(40) NOT NULL UNIQUE,
  Ccredit SMALLINT NOT NULL DEFAULT 2 CHECK (Ccredit > 0)
);

CREATE TABLE SC (
  Sno   CHAR(7) NOT NULL,
  Cno   CHAR(2) NOT NULL,
  Grade SMALLINT CHECK (Grade BETWEEN 0 AND 100),
  PRIMARY KEY (Sno, Cno),                       -- 组合主码
  CONSTRAINT fk_sc_s FOREIGN KEY (Sno) REFERENCES Student(Sno)
      ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_sc_c FOREIGN KEY (Cno) REFERENCES Course(Cno)
      ON DELETE RESTRICT
);
```

**表结构维护**　`AUTO_INCREMENT` 是自增属性，InnoDB 要求它位于某个索引的第一列。修改列定义时要重写要保留的属性，例如下面的 `NOT NULL`。
```sql
DESC Student;                                        -- 或 SHOW COLUMNS FROM Student;
ALTER TABLE Student ADD COLUMN Semail VARCHAR(50);
ALTER TABLE Student MODIFY COLUMN Sname VARCHAR(30) NOT NULL;
ALTER TABLE Student CHANGE COLUMN Semail Email VARCHAR(60);
ALTER TABLE Student DROP COLUMN Email;
ALTER TABLE Student RENAME TO Stu;
ALTER TABLE Stu RENAME TO Student;                    -- 恢复下一节要用的表名
-- DROP TABLE IF EXISTS SC;                          -- 清理实验时先删子表，后续练习仍要用它
```

### 5.3 数据操纵 DML（★★★）

```sql
-- 接 5.2 中的空表。临时表只在本连接内存在，创建后再开始事务
CREATE TEMPORARY TABLE Stu_CS (Sno CHAR(7) PRIMARY KEY, Sname VARCHAR(30));
START TRANSACTION;
INSERT INTO Student(Sno,Sname,Ssex,Sage,Sdept) VALUES
  ('2021001','李勇','男',20,'CS'),
  ('2021002','刘晨','女',19,'CS');
INSERT INTO Student VALUES ('2021003','王敏','女',18,'MA');  -- 省略列名须按表结构全列顺序给值
INSERT INTO Stu_CS(Sno,Sname) SELECT Sno,Sname FROM Student WHERE Sdept='CS';  -- 插入查询结果

INSERT INTO Course(Cno,Cname) VALUES ('1','数据库');
INSERT INTO SC(Sno,Cno,Grade) VALUES ('2021001','1',40),('2021002','1',NULL);
UPDATE Student SET Sage = Sage + 1 WHERE Sdept = 'CS';
UPDATE SC SET Grade = ROUND(Grade * 1.05) WHERE Cno = '1' AND Grade < 60;

SELECT Sno,Grade FROM SC ORDER BY Sno;                 -- 42 和 NULL
DELETE FROM SC WHERE Grade IS NULL;
DELETE FROM Student WHERE Sno = '2021003';
ROLLBACK;                                             -- 撤销本例数据变更，留下三张空表
DROP TEMPORARY TABLE Stu_CS;
-- TRUNCATE TABLE tmp_log;   -- 另例，只适用于允许彻底清空的独立实验表
```

::: danger 易错 · DELETE / TRUNCATE / DROP
| 比较项 | DELETE | TRUNCATE | DROP |
| --- | --- | --- | --- |
| 类型 | DML | **DDL** | DDL |
| 可带 WHERE | ✔ | ✘ | ✘ |
| 可回滚（普通 InnoDB 表，未提交） | ✔ | **✘（隐式提交）** | ✘ |
| 表结构及自增 | 保留表，通常不重置自增 | 保留表，重置自增 | 删除表定义及数据 |
| 触发 DELETE 触发器 | ✔ | ✘ | ✘ |

`DELETE` 后页内空间可能被复用，文件不一定变小。被其它表外键引用的 InnoDB 表通常不能直接 `TRUNCATE`。

更新或删除前先用相同条件 `SELECT` 核对目标。`sql_safe_updates=1` 可以拦下一部分没有键条件或行数限制的更新和删除。
:::

**试一试**　表中已有两名同名学生，更新其中一人的分数为什么要带学号和课程号？

<details class="kb-reveal">
<summary>查看解析</summary>

姓名不能唯一定位记录。若一行代表一名学生的一门课，就应按这两个键限定目标，更新前先用相同条件查询核对。

</details>

---

## 第 6 章 数据表中的数据查询

本章和综合查询题共用第 5 章的三张表。下列练习数据可复现查询结果，含 4 名学生、4 门课和 7 条选课记录。其中王敏已选课，成绩暂缺。

<details class="kb-reveal">
<summary>展开教学库练习数据</summary>

在独立练习库中执行第 5 章的三条建表语句，再向空表插入以下数据。若已做过增删改示例，请另用空表，避免主键重复或记录不一致。

```sql
INSERT INTO Student(Sno,Sname,Ssex,Sage,Sdept) VALUES
  ('2021001','李勇','男',20,'CS'),
  ('2021002','刘晨','女',19,'CS'),
  ('2021003','王敏','女',18,'MA'),
  ('2021004','张立','男',19,'IS');

INSERT INTO Course(Cno,Cname,Ccredit) VALUES
  ('1','数据库',4), ('2','数学',2),
  ('3','数据结构',3), ('4','操作系统',3);

INSERT INTO SC(Sno,Cno,Grade) VALUES
  ('2021001','1',92), ('2021001','2',85), ('2021001','3',88),
  ('2021002','1',78), ('2021002','2',90),
  ('2021003','3',NULL), ('2021004','2',65);
```

执行 `SELECT COUNT(*), COUNT(Grade) FROM SC;` 应得到 7 和 6。前者数记录，后者只数成绩非空的记录。

</details>

### 6.1 SELECT 语法与真正的执行顺序（★★★）

```sql
-- 下列为语法示意，方括号中的部分可选
SELECT [ALL|DISTINCT] <目标列表达式> [AS 别名], ...
FROM <表名/视图> [JOIN … ON …]
[WHERE <行条件>]
[GROUP BY <分组列>]
[HAVING <组条件>]
[ORDER BY <排序列> [ASC|DESC]]
[LIMIT <行数> [OFFSET <偏移>]];
```

**按逻辑顺序手算**　以下顺序描述查询语义，优化器可在保持结果不变的前提下改变实际执行计划。

```text
① FROM / JOIN      按 ON 条件配对，外连接再补入未匹配的保留行
② WHERE            对每一行做行级过滤（此时不能用聚合函数与 SELECT 别名）
③ GROUP BY         分组
④ HAVING           对每一组过滤（可用聚合函数；一般不能用 SELECT 别名，MySQL 扩展允许）
⑤ SELECT           计算目标列表达式（含窗口函数），再按需 DISTINCT 去重
⑥ ORDER BY         排序（可用别名）
⑦ LIMIT/OFFSET     取前若干行
```

没有 `GROUP BY` 时也能对整体聚合。例如 `SELECT COUNT(*) FROM SC HAVING COUNT(*) > 5` 将整表作为一组，有 7 条记录就返回 7，若只有 5 条则不返回行。

::: tip 工作示例 · 单表与分组查询（含实际结果）
```sql
-- ① 条件查询：CS 系且年龄小于 20 的学生
SELECT Sname, Sage FROM Student WHERE Sdept='CS' AND Sage<20;
-- 结果：刘晨 | 19

-- ② 分组 + HAVING：人数不少于 2 的系及其平均年龄
SELECT Sdept, COUNT(*) AS n, AVG(Sage) AS avg_age
FROM Student GROUP BY Sdept HAVING COUNT(*) >= 2;
-- 结果：CS | 2 | 19.5

-- ③ 聚合函数忽略 NULL
SELECT COUNT(*) AS all_rows, COUNT(Grade) AS graded FROM SC;
-- 结果：7 | 6   （COUNT(*) 计全部行，COUNT(列) 跳过 NULL）

-- ④ DISTINCT + 排序 + 分页
SELECT DISTINCT Sdept FROM Student ORDER BY Sdept ASC LIMIT 2;
-- 结果：CS / IS
```
**常见陷阱**：`WHERE Grade <> NULL` 永远为空（NULL 比较结果是 UNKNOWN），必须写 `Grade IS NOT NULL`；`AVG` 同样忽略 NULL，若想把 NULL 当 0 应写 `AVG(COALESCE(Grade,0))`。
:::

| 常用谓词 / 函数 | 说明 |
| --- | --- |
| `BETWEEN a AND b` / `IN(…)` / `LIKE '模式'` | 闭区间 / 集合 / 模糊匹配（`%` 任意串、`_` 单字符，`ESCAPE` 转义） |
| `IS NULL` / `IS NOT NULL` | 判空 |
| `COUNT / SUM / AVG / MAX / MIN` | 聚合函数，除 `COUNT(*)` 外都**忽略 `NULL`**；`SUM` 遇全 `NULL` 返回 `NULL` |
| `AND / OR / NOT` | 三值逻辑：`TRUE` / `FALSE` / **`UNKNOWN`**，`WHERE` 只保留结果为 `TRUE` 的行 |
| `CASE WHEN … THEN … ELSE … END` | 条件表达式（可实现行列转换、分组打标） |
| `COALESCE / IFNULL` | 用默认值替换 `NULL` |

### 6.2 多表连接（★★★）

表连接后行数为什么变多？

同一客户在左表有 2 条订单，在右表有 3 条记录，只按客户号做内连接就会得到 $2\times3=6$ 行。用 [pandas 合并表格](python.md#_6-3-数据变形与表合并)时也先检查连接键是否唯一。

| 连接 | 结果 | 记忆 |
| --- | --- | --- |
| `INNER JOIN … ON` | 所有满足条件的行对 | 两边同键各有多行时会相乘 |
| `LEFT [OUTER] JOIN` | 左表全部 + 右表匹配（无匹配补 NULL） | 左表不丢 |
| `RIGHT [OUTER] JOIN` | 右表全部 + 左表匹配 | 右表不丢 |
| `CROSS JOIN` | 笛卡尔积 | 无匹配条件时两表逐行配对 |
| 自连接 | 表与自身连接，须起别名 | 查「同系」「上下级」 |
| `UNION / UNION ALL` | 纵向合并结果集（列数相同、对应列类型兼容） | `UNION` 会去重，可能有去重/排序开销，但 SQL 不保证最终结果有序，需 `ORDER BY`；`UNION ALL` 不去重、通常更快 |

内连接保留匹配组合，左连接还保留未匹配的左表行。右表过滤条件从 ON 移入 WHERE 后，可能排除补空行。UNION 默认去重，UNION ALL 保留重复。

::: tip 工作示例 · 三表连接与 LEFT JOIN 的 NULL 陷阱（含实际结果）
```sql
-- ① 选修「数据库」且成绩 > 80 的学生姓名（三表内连接）
SELECT s.Sname, sc.Grade
FROM Student s
JOIN SC sc     ON s.Sno = sc.Sno
JOIN Course co ON sc.Cno = co.Cno
WHERE co.Cname = '数据库' AND sc.Grade > 80;
-- 结果：李勇 | 92

-- ② 统计每名学生的选课门数（可保留未选课的学生）
SELECT s.Sname, COUNT(sc.Cno) AS cnt
FROM Student s LEFT JOIN SC sc ON s.Sno = sc.Sno
GROUP BY s.Sno, s.Sname ORDER BY cnt DESC, s.Sno;
-- 结果：李勇 3 / 刘晨 2 / 王敏 1 / 张立 1
```
**要数的是匹配的选课记录。** 因此应数右表中匹配时保证非空的课程号。王敏已选课但成绩为空，`COUNT(sc.Cno)` 为 1，`COUNT(sc.Grade)` 为 0。

若再加入一名未选课的新生，左连接仍为他保留一行。此时 `COUNT(*)` 为 1，`COUNT(sc.Cno)` 才是需要的 0。
:::

### 6.3 子查询与集合运算（★★★）

| 类型 | 写法 | 说明 |
| --- | --- | --- |
| 标量子查询 | `WHERE Sage > (SELECT AVG(Sage) FROM Student)` | 至多一行一列（无行返回 NULL，多行报错） |
| `IN` 子查询 | `WHERE Sno IN (SELECT Sno FROM SC …)` | 标量 IN 对应一列，行数可为零；含 NULL 时小心 |
| 比较 + `ANY/ALL` | `> ANY(…)`（存在一个小于它的值）/ `> ALL(…)`（大于返回的每个值） | 非空且无 NULL 的子查询分别等价于 > MIN / > MAX；空集 ANY 为假、ALL 为真，NULL 需考虑三值逻辑 |
| `EXISTS` 相关子查询 | `WHERE EXISTS (SELECT 1 FROM SC WHERE …)` | 判断是否存在行（优化器可改写为半连接等，无须保证逐行执行） |
| `NOT EXISTS` 双重否定 | 表达「全部 / 所有」 | 对应关系代数除运算 |
| 派生表 / CTE | `FROM (SELECT …) AS t` / `WITH cte AS (...)` | MySQL 8.0 支持 CTE 与窗口函数 |

::: tip 工作示例 · 子查询与「全部」表达（含实际结果）
```sql
-- ① 有成绩高于全体平均成绩的学生姓名
SELECT Sname FROM Student
WHERE Sno IN (SELECT Sno FROM SC WHERE Grade > (SELECT AVG(Grade) FROM SC));
-- 结果：李勇 / 刘晨

-- ② 无人选修的课程（NOT EXISTS）
SELECT Cname FROM Course co
WHERE NOT EXISTS (SELECT 1 FROM SC sc WHERE sc.Cno = co.Cno);
-- 结果：操作系统

-- ③ 选修了全部课程的学生：完整两种写法见 2.4，本例结果为空集
--    需要姓名时连接 Student 后投影 Sname（勿把学号查询与姓名查询混写）
```
**易错**。标量 `x NOT IN (1,2,NULL)` 等价于 `x<>1 AND x<>2 AND x<>NULL`。当 `x=1` 时是 `FALSE`，当 `x=3` 时为 `UNKNOWN`，单独作 `WHERE` 条件时两行都被过滤。空子查询则使 `NOT IN` 为真。查无匹配记录时可用相关 `NOT EXISTS`，若外层键也可为空，要明确是否加 `x IS NOT NULL`。
:::

::: tip 查询优化与执行计划
读 `EXPLAIN SELECT …` 时，按四个问题看执行计划。

1. **怎样访问数据？** 看 `type`。常见类型有 `system`、`const`、`eq_ref`、`ref`、`range`、`index` 和 `ALL`。其中 `ALL` 表示全表扫描。
2. **用了哪个索引？** `possible_keys` 列出候选索引，`key` 显示实际使用的索引。
3. **预计扫描多少行？** 看 `rows`，注意这是估计值。
4. **还有哪些操作？** 看 `Extra`。`Using index` 表示覆盖索引，`Using filesort` 表示额外排序，`Using temporary` 表示使用临时表。
可能阻止高效索引范围定位的典型原因：对索引列做函数/运算（`WHERE YEAR(date)=2024`）、隐式类型转换（字符串列传数字）、`LIKE '%abc'` 前置通配、违反最左前缀、`OR` 连接非索引列、优化器判断全表扫描更便宜。改写目标：使谓词可索引化，并以实际执行计划验证；例如日期范围写为半开区间，不能把使用索引与执行一定更快画等号。

**查询处理**　分析语句、检查名称与权限、优化、执行。代数优化会改写表达式，物理优化会选索引和连接算法。

能保持语义时可把过滤和列裁剪提前。把 `EXISTS` 改成普通连接前，先检查右侧会不会匹配多行。是否物化重复用到的结果，要比较重算与临时存储的代价。
:::

::: danger 易错 · 查询章
- 同一查询层的 `WHERE` 不能直接用本层聚合函数与 `SELECT` 定义的别名；`HAVING` 才用于组过滤。
- `ONLY_FULL_GROUP_BY` 下 SELECT 中非聚合表达式应是分组列、函数依赖于分组列或由适用约束限定为单值；否则报错。
- `ORDER BY` 默认 ASC，`NULL` 在 MySQL 升序中排**最前**（Oracle 中排最后）。
- `LIMIT` 配合能确定完整顺序的 ORDER BY 才有确定的前 N 名；并列时可追加唯一键作排序次键。
- `UNION` 会去重且可能有去重/排序开销，但 SQL 不保证最终结果有序，需 `ORDER BY`；要保留重复或能保证无重复时可用 `UNION ALL`。
:::

### 6.4 NULL 与三值逻辑（贯穿查询、约束、索引）

```text
SQL 逻辑值：TRUE / FALSE / UNKNOWN
NULL = NULL        → UNKNOWN（不是 TRUE！）
NOT UNKNOWN        → UNKNOWN
FALSE AND UNKNOWN  → FALSE
TRUE  OR  UNKNOWN  → TRUE
WHERE 只保留 TRUE 的行，FALSE 与 UNKNOWN 都被丢弃
```

| 场景 | 陷阱 | 正确写法 |
| --- | --- | --- |
| 判空 | `WHERE col = NULL` 恒空 | `col IS NULL` / `IS NOT NULL` |
| 聚合 | `SUM/AVG/MAX/MIN/COUNT(col)` 忽略 `NULL` | 需当 0 时用 `COALESCE(col,0)`；`COUNT(*)` 计全部行 |
| `NOT IN` | 标量 `NOT IN` 子查询含 `NULL` 时，单独作 WHERE 条件不会返回记录 | 改相关 `NOT EXISTS`；留意外层 NULL 的业务语义 |
| 外连接 | 补 `NULL` 的行仍参与 `COUNT(*)` | 用 `COUNT(右表保证非空的列)` |
| 唯一约束 | MySQL 的 `UNIQUE` 允许多个 `NULL` | 需"非空唯一"时显式加 `NOT NULL` |
| 排序 | MySQL 升序时 `NULL` 排最前 | 用 `ORDER BY col IS NULL, col` 控制 |

### 6.5 常见 SQL 书写规范与性能清单

```text
✔ 明确列名，避免 SELECT *
✔ 条件中的列保持"裸列"，不做函数/运算/隐式转换
✔ 按 id 排序的大表深分页改用游标式 WHERE id > last_id ORDER BY id LIMIT n
✔ EXISTS、IN 按语义选择后看计划；无需去重时优先 UNION ALL
✔ 批量插入用多值 INSERT / LOAD DATA，减少往返
✔ 事务尽量短，按固定顺序更新多行，降低死锁概率
✔ 定期 ANALYZE TABLE 更新统计信息，检查慢查询日志
✘ 在生产库直接跑无 WHERE 的 UPDATE/DELETE（先 SELECT 验证范围）
✘ 用触发器隐式维护核心业务逻辑（难以排查）
```

**试一试**　学生表左连接选课表。对没有选课的学生分组后，COUNT(*) 和 COUNT(选课表.课程号) 各是多少？

<details class="kb-reveal">
<summary>查看解析</summary>

左连接仍保留一行，COUNT(*) 为 1。右侧课程号是 NULL，按该列计数得到 0。

</details>

---

## 第 7 章 视图和索引

为什么建立索引后，查询计划仍可能选择全表扫描？

### 7.1 视图（★★★）

**普通视图**保存查询定义，结果随基表数据变化。MySQL 可把定义合并到外层查询，也可以先生成临时结果再读取。

```sql
CREATE VIEW v_CS_Student AS
  SELECT Sno, Sname, Sage FROM Student WHERE Sdept = 'CS'
  WITH CASCADED CHECK OPTION;
SELECT * FROM v_CS_Student WHERE Sage >= 19;
SHOW CREATE VIEW v_CS_Student;
ALTER VIEW v_CS_Student AS
  SELECT Sno, Sname FROM Student WHERE Sdept='CS' WITH CASCADED CHECK OPTION;
-- DROP VIEW IF EXISTS v_CS_Student;       -- 清理视图不会删除基表数据
```

| 优点 | 说明 |
| --- | --- |
| 简化查询 | 把复杂的多表连接/子查询封装成一张「表」 |
| **逻辑独立性** | 若可保持原接口，基表变化时改视图定义即可，应用仍可沿用原查询 |
| 安全 | 只暴露允许的行与列，隐藏敏感字段 |
| 定制视角 | 不同用户看到不同的数据子集 |

**能否更新**　`DISTINCT`、分组、聚合、窗口函数或 `UNION` 等会使视图不可更新。部分可合并的内连接视图能更新其中一张表的列。表达式列本身不能直接赋值，其他基表列仍可能可改。能更新也不保证能插入。

**检查范围**　`WITH CHECK OPTION` 限制经视图插入或修改后的行须满足条件。默认的 `CASCADED` 会向下强制检查各层条件。`LOCAL` 检查当前层，底层视图按各自原有规则检查。直接修改基表不会触发视图检查。

### 7.2 索引（★★★）

把联合索引理解成按姓、再按名排序的名单。给出姓，可以定位到一段连续记录。只给名，同名的人可能散在不同的姓下面。这就是看执行计划时先检查索引列顺序的原因。

索引是辅助数据定位的数据结构（B+树有序，哈希索引不保证有序；InnoDB 聚簇索引叶节点直接存数据），用于加速检索；本质是「以空间换时间 + 以写入代价换读取速度」。

| 分类维度 | 类型 | 特点 |
| --- | --- | --- |
| 数据结构 | **B+树**（InnoDB 默认）、HASH（MEMORY / 自适应哈希）、全文 FULLTEXT、空间 R-Tree | B+树支持范围查询与排序，HASH 只适等值 |
| 物理存储 | 聚簇索引 / 二级索引 | InnoDB 以聚簇键组织行，普通二级 B+ 树叶记录中也包含聚簇键。若缺所需列就要回表 |
| 逻辑约束 | 普通 / 唯一 UNIQUE / 主键 PRIMARY / 全文 | UNIQUE 自动建唯一索引 |
| 列数 | 单列 / **联合（复合）索引** | 联合索引遵守**最左前缀原则** |

```sql
CREATE INDEX idx_sdept ON Student(Sdept);
-- Course.Cname 已有 UNIQUE 约束，无须再建重复的唯一索引
CREATE INDEX idx_sc ON SC(Sno, Grade);          -- 联合索引
-- ALTER TABLE Student DROP INDEX idx_sdept;   -- 观察计划后再按需删除
SHOW INDEX FROM Student;
EXPLAIN SELECT * FROM Student WHERE Sdept='CS';
```

联合索引按键列依次排序。以 (a,b,c) 为例，固定 a、b 后可按 c 定位。若索引已包含查询所需列，可减少回表。是否使用索引仍看执行计划。

::: tip B+树、最左前缀与覆盖索引原理
**B+ 树**的内部页用于导航，叶页存索引记录。定位第一个匹配值后，可沿叶页按键序扫描。若还要取索引之外的列，可能需要多次回表。

**最左前缀**：联合索引 `(Sdept, Sage, Sno)` 相当于按 `Sdept` 排序，同值内按 `Sage`、`Sno` 排序。
```text
✔ WHERE Sdept='CS'
✔ WHERE Sdept='CS' AND Sage=19
✔ WHERE Sdept='CS' AND Sage>18          （Sage 用范围后，其后的 Sno 不再用于定位）
✘ WHERE Sage=19                          （跳过了最左列）
✘ WHERE Sdept LIKE '%S'                  （前置通配）
```
**覆盖索引**　同一索引包含查询所需的输出列、过滤列等信息，通常可省去取整行的开销。例子中 `SELECT Grade FROM SC WHERE Sno='2021001'` 可由 `(Sno,Grade)` 覆盖。另加一个未被覆盖的条件就可能需要回表。

**索引不是越多越好**：每个索引都要占用磁盘、在 `INSERT/UPDATE/DELETE` 时维护 B+树、并参与优化器代价估算；高频写入表应克制建索引，优先给「高选择性 + 高频 WHERE/ORDER BY/JOIN 列」建。
:::

> **跨科提示**：B+树节点/页衔接 [操作系统](/notes/os.html) 的磁盘块与 Buffer Pool 页缓存；$O(\log n)$ 按页访问计，真实耗时还取决于 [组成原理](/notes/coa.html) 的 Cache/AMAT。

::: danger 易错 · 索引
- 主键自动建聚簇索引；没有显式主键时 InnoDB 选第一个非空唯一索引，再没有就生成隐藏 `rowid`。
- 二级 B+ 树还要记录聚簇键。为减少二级索引体积，可在满足业务约束的前提下选较短的主键。
- `WHERE` 中对索引列使用函数、隐式类型转换、`!= / NOT IN`（多数情况）、前置 `%` 可能妨碍普通 B+ 树的范围定位，但仍可能扫描覆盖索引。用 `EXPLAIN` 核对访问方式和实际选用的索引。
- `NULL` 值也可以被索引；但低选择性列（如性别）建单列索引通常无用（优化器宁可全表扫描）。
- 视图是**虚表**，索引是**实结构**；不能对普通视图建索引（物化视图除外，MySQL 不原生支持）。
:::

> **跨科提示**：HASH 索引只擅长等值；Java `equals/hashCode` 契约见 [Java](/notes/java.html)，冲突/装载因子/ASL 的理论假设见 [数据结构](/notes/datastructure.html)，不要跨场景套用 $O(1)$。

### 7.3 索引选择与执行计划诊断

```text
表 SC(Sno, Cno, Grade)，现有联合索引 idx_sc(Sno, Grade)
① WHERE Sno='2021001'                       ✔ 用最左列
② WHERE Sno='2021001' AND Grade>80           ✔ 两列都用（范围列之后停止）
③ WHERE Grade>80                            跳过最左列，不能直接按普通最左前缀定位
④ WHERE Sno LIKE '%001'                     ✘ 前置通配
⑤ WHERE RIGHT(Sno,3)='001'                   对索引列做函数运算，通常不能直接定位
⑥ SELECT Grade FROM SC WHERE Sno='2021001'  ✔ 可由该索引覆盖
```

**跳跃扫描（Skip Scan）** 是一种例外。MySQL 8.4 对符合条件的单表覆盖查询，可枚举索引首列的不同值，再分别对后续列做范围查找。例如 `SELECT Sno,Grade FROM SC WHERE Grade>80` 只用到索引内的列。

是否采用取决于代价。`EXPLAIN` 的 `Extra` 出现 `Using index for skip scan` 才表示选择了跳跃扫描。只有 `Using index` 表示覆盖索引，不能据此断定跳跃扫描。

`EXPLAIN` 中 `type=ALL` 或 `rows` 极大、`Extra` 出现 `Using filesort / Using temporary` 是优化信号；但数据量很小时优化器选择全表扫描是**正确**的（随机 I/O 比顺序扫更贵），不要机械地"强制索引"。

::: tip 深挖 · EXPLAIN 执行计划逐字段解读与慢查询调优
`EXPLAIN SELECT ...` 输出的关键列（按重要性）：

| 列 | 含义与判读 |
| --- | --- |
| `type` | 访问方式，如 `const` 查单行，`ref` 按非唯一键等值查找，`range` 扫范围，`index` 扫索引，`ALL` 扫全表。结合行数与成本判断 |
| `possible_keys` / `key` | 可能用到 / 实际用到的索引；`key=NULL` 说明没用索引 |
| `key_len` | 所选键的使用长度（字节），包括可能的变长、可空开销。结合列类型和 `EXPLAIN FORMAT=JSON` 的 `used_key_parts` 判断使用了哪些部分 |
| `rows` | 预估扫描行数；与连接循环数、过滤率和代价一起看 |
| `Extra` | `Using index` 表示覆盖索引。`Using where` 表示按条件筛行，单凭它不能判断是否回表。`Using filesort` 表示额外排序，`Using temporary` 表示使用临时表 |

**慢 SQL 调优五步法**：
1. **定位**：开慢查询日志 `slow_query_log=ON`、`long_query_time=1`，用 `mysqldumpslow` / pt-query-digest 找出高频慢 SQL。
2. **看计划**　用 `EXPLAIN` 看预计访问方式和行数。`EXPLAIN ANALYZE` 会实际执行语句，确认开销与影响后再在隔离环境比较实际行数、耗时和循环次数。
3. **查索引**：按 WHERE / JOIN / ORDER BY 的列设计联合索引，遵守**最左前缀**；结合等值过滤、范围过滤、排序和覆盖需求决定列序，不应只看选择性；尽量用**覆盖索引**避免回表。
4. **改写 SQL**：`SELECT *` 改成只取需要的列；按主键排序的大分页可改为 `WHERE id > last_id ORDER BY id LIMIT 20`；拆 OR 为 UNION ALL 必须确保不重复计行，子查询改写为 JOIN 需避免多重匹配改变结果。
5. **验证与权衡**　用同一组参数比较结果、实际耗时和写入代价。`sys.schema_unused_indexes` 只反映观察期内的情况，低频查询、唯一约束和外键也可能需要这些索引。
:::

::: danger 易错
`EXPLAIN` 的 `rows` 是**预估值**，受统计信息影响，不等于真实扫描行数；`Using filesort` 不一定真的写磁盘（可能在内存排序），但都意味着额外排序开销。优化要看整体 I/O，不是消除所有 `Extra` 提示。
:::

**试一试**　`EXPLAIN` 显示 `possible_keys` 有索引名，`key` 为 `NULL`，能说本次已经用它加速查找吗？

<details class="kb-reveal">
<summary>查看解析</summary>

不能。前者列出候选索引，后者表示实际选择。还应结合访问类型与估计扫描行数，再根据实际执行情况判断。

</details>

---

## 第 8 章 数据库安全性管理

### 8.1 用户、权限与角色（★★★）

数据库安全性指防止**非法使用**造成的数据泄露、更改或破坏。MySQL 的身份由 `'user'@'host'` 二元组唯一确定（`'root'@'localhost'` 与 `'root'@'%'` 是不同账号）。

```sql
-- 用户管理
-- 仅在独立练习实例执行，随机密码会返回给创建者，勿写入共享日志
CREATE USER 'app'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
-- ALTER USER 'app'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
-- RENAME USER / DROP USER 是独立管理示例，不在下面授权前执行
-- RENAME USER 'app'@'localhost' TO 'app_ro'@'localhost';
-- DROP USER IF EXISTS 'app'@'localhost';
SELECT USER(), CURRENT_USER();        -- 连接身份 vs 生效权限身份

-- 授权与回收
GRANT SELECT, INSERT ON teaching.Student TO 'app'@'localhost';
-- WITH GRANT OPTION 允许转授权限，业务账号通常不需要
REVOKE INSERT ON teaching.Student FROM 'app'@'localhost';
SHOW GRANTS FOR 'app'@'localhost';

-- 角色（MySQL 8.0+）
CREATE ROLE 'r_reader';
GRANT SELECT ON teaching.Course TO 'r_reader';
GRANT 'r_reader' TO 'app'@'localhost';
SET DEFAULT ROLE 'r_reader' TO 'app'@'localhost';
```

| 权限层级 | 作用范围 | 存储表（mysql 系统库） |
| --- | --- | --- |
| 全局 | 跨库的全局权限 | 静态权限 `mysql.user`，动态权限 `mysql.global_grants` |
| 数据库 | 指定库所有对象 | `mysql.db` |
| 表 / 列 | 指定表或列 | `mysql.tables_priv` / `columns_priv` |
| 例程 | 存储过程与函数 | `mysql.procs_priv` |

在本例中，`app` 直接获得 Student 的查询权，通过默认角色获得 Course 的查询权。新会话会激活默认角色，可用 `SELECT CURRENT_ROLE()` 核对。撤销一条授权后还要检查其他角色和更高层级的授权。

### 8.2 SQL 注入与安全实践（★★★）

```python
# PyMySQL 示例，name 是待查询的用户名
# 把值作为独立参数传给驱动，单元素元组的逗号不可省
cur.execute("SELECT password_hash FROM users WHERE name=%s", (name,))
row = cur.fetchone()
# 无记录时不能通过验证。有记录时交由成熟密码哈希库核验，数据库不存明文密码。
```
**原理**：正确使用驱动参数绑定或安全参数化可将值与 SQL 结构分离，避免该处注入；PyMySQL 通常在客户端处理参数转义，并不等同于服务器端预处理。注意表名/列名不能参数化，若要动态须用**白名单映射**。

| 安全原则 | 落地做法 |
| --- | --- |
| 最小权限 | 应用账号只授所需库表的 `SELECT/INSERT/UPDATE`，不给 `DROP/FILE/SUPER`、不给 `WITH GRANT OPTION` |
| 账号隔离 | 不同应用不同账号；禁止应用直连 `root`，禁止 `'%'` 通配主机 |
| 传输与存储加密 | TLS 连接；密码加盐哈希（应用层）；敏感列加密/脱敏；备份文件加密 |
| 审计 | 按需记录账号、操作对象和结果，限制日志访问并脱敏。慢查询日志用于调优，不能替代审计 |
| 运维 | 及时打补丁、限制网络暴露（只内网/安全组）、定期备份并**演练恢复** |

::: danger 易错 · 权限与注入
- `GRANT` 创建用户是旧语法，MySQL 8.0 起必须先 `CREATE USER` 再 `GRANT`。
- `REVOKE` 不会删除用户，只回收权限；删除用户须 `DROP USER`。
- 用账号管理语句授权后无需 `FLUSH PRIVILEGES`。直接修改授权表不受推荐，现有连接还要考虑各级权限生效时点。
- 前端校验用于提示输入错误，服务端仍须验证权限并绑定查询值。动态标识符如排序字段从允许列表映射。
:::

用视图限制可见范围时，先让视图只返回课程号和人数，再只授予使用者查询该视图的权限。MySQL 使用 `SQL SECURITY DEFINER` 时，访问底表依据定义者的权限。还要检查使用者是否已通过其他角色取得底表权限。

**试一试**　教务人员只需查看课程人数，不应查看学生明细，怎样实现最小权限？

<details class="kb-reveal">
<summary>查看解析</summary>

建立仅显示课程与人数的汇总视图，按合适的视图安全上下文授予查询权限，不直接授予学生明细表的读取权。

</details>

---

## 第 9 章 数据库并发控制与封锁

### 9.1 事务与 ACID（★★★）

**事务**是用户定义的一个数据库操作序列，这些操作要么全做、要么全不做，是不可分割的逻辑工作单位。

```sql
-- 只使用本连接的临时练习表，两个账户各有 200 元和 50 元
CREATE TEMPORARY TABLE demo_balance (
  id INT PRIMARY KEY, balance DECIMAL(10,2) NOT NULL CHECK (balance >= 0)
) ENGINE=InnoDB;
INSERT INTO demo_balance VALUES (1,200),(2,50);
START TRANSACTION;
  SAVEPOINT before_transfer;
  UPDATE demo_balance SET balance = balance - 100 WHERE id = 1;
  UPDATE demo_balance SET balance = balance + 100 WHERE id = 2;
  SELECT * FROM demo_balance ORDER BY id;   -- 100、150
  ROLLBACK TO SAVEPOINT before_transfer;    -- 撤销保存点之后的变更，事务仍在
  SELECT * FROM demo_balance ORDER BY id;   -- 200、50
COMMIT;
DROP TEMPORARY TABLE demo_balance;
```

| 特性 | 含义 | InnoDB 实现 |
| --- | --- | --- |
| **A 原子性（Atomicity）** | 事务内操作全做或全不做 | **undo log**（记录反向操作，回滚时重放） |
| **C 一致性（Consistency）** | 事务使库从一个一致状态到另一个一致状态 | 由 A/I/D 共同保障 + 业务约束与完整性约束 |
| **I 隔离性（Isolation）** | 限定并发事务能看到的状态和允许出现的异常 | 锁、MVCC 与隔离级别 |
| **D 持久性（Durability）** | 按持久化要求提交的结果能在崩溃后恢复 | redo、预写日志原则（WAL）和可靠的刷盘策略 |

这里假定两行都存在。真实转账还要在事务内核对双方、余额及两次更新的影响行数，任一步不符合预期都应整笔回滚。保存点要设在准备撤销的操作之前。

::: tip ACID 缩写与实现机制的映射
MySQL 默认 `autocommit=1`。此时未显式开启事务的单条 InnoDB 修改会自行提交。要把多条语句放在同一事务中，用 `START TRANSACTION`，结束时显式 `COMMIT` 或 `ROLLBACK`。也可关闭自动提交后手动管理事务。
:::

> **跨科提示**：ACID 的 A/I/D 衔接 [操作系统](/notes/os.html) 的原子原语、并发控制与稳定存储；事务比一次加锁临界区多提交、回滚和崩溃恢复语义。

### 9.2 四类并发异常与四种隔离级别（★★★）

并发若不加以控制，会产生四类经典不一致：

| 异常 | 现象 | 例子 |
| --- | --- | --- |
| 丢失修改 | 两笔事务读到相同旧值，各自算出新值再覆盖写回 | 两人各从 100 减 10，都写回 90，正确值应为 80。用原子更新 `SET balance=balance-10` 可避免这个例子中的覆盖 |
| **脏读** | 读到另一个事务**尚未提交**的修改，对方回滚后该数据根本不存在 | T1 改 A=200 未提交，T2 读 200，T1 回滚 |
| **不可重复读** | 同一事务内两次读同一行，值不同（另一事务 **UPDATE 并提交**） | 第一次读 100，第二次读 90 |
| **幻读** | 因其他事务提交，同一事务按相同条件再次查询时，符合条件的行集合变化 | 原来命中甲、乙，后来命中乙、丙，行数仍为 2 |

| 隔离级别 | 脏读 | 不可重复读 | 幻读 | 说明 |
| --- | --- | --- | --- | --- |
| `READ UNCOMMITTED` 读未提交 | 可能 | 可能 | 可能 | 最低，几乎不加锁读 |
| `READ COMMITTED` 读已提交 | 不可能 | 可能 | 可能 | InnoDB 每次普通一致性读建立新快照 |
| `REPEATABLE READ` 可重复读 | 不可能 | 不可能 | 可能* | InnoDB 默认级别，需区分普通读和锁定读 |
| `SERIALIZABLE` 可串行化 | 不可能 | 不可能 | **不可能** | 效果等价于某种串行顺序，实现可采用锁或冲突检测 |

`*` 表中列出 SQL 隔离级别允许的异常。InnoDB 的可重复读中，普通查询复用快照，锁定范围查询通常用临键锁（Next-Key Lock）阻止向扫描范围插入。混用两种读时，看到的版本可能不同。

```sql
SELECT @@transaction_isolation;                          -- MySQL 8.0（旧版为 @@tx_isolation）
SET SESSION TRANSACTION ISOLATION LEVEL READ COMMITTED;
SELECT @@transaction_isolation;                          -- READ-COMMITTED
SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ;  -- 本会话以后的事务
```

脏读涉及未提交数据，不可重复读关注同一行变化，幻读关注相同条件命中的行集合变化。判断具体执行结果时，还要区分快照读、锁定读及数据库实现。

::: danger 易错 · 不可重复读 vs 幻读
- **不可重复读**看同一行能否重复读到原值，**幻读**看同一谓词匹配的行集合是否改变。两者可能同时出现。
- 例如第一次查询 `score >= 60` 得到甲、乙。另一事务把甲从 65 改为 55、丙从 55 改为 65 后提交。若第二次查询看到乙、丙，即使没有插入、删除，行数也没变，仍发生了幻读。
- 只锁住已读记录未必能阻止新记录进入范围。InnoDB 的可重复读要区分一致性快照读与加锁范围读，后者常用 Next-Key Lock。
- 教材一级封锁协议用于防丢失修改，但对读-改-写必须在读取旧值前获取 X 锁或将锁定读与更新结合；低隔离级别仍可能有应用层读写丢失更新；它不在 SQL 标准四级别表里单列，但常出现在教材并发异常清单中。
:::

### 9.3 封锁、封锁协议与两段锁（★★★）

| 锁 | 别名 | 相容性 |
| --- | --- | --- |
| **排他锁 X**（写锁） | Exclusive | 同一锁资源上的 S/X 互斥；MVCC 一致性快照读仍可读取合适的历史版本（不请求冲突锁） |
| **共享锁 S**（读锁） | Shared | 多个 S 可共存，但与 X 互斥 |
| 意向锁 IS/IX | 表级 | 表明"表里某行将被加 S/X"，避免逐行检查表锁冲突 |
| 间隙锁 / Next-Key Lock | 范围 | InnoDB RR 下防止幻读 |

**三级封锁协议**：

| 协议 | 规则 | 防止 |
| --- | --- | --- |
| 一级 | 事务 T 修改数据 R 前加 **X 锁，直到事务结束**才释放（若需先读旧值来计算修改，须先取得 X 锁再读） | **丢失修改** |
| 二级 | 一级 + 读 R 前加 **S 锁，读完即释放** | 丢失修改 + **脏读** |
| 三级 | 一级 + 读 R 前加 **S 锁，直到事务结束**才释放 | 再加 **不可重复读** |

**两段锁协议 2PL**　扩展阶段只获取锁，开始释放后就不能再加锁。在所有冲突都受锁保护时，2PL 保证冲突可串行化，但不保证无死锁。严格两段锁还要求排他锁一直持有到事务结束。

**可串行化**　并发执行的可观察效果与某种串行顺序相同。不能只比最终写入值，还要看读到了什么。优先图无环与冲突可串行化等价，比一般的视图可串行化条件更强。

**死锁**　两个或更多事务构成循环等待。必要条件包括互斥、请求与保持、不可剥夺、循环等待。破坏其中一个就能预防。
- 预防：一次封锁法（一次性申请全部资源，破坏"请求与保持"，降低并发）、顺序封锁法（按统一顺序加锁，破坏"循环等待"，难维护）；
- **识别**　等待图有环提示死锁。等待超时也可能只是对方事务太久，不能单凭超时判定死锁。
- **处理**　InnoDB 默认检测死锁并回滚被选中的整个事务，倾向选择改动较小的事务。锁等待超时默认只回滚当前语句。应用应检查事务状态，明确回滚后再按业务条件重试。

::: tip MVCC 如何做到「读不加锁」
InnoDB 聚簇记录含 `DB_TRX_ID` 和 `DB_ROLL_PTR`。前者标识最近修改该版本的事务，后者指向可用于构造旧版本的 undo 记录。快照读根据 ReadView 判断可见性。
- `READ COMMITTED` 每次一致性读建立新快照，可看到语句开始前别人已提交的修改。
- `REPEATABLE READ`：通常在首次一致性快照读时建立 ReadView（WITH CONSISTENT SNAPSHOT 可更早建立），之后复用 → 可重复读。
- RC、RR 下普通一致性读通常不加记录锁，仍需元数据锁。`SELECT … FOR UPDATE`、`FOR SHARE` 以及 `UPDATE`、`DELETE` 处理当前记录，加锁范围还要看索引与隔离级别。
:::

::: tip 深挖 · ReadView 可见性判定与 Next-Key Lock 防幻读
按 [MySQL 8.4 ReadView 实现](https://github.com/mysql/mysql-server/blob/8.4/storage/innobase/include/read0types.h) 记两个界限。下面用 `min_trx_id` 表示可见区上界（`m_up_limit_id`），用 `max_trx_id` 表示不可见区起点（`m_low_limit_id`）。`m_ids` 记录建快照时仍活跃的其他读写事务 ID。先判断是否是自己的版本，再比较区间。

| 条件 | 结论 |
| --- | --- |
| `trx_id == creator_trx_id` | 自己改的，**可见** |
| `trx_id < min_trx_id` | 生成 ReadView 前已提交，**可见** |
| `trx_id >= max_trx_id` | 快照建立后才取得这个读写事务 ID，不可见 |
| `min_trx_id <= trx_id < max_trx_id` 且**不在** `m_ids` | 生成 ReadView 前已提交，**可见** |
| `min_trx_id <= trx_id < max_trx_id` 且在 `m_ids` 中 | 建立快照时未提交，即便后来提交，对这份快照也不可见 |

若版本不可见就沿回滚指针查前一版本，直到找到可见版本或确定该行对当前快照不存在。

**Next-Key Lock = 记录锁（Record Lock）+ 间隙锁（Gap Lock）**，锁住"索引记录本身 + 其与前一条记录之间的开区间"，左开右闭。InnoDB 在 RR 下当前读用它能防幻读：

```sql
-- 假定练习表 age_demo(age INT PRIMARY KEY) 中只有 10、20、30
SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;
START TRANSACTION;
SELECT * FROM age_demo WHERE age > 15 FOR UPDATE;
-- 按主键范围扫描时，典型锁范围为 (10,20]、(20,30] 和 30 以上的间隙
-- 提交前，另一会话尝试插入 16 会等待。先观察再执行下一行
COMMIT;
```

- 纯间隙锁可以并存，作用是阻止向间隙插入。锁范围由扫描路径决定，可能大于查询结果范围。
- 唯一索引全部列等值查找且命中唯一记录时，通常只锁记录。未命中、只给前缀或使用范围条件时，不能照搬这个结论。
- RC 下普通搜索和扫描通常不加间隙锁，外键与重复键检查仍可能使用。
:::

::: danger 易错 · 快照读与当前读混用会"看到幻读"
RR 下先普通查询，再更新另一事务刚提交的新行，更新可能命中原快照里没有的行。后续普通读还可见自己的修改。对于需要“读后再写”的业务，可在同一事务先用 `FOR UPDATE` 锁定待改记录，再检查影响行数。
:::

> **跨科提示**：2PL（两阶段加锁）≠ 2PC（两阶段提交）；S/X 锁与 [操作系统](/notes/os.html) 死锁、[Java](/notes/java.html) 监视器锁都需检测/规约，但持有范围不同。

### 9.4 事务调度可串行化判定（优先图）

**题**：两个事务（A、B 为数据项）
```text
T1: R(A)  W(A)  R(B)  W(B)
T2: R(A)  W(A)  R(B)  W(B)
调度 S: R1(A) R2(A) W1(A) W2(A) R2(B) W2(B) R1(B) W1(B)
```
**解**：列出**冲突操作**（不同事务、同一数据项、至少一个写）：
| 数据项 | 按调度先后发生的冲突 | 方向 |
| --- | --- | --- |
| A | `R1(A)` 先于 `W2(A)`，`W1(A)` 先于 `W2(A)` | T1 → T2 |
| A | `R2(A)` 先于 `W1(A)` | T2 → T1 |
| B | `R2(B)` 先于 `W1(B)`，`W2(B)` 先于 `R1(B)` 和 `W1(B)` | T2 → T1 |

仅看 A 就已有环，故调度**不具备冲突可串行性**。读与读不冲突。
若优先图无环，则拓扑序即等价的串行次序（如 $T1 \to T2$）。2PL 保证可串行化但不保证无死锁；时间戳排序、乐观并发控制 OCC 是另外的实现路线；MVCC 是维护多版本的机制，可与锁、时间戳或其他控制协议结合。

::: tip 并发控制的三条技术路线（对比记忆）
- **封锁法（悲观）**：先加锁再操作，2PL 保证可串行化，代价是并发度下降与死锁。
- **基本时间戳排序**　用事务时间戳规定冲突操作的等价顺序。读写若违反该顺序就中止重试。基本无等待算法不会因等待锁而死锁，但可能反复重启。
- **乐观并发控制（OCC）**　先读并在本地暂存修改，提交前校验读写冲突，通过才写入。适合冲突较少的场景。应用层版本号条件更新是常见的乐观并发做法。
:::

> **跨科提示**　跨节点原子提交可以用 2PC。仅靠 [计算机网络](/notes/network.html) 中的 TCP 无法保证所有参与者共同提交，协调者故障时还需要恢复决策。

**试一试**　两笔事务分别读到余额 100，各自加 10 后都写回 110，发生了什么？

<details class="kb-reveal">
<summary>查看解析</summary>

发生丢失更新，正确串行结果应为 120。可使用数据库内的原子增量更新，或在合适事务中先加锁读取。

</details>

---

## 第 10 章 数据库备份还原和日志管理

### 10.1 备份分类与常用命令（★★★）

| 维度 | 分类 | 说明 |
| --- | --- | --- |
| 备份内容 | 逻辑备份导出结构与数据，如 `mysqldump`。物理备份保存数据文件等，如 XtraBackup | 逻辑备份迁移较灵活。物理备份需协调一致性并检查版本兼容，不能直接复制运行中的数据目录 |
| 数据范围 | **完全备份**（全量）／**增量备份**（通常指自上次全量或增量备份以来的变化）／**差异备份**（自上次全量以来的变化） | 增量恢复要按序回放所有增量，差异只需全量+最后一次差异 |
| 运行状态 | 冷备（停机）、温备（限制写入）、热备（在线） | 在线备份仍可能短暂加锁或增加 I/O 压力 |
| 一致性 | 一致性备份（含 `--single-transaction`）／非一致性 | `mysqldump --single-transaction` 借 MVCC 取得 InnoDB 一致快照；配合记录 binlog 位点等选项可能短暂取得全局读锁，不能保证非事务表的一致性 |

**从快照恢复到误操作之前**　假设独立实验实例只含教学业务，已开启 binlog，导出期间没有并发改表。恢复目标应是另一个空的隔离实例。示例中的登录配置分别指向源和恢复环境，输出目录应为空。

```bash
# 逻辑导出，记录日志文件和位点，包含建库与选库语句
mysqldump --login-path=lab_source --single-transaction --routines --events \
  --triggers --source-data=2 --databases teaching > teaching.sql

# 恢复目标禁用事件调度，先导入基础快照
mysql --login-path=lab_restore < teaching.sql

# 以下假定起点和停止点在同一个日志文件。替换为实测事务边界
mysqlbinlog --start-position=1234 --stop-position=5678 binlog.000003 > replay.sql
# 核对解析成功且不含误操作后，才在隔离实例执行
# mysql --login-path=lab_restore < replay.sql
```

- 只要结构可加 `--no-data`，导出所有库用 `--all-databases` 代替 `--databases teaching`。MySQL 8.4 已移除 `mysqlpump`。
- 用时间定位候选事件，再按位点界定范围。起点取备份所记位点，停止点取误操作事务的起点，不能截断正常事务。跨文件时按顺序把相关文件交给同一次 `mysqlbinlog`。
- 实例日志可能包括其他库，单库快照不能直接配整实例日志回放。还要核对跨库事务、GTID、定义者账号和恢复环境，检查完数据再考虑切换。

恢复先选目标时点之前的完整备份，按依赖顺序应用增量和日志。MySQL 中 binlog 可用于按时间点重放，redo 和 undo 主要服务于存储引擎恢复及事务管理。

### 10.2 MySQL 日志体系（★★★）

| 日志 | 所属层 | 内容 | 主要用途 |
| --- | --- | --- | --- |
| **binlog 二进制日志** | Server 层 | 按配置记录语句或行变更，支持 statement、row、mixed | 复制与按时间点恢复，不等于完整审计 |
| **redo log 重做日志** | InnoDB 层 | 记录恢复数据页所需的修改信息 | 遵循预写日志原则，脏页写回前相关日志先持久化 |
| **undo log 回滚日志** | InnoDB 层 | 记录数据被修改前的旧值 | **事务回滚**（原子性）+ **MVCC 版本链** |
| error log | Server | 启动/运行/停止的错误与警告 | 故障诊断 |
| slow query log | Server | 满足耗时、扫描行数等记录条件的语句 | 慢查询优化 |
| general log | Server | 启用时记录连接和接收的语句 | 排查请求，注意敏感信息与开销 |
| relay log | 从库 | 从主库接收的 binlog 副本 | 主从复制 |

**一次更新如何留下恢复信息**

1. 修改时记录 undo，更新缓冲池中的数据页并生成相关 redo。
2. 提交时 InnoDB 进入准备状态，Server 完成对应事务的 binlog 写入与同步，再通知引擎提交。
3. 提交无需等待所有脏数据页写完。常用的持久化配置是 `innodb_flush_log_at_trx_commit=1`、`sync_binlog=1`。
**崩溃窗口**　开启 binlog 时，内部提交协议协调 Server 和 InnoDB。对崩溃时还处于准备状态的普通内部事务，恢复需要核对有效 binlog 中对应事务的提交标识。已有提交决策则提交，否则回滚。可靠性还取决于刷盘策略与设备。

> **跨科提示**：此处是 redo/binlog 的内部两阶段提交，不是分布式 2PC；`fsync`/稳定存储衔接 [操作系统](/notes/os.html)，异步主从仍可能延迟。

::: tip 三类故障与恢复策略（经典考点）
| 故障 | 例子 | 恢复方法 |
| --- | --- | --- |
| **事务回滚** | 用户请求回滚，或发生死锁被选为牺牲者 | 用 undo 撤销事务。某些语句错误只撤销该语句 |
| **系统故障** | 实例崩溃，存储介质完好 | InnoDB 先按需重做页修改，再撤销未提交的普通事务。重做时也可能重放后来需撤销的修改 |
| **介质故障** | 数据文件损坏或丢失 | 从可用备份恢复，再重放匹配的连续日志。常规实例崩溃恢复不能替代介质恢复 |

记忆：事务故障靠 UNDO；系统故障通常依赖日志 redo/undo（具体顺序和方式因恢复算法而异）；介质故障靠备份+日志重放。恢复子系统核心组件是日志 + 检查点（checkpoint）——检查点缩小了崩溃后需要扫描重放的日志范围。
:::

::: tip 经典日志记录与检查点恢复规则（常考简答）
- **更新日志记录**的字段：事务 ID、操作类型、**前像（旧值）、后像（新值）**；UNDO 用前像写回、REDO 用后像重做。
- **教材简化假设**　若检查点保证此前已提交的修改都已落盘，这些事务不必重做。检查点时活跃或之后开始的事务，崩溃前已提交则按需重做，未提交则撤销。撤销可能要向前追到检查点之前。
- **实际引擎**　模糊检查点允许部分脏页仍在内存中。恢复起点和重做范围应看日志序号（LSN）及页状态，不能只比较事务提交时间。
:::

::: tip 工作示例 · 并发调度与检查点恢复（综合）
初始 $A=100,\ B=0,\ C=7$。$T1$ 执行 $A \leftarrow A-10,\ B \leftarrow B+10$；$T2$ 执行 $A \leftarrow A+5$。两者遵守 2PL，调度为：
```text
T1: BEGIN; S1(C); R1(C)=7
T2: BEGIN; X2(A); R2(A)=100; W2(A)=105
CHECKPOINT（活跃事务 T1、T2）
T2: COMMIT
T1: X1(A); R1(A)=105; W1(A)=95; X1(B); R1(B)=0; W1(B)=10
系统崩溃（T1 未提交）
```
并发段中 T1 先读 C，T2 写 A 后提交，T1 才读 A；冲突边只有 $T2 \to T1$，故调度冲突可串行化。T1 全程只加锁不放锁，T2 提交时释放，符合 2PL。

本例日志（忽略 Read 记录）：

| LSN | 日志记录 |
| --- | --- |
| 1 | `<T1,BEGIN>` |
| 2 | `<T2,BEGIN>` |
| 3 | `<T2,UPDATE,A,100,105>` |
| 4 | `<CHECKPOINT>`，活跃 `{T1,T2}` |
| 5 | `<T2,COMMIT>` |
| 6 | `<T1,UPDATE,A,105,95>` |
| 7 | `<T1,UPDATE,B,0,10>` |

恢复：T2 在检查点后提交，REDO 其后像（若页未刷盘），使 $A=105$；T1 到崩溃仍未提交，按 LSN 逆序 UNDO，先 $B=0$，再由前像把 $A$ 恢复为 105。最终 $A=105,\ B=0,\ C=7$，与只执行 T2 的串行结果一致。若数据页已含 T1 的未提交修改，也必须撤销；T2 的提交记录在 WAL 下已持久化。跨越检查点的事务不能只看开始时间，还要看提交状态与日志 LSN。
:::

::: danger 易错 · 日志与恢复
- MySQL 中 `TRUNCATE TABLE` 清空数据并保留表结构，`DROP TABLE` 连同表定义一起删除。对普通表，这两种 DDL 都不能靠事务回滚撤销。若有可用备份与连续的二进制日志，可在隔离环境恢复到误操作之前。
- binlog 是 **Server 层**逻辑日志，redo 是 **InnoDB 层**物理日志；MyISAM 没有 redo。
- **RPO** 是可容忍的数据丢失时间范围，**RTO** 是可容忍的恢复时长。两者是目标。定期演练才能检查日志保留、还原和回放速度能否达标。
- `mysqldump` 默认选项通常包含 --lock-tables；--single-transaction 可在事务表上避免长期锁表；MyISAM 表无法用该参数保证一致性。
- 复制可支持高可用和读扩展。误删也会复制，仍需独立可恢复的副本。
:::

**试一试**　昨夜做了全量备份，今天误删数据，如何尽量恢复到误删前一刻？

<details class="kb-reveal">
<summary>查看解析</summary>

在隔离环境还原备份，利用连续保留的二进制日志，从备份对应位置重放到误操作之前。先核验数据，再制定切换方案。

</details>

---

## 第 11 章 数据库设计概述及需求分析

### 11.1 数据库设计的六个阶段（★★★）

| 阶段 | 输入 | 主要工作 | 产出 |
| --- | --- | --- | --- |
| ① 需求分析 | 用户业务现状 | 调查组织机构、业务流程、数据流向与处理需求，明确数据/功能/性能/安全约束 | **需求说明书**、数据流图 DFD、数据字典 |
| ② 概念结构设计 | 需求说明书 | 抽象出实体、属性、联系，形成独立于具体 DBMS 的概念模型 | **E-R 图**（第 13 章） |
| ③ 逻辑结构设计 | E-R 图 + 选定数据模型 | 把概念模型转换为关系模式，并做**规范化**与用户外模式设计 | 关系模式集、视图定义（第 12、13 章） |
| ④ 物理结构设计 | 逻辑模式 + DBMS/硬件 | 选存储引擎、建索引、聚簇、分区、确定存储参数与存储路径 | 物理设计方案（第 14 章） |
| ⑤ 数据库实施 | 物理设计 | 建库建表、装载数据、编写与调试应用程序、试运行 | 可运行的数据库与应用 |
| ⑥ 运行与维护 | 上线系统 | 性能监控与调优、备份恢复、安全审计、结构变更、重组织与重构 | 持续运维记录 |

::: tip 「六阶段」主线是答题骨架
以选课为例，需求说明能否重修，概念设计描述学生和课程的联系，逻辑设计确定选课表的键，物理设计再根据查询负载建立索引。概念模型独立于具体 DBMS。
:::

### 11.2 需求分析：DFD 与数据字典（★★）

**数据流图 DFD** 四要素：外部实体（矩形）、处理过程（圆/矩形框）、数据流（箭头）、数据存储（双线/开口矩形）。自顶向下逐层分解，刻画「数据从哪来、经什么处理、存到哪里」。

**数据字典**是系统中全部数据的描述集合，通常包含：
```text
数据项（名称、类型、长度、取值范围、含义、与其它项的逻辑关系）
数据结构（若干数据项/结构的组合）
数据流（来源、去向、组成、流量）
数据存储（结构、存取频度、存取方式）
处理过程（输入、输出、处理逻辑简述）
```
需求阶段的数据字典说明字段含义和业务规则。DBMS 的系统目录则保存已建表、列、索引等对象的元数据，两者可以对应，但内容与用途不同。

逐层分解 DFD 时，子图与父图的边界输入输出应平衡。外部实体与数据存储的交换须经过处理过程。

::: tip 工作例题 · 需求分析中的数据流图
为"图书借阅系统"做需求分析：读者借书时，系统需查验读者证有效性、检查图书库存、记录借阅信息并更新库存；还书时更新借阅状态并计算罚款。
- 外部实体为读者和管理员。借书请求经过查验和登记，更新馆藏与借阅记录，并把办理结果发给读者。
- 还书处理读取借阅记录，更新归还状态和可借数量，再按规则给出费用。需求阶段的读者、馆藏和借阅记录是逻辑数据存储，尚未指定物理表。
需求规格说明应区分**功能性需求**（借还书、查询）与**非功能性需求**（响应时间、并发数、安全性）。
易错：①DFD 描述"数据如何流动"，不是程序流程图（后者描述控制流）；②需求分析阶段**不涉及**具体表结构与索引设计，那是逻辑/物理设计阶段的事；③需求必须可验证、无二义性。
:::

**试一试**　需求中写着“学生可以重修课程”，为什么会改变选课表的键设计？

<details class="kb-reveal">
<summary>查看解析</summary>

同一学生和课程可能有多次修读记录。应先问清重修按学期、教学班还是修读次数区分，再确定唯一标识。

</details>


---

## 第 12 章 关系模式的规范化理论

### 12.1 为什么要规范化：四类异常（★★★）

设有不合理的关系模式：
```text
SLC(Sno, Sdept, Sloc, Cno, Grade)
-- 学号、系名、系所在楼、课程号、成绩；一个学生可选多门课
```
函数依赖集：
假定一个学生只属一系，每系只有一处办公地点，且同一学生每门课只有一个成绩。

- `(Sno,Cno) → Grade`，成绩完全依赖联合候选码。
- `Sno → Sdept`，系名依赖候选码的一部分。
- `Sdept → Sloc`，所以还可推出 `Sno → Sloc`。地点既部分依赖联合码，又经系名传递依赖于学号。
它引发四类异常：

| 异常 | 例子 |
| --- | --- |
| **数据冗余** | 同一学生选 10 门课，系名和地点各存 10 次。某系的地点每条选课记录都存一次 |
| **插入异常** | 新生尚未选课 → `Cno` 为空（主码不能为空），无法录入学生与系信息 |
| **删除异常** | 某学生退掉最后一门课，删除该元组时会丢失该学生所属系的信息。若这还是全系最后一条记录，系所在楼也会丢失 |
| **更新异常** | 系搬楼要修改该系所有学生的所有选课行，漏改即不一致 |

**分解后怎样查回选课明细？**

- 学生表记录学号和系名。学号决定系名，消除它对组合键的部分依赖。
- 系表记录系名和地点。系名决定地点，消除学号经系名到地点的传递依赖。
- 选课表保留学号、课程号和成绩。用学号连接学生表，再按系名连接系表，即可查回原来的选课明细。

### 12.2 函数依赖与 Armstrong 公理（★★★）

| 概念 | 定义 |
| --- | --- |
| 函数依赖 $X \to Y$ | 对 $R$ 的任意合法关系，任意两元组若在 $X$ 上取值相同，则在 $Y$ 上必相同 |
| 平凡函数依赖 | $Y \subseteq X$（如 $(Sno,Cno) \to Sno$），恒成立 |
| **完全函数依赖** $X \xrightarrow{f} Y$ | $Y$ 依赖整个 $X$，不依赖 $X$ 的任一真子集 |
| **部分函数依赖** $X \xrightarrow{p} Y$ | $Y$ 依赖 $X$，且也依赖它的某个真子集 |
| **传递函数依赖** | $X \to Y$、$Y \to Z$、$Y \not\to X$、$Z \not\subseteq Y \Rightarrow X \xrightarrow{t} Z$ |

**Armstrong 公理系统**（自反律、增广律、传递律，是**完备且可靠**的推理规则）：
下表中 $XZ$ 表示属性集的并，即 $X\cup Z$。

| 规则 | 前提 | 结论 |
| --- | --- | --- |
| 自反 | $Y\subseteq X$ | $X\to Y$ |
| 增广 | $X\to Y$ | $XZ\to YZ$ |
| 传递 | $X\to Y$，$Y\to Z$ | $X\to Z$ |
| 合并 | $X\to Y$，$X\to Z$ | $X\to YZ$ |
| 分解 | $X\to YZ$ | $X\to Y$ 和 $X\to Z$ |
| 伪传递 | $X\to Y$，$WY\to Z$ | $WX\to Z$ |

**属性闭包**　$X^+$ 是从属性集 $X$ 出发，按依赖集 $F$ 能推出的全部属性。

1. 先令 $X^+=X$。
2. 每找到一条 $A\to B$ 且 $A\subseteq X^+$，就把 $B$ 加进闭包，重复直到没有新属性。
3. 若 $X^+$ 含全部属性，则 $X$ 是超码。若删去任一属性都不再是超码，则 $X$ 是候选码。

::: tip 最小函数依赖集（最小覆盖）
**最小覆盖**必须与原依赖集等价，且右部为单属性、左部无多余属性、整条依赖也无冗余。它可能不唯一。

1. 拆右部。如 $A\to BC$ 拆为 $A\to B$ 和 $A\to C$。
2. 缩左部。检查 $XB\to A$ 中的 $B$ 时，用当前依赖集求 $X^+$。若含 $A$，可删 $B$。
3. 删冗余。先暂去整条 $X\to A$，用其余依赖求 $X^+$，仍能推出 $A$ 才能删。每次用更新后的集合继续，最后复核等价性。
:::

<div class="study-case">

**例题 · 求候选码（含完整推导）**

设 `R(A,B,C,D,E)`，$F=\{AB \to C, C \to D, D \to E, E \to A\}$，求候选码。

<details class="kb-reveal">
<summary>查看解析</summary>

B 从未出现在右部，不能靠其他属性推出，因此每个候选码都要有 B。$B^+=\{B\}$，还缺一个能启动推导的属性。

| 起点 | 依次新增的属性 | 闭包 |
| --- | --- | --- |
| AB | C、D、E | ABCDE |
| BC | D、E、A | ABCDE |
| BD | E、A、C | ABCDE |
| BE | A、C、D | ABCDE |

四组都不能再删属性。其余含 B 的更大集合都包含其中一组，所以候选码恰为 AB、BC、BD、BE。

**结论**：R 中所有属性都是主属性 → 至少属于 3NF；再检查决定因素是否都含码（如 $C \to D$ 中 C 不是码）→ **不属于 BCNF**。

</details>

</div>

### 12.3 范式与分解（★★★）

| 范式 | 判定条件（逐级包含） | 消除的问题 |
| --- | --- | --- |
| **1NF** | 每个属性都是**不可再分的原子值** | 消除「表中有表」 |
| **2NF** | 1NF + 每个**非主属性完全函数依赖**于每个候选码 | 消除非主属性对码的**部分依赖** |
| **3NF** | 2NF + 每个非主属性**不传递依赖**于码 | 消除非主属性的**传递依赖** |
| **BCNF** | 满足 1NF，每个非平凡函数依赖 $X\to Y$ 的决定因素 $X$ 都是超码 | 排除决定因素不含码的非平凡函数依赖，右部是主属性也要检查 |
| **4NF** | 每个非平凡多值依赖 $X\twoheadrightarrow Y$ 的决定因素 $X$ 都是超码，因此也满足 BCNF | 消除独立多值事实造成的冗余 |

等价表述：对非平凡 $X \to A$，**3NF** 要求 X 是超码或 A 是主属性；**BCNF** 只允许 X 是超码（决定因素必含候选码）。

先求属性闭包找候选码，再查非主属性的部分依赖、传递依赖以及决定因素是否为超码。分解后分别验证无损连接和依赖保持，二者不能互相替代。

::: tip 工作示例 · 从 1NF 一步步分解到 3NF（完整链条）
沿用 12.1 的 SLC。候选码是 `(Sno,Cno)`，非主属性为 Sdept、Sloc、Grade。

| 步骤 | 检查 | 结果 |
| --- | --- | --- |
| 原表 | Sno 单独决定 Sdept、Sloc，违反 2NF | 只有 1NF |
| 去部分依赖 | 把学生信息与成绩分开，共同列 Sno 能决定 SL | `SC(Sno,Cno,Grade)` 达 BCNF，`SL(Sno,Sdept,Sloc)` 达 2NF |
| 去传递依赖 | SL 中 `Sno → Sdept → Sloc`，Sdept 不能决定 Sno | 拆为 `SD(Sno,Sdept)`、`DL(Sdept,Sloc)` |

在所给函数依赖下，SC、SD、DL 的决定因素分别是联合码、学号、系名。三个模式都达到 BCNF，且可以无损连接。
**每步都要能答**：违反哪个范式、依据哪条函数依赖、按什么拆、拆完有没有丢东西。
:::

::: tip BCNF、4NF 与「无损连接 / 保持依赖」
**BCNF 反例**：`STJ(S, T, J)`（学生、教师、课程），$F=\{(S,J) \to T,(S,T) \to J, T \to J\}$，候选码 `(S,J)` 与 `(S,T)`。所有属性都是主属性 ⇒ 满足 3NF；但 $T \to J$ 中 T 不含码 ⇒ **不满足 BCNF**。分解为 `ST(S,T)` + `TJ(T,J)` 达 BCNF，但丢失了 $(S,J) \to T$（说明 BCNF 分解不保证保持依赖）。
**4NF 反例**　`CTB(Course,Teacher,Book)` 仅记录授课教师与可选教材，两者相互独立，假定无非平凡函数依赖。每门课若有 2 位教师和 3 本教材，要存 6 对组合。它满足 BCNF，但存在 $\mathrm{Course}\twoheadrightarrow\mathrm{Teacher}$，而课程不是超码，所以不满足 4NF。拆成 `CT`、`CB` 后只要 2+3 行。

**模式分解的两条质量判据**：
- **无损连接**要求分解后的投影自然连接后恰好恢复原关系。仅考虑函数依赖时，二元分解无损，当且仅当 $R_1\cap R_2$ 在 $F$ 下能决定 $R_1$ 或 $R_2$ 的全部属性。多元分解不能把这个判据随意套到一对表上。
- **保持依赖性**：分解后各子模式上函数依赖集的并集能逻辑蕴含原 F（保证约束仍可**局部检查**，不必每次做连接）。
- **3NF 综合法**　从最小覆盖出发，按相同左部合并，把每组左右属性组成一个模式。去掉被其他模式包含的模式。若没有任何模式包含原关系的候选码，就补一个候选码模式。这样能兼顾无损连接与依赖保持。
- **BCNF 分解**　选一条违反 BCNF 的依赖 $X\to Y$，分成 $X\cup Y$ 和 $R-(Y-X)$。分别检查投影依赖，直到都满足 BCNF。分解无损，但有的依赖需跨表检查。
:::

::: tip 多值依赖与 4NF 判定（补充）
- **多值依赖** $X \twoheadrightarrow Y$（$Z= U- X- Y$）：给定 x 值，Y 的取值集合与 Z 的取值**无关**（同一 x 下 $Y \times Z$ 成对出现）；非平凡 MVD 要求 `Y ⊄ X` 且 $X \cup Y \ne U$。
- 关键性质：① $X \to Y$ 则 $X \twoheadrightarrow Y$（**函数依赖是多值依赖的特例**）；② 互补性：$X \twoheadrightarrow Y$ 则 $X \twoheadrightarrow Z$。
- 只有独立事实才能这样拆。若每位教师只指定部分教材，连接 `CT` 与 `CB` 可能额外产生从未指定的组合。
:::

::: danger 易错 · 规范化
- 2NF/3NF 只约束**非主属性**；BCNF 连**主属性**也管。全主属性的关系模式「至少 3NF」但未必 BCNF。
- 「范式越高越好」不绝对：规范化减少冗余却增加**连接开销**，读多写少的报表/数据仓库常主动**反规范化**（冗余列、汇总表、宽表）。
- 分解必须同时检查**无损连接**与**保持依赖**，只满足其一的分解仍可能有害。
- 传递依赖要求中间属性 $Y \not\to X$（若 Y 也能决定 X，则是相互决定，不构成传递依赖）。
:::

### 12.4 无损连接与保持依赖的验证（工作示例）

对 `SL(Sno,Sdept,Sloc)` 分解为 `SD(Sno,Sdept)` + `DL(Sdept,Sloc)`：
1. **取交集**　两个子模式都含 Sdept。左边还剩 Sno，右边还剩 Sloc。
2. **验无损**　Sdept 不能推出 Sno，却能推出 Sloc。交集能决定右表全部属性，二元分解无损。
3. **验依赖**　SD 内检查 `Sno → Sdept`，DL 内检查 `Sdept → Sloc`。由传递律还可推出 `Sno → Sloc`，所以原依赖得到保持。
作为对照，BCNF 分解 $STJ \to ST+ TJ$ 虽无损，却丢失 $(S,J) \to T$（不保持依赖）——这说明 BCNF 判决针对单个模式，而分解还需分别验证无损连接与保持依赖。

<div class="study-case">

**例题 · 属性闭包驱动的 BCNF 分解**

设 $R(A,B,C,D)$，$F=\{AB \to C,\ C \to B,\ C \to D\}$，只考虑非平凡依赖。

<details class="kb-reveal">
<summary>查看解析</summary>

1. **求闭包与候选码**：$(AB)^{+}=\{A,B,C,D\}$；$(C)^{+}=\{B,C,D\}$，不能推出 A，因此 C 不是超码。A 只出现在左侧，必属于候选码；候选码为 $AB$、$AC$。
2. **判定 BCNF**：$C \to B$、$C \to D$ 的决定因素 C 不是超码（不含任何候选码），故 R 不满足 BCNF。
3. **逐步分解**：先按 $C \to B$ 得 $R_{1}(B,C)$、$R_{2}(A,C,D)$。$R_{1}$ 的码为 C，满足 BCNF；$R_{2}$ 中码为 AC，但 $C \to D$ 仍违反 BCNF，再按 $C \to D$ 得 $R_{3}(C,D)$、$R_{4}(A,C)$。
4. **无损验证**：$R \to R_{1}+R_{2}$ 的交集为 C 且 $C \to B$，无损；$R_{2} \to R_{3}+R_{4}$ 的交集为 C 且 $C \to D$，也无损。$R_{3}$ 的码为 C，$R_{4}$ 的码为 AC，最终均达 BCNF。
5. **依赖保持**：$C \to B$、$C \to D$ 保留，但 $AB \to C$ 丢失；在 $\{C \to B,C \to D\}$ 下 $(AB)^{+}=\{A,B\}$，不能推出 C。因此该 BCNF 分解无损但不保持依赖。

</details>

</div>

**试一试**　若学号决定姓名，学号与课程号共同决定成绩，把姓名也存进以这两列为唯一候选键的选课表，违反哪一范式？

<details class="kb-reveal">
<summary>查看解析</summary>

姓名只依赖联合键的一部分，违反第二范式。把姓名放入以学号为键的学生表，成绩留在选课表。

</details>

---

## 第 13 章 概念结构设计和逻辑结构设计

### 13.1 E-R 模型（★★★）

| 元素 | 图形 | 说明 |
| --- | --- | --- |
| 实体型 | 矩形 | 学生、课程、部门 |
| 属性 | 椭圆 | 学号、姓名；**码属性加下划线** |
| 联系 | 菱形 | 选课、隶属；连线标注 `1:1 / 1:n / m:n` |
| 特殊 | 双矩形（弱实体）、双菱形（标识联系）、ISA 三角形（泛化/继承） | 处理复杂语义时的扩展记号 |

**三类联系与转换思路**：

| 联系 | 例子 | 转换方式 |
| --- | --- | --- |
| 1:1 | 班级 ↔  班长 | 在合适一方加入另一方主码作唯一外键 + 联系属性（根据参与约束决定 NOT NULL）；也可单独建联系关系 |
| **1:n** | 系 ↔  学生 | 通常在 **n 端**关系中加入 1 端主码作外码 + 联系属性；若 1:n 联系单独建表，需约束 n 端码唯一 |
| **m:n** | 学生 ↔  课程 | **必须新建**一个关系，若每对实体只发生一次联系，主码可为两端主码的组合；可能重复发生时另用批次键或代理键配合业务唯一约束，保留联系属性（如成绩） |
| 多元联系 | 供应商、项目与零件 | 通常新建关系，包含各参与方的键和联系属性。按业务依赖确定候选码，不能任意拆为二元联系 |
| 自联系 | 员工与经理 | 一对多时在员工表增加经理号，引用本表员工号。多对多时另建表，用角色名区分外键 |

**参与约束**　基数限制“最多几个”，最小参与数还决定“可不可以没有”。例如每名学生必须属于一个系，学生表中的系号还要加 `NOT NULL`。

**弱实体和多值属性**　弱实体常用所属实体的键加自己的部分码作为主码。若学生可以有多个电话号码，可单列 `学生电话(学号,电话号码)`，每个号码占一行。

读者与图书是多对多，借期、还期属于借阅记录。同一人能反复借同一本书，键还需区分每次借阅。见综合例题 3。

::: tip 工作示例 · 把 E-R 图转成关系模式（完整答案）
某教学系统：
- 实体：`系(系号, 系名, 系主任)`、`学生(学号, 姓名, 性别)`、`课程(课程号, 课程名, 学分)`
- 联系：`系—学生` 为 **1:n**（“隶属于”，含联系属性“入学年份”）；`学生—课程` 为 **m:n**（"选修"，含属性"成绩"）

| 关系 | 主键 | 其他字段与外键 |
| --- | --- | --- |
| 系 | 系号 | 系名、系主任 |
| 学生 | 学号 | 姓名、性别、系号（非空外键）、入学年份 |
| 课程 | 课程号 | 课程名、学分 |
| 选修 | 学号和课程号联合 | 两列分别引用学生和课程，成绩记录在此 |

本例假设每人只属一个系，每人每课只选一次。若允许重修，键还需加入学期或修读序号等能区分各次记录的属性。
:::

**合并局部 E-R 图**　常见分类有属性、命名和结构冲突。下表把跨模型的约束差异也单列检查。

| 冲突 | 表现 | 处理 |
| --- | --- | --- |
| 属性冲突 | 类型、长度、单位或精度不同 | 统一取值域、单位和转换规则 |
| 命名冲突 | 同名不同实体、同实体不同名 | 统一术语表 |
| 结构冲突 | 同一对象在一处作实体、另一处作属性 | 按全局语义确定实体边界 |
| 域/约束冲突 | 不同局部图的码或联系基数不同 | 协商解决 |

**逻辑结构设计**还要：① 按规范化理论优化关系模式；② 设计用户**外模式**（视图），保证逻辑独立性与安全；③ 定义完整性约束与触发器；④ 评估连接代价决定是否反规范化。

**试一试**　学生与课程之间的多对多联系还有成绩属性，转换成关系模式时成绩放在哪里？

<details class="kb-reveal">
<summary>查看解析</summary>

放在连接学生与课程的选课关系中。成绩描述一次修读，不能只依赖学生或只依赖课程。

</details>

---

## 第 14 章 数据库物理结构设计、实施和运行维护

### 14.1 物理设计的内容（★★）

| 任务 | 具体决策 |
| --- | --- |
| 确定存储结构 | 选存储引擎（InnoDB）、聚簇键、行格式、表空间与数据文件路径 |
| **设计索引** | 对高频查询的 WHERE / JOIN / ORDER BY / GROUP BY 列建索引；联合索引按最左前缀排布；避免过度索引 |
| 聚簇（簇集） | 让相关记录便于一起访问。InnoDB 按聚簇键组织叶页，不保证相邻键在磁盘上物理连续 |
| **分区 / 分表** | RANGE（按日期）、LIST（按地区）、HASH/KEY（均匀打散）、子分区；分区裁剪减少扫描 |
| 确定系统配置 | Buffer Pool 大小、连接数、日志大小、刷盘策略、隔离级别 |
| 评估 | 估算存储空间、I/O 次数与响应时间，权衡时间/空间/维护代价 |

::: tip 分区与分库分表
- **分区**　仍是一张逻辑表。MySQL 中每个唯一键（含主键）都必须含分区表达式用到的全部列。MySQL 8.4 的用户分区 InnoDB 表不能定义外键，也不能被外键引用。第 5 章的 SC 表不能直接这样分区。
- **分库分表**：水平拆分（按用户 ID 取模/范围）、垂直拆分（按列拆冷热）；引入分片键选择、跨片 JOIN、分布式事务、全局唯一 ID（雪花算法）、分页与排序等难题，通常借助中间件（ShardingSphere、MyCat）或分布式数据库（TiDB、OceanBase）。
- **读写分离**：主库写、从库读，靠 binlog 复制；须处理**主从延迟**带来的"刚写就读不到"（可强制读主库或等待 GTID）。
:::

### 14.2 实施、试运行与运维（★★）

1. 用 DDL 建库建表、定义完整性约束与视图
2. 数据装载（批量导入：LOAD DATA INFILE / mysqlimport，仅在隔离导入且充分验证完整性时评估是否暂缓建立索引或约束；恢复外键检查不会自动重新校验此前数据）
3. 编写调试应用程序，联调测试
4. 试运行：小流量验证功能与性能，实测并调整索引/参数
5. 正式运行：监控（QPS、慢查询、连接数、锁等待、磁盘、复制延迟）
6. 维护：定期备份与恢复演练、转储与重组织、统计信息更新（ANALYZE TABLE）、安全审计与权限回收、版本升级与补丁、结构变更（在线 DDL：pt-osc / gh-ost）

| 常见性能问题 | 排查与对策 |
| --- | --- |
| 慢查询 | 慢查询日志 → `EXPLAIN` → 补/改索引、改写 SQL、避免 `SELECT *` |
| 锁等待 / 死锁 | `SHOW ENGINE INNODB STATUS`、缩短事务、按固定顺序更新；仅在业务一致性允许并验证后调整隔离级别 |
| 连接数打满 | 排查长事务与连接泄漏，用连接池、限制 `max_connections` |
| 磁盘/内存 | 冷热分离、归档历史表、调整 Buffer Pool、按恢复窗口与复制进度管理 binlog 留存 |

::: danger 易错 · 设计与实施
- 「概念结构设计**独立于**具体 DBMS」；「逻辑结构设计**依赖**所选数据模型」；「物理结构设计**依赖**具体 DBMS 与硬件」。
- 视图设计属于**逻辑结构设计**阶段（外模式），不是物理设计。
- 分区表不是"多张表"，应用 SQL 无需改写；分库分表则需要应用层/中间件配合。
- 规范化到 3NF 是设计**起点**而非终点，实际系统常因性能做有意识的反规范化，并用触发器/应用逻辑维护冗余一致性。
:::

**试一试**　增加索引后一个查询变快，是否足以决定保留该索引？

<details class="kb-reveal">
<summary>查看解析</summary>

还要比较实际工作负载下的使用频率、写入维护成本、存储开销和其他查询计划，再决定是否保留。

</details>

---

## 第 15 章 存储过程与函数

### 15.1 MySQL 编程基础（★★）

| 元素 | 语法 |
| --- | --- |
| 改结束符 | `DELIMITER //` 是 mysql 客户端命令，避免过程体内部的分号提前结束输入。驱动提交完整语句时通常不传它 |
| 局部变量 | `DECLARE v_name VARCHAR(20) DEFAULT '';` 放在本块可执行语句之前 |
| 赋值 | `SET v = 10;` / `SELECT col INTO v FROM t WHERE …;` |
| 用户变量 / 系统变量 | `@v`（会话级） / `@@global.var`、`@@session.var` |
| 分支 | `IF … THEN … ELSEIF … ELSE … END IF;` / `CASE … WHEN … THEN … END CASE;` |
| 循环 | `WHILE … DO … END WHILE` / `REPEAT … UNTIL … END REPEAT` / `LOOP … LEAVE label; … END LOOP` |
| 内置函数 | 字符串 `CONCAT/SUBSTRING/TRIM/UPPER`、数值 `ROUND/CEIL/FLOOR`、日期 `NOW/DATE_ADD/DATEDIFF`、聚合 `COUNT/SUM/AVG`、条件 `IFNULL/COALESCE/CASE` |

### 15.2 存储过程（★★★）

**存储过程**是定义并存储在数据库中的一段 SQL 程序（执行时仍可能解析及优化），可由 `CALL` 调用，可带参数并多次复用。

```sql
DELIMITER //
CREATE PROCEDURE sp_get_student(IN p_sdept VARCHAR(20), OUT p_cnt INT)
BEGIN
  DECLARE v_avg DECIMAL(5,2);
  SELECT COUNT(*), AVG(Sage) INTO p_cnt, v_avg
  FROM Student WHERE Sdept = p_sdept;
  SELECT p_sdept AS dept, p_cnt AS cnt, v_avg AS avg_age;
END //
DELIMITER ;

CALL sp_get_student('CS', @n);
SELECT @n;
-- DROP PROCEDURE IF EXISTS sp_get_student;  -- 仅清理实验时执行
```

| 参数模式 | 含义 |
| --- | --- |
| `IN` | 输入（默认），过程内可读、修改不传回 |
| `OUT` | 输出，过程内赋值后由调用者读取 |
| `INOUT` | 既输入又输出 |

| 优点 | 缺点 |
| --- | --- |
| 多条语句可合并调用，减少往返，封装业务规则与权限 | 调试和版本管理较复杂，移植性受方言限制，性能需实测 |

按第 6 章数据，过程返回 CS、2、19.50，输出参数 `@n` 为 2。若没有匹配学生，`COUNT(*)` 为 0，`AVG(Sage)` 为 NULL。

### 15.3 自定义函数与游标（★★）

```sql
-- 标量函数：必须有返回值、声明特征
DELIMITER //
CREATE FUNCTION fn_grade_level(g INT) RETURNS VARCHAR(10)
DETERMINISTIC
BEGIN
  RETURN CASE WHEN g IS NULL THEN '暂无成绩'
              WHEN g >= 90 THEN '优秀'
              WHEN g >= 60 THEN '及格'
              ELSE '不及格' END;
END //
DELIMITER ;
SELECT Sname, Cno, fn_grade_level(Grade) FROM Student JOIN SC USING(Sno);

-- 游标：逐行处理结果集（DECLARE 顺序：变量 → 游标 → HANDLER）
DELIMITER //
CREATE PROCEDURE sp_loop_score(OUT missing_count INT)
BEGIN
  DECLARE done INT DEFAULT 0;
  DECLARE v_g INT;
  DECLARE cur CURSOR FOR SELECT Grade FROM SC;
  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;
  SET missing_count = 0;
  OPEN cur;
  read_loop: LOOP
    FETCH cur INTO v_g;
    IF done = 1 THEN LEAVE read_loop; END IF;
    IF v_g IS NULL THEN
      SET missing_count = missing_count + 1;
    END IF;
  END LOOP;
  CLOSE cur;
END //
DELIMITER ;
```

::: danger 易错 · 存储过程与函数
| 比较项 | 存储过程 PROCEDURE | 函数 FUNCTION |
| --- | --- | --- |
| 调用 | `CALL sp()` | `SELECT fn()`，可嵌入 SQL 表达式 |
| 返回值 | 通过 OUT 参数/结果集，可无返回值 | **必须** `RETURNS` 且 `RETURN` 单值 |
| 参数 | IN / OUT / INOUT | 只有 IN |
| 事务 | 直接调用的过程可管理事务，被函数或触发器调用时受限 | 不能显式开始、提交或回滚事务 |
| 声明特征 | 可选 | 开启二进制日志且 `log_bin_trust_function_creators=0` 时，要如实声明 `DETERMINISTIC`、`NO SQL` 或 `READS SQL DATA` 中至少一项。 |

用 `CALL sp_loop_score(@missing)` 后查询 `SELECT @missing`，样例返回 1。成绩未录入不能直接算成零。实际统计可用 `SELECT COUNT(*) - COUNT(Grade) FROM SC`。

MySQL 存储程序游标为只读、不可倒回。声明顺序是变量和条件、游标、处理器。取到 NULL 是找到了一行，取不到下一行才触发 `NOT FOUND`。所以先检查 `done`，再处理当前行。
:::

**试一试**　在 MySQL 中，需要在 SELECT 表达式里调用并取得一个标量结果，应优先考虑存储过程还是存储函数？

<details class="kb-reveal">
<summary>查看解析</summary>

存储函数可返回一个值并用于表达式。存储过程通常用 CALL 调用，还可通过输出参数或结果集返回数据。

</details>

---

## 第 16 章 触发器和事件

### 16.1 触发器（★★★）

**触发器**绑定到表上的插入、修改或删除，由 MySQL 逐行执行。不能用 `CALL` 调用。本例演示插入前的校验和删除后的审计。第 5 章的 `CHECK` 已约束分数范围，日常只需保留能表达规则的声明式约束。

```sql
CREATE TABLE student_audit (
  Sno CHAR(7), Sname VARCHAR(30), op_time DATETIME, op_type VARCHAR(10)
) ENGINE=InnoDB;
DELIMITER //
CREATE TRIGGER trg_sc_before_insert
BEFORE INSERT ON SC
FOR EACH ROW
BEGIN
  IF NEW.Grade < 0 OR NEW.Grade > 100 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '成绩必须在 0~100 之间';
  END IF;
END //

CREATE TRIGGER trg_student_after_delete
AFTER DELETE ON Student
FOR EACH ROW
BEGIN
  INSERT INTO student_audit(Sno, Sname, op_time, op_type)
  VALUES (OLD.Sno, OLD.Sname, NOW(), 'DELETE');
END //
DELIMITER ;

SHOW TRIGGERS;
-- DROP TRIGGER IF EXISTS trg_sc_before_insert;   -- 清理时使用
```

| 要点 | 说明 |
| --- | --- |
| 触发时机 | `BEFORE`（可校验/改写 `NEW` 值）/ `AFTER`（审计、级联维护） |
| 粒度 | MySQL 只支持 **`FOR EACH ROW` 行级**触发器，不支持语句级 |
| `NEW` / `OLD` | `NEW` = 新行（INSERT/UPDATE 可用）；`OLD` = 旧行（UPDATE/DELETE 可用）；INSERT 无 `OLD`、DELETE 无 `NEW` |
| 组合 | MySQL 8.4 支持同表同一时机、同一事件的多个触发器。默认按创建顺序，可用 `FOLLOWS` 或 `PRECEDES` 调整 |
| 限制 | 不能再用 DML 修改触发语句正在使用的表，不能显式控制事务。外键的级联操作不会激活子表触发器 |

### 16.2 事件调度器（★★）

**事件**是按时间计划由**事件调度器线程**执行的一段 SQL，可一次性或周期性运行，类似数据库内的定时任务（对比 Linux crontab）。

```sql
SHOW VARIABLES LIKE 'event_scheduler';  -- 先查看实例状态，不改变全局设置
CREATE TABLE sc_daily (stat_day DATE PRIMARY KEY, cnt INT NOT NULL);
DELIMITER //
CREATE EVENT ev_count_sc
ON SCHEDULE EVERY 1 DAY STARTS CURRENT_TIMESTAMP + INTERVAL 1 DAY
DISABLE
DO BEGIN
  INSERT INTO sc_daily(stat_day, cnt) SELECT CURRENT_DATE, COUNT(*) FROM SC;
END //
DELIMITER ;
-- ALTER EVENT ev_count_sc ENABLE;     -- 核对环境、时区与定义者权限后才考虑启用
SHOW EVENTS;
-- DROP EVENT IF EXISTS ev_count_sc;
```

| 对比 | 触发器 | 事件 |
| --- | --- | --- |
| 触发源 | **表上的 DML 操作**（数据变化） | **时间**（到达计划时刻） |
| 频率 | 每次 DML 逐行触发 | 一次或周期性 |
| 典型用途 | 完整性校验、审计、级联维护 | 定时清理、统计汇总、报表生成 |

存储过程由调用方显式执行，触发器响应指定数据变更，事件按时间调度。选择前先确定业务操作由请求、行变更还是时间驱动。

::: danger 易错 · 触发器与事件
- 触发器与触发它的语句在**同一事务**内，触发器失败或 `SIGNAL` 抛错使触发它的语句失败。若涉及的表均为事务型（如 InnoDB），该语句改动回滚；之前已成功的事务内其他语句不一定自动回滚，应用需按错误类型决定是否回滚整个事务。非事务表不能保证撤销。见 [MySQL 触发器文档](https://dev.mysql.com/doc/refman/8.4/en/trigger-syntax.html)。
- 触发器隐式执行的 SQL 对应用「不可见」，是排查数据被莫名修改的常见盲区；上线前应 `SHOW TRIGGERS` 盘点。
- 行级触发器的成本受行数和每次执行的操作影响。批量导入时也要验证完整性，MySQL 没有通用的 `DISABLE TRIGGER` 语句。
- 本例事件创建时已停用，即使调度器已开启也不会自动执行。启用后每天记录一次选课总数。若同日重跑，需为已有日期设计重算或跳过规则。
:::

**试一试**　每次新增订单就写审计记录，与每天凌晨汇总订单，分别适合什么机制？

<details class="kb-reveal">
<summary>查看解析</summary>

前者可用插入触发器，由行变更触发。后者可用定时事件，需确认事件调度器已经启用。

</details>

---

## 第 17 章 使用编程语言连接 MySQL 数据库

### 17.1 连接流程与两种主流 API（★★★）

先加载驱动并连接，创建游标或语句对象，绑定参数并执行，最后读结果、结束事务和释放连接。以下都是只读示例，应查到李勇和刘晨。

Python 示例使用本机 Unix 套接字。`MYSQL_SOCKET` 需指向练习实例，`MYSQL_PASSWORD` 由运行环境安全提供。远程连接应另配受限账号并验证 TLS 证书。Java 片段假定已导入 `java.sql.*`，提供 `url`、`user` 和 `pwd`，在允许抛出 `SQLException` 的方法内执行。

```python
# PyMySQL 只读查询，使用第 8 章的本地账号。连接配置由运行环境提供
import os
import pymysql
conn = pymysql.connect(unix_socket=os.environ['MYSQL_SOCKET'], user='app',
                       password=os.environ['MYSQL_PASSWORD'], database='teaching',
                       charset='utf8mb4', autocommit=True)
try:
    with conn.cursor() as cur:
        cur.execute("SELECT Sname, Sage FROM Student WHERE Sdept=%s AND Sage>%s",
                    ('CS', 18))                 # %s 是占位符，不是字符串拼接
        for name, age in cur.fetchall():
            print(name, age)
finally:
    conn.close()
```

```java
// Java（JDBC，PreparedStatement 防注入）
String sql = "SELECT Sname, Sage FROM Student WHERE Sdept=? AND Sage>?";
try (Connection c = DriverManager.getConnection(url, user, pwd);
     PreparedStatement ps = c.prepareStatement(sql)) {
    ps.setString(1, "CS");
    ps.setInt(2, 18);
    try (ResultSet rs = ps.executeQuery()) {
        while (rs.next()) System.out.println(rs.getString("Sname"));
    }
}
```

| 对比 |  Statements | PreparedStatement / 参数化 |
| --- | --- | --- |
| SQL 结构 | 直接执行完整 SQL，常量语句无需拼接 | SQL 结构与参数分开，驱动可能在客户端处理，也可能交给服务器预处理 |
| 注入风险 | 拼接外部输入时高 | 值参数正确绑定时可防该处注入；动态标识符仍需白名单 |
| 重复执行 | 可能重复解析 | 服务端预处理可减少解析成本，是否采用服务器预处理及计划重用取决于驱动/数据库实现 |
| NULL / 特殊字符 | 拼接容易误把 NULL 写成文本 | 绑定值，按驱动要求选择类型，例如 JDBC 的 `setNull` |

### 17.2 事务边界与连接池（★★★）

```python
# 传入独占的空闲连接，有练习表的读写权限。金额类型为 DECIMAL
# account(id PRIMARY KEY, balance DECIMAL(10,2) NOT NULL)
conn.begin()
try:
    with conn.cursor() as cur:
        cur.execute("UPDATE account SET balance=balance-%s WHERE id=%s AND balance>=%s",
                    (100, 1, 100))
        if cur.rowcount != 1:
            raise ValueError("付款账户不存在或余额不足")
        cur.execute("UPDATE account SET balance=balance+%s WHERE id=%s", (100, 2))
        if cur.rowcount != 1:
            raise ValueError("收款账户不存在")
    conn.commit()
except Exception:
    conn.rollback()
    raise
```

**连接池**（HikariCP / Druid / DBUtils.PooledDB）：预先建立并复用物理连接，避免每次请求都做 TCP 握手与认证（昂贵）；需配置最小/最大连接数、空闲超时、连接有效性检测（`SELECT 1`）、等待超时。

| 实践要点 | 说明 |
| --- | --- |
| 参数化查询 | 所有外部输入必须绑定参数；动态表名/列名用**白名单** |
| 最小权限账号 | 应用连接不要 `root`，按功能分读写账号 |
| 显式事务 | 在同一空闲连接上开启事务，或关闭自动提交，明确提交或回滚。MySQL 不能用嵌套的 `START TRANSACTION` 替代保存点 |
| 资源释放 | `try-with-resources` / `finally` 关闭 ResultSet、Statement、Connection（归还池） |
| 字符集统一 | 核对客户端和表的字符集与排序规则。PyMySQL 可用 `utf8mb4`，Connector/J 的 `characterEncoding` 接受 Java 字符集名，如 `UTF-8` |
| 错误处理 | 键冲突先检查数据。死锁、锁等待超时需明确回滚范围，再决定是否重试整笔事务。提交结果不明时先核实，不能直接重复扣款 |

应用从连接池借出连接，预编译语句并绑定参数，执行后读取结果，提交或回滚事务，再释放结果和语句并归还连接。异常路径同样要释放资源。

::: tip 编程连接的五条工程结论
调用方负责在 `finally` 归还连接，归还前结束事务并复原会话设置。若连接已损坏，应交给连接池淘汰。
:::

> **跨科提示**：连接池复用 [计算机网络](/notes/network.html) 的 TCP 连接，线程池执行 [Java](/notes/java.html) 任务；二者应有界反压，数据库锁等待会使线程进入 [操作系统](/notes/os.html) 阻塞态。

**试一试**　转账的两条更新分属两个自动提交的连接，后一条失败，能靠一次回滚撤销前一条吗？

<details class="kb-reveal">
<summary>查看解析</summary>

不能。应在同一连接和支持事务的存储引擎上开启事务，核对两次更新结果后统一提交，出现错误则回滚。

</details>

---

## 综合例题精讲（跨章）

> 查询题使用第 6 章开头的教学库练习数据。若结果顺序影响判分，在 `ORDER BY` 中明确指定排序列和方向。

### 综 1 · SQL 综合查询（第 5、6 章）

**题**：基于教学库 `Student / Course / SC`，写出 5 条查询并给出结果。

<details class="kb-reveal">
<summary>查看解析</summary>

```sql
-- ① CS 系年龄小于 20 的学生姓名与年龄
SELECT Sname, Sage FROM Student WHERE Sdept='CS' AND Sage<20;
-- → 刘晨 | 19

-- ② 人数不少于 2 的系、人数与平均年龄
SELECT Sdept, COUNT(*) AS n, AVG(Sage) AS avg_age
FROM Student GROUP BY Sdept HAVING COUNT(*)>=2;
-- → CS | 2 | 19.5

-- ③ 选修「数据库」且成绩 > 80 的学生（三表连接）
SELECT s.Sname, sc.Grade FROM Student s
JOIN SC sc ON s.Sno=sc.Sno JOIN Course co ON sc.Cno=co.Cno
WHERE co.Cname='数据库' AND sc.Grade>80;
-- → 李勇 | 92

-- ④ 统计每位学生选课门数（含 0 门）
SELECT s.Sname, COUNT(sc.Cno) AS cnt FROM Student s
LEFT JOIN SC sc ON s.Sno=sc.Sno
GROUP BY s.Sno, s.Sname ORDER BY cnt DESC, s.Sno;
-- → 李勇 3 / 刘晨 2 / 王敏 1 / 张立 1

-- ⑤ 无人选修的课程（NOT EXISTS）
SELECT Cname FROM Course c
WHERE NOT EXISTS (SELECT 1 FROM SC sc WHERE sc.Cno=c.Cno);
-- → 操作系统
```
**易错复盘**：④ 若写 `COUNT(*)` 会把补 NULL 的行也计入；若写 `COUNT(sc.Grade)` 则王敏那门（Grade 为 NULL）会被漏掉，得到 0。⑤ 若改用 `NOT IN (SELECT Cno FROM SC)` 恰好也成立（SC.Cno 无 NULL），但一旦子查询含 NULL 就会整体返回空集。

</details>

### 综 2 · 从 1NF 分解到 BCNF（第 2、12 章）

**题**：`SLC(Sno,Sdept,Sloc,Cno,Grade)`，$F=\{(Sno,Cno) \to Grade, Sno \to Sdept, Sno \to Sloc, Sdept \to Sloc\}$。指出范式级别、异常，给出分解并验证无损与保持依赖。

<details class="kb-reveal">
<summary>查看解析</summary>

**解**（完整函数依赖推导见 12.3，无损与保持依赖验证见 12.4）：
1. 候选码为 `(Sno,Cno)`。Sdept 和 Sloc 单靠 Sno 就能确定，因此部分依赖于组合码，原模式只满足 1NF。
2. 异常为冗余、插入、删除、更新四类。
3. 先按部分依赖拆为 `SC(Sno,Cno,Grade)` 与 `SL(Sno,Sdept,Sloc)`，均达 2NF。
4. `SL` 中 `Sno→Sdept→Sloc` 且 `Sdept↛Sno`，存在传递依赖，再拆为 `SD(Sno,Sdept)`、`DL(Sdept,Sloc)`。
5. 两次分解的交集分别为 Sno、Sdept，前者决定 SL，后者决定 DL，因此都无损。三个子模式均达 BCNF。局部依赖还可推出 `Sno → Sloc`，所以保持原依赖。

**结论**：该分解同时满足无损连接、保持依赖与 BCNF，是理想结果；但并非所有模式都能三者兼得（BCNF 分解可能丢依赖，此时常停在 3NF）。

</details>

### 综 3 · E-R 图转关系模式（第 11、13 章）

**题**：图书借阅系统——`读者(借书证号, 姓名, 单位)`、`图书(书号, 书名, 作者, 库存)`；一个读者可借多本、一本可被多人借（**m:n**，联系含 `借期、还期`）；`单位(单位号, 名称)` 与读者是 **1:n**。给出关系模式集。

<details class="kb-reveal">
<summary>查看解析</summary>

1. 单位（单位号 PK，名称）。
2. 读者（借书证号 PK，姓名，单位号 FK）。单位和读者是 1:n，把 1 端的主码并入 n 端即可。
3. 图书（书号 PK，书名，作者，库存）。
4. 借阅（借阅 ID 为主键，借书证号和书号分别为外键，另存借期、还期）。若同一读者同一时刻只能借同一书号一次，对 `(借书证号,书号,借期)` 再加唯一约束。

若借期仅记到日，同一天再次借阅会撞键。要先约定时间精度和能否重复借。若要跟踪每一册，还应设置馆藏册号并让借阅记录引用它。1:n 也可另建联系表，但必须保证 n 端的键唯一。

</details>

### 综 4 · 事务调度可串行化（第 9 章）

**题**：判断调度 `S = R1(A) R2(A) W1(A) W2(A) R2(B) W2(B) R1(B) W1(B)` 是否冲突可串行化。

<details class="kb-reveal">
<summary>查看解析</summary>

与 9.4 为同一调度。A 上同时存在 $T2 \to T1$ 与 $T1 \to T2$，优先图含环，故不是冲突可串行化；完整冲突对推导见 9.4。
让两个事务在访问 A 前取得所需的排他锁并持有至事务结束，可使对 A 的冲突操作按同一顺序执行。一般两段锁协议允许逐步加锁，仍可能死锁。若约定开始前一次取得所有必需锁，申请不全就不持有任何锁，则破坏了请求与保持条件。

</details>

### 综 5 · 并发异常与隔离级别（第 9 章）

**题**：余额 `A=100`。T1、T2 都执行「读 A、减 10、写回」。若不加控制最终结果可能是多少？如何用隔离级别与锁避免？

<details class="kb-reveal">
<summary>查看解析</summary>

两笔操作顺序执行会得到 80。若都先读到 100，各算出 90 再写回，结果只有 90，第二次写覆盖了第一次扣款。

对策：
- **一级封锁协议**：在读 A 以计算更新前加 X 锁并持有至事务结束，第二个事务等待后读取最新余额 → 最终 80。
- **原子更新**：`UPDATE account SET balance=balance-10 WHERE id=1`（数据库对该行加行锁）→ 同样避免。
- 悲观锁在同一事务先 `SELECT balance FROM account WHERE id=1 FOR UPDATE`，按读到的余额更新后提交。
- 乐观锁用读取时的版本号限制更新并递增版本号。影响行数为 0 时应重新读取和判断，不能盲目重放旧值。
- RR 下两笔普通查询仍可能读到同一个快照值。若选择可串行化隔离，应把每次读和写包在同一事务里，并能处理冲突中止与重试。

</details>

### 综 6 · 索引与 EXPLAIN 诊断（第 6、7 章）

**题**：InnoDB 表 `SC(Sno,Cno,Grade)` 的主键是 `(Sno,Cno)`，另有联合索引 `idx(Sno,Grade)`，判断下列 4 条 SQL 能否用上索引，并说明如何改写。

<details class="kb-reveal">
<summary>查看解析</summary>

1. `WHERE Sno='2021001' AND Grade>80` 先按最左列等值定位，再在第二列做范围查找。
2. `WHERE Grade>80` 跳过最左列，满足条件时可能采用跳跃扫描，也可能扫描整个索引或全表。可建以 Grade 开头的索引。只有业务本来就限定学号时，才能补上 Sno 条件。
3. `WHERE SUBSTRING(Sno,1,4)='2021'` 对索引列使用了函数。可改为前缀匹配 `Sno LIKE '2021%'`，或给生成列建索引。
4. `SELECT Grade FROM SC WHERE Sno='2021001'` 所需字段都在索引中。若执行计划 Extra 显示 `Using index`，说明使用了覆盖索引，通常可减少回表。

**定位与覆盖分开看**　InnoDB 的二级索引还含主键列。本例的联合索引已含 Sno、Grade，并携带 Cno，因此即便前三问返回三列也可覆盖。能覆盖不代表能快速定位，第二问就可能需要扫描整个索引。

诊断顺序　先从慢查询日志找到语句。用 `EXPLAIN` 看 `type/key/rows/Extra`，检查最左前缀与函数，再调整索引或 SQL 并复测。小表全表扫描也可能更划算。

</details>

### 综 7 · 备份与时间点恢复方案（第 10 章）

**题**：某库每日 02:00 全量备份，binlog 保留 7 天。今日 14:30 误执行 `DROP TABLE orders`，如何恢复且尽量少丢数据？

<details class="kb-reveal">
<summary>查看解析</summary>

1. 保护现有数据和相关日志，按影响范围暂停写入或切换流量。确认快照可用、日志连续，记录误操作后已经发生的合法写入。

2. 在隔离实例还原 02:00 的全量备份。读取备份记录的文件名和位点，不用计划开始时间代替实际起点。

3. 用时间查找误操作，再定位该事务的起始位点。以下只生成待检查的回放文件，假设起止在同一日志内，位点仅作示意。

   ```bash
   mysqlbinlog --start-position=1234 --stop-position=5678 \
     binlog.000003 > replay.sql
   ```

   确认生成成功、事务完整且不含误删操作后，按第 10 章方法在隔离实例回放。

4. 核对订单、关联表和误删后的合法交易。先验证合并策略，再恢复缺失数据，不能把误删以后的合法写入也覆盖掉。

5. 复盘：加权限管控（应用账号不应有 DROP）、开启延迟从库、定期演练恢复

**RPO 和 RTO** 是业务目标。快照和连续日志齐全时，可在隔离实例恢复到误删前。实际丢失量、恢复时长还取决于后续交易合并、数据量、日志回放与校验。普通表的 `DROP` 无法用事务回滚撤销。

</details>

### 综 8 · 服务端编程与防注入综合（第 8、15、16、17 章）

**题**　在第 6 章练习数据上新增一条已评分的选课记录。新增时必须有 0 至 100 的成绩，并写审计日志。既有未评分记录保留。以下使用独立练习库，不重复安装第 16 章的示例触发器。

<details class="kb-reveal">
<summary>查看解析</summary>

```sql
CREATE TABLE sc_audit (
  Sno CHAR(7), Cno CHAR(2), Grade SMALLINT, op_time DATETIME
) ENGINE=InnoDB;
-- 数据库层额外检查本题要求的“新插入时必须有成绩”
DELIMITER //
CREATE TRIGGER trg_sc_check BEFORE INSERT ON SC FOR EACH ROW
BEGIN
  IF NEW.Grade IS NULL OR NEW.Grade < 0 OR NEW.Grade > 100 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='Grade out of range';
  END IF;
END //
-- AFTER 触发器写审计
CREATE TRIGGER trg_sc_audit AFTER INSERT ON SC FOR EACH ROW
BEGIN
  INSERT INTO sc_audit(Sno,Cno,Grade,op_time) VALUES(NEW.Sno,NEW.Cno,NEW.Grade,NOW());
END //
DELIMITER ;
```
```python
# 使用独享的空闲连接，账号须有 SC 的 INSERT 权限
sno, cno, grade = '2021002', '3', 86
try:
    conn.begin()
    with conn.cursor() as cur:
        cur.execute("INSERT INTO SC(Sno,Cno,Grade) VALUES(%s,%s,%s)",
                    (sno, cno, grade))
    conn.commit()
except Exception:
    conn.rollback()
    raise
finally:
    conn.close()
```
成功时，SC 和 sc_audit 各新增一行。改用另一个未选组合并传入 NULL，应拒绝写入，两表均不增行。触发器异常会撤销本条语句在事务表上的改动，整个业务事务仍由应用显式回滚。

</details>

## 易混概念对照表（速记）

| A | B | 关键区别 |
| --- | --- | --- |
| DB / DBMS / DBS | — | 数据集合 / 管理软件 / 含人、应用、硬件的完整系统 |
| 外模式 | 模式 | 用户局部视图（可多个） / 全局逻辑结构（唯一）；视图是外模式实现 |
| 逻辑独立性 | 物理独立性 | 由外模式/模式映像给 / 由模式/内模式映像给 |
| 概念结构设计 | 逻辑结构设计 | 独立于 DBMS（E-R） / 依赖数据模型（关系模式） |
| 候选码 | 主码 / 超码 | 最小唯一集（可多个） / 选定的一个 / 可能含多余属性 |
| 主属性 | 非主属性 | 属于任一候选码 / 其余；2NF/3NF 只管非主属性 |
| 实体完整性 | 参照完整性 | 主码非空唯一 / 外码须引用存在值或 NULL |
| 自然连接 | 等值连接 | 自动同名列等值并去掉重复列 / 显式指定等值条件并保留两侧列 |
| WHERE | HAVING | 分组前行过滤（不能用聚合） / 分组后组过滤（可用聚合） |
| DELETE | TRUNCATE / DROP | InnoDB 事务提交前可回滚可带 WHERE / DDL 隐式提交、重置自增 / 连结构一起删 |
| 视图 | 基本表 / 索引 | 虚表只存定义 / 实存数据 / 辅助定位的数据结构，哈希索引不保序 |
| 聚簇索引 | 二级索引 | 叶子存整行（唯一） / 叶子含主键，覆盖查询通常无需回表 |
| 脏读 | 不可重复读 / 幻读 | 读取未提交数据 / 同一行的值变化或消失 / 同一谓词命中的行集合变化 |
| 一级 / 二级 / 三级封锁协议 | 2PL | 分别防丢失修改 / 加防脏读 / 加防不可重复读；2PL 保证可串行化但可能死锁 |
| X 锁 | S 锁 | 同一记录上与其他事务的 S、X 冲突 / 读锁，多 S 可共存、与 X 互斥 |
| 2NF | 3NF / BCNF | 消非主属性部分依赖 / 消传递依赖 / 所有决定因素含码 |
| 无损连接 | 保持依赖 | 能精确还原原关系 / 约束可局部检查；3NF 可兼得，BCNF 分解不保证保持依赖 |
| 1:n 转换 | m:n 转换 | 通常把 1 端的键放到 n 端 / 通常另建关系，用组合码或代理键配合业务唯一约束 |
| binlog | redo / undo | Server 逻辑、复制与 PITR / InnoDB 物理、崩溃恢复 / 回滚与 MVCC |
| 主从复制 | 备份 | 高可用与读扩展，误删会同步 / 独立副本，可恢复到过去时刻 |

## 附录 A SQL 语法与公式速查

**模式与对象定义**

| # | 主题 | 语法 / 公式 |
| --- | --- | --- |
| 1 | 三级模式 | 外模式（多个）— 外模式/模式映像 → 逻辑独立性；模式（唯一）— 模式/内模式映像 → 物理独立性；内模式（唯一） |
| 2 | 关系模式 | $R(U,D,\mathrm{DOM},F)$，简写 $R(A_{1},\cdots,A_{n})$；关系为元组的有限集合 |
| 3 | 关系代数 | $\sigma_{F}(R)$ 选择、$\pi_{A}(R)$ 投影、$R\bowtie S$ 连接、$R\div S$ 除、$R \cup S$、$R-S$、$R \cap S$、$R \times S$ |
| 4 | 除运算 | $\pi_{Sno,Cno}(SC) \div \pi_{Cno}(Course)$，即选修全部课程的学生 |
| 5 | 建库 | `CREATE DATABASE [IF NOT EXISTS] db DEFAULT CHARACTER SET utf8mb4 [COLLATE …];` |
| 6 | 建表 | `CREATE TABLE t (col type [约束], …, [表级约束]) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;` |
| 7 | 六类约束 | `PRIMARY KEY`、`FOREIGN KEY … REFERENCES …`、`UNIQUE`、`NOT NULL`、`DEFAULT`、`CHECK` |
| 8 | 外键动作 | `ON DELETE {RESTRICT, CASCADE, SET NULL, NO ACTION}`（`UPDATE` 同理） |
| 9 | 改表 | `ALTER TABLE t ADD COLUMN c INT;`，改列用 `MODIFY` 或 `CHANGE`。改表名用 `ALTER TABLE t RENAME TO t2;` |
| 10 | 插入 | `INSERT INTO t[(cols)] VALUES(…),(…);` / `INSERT INTO t SELECT …` |
| 11 | 更新删除 | `UPDATE t SET c=… WHERE …;` / `DELETE FROM t WHERE …;` / `TRUNCATE TABLE t;` |
| 12 | SELECT 书写 | `SELECT [DISTINCT] … FROM … [JOIN … ON …] [WHERE …] [GROUP BY …] [HAVING …] [ORDER BY …] [LIMIT …]` |

**查询与数据操作**

| # | 主题 | 语法 / 公式 |
| --- | --- | --- |
| 13 | 查询的逻辑顺序 | FROM / JOIN → WHERE → GROUP BY → HAVING → SELECT（含窗口计算）→ DISTINCT → ORDER BY → LIMIT |
| 14 | 判空 | `IS NULL / IS NOT NULL`；`COALESCE(x, 默认值)` / `IFNULL` |
| 15 | 模糊匹配 | `LIKE '%串%'`，`_` 单字符，`ESCAPE` 转义；前置 `%` 通常不能用普通 B+ 树做前缀定位 |
| 16 | 聚合 | `COUNT(*)` 计全部行；`COUNT(col)/SUM/AVG/MAX/MIN` 忽略 `NULL` |
| 17 | 连接 | `INNER JOIN / LEFT JOIN / RIGHT JOIN / CROSS JOIN / 自连接（别名）` |
| 18 | 集合 | `UNION`（去重）/ `UNION ALL`（不去重）/ `INTERSECT` / `EXCEPT`（MySQL 8.0.31 起原生支持，旧版用 `JOIN`/`NOT EXISTS` 模拟） |
| 19 | 子查询 | `IN / ANY / ALL / EXISTS / NOT EXISTS`；派生表 `FROM (SELECT …) AS t` |
| 20 | CTE | `WITH cte AS (SELECT …) SELECT * FROM cte;`；递归 `WITH RECURSIVE` |
| 21 | 窗口函数 | `ROW_NUMBER() OVER(PARTITION BY … ORDER BY …)`、`RANK / LAG / LEAD` |
| 22 | 视图 | `CREATE [OR REPLACE] VIEW v AS SELECT … [WITH CHECK OPTION];` |
| 23 | 索引 | `CREATE [UNIQUE] INDEX idx ON t(c1,c2);` / `DROP INDEX` / `SHOW INDEX` / `EXPLAIN` |
| 24 | 最左前缀 | 联合索引 `(a,b,c)` 可用 `a`、`a,b`、`a,b,c`；不等范围之后的列通常不能继续缩小扫描区间，仍可过滤 |

**权限与事务**

| # | 主题 | 语法 / 公式 |
| --- | --- | --- |
| 25 | 用户权限 | `CREATE USER 'u'@'h' IDENTIFIED BY '…';` / `GRANT privileges ON db.t TO …;` / `REVOKE` / `SHOW GRANTS` |
| 26 | 角色 | `CREATE ROLE r; GRANT … TO r; GRANT r TO 'u'@'h'; SET DEFAULT ROLE r TO 'u'@'h';` |
| 27 | 事务 | `START TRANSACTION; … SAVEPOINT sp; … COMMIT / ROLLBACK [TO sp];` |
| 28 | ACID | $A\leftrightarrow\text{undo log}$；$C\leftrightarrow\text{完整性约束}+A/I/D$；$I\leftrightarrow\text{锁}+\text{MVCC}$；$D\leftrightarrow\text{redo log}$ |
| 29 | 隔离级别 | `READ UNCOMMITTED / READ COMMITTED / REPEATABLE READ(MySQL 默认) / SERIALIZABLE` |
| 30 | 查看隔离级别 | `SELECT @@transaction_isolation;`（MySQL 8.0；旧版 `@@tx_isolation`） |
| 31 | 显式加锁 | `SELECT … FOR UPDATE`（$X$）/ `LOCK IN SHARE MODE`（$S$，8.0 可用 `FOR SHARE`） |
| 32 | 三级封锁 | 一级：写前 $X$ 锁至事务末（防丢失修改）；二级：+读 $S$ 锁读完放（防脏读）；三级：+读 $S$ 锁至末（防不可重复读） |

**并发与恢复**

| # | 主题 | 语法 / 公式 |
| --- | --- | --- |
| 33 | 2PL | 扩展阶段只加锁、收缩阶段只放锁 ⇒ 冲突可串行化（充分非必要），不保证无死锁 |
| 34 | 逻辑导出 | `mysqldump --login-path=lab_source --single-transaction --routines --events --triggers --source-data=2 --databases teaching > teaching.sql` |
| 35 | 隔离还原 | `mysql --login-path=lab_restore < teaching.sql`，执行前确认目标实例为空，导出文件含建库和选库语句 |
| 36 | PITR | 时间用于查找，`--start-position` 用备份位点，`--stop-position` 指误操作事务起点。先检查再回放 |
| 37 | 日志分工 | binlog（Server/逻辑，复制+PITR）、redo（InnoDB/物理，崩溃恢复）、undo（回滚+MVCC） |
| 38 | 内部两阶段提交 | InnoDB 准备 → 写入并同步 binlog → 引擎提交。恢复时核对准备中事务的提交标识 |
| 39 | 函数依赖 | $X \to Y$；完全 $X \xrightarrow{f} Y$、部分 $X \xrightarrow{p} Y$、传递 $X \xrightarrow{t} Z$ |
| 40 | Armstrong | A1 自反律、A2 增广律、A3 传递律；推论：合并/分解/伪传递 |

**规范化与应用**

| # | 主题 | 语法 / 公式 |
| --- | --- | --- |
| 41 | 闭包 | $X^{+}$ 反复并入满足 $A\subseteq X^{+}$ 的 $A \to B$ 中的 $B$；$X^{+}=U \Rightarrow X$ 为超码 |
| 42 | 范式 | 1NF 原子值；2NF 非主属性完全依赖码；3NF 非平凡 $X\to A$ 中 $X$ 为超码或 $A$ 为主属性；BCNF 中 $X$ 为超码；4NF 非平凡 MVD 的 $X$ 为超码 |
| 43 | 二元分解无损 | $R \to R1,R2$ 无损 ⟺ $(R1 \cap R2) \to(R1- R2)$ 或 $(R1 \cap R2) \to(R2- R1)$ 在 $F^{+}$ 中 |
| 44 | ER 转换 | 1:1 可在合适一方加唯一外键，1:n 通常在 n 端加外键，m:n 另建关系并保留联系属性及业务唯一约束 |
| 45 | 六阶段 | 需求分析 → 概念结构 → 逻辑结构 → 物理结构 → 实施 → 运行维护 |
| 46 | 存储过程 | mysql 客户端用 `DELIMITER //`，过程 `CREATE PROCEDURE p(IN a INT, OUT b INT) BEGIN SET b=a; END //`，再用 `DELIMITER ;` |
| 47 | 函数 | `CREATE FUNCTION f(x INT) RETURNS type DETERMINISTIC BEGIN RETURN …; END` |
| 48 | 游标 | `DECLARE cur CURSOR FOR …; DECLARE CONTINUE HANDLER FOR NOT FOUND SET done=1; OPEN / FETCH / CLOSE` |
| 49 | 触发器 | `CREATE TRIGGER trg BEFORE / AFTER INSERT / UPDATE / DELETE ON t FOR EACH ROW BEGIN … NEW/OLD … END` |
| 50 | 事件 | `SHOW VARIABLES LIKE 'event_scheduler';`，用 `CREATE EVENT e ON SCHEDULE EVERY 1 DAY DISABLE DO …;` 建立停用的事件 |
| 51 | 参数化 | Python `cur.execute("… WHERE a=%s AND b=%s",(x,y))`；Java `PreparedStatement` + `setString/setInt` |
| 52 | 例题结果 | 教学库：CS 系 2 人、平均 19.5；李勇 92；选课数 3/2/1/1；`COUNT(*)=7`、`COUNT(Grade)=6`；无人选修=操作系统 |
| 53 | 日期时间 | `TIMESTAMP` 基础 4 B、受时区影响；`DATETIME` 通常 5 B，`DATETIME(p)` 另加 0/1/2/3 B |

## 附录 B 易错点速查

1. DBS $\ne DB$：数据库系统还包含 DBMS、应用、DBA、用户与硬件平台。
2. 文件系统阶段的根本缺陷是数据共享性差、冗余大、数据独立性差，不只是"速度慢"。
3. 三级模式中模式与内模式**各只有一个**，外模式可以有多个。
4. 逻辑独立性来自外模式/模式映像，物理独立性来自模式/内模式映像，别对调。
5. 视图是外模式在 SQL 中的实现，不是内模式。
6. 概念模型（E-R）**独立于**具体 DBMS；逻辑模型依赖数据模型，物理模型依赖 DBMS 与硬件。
7. 数据模型三要素是数据结构、数据操作、完整性约束，不含"数据字典"。
8. 国产数据库、NoSQL、NewSQL 属于不同分类维度，不能混为一谈。

9. 关系要求**元组不重复、分量原子**；允许重复行的"表"严格说不是关系。
10. 关系模式中列的次序与行的次序都可任意交换，不影响语义。
11. 候选码可有多个，主码只能选一个；全码指全部属性共同构成码。
12. 外码可以自引用。InnoDB 组合外键只要一列为 NULL 就不要求匹配父表，前提是该列允许 NULL。
13. 实体完整性只约束主码；MySQL 的 UNIQUE 列允许多个 NULL。
14. 外码违反时可选 RESTRICT/CASCADE/SET NULL，默认是拒绝。
15. 自然连接会按**同名属性**自动等值并去掉重复列；等值连接保留两列。
16. 若无同名属性却写 `R⋈S`，结果退化为笛卡尔积。
17. 投影 $\pi$ 会去重；SQL 的 `SELECT` 默认不去重，须显式 `DISTINCT`。

18. SQL 是非过程化、面向集合的语言；一次操作作用于元组集合而非单条记录。
19. `TRUNCATE` 属于 **DDL**、隐式提交、不可回滚、重置自增值；`DELETE` 是 DML。
20. MySQL 中大多数 DDL 隐式提交，不能被事务回滚。
21. `CONCAT` 是 MySQL 方言，标准 SQL 用 `||`；`LIMIT` 也不是标准 SQL。
22. 反引号用于标识符、单引号用于字符串；双引号在默认模式下也可作字符串。

23. MySQL 的 `utf8` 是 utf8mb3，存不了 emoji；应统一 `utf8mb4`。
24. 改数据库默认字符集**不会**转换已有表/列，需 `CONVERT TO CHARACTER SET`。
25. InnoDB 支持事务、行锁、外键、崩溃恢复；MyISAM 是表锁、无事务、无外键。
26. `SHOW ENGINES` 查看引擎，转换引擎前检查重建成本、锁影响、事务和外键能力。

27. `INT(11)` 的 11 是显示宽度，不限制取值范围。
28. 记账金额可用精确的 `DECIMAL` 或整数最小单位，避免用近似浮点数。
29. `TIMESTAMP` 基础占 4 字节、受时区影响且有 2038 问题；`DATETIME` 与时区无关，MySQL 5.6.4+ 通常 5 字节，`DATETIME(p)` 另加 0/1/2/3 字节（p=0、1~2、3~4、5~6）。
30. `CHAR` 定长、`VARCHAR` 变长；MySQL 中 `VARCHAR(n)` 的 n 是字符数。
31. 组合主码要写成表级约束 `PRIMARY KEY(c1,c2)`。
32. 建表顺序：先父表后子表；删表顺序：先子表后父表。
33. MySQL 8.0.16 之前的 `CHECK` 只解析不生效，不能依赖它做校验。
34. `UPDATE/DELETE` 不带 WHERE 作用于全表，生产环境应开 `sql_safe_updates`。

35. 按 FROM / JOIN → WHERE → GROUP BY → HAVING → SELECT → DISTINCT → ORDER BY → LIMIT 推导结果。实际执行计划可不同。
36. `WHERE` 不能直接用本查询层的聚合结果或 SELECT 别名。
37. `HAVING` 用于**组**过滤；没有 GROUP BY 时聚合函数把整个结果当一组。
38. `ONLY_FULL_GROUP_BY` 会检查非聚合列的分组、函数依赖和单值限制，与严格模式是不同开关。
39. `NULL = NULL` 结果是 UNKNOWN；判空必须用 `IS NULL / IS NOT NULL`。
40. `COUNT(*)` 计全部行，`COUNT(col)` 跳过 NULL；`AVG/SUM` 也忽略 NULL。
41. 标量 `NOT IN` 子查询含 NULL，单独作为 WHERE 条件时结果为空（FALSE 或 UNKNOWN 均不通过）；反连接宜用相关 `NOT EXISTS` 并按业务处理外层 NULL。
42. LEFT JOIN 后统计"个数"必须用 `COUNT(右表保证非空的列)`，用 `COUNT(*)` 会把补 NULL 行算进去，若统计可空列还会漏掉真实匹配行。
43. `UNION` 要求列数相同、对应列类型兼容，结果去重且不保证有序；确认无重复时优先 `UNION ALL`。
44. 稳定的前 N 名需要能打破并列的排序键。按唯一 id 升序翻页可用 `WHERE id > last_id ORDER BY id LIMIT 20`。

45. 普通视图保存定义，执行时可合并查询或临时物化。
46. 分组聚合视图不可直接更新，其他情况需分别检查可更新列与插入限制，不能只凭含子查询就下结论。
47. `WITH CHECK OPTION` 拒绝使行不再满足视图条件的更新。
48. 索引占用额外空间，B+ 树按键组织，哈希索引不保证有序。MySQL 普通视图不能直接建索引。
49. B+树叶子层有链表，适合范围查询；HASH 索引只适合等值。
50. 前置 `%`、函数运算、跳过索引首列通常妨碍直接定位，仍可能覆盖扫描、跳跃扫描或使用匹配的函数索引。
51. 二级索引叶子存主键值，查非索引列需**回表**；覆盖索引可避免回表。
52. 索引通常增加写入维护成本。低选择性列能否受益，还要看数据分布、过滤条件和覆盖情况。

53. MySQL 身份是 `'user'@'host'`，`localhost` 与 `%` 是两个不同账号。
54. MySQL 8.0 起须先 `CREATE USER` 再 `GRANT`，旧版隐式创建用户的写法已废弃。
55. `REVOKE` 只收权限不删用户；删用户用 `DROP USER`。
56. `GRANT/CREATE USER` 自动生效，不需要 `FLUSH PRIVILEGES`。
57. 前端校验与字符串转义都不能替代**参数化查询**；动态表名须用白名单。

58. 事务四个特性缩写为 **ACID**：原子性、一致性、隔离性、持久性。
59. undo 支持撤销，redo 支持恢复，锁与 MVCC 支持隔离。一致性还需要正确的业务逻辑和完整性约束。
60. MySQL 默认 `autocommit=1`；单条 DML 自动提交，显式事务需 `START TRANSACTION`。
61. 脏读看对方是否已提交，不可重复读看同一行，幻读看同一查询条件命中的行集合。
62. 更新也可能使记录进入或离开查询范围。判断能否看到变化还须看隔离级别与读取方式。
63. MySQL InnoDB 默认隔离级别是 **REPEATABLE READ**（Oracle/PostgreSQL 是 READ COMMITTED）。
64. RR 下按旧快照读后直接覆盖可能丢失更新。用原子更新、事务内锁定读或版本条件更新。
65. 一级封锁协议防丢失修改、二级加防脏读、三级加防不可重复读。
66. 两段锁协议保证冲突可串行化，但一般不能排除死锁。优先图有环时，只能断定调度不具备冲突可串行化性质。
67. 同一记录上，其他事务的 S 和 X 都与 X 冲突，多个 S 可以共存。
68. RC、RR 下普通快照读一般不加记录锁，锁定读如 `FOR UPDATE` 则会加锁。
69. RC 每次一致性读生成新 ReadView，RR 通常在首次一致性读建立并复用（也可提前建立）。

70. binlog 是 Server 层逻辑日志（复制/PITR），redo 是 InnoDB 层物理日志（崩溃恢复）。
71. undo log 同时服务于事务回滚与 MVCC 版本链；MyISAM 没有 redo/undo。
72. 普通内部事务处于准备状态时，恢复需核对 binlog 中对应事务的提交标识。异步复制仍可能有延迟。
73. `TRUNCATE/DROP` 是 DDL、隐式提交，误删通常需借助可用备份、连续 binlog 或其他可验证恢复途径。
74. 主从复制**不是备份**（误删会同步到从库），仍需独立备份与恢复演练。
75. RPO 限定可接受的数据丢失时间范围，RTO 限定恢复时长。是否达标要靠演练验证。

76. 数据库设计按需求、概念、逻辑、物理、实施、运维展开，也可迭代。需求数据字典会持续补充。
77. DFD 四要素：外部实体、处理、数据流、数据存储。
78. 「概念结构设计独立于 DBMS」「逻辑结构设计依赖数据模型」「物理设计依赖 DBMS」——三句常考。

79. 2NF 只消除**非主属性**对码的部分依赖；3NF 再消除传递依赖。
80. 全主属性的关系至少 3NF，但可能因"决定因素不含码"而不满足 BCNF。
81. BCNF 要求每个非平凡函数依赖的决定因素都含候选码；4NF 再处理多值依赖。
82. $X \to Z$ 为传递依赖还要求 $Y \not\to X$，否则是相互决定。
83. 二元分解无损判据：$(R1 \cap R2) \to(R1- R2)$ 或 $(R1 \cap R2) \to(R2- R1)$ 在 F+ 中。
84. 3NF 可同时做到无损与保持依赖；按 BCNF 违例逐次分解可保证无损，但可能丢失依赖。
85. 范式越高并非越好：连接开销上升，读多写少的分析场景常主动反规范化。

86. 1:n 联系通常把 1 端码并入 n 端；也可建独立联系表并约束 n 端码唯一。m:n 联系通常独立建表，参照完整性和业务唯一性必须保留，主码可用组合键或代理键配合唯一约束。
87. 联系自身的属性（成绩、借期）在转换时不能丢。
88. 合并局部 E-R 图要检查属性、命名、结构冲突，还要统一域和约束。
89. 视图/外模式设计属于**逻辑结构设计**阶段，不属于物理设计。

90. 分区表在逻辑上是一张表，但有唯一键、外键限制。分库分表还需处理路由和跨片查询。
91. 规范化到 3NF 是设计起点，实际系统常为性能有意识反规范化并维护冗余一致性。
92. 生产代码的重点不是"能连上数据库"，而是参数化防注入、连接池归还、显式事务、短事务与死锁重试。


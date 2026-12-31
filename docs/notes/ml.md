---
summary: "《Python 机器学习基础教程》8 章精读笔记：以 scikit-learn 为主线，覆盖监督学习算法选型、无监督学习与预处理、特征工程、交叉验证与网格搜索、Pipeline 防数据泄漏、文本处理；按考点重排为表格与短条目，保留关键 API 与参数。"
---

# Python 机器学习笔记

::: info 笔记概要
- **底本**：Andreas C. Müller、Sarah Guido 著《Introduction to Machine Learning with Python》（张亮 译，人民邮电出版社，2018），全书 8 章、约 300 页
- **核心内容**：机器学习基本概念 → 监督学习算法与泛化 → 无监督学习与预处理 → 数据表示与特征工程 → 模型评估与改进 → 算法链与管道 → 文本数据 → 工程化总结
- **关键词**：估计器、泛化、过拟合、正则化、交叉验证、网格搜索、Pipeline、One-Hot、tf-idf、词袋、聚类、PCA
:::

**跨科提示**

| 科目 | 衔接要点 |
| --- | --- |
| [Python 数据分析](/notes/python.html) | `DataFrame` → `X`/`y`；划分数据前先明确清洗与特征构造。 |
| [数据挖掘](/notes/datamining.html) | `statsmodels` 做推断，`sklearn` 做预测；$p$ 值不替代泛化指标。 |
| [机器学习理论](/notes/mltheory.html) | 损失、$\lambda$ / `C` / `alpha` 与评估同口径；AP 不等于梯形 PR-AUC。 |
| [MATLAB](/notes/matlab.html) | 矩阵与最优化对应模型推导；统计工具箱对应 Pipeline 的拟合—变换流程。 |
| [C 语言](/notes/welcome.html) | 0 基索引、连续存储与浮点误差是数值计算的底层。 |

## 全书目录

| 章节 | 主要内容 |
| --- | --- |
| 第 1 章 | 引言：机器学习能解决什么、Python 与 scikit-learn 生态、鸢尾花第一个模型 |
| 第 2 章 | 监督学习：分类与回归、泛化与过拟合、k-NN / 线性模型 / 朴素贝叶斯 / 决策树 / 集成 / SVM / 神经网络、不确定度估计 |
| 第 3 章 | 无监督学习与预处理：缩放、PCA / NMF / t-SNE、k 均值 / 凝聚 / DBSCAN |
| 第 4 章 | 数据表示与特征工程：One-Hot、分箱、交互与多项式、非线性变换、特征选择、专家知识 |
| 第 5 章 | 模型评估与改进：交叉验证、网格搜索、混淆矩阵与二分类指标、PR / ROC 曲线 |
| 第 6 章 | 算法链与管道：数据泄漏、Pipeline、`步骤名__参数`、同时搜索预处理与模型参数 |
| 第 7 章 | 处理文本数据：词袋、停用词、tf-idf、n 元分词、词干提取与词形还原、LDA 主题模型 |
| 第 8 章 | 全书总结：方法论、从原型到生产、自定义估计器、更大规模数据与后续方向 |

---

## 第1章 引言

先划分训练集和测试集，再在训练数据上拟合。转换器用 transform 生成特征，预测器用 predict 输出结果。若需调参，在训练集内部验证，最后才用测试集评估。

### 1.1 为什么需要机器学习

早期「智能」应用靠人工编写 `if / else` 规则（例如垃圾邮件关键词黑名单）。这种专家规则体系有两个根本缺点：

1. 逻辑只适用于**单一领域、单项任务**，任务稍变就要重写整个系统；
2. 需要**深刻理解人类专家的决策过程**，而很多感知任务（如人脸检测）人类根本无法把判定规则显式写出来。

机器学习把「从已知示例中**泛化**」这一步自动化：给算法输入 / 输出对，算法自己找出映射，并能对前所未见的输入给出预测。

| 类型 | 数据 | 目标 | 示例 |
| --- | --- | --- | --- |
| **监督学习** | 输入 + 预期输出（有标签） | 对新输入预测输出 | 手写邮编识别、肿瘤良恶性判断、信用卡欺诈检测 |
| **无监督学习** | 只有输入，无输出 | 发现结构、表示或分组 | 博客主题归纳、客户分群、异常访问检测 |
| **半监督 / 自监督**（补充） | 少量有标注 + 大量无标注 / 自造监督信号 | 降低标注成本、学习通用表示 | 伪标签、BERT 掩码语言模型 |
| **强化学习**（补充） | 与环境交互的状态-动作-奖励序列 | 最大化长期累计回报 | 游戏 AI、机器人控制、推荐策略 |

**术语**：表格中的每一行是一个样本（sample）/ 数据点，每一列是一个**特征（feature）**；把数据整理成合适表示的过程叫**特征提取 / 特征工程**。书中反复强调：如果数据里根本不含某信息（例如只有姓氏想预测性别），任何算法都无能为力；理解数据与任务的关系，比随机挑一个算法重要得多。

建模前应先回答：想回答什么问题？已有数据能否回答？怎样把问题表述成机器学习问题？数据是否足够？收集数据会有什么伦理与隐私成本？

### 1.2 Python 与 scikit-learn 生态

| 库 | 作用 | 笔记要点 |
| --- | --- | --- |
| **NumPy** | `ndarray` 多维数组，scikit-learn 的**基础数值结构** | `X` 通常为二维数组、DataFrame 或稀疏矩阵；不要求转成同类型 `ndarray`，分类特征需先编码 |
| **SciPy** | 科学计算函数集合 | 最重要的是 `scipy.sparse` 稀疏矩阵，用于大部分元素为 0 的数据（如词袋） |
| **matplotlib** | 科学绘图 | 散点图、散点图矩阵用于观察数据 |
| **pandas** | DataFrame，数据清洗与查看 | `value_counts()` 检查分类列取值；`scatter_matrix` 画散点图矩阵 |
| **Jupyter Notebook** | 交互式迭代开发 | 机器学习本质上是数据驱动的迭代过程 |
| **mglearn** | 本书配套的绘图 / 数据辅助库 | 仅用于美化绘图与加载示例数据，不是重点 |
| **scikit-learn** | 机器学习算法实现 | 依赖 NumPy + SciPy；所有算法都是**估计器类** |

> 书中使用 Python 3（写作时为 3.5），并强调 `random_state` 固定随机种子以保证结果可复现。本轮 API 以 scikit-learn ≥1.2 为基线；1.8 起 `LogisticRegression.penalty` 已弃用（计划 1.10 移除），新代码用 `l1_ratio` 指定 L1/L2/弹性网。

### 1.3 scikit-learn 估计器接口（★）

所有算法（预处理、监督、无监督）都实现为**估计器（Estimator）类**：

```python
from sklearn.datasets import load_iris
from sklearn.model_selection import train_test_split
from sklearn.neighbors import KNeighborsClassifier

iris = load_iris(as_frame=True)
X_train, X_test, y_train, y_test = train_test_split(
    iris['data'], iris['target'], random_state=0)   # 默认 75% 训练 / 25% 测试
X_new = X_test[:1]                                  # 单条预测也保持二维

knn = KNeighborsClassifier(n_neighbors=1)           # 1. 实例化并设参数
knn.fit(X_train, y_train)                           # 2. 用训练数据构建模型
pred_new = knn.predict(X_new)                       # 3. 单条预测（输入必须是二维数组）
print(knn.score(X_test, y_test))                    # 4. 评估：分类默认准确率
```

**接口约定**：

| 方法 | 作用 |
| --- | --- |
| `fit(X, y)` | 学习模型；`X` 为二维连续值数组 / 稀疏矩阵，`y` 为一维目标（监督学习需要） |
| `predict(X)` | 产生新输出（分类标签、回归值、簇标签） |
| `transform(X)` | 产生输入数据的**新表示**（缩放、降维、特征提取） |
| `fit_transform(X)` | `fit` 与 `transform` 合并 |
| `score(X, y)` | 评估；分类默认**准确率**，回归默认 $R^{2}$ |

> 通常调用 `fit` 会重新拟合模型，而不是增量训练；支持 `warm_start=True` 或 `partial_fit` 的估计器有例外。

### 1.4 第一个应用：鸢尾花分类

1. **初识数据**：`load_iris()` 有 150 朵花、4 个特征（花萼/花瓣长宽）、3 个类别，是**三分类**监督问题；数据通常是 `Bunch` 对象（含 `data`、`target`、`target_names`、`DESCR`）。
2. **划分数据**：训练分数可帮助诊断拟合情况。估计泛化能力要使用没有参与拟合和选择的数据。普通独立样本的 `train_test_split` 默认 `shuffle=True`、75% / 25%；分类可加 `stratify=y`。时序或分组数据不能随机打乱，应改用时间切分或分组切分。
3. **观察数据**：先可视化（散点图 / 散点图矩阵），不要一上来就建模。散点图矩阵主要呈现两两关系，可能漏掉三个及以上特征的交互作用。
4. **建模**：k 近邻取训练集中距离最近的 k 个邻居，用多数类别投票；`KNeighborsClassifier(n_neighbors=1)`。
5. **评估**：取 `train_test_split(X, y, random_state=0)`，其余参数默认。1 近邻在 38 个测试样本中分对 37 个，准确率约 **97.4%**。这是一次划分的结果，不能保证新样本也达到同一准确率。

### 1.5 易错点

- 普通独立样本可按需打乱；预测未来要保持时间顺序，评估新群体时可随机分组，但同一组不能跨训练和验证两侧。`random_state` 只控制切分的可复现性。
- 预测单条数据时也要构造成**二维数组**（`X_new.reshape(1, -1)` 或 `[[...]]`），scikit-learn 不接受一维输入。
- 准确率高不等于模型可用：第 5 章会说明类别不平衡时 90% 准确率可能来自「永远预测多数类」。

**试一试**　1000 条记录中只有 10 个正例，模型永远预测负类，准确率是多少？它找到了几个正例？

<details class="kb-reveal">
<summary>查看解析</summary>

准确率为 990 ÷ 1000 = 99%，却一个正例也没找到。先把它当基线，再检查正类召回率和精确率。

</details>

---

## 第2章 监督学习

训练和验证误差都高时检查欠拟合。训练误差低而验证误差明显偏高时检查过拟合、数据分布差异及划分方式。

### 2.1 分类与回归

每当想要根据给定输入预测某个结果，且有输入 / 输出对的示例时，就用监督学习。这些对构成训练集，目标是对未见过的新数据准确预测。

| 任务 | 输出 | 例子 | `score` 默认指标 |
| --- | --- | --- | --- |
| **分类** | 离散的**类别**（class） | 鸢尾花品种、 spam / 非 spam | 准确率 accuracy |
| **回归** | 连续值 | 房价、内存价格、租车数量 | **$R^2$（决定系数）** |

$R^{2}= 1$ 为完美预测，$R^{2}= 0$ 相当于「预测评估集均值」的常数模型，也可能为负（比该常数模型更差）；用训练集均值预测时，只有训练/评估集均值相近才恰为 0。二分类是最容易理解的情形，但书中大多数算法**既能分类也能回归**，且分类算法都能用于多分类。

### 2.2 泛化、过拟合与欠拟合（★）

为什么模型在训练集上表现很好，在验证集上却很差？

先检查训练集与验证集的划分和预处理。若数据分布相近且没有泄漏，训练准确率 99%、验证准确率 70% 提示可能过拟合。可用[交叉验证](mltheory.md#_5-3-交叉验证与泛化理论)比较简化前后的模型，保留测试集作最终评价。

类别不均衡时还要看[混淆矩阵](mltheory.md#_5-2-混淆矩阵与评估指标)。

<figure class="note-figure"><svg viewBox="0 0 360 83" role="img" aria-label="模型选择与最终评估的数据分工"><rect x="7" y="10" width="100" height="62" rx="6" stroke="currentColor" fill="none"/><text x="57" y="36" fill="currentColor" text-anchor="middle">训练集</text><text x="57" y="57" fill="currentColor" text-anchor="middle">拟合参数</text><path d="M108 41h19l-6 -6m6 6l-6 6" fill="none" stroke="var(--kb-ink)" stroke-width="2"/><rect x="130" y="10" width="100" height="62" rx="6" stroke="currentColor" fill="none"/><text x="180" y="36" fill="currentColor" text-anchor="middle">验证集</text><text x="180" y="57" fill="currentColor" text-anchor="middle">比较方案</text><path d="M231 41h19l-6 -6m6 6l-6 6" fill="none" stroke="var(--kb-ink)" stroke-width="2"/><rect x="253" y="10" width="100" height="62" rx="6" stroke="currentColor" fill="none"/><text x="303" y="36" fill="currentColor" text-anchor="middle">测试集</text><text x="303" y="57" fill="currentColor" text-anchor="middle">最终评估</text></svg></figure>

| 概念 | 含义 | 典型信号 |
| --- | --- | --- |
| **泛化** | 模型在**前所未见的新数据**上表现良好的能力 | 训练集与测试集分数接近且都高 |
| **过拟合** | 过分关注训练数据，把噪声也拟合进去 | 训练集分数很高、测试集明显更低 |
| **欠拟合** | 模型太简单，连训练数据中的变化都抓不住 | 训练集与测试集分数**都低且接近** |

**学习曲线**　随训练样本增加，若训练得分高而验证得分仍明显较低，增加有代表性的数据可能缩小差距。若两者趋于同一较低水平，先检查特征、模型容量和标签质量。

**常用样本数据集**：`forge`（二分类玩具数据）、`wave`（一维回归）、`cancer`（乳腺癌，569 样本 / 30 特征）、`iris`、`digits`、`make_blobs` / `make_moons`；回归替代数据用 `fetch_california_housing`（20,640 样本 / 8 特征，首次需下载）或 `load_diabetes`（442 / 10）。教材 Boston 数据仅保留为历史示例。

::: warning Boston 数据集版本说明
`boston_housing` 及本文后续 Boston 叙述均为历史教材示例。`load_boston` 已从 scikit-learn 1.2 起移除；新项目请改用 `fetch_california_housing`（首次调用需下载）或本地内置的 `load_diabetes`。替代数据的特征、样本量与噪声不同，教材中的最优参数和分数**不能直接照搬**。
:::

### 2.3 监督学习算法（上）

连续目标先建立回归基线，离散目标先建立分类基线。再按样本量、特征尺度、非线性和解释要求比较线性模型、邻近方法、核方法与树模型。

#### 2.3.1 k 近邻（k-NN）

```python
from sklearn.neighbors import KNeighborsClassifier, KNeighborsRegressor
clf = KNeighborsClassifier(n_neighbors=3).fit(X_train, y_train)
reg = KNeighborsRegressor(n_neighbors=3).fit(X_train, y_train)
```

- **原理**：找训练集中距离最近的 k 个邻居，分类按多数投票，回归取平均。
- **关键参数**：`n_neighbors`（越小模型越复杂、边界越曲折；越大越平滑）。
- **优点**：模型简单、容易解释、适合**小型数据集**，是很好的**基准模型**。
- **缺点**：样本多或特征多时预测慢；对**高维稀疏数据**几乎无效；量纲不同时通常应缩放特征（基于距离）。

#### 2.3.2 线性模型

预测公式：$\hat{y}=w_{0}x_{0}+w_{1}x_{1}+\cdots+w_{p}x_{p}+b$，其中 `w` 存于 `coef_`、`b` 存于 `intercept_`。

| 模型 | 类别 | 正则化 | 关键参数与特点 |
| --- | --- | --- | --- |
| `LinearRegression` | 回归 | 无 | 无参数；高维时容易过拟合 |
| **Ridge**（岭回归） | 回归 | **L2**：系数整体趋近 0 | `alpha`，默认 1.0；增大 `alpha` → 系数更小、训练集性能降、泛化可能升 |
| **Lasso** | 回归 | **L1**：部分系数**恰为 0**，可自动选特征 | `alpha`；减小 `alpha` 可缓解欠拟合，常需同时增大 `max_iter` |
| `LogisticRegression` | 分类 | 默认 L2 | `C` 为逆正则强度（越大约束越弱）；sklearn ≥1.8 用 `l1_ratio=1` + `solver='saga'` 做 L1，二分类也可用 `liblinear`；旧版 `penalty='l1'` 已弃用 |
| `LinearSVC` | 分类 | 默认 L2 | `C`，与 LogisticRegression 决策边界相似 |

**正则化记号**：本笔记 `Ridge` / `Lasso` 的 `alpha` 越大约束越强，`LogisticRegression` / SVM 的 `C` 越大约束越弱；理论式中的 $\lambda$ 必须先对齐损失是否取平均，不能直接等同于 `alpha` 或 $C$。

**要点**：

- 训练集与测试集分数都低且接近 → **欠拟合**（教材历史示例：默认 alpha=1.0 的 Lasso 在 Boston 扩展特征上只用了 105 个特征中的 4 个；换替代数据后须重新验证）；
- 训练与测试分数接近但偏低 → 模型可能欠拟合；训练远高于测试 → 过拟合；
- 线性模型**训练与预测都极快**，能扩展到十万/百万级样本，对**稀疏数据效果好**；大数据可用 `solver='sag'` 或 `SGDClassifier` / `SGDRegressor`；
- 多分类策略取决于模型：`LinearSVC` 常用一对多；`LogisticRegression` 的 `lbfgs` / `saga` 在 ≥3 类时优化多项损失。多分类 `decision_function` 通常每类一个分数，`classes_` 给出列顺序，取 argmax 可预测；二分类返回一维分数，通常大于零判作 `classes_[1]`。

#### 2.3.3 朴素贝叶斯分类器

| 类 | 适用数据 |
| --- | --- |
| `GaussianNB` | 连续特征（任意维度） |
| `BernoulliNB` | 二元 / 0-1 特征，计算每个类别中每个特征**不为 0 的元素个数** |
| `MultinomialNB` | 计数数据（典型是文本词频） |

`coef_` 不适用，核心参数是 `alpha`（平滑）。**只用于分类**；比线性模型还快，适合**超大数据集与高维数据**，训练速度极快、可解释性尚可，但**准确率通常低于线性模型**（特征独立性假设过强）。

#### 2.3.4 决策树

```python
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor
tree = DecisionTreeClassifier(max_depth=4, random_state=0).fit(X_train, y_train)
print(tree.feature_importances_)   # 特征重要性，总和为 1
```

- **原理**：对特征做一系列「if/else」判断，叶结点给出预测；回归叶结点输出该区域内训练目标的均值。
- **控制复杂度**：不预剪枝会长到所有叶结点**纯**为止 → 训练集 100% 准确率、严重过拟合。常用预剪枝参数 `max_depth`、`max_leaf_nodes`、`min_samples_leaf`。
- **优点**：速度快、**不需要缩放**、可可视化（`export_graphviz`）、容易解释；`feature_importances_` 可查看每个特征的重要性。
- **局限**：单棵树容易过拟合，普通决策树沿特征轴切分。回归树在每个叶子给出固定值。若只用时间作特征，超过训练期的日期仍落到最右叶，模型可以给出预测，却不会沿原趋势继续增长。Citi Bike 案例中，测试集上的 $R^2$ 为负，说明这种预测还不如用测试集均值作常数预测。

> 决策树回归与线性回归在「分箱后」的差异：分箱让**线性模型**更灵活（每个箱子一个取值），却让**决策树**灵活性下降——因为树本来就能自己学出最优分箱位置。

#### 2.3.5 决策树集成

**集成（ensemble）** 是合并多个机器学习模型来构建更强大模型的方法，书中重点是两种树集成。

| 项目 | **随机森林** `RandomForestClassifier/Regressor` | **梯度提升决策树** `GradientBoostingClassifier/Regressor` |
| --- | --- | --- |
| 思想 | 多棵**相互独立、略有差异**的树，结果取平均 | 串行**纠正前一棵树的错误**，每棵树都浅（弱学习器） |
| 随机性来源 | 自助采样（bootstrap）+ `max_features` 随机选特征 | 主要靠连续拟合残差，随机性较少 |
| 常用参数 | `n_estimators`、`max_features`、`max_depth`、`n_jobs=-1` | `n_estimators`、`learning_rate`、`max_depth`（默认 3）、`subsample` |
| 默认 | 树完全生长；分类 `max_features='sqrt'`，回归 `max_features=n_features` | 默认 100 棵树、深度 3、学习率 0.1 |
| 调参 | `max_features` 大 → 树相似；小 → 树差异大、需更深 | `learning_rate` 与 `n_estimators` 需权衡；常需更多调参 |
| 表现 | 几乎总优于单棵树，鲁棒、不需缩放 | 准确率**通常略高于**随机森林；训练更慢，预测速度与内存取决于树数、树深和实现，不能一概而论 |

**随机森林要点**：

- 不需要数据缩放，**不适用于高维稀疏数据**（如文本），这类数据用线性模型更合适；
- 大数据集表现通常很好，可 `n_jobs` 并行；但内存占用大、训练与预测比线性模型慢；
- `max_features` 是最关键的随机性旋钮；`feature_importances_` 比单棵树更稳定可靠。

**梯度提升要点**：对参数更敏感，`learning_rate` 越小通常需要越多的树；大规模问题可参考 `xgboost`（书中提到其速度常优于 scikit-learn 实现）。

::: tip 补充 · 其他集成方法与现代实现
- **Bagging**（仅自助采样聚合、不做特征随机选择）：`BaggingClassifier`；**ExtraTrees**（极端随机树）：分裂点随机选，训练更快、方差更低。
- **AdaBoost**：`AdaBoostClassifier(n_estimators=..., learning_rate=...)`，每轮提高被错分样本的权重，基学习器常用决策树桩。
- **Stacking（堆叠）**：`StackingClassifier(estimators=[...], final_estimator=...)`，用各基模型的**折外预测**作为新特征训练元学习器；折外预测可避免元学习器过拟合基模型的训练集输出。
- XGBoost / LightGBM / CatBoost：梯度提升的工程化实现（直方图加速、二阶泰勒展开等），表格数据竞赛首选；sklearn 内置的 `HistGradientBoostingClassifier` 也是直方图实现，大样本时比 `RandomForestClassifier` 更快。
:::

#### 2.3.6 核支持向量机（SVM）

```python
from sklearn.svm import SVC
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
svm = make_pipeline(StandardScaler(), SVC(kernel='rbf', C=1.0, gamma='scale')).fit(X_train, y_train)
```

- **线性 SVM 与核技巧**：在高维空间里学习线性决策边界，等价于原空间的非线性边界；常用 **RBF（高斯）核**。
- **支持向量**：位于类别边界附近、决定边界位置的关键训练点；预测只依赖这些点。
- **两个关键参数**：

| 参数 | 作用 | 太小 / 太大 |
| --- | --- | --- |
| `C` | 正则化参数（与线性模型同向：`C` 大 = 约束弱） | 太小 → 更重视间隔与整体鲁棒性；太大 → 更努力拟合个别点、易过拟合 |
| `gamma` | RBF 核宽度（决定单个点影响范围） | 太小 → 影响范围大、模型简单；太大 → 每个点各自成岛、过拟合 |

- **优点**：对**特征含义相似的中等规模**数据集非常强大，决策边界平滑。
- **缺点**：尺度不同时**应缩放数据**（否则尺度大的特征主导距离）；**对参数敏感**；样本量很大时训练慢；概率输出需要额外校准。

#### 2.3.7 神经网络（深度学习）

```python
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
mlp = make_pipeline(StandardScaler(), MLPClassifier(
    hidden_layer_sizes=(100,), activation='relu', solver='adam',
    alpha=0.0001, max_iter=1000, random_state=0)).fit(X_train, y_train)
```

- **多层感知机（MLP）** 即普通前馈网络：输入层 → 一个或多个隐层（非线性 `relu` / `tanh`）→ 输出层。
- **复杂度控制**：隐层数、每层隐单元数、L2 惩罚 `alpha`。权重总数 = 相邻层结点数乘积之和（100 输入 + 100 隐单元 + 1 输出 ≈ 10 100 个权重；加第二个 100 单元隐层后 ≈ 20 100 个，均另计偏置）。
- **调参套路**：先建一个**大到能过拟合**的网络确认任务可学，再缩小网络或增大 `alpha` 提升泛化。
- `solver`：`'adam'`（默认，多数情况好用但**对缩放敏感**）、`'lbfgs'`（鲁棒但大数据慢）、`'sgd'`（参数最多）。入门推荐 adam 与 lbfgs。
- **通常应缩放**：特别是不同特征量纲相差大时；可用标准化或 MinMax 缩放，并非所有场景都要求均值 0、方差 1。书中乳腺癌数据缩放后准确率明显提升，否则会出现「达到最大迭代次数」警告。
- **随机初始化**：权重随机设置，相同参数不同 `random_state` 可能得到不同模型（小网络尤其明显）。
- **优缺点**：给定足够数据与算力、仔细调参，能构建极复杂模型并常击败其他算法；但训练时间长、需要仔细预处理、调参本身是门艺术、可解释性差。scikit-learn 不支持 GPU，更灵活的模型应用 keras / TensorFlow 等框架。

### 2.4 分类器的不确定度估计

| 方法 | 输出 | 说明 |
| --- | --- | --- |
| `decision_function` | 二分类形状 `(n_samples,)`，多分类 `(n_samples, n_classes)` | 二分类看符号；多分类按 `classes_` 取 argmax |
| `predict_proba` | 二分类恒为 `(n_samples, 2)`，多分类每类一列 | 每行和为 1；argmax 通常复现预测，但概率校准模型（如 `SVC(probability=True)`）可能不同 |

**注意**：

- 不是所有分类器都有这两个方法，多数至少有一个；
- 多分类对比 `predict` 与 `decision_function` 时**务必用 `classes_` 属性**对齐列顺序，类别是字符串或非 0 起始整数时尤其容易错；
- 不确定度反映的是「模型 + 参数」的置信度：过拟合模型可能给出置信度很高但错误的预测；若预测 70% 确定时确实 70% 正确，称模型已被**校正（calibrated）**。

### 2.5 何时使用哪种模型（★ 全书速查表）

| 模型 | 书中结论 |
| --- | --- |
| **最近邻** | 适用于小型数据集，很好的基准模型，容易解释 |
| **线性模型** | 非常可靠的**首选**算法，适用于非常大的数据集与高维数据 |
| **朴素贝叶斯** | 只用于分类；比线性模型更快，适合超大数据与高维数据；准确率通常低于线性模型 |
| **决策树** | 速度快、不需缩放、可可视化、易解释；但常过拟合 |
| **随机森林** | 几乎总优于单棵决策树，鲁棒、强大、不需缩放；**不适用于高维稀疏数据** |
| **梯度提升决策树** | 准确率通常略高于随机森林；训练更慢，预测速度与内存取决于树数、树深和实现；需要更多参数调节 |
| **支持向量机** | 对特征含义相似的中等规模数据集很强大；**需要缩放、对参数敏感** |
| **神经网络** | 能构建极复杂模型，尤其适合大数据；**对缩放与参数都敏感**，大型网络训练很久 |

**实践顺序**：面对新数据集，先从**简单模型**（线性模型、朴素贝叶斯、最近邻）起步作为基线，理解数据后再尝试随机森林、梯度提升、SVM、神经网络。

### 2.6 易错点

- **`C` 是正则化强度的倒数**：`C` 越大模型越复杂；而 Ridge / Lasso 的 `alpha` 越大模型越简单，方向相反。
- k-NN / SVM / 神经网络及带正则的线性模型通常**需要缩放**；普通 OLS、决策树、随机森林、朴素贝叶斯通常不需要。
- 训练集与测试集分数**都低且接近**是欠拟合，不是过拟合。
- 普通回归树与随机森林可以接收训练范围外的输入，但通常无法延伸原有趋势。做时间预测时，按时间留出验证集，检查未来时段的误差。
- `predict_proba` 的列顺序来自 `classes_`，不是「0/1」的直觉顺序。

**试一试**　训练准确率 99%，独立验证准确率 72%。在排除数据和分布问题后，应先怀疑什么？

<details class="kb-reveal">
<summary>查看解析</summary>

两者相差 27 个百分点，先检查过拟合。在同一套交叉验证划分下，比较简化模型或加强正则化前后的验证表现。若训练得分略降、验证得分提高，说明原模型可能拟合了训练集特有的细节。也可增加训练样本。

</details>

---

## 第3章 无监督学习与预处理

缩放参数从训练集估计，验证集和测试集沿用相同参数。若训练范围为 0 至 10，测试值 12 经默认最小最大缩放得到 1.2，无需重新拟合。

### 3.1 无监督学习的类型与挑战

| 类型 | 含义 | 典型方法 |
| --- | --- | --- |
| **无监督变换** | 创建数据的**新表示**，使其更易被人或算法理解 | 降维（PCA、NMF、t-SNE）、缩放、特征提取 |
| **聚类** | 把数据点划分成若干组，组内相似 | k 均值、凝聚聚类、DBSCAN |

**核心挑战**：没有标签，也就没有「标准答案」，**很难量化算法的有用性**，评估往往是定性的、探索性的。但无监督方法在监督学习中同样重要——很多算法（SVM、神经网络、k-NN）对**数据缩放**极其敏感。

### 3.2 预处理与缩放（★）

```python
from sklearn.preprocessing import MinMaxScaler, StandardScaler
scaler = MinMaxScaler().fit(X_train)      # 只在训练集上 fit！
X_train_scaled = scaler.transform(X_train)
X_test_scaled  = scaler.transform(X_test)  # 用同一变换，绝不重新 fit
```

| 变换器 | 效果 | 适用 |
| --- | --- | --- |
| `StandardScaler` | 非恒定特征缩放后均值 0、总体方差 1（`ddof=0`，不限制范围） | 线性模型、SVM、神经网络的**常用选择** （零方差列缩放因子设为 1；稀疏输入通常不做中心化） |
| `MinMaxScaler` | 训练集非恒定特征缩放到 [0, 1]；默认测试值可越界 | 需要固定边界、图像像素等 |
| `RobustScaler` | 用中位数与四分位距，降低离群点对缩放统计量的影响（不删除离群点） | 数据含明显异常值 |
| `Normalizer` | 按**样本**（行）缩放到单位范数 | 文本 / 方向型数据 |
| `SimpleImputer`（补充） | 填补缺失值：`strategy='mean'/'median'/'most_frequent'/'constant'` | 统计量只能在训练折上 `fit`，同样要放进 Pipeline 防泄漏 |

**铁律（书中用一整节强调）**：`fit` 只在训练集上做，训练与测试应用**完全相同的变换**。以 `MinMaxScaler` 为例，`transform` 减去训练集最小值、除以训练集范围，因此测试集缩放后**可能超出 [0, 1]**；其他缩放器并不都执行这一步。

若分别对训练集与测试集各自 `fit`，两图看起来都「规整」，但**相对位置被改变**，模型学到的是错的数据分布，评估结果不可信。这正是第 6 章「数据泄漏」的轻量版本。

**缩放带来的收益**：书中 cancer 数据集上 SVM 缩放前准确率明显偏低、缩放后达 **0.97**；神经网络缩放后也大幅提升。

### 3.3 降维、特征提取与流形学习

| 方法 | 原理 | 特点与用途 |
| --- | --- | --- |
| **PCA（主成分分析）** | 先减去均值、再旋转到方差最大的正交方向，保留前 $k$ 个主成分 | 无监督、线性；`components_` 每行一个主成分按重要性排序；`explained_variance_ratio_` 看解释方差；常用于可视化与去噪；成分/系数**可正可负**，解释性弱 |
| **NMF（非负矩阵分解）** | 把数据分解为**非负**分量与非负系数的加权和 | 适合由多个独立源**叠加**而成的数据（音轨、多乐器音乐、人脸）；分量非负（可为零），**通常更容易解释**（无正负抵消） |
| **t-SNE（流形学习）** | 保持高维空间中点的「邻近关系」，映射到 2D / 3D | 在 sklearn 中主要用于探索性可视化，没有新样本的 `transform`；嵌入中分离的簇不必然对应真实类别，远距离、簇大小不可直接解读；对 `perplexity` 等参数敏感 |

**PCA 用法**：

```python
from sklearn.decomposition import PCA
pca = PCA(n_components=2).fit(X_train_scaled)  # 沿用 3.2 的训练集缩放
X_train_pca = pca.transform(X_train_scaled)
X_test_pca = pca.transform(X_test_scaled)       # 测试集沿用训练集的投影
```

- PCA 必须中心化；量纲不同时**先缩放**，否则尺度大的特征会主导方差；
- 人脸识别中先取前 100 个主成分，再用 `pca.inverse_transform` 回到原空间可视化；
- PCA 通过线性投影保留方差最大的方向。双月牙形数据的弯曲结构可能在投影中重叠，做可视化时可对比 t-SNE，做非线性降维时可考虑核 PCA。

### 3.4 聚类算法（★）

K 均值按到中心的距离分组，凝聚聚类按簇间距离逐层合并，DBSCAN 通过密度连通识别簇和噪声。三者都要考虑特征尺度。

#### k 均值（KMeans）

```python
from sklearn.cluster import KMeans
km = KMeans(n_clusters=3, n_init=10, random_state=0).fit(X_train_scaled)
labels = km.labels_          # 训练集簇标签；新样本可用 km.predict(X_test_scaled)
centers = km.cluster_centers_
```

1. 默认用 k-means++ 选 k 个初始**簇中心**（`n_init` 控制重启次数）；2. 每个点分配给最近中心；3. 中心更新为所分配点的**均值**；4. 重复直到分配不再变化。

- **必须指定簇数**；可用 `cluster_centers_` 表示簇，也可视为一种「分解」（每个点由其中心表示）。
- **假设**：各簇大小相近、各方向同等重要、簇呈凸形（球形）。对沿对角线拉长的簇、复杂形状簇**失效**。
- 簇中心是平均值，因此人脸聚类得到的中心是「平滑的平均脸」。

#### 凝聚聚类（AgglomerativeClustering）

- **自底向上**：每个点初始为一组，反复合并最相似的两组，形成**层次结构**。
- `linkage`：`'ward'`（默认，方差增加最小 → 大小相近的簇）、`'average'`、`'complete'`。
- 需指定 `n_clusters`；scikit-learn 不画树状图，可用 `scipy.cluster.hierarchy.dendrogram` 辅助判断合适的切割点。
- 优点：给出**完整的层次划分**，可通过树状图查看；缺点：不能识别噪声点；其中 Ward 连接偏向大小相近、较紧凑的簇。

#### DBSCAN

- **基于密度**：从**核心样本**（`min_samples` 邻域内点数足够）出发扩展簇；`eps` 定义「邻近」的距离。
- **不需要预先指定簇数**，能自动判断簇数，能识别**噪声点**（标签 -1），能处理**复杂形状**的簇。
- 参数：`eps` 太小 → 全是噪声；太大 → 全部并成一个簇。`min_samples` 越小，越小的点组被视为簇。
- 缺点：可能产生大小差异很大的簇；比 k 均值与凝聚稍慢，但可扩到较大数据集。

| 维度 | k 均值 | 凝聚聚类 | DBSCAN |
| --- | --- | --- | --- |
| 需指定簇数 | 是 | 是 | **否** |
| 噪声点 | 无（全部归属） | 无 | **有（标签 -1）** |
| 簇形状 | 凸 / 球形 | 凸形为主 | **任意复杂形状** |
| 层次结构 | 无 | **有（树状图）** | 无 |
| 输出中心 | **有** `cluster_centers_` | 无 | 无 |

#### 聚类的评估

- **不能用准确率（accuracy）**：簇标签本身**没有语义**，重要的是「哪些点被分到同一簇」。
- 有真实标签时：**ARI**（调整兰德指数）取值范围约 [-1, 1]，1 为完全一致、0 为随机水平附近、负值表示差于随机；**NMI**（归一化互信息）为 [0, 1]。它们比直接 accuracy 合理。
- 无真实标签时：轮廓系数（`silhouette_score`），但书中指出它会偏爱 k 均值那种凸形簇（k 均值分数最高，人眼却更喜欢 DBSCAN 的结果）。
- 更稳健的思路是**基于鲁棒性**：加噪声或换参数反复聚类，结果一致才可信；这属于评估流程，不是某个聚类器的内置 `score`。
- 聚类的应用与评估本质上是定性的、探索性的——人工检查每个簇的典型样本往往比单一指标更有价值。

### 3.5 估计器接口小结（★）

| 接口 | 用途 | 典型方法 |
| --- | --- | --- |
| `fit(X[, y])` | 从数据学习模型/参数 | 所有估计器 |
| `predict(X)` | 生成**新输出**（标签、回归值、簇标签） | 分类器、回归器、聚类 |
| `transform(X)` | 生成输入 `X` 的**新表示** | 预处理、降维、特征提取 |
| `fit_transform(X)` | 二者合并 | `StandardScaler`、`PCA` 等 |

**约定**：`X` 为二维数值数组、DataFrame 或 SciPy 稀疏矩阵（行 = 样本，分类特征需先编码）；`y` 通常为一维目标数组；`X_train`/`y_train`、`X_test`/`y_test` 是全书统一命名。

### 3.6 易错点

- `scaler.fit(X_test)` 是**严重错误**；测试集只能用 `transform`，且变换参数来自训练集。
- 测试集缩放后超出 [0, 1] 是**正确结果**，说明用的是训练集的统计量。
- t-SNE 只能可视化，不能 `.transform` 新样本，也不能当作监督模型输入。
- PCA 成分的正负号是任意的；NMF 分量非负才更易解释。
- 聚类不能用 accuracy 评估；DBSCAN 的 `-1` 是噪声而非类别编号。

**试一试**　训练集某列最小值 10、最大值 20。用该列拟合默认 MinMaxScaler 后，测试值 25 会得到多少？

<details class="kb-reveal">
<summary>查看解析</summary>

得到 (25 − 10) ÷ (20 − 10) = 1.5。默认不裁剪，超出训练范围并不意味着要在测试集重新拟合。

</details>

---

## 第4章 数据表示与特征工程

> 用正确的方式表示数据，对监督模型性能的影响比精确调参更大。数据表示取决于两件事：**数据的语义** 与 **所用的模型种类**（线性模型 vs 基于树的模型差异最大）。

### 4.1 分类变量与 One-Hot 编码（★）

One-Hot 编码（N 取一编码 / 虚拟变量）：把有 k 个取值的分类特征展开成 k 个二元特征，每个样本只有一个为 1。

```python
data_dummies = pd.get_dummies(data)          # 对字符串列自动展开
X = data_dummies.drop(['income_<=50K', 'income_>50K'], axis=1).values
y = data_dummies['income_>50K'].values
```

| 要点 | 说明 |
| --- | --- |
| 与统计学虚拟编码的区别 | 统计学常用 $k-1$ 个特征（全 0 表示第 $k$ 类），可避免数据矩阵秩亏；one-hot 用 $k$ 个 |
| 必须分离目标 | 把输出变量或其派生列留在特征里，是监督建模**非常常见的错误** |
| 检查取值 | 先用 `Series.value_counts()` 看唯一值，人工输入常有拼写/大小写差异（male / man） |
| 类别是数字时 | 数字不代表连续！若语义无顺序关系（如 workclass 的 0~8）**必须**当作离散变量做 one-hot；五星评分则视任务而定 |
| 指定分类列 | 用 `ColumnTransformer` 明确标记分类列；`OneHotEncoder(categorical_features=...)` 已移除。拟合训练折时设 `handle_unknown='ignore'`，测试集出现新类别时编码为全 0 |

**分开调用 `get_dummies` 的风险**：训练集与测试集**分开**调用时，列数与列名可能不同，模型无法应用，列位置也可能错位。解决：生产流程把 `OneHotEncoder(handle_unknown='ignore')` 放进 Pipeline；若已分开 `get_dummies`，须用训练列名 `reindex` 测试集并填 0。不要先合并再编码，否则测试集类别会泄漏进词表。

### 4.2 分箱、离散化、线性模型与树

```python
import numpy as np
from sklearn.preprocessing import OneHotEncoder, PolynomialFeatures
bins = np.linspace(-3, 3, 11)
which_bin = np.digitize(X, bins=bins)
X_binned = OneHotEncoder(sparse_output=False, handle_unknown='ignore').fit_transform(which_bin)  # sklearn>=1.2；旧版为 sparse=False
```

把连续特征划入若干**箱子**（bin）并 one-hot 化后：

- **线性模型变得更灵活**：每个箱子可以有自己的系数（原本只有一条直线）；
- **决策树灵活性反而下降**：每个箱子内特征恒定，任何模型只能给出同一个值；树本来就能自己学到最优划分点；
- 书上用 wave 数据集演示：分箱后线性回归与决策树**预测完全重合**；
- 结论：分箱对线性模型收益大，对基于树的模型通常无益。

### 4.3 交互特征与多项式特征

```python
from sklearn.preprocessing import PolynomialFeatures
poly = PolynomialFeatures(degree=2, include_bias=False)
X_poly = poly.fit_transform(X)
print(poly.get_feature_names_out())   # sklearn>=1.0；旧版为 get_feature_names()
```

- **交互特征** = 特征之间的乘积；**多项式特征** = 特征的平方、立方等。
- 与分箱结合：把「箱子指示符 × 原始特征」加入，等价于让线性模型在每个箱子内学一条独立的直线。
- 在 Ridge 上能显著提升性能；但对随机森林这类复杂模型帮助有限——核 SVM 可以学到类似的复杂度而无需显式特征变换。
- 代价：特征数随 degree 组合爆炸，需配合正则化。

### 4.4 单变量非线性变换

| 变换 | 适用情形 |
| --- | --- |
| `log(x + 1)` | **计数数据**（登录次数、订单数），取值非负且常有长尾；+1 是为了处理 `x = 0` |
| `log(y + 1)` | 预测计数型目标时同样有效 |
| `exp` | 与 `log` 反向，调节相对比例 |
| `sin` / `cos` | **周期性模式**（一天中的时刻、星期几、季节） |

**原因**：线性模型与神经网络常受益于特征的**尺度与分布**调整，树模型只关心顺序、并不要求高斯分布。若特征与目标呈指数关系（如内存价格随年份下降），`log` 可把关系拉直，便于线性模型拟合；对目标取对数也可改变误差尺度。树模型仍不能外推到训练特征范围之外，不能靠 log 变换获得这种能力。

### 4.5 自动化特征选择

| 方法 | 类 | 原理 | 优缺点 |
| --- | --- | --- | --- |
| **单变量统计** | `SelectKBest` / `SelectPercentile`（`f_classif`、`f_regression`） | 逐个计算特征与目标的统计显著性（分类即方差分析 ANOVA），选置信度最高的 | **极快、无需建模**；但只单独看每个特征，**会丢掉「组合起来才有信息」的特征**，且完全独立于后续模型 |
| **基于模型** | `SelectFromModel` | 用监督模型（如随机森林、L1 线性模型）给出 `feature_importances_` / `coef_`，保留超过阈值（如 `median`）的特征 | 考虑特征间关系、与模型一致；计算更重 |
| **迭代特征选择（RFE）** | `RFE` | 先在全特征上建模型并删掉最不重要的，反复迭代直到剩指定个数 | 效果常最好，但**计算量最大** |

书中用「原始特征 + 随机噪声」的合成数据验证：只要选对特征，线性模型的表现可以与随机森林一样好。特征选择本身依赖数据，因此必须放在**交叉验证循环内部**（见第 6 章）。

### 4.6 利用专家知识（Citi Bike 案例，★）

- 任务：用「日期 + 时刻」预测某站点未来 3 小时的租车数量。
- **失败做法**：直接把时间戳（整数）喂给随机森林 → 训练集很好，测试集 $R^{2}=- 0.04$（什么都没学到）。原因：树模型**无法按趋势外推**到训练时间范围之外；超出范围时落在已有叶节点，预测为叶内目标均值或相应统计量（森林取各树预测平均）。
- **改进一**：把时间拆成「一周的星期几 + 一天中的时刻」两个特征 → 捕捉周期性，随机森林 $R^{2}=0.84$。
- **改进二**：改用 LinearRegression 直接吃整数编码 → 效果很差，因为它把星期几/时刻当成**连续线性变量**（时间越晚租得越多）。
- **改进三**：用 `OneHotEncoder` 把星期几与时刻当作**分类变量** → 性能与随机森林相当，且**系数可解释**（仅分别独热编码时为加性效应；若需每个「星期几 × 时刻」组合单独一个效应，还需交互特征或对组合联合编码）。

> 教训：领域知识（这里是「租车行为具有周期性」）能把不可学的问题变成可学的问题，**比换更复杂的模型更有效**。

### 4.7 易错点

- 数字编码的分类变量若语义**无顺序**，必须 one-hot，绝不能当连续值。
- `get_dummies` 必须保证训练/测试**列名与列序一致**，否则语义错位。
- 分箱提升线性模型、未必提升树模型；多项式/交互特征对 Ridge 有效、对随机森林帮助有限。
- 含零的非负计数数据可用 `log1p(x)`，不能对零直接取对数。若对目标取对数后拟合，`expm1` 反变换并不一般等于原尺度条件均值；均值预测需要按残差分布作偏差修正，或直接使用合适的计数模型。
- 特征选择、缩放等**依赖数据的处理**必须放进交叉验证内部，否则数据泄漏。

**用一个验证折检查泄漏**。若训练折只有 2 和 4，验证折为 100，中心化时训练均值为 3，验证值变为 97。若先对三条数据一起求均值，验证信息就进入了训练过程。应把预处理器与分类器组成 `Pipeline`，将整个管道交给交叉验证。选定参数后在完整训练集重新拟合，最后才用保留的测试集评估。

**试一试**　把红、绿、蓝分别编码为 1、2、3，直接交给基于距离的模型可能引入什么问题？

<details class="kb-reveal">
<summary>查看解析</summary>

数字引入了人为次序和间距，使红到蓝的距离大于红到绿。无序类别可考虑独热编码，并预先规定新类别的处理方式。

</details>

---

## 第5章 模型评估与改进

网格搜索对每组候选参数重复交叉验证，以验证得分选择参数。启用重新拟合时，最佳组合在完整训练集上再次训练。报告泛化性能另用独立测试集或嵌套交叉验证。

> 我们关心的**不是模型在训练集上拟合得多好**，而是它对训练过程中没见过的数据的预测能力。

### 5.1 交叉验证（★）

```python
from sklearn.model_selection import cross_val_score, StratifiedKFold, KFold
from sklearn.model_selection import LeaveOneOut, ShuffleSplit, GroupKFold
scores = cross_val_score(logreg, X, y, cv=5)          # 5 折；分类器自动使用分层 K 折
print(scores.mean(), scores.std())
```

| 策略 | 做法 | 适用 |
| --- | --- | --- |
| **$k$ 折交叉验证** | 数据分成 $k$ 份，轮流用 $k-1$ 份训练、1 份验证，取 $k$ 个分数的平均 | 通用默认；$k$ 越大每折训练数据越多（10 折用 90%），但计算更贵 |
| 分层 $k$ 折（`StratifiedKFold`） | 每折中各类别比例尽可能接近整体 | **分类默认**，降低类别比例失衡风险（稀有类样本不足时仍可能缺类） |
| `KFold(shuffle=True)` | 打乱后再切分 | 独立同分布回归数据；时序数据应改用 `TimeSeriesSplit` |
| **留一法（`LeaveOneOut`）** | 每折只留 1 个样本做验证 | 小数据集；计算极贵、方差大 |
| `ShuffleSplit` | 多次随机划分，可指定 `train_size` / `test_size` | 需要重复随机切分 |
| **`GroupKFold`** | 按 `groups` 数组分组，**同一组不会同时出现在训练和验证折** | 同一人的多张照片、同一患者的多次记录；**`groups` 不是标签** |

**交叉验证的优点**：比单次 `train_test_split` 更稳健（避免碰巧分到「幸运」的测试集）、每折都能给出分数从而看出方差、训练数据利用率更高。书里 iris 上 5 折准确率从 90% 到 100% 波动，说明模型对划分敏感或数据太小。

### 5.2 网格搜索（★）

数据必须三分为训练 / 验证 / 测试：训练集建模型，验证集或训练集内部交叉验证选模型与参数，独立测试集只在**最后**评估一次。反复用同一测试集选参会使其退化为验证集，估计过于乐观；交叉验证本身正是规范调参手段，只要测试集始终隔离。书中对比：验证集最高 96%，而最终测试集只有 **92%**，不能声称 97%。 若有同一患者、公司或用户的多条记录，应按组隔离（GroupKFold 等）；时间序列按时间向前验证（TimeSeriesSplit 等），不能随机打乱使未来信息进入训练。

```python
from sklearn.model_selection import GridSearchCV
param_grid = {'C': [0.001, 0.01, 0.1, 1, 10, 100],
              'gamma': [0.001, 0.01, 0.1, 1, 10, 100]}
grid = GridSearchCV(SVC(), param_grid=param_grid, cv=5)
grid.fit(X_train, y_train)
print(grid.best_params_, grid.best_score_, grid.best_estimator_)
print(grid.score(X_test, y_test))     # 这才是泛化性能
```

| 属性 / 概念 | 说明 |
| --- | --- |
| `best_params_` | 平均验证分数最高的参数组合 |
| `best_score_` | **交叉验证的平均验证分数**（默认分类为准确率），不是测试集分数 |
| `best_estimator_` | 用最佳参数在**整个训练集**上重新拟合的模型 |
| `cv_results_` | 每种参数组合在各折的分数、均值与标准差；二维网格适合画热图 |
| **嵌套交叉验证** | 外层评估、内层调参；报告外层均值与标准差，不把内层 `best_score_` 当泛化性能 |
| 非网格空间 | `param_grid` 可传**字典列表**，为不同 kernel / 不同模型指定各自的参数集合 |

**例题 · 嵌套交叉验证**　外层 5 折评估，内层 3 折从 4 组参数中选优，每个外层训练集用最优参数重新拟合一次。共拟合多少次？报告哪个分数？

<details class="kb-reveal">
<summary>查看解析</summary>

每个外层训练集需要 4 × 3＝12 次内层拟合，再用选定参数拟合 1 次。共 5 × 13＝**65 次**，不含最后用全数据训练部署模型的次数。

把标准化和模型放进同一个管道，在内层训练折上拟合。每轮外层保留折只用于评估，最终报告 5 个外层得分的均值和离散程度。内层最佳分数已参与选优，直接报告会偏乐观。

</details>

网格组合数是各参数候选值个数之积。若某方向的得分变化很小，只能说明模型在本次搜索范围内对该参数不敏感。

**补充 · 随机搜索与贝叶斯优化**（网格搜索的两种升级）：

```python
from sklearn.model_selection import RandomizedSearchCV
from scipy.stats import loguniform
rs = RandomizedSearchCV(SVC(), param_distributions={'C': loguniform(1e-3, 1e3),
                                                    'gamma': loguniform(1e-3, 1e3)},
                        n_iter=20, cv=5, random_state=0)
```

- `RandomizedSearchCV` 从**参数分布中随机采样** `n_iter` 组组合；同样预算下通常优于网格——多数超参对验证分数不敏感，随机采样能覆盖每个参数的更多取值。
- **贝叶斯优化**（Optuna、`skopt.BayesSearchCV`）：用代理模型拟合「参数 → 验证分数」，按采集函数选下一个试点，样本效率最高，适合单次训练很贵的模型。
- 诊断工具：`validation_curve`（看单一参数对训练/验证分数的影响）、`learning_curve`（看样本量的影响，判断该加数据还是加模型容量）。

### 5.3 评估指标与评分（★）

#### 混淆矩阵与二分类指标

| 术语 | 含义 |
| --- | --- |
| **TP** 真正例 | 正类被正确判为正类 |
| **FP** 假正例（第一类错误） | 反类被误判为正类 |
| **TN** 真反例 | 反类被正确判为反类 |
| **FN** 假反例（第二类错误） | 正类被误判为反类 |

**译名统一**：本笔记统一用 `accuracy`=准确率、`precision`=精确率/查准率、`recall`=召回率；原书将前两者分别译作「精度」「准确率」，阅读时注意区分。

| 指标 | 公式 | 关心什么 |
| --- | --- | --- |
| 准确率 **accuracy** | $\dfrac{TP+TN}{TP+TN+FP+FN}$ | 整体正确比例 |
| 精确率 **precision**（书中「准确率」） | $\dfrac{TP}{TP+FP}$ | **限制假正例**：如药物临床试验很贵，只在很确定有效时才推进 |
| 召回率 **recall** / TPR | $\dfrac{TP}{TP+FN}$ | **限制假反例**：如癌症筛查不能漏诊 |
| **F1** | $\dfrac{2PR}{P+R}$ | 两者的调和平均 |
| **FPR** 假正例率 | $\dfrac{FP}{FP+TN}$ | ROC 的横轴 |

```python
from sklearn.metrics import confusion_matrix, classification_report
from sklearn.metrics import precision_recall_curve, average_precision_score
from sklearn.metrics import roc_curve, roc_auc_score
y_pred = knn.predict(X_test)  # 用第 1 章模型预测整个测试集
print(confusion_matrix(y_test, y_pred))
print(classification_report(y_test, y_pred, zero_division=0))  # 某类无预测/无真实样本时避免 0/0 警告
```

**为什么 accuracy 会骗人**：在 9:1 不平衡数据上，永远预测多数类就有 90% 准确率，却「什么都没学到」。书中用 `DummyClassifier` 与真实分类器对比说明：同一准确率下模型可能有天壤之别。

**阈值与曲线**：

- 改变 `decision_function` 的阈值即是在 precision 与 recall 之间做折中，目标应由**业务目标**驱动（如「召回率至少 90%」）；
- **PR 曲线**每个点对应一个阈值，其阶梯下面积为 AP（average precision，`average_precision_score`）；AP 按召回率增量加权各阈值精确率，不等同于对 PR 点做梯形积分得到的 PR-AUC。把所有样本判为正类可得 100% 召回率，此时精确率等于正类占比，稀有正类任务中尤其低；
- **ROC 曲线**以 FPR 为横轴、TPR 为纵轴，**AUC** 是曲线下面积，等于随机抽取一对正负样本时正类得分更高的概率加上并列概率的一半；AUC = 1.0 表示存在某个阈值可以完美分类。书中 `gamma=0.01` 的 SVC 准确率一般但 **AUC = 1.0**——只看准确率会漏掉这个好模型；
- **多分类**：常用宏平均 / 微平均 / 加权平均的 F1；`classification_report` 逐类给出，宏平均同等看待各类，加权平均会受大类影响；
- **回归**：$R^{2}$ 便于比较同尺度模型；业务上按误差单位选 MAE / RMSE，需求百分比且真值非零时用 MAPE，不能一律优先 $R^2$。

#### 在模型选择中使用指标

`GridSearchCV(..., scoring='roc_auc')` 可指定评分；分类默认 accuracy、回归默认 $R^2$。二分类 ROC-AUC 需要 `decision_function` / `predict_proba` 的连续分数，多分类用 `roc_auc_ovr` / `roc_auc_ovo`。选指标须回到**最终目标**：商业指标最理想，难以度量时再用代理指标。

::: tip 补充 · 类别不平衡的处理
- **算法侧**：`class_weight='balanced'`（LogisticRegression、RandomForestClassifier、SVC 等支持），按类别频率倒数加大少数类的错分代价。
- **数据侧**：随机过采样/欠采样；**SMOTE**（`imblearn.over_sampling.SMOTE`，在少数类近邻间插值合成新样本）——重采样只能作用于**训练折内部**，否则造成泄漏。
- **决策侧**：降低正类分类阈值（概率默认 0.5；决策分数常为 0）通常换取更高召回，沿 PR/ROC 曲线选业务可接受的工作点。
- **评估侧**：划分用 `train_test_split(..., stratify=y)` 与分层 K 折；看 F1 / PR 曲线 / AP 而非 accuracy。
:::

### 5.4 本章两个必须记住的要点（原书强调）

1. 用测试集或交叉验证**选模型 / 选参数**，就「用完了」测试数据；必须保留一份从未参与任何决策的测试集，或改用嵌套交叉验证。
2. 网格搜索与交叉验证作用于**单个估计器**；现实流程包含预处理等多个步骤，必须引入第 6 章的 `Pipeline`，否则预处理会在交叉验证之外泄漏信息。

### 5.5 易错点

- `best_score_` 是**验证集**平均分数，不能当测试集泛化性能报告。
- 分层 k 折用于分类；`GroupKFold` 的 `groups` 是分组标识，**不是类别标签**。
- 类别不平衡时不要只看 accuracy；结合 PR 曲线、AP、分类报告与业务代价，ROC-AUC 可作补充。
- 二分类里「正类」是人为指定的，换正类后 precision、recall 会变。
- 提高召回率最粗暴的办法是全判正类（召回率 100%），但精确率趋近于类别占比，模型毫无价值。

---

::: tip 补充 · 概率校准（Probability Calibration）
**问题**：很多分类器输出的是“分数”而非可信概率——如 SVM 的 `decision_function`、随机森林投票比例、朴素贝叶斯过度自信（概率靠近 0/1）、神经网络过饱和。若业务要用概率（风险定价、阈值决策、排序），必须校准。
**校准曲线（可靠性曲线）**：按预测概率分箱，画“预测概率 vs 实际正例率”；对角线为完美校准。常用指标：**Brier score** $\dfrac{1}{n}\sum(\hat p_i-y_i)^2$（越小越好，兼具准确性与校准）。
**两种映射**（`sklearn.calibration.CalibratedClassifierCV`）：

| 方法 | 假设 | 特点 |
| --- | --- | --- |
| **sigmoid（Platt scaling）** | 分数与 log-odds 呈 sigmoid 关系 | 数据少时稳健，但**不能修正“太自信”的 S 形/非单调校准** |
| **isotonic（保序回归）** | 仅要求单调 | 灵活、适合强非线性校准，但**样本少时易过拟合**（非参数） |

用法：在验证集/交叉验证上拟合校准映射（`cv=5`），再作用到测试或线上；**校准器应使用基模型未参与训练的样本预测分数**（例如交叉验证的折外预测），最终测试集仍须独立。**易错**：校准的目标是概率可靠性，不是提高区分度；严格递增的变换保持 ROC-AUC，而 isotonic 的阶梯映射可能制造并列分数、改变 AUC。交叉验证集成多个已校准模型时，排序也可能变化。可用可靠性图与 Brier score、log loss 评估概率质量，并在验证集上选择阈值。
:::

**试一试**　模型预测 12 个正例，其中 9 个正确，实际正例共 15 个。精确率和召回率各是多少？

<details class="kb-reveal">
<summary>查看解析</summary>

精确率按预测正例作分母，为 9 ÷ 12 = 75%。召回率按实际正例作分母，为 9 ÷ 15 = 60%。

</details>


## 第6章 算法链与管道

在每一折中，只用训练折估计填补值、缩放量和特征筛选规则。验证折沿用这些参数。把转换器和估计器放入同一条 Pipeline，可让交叉验证自动按折重做拟合。

> 现实中的机器学习应用**很少只用单个算法**，而是把缩放、特征选择、降维、模型等多个处理步骤串成一条链。`Pipeline` 把这些步骤封装成一个 scikit-learn 估计器。

### 6.1 为什么必须要用管道：数据泄漏（★★）

**错误做法**：先在整个训练集上 `MinMaxScaler().fit_transform(X_train)`，再拿缩放后的数据跑 `GridSearchCV`。

问题在于：交叉验证的每一折都会把训练集再切成训练部分与验证部分，而缩放时已经**用了验证部分的信息**（最小值/最大值），导致验证折不再「前所未见」，交叉验证结果可能过于乐观，可能选到次优参数。

> 原则：任何从数据中提取信息的处理，都必须只作用于当前折的训练部分；交叉验证应位于整个处理过程的「最外层循环」。

书中用 100 个样本、10000 个随机特征和随机目标演示这个问题。若先用全部标签做特征选择，再交叉验证，验证分数也可能很高。把筛选放回每一折的训练部分，才会暴露这些偶然相关性。

**检查每一折的边界。** 下面用 6 条记录代表 3 位用户，每人两次。对新用户做预测，先按用户分组，再在每个训练折里拟合管道。

```python
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold, cross_val_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

X = np.array([[1], [6], [2], [7], [3], [8]])
y = np.array([0, 1, 0, 1, 0, 1])
users = np.array([1, 1, 2, 2, 3, 3])
model = make_pipeline(StandardScaler(), LogisticRegression())
folds = GroupKFold(n_splits=3)
scores = cross_val_score(model, X, y, groups=users, cv=folds)
print(scores)
```

这里每折用两人训练、一人验证。分组解决同一用户跨折的问题，管道解决预处理提前看到验证数据的问题。小样本只用来检查流程，不能据此判断真实效果。

### 6.2 构建管道

```python
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import MinMaxScaler
from sklearn.svm import SVC

pipe = Pipeline([('scaler', MinMaxScaler()), ('svm', SVC())])
pipe.fit(X_train, y_train)
print(pipe.score(X_test, y_test))
```

- 每个步骤是 `(名称, 估计器实例)` 元组；
- `pipe.fit` 依次对中间步骤调用 `fit` + `transform`，把输出喂给下一步，最后一步仅调用 `fit`；
- 预测时中间步骤只调用 `transform`，最后一步 `predict`；
- 监督管道的中间步骤必须有 `transform`，末步需 `fit` + `predict` / `score`；纯变换管道的每一步都需 `fit` + `transform`，才能调用 `pipe.transform`。

### 6.3 在网格搜索中使用管道（★）

参数名要用 **`步骤名__参数名`（双下划线）** 指定属于哪一步：

```python
param_grid = {'svm__C': [0.001, 0.01, 0.1, 1, 10, 100],
              'svm__gamma': [0.001, 0.01, 0.1, 1, 10, 100]}
grid = GridSearchCV(pipe, param_grid=param_grid, cv=5)
grid.fit(X_train, y_train)
```

这样每一折内部都会**重新 fit 缩放器**，避免缩放器使用验证折信息。

<div class="study-case">

**例题 · 分层交叉验证与网格调参**

如何在每一折中独立拟合标准化器，并为逻辑回归选择正则化参数 C？

<details class="kb-reveal">
<summary>查看解析</summary>

以下 API 已按 scikit-learn 1.9.1 官方文档核对。使用本地内置的乳腺癌数据，无需联网；`LogisticRegression.penalty` 自 1.8 起弃用、计划 1.10 移除，这里保持默认 L2（`l1_ratio=0`），只搜索 `C`。

```python
from sklearn.datasets import load_breast_cancer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report
from sklearn.model_selection import (
    GridSearchCV,
    StratifiedKFold,
    train_test_split,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

X, y = load_breast_cancer(return_X_y=True)
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.2,
    stratify=y,
    random_state=42,
)

pipe = Pipeline(
    [
        ("scaler", StandardScaler()),
        ("clf", LogisticRegression(max_iter=2000)),
    ]
)

param_grid = {"clf__C": [0.01, 0.1, 1.0, 10.0]}
cv = StratifiedKFold(
    n_splits=5,
    shuffle=True,
    random_state=42,
)

search = GridSearchCV(
    pipe,
    param_grid=param_grid,
    scoring="f1",
    cv=cv,
    n_jobs=-1,
    refit=True,
)
search.fit(X_train, y_train)

print(search.best_params_)
print("CV F1:", search.best_score_)
print(classification_report(y_test, search.predict(X_test)))
```

- 每折只在训练折内拟合 `StandardScaler`，因此缩放不泄漏验证折信息。
- `refit=True` 用最佳参数在完整训练集上重拟合；`best_score_` 是训练集内部的平均交叉验证 F1，不是测试集分数。
- 测试集只在最后评估一次；`search.predict` 调用的是已重拟合的最佳管道。

</details>

</div>

### 6.4 通用管道接口

| 用法 | 说明 |
| --- | --- |
| `make_pipeline(MinMaxScaler(), SVC())` | 自动按类名小写命名步骤（`minmaxscaler`、`svc`），省去手写元组 |
| `pipe.steps` | 由 `(名称, 估计器)` 元组组成的列表，`pipe.steps[0][1]` 是第一个估计器 |
| `pipe.named_steps['svm']` | 按名称取某个步骤，用于查看系数、主成分等属性 |
| `grid.best_estimator_.named_steps['...']` | 取出网格搜索最佳管道中某一步的属性 |
| 参数名对照 | `make_pipeline` 下 LogisticRegression 的参数写成 `logisticregression__C` |

### 6.5 同时搜索预处理参数与模型参数

```python
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler

pipe = make_pipeline(StandardScaler(), PolynomialFeatures(), Ridge())
param_grid = {'polynomialfeatures__degree': [1, 2, 3],
              'ridge__alpha': [0.001, 0.01, 0.1, 1, 10, 100]}
```

- 教材用 Boston 数据展示：二次多项式有用，三次比一次、二次都差很多；这是该数据上的历史结果，换 California/Diabetes 后须重新搜索与评估；
- 策略很强，但 `GridSearchCV` 会穷举所有组合，**每加一个参数模型数量指数增长**。

### 6.6 用网格搜索选择「用哪个模型」

把模型本身作为管道的一个步骤，并在参数网格里给它赋不同的估计器；不需要某步骤时设为 `None` 跳过：

```python
from sklearn.ensemble import RandomForestClassifier

pipe = Pipeline([('preprocessing', StandardScaler()), ('classifier', SVC())])
param_grid = [
    {'classifier': [SVC()], 'preprocessing': [StandardScaler(), None],
     'classifier__gamma': [0.001, 0.01, 0.1], 'classifier__C': [0.1, 1, 10]},
    {'classifier': [RandomForestClassifier(n_estimators=100)],
     'preprocessing': [None], 'classifier__max_features': [1, 2, 3]}
]
```

随机森林不需缩放，所以把 `preprocessing` 设为 `None`；不同模型需要不同参数，故用**参数网格列表**。

### 6.7 管道的额外好处

- 代码更简洁，避免「忘记对测试集应用同样变换」或「变换顺序搞错」；
- 让「尝试不同处理步骤组合」变得简单，但书中提醒：别把流程复杂化，要评估每个组件是否真的必要。

例如固定相同的验证折，把缩放步骤分别设为标准化器和 `"passthrough"`，比较验证分数，就能看出缩放对当前模型是否有帮助。

### 6.8 易错点

- 参数名是 `步骤名__参数`（**两个下划线**）；不存在该步骤或参数时 `set_params` 会报 `ValueError`，不会被忽略。
- `make_pipeline` 自动命名是类名小写，与手写 `Pipeline` 的名称不同，参数网格要相应改。
- 判断泄漏看**拟合时使用了哪些样本**。固定划分时可仅对训练集调用 `fit_transform`，对测试集调用 `transform`。交叉验证时每折要重新拟合，可用 Pipeline 自动完成。
- 实际参与变换的中间步骤需要能拟合并执行 `transform`。设为 `None` 或 `"passthrough"` 表示跳过该步。最后一步决定整条管道是否提供 `predict`。

**试一试**　先用全部训练数据拟合标准化器，再把变换后的结果送入五折交叉验证，哪里发生泄漏？

<details class="kb-reveal">
<summary>查看解析</summary>

每一折的验证样本都参与了均值与标准差估计。把标准化器和模型放入同一条 Pipeline，再对整条管道做交叉验证。

</details>

---

## 第7章 处理文本数据

怎样把一篇文章变成模型能够处理的数值？

训练语料决定词表和逆文档频率，新文本按原词表映射为稀疏向量。词袋保留频次而忽略全局顺序，加入相邻词组可保留局部顺序。

### 7.1 字符串特征不只是「文本」

| 类型 | 例子 | 处理方式 |
| --- | --- | --- |
| **分类变量** | 性别、颜色（`grey` / `gray` 拼写差异） | 先检查 `value_counts()`，清洗后 one-hot |
| 可转换为分类的自由字符串 | 问卷里手填的职业 | 人工归并后再编码 |
| **结构化字符串** | 日期、地址、编号 | 拆解成有意义的数值/分类字段（如年、月、时刻） |
| **自由文本** | 影评、推文、客服消息 | 本章的词袋 / tf-idf 流程 |

**先看数据再决定处理方式**；不要见到字符串列就丢进 `CountVectorizer`。中文没有天然词边界，书中基于英文空格分词的方法需先做分词才能套用。

典型任务：电影评论**情感分析**（IMDb 影评，25 000 条训练 / 25 000 条测试）、判断客户消息是投诉还是咨询、从演讲推断政治立场。

### 7.2 词袋表示（Bag of Words）

```python
from sklearn.feature_extraction.text import CountVectorizer
vect = CountVectorizer().fit(text_train)
X_train = vect.transform(text_train)        # 稀疏矩阵
feature_names = vect.get_feature_names_out()
```

- **词袋**：丢弃词序与语法，只统计每个词例（token）在文档中出现的次数；语料中出现过的每个词对应一个特征。
- 默认用**两个及以上字符**的正则表达式分词，并**统一转小写**（`soon` / `Soon` / `sOon` 归为同一词例）。
- 输出是 **SciPy 稀疏矩阵**——词表动辄数万维，但每篇文档只含几十个非零值。
- 用 `min_df`（如 `min_df=5`，词至少出现在 5 个文档中）**丢弃稀有词例**，可显著减少特征数、加速训练，往往不损失准确率。

> `CountVectorizer` 会从训练文本学习词表与 `min_df` 筛选结果，若在交叉验证外先 `fit`，验证折信息已进入词表，构成泄漏；应从开始就放进 Pipeline。

### 7.3 停用词

```python
vect = CountVectorizer(min_df=5, stop_words='english')
```

- 固定的停用词表（如 `the`、`and`）主要对**小型数据集**有用——数据不足以让模型自己判断哪些词无信息量。
- 书中 IMDb 实验里，删除 305 个停用词后验证准确率**略有下降**，收益不明显；另一种做法是设 `max_df` 自动舍弃出现在过多文档中的高频词。

### 7.4 tf-idf（★）

**词频—逆文档频率**：对「在某文档中频繁出现、但在语料库多数文档里不常出现」的词给高权重，抑制到处都出现的高频词。

$\operatorname{tf\text{-}idf}(t,d)=\operatorname{tf}(t,d)\times\operatorname{idf}(t)$，其中 $\operatorname{idf}(t)=\log\left(\dfrac{1+N}{1+N_{w}}\right)+1$，$N$ 为文档总数，$N_{w}$ 为包含词 $t$ 的文档数；之后通常再做 L2 归一化。

**符号说明：** $t$ 为词项、$d$ 为单篇文档，$\operatorname{tf}(t,d)$ 是该词在该文档中的词频，$\operatorname{idf}(t)$ 是整个语料库中该词的逆文档频率；$N$ 为总文档数、$N_w$ 为包含词项 $t$ 的文档数（同一文档重复出现只计一篇）。

```python
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import make_pipeline
from sklearn.linear_model import LogisticRegression

pipe = make_pipeline(TfidfVectorizer(min_df=5), LogisticRegression())
param_grid = {'tfidfvectorizer__ngram_range': [(1, 1), (1, 2), (1, 3)],
              'logisticregression__C': [0.001, 0.01, 0.1, 1, 10]}
grid = GridSearchCV(pipe, param_grid, cv=5)
```

- tf-idf **利用了训练数据的统计属性**，因此网格搜索应在每个训练折内学习词表和权重，推荐使用 Pipeline。
- 也可用 `CountVectorizer` + `TfidfTransformer` 两步实现同样效果。
- 训练完成后查看 Logistic 回归绝对值最大的系数，即可知道哪些词最能代表正面/负面评价——线性模型在文本上的可解释性优势。

### 7.5 n 元分词（n-gram）

| 参数 | 含义 |
| --- | --- |
| `ngram_range=(1, 1)` | 只用一元分词（单词） |
| `ngram_range=(1, 2)` | 一元 + 二元分词 |
| `ngram_range=(1, 3)` | 再加三元分词 |

- 二元分词能捕捉**上下文**：书中 `worth` 单独出现无判别力，但 `not worth` 是负面、`definitely worth` / `well worth` 是正面。
- 书中实验：加二元分词提升明显，三元分词贡献很小；更长的 n-gram 会让特征数暴涨并带来过拟合，原则上二元数量是一元的平方级。
- `min_df` 常从 1 开始试（保留单词本身的信息量），再按验证集在稀疏度与性能间权衡；它不是固定规则。

以 `not good` 为例，`(1, 1)` 只保留两个单词（unigram）。`(1, 2)` 还会保留相邻词组 `not good`（bigram），`(2, 2)` 则只保留词组。

```python
from sklearn.feature_extraction.text import CountVectorizer

vect = CountVectorizer(ngram_range=(1, 2))
vect.fit(["not good", "good"])
print(vect.get_feature_names_out().tolist())  # ['good', 'not', 'not good']
print(vect.transform(["very good"]).toarray())  # [[1 0 0]]
```

新句子里只有 `good` 在训练词汇表中。若预测前重新拟合，列数或列顺序可能改变，还会把测试数据的信息带入训练流程。

### 7.6 高级分词、词干提取与词形还原

| 方法 | 做法 | 效果 |
| --- | --- | --- |
| **词干提取（stemming）** | 用规则截断词尾得到词干 | `was` → `wa`，`worse` → `wors`；简单粗暴 |
| 词形还原（lemmatization） | 借助词性与词典还原标准词形 | `was` → `be`，`worse` → `bad`；名词 `meeting` 不变、动词 `meeting` → `meet` |

- 词形还原更复杂，但**通常给出更好的结果**；二者都可通过 `CountVectorizer(tokenizer=自定义可调用对象)` 接入（书中用 spacy 做词形还原）。
- 与许多特征工程技巧一样，**效果因数据集而异**，只有在追求最后一点性能时才值得尝试。

### 7.7 主题建模与文档聚类（LDA）

```python
from sklearn.decomposition import LatentDirichletAllocation
from sklearn.feature_extraction.text import CountVectorizer
texts = ['stocks bonds markets', 'stocks fund markets', 'bonds fund interest',
         'cats dogs pets', 'dogs pets food', 'cats pets food']
X_counts = CountVectorizer().fit_transform(texts)
lda = LatentDirichletAllocation(n_components=2, learning_method='batch',
                               max_iter=25, random_state=0)
doc_topics = lda.fit_transform(X_counts)  # LDA 使用非负词频计数
```

- 每个**主题**是词上的分布，每篇文档是主题上的混合；主题**没有内在顺序**，改变主题数会改变所有主题。
- 当前 scikit-learn 的 LDA 默认使用 `learning_method='batch'`，每轮使用整个训练集。`'online'` 分批更新，适合尝试大规模训练。固定数据划分和随机种子，再比较运行时间与主题质量。调整 `max_iter` 后也要重新评估。
- 查看每个主题权重最高的词来命名主题；可对 `doc_topics` 求和看各主题整体权重。
- **LDA 是随机算法**，改 `random_state` 可能得到完全不同的主题；对无监督结论要**通过查看主题内的具体文档**验证直觉。
- 注意与线性判别分析（Linear Discriminant Analysis） 同名缩写 LDA，两者完全不同。
- LDA 生成的主题也可作为监督学习的**紧凑特征**，训练样本很少时尤其有用。

### 7.8 易错点

- 词袋**丢弃词序**，所以「not good」与「good not」在 `(1,1)` 下相同；需靠 n-gram 补救。
- `idf` 由**训练语料**统计得到，测试文本只能用 `transform`；手动交叉验证也应为每折重新拟合词表和权重。
- `stop_words` 不是万能的：大数据集上收益有限，甚至略降准确率。
- LDA 主题数没有「正确答案」，且结果依赖随机种子。

**试一试**　词袋、TF-IDF 和主题分布各能回答什么问题？

<details class="kb-reveal">
<summary>查看解析</summary>

词袋看词项出现次数，TF-IDF 结合语料中的文档频率给词项加权，主题分布描述一篇文档在不同潜在主题上的比例。

</details>

---

## 第8章 全书总结

### 8.1 先想清楚问题，再动手建模

机器学习算法通常只是更大的数据分析与决策过程的一小部分。开始之前应退一步问：

1. 想回答什么问题？是探索性分析，还是已有明确目标（检测欺诈、推荐电影、寻找行星）？
2. 如何**定义并衡量成功**？能否直接用商业指标（增加利润、减少损失）度量？
3. 「如果我构建出**完美的模型**，会怎么样？」——若完美检测所有欺诈每月只省 100 美元，就不值得投入。
4. 是否拥有合适的数据来评估模型？是否要让人参与决策？

人在回路（human in the loop）：无人驾驶需要即时决策；而医疗等高可靠性场景可以让算法处理「简单情况」（哪怕只占 10%~90%），把不确定的复杂情况交给人——照样能缩短响应时间、降低成本。

### 8.2 从原型到生产

模型构建只是反馈环路的一环：

收集新数据 → 清洗数据 → 构建模型 → 分析模型 →（回到收集）

分析模型犯的错误，往往能指出数据里缺了什么、还该收集什么、或该如何重新定义任务。收集更多/不同的数据、或微调任务定义，常常比连续跑网格搜索调参回报更高。

生产系统还需单独测试：上线后的数据分布、延迟、失败回退与监控，与离线评估是两回事。

### 8.3 构建自定义估计器

当预处理依赖数据、又想用 `Pipeline` / `GridSearchCV` 时，可以自己写一个兼容 scikit-learn 接口的估计器：

```python
import numpy as np
from sklearn.base import BaseEstimator, TransformerMixin

class MyTransformer(TransformerMixin, BaseEstimator):
    def __init__(self, power=1):
        self.power = power
    def fit(self, X, y=None):        # 即使无监督也要接受 y 参数
        return self
    def transform(self, X):
        return np.asarray(X) ** self.power

square = MyTransformer(power=2)
print(square.fit_transform([[2], [3]]).ravel())  # [4 9]
```

- 混入类放左侧，`BaseEstimator` 放右侧。`TransformerMixin` 提供 `fit_transform`，`BaseEstimator` 提供 `get_params` 和 `set_params`。分类器则可用 `ClassifierMixin` 并实现 `predict`。
- `fit` 至少要接受 `X`、`y=None`，还可声明 `sample_weight` 等元数据参数；无监督步骤保留 `y=None` 才能兼容管线；
- 这个例子只做幂变换，无须学习参数。若要用均值等训练统计量，应在 `fit` 中计算并保存，`transform` 只使用已保存的值。交叉验证时把整个管道交给搜索器。

### 8.4 下一步方向

| 方向 | 说明 |
| --- | --- |
| **理论** | 统计学习基础（《The Elements of Statistical Learning》等）补足偏差—方差、正则化、优化的理解 |
| **其他框架** | PyTorch / TensorFlow（Keras）/ JAX 做深度学习，可利用 GPU 加速；`xgboost` / LightGBM 做梯度提升；`vw`（Vowpal Wabbit）适合流式与超大规模学习。书中旧框架名单仅作历史参考 |
| **其他任务类型** | 排序、推荐系统、时间序列预测等，范式远多于本书的分类/回归/聚类 |
| **概率建模** | 用概率语言描述问题结构（如融合 GPS、指南针、加速度计做定位），再结合机器学习与概率推断；不要把所有物理先验丢进黑盒 |
| **更大数据集** | 本书假设数据能放进内存（NumPy 数组或稀疏矩阵）。扩展路径：**核外学习**（分块从磁盘/网络读取、逐块更新模型，仅部分模型支持）或**集群分布式**（Hadoop / Spark MLLib，需复杂基础设施） |
| **磨练技术** | Kaggle、OpenML 提供竞赛与公开数据；但比赛给定了指标与预处理好的数据，别忘了**定义问题与收集数据**才是现实工作中同等重要的能力 |

> 全书结语：继续挖掘数据，同时**不要忽视大局**。

### 8.5 易错点

- 自定义估计器的 `fit` 忘记接收 `y` 参数，会导致管道调用失败。
- 「完美模型能带来多大收益」没算清就投入建模，是项目层面最常见的浪费。
- 核外学习仍由单机处理，运行时间可能很长，且并非所有算法都支持。

以独热编码为例，`OneHotEncoder(handle_unknown="ignore")` 会把未知类别在该特征对应的列中全部编码为 0。若还删去了一个基准类别，两者可能无法区分。部署前应测试一个从未见过的取值。

**试一试**　模型上线时收到训练未见的地区类别，应在哪里解决？

<details class="kb-reveal">
<summary>查看解析</summary>

在训练时就为编码器规定未知类别策略，保存整条预处理和模型管道。上线后检查未知值比例与预测质量，必要时重训。

</details>

---

## 期末速记

| 主题 | 一句话记忆 |
| --- | --- |
| 三接口 | `fit` 学参数、`predict` 出标签、`transform` 换表示；`fit` 通常重新拟合（支持并启用 `warm_start` 等情况除外） |
| 数据划分 | 训练 / 验证 / 测试三分；选模型和调参只能碰验证集，测试集最后用一次 |
| 缩放铁律 | 只在训练集 `fit`，训练与测试用**同一个** `transform`；测试集可超出 [0,1] |
| 何时缩放 | k-NN、SVM、神经网络、正则化线性模型通常需要；PCA 量纲不同时需要；普通 OLS、树与随机森林通常不需要 |
| 复杂度方向 | `C` 越大越复杂、`alpha` 越大越简单、`max_depth` 越大越复杂 |
| 欠拟合信号 | 训练与测试分数**都低且接近**；过拟合是训练高、测试低 |
| 算法起步 | 先用线性模型 / 朴素贝叶斯 / k-NN 做基线，再上随机森林、梯度提升、SVM、神经网络 |
| 不平衡数据 | 别只看 accuracy；用 precision / recall / F1、PR 曲线/AP、ROC-AUC 与 `classification_report` |
| 防泄漏 | 任何依赖数据的步骤（缩放、特征选择、`tf-idf`）都放进 `Pipeline`，参数名用 `步骤名__参数` |
| 树不能外推 | 未来预测可拆周期特征（`sin`/`cos` 或 one-hot）并配趋势特征；超出训练范围仍难外推，优先用时序模型 |
| 文本主线 | 先用 `ngram_range` 生成词例、`min_df` 去稀有词，再做 `tf-idf` 和线性模型；LDA 主题建模使用词频计数 |
| 聚类评估 | 不用 accuracy；有标签用 ARI/NMI，无标签用轮廓系数 + 人工检查 |

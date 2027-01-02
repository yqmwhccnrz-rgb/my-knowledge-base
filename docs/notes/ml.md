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

机器学习从已有数据中学习规律。监督学习用成对的输入与输出拟合映射，能否用于新样本要靠独立评估。

| 类型 | 数据 | 目标 | 示例 |
| --- | --- | --- | --- |
| **监督学习** | 输入 + 预期输出（有标签） | 对新输入预测输出 | 手写邮编识别、肿瘤良恶性判断、信用卡欺诈检测 |
| **无监督学习** | 只有输入，无输出 | 发现结构、表示或分组 | 博客主题归纳、客户分群、异常访问检测 |
| **半监督 / 自监督**（补充） | 少量有标注 + 大量无标注 / 自造监督信号 | 降低标注成本、学习通用表示 | 伪标签、BERT 掩码语言模型 |
| **强化学习**（补充） | 与环境交互的状态-动作-奖励序列 | 最大化长期累计回报 | 游戏 AI、机器人控制、推荐策略 |

在特征表 `X` 中，每行是一个样本，每列是一个特征。把原数据变成合适的表示叫特征工程。若特征与目标没有可利用的关系，换复杂模型也难以提高泛化能力。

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
| **scikit-learn** | 机器学习算法实现 | 依赖 NumPy + SciPy；常用模型采用估计器接口 |

> 本书用 Python 3。运行示例先确认 `sklearn.__version__`。同一数据、版本和参数下，固定整数 `random_state` 有助于复现随机切分和训练结果。

### 1.3 scikit-learn 估计器接口（★）

预处理器和预测器都可以用估计器接口。下面按“建模型、拟合、预测、评分”走一遍。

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
| `fit(X, y)` | 从数据学习。表格输入通常为二维，单目标的 `y` 常为一维。无监督学习通常只传 `X` |
| `predict(X)` | 产生新输出（分类标签、回归值、簇标签） |
| `transform(X)` | 产生输入数据的**新表示**（缩放、降维、特征提取） |
| `fit_transform(X)` | `fit` 与 `transform` 合并 |
| `score(X, y)` | 评估；分类默认**准确率**，回归默认 $R^{2}$ |

> 通常调用 `fit` 会重新拟合模型，而不是增量训练；支持 `warm_start=True` 或 `partial_fit` 的估计器有例外。

### 1.4 第一个应用：鸢尾花分类

1. **初识数据**：`load_iris()` 有 150 朵花、4 个特征（花萼/花瓣长宽）、3 个类别，是**三分类**监督问题；数据通常是 `Bunch` 对象（含 `data`、`target`、`target_names`、`DESCR`）。
2. **划分数据**：训练分数可帮助诊断拟合情况。估计泛化能力要使用没有参与拟合和选择的数据。普通独立样本的 `train_test_split` 默认 `shuffle=True`、75% / 25%；分类可加 `stratify=y`。预测未来时按时间先后切分。评估对新用户的泛化能力时可随机划分用户，但同一用户的全部记录必须留在同一侧。
3. **观察数据**：先可视化（散点图 / 散点图矩阵），不要一上来就建模。散点图矩阵主要呈现两两关系，可能漏掉三个及以上特征的交互作用。
4. **建模**：k 近邻取训练集中距离最近的 k 个邻居，用多数类别投票；`KNeighborsClassifier(n_neighbors=1)`。
5. **评估**：取 `train_test_split(X, y, random_state=0)`，其余参数默认。1 近邻在 38 个测试样本中分对 37 个，准确率约 **97.4%**。这是一次划分的结果，不能保证新样本也达到同一准确率。

### 1.5 易错点

- 普通独立样本可按需打乱；预测未来要保持时间顺序，评估新群体时可随机分组，但同一组不能跨训练和验证两侧。`random_state` 只控制切分的可复现性。
- 预测一条表格记录时也要保留样本轴。NumPy 行向量可用 `x.reshape(1, -1)`，DataFrame 可用 `X.iloc[[0]]`。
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

对非恒定的评估目标，$R^2=1-\dfrac{\sum_i(y_i-\hat y_i)^2}{\sum_i(y_i-\bar y)^2}$，其中 $\bar y$ 是评估集均值。

- 预测全对得 1。总平方误差与直接猜评估集均值相同得 0，更大则为负。
- 若始终猜训练集均值，两组均值必须相等才恰好得 0。若评估目标恒定，分母为 0，不能直接套公式。

### 2.2 泛化、过拟合与欠拟合（★）

为什么模型在训练集上表现很好，在验证集上却很差？

先检查训练集与验证集的划分和预处理。若数据分布相近且没有泄漏，训练准确率 99%、验证准确率 70% 提示可能过拟合。可用[交叉验证](mltheory.md#_5-3-交叉验证与泛化理论)比较简化前后的模型，保留测试集作最终评价。

类别不均衡时还要看[混淆矩阵](mltheory.md#_5-2-混淆矩阵与评估指标)。

<figure class="note-figure"><svg viewBox="0 0 360 83" role="img" aria-label="模型选择与最终评估的数据分工"><rect x="7" y="10" width="100" height="62" rx="6" stroke="currentColor" fill="none"/><text x="57" y="36" fill="currentColor" text-anchor="middle">训练集</text><text x="57" y="57" fill="currentColor" text-anchor="middle">拟合参数</text><path d="M108 41h19l-6 -6m6 6l-6 6" fill="none" stroke="var(--kb-ink)" stroke-width="2"/><rect x="130" y="10" width="100" height="62" rx="6" stroke="currentColor" fill="none"/><text x="180" y="36" fill="currentColor" text-anchor="middle">验证集</text><text x="180" y="57" fill="currentColor" text-anchor="middle">比较方案</text><path d="M231 41h19l-6 -6m6 6l-6 6" fill="none" stroke="var(--kb-ink)" stroke-width="2"/><rect x="253" y="10" width="100" height="62" rx="6" stroke="currentColor" fill="none"/><text x="303" y="36" fill="currentColor" text-anchor="middle">测试集</text><text x="303" y="57" fill="currentColor" text-anchor="middle">最终评估</text></svg></figure>

| 概念 | 含义 | 典型信号 |
| --- | --- | --- |
| **泛化** | 模型在**前所未见的新数据**上表现良好的能力 | 训练和验证表现好，独立测试也好 |
| **过拟合** | 过分关注训练数据，把噪声也拟合进去 | 训练集分数很高、验证集明显更低 |
| **欠拟合** | 模型太简单，连训练数据中的变化都抓不住 | 训练和验证表现都差 |

**学习曲线**　随训练样本增加，若训练得分高而验证得分仍明显较低，增加有代表性的数据可能缩小差距。若两者趋于同一较低水平，先检查特征、模型容量和标签质量。

**常用样本数据集**：`forge`（二分类玩具数据）、`wave`（一维回归）、`cancer`（乳腺癌，569 样本 / 30 特征）、`iris`、`digits`、`make_blobs` / `make_moons`；回归替代数据用 `fetch_california_housing`（20,640 样本 / 8 特征，首次需下载）或 `load_diabetes`（442 / 10）。教材 Boston 数据仅保留为历史示例。

::: warning Boston 数据集版本说明
`boston_housing` 及本文后续 Boston 叙述均为历史教材示例。`load_boston` 已从 scikit-learn 1.2 起移除；新项目请改用 `fetch_california_housing`（首次调用需下载）或本地内置的 `load_diabetes`。替代数据的特征、样本量与噪声不同，教材中的最优参数和分数**不能直接照搬**。
:::

### 2.3 监督学习算法（上）

目标是类别就先建立分类基线，预测数值可先试回归。例如邮编虽由数字组成，通常仍按类别处理。再比较线性模型、邻近方法、核方法与树模型。

#### 2.3.1 k 近邻（k-NN）

```python
from sklearn.neighbors import KNeighborsClassifier, KNeighborsRegressor
clf = KNeighborsClassifier(n_neighbors=3).fit(X_train, y_train)
reg = KNeighborsRegressor(n_neighbors=3).fit(X_train, y_train)
```

- **原理**：找训练集中距离最近的 k 个邻居，分类按多数投票，回归取平均。
- **关键参数**：`n_neighbors`（越小模型越复杂、边界越曲折；越大越平滑）。
- **优点**：模型简单、容易解释、适合**小型数据集**，是很好的**基准模型**。
- **局限**　样本多时预测开销大，高维下距离可能难以区分。量纲不同时通常要先缩放。

#### 2.3.2 线性模型

线性回归用加权和预测数值。对 $p$ 个特征，$\hat y=\sum_{j=1}^p w_jx_j+b$。权重在 `coef_`，截距在 `intercept_`。二分类逻辑回归再用 sigmoid 把线性分数转成概率。

| 模型 | 类别 | 正则化 | 关键参数与特点 |
| --- | --- | --- | --- |
| `LinearRegression` | 回归 | 无 | 拟合系数和截距，无正则化强度参数；高维时容易过拟合 |
| **Ridge**（岭回归） | 回归 | **L2**：系数整体趋近 0 | `alpha`，默认 1.0；增大 `alpha` 通常会缩小系数整体的长度 |
| **Lasso** | 回归 | **L1**：部分系数**恰为 0**，可自动选特征 | `alpha`；减小 `alpha` 可缓解欠拟合，常需同时增大 `max_iter` |
| `LogisticRegression` | 分类 | 默认 L2 | `C` 越大约束越弱。用 `solver='saga'` 做 L1 时，1.8 起设 `l1_ratio=1`，更早版本设 `penalty='l1'` |
| `LinearSVC` | 分类 | 默认 L2 | `C`，与 LogisticRegression 决策边界相似 |

**正则化记号**：本笔记 `Ridge` / `Lasso` 的 `alpha` 越大约束越强，`LogisticRegression` / SVM 的 `C` 越大约束越弱；理论式中的 $\lambda$ 必须先对齐损失是否取平均，不能直接等同于 `alpha` 或 $C$。

**要点**：

- Lasso 可能把太多系数压到 0。教材的 Boston 扩展示例中，默认参数只留下 105 个特征中的 4 个。换数据后要重新验证。
- 训练和验证分数都低时检查欠拟合，训练好而验证差时排查过拟合和分布差异。
- 高维稀疏特征可先试线性模型。样本多时可考虑 `SGDClassifier` 或 `SGDRegressor`。
- 多分类策略取决于模型：`LinearSVC` 常用一对多；`LogisticRegression` 的 `lbfgs` / `saga` 在 ≥3 类时优化多项损失。多分类 `decision_function` 通常每类一个分数，`classes_` 给出列顺序，取 argmax 可预测；二分类返回一维分数，通常大于零判作 `classes_[1]`。

#### 2.3.3 朴素贝叶斯分类器

| 类 | 适用数据 |
| --- | --- |
| `GaussianNB` | 连续特征，假定每一类中各特征分别服从高斯分布 |
| `BernoulliNB` | 二元 / 0-1 特征，计算每个类别中每个特征**不为 0 的元素个数** |
| `MultinomialNB` | 计数数据（典型是文本词频） |

“朴素”指给定类别后，假设各特征条件独立。`BernoulliNB` 和 `MultinomialNB` 用 `alpha` 平滑计数，避免未见的特征把整项概率变为零。`GaussianNB` 使用 `var_smoothing` 稳定方差估计。

#### 2.3.4 决策树

```python
from sklearn.tree import DecisionTreeClassifier, DecisionTreeRegressor
tree = DecisionTreeClassifier(max_depth=4, random_state=0).fit(X_train, y_train)
print(tree.feature_importances_)   # 按不纯度下降量计算，无分裂时全为 0
```

- **叶结点**　分类树通常选该叶概率最大的类别。回归树用平方误差时取均值，用绝对误差时取中位数。
- **控制复杂度**　用 `max_depth`、`max_leaf_nodes` 或 `min_samples_leaf` 限制生长。即使不限深度，特征完全相同而标签冲突的两条记录也分不开，训练准确率未必达到 100%。
- **优点**：速度快、**不需要缩放**、可视化（`export_graphviz`）、容易解释；`feature_importances_` 可查看每个特征的重要性。
- **局限**：单棵树容易过拟合，普通决策树沿特征轴切分。回归树在每个叶子给出固定值。若只用时间作特征，超过训练期的日期仍落到最右叶，模型可以给出预测，却不会沿原趋势继续增长。Citi Bike 案例中，测试集上的 $R^2$ 为负，说明这种预测还不如用测试集均值作常数预测。

> 连续变量先分箱再独热编码，线性模型可以给不同区间不同预测。树本来能自行搜索切分点，提前分箱反而可能丢掉箱内差异。

#### 2.3.5 决策树集成

**集成（ensemble）** 是合并多个机器学习模型来构建更强大模型的方法，书中重点是两种树集成。

| 项目 | **随机森林** `RandomForestClassifier/Regressor` | **梯度提升决策树** `GradientBoostingClassifier/Regressor` |
| --- | --- | --- |
| 思想 | 多棵树可并行训练。回归平均预测值，分类平均类别概率再选最大者 | 逐轮加入树，拟合当前整体损失的负梯度。平方误差下对应残差 |
| 随机性来源 | 自助采样（bootstrap）+ `max_features` 随机选特征 | `subsample` 小于 1 时，每轮只抽部分样本，随机性较少 |
| 常用参数 | `n_estimators`、`max_features`、`max_depth`、`n_jobs=-1` | `n_estimators`、`learning_rate`、`max_depth`（默认 3）、`subsample` |
| 默认 | 分类每次划分考虑约平方根个特征，回归默认考虑全部特征 | 100 轮，树深上限 3，学习率 0.1。二分类每轮 1 棵树，多分类每轮每类 1 棵 |
| 调参 | `max_features` 大 → 树相似；小 → 树差异大、需更深 | `learning_rate` 与 `n_estimators` 需权衡；常需更多调参 |
| 表现 | 多树平均通常能降低方差 | 逐轮拟合更依赖调参。两者的准确率要用相同划分比较 |

**随机森林要点**：

- 通常不需要缩放。面对高维稀疏文本，可先用线性模型做基线。
- 大数据集表现通常很好，可 `n_jobs` 并行；但内存占用大、训练与预测比线性模型慢；
- `max_features` 影响树之间的相似度。基于不纯度的特征重要性可能偏向可选切分点多的特征，可在验证集上对照置换重要性。

**梯度提升要点**：对参数更敏感，`learning_rate` 越小通常需要越多的树；大规模问题可参考 `xgboost`（书中提到其速度常优于 scikit-learn 实现）。

::: tip 补充 · 其他集成方法与现代实现
- **Bagging** 默认有放回抽样，`BaggingClassifier` 还可用 `max_features` 抽取特征。**ExtraTrees** 连候选切分阈值也随机生成。
- **AdaBoost**：`AdaBoostClassifier(n_estimators=..., learning_rate=...)`，每轮提高被错分样本的权重，基学习器常用决策树桩。
- **Stacking（堆叠）**：`StackingClassifier(estimators=[...], final_estimator=...)`，用各基模型的**折外预测**作为新特征训练元学习器；折外预测可避免元学习器过拟合基模型的训练集输出。
- XGBoost、LightGBM、CatBoost 都实现了梯度提升。大样本还可比较 scikit-learn 的直方图实现 `HistGradientBoostingClassifier`。
:::

#### 2.3.6 核支持向量机（SVM）

```python
from sklearn.svm import SVC
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
svm = make_pipeline(StandardScaler(), SVC(kernel='rbf', C=1.0, gamma='scale')).fit(X_train, y_train)
```

- **线性 SVM 与核技巧**：在高维空间里学习线性决策边界，等价于原空间的非线性边界；常用 **RBF（高斯）核**。
- **支持向量**　对偶系数非零的训练点。软间隔允许误分，所以支持向量也可能落在边界的另一侧。
- **两个关键参数**：

| 参数 | 作用 | 太小 / 太大 |
| --- | --- | --- |
| `C` | 正则化参数（与线性模型同向：`C` 大 = 约束弱） | 太小 → 更重视间隔与整体鲁棒性；太大 → 更努力拟合个别点、易过拟合 |
| `gamma` | RBF 中距离平方的系数，越大影响范围越小 | 太小 → 影响范围大、模型简单；太大 → 每个点各自成岛、过拟合 |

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
- **调参**　先检查小批量数据能否拟合，排查输入或训练问题。再看独立验证表现，决定是否缩小网络或增大 `alpha`。
- `solver`：`'adam'`（默认，多数情况好用但**对缩放敏感**）、`'lbfgs'`（鲁棒但大数据慢）、`'sgd'`（参数最多）。入门推荐 adam 与 lbfgs。
- **通常应缩放**：特别是不同特征量纲相差大时；可用标准化或 MinMax 缩放，并非所有场景都要求均值 0、方差 1。书中乳腺癌数据缩放后准确率明显提升，缩放不当可能出现「达到最大迭代次数」警告。
- **随机初始化**：权重随机设置，相同参数不同 `random_state` 可能得到不同模型（小网络尤其明显）。
- **优缺点**　可拟合复杂的非线性关系，但训练与调参成本较高。这里的 `MLPClassifier` 不提供 GPU 训练。

### 2.4 分类器的不确定度估计

| 方法 | 输出 | 说明 |
| --- | --- | --- |
| `decision_function` | 二分类通常每条样本一个分数，多分类通常每类一列 | 若 `SVC` 指定 `decision_function_shape='ovo'`，每列对应一对类别，不能按类别列取最大值 |
| `predict_proba` | 单目标分类通常每类一列 | 每行和为 1，列顺序看 `classes_`。若单独做了概率校准，概率最大类与原模型预测可能不同 |

**注意**：

- 不是所有分类器都有这两个方法，多数至少有一个；
- 多分类对比 `predict` 与 `decision_function` 时**务必用 `classes_` 属性**对齐列顺序，类别是字符串或非 0 起始整数时尤其容易错；
- 概率校准看一批预测。比如对所有给出约 70% 正类概率的样本，正类实际比例也应接近 70%。其他概率段也要逐一检查。

### 2.5 何时使用哪种模型（★ 全书速查表）

| 模型 | 使用建议 |
| --- | --- |
| **最近邻** | 适用于小型数据集，很好的基准模型，容易解释 |
| **线性模型** | 非常可靠的**首选**算法，适用于非常大的数据集与高维数据 |
| **朴素贝叶斯** | 训练快。处理文本时可把多项式朴素贝叶斯作为基线 |
| **决策树** | 速度快、不需缩放、可视化、易解释；但常过拟合 |
| **随机森林** | 通常比单棵树稳定，可并行，需留意内存占用 |
| **梯度提升决策树** | 适合尝试表格预测，联合调整学习率与迭代轮数 |
| **支持向量机** | 对特征含义相似的中等规模数据集很强大；**需要缩放、对参数敏感** |
| **神经网络** | 能构建极复杂模型，尤其适合大数据；**对缩放与参数都敏感**，大型网络训练很久 |

**实践顺序**：面对新数据集，先从**简单模型**（线性模型、朴素贝叶斯、最近邻）起步作为基线，理解数据后再尝试随机森林、梯度提升、SVM、神经网络。

### 2.6 易错点

- 其他条件相同时，增大 SVM 的 `C` 会减弱正则约束，增大 Ridge 或 Lasso 的 `alpha` 会加强约束。增大树的 `max_depth` 只是放宽深度上限。
- k-NN / SVM / 神经网络及带正则的线性模型通常**需要缩放**；普通 OLS、决策树、随机森林、朴素贝叶斯通常不需要。
- 训练和验证表现接近且都差时，可先排查欠拟合，也要检查特征是否有信息、标签是否有误。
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
| `Normalizer` | 按行把非零样本缩放到单位范数，零向量仍为零向量 | 文本 / 方向型数据 |
| `SimpleImputer`（补充） | 填补缺失值：`strategy='mean'/'median'/'most_frequent'/'constant'` | 统计量只能在训练折上 `fit`，同样要放进 Pipeline 防泄漏 |

**铁律（书中用一整节强调）**：`fit` 只在训练集上做，训练与测试应用**完全相同的变换**。以 `MinMaxScaler` 为例，`transform` 减去训练集最小值、除以训练集范围，因此测试集缩放后**可能超出 [0, 1]**；其他缩放器并不都执行这一步。

若训练集取值 0 到 10，测试集取值 10 到 20，就不能把两边的最小值都映射成 0。沿用训练集参数，原值 10 在两边都应映射成 1。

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

- `PCA` 默认按列减均值，不自动统一量纲。若需各列以相同尺度参与，可先标准化。`NMF` 则要求非负输入，别直接交给它中心化后含负值的矩阵。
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

1. 默认用 k-means++ 初始化。`n_init` 控制重复初始化的次数。
2. 把每个点分到最近的中心，更新中心为簇内点的均值。
3. 反复执行第 2 步，直到分配稳定、中心移动达到容差或达到迭代上限。目标是减小各点到所属中心的距离平方和。

- **必须指定簇数**；可用 `cluster_centers_` 表示簇，也可视为一种「分解」（每个点由其中心表示）。
- 往往更适合大小相近、近似球形的簇。面对细长或弯曲的簇，按最近中心划分可能切错。
- 簇中心是平均值，因此人脸聚类得到的中心是「平滑的平均脸」。

#### 凝聚聚类（AgglomerativeClustering）

- **自底向上**：每个点初始为一组，反复合并最相似的两组，形成**层次结构**。
- 默认 `ward` 在欧氏距离下选择使簇内平方和增量最小的合并。`single`、`complete`、`average` 分别看两簇间最近、最远、平均点对距离。
- 可以指定 `n_clusters`，也可以设 `n_clusters=None` 并给出 `distance_threshold`，按距离切树。可用 SciPy 的 `dendrogram` 辅助判断。
- 优点：给出**完整的层次划分**，可通过树状图查看；缺点：不能识别噪声点；其中 Ward 连接偏向大小相近、较紧凑的簇。

#### DBSCAN

- 不加权时，若半径 `eps` 内至少有 `min_samples` 个点（含自己），该点就是核心点。核心点可向外扩展，处在核心点邻域内的非核心点是边界点，其余是噪声。
- **不需要预先指定簇数**，能自动判断簇数，能识别**噪声点**（标签 -1），能处理**复杂形状**的簇。
- `eps` 过小容易把点判为噪声，过大容易合并不同的簇。降低 `min_samples` 后，较小的点群也可能形成簇。
- 不同区域密度相差很大时，统一的半径难兼顾。半径过大还可能使邻域占用大量内存。

| 维度 | k 均值 | 凝聚聚类 | DBSCAN |
| --- | --- | --- | --- |
| 需指定簇数 | 是 | 可用距离阈值代替 | 否 |
| 噪声点 | 无（全部归属） | 无 | **有（标签 -1）** |
| 簇形状 | 偏向球形 | 取决于连接规则 | 可找到弯曲的密集区域 |
| 层次结构 | 无 | **有（树状图）** | 无 |
| 输出中心 | **有** `cluster_centers_` | 无 | 无 |

#### 聚类的评估

- **不能用准确率（accuracy）**：簇标签本身**没有语义**，重要的是「哪些点被分到同一簇」。
- 有真实标签时：**ARI**（调整兰德指数）取值范围为 [-0.5, 1]，1 为完全一致、0 为随机水平附近、负值表示差于随机；**NMI**（归一化互信息）为 [0, 1]。它们比直接 accuracy 合理。
- 无真实标签时，轮廓系数比较簇内平均距离与最近其他簇的平均距离，越接近 1 通常分得越开。簇数要在 2 到样本数减 1 之间。它偏好紧凑的簇，评估 DBSCAN 时需说明是否剔除噪声。
- 更稳健的思路是**基于鲁棒性**：加噪声或换参数反复聚类，结果一致才可信；这属于评估流程，不是某个聚类器的内置 `score`。
- 聚类的应用与评估本质上是定性的、探索性的——人工检查每个簇的典型样本往往比单一指标更有价值。

### 3.5 估计器接口小结（★）

| 接口 | 用途 | 典型方法 |
| --- | --- | --- |
| `fit(X[, y])` | 从数据学习模型/参数 | 所有估计器 |
| `predict(X)` | 生成**新输出**（标签、回归值、簇标签） | 分类器、回归器和支持新样本预测的聚类器（如 KMeans） |
| `transform(X)` | 生成输入 `X` 的**新表示** | 预处理、降维、特征提取 |
| `fit_transform(X)` | 二者合并 | `StandardScaler`、`PCA` 等 |

**约定**：`X` 为二维数值数组、DataFrame 或 SciPy 稀疏矩阵（行 = 样本，分类特征需先编码）；`y` 通常为一维目标数组；`X_train`/`y_train`、`X_test`/`y_test` 是全书统一命名。

### 3.6 易错点

- `scaler.fit(X_test)` 是**严重错误**；测试集只能用 `transform`，且变换参数来自训练集。
- 用默认 MinMaxScaler 时，测试值可能超出 [0, 1]。核对变换流程，不能靠是否越界判断是否泄漏。
- scikit-learn 的 t-SNE 没有新样本的 `transform`，不宜作为常规预测管道的前处理。不要把训练和测试拼在一起做嵌入。
- PCA 成分的正负号是任意的；NMF 分量非负才更易解释。
- 聚类不能用 accuracy 评估；DBSCAN 的 `-1` 是噪声而非类别编号。

**试一试**　训练集某列最小值 10、最大值 20。用该列拟合默认 MinMaxScaler 后，测试值 25 会得到多少？

<details class="kb-reveal">
<summary>查看解析</summary>

得到 (25 − 10) ÷ (20 − 10) = 1.5。默认不裁剪，超出训练范围并不意味着要在测试集重新拟合。

</details>

---

## 第4章 数据表示与特征工程

先弄清一个取值代表数量、等级还是类别，再考虑怎样编码。同一组特征，线性模型与树模型的处理方式可能不同。

### 4.1 分类变量与 One-Hot 编码（★）

One-Hot 编码（N 取一编码 / 虚拟变量）：把有 k 个取值的分类特征展开成 k 个二元特征，每个样本对应的已知类别位为 1，其余位为 0。

```python
import pandas as pd
from sklearn.model_selection import train_test_split

data = pd.DataFrame({'city': ['A', 'A', 'B', 'B', 'A', 'C'],
                     'income': [0, 1, 0, 1, 0, 1]})
cities, new_cities, y_train_cat, y_test_cat = train_test_split(
    data[['city']], data['income'], test_size=2, shuffle=False)
encoded = pd.get_dummies(cities)
new_encoded = pd.get_dummies(new_cities).reindex(columns=encoded.columns, fill_value=False)
```

| 要点 | 说明 |
| --- | --- |
| 与统计学虚拟编码的区别 | 统计学常用 $k-1$ 个特征（全 0 表示第 $k$ 类），避免这一组指示变量和截距之间的完全共线性；one-hot 用 $k$ 个 |
| 必须分离目标 | 把输出变量或其派生列留在特征里，是监督建模**非常常见的错误** |
| 检查取值 | 先用 `Series.value_counts()` 看唯一值，人工输入常有拼写/大小写差异（male / man） |
| 类别是数字时 | 工种编号没有天然距离。可独热编码，或使用原生支持类别特征的模型。等级变量则要考虑顺序 |
| 指定分类列 | 用 `ColumnTransformer` 明确标记分类列；`OneHotEncoder(categorical_features=...)` 已移除。拟合训练折时设 `handle_unknown='ignore'`，测试集出现新类别时编码为全 0 |

上例训练集只见过 A、B。按训练列对齐后，新城市 C 对应的两列都是 0。交叉验证时，把 `OneHotEncoder(handle_unknown='ignore')` 放进 Pipeline，让每折只学习自己的词表。

### 4.2 分箱、离散化、线性模型与树

```python
import numpy as np
from sklearn.preprocessing import OneHotEncoder, PolynomialFeatures
X = np.array([[-3.0], [-1.0], [0.0], [1.0], [3.0]])
bins = np.linspace(-3, 3, 11)[1:-1]  # 9 个内部切点，划为 10 个区间
which_bin = np.digitize(X, bins=bins)
encoder = OneHotEncoder(sparse_output=False, handle_unknown='ignore')  # 1.2 起
X_binned = encoder.fit_transform(which_bin)
```

把连续特征划入若干**箱子**（bin）并 one-hot 化后：

- **线性模型变得更灵活**：每个箱子可以有自己的系数（原本只有一条直线）；
- 若只保留箱号，箱内原始数值的差异就丢失了。决策树原本可以在这些值之间寻找切分点。
- 书上用 wave 数据集演示：分箱后线性回归与决策树**预测完全重合**；
- 是否分箱取决于验证表现。示例中只拟合训练数据，后续样本沿用相同切点和编码器。

### 4.3 交互特征与多项式特征

```python
from sklearn.preprocessing import PolynomialFeatures
poly = PolynomialFeatures(degree=2, include_bias=False)
X_poly = poly.fit_transform(X)
print(poly.get_feature_names_out())   # sklearn>=1.0；旧版为 get_feature_names()
```

- **交互特征** = 特征之间的乘积；**多项式特征** = 特征的平方、立方等。
- 每个箱都保留指示符，再加“指示符 × 原始特征”，线性模型就能为各箱分别学习截距和斜率。
- 例如两个输入 $a,b$ 做二次展开且去掉偏置，得到 $a,b,a^2,ab,b^2$。可用 Ridge 控制复杂度，再用验证集判断是否值得保留。
- 代价：特征数随 degree 组合爆炸，需配合正则化。

### 4.4 单变量非线性变换

| 变换 | 适用情形 |
| --- | --- |
| `log(x + 1)` | **计数数据**（登录次数、订单数），取值非负且常有长尾；+1 是为了处理 `x = 0` |
| `log(y + 1)` | 非负目标常用 `log1p(y)`，对应的反变换是 `expm1` |
| `exp` | 与 `log` 反向，调节相对比例 |
| `sin` / `cos` | **周期性模式**（一天中的时刻、星期几、季节） |

**原因**：线性模型与神经网络常受益于特征的**尺度与分布**调整，树模型只关心顺序、并不要求高斯分布。若特征与目标呈指数关系（如内存价格随年份下降），`log` 可把关系拉直，便于线性模型拟合；对目标取对数也可改变误差尺度。树模型仍不能外推到训练特征范围之外，不能靠 log 变换获得这种能力。

### 4.5 自动化特征选择

| 方法 | 类 | 原理 | 优缺点 |
| --- | --- | --- | --- |
| **单变量统计** | `SelectKBest` / `SelectPercentile` | 如用 `f_classif` 分别计算各特征的方差分析 F 分数，再按分数排序 | 快，但可能漏掉只有组合后才有信息的特征 |
| **基于模型** | `SelectFromModel` | 用监督模型（如随机森林、L1 线性模型）给出 `feature_importances_` / `coef_`，保留重要性达到或超过阈值（如 `median`）的特征 | 考虑特征间关系、与模型一致；计算更重 |
| **迭代特征选择（RFE）** | `RFE` | 先在全特征上建模型并删掉最不重要的，反复迭代直到剩指定个数 | 需要反复拟合，计算开销较大 |

书中用「原始特征 + 随机噪声」的合成数据验证：只要选对特征，线性模型的表现可以与随机森林一样好。特征选择本身依赖数据，因此必须放在**交叉验证循环内部**（见第 6 章）。

### 4.6 利用专家知识（Citi Bike 案例，★）

- 任务：用「日期 + 时刻」预测某站点未来 3 小时的租车数量。
- 只用时间戳时，未来记录落入各树最右端的叶子，预测不会沿时间趋势延伸。教材示例中测试集 $R^2=-0.04$，误差比直接猜测试集均值还大。
- **改进一**：把时间拆成「一周的星期几 + 一天中的时刻」两个特征 → 捕捉周期性，随机森林 $R^{2}=0.84$。
- **改进二**：改用 LinearRegression 直接吃整数编码 → 效果很差，因为它把星期几/时刻当成**连续线性变量**（强加了固定的线性斜率）。
- **改进三**　把星期和时刻分别独热编码，可以估计各自的影响。若周末与工作日的早高峰不同，还需要“星期 × 时刻”交互项或对组合联合编码。

> 教训：领域知识（这里是「租车行为具有周期性」）能把不可学的问题变成可学的问题，**比换更复杂的模型更有效**。

### 4.7 易错点

- 无序类别直接用整数编码，可能引入人为的顺序和距离。独热编码是常用做法之一。
- `get_dummies` 必须保证训练/测试**列名与列序一致**，否则语义错位。
- 分箱和多项式能为线性模型引入非线性关系，也可能损失信息或过拟合。用相同划分验证。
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

先确定评估指标，再开始比较模型。

### 5.1 交叉验证（★）

```python
from sklearn.model_selection import cross_val_score, StratifiedKFold, KFold
from sklearn.model_selection import LeaveOneOut, ShuffleSplit, GroupKFold
from sklearn.linear_model import LogisticRegression
logreg = LogisticRegression(max_iter=1000)
scores = cross_val_score(logreg, X_train, y_train, cv=5)  # 沿用第 1 章的鸢尾花训练集
print(scores.mean(), scores.std())
```

| 策略 | 做法 | 适用 |
| --- | --- | --- |
| **$k$ 折交叉验证** | 数据分成 $k$ 份，轮流用 $k-1$ 份训练、1 份验证，取 $k$ 个分数的平均 | 通用默认；$k$ 越大每折训练数据越多（10 折用 90%），但计算更贵 |
| 分层 $k$ 折（`StratifiedKFold`） | 每折中各类别比例尽可能接近整体 | **分类默认**，降低类别比例失衡风险（稀有类样本不足时仍可能缺类） |
| `KFold(shuffle=True)` | 打乱后再切分 | 独立同分布回归数据；时序数据应改用 `TimeSeriesSplit` |
| **留一法（`LeaveOneOut`）** | 每折只留 1 个样本做验证 | 小数据集；计算极贵、方差大 |
| `ShuffleSplit` | 多次随机划分，可指定 `train_size` / `test_size` | 需要重复随机切分 |
| **`GroupKFold`** | 按 `groups` 数组分组，**同一组不会同时出现在训练和验证折** | 同一人的多张照片、同一患者的多次记录；**`groups` 不是标签**。若还需尽量保持类别比例，可用 `StratifiedGroupKFold`，组的构成可能使精确分层无法实现 |

**交叉验证的优点**：比单次 `train_test_split` 更稳健（避免碰巧分到「幸运」的测试集）、每折都能给出分数从而看出方差、训练数据利用率更高。书里 iris 上 5 折准确率从 90% 到 100% 波动，说明模型对划分敏感或数据太小。

### 5.2 网格搜索（★）

**把选参和评估分开**　用训练集内部交叉验证选参，最后只用独立测试集评估一次。反复看测试分数再调参，就把测试集用成了验证集。

有重复用户时按用户分组。预测未来时按时间向前验证，避免把未来信息带入训练。

```python
from sklearn.model_selection import GridSearchCV
from sklearn.svm import SVC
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

单个网格的组合数是各参数候选数的乘积。上面 $6\times6=36$ 组，五折拟合 180 次，默认再拟合最佳模型 1 次。字典列表则把各网格组合数相加。

**补充 · 随机搜索与贝叶斯优化**（网格搜索的两种升级）：

```python
from sklearn.model_selection import RandomizedSearchCV
from scipy.stats import loguniform
rs = RandomizedSearchCV(SVC(), param_distributions={'C': loguniform(1e-3, 1e3),
                                                    'gamma': loguniform(1e-3, 1e3)},
                        n_iter=20, cv=5, random_state=0)
```

- `RandomizedSearchCV` 从**参数分布中随机采样** `n_iter` 组组合；同样预算下通常优于网格——多数超参对验证分数不敏感，随机采样能覆盖每个参数的更多取值。
- **贝叶斯优化**（Optuna、`skopt.BayesSearchCV`）：用代理模型拟合「参数 → 验证分数」，按采集函数选下一个试点，可节省试验次数，适合单次训练很贵的模型。
- 诊断工具：`validation_curve`（看单一参数对训练/验证分数的影响）、`learning_curve`（看样本量的影响，判断该加数据还是加模型容量）。

### 5.3 评估指标与评分（★）

#### 混淆矩阵与二分类指标

| 术语 | 含义 |
| --- | --- |
| **TP** 真正例 | 正类被正确判为正类 |
| **FP** 假正例（第一类错误） | 反类被误判为正类 |
| **TN** 真反例 | 反类被正确判为反类 |
| **FN** 假反例（第二类错误） | 正类被误判为反类 |

在 `confusion_matrix` 中，行是真实类别，列是预测类别。若类别顺序为负、正，第一行是 TN、FP，第二行是 FN、TP。第一类、第二类错误的叫法以“真实为负类”作原假设。

本节把 accuracy 译为准确率，precision 译为精确率，recall 译为召回率。下表的 $P$、$R$ 分别指精确率与召回率。遇到分母为 0，需说明如何处理。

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
- **PR 曲线**　横轴是召回率，纵轴是精确率。`precision_recall_curve` 返回的最后一点没有对应阈值。AP 按召回率增量对精确率加权，通常不同于梯形积分得到的 PR-AUC。
- **ROC 曲线**以 FPR 为横轴、TPR 为纵轴，**AUC** 是曲线下面积，等于随机抽取一对正负样本时正类得分更高的概率加上并列概率的一半；AUC = 1.0 表示存在某个阈值可以完美分类。书中 `gamma=0.01` 的 SVC 准确率一般但 **AUC = 1.0**——只看准确率会漏掉这个好模型；
- **多分类**　宏平均先按类计算 F1 再等权平均。加权平均按各类真实样本数加权。微平均先合并各类 TP、FP、FN 再计算指标。
- **回归**：$R^{2}$ 便于比较同尺度模型；业务上按误差单位选 MAE / RMSE，需求百分比且真值非零时用 MAPE，不能一律优先 $R^2$。

#### 在模型选择中使用指标

`GridSearchCV(..., scoring='roc_auc')` 按二分类 ROC-AUC 选参。用正类概率或决策分数保留排序信息。多分类可用 `roc_auc_ovr` 或 `roc_auc_ovo`。不指定 `scoring` 时沿用估计器的 `score`。

::: tip 补充 · 类别不平衡的处理
- **算法侧**：`class_weight='balanced'`（LogisticRegression、RandomForestClassifier、SVC 等支持），按类别频率倒数加大少数类的错分代价。
- **数据侧**：随机过采样/欠采样；**SMOTE**（`imblearn.over_sampling.SMOTE`，在少数类近邻间插值合成新样本）——重采样只能作用于**训练折内部**，否则造成泄漏。
- **决策侧**：降低正类分类阈值（概率默认 0.5；决策分数常为 0）通常换取更高召回，沿 PR/ROC 曲线选业务可接受的工作点。
- **评估侧**：划分用 `train_test_split(..., stratify=y)` 与分层 K 折；看 F1 / PR 曲线 / AP 而非 accuracy。
:::

### 5.4 本章两个必须记住的要点（原书强调）

1. 参与选参的数据不再是独立测试集。用训练集内部交叉验证选参后，仍可用未参与选择的测试集评估，也可采用嵌套交叉验证。
2. 每一折都要重新拟合预处理器和模型。把整个流程封装为 `Pipeline`，就能把同一套步骤交给网格搜索。

### 5.5 易错点

- `best_score_` 是**验证集**平均分数，不能当测试集泛化性能报告。
- 分层 k 折用于分类；`GroupKFold` 的 `groups` 是分组标识，**不是类别标签**。
- 类别不平衡时不要只看 accuracy；结合 PR 曲线、AP、分类报告与业务代价，ROC-AUC 可作补充。
- 二分类里「正类」是人为指定的，换正类后 precision、recall 会变。
- 只要有正例，把所有样本都判正就有 100% 召回率，但精确率只等于实际正类占比。

---

::: tip 补充 · 概率校准（Probability Calibration）
**先看用途**　若只做排序，决策分数可能已够用。若要把 0.8 解释成约 80% 的发生概率，应先检查校准情况，再决定是否校准。
**校准曲线（可靠性曲线）**：按预测概率分箱，画“预测概率 vs 实际正例率”；对角线为完美校准。常用指标：**Brier score** $\dfrac{1}{n}\sum(\hat p_i-y_i)^2$（越小越好，兼具准确性与校准）。
**两种常用映射**（`CalibratedClassifierCV`）

| 方法 | 假设 | 特点 |
| --- | --- | --- |
| **sigmoid（Platt 缩放）** | 分数与校准后概率的对数几率呈线性关系 | 参数少，对小样本较友好，但难拟合复杂形状 |
| **isotonic（保序回归）** | 仅要求单调 | 灵活、适合强非线性校准，但**样本少时易过拟合**（非参数） |

校准器用基模型未见过的样本分数拟合，例如交叉验证的折外预测。最终测试集仍须独立。

严格递增变换保持样本排序，ROC-AUC 不变。保序回归可能引入并列分数，多个模型取平均也可能改变排序。检查概率质量可结合可靠性图、Brier 分数与对数损失。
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
- `pipe.fit` 依次拟合并变换各个中间步骤（优先使用 `fit_transform`），最终用变换结果拟合末步。
- 预测时中间步骤只调用 `transform`，最后一步 `predict`；
- 跳过 `None` 或 `"passthrough"` 步骤。其他中间步骤要能拟合并转换数据。能否调用 `pipe.predict`、`pipe.score` 或 `pipe.transform` 取决于末步提供的接口。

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

使用本地内置的乳腺癌数据，保持默认 L2 正则，只搜索 `C`。这个数据集把恶性标为 0、良性标为 1。若关心恶性样本，不能直接用默认针对标签 1 的 `f1`。

```python
from sklearn.datasets import load_breast_cancer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, f1_score, make_scorer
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
    scoring=make_scorer(f1_score, pos_label=0),  # 以恶性为正类
    cv=cv,
    n_jobs=1,
    refit=True,
)
search.fit(X_train, y_train)

print(search.best_params_)
print("CV F1 (malignant):", search.best_score_)
print(classification_report(y_test, search.predict(X_test)))
```

- 每折只在训练折内拟合 `StandardScaler`，因此缩放不泄漏验证折信息。
- `refit=True` 用最佳参数在完整训练集上重拟合；`best_score_` 是训练集内部的恶性类的平均交叉验证 F1，不是测试集分数。
- 测试集只在最后评估一次；`search.predict` 调用的是已重拟合的最佳管道。

</details>

</div>

### 6.4 通用管道接口

| 用法 | 说明 |
| --- | --- |
| `make_pipeline(MinMaxScaler(), SVC())` | 自动按类名小写命名步骤（`minmaxscaler`、`svc`），省去手写元组 |
| `pipe.steps` | 由 `(名称, 估计器)` 元组组成的列表，`pipe.steps[0][1]` 是第一个估计器 |
| `search.best_estimator_.named_steps['clf']` | 在上方例题中取得已拟合的逻辑回归模型 |
| `grid.best_estimator_.named_steps['svm']` | 在 6.3 开头的 SVM 搜索中取得最佳管道的分类器 |
| 参数名对照 | `make_pipeline` 下 LogisticRegression 的参数写成 `logisticregression__C` |

### 6.5 同时搜索预处理参数与模型参数

```python
from sklearn.linear_model import Ridge
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler

pipe = make_pipeline(StandardScaler(), PolynomialFeatures(include_bias=False), Ridge())
param_grid = {'polynomialfeatures__degree': [1, 2, 3],
              'ridge__alpha': [0.001, 0.01, 0.1, 1, 10, 100]}
```

- 教材用 Boston 数据展示：二次多项式有用，三次比一次、二次都差很多；这是该数据上的历史结果，换 California/Diabetes 后须重新搜索与评估；
- 本例有 3 × 6 = 18 组候选。每增加一项网格参数，组合数就要乘以该项的候选数。这里的 Ridge 要配数值回归目标。

### 6.6 用网格搜索选择「用哪个模型」

把模型本身作为管道的一个步骤，并在参数网格里给它赋不同的估计器；不需要某步骤时设为 `None` 跳过：

```python
from sklearn.ensemble import RandomForestClassifier

pipe = Pipeline([('preprocessing', StandardScaler()), ('classifier', SVC())])
param_grid = [
    {'classifier': [SVC()], 'preprocessing': [StandardScaler(), None],
     'classifier__gamma': [0.001, 0.01, 0.1], 'classifier__C': [0.1, 1, 10]},
    {'classifier': [RandomForestClassifier(n_estimators=100, random_state=0)],
     'preprocessing': [None], 'classifier__max_features': [1, 2, 3]}
]
```

这个列表只比较适用于各模型的组合。SVC 有 2 × 3 × 3 = 18 组，随机森林跳过缩放，有 3 组，共 21 组。可传给 `GridSearchCV(pipe, param_grid, cv=5)`。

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

先看字符串代表什么。中文通常不靠空格分词，可以先切词，也可直接用字符级 n-gram。

典型任务：电影评论**情感分析**（IMDb 影评，25 000 条训练 / 25 000 条测试）、判断客户消息是投诉还是咨询、从演讲推断政治立场。

### 7.2 词袋表示（Bag of Words）

```python
from sklearn.feature_extraction.text import CountVectorizer
text_train = ['good movie', 'not good', 'good story']
vect = CountVectorizer().fit(text_train)
X_train = vect.transform(text_train)        # 稀疏矩阵
feature_names = vect.get_feature_names_out()
```

- **词袋**：丢弃词序与语法，只统计每个词例（token）在文档中出现的次数；语料中出现过的每个词对应一个特征。
- 默认取连续两个及以上的单词字符（字母、数字、下划线等）作为词项，并转小写。单字符词会被略过。
- 输出是 **SciPy 稀疏矩阵**——词表动辄数万维，但每篇文档只含几十个非零值。
- 用 `min_df`（如 `min_df=5`，词至少出现在 5 个文档中）**丢弃稀有词例**，可显著减少特征数、加速训练，往往不损失准确率。

> `CountVectorizer` 会从训练文本学习词表与 `min_df` 筛选结果，若在交叉验证外先 `fit`，验证折信息已进入词表，构成泄漏；应从开始就放进 Pipeline。

### 7.3 停用词

```python
vect = CountVectorizer(min_df=1, stop_words='english')  # 小语料保留低频词
```

- 先检查停用词表。情感分析若去掉否定词 `not`，就可能把 `not good` 与 `good` 混为一谈。
- 书中 IMDb 实验里，删除 305 个停用词后验证准确率**略有下降**，收益不明显；另一种做法是设 `max_df` 自动舍弃出现在过多文档中的高频词。

### 7.4 tf-idf（★）

**词频—逆文档频率**：对「在某文档中频繁出现、但在语料库多数文档里不常出现」的词给高权重，抑制到处都出现的高频词。

$\operatorname{tf\text{-}idf}(t,d)=\operatorname{tf}(t,d)\times\operatorname{idf}(t)$，其中 $\operatorname{idf}(t)=\log\left(\dfrac{1+N}{1+N_{w}}\right)+1$，$N$ 为文档总数，$N_{w}$ 为包含词 $t$ 的文档数；之后通常再做 L2 归一化。

以 `TfidfVectorizer` 的默认平滑为例，词频取出现次数，对数用自然对数。同一篇文档出现 3 次，词频记 3，文档数只加 1。如果每篇都出现，IDF 为 1，之后还要按行做 L2 归一化。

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
- 二分类逻辑回归中，正系数倾向 `classes_[1]`，负系数倾向 `classes_[0]`。同一表示尺度下可看绝对值较大的词，但不能把相关性解释为因果关系。

### 7.5 n 元分词（n-gram）

| 参数 | 含义 |
| --- | --- |
| `ngram_range=(1, 1)` | 只用一元分词（单词） |
| `ngram_range=(1, 2)` | 一元 + 二元分词 |
| `ngram_range=(1, 3)` | 再加三元分词 |

- 二元分词能捕捉**上下文**：书中 `worth` 单独出现无判别力，但 `not worth` 是负面、`definitely worth` / `well worth` 是正面。
- 若词表有 $V$ 个词，可能的有序二元组合最多有 $V^2$ 个。实际只保留语料中出现且通过筛选的组合。更长的 n-gram 可能增加稀疏性和过拟合风险。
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

- 示例结果取决于具体算法和词性。可用 `CountVectorizer(tokenizer=分词函数, token_pattern=None)` 接入自定义分词器。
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
- 查看每个主题的高权重词，再回到原文核实。`doc_topics` 每行是一篇文档的主题比例，行和为 1。按列求均值可看各主题在文档等权下的平均比重。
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
3. 如果完美检测所有欺诈每月最多省 100 美元，就把这个上限和开发、运维成本比较，再决定是否投入。
4. 是否拥有合适的数据来评估模型？是否要让人参与决策？

**人工复核**　对代价高或低置信度的结果，明确哪些样本转给人、谁作最终判断、如何记录错误。评估时把复核成本也算进去。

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
| **更大数据集** | 本书假设数据能放进内存（NumPy 数组或稀疏矩阵）。扩展路径：**核外学习**（分块从磁盘/网络读取、逐块更新模型，仅部分模型支持）或**集群分布式**（Hadoop / Spark MLlib，需复杂基础设施） |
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
| 复杂度方向 | SVM 的 `C` 越大约束越弱，Ridge 的 `alpha` 越大约束越强，树的 `max_depth` 越大允许的深度越大 |
| 欠拟合信号 | 训练和验证得分都低时检查欠拟合，训练高而验证低时排查过拟合与分布差异 |
| 算法起步 | 先用线性模型 / 朴素贝叶斯 / k-NN 做基线，再上随机森林、梯度提升、SVM、神经网络 |
| 不平衡数据 | 别只看 accuracy；用 precision / recall / F1、PR 曲线/AP、ROC-AUC 与 `classification_report` |
| 防泄漏 | 任何依赖数据的步骤（缩放、特征选择、`tf-idf`）都放进 `Pipeline`，参数名用 `步骤名__参数` |
| 树不能外推 | 未来预测可拆周期特征（`sin`/`cos` 或 one-hot）并配趋势特征；超出训练范围仍难外推，优先用时序模型 |
| 文本主线 | 先用 `ngram_range` 生成词例、`min_df` 去稀有词，再做 `tf-idf` 和线性模型；LDA 主题建模使用词频计数 |
| 聚类评估 | 不用 accuracy；有标签用 ARI/NMI，无标签用轮廓系数 + 人工检查 |

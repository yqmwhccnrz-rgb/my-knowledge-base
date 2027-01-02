---
summary: "9 章 + 附录 Python 数据分析笔记：ndarray、numpy 函数、Series 与 DataFrame、数据清洗、分组聚合与可视化，涵盖视图/拷贝、标签对齐、apply/merge、透视表等实战知识点，附 Python 语言基础速查。"
---

# Python 数据分析笔记

::: info 笔记概要
- **所属课程**：Python 数据分析
- **核心内容**：用 numpy 的 `ndarray` 与 pandas 的 `Series`/`DataFrame` 完成数据的创建、清洗、变形、聚合与可视化，并用 matplotlib / seaborn 绘图
- **关键词**：numpy、ndarray、pandas、Series、DataFrame、数据清洗、分组聚合、可视化
:::

::: tip 版本与 API 基准
示例以 Python 3.10+、NumPy 1.24+、pandas 2.2+、matplotlib 3.7+、seaborn 0.12+ 的 API 为基准；pandas 2.2 起月重采样用 `ME`，旧版别名 `M` 仍可见于旧资料。安装与排错统一用 `python -m pip`。
:::

**跨科提示**

| 科目 | 衔接要点 |
| --- | --- |
| [C 语言](/notes/welcome.html) | `ndarray` 的同构、可通过步长访问（不一定连续存储）、0 基索引与视图/拷贝可对照 C 数组和指针。 |
| [MATLAB](/notes/matlab.html) | NumPy `axis=0`↔MATLAB `dim=1`；注意 0/1 基与行列优先差异。 |
| [数据挖掘](/notes/datamining.html) | pandas 清洗/聚合接 scipy/statsmodels；先推断还是先预测要分清。 |
| [Python 机器学习](/notes/ml.html) | `DataFrame` → `X`/`y` → `Pipeline`；预处理只在训练折 `fit`。 |

## 全书目录

| 章节 | 主要内容 |
| --- | --- |
| 第 1 章 | 数据分析流程、ndarray 特性与数据类型 |
| 第 2 章 | ndarray 的创建、索引切片与运算（含广播、视图与拷贝） |
| 第 3 章 | numpy 数学 / 统计 / 比较与逻辑函数 |
| 第 4 章 | Series 的创建、属性、访问与常用方法（含索引对齐） |
| 第 5 章 | DataFrame 的创建、属性、访问与常用方法（含 apply、合并） |
| 第 6 章 | 数据导入导出、缺失值 / 重复值处理、清洗变形、时间数据、分组聚合 |
| 第 7 章 | matplotlib 与 seaborn 可视化（含中文显示、子图、双轴） |
| 第 8 章 | 易错点汇总 |
| 第 9 章 | 知识点速查总结 |
| 附录 | Python 语言基础速查（类型与字符串、容器、函数、文件 / 异常 / OOP / 生成器、环境与包管理） |

---

## 第1章 数据分析基础概念

### 1.1 数据分析的基本流程

导入（import）：

```python
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
```

数据分析通常按下面这条线走：

> 明确问题 → 收集数据 → 清洗缺失、重复和异常值 → 探索分布与差异 → 按需建模、画图 → 说明结论与局限。

### 1.2 ndarray 数组及其特性

`ndarray` 是 numpy 的核心多维数组对象，有三个关键特性：

1. **多维性**：可以是零维（标量）、一维、二维、三维……`shape` 用元组表示各维度长度。
2. **同质性**：数组采用统一的 dtype；混合类型通常会被转换成兼容的 dtype（如整数和浮点数通常变成浮点），也可能转换失败。object dtype 可保存不同类型的 Python 对象引用。
3. **高效性**：数值数组可以批量计算，省去逐个解释 Python 循环的开销。

::: tip 提示
例如给全班加 2 分，成绩数组 `a` 直接写 `a + 2`。同样的表达式用于普通列表会报错。
:::

### 1.3 ndarray 的数据类型


`dtype` 决定元素的表示范围与精度。NumPy 2.x 在常见 64 位平台上，`np.array([1, 2])` 通常用 `int64`。指定小整数类型时要留意溢出。

| 数据类型 | 说明 |
| --- | --- |
| `bool` | 布尔类型，取值 `True` / `False` |
| `int8` / `uint8` | 8 位（1 字节）有符号 / 无符号整型 |
| `int16` / `uint16` | 16 位（2 字节）整型 |
| `int32` / `uint32` | 32 位（4 字节）整型 |
| `int64` / `uint64` | 64 位（8 字节）整型 |
| `float16` | 半精度浮点 |
| `float32` | 单精度浮点 |
| `float64` | 双精度浮点（**默认浮点类型**） |
| `complex64` | 由两个 32 位浮点组成的复数 |
| `complex128` | 由两个 64 位浮点组成的复数 |

`astype` 把数组转换为指定类型，默认返回新数组。例如 `np.array([0, 1, -2]).astype(bool)` 得到 `[False, True, True]`。对数值来说，零转为假，非零转为真。日期与时间点可用 `datetime64` 存储。

### 1.4 ndarray 的常用属性

| 属性 | 含义 | 示例 |
| --- | --- | --- |
| `shape` | 数组形状（各维度长度） | `arr.shape` |
| `ndim` | 维度数量 | `arr.ndim` |
| `size` | 总元素个数 | `arr.size` |
| `dtype` | 元素类型 | `arr.dtype` |
| `T` | 转置 | `arr.T` |
| `itemsize` | 单个元素占的字节数 | `arr.itemsize` |
| `nbytes` | 元素缓冲区字节数（不含对象等额外开销） | `arr.nbytes` |
| `flags` | 内存存储方式（如是否连续） | `arr.flags` |

**试一试**　一个数组存着 20 名学生各 3 门课的成绩，每行一人。它的维数、形状和元素总数各是多少？

<details class="kb-reveal">
<summary>查看解析</summary>

用两个下标定位一项成绩，一个选学生，一个选课程。因此 `a.ndim` 为 2，`a.shape` 为 `(20, 3)`，`a.size` 为 60。`len(a)` 只取第一维长度 20。

</details>

---

## 第2章 ndarray 的创建与访问

### 2.1 创建方法

**基础构造**：`np.array(列表/嵌套列表)` 把 Python 序列变成数组；`np.copy(arr)` 复制数组数据；若元素是 Python 对象，复制的是引用，嵌套对象仍共享。

**预定义形状填充**：

- 全 0：`np.zeros(shape)`
- 全 1：`np.ones(shape)`
- 固定值：`np.full(shape, 值)`
- 未初始化：`np.empty(shape)`。数值数组中的初值不确定，先赋值再使用。

**基于数值范围生成**：

- `np.arange(开始, 结束, 步)` —— 通常左闭右开；浮点步长可能因舍入包含或越过结束值，常用于时间序列、坐标网格
- `np.linspace(开始, 结束, 份数)` —— 默认包含两端点（点数为 1 时仅返回起点），等间隔取 `份数` 个点；可设置 `endpoint=False`
- `np.logspace(开始, 结束, 点数, base=10)` 中起止值是指数。例如 `np.logspace(0, 2, 3)` 得到 1、10、100。

**特殊矩阵生成**：

- 单位矩阵（主对角线为 1，其余为 0）：`np.eye(n)`
- 对角矩阵（只有对角线有值）：`np.diag([...])`

**随机数组生成**：

- 0~1 均匀分布：`np.random.rand(行, 列)`
- 指定区间均匀浮点：`np.random.uniform(开始, 结束, (行, 列))`
- 指定区间随机整数（含起点、不含终点）：`np.random.randint(开始, 结束, (行, 列))`
- 标准正态分布（均值 0、方差 1）：`np.random.randn(行, 列)`
- **设置随机种子**：`np.random.seed(数字)` 重置旧接口的全局状态。在相同环境中，用同一种子重新初始化并按相同顺序调用，能复现同一序列。
- **新版随机数生成器（推荐）**：`rng = np.random.default_rng(数字)`；用 `rng.random((行,列))`、`rng.integers(...)`、`rng.standard_normal(...)`，避免改动全局随机状态

**高级构造方法**（原笔记图片补充）：`np.fromfunction(函数, shape)` 按坐标生成、`np.loadtxt('文件')` 从文本文件读入。


### 2.2 索引与切片

**一维数组**（从 0 开始）：

```python
arr = np.array([10, 20, 30, 40])
arr[0]            # 第一个元素 10
arr[-1]           # 最后一个元素 40
arr[:]            # 取全部
arr[1:3]          # 下标 1、2，取出 [20, 30]，不含下标 3
arr[(arr > 10) & (arr < 60)]   # 布尔筛选：& 表示「和」、| 表示「或」
arr[slice(0, 4, 2)]            # 等价于 arr[0:4:2]，取出 [10, 30]
```

**二维数组**：`arr[行, 列]` 这种逗号写法才是 numpy 的「同时指定行和列」，和 Python 列表的 `arr[行][列]` 不同。

```python
arr = np.arange(10).reshape(2, 5)
arr[1, 2]         # 下标从 0 起，第二行第三列是 7
arr[:, :]         # 取全部
arr[1, :]         # 第二行 [5, 6, 7, 8, 9]
arr[1, 2:5]       # 第二行，列下标 2、3、4，得到 [7, 8, 9]
```


### 2.3 数组的运算

- **逐元素运算**：两个同形状数组的 `+ - * /` 是**对应位置元素**相加/相减/相乘/相除；而原生 Python 列表的 `+` 是**拼接**，语义完全不同。
- **数组 + 标量**：数组里每个元素都和这个标量做一次运算（加减乘除同理）。
- **广播（broadcast）**：当两个数组形状不完全一致时，numpy 会按规则「拉伸」较小数组使其兼容：

  1. 从最右边的维度开始对齐。左侧缺少的维度按 1 处理。
  2. 对应维度**相等**、或**其中一个为 1**，就能广播；否则报错。

```python
import numpy as np
a = np.array([[1, 2, 3],
              [4, 5, 6]])     # shape (2, 3)
b = np.array([10, 20, 30])    # shape (3,)
a + b
# b 按最右维对齐并扩展成 (2, 3)：每一行都加上 [10, 20, 30]
# 结果：
# [[11, 22, 33],
#  [14, 25, 36]]
```

**广播 + reshape 小例**：先按行减去均值，再把 `(3,4)` 重排为 `(2,6)`；`keepdims=True` 保留 `(3,1)`，才能按行广播。

```python
import numpy as np
x = np.arange(1, 13).reshape(3, 4)
centered = x - x.mean(axis=1, keepdims=True)
y = centered.reshape(2, 6)
print(x)
print(y)
print(y.mean(axis=1))
```

输出：

```text
[[ 1  2  3  4]
 [ 5  6  7  8]
 [ 9 10 11 12]]
[[-1.5 -0.5  0.5  1.5 -1.5 -0.5]
 [ 0.5  1.5 -1.5 -0.5  0.5  1.5]]
[-0.33333333  0.33333333]
```

- **逐元素乘法**用 `a * b`，不同形状时先按广播规则对齐。
- **矩阵乘法**用 `a @ b` 或 `np.matmul(a, b)`。两个二维数组的内维必须相同。两个一维向量相乘时得到内积。

例如 `a = np.array([1, 2])`，`b = np.array([3, 4])`。`a * b` 得到 `[3, 8]`，`a @ b` 得到标量 `11`。

### 2.4 视图与拷贝（极易踩坑）

::: danger 易错点 · 切片返回「视图」
NumPy 基本切片共享原数组内存，整数数组或布尔数组索引取出的结果是副本。高级索引直接放在赋值左侧时仍会写回原数组。`reshape` 能否共享内存取决于目标形状和原数组步长。

```python
import numpy as np
a = np.arange(4)
view, copy = a[::2], a[[0, 2]]
view[0], copy[1] = 8, 9
assert a.tolist() == [8, 1, 2, 3]
a[[0, 2]] = 5
assert a.tolist() == [5, 1, 5, 3]
```

```python
import numpy as np
a = np.arange(6)          # [0 1 2 3 4 5]
v = a[1:4]                # 视图，和 a 共享内存
v[0] = 999
print(a)                  # [0 999 2 3 4 5]  ← 原数组被改了！

c = a[[1, 2, 3]]          # 花式索引，是独立拷贝
c[0] = 0
print(a)                  # 不受影响，仍是 [0 999 2 3 4 5]
```

如果确实想要一份独立副本，用 `a.copy()`。
:::

<div class="study-case">

**例题 · 视图与拷贝的赋值陷阱**

对数组 `a = np.array([1, 2, 3])` 分别创建视图和副本。修改视图首元素后，原数组和副本如何变化？

<details class="kb-reveal">
<summary>查看解析</summary>

```python
import numpy as np
a = np.array([1, 2, 3])
v = a.view()      # 视图：共享数据
c = a.copy()      # 副本：独立数据
v[0] = 99
print(a)          # [99  2  3]  视图修改会影响原数组
print(c)          # [1 2 3]      副本不受影响
```

pandas 中 `df2 = df` 仍指向同一对象；`df.copy()` 可显式创建独立表格。

pandas 2.x 的传统模式下，链式赋值可能不生效；pandas 3.0 默认且唯一采用 Copy-on-Write（写时复制），链式赋值不能修改原表。应统一写为 `df.loc[df.a>0, 'b']=1`。

NumPy 数组是否共享内存可用 `np.shares_memory(a, v)` 检查；不要依赖 pandas 私有属性 `_is_view` 判断赋值语义。 pandas 3.0 的子集逻辑上类似独立副本，底层可以延迟复制；对同一对象的别名（`df2 = df`）仍会共享对象。由 `to_numpy()` 得到的数组若共享数据可能只读，需要独立可写数组时用 `to_numpy(copy=True)`。

</details>

</div>

**试一试**　一维 NumPy 数组 a，分别取 b = a[1:3] 和 c = a[[1, 2]]，修改哪个结果会影响 a？

<details class="kb-reveal">
<summary>查看解析</summary>

普通切片 b 是视图，对已有元素的修改会反映到 a。整数数组高级索引 c 产生副本。

</details>


---

## 第3章 numpy 常用函数

### 3.1 基本数学函数

| 函数 | 作用 |
| --- | --- |
| `np.sqrt(x)` | 平方根 |
| `np.exp(x)` | $e$ 的 $x$ 次幂 |
| `np.log(x)` | 自然对数（以 $e$ 为底，即 $x$ 的自然对数） |
| `np.sin(x)` / `np.cos(x)` | 正弦 / 余弦，角度要先用 `np.deg2rad` 转为弧度 |
| `np.abs(x)` | 绝对值 |
| `np.power(a, b)` | `a` 的 `b` 次幂 |
| `np.round(x)` | 舍入到最近的值，恰好居中时取偶数。例如 `np.round([1.5, 2.5])` 得到两个 2 |
| `np.ceil(x)` | 向上取整 |
| `np.floor(x)` | 向下取整 |
| `np.isnan(x)` | 检测数值中的 `NaN`（一般缺失值用 `pd.isna`） |

### 3.2 基本统计函数

| 函数 | 作用 |
| --- | --- |
| `np.sum` | 求和 |
| `np.mean` | 平均值 |
| `np.median` | 中位数 |
| `np.var` | 方差 |
| `np.std` | 标准差 |
| `np.max` / `np.min` | 最大值 / 最小值 |
| `np.argmax` / `np.argmin` | 最大值 / 最小值的**下标位置**（默认展平；可指定轴） |
| `np.percentile(x, q)` | 分位数，`q` 取 0~100 |
| `np.cumsum` / `np.cumprod` | 累积和 / 累积积 |

**按行 / 列统计**：`np.max(arr, axis=0)` 沿「行方向」压缩，返回**每一列**的最值；`axis=1` 沿「列方向」压缩，返回**每一行**的最值——别记反。

`np.var/np.std` 默认 `ddof=0`（总体）；pandas 默认 `ddof=1`，MATLAB `std` 默认除以 `n-1`（样本），跨工具核对请显式指定。


### 3.3 比较与逻辑函数

| 函数 | 作用 |
| --- | --- |
| `np.greater` / `np.less` | 是否大于 / 小于 |
| `np.equal` | 是否等于 |
| `np.logical_and` / `np.logical_or` / `np.logical_not` | 逻辑与 / 或 / 非 |
| `np.any` | 是否至少有一个元素为 `True` |
| `np.all` | 是否全部为 `True` |
| `np.where(条件, 符合, 不符合)` | 条件取值（类似三元运算的向量版） |

### 3.4 排序、去重、拼接与变形

Python 去重先看是否要保留顺序。对 `[3, 1, 3]`，`np.unique` 默认返回排好序的 `[1, 3]`。要保留首次出现的顺序，可对可哈希元素使用 `list(dict.fromkeys([3, 1, 3]))`，得到 `[3, 1]`。

- 排序：`np.sort(arr)` 返回新数组，**不改原数组**；`arr.sort()` **原地**修改原数组；`np.argsort(arr)` 返回排序后的下标。
- 去重：`np.unique(arr)`。
- 拼接：`np.concatenate([a, b])`；分割：`np.split(arr, 份数或位置)`。
- 变形：`np.reshape(arr, (行, 列))`。
- 展平：`arr.ravel()`（通常返回视图）/ `arr.flatten()`（总是返回拷贝）；`np.transpose(arr, (1,0))` 可按指定轴转置。

若后续改动不能影响原数组，选 `flatten()` 或显式复制。判断两个数组是否共享实际内存，可用 `np.shares_memory(a, b)`，别只凭形状判断。

### 3.5 线性代数（np.linalg）

```python
A = np.array([[2., 0.], [0., 3.]])
b = np.array([4., 9.])
v = np.array([3., 4.])
np.linalg.inv(A)         # 逆矩阵，要求方阵可逆
np.linalg.det(A)         # 行列式
np.linalg.eig(A)         # 特征值与特征向量 → (w, v)
np.linalg.solve(A, b)    # 解 Ax=b 得 [2., 3.]，满秩方阵可直接求解
np.linalg.norm(v)        # 向量默认 2 范数，此处为 5。矩阵默认 Frobenius 范数
```

**试一试**　对形状为 (20, 3) 的成绩矩阵，想得到每门课的均分，应沿哪个轴求平均？

<details class="kb-reveal">
<summary>查看解析</summary>

用 `a.mean(axis=0)`，消去学生这一轴，结果形状为 (3,)。沿轴 1 则得到每名学生的均分。

</details>

---

## 第4章 pandas 之 Series

### 4.1 创建方式

```python
import pandas as pd
s = pd.Series([1, 2, 3])                       # 默认从 0 开始的整数索引
s = pd.Series([1, 2, 3], index=['a', 'b', 'c'])  # 自定义标签索引
s = pd.Series({'a': 1, 'b': 2, 'c': 3})          # 用字典创建，键即索引
```

### 4.2 属性与访问数据

| 属性 / 方法 | 含义 | 示例 |
| --- | --- | --- |
| `index` | 索引对象 | `s.index` |
| `values` | 值（NumPy 数组或扩展数组；用 `to_numpy()` 显式转为 ndarray） | `s.values` |
| `dtype` | 元素类型 | `s.dtype` |
| `shape` / `ndim` / `size` | 形状 / 维度 / 元素个数 | `s.shape` |
| `name` | 名称 | `s.name` |
| `loc[]` | 按**标签**索引或切片 | `s.loc['a']` |
| `iloc[]` | 按**位置**索引或切片（从 0 开始） | `s.iloc[0]` |
| `at[]` / `iat[]` | 按标签 / 按位置访问**单个**元素 | `s.at['a']` / `s.iat[0]` |

访问数据的几种方式：

```python
s['a']            # 接上节的示例，标签 a 对应 1
s[s > 1]          # 保留大于 1 的元素和对应标签
s.head(2)         # 前 2 条，不填默认前 5 条
s.tail(2)         # 后 2 条，不填默认后 5 条
```

带 `i` 的（`iloc` / `iat`）按**位置**，不带 `i` 的（`loc` / `at`）按**标签**。常见有序标签的 `loc` 切片含结束标签，`iloc` 切片不含结束位置。

### 4.3 常用方法

| 方法 | 作用 |
| --- | --- |
| `s.describe()` | 查看计数、均值、标准差等描述信息 |
| `s.count()` | 元素个数（**忽略缺失值**） |
| `s.isna()` / `s.isin()` | 判断是否为缺失值 / 是否在集合中 |
| `s.mean()` / `s.std()` / `s.var()` / `s.sum()` / `s.max()` / `s.median()` | 各类统计 |
| `s.sort_values()` / `s.sort_index()` | 按值排序 / 按索引排序 |
| `s.quantile(q)` | 分位数，`q` 在 0 到 1 之间，与 `np.quantile` 相同。`np.percentile` 用 0 到 100 |
| `s.mode()` | 众数 |
| `s.value_counts()` | 每个元素出现的次数（默认忽略缺失值） |
| `s.drop_duplicates()` / `s.unique()` | 去重（返回类型不同） |
| `s.nunique()` | 去重后的元素个数（默认忽略缺失值） |
| `s.diff()` | 相邻元素之差；`s.diff().abs()` 取差值绝对值 |

时间序列相关：

```python
idx = pd.date_range('2024-01-01', periods=10, freq='D')   # 生成日期索引，D=天
s = pd.Series(range(10), index=idx)                      # 重采样需要时间类索引（也可指定时间列）
s.resample('ME').mean()    # ME 以月末标记分组，mean 求均值，1 月为 4.5
```

::: danger 易错点 · Series 运算按「标签」对齐
两个 Series 相加时，先按标签配对。某标签只在一边出现时，对应的结果通常为缺失值。

```python
import pandas as pd
s1 = pd.Series([1, 2, 3], index=['a', 'b', 'c'])
s2 = pd.Series([10, 20, 30], index=['c', 'b', 'a'])   # 顺序故意打乱
s1 + s2
# a    31   (1 + 30)
# b    22   (2 + 20)
# c    13   (3 + 10)
# dtype: int64
```
:::

**试一试**　两个 Series 的索引分别为 a、b 和 b、c，直接相加，哪个标签通常有有效结果？

<details class="kb-reveal">
<summary>查看解析</summary>

若原值无缺失，只有共同的 b 能配对相加。a 和 c 都缺少另一侧的值，结果通常为缺失。

</details>

---

## 第5章 pandas 之 DataFrame

### 5.1 创建方式

```python
import pandas as pd
# 用两个 Series 建表，按行标签对齐
s1 = pd.Series([1, 2], index=['a', 'b'])
s2 = pd.Series([3, 4], index=['b', 'a'])
df = pd.DataFrame({'列1': s1, '列2': s2})
# 由字典创建，可指定索引和列顺序
df = pd.DataFrame({'a': [1, 2], 'b': [3, 4]},
                  index=['x', 'y'],
                  columns=['a', 'b'])
```

<div class="study-case">

**例题 · DataFrame 的创建与基本操作**

用 pandas 创建 A、B、C 三人成绩表（85、92、78），计算均分，筛选超过 80 分的行，并将 90 分及以上标为 A，其余标为 B。

<details class="kb-reveal">
<summary>查看解析</summary>

```python
import pandas as pd
df = pd.DataFrame({'name': ['A', 'B', 'C'], 'score': [85, 92, 78]})
print(df.shape)        # (3, 2)
print(df['score'].mean())  # 85.0
print(df[df.score > 80])   # 筛选：A、B 两行
df['grade'] = df.score.apply(lambda x: 'A' if x >= 90 else 'B')
```

`df.shape` 给出行列数。`df['score']` 取出一个 `Series`，用布尔条件筛选出 A、B 两行。

这里用 `Series.apply` 逐个处理分数，把返回的等级写入新列。若改用 `DataFrame.apply`，默认把每一列交给函数，指定 `axis=1` 才按行处理。

**易错**　

① 列名唯一时，`df['score']` 返回 Series，`df[['score']]` 返回 DataFrame

② 筛选时多个条件需用 `&`/`|` 并加括号，**不能用** `and`/`or`

③ `apply` 默认按列（axis=0），按行需指定 `axis=1`。

</details>

</div>


### 5.2 属性与访问数据

| 属性 / 方法 | 含义 | 示例 |
| --- | --- | --- |
| `columns` | 列标签 | `df.columns` |
| `T` | 转置 | `df.T` |
| `loc[行, 列]` | 按**标签**访问 | `df.loc['x', 'a']` |
| `iloc[行, 列]` | 按**位置**访问 | `df.iloc[0, 0]` |
| `at[行, 列]` / `iat[行, 列]` | 按标签 / 位置访问单个值 | `df.at['x','a']` |

普通单层列索引下，先看列名是否唯一。若两列都叫“分数”，`df['分数']` 会选中两列，返回 DataFrame。以下示例假设列名唯一。

```python
# 沿用上节的成绩表
df['score']           # 取单列，返回 Series
df.score              # 需为合法标识符，且不能与已有属性同名
df[['name', 'score']] # 取多列，返回 DataFrame
df.head()             # 前 5 行
df.tail()             # 后 5 行
df.sample(2)          # 随机抽样 2 条，默认只取 1 条
```

### 5.3 常用方法

| 方法 | 作用 |
| --- | --- |
| `df.head()` / `df.tail()` | 查看前 / 后 n 行 |
| `df.isin([...])` / `df.isna()` | 判断元素是否在集合中 / 是否为缺失值 |
| `df['列'].sum()` / `.mean()` / `.max()` / `.min()` / `.median()` / `.mode()` / `.var()` / `.std()` / `.quantile()` | 对某一列做统计 |
| `df.describe()` | 描述信息（数值列的统计概览） |
| `df['列'].value_counts()` | 单列元素出现次数；全表先 `stack()` 再统计 |
| `df.drop_duplicates()` / `df.duplicated()` | 去重 / 查看是否重复 |
| `df.replace(...)` | 替换元素 |
| `df.cumsum()` | 累计和 |
| `df.sort_index(ascending=False)` | 按索引排序（`True` 升序，`False` 降序，默认升序） |
| `df.sort_values(by='列', ascending=...)` | 按值排序，可传多列列表做多条件排序 |
| `df.nlargest(n, columns=['列'])` / `df.nsmallest(n, columns=['列'])` | 返回最大 / 最小的 n 行 |

**试一试**　列名唯一时，df['分数'] 与 df[['分数']] 的结果维数相同吗？

<details class="kb-reveal">
<summary>查看解析</summary>

前者是 1 维 Series，后者是列数为 1 的 2 维 DataFrame。给要求二维输入的接口传单列数据时要留意。

</details>

---

## 第6章 数据分析实战

### 6.1 数据的导入与导出

```python
import pandas as pd
df = pd.read_csv('文件夹/文件名.csv')     # 读 CSV
df.to_csv('整理后.csv', index=False)      # 新文件名，省略行索引
df = pd.read_json('文件夹/文件名.json')   # 读 JSON
df = pd.read_excel('data.xlsx')          # 读 Excel（需要 openpyxl 库）
df.to_excel('整理后.xlsx', index=False)   # 另存，保留原表
```

```python
import json
with open('文件.json', encoding='utf-8') as f:
    data = json.load(f)                  # JSON 对象读成字典，数组读成列表
```

读取中文 CSV 时，按文件的实际编码指定 `encoding`，例如 `pd.read_csv("原表.csv", encoding="utf-8-sig")`。导出前检查目标路径，同名文件可能被覆盖。

### 6.2 缺失值与重复值

::: danger 易错点 · dropna / fillna 默认不改原表
`dropna()` 与 `fillna()` 默认返回新对象。要保留处理结果，可写 `df = df.dropna()`。也可直接调用 `df.dropna(inplace=True)`，此时返回 `None`，不要再赋给 `df`。
:::

删除空值前先确定哪些列必须有值。`df.dropna()` 默认会删除含任意缺失值的行；`df.dropna(subset=["分数"])` 只检查分数列。若缺失出现在[表连接](database.md#_6-2-多表连接-★★★)之后，先查键是否匹配，以免误删有效记录。

```python
df.isna()                      # 布尔表：每个格子是否为缺失值
df.isna().sum()                # 按列统计缺失个数
df.dropna()                    # 删掉含缺失的行（默认 axis=0）
df.dropna(subset=['列'])       # 只看指定列
df.fillna(0)                   # 缺失填 0；也可传字典按列分别填
df.drop_duplicates()           # 删除完全重复的行
df.duplicated()                # 返回布尔 Series：该行是否与前面某行重复
```

| 需求 | 写法 |
| --- | --- |
| 判断是否缺失 | `pd.isna(x)` / `df.isna()`（浮点 `NaN` 与任何数值包括自身的相等比较为 False；可空类型中的 `pd.NA` 则可传播为未知值） |
| 删缺失 | `df.dropna()` |
| 填缺失 | `df.fillna(value)` |
| 删重复 | `df.drop_duplicates()` |
| 查重复 | `df.duplicated()` |

::: danger 易错点 · NaN 不能用 == 判断
对浮点数，`np.nan == np.nan` 为 `False`，`np.nan != np.nan` 为 `True`。对 pandas 可空类型，`pd.NA == pd.NA` 仍为 `pd.NA`，直接转成布尔值会报错。

用 `s[s.isna()]` 选出缺失记录，也能识别 `None` 和 `NaT`。要删除缺失项用 `dropna()`，要填补用 `fillna()`。见 [pandas 缺失数据文档](https://pandas.pydata.org/pandas-docs/stable/user_guide/missing_data.html)。
:::

### 6.3 数据变形与表合并

```python
pd.concat([df1, df2])                 # 纵向拼接（行方向）
pd.merge(df1, df2, on='键')           # 按共同列做数据库连接
df1.join(df2, rsuffix='_右')             # 按索引连接，重名列加后缀
df.groupby('列')['值'].mean()          # 分组后聚合
df.pivot_table(index='行', columns='列', values='值', aggfunc='mean')  # 透视表
df.sort_values(by='列', ascending=False)  # 按值排序
```

| 方法 | 作用 |
| --- | --- |
| `pd.concat` | 沿轴拼接多个 DataFrame（默认按行堆叠） |
| `pd.merge` | 类似 SQL JOIN，按一个或多个键合并列 |
| `df.groupby` | 拆分—应用—合并，常接 `mean/sum/count/agg` |
| `df.pivot_table` | 生成透视表，可指定 `aggfunc` |
| `df.apply` | 对行或列应用函数 |
| `df.append` | 旧版追加行，pandas 2.0 起已移除，应改用 `pd.concat` |

同一组行键、列键对应多条记录时，`pivot` 无法直接重排，要先聚合。`df.pivot_table(index='行', columns='列', values='值', aggfunc='sum')` 也可写成 `df.groupby(['行','列'])['值'].sum().unstack('列')`，最后一步把“列”这一层索引移到表头。

> `pd.merge` 的 `how` 参数决定连接方式：`'inner'`（默认，只留两边都有的键）/ `'left'` / `'right'` / `'outer'`；两边键名不同时用 `left_on='列1', right_on='列2'`。

**合并后先查行数和金额。** 订单表允许一个客户多次下单，客户表中客户号应唯一。同一客户在两边都重复时，匹配组合可能使金额被重复累计。

```python
import pandas as pd

orders = pd.DataFrame({"id": [1, 1, 2], "amount": [20, 30, 40]})
clients = pd.DataFrame({"id": [1, 2], "city": ["杭州", "南京"]})
result = orders.merge(clients, on="id", how="left", validate="many_to_one")
assert len(result) == 3
assert result.groupby("city")["amount"].sum().to_dict() == {"杭州": 50, "南京": 40}
```

[validate 参数](https://pandas.pydata.org/docs/reference/api/pandas.DataFrame.merge.html)在上述 `many_to_one` 模式下检查右侧键的唯一性，不保证每笔订单都能匹配。还可设置 `indicator=True` 检查未匹配行。两侧空键在 pandas 中可能互相匹配，合并前要单独检查。

**合并后汇总为什么少了金额？** 左连接保留未匹配订单，但这些行的城市可能为空。`groupby("city")` 默认排除分组键缺失的行。用 `result.groupby("city", dropna=False)["amount"].sum()` 保留这一组，再核对合计金额与原订单表是否一致。

### 6.4 时间数据与分组聚合

```python
df['日期'] = pd.to_datetime(df['日期'], errors='raise')  # 字符串转时间类型；非法值报错
# 清洗场景可改 errors='coerce'，将非法值转为 NaT 后再处理
df['年'] = df['日期'].dt.year        # 通过 .dt 取年月日、星期等
df.set_index('日期')['销售额'].resample('ME').sum()  # 按月汇总销售额
df.groupby('类别')['销售额'].agg(['sum', 'mean', 'count'])
```

> `pd.to_numeric()` 是把字符串转数值，`pd.to_datetime()` 才是转时间，两者别混。

综合小例：分组汇总 → 合并目标 → 透视表。同一门店同一月份可能有多笔销售，因此先按月求和；`validate='many_to_one'` 检查目标表没有重复门店。

```python
import pandas as pd
sales = pd.DataFrame({
    '门店': ['A', 'A', 'A', 'B', 'B', 'B'],
    '月份': [1, 1, 2, 1, 2, 2],
    '销售额': [100, 150, 200, 80, 120, 220],
})
targets = pd.DataFrame({'门店': ['A', 'B'], '月目标': [300, 400]})
monthly = sales.groupby(['门店', '月份'], as_index=False)['销售额'].sum()
joined = monthly.merge(targets, on='门店', how='left', validate='many_to_one')
summary = joined.groupby('门店', as_index=False).agg(
    总销售额=('销售额', 'sum'), 总目标=('月目标', 'sum')
)
pivot = joined.pivot_table(
    index='门店', columns='月份', values='销售额', aggfunc='sum'
).reset_index()
report = summary.merge(pivot, on='门店')
report['完成率'] = report['总销售额'] / report['总目标']
print(report.to_csv(index=False, float_format='%.2f'), end='')
```

输出：

```text
门店,总销售额,总目标,1,2,完成率
A,450,600,250,200,0.75
B,420,800,80,340,0.53
```

上例按有销售记录的月份计目标；若需纳入无销售月份，应先补齐门店×月份组合，再合并目标。

**试一试**　左表同一个客户有 2 行订单，右表该客户有 3 行记录，按客户号做内连接会产生几行？

<details class="kb-reveal">
<summary>查看解析</summary>

2 × 3 = 6 行。若右表本应每个客户只有一行，需先核实重复原因，并用 `validate="many_to_one"` 检查约束。

</details>

---

## 第7章 matplotlib 与 seaborn 可视化

一张图和一排图，为什么访问坐标轴的方式不同？

### 7.1 基本绘图

如何读 `plt.boxplot(x)`？箱内横线默认表示中位数，箱体两端是第 1 和第 3 四分位数。箱高为两者之差 IQR。上下须延伸到距箱体相应边界不超过 1.5 倍 IQR 的最远观测值。须外的点值得检查，不能仅凭位置判为错误数据。

```python
import matplotlib.pyplot as plt
plt.rcParams['font.sans-serif'] = ['PingFang SC', 'SimHei', 'DejaVu Sans']  # 需已安装
plt.rcParams['axes.unicode_minus'] = False     # 让负号正常显示

x, y = [1, 2, 3], [5, 8, 6]
plt.plot(x, y, label='曲线')
plt.xlabel('横轴'); plt.ylabel('纵轴')
plt.title('标题'); plt.legend()
plt.savefig('fig.png', dpi=200)   # 保存为图片文件（建议放在 plt.show() 之前）
plt.show()
```

| 图形 | 写法 |
| --- | --- |
| 折线图 | `plt.plot(x, y)` |
| 散点图 | `plt.scatter(x, y)` |
| 柱状图 | `plt.bar(x, y)` |
| 直方图 | `plt.hist(data, bins=10)` |
| 饼图 | `plt.pie(sizes, labels=...)` |
| pandas 快捷绘图 | `df.plot()` / `df['列'].plot(kind='bar')` |

::: danger 易错点 · 中文显示为方框
选择电脑上已安装且包含中文字形的字体，如 macOS 的苹方或 Windows 的黑体。负号缺字时，可单独设置 `axes.unicode_minus=False`。
:::

### 7.2 子图、双轴与 seaborn

```python
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns

x, y, y2 = [1, 2, 3, 4], [5, 8, 6, 9], [50, 55, 53, 57]
df = pd.DataFrame({'sales': y, 'visits': y2})
fig, axes = plt.subplots(2, 2, figsize=(10, 8))
axes[0, 0].plot(x, y)
axes[0, 1].plot(x, y)

ax2 = axes[0, 1].twinx()      # 双 y 轴：共享 x 轴、右侧独立的 y 轴
ax2.plot(x, y2, color='red')

sns.histplot(data=df, x='sales', kde=True, ax=axes[1, 0])
sns.heatmap(df.corr(), annot=True, ax=axes[1, 1])
fig.tight_layout()
sns.pairplot(df)                   # 另开一张图，比较变量两两关系
plt.show()
```

**怎样取出子图？** 默认情况下，第二个返回值的形状随布局变化。

- `plt.subplots()` 返回单个 Figure 和一个 Axes，直接用 `ax.plot(...)`。
- 一行多列或一列多行返回一维 Axes 数组，用 `axes[i]`。
- 多行多列返回二维数组，用 `axes[i, j]`。

循环处理不同布局时，可指定 `squeeze=False`，统一使用二维下标。

`twinx()` 可以共用横轴、分别显示两个量纲的纵轴。seaborn 基于 Matplotlib，可直接用 DataFrame 列名绘图。

---

### 7.3 补充 · 正则提取、滚动计算、分箱与分组变换（★★）

| 场景 | 常用写法 | 要点 |
| --- | --- | --- |
| 正则提取 | `s.str.extract(r'(\d+)')`、`re.findall(r'...', text)` | 括号为捕获组；`*` 贪婪、加 `?` 非贪婪；`str.contains(..., regex=True)` 注意转义 |
| 文本替换 | `s.str.replace(r'\s+', '', regex=True)` | 对 Series 使用；显式写 `regex=True` 避免版本差异 |
| 分箱 | `pd.cut(s, bins=[0,18,35,60,100], labels=...)` | 默认右闭左开，第一组含最小值加 `include_lowest=True` |
| 等频分箱 | `pd.qcut(s, 4, labels=False)` | 按分位数切四等份；分位点重复时会报错可改秩次或 `duplicates='drop'` |
| 滚动窗口 | `s.rolling(7).mean()`、`.std()`、`.sum()` | 前 `window-1` 行为 NaN；`min_periods` 控制最少样本；先按时间排序 |
| 扩展窗口 | `s.expanding().mean()` | 从首行起累计；与滚动区别在于窗口不固定 |
| 重采样 | `s.resample('ME').sum()`（pandas 2.2+；旧版用 `'M'`） | 需时间类索引或指定时间列；`'QE'` 季度、`'YE'` 年 |
| 分组变换 | `df.groupby('k')['v'].transform('mean')` | 返回与原表等长，可直接 `df['v_mean']=...`；`agg` 是汇总、`apply` 更灵活 |
| 缺失填充 | `df['v'].ffill()` / `df['v'].bfill()` | 先按时间排序。前者用上一有效值，后者用下一有效值。预测时要避免用到未来数据 |
| 绘图中文 | `plt.rcParams['font.sans-serif']=['SimHei','Arial Unicode MS']`；`plt.rcParams['axes.unicode_minus']=False` | 解决中文方框与负号显示 |

**易错**：`rolling(7)` 按 7 条记录计算，`rolling("7D")` 按 7 天计算，后者要有时间索引或时间列。`transform` 对齐原表，`agg` 通常每组输出一行。

**试一试**　matplotlib 默认 squeeze=True，分别创建单图、一行两图和两行两图，怎样取得第一个坐标轴？

<details class="kb-reveal">
<summary>查看解析</summary>

依次是 `ax`、`ax[0]`、`ax[0, 0]`。若希望始终用二维下标，可在 subplots 中设 `squeeze=False`。

</details>

## 第8章 易错点汇总

| 易错点 | 正确做法 |
| --- | --- |
| NumPy 基本切片返回视图，整数数组或布尔数组索引读取时返回副本 | 要副本用 `a[1:4].copy()` |
| 单层列名唯一时，`df[['列']]` 返回 DataFrame，`df['列']` 返回 Series | 链式调用保持二维结构时用双括号 |
| `NaN == NaN` 为 False | 用 `pd.isna()` 判断 |
| `x == np.nan` 不适用于检测缺失；`pd.NA` 比较可返回未知 | 用 `pd.isna(x)` 判断 |
| `dropna` / `fillna` 默认不改原表 | 赋回变量或 `inplace=True` |
| `dropna` 是删除、`fillna` 是填充 | 别写反 |
| `drop_duplicates()` 删除、`duplicated()` 只查看 | 别写反 |
| `np.std` 是标准差、`np.var` 是方差、`np.mean` 是均值 | 都可用 `axis` 指定行列；`var/std` 默认 `ddof=0` |
| `pd.concat` 拼接、`pd.merge` 按键合并、`groupby` 分组 | 三者用途不同 |
| `df.append` 已移除（pandas 2.0 起） | 用 `pd.concat` |
| 普通数值的布尔转换：0 为 False、非 0 为 True（含浮点 NaN，但不是缺失检测） | `bool(2)` 为 True；`pd.NA` 不能直接转 bool |
| 广播要求对应维度相等或其一为 1 | 否则报 `ValueError` |

**试一试**　想更新所有负分，为什么不应先筛行、再对筛出的分数列赋值？

<details class="kb-reveal">
<summary>查看解析</summary>

链式赋值不能可靠更新原表。若业务规则确实要求负分改为 0，直接用 `df.loc[df['分数'] < 0, '分数'] = 0`。

</details>

---

## 第9章 知识点速查总结

### 9.1 numpy 速查

向量化为什么通常更快？对数值数组计算 `a + 1` 时，NumPy 在底层批量执行运算，省去 Python 逐个取值、相加的解释开销。

| 目的 | 写法 |
| --- | --- |
| 创建 | `np.array([1, 2])` / `np.arange(3)` / `np.zeros((3,3))` / `np.ones((3,3))` / `np.eye(3)` / `np.linspace(0, np.pi, 5)` |
| 形状 | `a.shape` / `a.reshape(-1)` / `a.T` |
| 统计 | `np.max` / `np.min` / `np.mean` / `np.std` / `np.sum`（可加 `axis`） |
| 运算 | `+ - * /` 逐元素计算。矩阵乘用 `@`，转置用 `.T` |
| 筛选 | `a[a > 4]` 布尔索引；`a[a > 4] = 0` 批量赋值 |
| 去重 / 唯一 | `np.unique(a)` |

### 9.2 pandas 速查

| 目的 | 写法 |
| --- | --- |
| 建对象 | `pd.Series([...])` / `pd.DataFrame({...})` |
| 看数据 | `head()` / `tail()` / `info()` / `describe()` / `shape` |
| 取列 | `df['列']`（Series）/ `df[['列']]`（DataFrame） |
| 按位置 / 标签 | `iloc[...]` / `loc[...]` |
| 缺失 | `isna()` / `dropna()` / `fillna()` |
| 重复 | `duplicated()` / `drop_duplicates()` |
| 排序 | `sort_values()` / `sort_index()` |
| 分组 | `df.groupby('列')['值'].mean()` 求各组均值 |
| 分组计数 | `df.groupby('班级')['分数'].agg(['size', 'count'])` 同时给出组内行数和非缺失分数个数 |
| 合并 | `pd.concat` / `pd.merge` / `join` |
| 透视 | `pivot_table` |
| 读写 | `read_csv` / `to_csv` / `read_json` / `read_excel` |
| 类型转换 | `pd.to_numeric()` / `pd.to_datetime()` |

### 9.3 一句话记忆

> NumPy 用多维数组批量计算，基本切片共享数据。pandas 按标签对齐，用 `loc` 选标签，`iloc` 选位置，`isna` 查缺失。

**试一试**　每个班既要统计记录行数，又要统计有效分数个数，怎样得到缺失数？能据此断定缺考吗？

<details class="kb-reveal">
<summary>查看解析</summary>

按班级分组，size 统计行数，分数列的 count 排除缺失。两者之差为缺失记录数，缺失原因还需核查原记录。

</details>

---

## 附录 Python 语言基础速查

### A.1 类型、运算符与字符串

**小数比较。** 用常见的二进制浮点数计算，`0.1 + 0.2 == 0.3` 返回 `False`。需要判断近似相等时，可用 `math.isclose(0.1 + 0.2, 0.3)`。比较接近零的量时，还要按数据精度设定绝对容差。

- 数值 `int` / `float` / `complex`：`7/2 → 3.5`（真除）、`7//2 → 3`（向下取整，-7//2 为 -4）、`7%2 → 1`（取余）、`2**10`（幂）
- `==` 比较值，`is` 比较是否同一对象；比较普通值用 `==`，判断 `None` 用 `is None`（CPython 常见实现缓存 -5~256，`is` 可能「碰巧」为真）
- `None`、`False`、数值零和空容器（如 `''`、`[]`、`()`、`{}`、`set()`）都判为假。自定义对象可用 `__bool__` 或 `__len__` 决定真值。
- 字符串**不可变**；切片规则同列表：`s[1:4]` 左闭右开、`s[::-1]` 反转
- 常用方法：`split` / `join` / `strip` / `replace` / `find` / `upper` / `lower`；格式化 `f'x={x:.2f}'`

### A.2 四种容器

| 容器 | 字面量 | 可变? | 特点与常用操作 |
| --- | --- | --- | --- |
| 列表 list | `[1, 2, 3]` | 可变 | `append` / `extend` / `insert` / `pop` / `remove` / `sort` / 切片 |
| 元组 tuple | `(1, 2)` | 不可变 | 所有元素均可哈希时才能作字典键，如 `(1, [])` 不行；单元素必须写 `(1,)` |
| 字典 dict | `{'a': 1}` | 可变 | `keys()` / `values()` / `items()`、`get(k, 默认)`，3.7 起保持插入序 |
| 集合 set | `{1, 2, 3}` | 可变 | 自动去重（空集合写 `set()`）；交并差 `&` `\|` `-` |

```python
lst, dic = [1, 2, 3], {'a': 1, 'b': 2}
[x * 2 for x in lst if x > 1]          # 列表推导式，得到 [4, 6]
{k: v * 2 for k, v in dic.items()}     # 字典推导式
```

- `b = a` 只是引用同一对象；浅拷贝 `a.copy()`，深拷贝 `copy.deepcopy(a)`

例如 `a = [[1], [2]]`，执行 `b = a.copy()` 后，`b is a` 为假，但 `b[0] is a[0]` 为真。执行 `b[0].append(3)` 会让 `a[0]` 变成 `[1, 3]`。再执行 `b[0] = []` 只替换外层列表中的引用，`a[0]` 仍是 `[1, 3]`。

### A.3 函数

```python
def f(a, b=1, *args, **kwargs):     # 默认参数、可变位置参数、可变关键字参数
    return a + b

g = lambda x: x + 1                 # 匿名函数，只能写单个表达式
```

- 默认参数在定义时求值一次。若在函数内修改默认列表，后续调用会看到上次留下的值。可用 `lst=None`，在函数内写 `if lst is None: lst = []`。
- 作用域 LEGB：局部 → 外层函数 → 全局 → 内置；函数内重绑定全局变量须先 `global 名`，重绑定外层函数变量用 `nonlocal 名`

### A.4 文件、异常、OOP 与生成器

```python
with open('a.txt', encoding='utf-8') as f:   # 退出 with 块自动 close
    data = f.read()                          # 也可 readlines() 或 for line in f

try: n = int(s)
except ValueError as e: print('转换失败:', e)   # else 无异常才执行；finally 在正常 Python 控制流离开时执行；raise 主动抛异常
```

```python
class Animal:
    pass

class Dog(Animal):                        # 括号里写父类即继承
    def __init__(self, name):             # 初始化方法，self 是已创建的实例
        super().__init__()                # 调用父类构造
        self.name = name
    def __str__(self):                    # 魔术方法：print(实例) 时的字符串形式
        return f'Dog({self.name})'

squares = (x * x for x in range(5))       # 生成器表达式，惰性求值，用 next() 逐个取
```

- 含 `yield` 的函数是生成器函数，每次 `next()` 执行到下一个 `yield` 处暂停并交出值
- 常见魔术方法：`__init__` `__str__` `__repr__` `__len__` `__getitem__` `__eq__`；`@property` 把方法变成属性访问
- 迭代器需实现 `__iter__` 与 `__next__`；`for` 循环本质是不断调用 `next()` 直到 `StopIteration`

**例题 · 再次遍历生成器**　下列三次调用分别得到什么？

```python
it = (n * n for n in range(3))
print(next(it))
print(list(it))
print(list(it))
```

<details class="kb-reveal">
<summary>查看解析</summary>

依次输出 `0`、`[1, 4]` 和 `[]`。第一次调用已消费 0，第二次从当前位置读到末尾。耗尽后直接调用 `next(it)` 会引发 `StopIteration`，而 `next(it, None)` 返回默认值。若需多次遍历，可重新创建生成器，或在首次消费前转成列表。

</details>

### A.5 环境与包管理

- 为当前解释器安装包：`python -m pip install numpy pandas matplotlib seaborn openpyxl`；用 `python -m pip --version` 确认 pip 与 Python 对应
- 导出依赖：`python -m pip freeze > requirements.txt`；还原：`python -m pip install -r requirements.txt`；生产环境建议另行锁定直接依赖版本
- 虚拟环境：`python -m venv .venv`；激活（Windows）`.venv\Scripts\activate`、（macOS/Linux）`source .venv/bin/activate`；`deactivate` 退出

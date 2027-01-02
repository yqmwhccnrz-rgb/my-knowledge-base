---
summary: "数据结构与算法 精要笔记，共 9 章：覆盖数据结构（线性表、栈与队列、串、数组与广义表、树与二叉树、图、查找、排序）与算法设计（分治、贪心、回溯、分支限界、动态规划）两大部分，并补充红黑树等自平衡结构。含关键算法 C、C++ 代码及伪代码、15 处工作示例、对比表、公式速查与 27 条易错点。"
---

# 数据结构笔记（C语言版）

::: info 笔记概要
- **所属课程**：数据结构与算法（计算机类 / 软件类专业核心基础课）。
- **核心内容**：数据结构＝逻辑结构 × 存储结构 × 运算。三大逻辑结构（线性／树形／图状）覆盖第 2–6 章，再叠加查找（第 7 章）与排序（第 8 章）两大主题；第 1 章给出数据、抽象数据类型（ADT）与算法复杂度的方法论；第 9 章系统梳理五大算法设计范式（分治／贪心／回溯／分支限界／动态规划），红黑树见第 7 章。
:::

> **代码约定**　带引用参数（如 `SqList &L`）、`new` 或 `delete` 的例子用 C++。第 2、3 章用 `using Status = bool;` 和 `constexpr bool OK = true, ERROR = false;`，元素类型用整数。图算法沿用教材的图、栈和队列操作，是伪代码。各章同名结构按本章定义使用。

> 范围参考[高教社 2027 年计算机学科专业基础考试大纲](https://xuanshu.hep.com.cn/front/h5Mobile/bookDetails?bookId=6aa97a0be119ac9729dd09ea)及[公开整理的考点目录](https://csgraduates.com/study_methods/outline/2027/)。章号沿用本笔记。

## 全书目录

| 章 | 主题 | 核心考点 |
| --- | --- | --- |
| 1 | 绪论（客观题） | 数据／数据结构／ADT 概念；算法 5 特性；时间／空间复杂度与 O 记号 |
| 2 | 线性表 | 顺序表与单链表（增删查）、循环／双向链表、有序表合并 |
| 3 | 栈和队列 | 顺序栈／链栈、递归与栈、循环队列（队满判据）、链队、应用（数制转换／表达式求值／括号匹配） |
| 4 | 串、数组和广义表 | 串的模式匹配（BF/KMP 含 next 手算）、数组压缩存储、广义表 |
| 5 | 树和二叉树 | 二叉树 5 性质、遍历与恢复、线索化、哈夫曼树（含构造代码与 WPL 例题） |
| 6 | 图 | 邻接矩阵／邻接表、DFS/BFS（含代码）、最小生成树、最短路径、拓扑排序、关键路径 |
| 7 | 查找 | 折半／BST（含增删代码）／AVL／红黑树／B-树／B+树／散列表（含代码与 ASL 表） |
| 8 | 排序 | 插／交／选／并／基 5 类排序（含 7 段完整代码）、内外部排序、复杂度与稳定性 |
| 9 | 算法设计与分析 | 分治（主定理）、贪心（选择性质）、回溯、分支限界、动态规划 |

---

## 第 1 章 绪论

### 1.1 数据结构的研究内容（★）
程序＝算法＋数据结构（Wirth）。数据结构研究"数据的逻辑结构、存储结构以及在其上定义的运算"，它介于数学、计算机硬件与软件之间，是核心基础课。

### 1.2 基本概念和术语（★★）

| 术语 | 含义 |
| --- | --- |
| 数据 Data | 能被计算机处理的一切符号的总称 |
| 数据元素 | 数据的基本单位，作为一个整体处理（又称元素、记录、结点） |
| 数据项 | 不可分割的最小单位（如学号、姓名） |
| 数据对象 | 性质相同的数据元素集合（数据的子集） |
| 数据结构 | 相互之间存在一种或多种特定关系的数据元素集合 |

数据结构包含**逻辑结构**与**存储结构**两个层次：

- 逻辑结构（与存储无关，是数学模型）：① 集合 ② 线性结构 ③ 树形结构 ④ 图状／网状结构。
- 存储结构（物理结构）：① 顺序存储 ② 链式存储 ③ 索引存储 ④ 散列存储。

::: tip 逻辑结构 vs 存储结构
逻辑结构回答"数据之间是什么关系"，存储结构回答"这些关系在计算机里怎么放"。同一种逻辑结构（如线性表）可以有顺序、链式等多种存储结构。
:::

### 1.3 抽象数据类型 ADT（★★）
ADT ＝ 数据对象 ＋ 数据关系 ＋ 基本操作集。定义时只规定"做什么"（接口），不规定"怎么做"（实现），实现依赖于具体存储结构。

以栈为例，压栈、弹栈和查看栈顶属于接口。用数组还是链表存放元素属于实现，不改变后进先出的规则。

### 1.4 算法和算法分析（★★★）
算法是解决某类问题的有限长操作序列，具备五大特性：有穷性、确定性、可行性、输入（0 个或多个）、输出（1 个或多个）。

评价标准：正确性、可读性、健壮性、高效性（时间 ＋ 空间）。

**时间复杂度**：用 O 记号描述渐近时间复杂度 $T(n)=O(f(n))$，表示随问题规模 $n$ 增大，执行时间的增长率与 $f(n)$ 相同。计算步骤：找基本语句 → 算其频度 $f(n)$ → 取数量级 $O(f(n))$。多项式取最高次幂、忽略系数（定理 1.1）。

常见数量级（由快到慢）：$O(1)$ → $O(\log n)$ → $O(n)$ → $O(n\log n)$ → $O(n^{2})$ → $O(n^{3})$ → $O(2^{n})$。指数阶 $O(2ⁿ)$ 效率极低，n 稍大即不可用，应优选多项式阶。

最好／最坏／平均时间复杂度：除特别说明，本笔记与教材讨论的均为**最坏情况**时间复杂度（执行时间上界）。

**空间复杂度** $S(n)=O(f(n))$。若辅助空间与输入规模无关（为常数），称算法**原地工作**，辅助空间 $O(1)$。

::: danger 易错 · 复杂度
- 复杂度看的是"增长率"，不是具体步数；常量再大也是 $O(1)$（如固定 10000 次循环仍是 $O(1)$）。
- $O(\log n)$ 中的 log 默认以 2 为底（对数阶循环常见写法 `i = i * 2`，频度 ≈ $\log_{2}n$）。
- 嵌套循环复杂度由**最深层基本语句**的频度决定，不是简单相乘各层上限（注意 `for j=1..i` 这类依赖外层变量的循环不能简单相乘：双层 `for i, for j=1..i` 实际为 $O(n^{2})$，再嵌一层 `for k=1..j` 才是 $O(n^{3})$）。
- 递归算法总时间为各层工作量之和；各层工作量同阶时才可简化为递归深度乘每层工作量：二分型递归 `fib(n)=fib(n-1)+fib(n-2)` 结点数每层翻倍 → $O(2^{n})$（应改记忆化）；$T(n)=2T\left(\dfrac{n}{2}\right)+O(n)$（归并式）→ $O(n \log n)$；汉诺塔需移动 $2^{n}- 1$ 次。

**工作示例**：下面这段代码的复杂度是 $O(n^{2})$ 还是 $O(n^{3})$？
```c
for (i = 1; i <= n; i++)
    for (j = 1; j <= i; j++)
        x++;
```
基本语句 `x++` 的执行次数为 $1+2+\cdots+n=n(n+1)/2$。加一层从 1 循环到 j 的内循环后，次数变为 $n(n+1)(n+2)/6$，增长到立方阶。
:::

> **跨科提示**：复杂度忽略常数，但 [组成原理](/notes/coa.html) 的 Cache/流水线会改变常数；Java 集合与数据库索引选型须同时看渐近阶和实际 I/O，见 [Java](/notes/java.html)、[数据库](/notes/database.html)。

**试一试**　内层循环依次运行 1、2、…、n 次，执行总数与两层各跑 n 次相同吗？

<details class="kb-reveal">
<summary>查看解析</summary>

前者共 $n(n+1)/2$ 次，后者共 $n^2$ 次。两者同为平方阶，次数之比趋近于 1/2。

</details>

---

## 第 2 章 线性表

### 2.1 定义与特点（★★）
线性表是 n 个数据元素的有限序列，元素间是**一对一**的线性关系（除首元无前驱、末元无后继外，其余各有唯一前驱与后继）。

相同的值可以出现在不同位置。例如序列 2、5、2 有三个元素，末尾的 2 和开头的 2 不是同一个位置。空表长度为 0。

### 2.2 顺序存储——顺序表（★★★）
用一组地址连续的存储单元依次存放。第 i 个元素地址：$LOC(a_{i})= LOC(a_{1})+(i- 1) \times L$（L 为元素字节数）。
- **插入**：n+1 个等概率位置（含表尾）的移动次数为 n 到 0，故 $E=(n+(n-1)+\cdots+0)/(n+1)=n/2$，时间复杂度 $O(n)$。
- **删除**：n 个等概率位置的移动次数为 n−1 到 0，故平均 $(n-1)/2$ 个元素，时间复杂度 $O(n)$。
- 随机存取 $O(1)$；但插入／删除需大量移动，且需预先分配空间（溢出或浪费）。

关键算法（顺序表取值、插入、删除）：
```cpp
using ElemType = int;
struct SqList { ElemType *elem; int length, capacity; };
// 例如 int buf[10]; SqList L{buf, 0, 10};

// 取值：O(1)
Status GetElem(SqList L, int i, ElemType &e) {
    if (i < 1 || i > L.length) return ERROR;  // 位置合法性
    e = L.elem[i - 1];                         // 第 i 个存于 elem[i-1]
    return OK;
}

// 按值查找：O(n)，等概率查找成功 ASL ≈ (n+1)/2
int LocateElem(SqList L, ElemType e) {
    for (int i = 0; i < L.length; i++)
        if (L.elem[i] == e) return i + 1;       // 查找成功返回序号
    return 0;                                   // 失败返回 0
}

// 插入：平均移动 n/2，O(n)
Status ListInsert(SqList &L, int i, ElemType e) {
    if (i < 1 || i > L.length + 1) return ERROR; // 合法范围 1..L.length+1
    if (L.length == L.capacity) return ERROR;        // 已满
    for (int j = L.length - 1; j >= i - 1; j--)
        L.elem[j + 1] = L.elem[j];               // 后移
    L.elem[i - 1] = e;
    ++L.length;
    return OK;
}

// 删除：平均移动 (n-1)/2，O(n)
Status ListDelete(SqList &L, int i) {
    if (i < 1 || i > L.length) return ERROR;
    for (int j = i; j <= L.length - 1; j++)
        L.elem[j - 1] = L.elem[j];               // 前移
    --L.length;
    return OK;
}
```

<div class="study-case">

**例题 · 顺序表插入**

在长度为 8 的表中第 5 个位置插入 25，需移动多少元素？

<details class="kb-reveal">
<summary>查看解析</summary>

移动 4 个元素。把第 5～8 个元素依次后移一位，再将 25 放入第 5 位，表长变为 9。当 `i = n+1`（表尾插入）时无需移动，所以最坏情况是 `i=1`（移 n 个），最好情况是 `i=n+1`（移 0 个），各插入位置等可能时，**平均移动 n/2**。

</details>

</div>

### 2.3 链式存储——单链表（★★★）

要在 A 和 B 之间插入 X，先让 X 指向 B，再让 A 指向 X。若先改 A 的指针，又没有保存 B 的地址，后半段链表就找不到了。
结点 ＝ 数据域 ＋ 指针域。引入**头结点**（位于首元结点之前，其指针指向首元）可统一空表与非空表的处理。
- **头指针**始终指向链表第一个结点（有头结点时即指向头结点）；**首元结点**是第一个数据结点。
- 按值查找 $O(n)$；插入／删除**只需修改指针、不移动元素**，但需先定位前驱 $O(n)$。

<figure class="note-figure"><svg viewBox="0 0 360 106" role="img" aria-label="链表插入分两步，先让 X 指向 B，再改 A 的后继"><path d="M57 51V18H303V51" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 4"/><text x="180" y="14" fill="currentColor" text-anchor="middle">原连接</text><text x="57" y="70" fill="currentColor" text-anchor="middle">A</text><text x="180" y="70" fill="currentColor" text-anchor="middle">X</text><text x="303" y="70" fill="currentColor" text-anchor="middle">B</text><path d="M72 65h90l-7 -6m7 6l-7 6 M195 65h90l-7 -6m7 6l-7 6" fill="none" stroke="var(--kb-ink)" stroke-width="2"/><text x="117" y="93" fill="currentColor" text-anchor="middle">② 改 A 的后继</text><text x="240" y="93" fill="currentColor" text-anchor="middle">① 保存后继</text></svg></figure>

关键算法（单链表取/查/插/删/建表）：
```cpp
#include <iostream>
struct LNode { ElemType data; LNode *next; };
using LinkList = LNode*;
// L 带头结点，位置从 1 开始。两种建表方法均假设输入有 n 个有效整数。
LNode *GetElem(LinkList L, int i) {
    if (i < 1) return nullptr;
    LNode *p = L->next;
    while (p && --i > 0) p = p->next;
    return p;
}

// 按值查找：O(n)
LNode *LocateElem(LinkList L, ElemType e) {
    LNode *p = L->next;
    while (p && p->data != e) p = p->next;
    return p;   // 成功返回结点地址，失败返回 NULL
}

// 在第 i 个位置插入 e：O(n)（找前驱占主导）
Status ListInsert(LinkList &L, int i, ElemType e) {
    if (i < 1) return ERROR;
    LNode *p = L;
    int j = 0;
    while (p && j < i - 1) { p = p->next; ++j; }  // 找第 i-1 个结点
    if (!p || j > i - 1) return ERROR;             // i>n+1 或 i<1
    LNode *s = new LNode; s->data = e;
    s->next = p->next; p->next = s;                // 先接后继，再改前驱
    return OK;
}

// 删除第 i 个结点：O(n)
Status ListDelete(LinkList &L, int i) {
    if (i < 1) return ERROR;
    LNode *p = L;
    int j = 0;
    while (p->next && j < i - 1) { p = p->next; ++j; }
    if (!(p->next) || j > i - 1) return ERROR;
    LNode *q = p->next; p->next = q->next;                // 跳过并释放
    delete q;
    return OK;
}

// 前插法建表（逆位序输入）：O(n)
void CreateList_H(LinkList &L, int n) {
    L = new LNode; L->next = NULL;
    for (int i = 0; i < n; i++) {
        LNode *p = new LNode; std::cin >> p->data;
        p->next = L->next; L->next = p;            // 头插
    }
}

// 后插法建表（正位序输入）：O(n)
void CreateList_R(LinkList &L, int n) {
    L = new LNode; L->next = NULL; LNode *r = L;
    for (int i = 0; i < n; i++) {
        LNode *p = new LNode; std::cin >> p->data; p->next = NULL;
        r->next = p; r = p;                        // 尾插
    }
}
```

::: danger 易错 · 指针修改顺序（单链表插入）
在 p 之后插入 s，必须 **先** `s->next = p->next;` **后** `p->next = s;`。若颠倒会丢失 p 的后继链。删除 p 的后继 q：`p->next = q->next;` 后再 `free/delete q`。
:::

**算法题 · 原地删除带头结点单链表中所有值为 x 的结点**

让 p 始终指向待检查结点的前驱。删掉一个结点后，下一项也可能等于 x，所以 p 暂时不动。假设结点由 `malloc` 分配，已包含 `<stdlib.h>`。

```c
struct Node { int data; struct Node *next; };

void remove_all(struct Node *head, int x) {
    struct Node *p = head;
    while (p->next != NULL) {
        struct Node *q = p->next;
        if (q->data == x) {
            p->next = q->next;
            free(q);
        } else {
            p = q;
        }
    }
}
```

用空表、全为 x、连续两个 x 和末尾为 x 四种情况检查。每个数据结点只访问一次，时间为 $O(n)$，额外空间为 $O(1)$。

### 2.4 单链表与顺序表比较

| 比较项 | 顺序表 | 单链表 |
| --- | --- | --- |
| 存取 | 随机 $O(1)$ | 顺序 $O(n)$ |
| 插入／删除 | $O(n)$（移动） | 找前驱 $O(n)$ ＋ 改链 $O(1)$ |
| 空间 | 预分配、可能浪费／溢出 | 动态、每结点多指针域 |
| 适用 | 频繁查、表长稳定 | 频繁增删、表长变化大 |

### 2.5 其他链表（★★）
- **带头结点的单循环链表**：尾结点始终指回头结点。判空看 `head->next == head`。若空表时尾指针也指向头结点，可用 `rear == head`。
- **双向链表**可以沿 `prior` 找前驱，也可以沿 `next` 找后继。以下假设结点两侧都有邻居或哨兵。
  - 在 `p` 前插入 `s`，先让新结点指向两侧，再让两侧指回它，共改 4 个链接。
  - 删除 `p`，让前驱和后继直接相连，共改 2 个邻居链接，再释放 `p`。若是无哨兵的首尾结点，还要单独处理边界。
  ```cpp
  // 双链表插入（在 p 前）：注意 4 步指针修改顺序
  Status ListInsert_DuL(DuLinkList &L, int i, ElemType e) {
      if (!(p = GetElem_DuL(L, i))) return ERROR;   // p 指向第 i 个
      s = new DuLNode; s->data = e;
      s->prior = p->prior; s->next = p;
      p->prior->next = s; p->prior = s;             // 先接前驱侧，再接 p
      return OK;
  }
  ```
- **静态链表**：用数组描述链式结构，分量含 `data` 与 `cur`（游标，存后继结点在数组中的下标）；插入／删除仍只改游标、不移动元素，但**失去随机存取**，需管理头结点与备用（空闲）链表，适合不支持指针的语言环境。

### 2.6 有序表合并（★★★）
将两个**有序**顺序表合并为一个有序表（归并，$O(n+m)$）；以及一元多项式相加（链表按指数有序）。

```cpp
// LC 是独立的空输出表。用完后由调用者执行 delete[] LC.elem。
// 有序顺序表归并：O(n+m)，新表空间 O(n+m)
void MergeList_Sq(SqList LA, SqList LB, SqList &LC) {
    LC.length = LA.length + LB.length;
    LC.capacity = LC.length;
    LC.elem = new ElemType[LC.capacity];
    int i = 0, j = 0, k = 0;
    while (i < LA.length && j < LB.length) {
        if (LA.elem[i] <= LB.elem[j]) LC.elem[k++] = LA.elem[i++];
        else LC.elem[k++] = LB.elem[j++];
    }
    while (i < LA.length) LC.elem[k++] = LA.elem[i++];
    while (j < LB.length) LC.elem[k++] = LB.elem[j++];
}
```

::: tip 顺序表合并
归并两个有序表时，谁小先取谁，指针各推进；时间 $O(n+m)$、空间 $O(n+m)$（新表）。这是后面"归并排序"的微观版本。
:::

**试一试**　已知单链表结点 p，要在它后面插入新结点 s，先改哪个指针？

<details class="kb-reveal">
<summary>查看解析</summary>

先用 `s->next = p->next` 接住原后继，再执行 `p->next = s`。次序颠倒会让 s 指向自身。

</details>

---

## 第 3 章 栈和队列

### 3.1 定义和特点（★★★）
- **栈 Stack**：只允许在一端（栈顶）插入删除的线性表，**LIFO**（后进先出）。
- **队列 Queue**：只允许在一端（队尾）插入、另一端（队头）删除，**FIFO**（先进先出）。

### 3.2 栈的表示与实现（★★★）
<!-- demo:containers -->

- 顺序栈：本实现 `top` 指向栈顶元素的后一位置（下一次入栈的位置）；判空 `top==base`，上溢 `top-base==stacksize`。
- 链栈：链表头作栈顶，无栈满问题。
- **共享栈**：两个栈底分别在数组两端，向中间增长，提高空间利用率。

**关键算法（顺序栈、链栈）**：
```cpp
using SElemType = int;
struct SqStack { SElemType *base, *top; int stacksize; };
struct StackNode { SElemType data; StackNode *next; };
using LinkStack = StackNode*;
// 空顺序栈的 top 和 base 同指已分配的数组首元素，空链栈为 nullptr。
// 顺序栈入栈/出栈
Status Push(SqStack &S, SElemType e) {
    if (S.top - S.base == S.stacksize) return ERROR;  // 栈满
    *S.top++ = e;
    return OK;
}
Status Pop(SqStack &S, SElemType &e) {
    if (S.top == S.base) return ERROR;                // 栈空
    e = *--S.top;
    return OK;
}

// 链栈入栈（链表头为栈顶，无需判满）
Status Push(LinkStack &S, SElemType e) {
    StackNode *p = new StackNode; p->data = e;
    p->next = S; S = p;                               // 头插即入栈
    return OK;
}
```

### 3.3 栈与递归（★★★）
递归本质是利用**系统栈**（递归工作栈）保存每层调用的返回地址、局部变量等。可借助栈将递归改写为非递归（阶乘、斐波那契、汉诺塔）。
- 递归深度决定同时保留的栈帧数。改用显式栈也要占空间。朴素递归求斐波那契数慢，主要因为重复计算，可用记忆化或迭代消除。

### 3.4 队列的表示与实现（★★★）
- **循环队列（顺序）**：克服"假溢出"。约定：队空 `front==rear`；队满 `(rear+1)%MAX == front`；元素个数 `(rear - front + MAX) % MAX`。常牺牲一个单元区分空满，或用 `tag`／计数字段。
- **链队**：队头指针 `front`、队尾指针 `rear`；入队改 `rear`，出队改 `front->next`；判空 `front==rear`。

**关键算法（循环队列、链队）**：
```cpp
using QElemType = int;
constexpr int MAXQSIZE = 10;
struct SqQueue { QElemType base[MAXQSIZE]; int front = 0, rear = 0; };
struct QNode { QElemType data; QNode *next; };
struct LinkQueue { QNode *front, *rear; };  // 初始同指一个头结点
// 循环队列入队/出队：O(1)
Status EnQueue(SqQueue &Q, QElemType e) {
    if ((Q.rear + 1) % MAXQSIZE == Q.front) return ERROR; // 队满（牺牲一单元）
    Q.base[Q.rear] = e;
    Q.rear = (Q.rear + 1) % MAXQSIZE;
    return OK;
}
Status DeQueue(SqQueue &Q, QElemType &e) {
    if (Q.front == Q.rear) return ERROR;                  // 队空
    e = Q.base[Q.front];
    Q.front = (Q.front + 1) % MAXQSIZE;
    return OK;
}

// 链队出队：注意删最后一个元素时要重置 rear 指向头结点
Status DeQueue(LinkQueue &Q, QElemType &e) {
    if (Q.front == Q.rear) return ERROR;
    auto p = Q.front->next; e = p->data;
    Q.front->next = p->next;
    if (Q.rear == p) Q.rear = Q.front;     // 最后一个元素被删，rear 回指头结点
    delete p;
    return OK;
}
```

::: danger 易错 · 循环队列
- 循环队列"队满"不能用 `rear==front` 判（与队空冲突），必须牺牲一个单元或用 `tag`／计数。
- `rear` 通常指向"队尾元素的下一个空位"（常用约定），不是队尾元素本身；下标运算务必 `%MAX`。
- 带头结点的链队删除最后一个数据结点时，将 `rear` 指回 `front` 所指头结点；无头结点实现则将 `front` 与 `rear` 同时置为 NULL。
:::

> **跨科提示**：FIFO 是 [操作系统](/notes/os.html) 就绪/阻塞队列与 [Java](/notes/java.html) `BlockingQueue` 的基础模型；实际实现还需原子入队、容量上限与阻塞唤醒。

### 3.5 应用（★★★）
- 栈：数制转换、括号匹配、表达式求值（中缀→后缀，用栈算后缀）、函数调用／递归、迷宫、回溯（八皇后）。
- 队列：层序遍历、缓冲区、BFS、操作系统作业调度。

<div class="study-case">

**例题 · 数制转换（十进制 → 八进制）**

用栈把十进制 100 转换为八进制。

<details class="kb-reveal">
<summary>查看解析</summary>

每次将除以 8 的余数压栈，商取整数部分，直到商为零。

| 被除数 | 商 | 余数 |
| ---: | ---: | ---: |
| 100 | 12 | 4 |
| 12 | 1 | 4 |
| 1 | 0 | 1 |

逆序弹栈，得到 $144_8$。

</details>

</div>

::: tip 补充考点 · 合法出栈序列的个数（卡特兰数）
n 个元素按 $1,2, \cdots,n$ 依次入栈，可能的**合法出栈序列数** = 卡特兰数 $\binom{2n}{n}/(n+1)$：$n=1 \to 1$、$n=2 \to 2$、$n=3 \to 5$、$n=4 \to 14$、$n=5 \to 42$。判断某序列是否合法：模拟入栈出栈过程，或检查是否存在"大小中"型禁式（对任意 i<j<k，输出中不能出现 $p_j < p_k < p_i$）。这是选择题高频考点。
:::

**试一试**　循环队列数组长度为 8，留一格判满。队头下标 6，下一次入队位置为 2，已有几个元素？

<details class="kb-reveal">
<summary>查看解析</summary>

有 4 个，依次在 6、7、0、1。长度按 (2 − 6 + 8) mod 8 计算，容量为 7。

</details>

---

## 第 4 章 串、数组和广义表

### 4.1 串的定义与存储（★★）

串是字符的有限序列，长度按字符个数计算。空串 `""` 长度为 0，只有一个空格的串 `" "` 长度为 1。

**子串必须连续。** 在 `"abcde"` 中，`"bcd"` 是从第 2 位开始的子串，`"bde"` 跳过了字符，只是子序列。模式匹配要找的是子串。

定长顺序存储要预留容量，堆分配可以按需申请空间，块链存储用指针连接各块。常见操作有赋值、比较、连接、求子串和定位。

### 4.2 串的模式匹配（★★★）
- **BF（朴素）算法**：逐字符回溯，最坏 $O(n \times m)$（n 主串长、m 模式串长）。
- **KMP 算法**：利用**失配函数 next**（或优化 `nextval`）避免主串指针回退，时间 **$O(n+m)$**。

下面用单字节字符演示。主串 S 和模式串 T 的位置从 1 开始，`pos` 允许取 1 到 `S.length+1`。匹配成功返回首次匹配的起点，失败返回 0，空模式串返回 `pos`。

```cpp
#include <string>

struct SString {
    const std::string text;
    const int length;
    explicit SString(const std::string &s)
        : text(s), length(static_cast<int>(s.size())) {}
    char operator[](int i) const { return text[i - 1]; }
};

// BF 朴素匹配：最坏 O(n*m)
int Index_BF(const SString &S, const SString &T, int pos) {
    int i = pos, j = 1;
    while (i <= S.length && j <= T.length) {
        if (S[i] == T[j]) { ++i; ++j; }       // 继续比对
        else { i = i - j + 2; j = 1; }          // 回溯重来
    }
    if (j > T.length) return i - T.length;      // 成功
    else return 0;
}

// KMP 匹配：O(n+m)，主串指针 i 不回溯
int Index_KMP(const SString &S, const SString &T, int pos, const int next[]) {
    int i = pos, j = 1;
    while (i <= S.length && j <= T.length) {
        if (j == 0 || S[i] == T[j]) { ++i; ++j; }
        else j = next[j];                        // 模式串右滑
    }
    if (j > T.length) return i - T.length;
    else return 0;
}

// 求 next 数组：O(m)
void get_next(const SString &T, int next[]) {
    if (T.length == 0) return;
    int i = 1, j = 0; next[1] = 0;
    while (i < T.length) {                      // 与上面统一使用 length 字段
        if (j == 0 || T[i] == T[j]) { ++i; ++j; next[i] = j; }
        else j = next[j];
    }
}
```

调用时先为模式串计算 `next`。下标 0 不存字符，所以长度为 3 的模式串需要 4 个数组位置。

```cpp
int main() {
    SString S("ababc"), T("abc");
    int next[4];
    get_next(T, next);
    int a = Index_BF(S, T, 1);
    int b = Index_KMP(S, T, 1, next);
    return (a == 3 && b == 3) ? 0 : 1;
}
```

前两个字符匹配后，主串第 3 位的 `a` 与模式串第 3 位的 `c` 失配。此时 `next[3]=1`，KMP 用主串当前的 `a` 重新匹配模式串首字符，最终从第 3 位找到 `abc`。

- `next[j]`（下标从 1 开始，j > 1）＝ 模式串中第 j 个字符前（不含 j）的真前缀与真后缀最长的相同长度 ＋ 1（即"最长相等前后缀长度 ＋ 1"）。
- `nextval`：若 `T[j] == T[next[j]]`，则 `nextval[j] = nextval[next[j]]`，否则 `nextval[j] = next[j]`；约定 `nextval[1] = 0`。

::: tip KMP 核心
KMP 的精髓是"模式串自己跟自己比"，预先算出每个位置失配后该跳到哪。手算 next：对每个 j，找 $p_{1} \cdots p_{j-1}$ 的最长相等前后缀长度 k，则 `next[j]=k+1`（`next[1]=0`）。
:::

::: danger 易错 · next 手算（例题）
求模式 `ababaabab` 的 next 与 nextval（下标从 1 起）：

| j | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 字符 | a | b | a | b | a | a | b | a | b |
| next | 0 | 1 | 1 | 2 | 3 | 4 | 2 | 3 | 4 |
| nextval | 0 | 1 | 0 | 1 | 0 | 4 | 1 | 0 | 1 |

手算要点：j=5 时看 $p_{1} \cdots p_{4}$ `abab`，最长相等前后缀 `ab`（长 2）→ next[5]=2+1=3；j=6 时看 `ababa`，最长相等前后缀 `aba`（长 3）→ next[6]=4。务必是"真"前后缀（不含自身）。
:::

### 4.3 数组（★★★）
数组是下标→存储地址的映射，维度固定、随机存取。
- **行优先／列优先**存储：以二维数组 `a[m][n]` 为例，**下标 i/j 均从 0 起**时，行优先 $LOC(i,j)=base+(i \times n+j)L$，列优先 $LOC(i,j)=base+(j \times m+i)L$；若下标从 1 起，则分别换成 $(i-1) \times n+(j-1)$ 与 $(j-1) \times m+(i-1)$。务必分清两种顺序！
- **特殊矩阵压缩**：
  - 对称矩阵：只存下三角（或上三角）。本笔记此公式默认行优先、矩阵下标 i/j 与压缩数组 k 均从 1 起：$i \ge j$ 时 $k= \dfrac{i(i- 1)}{2}+ j$（否则交换 i、j）。若矩阵下标 i/j 与 k 均从 0 起，则 $0 \le j \le i < n$ 时 $k= \dfrac{i(i+ 1)}{2}+ j$。
  - 三角矩阵：类似，再加常数偏移。上三角矩阵（行优先、下标 1 起）i≤j 时 $k= \dfrac{(i- 1)(2n-i+2)}{2}+(j-i+1)$，下三角常数 c 存于数组最后一个单元。
  - **三对角（对角）矩阵**：仅 $|i-j| \le 1$ 处非零，共 $3n- 2$ 个元素；行优先压缩、k 从 0 起时 $k= 2i+j- 3$（i、j 从 1 起）。
  - **稀疏矩阵**：三元组表 `(i, j, v)` 或十字链表（行／列指针交叉）。

### 4.4 广义表（★★）
广义表是线性表的推广，元素可为原子或子表，可递归、可共享（如 `A=(a,(b,c),())`）。存储用头尾链表或扩展线性链表。`GetHead` / `GetTail` 是基本操作：如 `GetHead((a,b,c))=a`，`GetTail((a,b,c))=(b,c)`。
广义表**长度** ＝ 最上层元素个数；**深度** ＝ 最大嵌套层数 ＋ 1（原子深度 0、空表深度 1），如 `A=(a,(b,c))` 长度 2、深度 2。

::: danger 易错 · 矩阵压缩与 KMP
- 行优先 vs 列优先地址公式不同，考试常考互换；下标从 1 还是 0 起要确认。
- next 数组手算最易错：是"真"前后缀（不含自身）；`next[1]=0`，失配后模式串从第 `next[j]` 位（从 1 计）继续。
:::

**试一试**　按行存储的 3 行 5 列数组，下标从 0 起，每项 4 字节。元素 [2][1] 离首地址多远？

<details class="kb-reveal">
<summary>查看解析</summary>

下标从 0 开始，第一维的 2 表示跳过两整行，每行 5 项。再跳过当前行的 1 项，共跳过 $2\times5+1=11$ 项。每项 4 字节，偏移量为 $11\times4=44$ 字节。

</details>

---

## 第 5 章 树和二叉树

### 5.1 树（★★）
树是 n 个结点的有限集，空或满足：有且仅有一个根；其余分为 m 个互不相交的子树。术语：度、叶子／分支结点、孩子／双亲／兄弟、层次、深度（高度）、森林（m 棵互不相交的树）。

结点的度是它的孩子数，度为 0 的是叶子。按根为第 1 层的约定，树的高度是最大层号。非空树有 n 个结点就有 n−1 条边。

### 5.2 二叉树（★★★）
二叉树每个结点至多两棵子树（左右有序，可为空）。
**五大性质**：
1. 第 i 层最多 $2^{i- 1}$ 个结点（i≥1）。
2. 深度为 k 的二叉树最多 $2^{k}- 1$ 个结点。
3. 非空二叉树中，叶子数 $n_0=n_2+1$，其中 $n_2$ 是有两个孩子的结点数。因为除根外每个结点连一条父边，边数既等于结点总数减 1，也等于所有结点的孩子数之和。
4. 完全二叉树按层序从 1 编号。除根外，结点 i 的双亲编号为 `⌊i/2⌋`。左、右孩子编号分别为 `2i`、`2i+1`，超过 n 就没有该孩子。
5. 有 n 个结点的完全二叉树深度为 $⌊\log_{2}n⌋+ 1$。

- **满二叉树**：每层都满；**完全二叉树**：除最后一层，其余满且最后一层左连续。

### 5.3 存储结构（★★）
- 顺序存储最适合完全二叉树。普通二叉树也能按相同编号存，但要为缺失结点留空。例如只有右孩子的三层链会占用位置 1、3、7。
- 链式：二叉链表（`data + lchild + rchild`）最常用；三叉链表（增 `parent`）便于找双亲。

### 5.4 遍历（★★★）
- 先序（根左右）、中序（左根右）、后序（左右根）：递归定义；层序（队列，自顶向下、同层从左到右）。
- 普通二叉树的结点标识互异时，**中序加先序或后序**可以唯一还原。先序加后序通常不够。例如根 A 只有一个孩子 B，无论 B 在左还是右，先序都是 AB，后序都是 BA。
- 中序遍历二叉排序树得到有序序列。

<!-- demo:traversal -->

**关键算法（递归遍历、非递归中序）**：
```c
// 遍历伪代码，栈保存结点指针，cout 输出当前结点的值。
// 递归中序遍历（改 cout 位置即得先序/后序）
void InorderTraverse(BiTree T) {
    if (T) {
        InorderTraverse(T->lchild);  // 左
        cout << T->data;             // 根（先序把此句放最前，后序放最后）
        InorderTraverse(T->rchild);  // 右
    }
}

// 非递归中序（用栈模拟递归工作栈）
void InorderIterative(BiTree T) {
    InitStack(S); p = T;
    while (p || !StackEmpty(S)) {
        if (p) { Push(S, p); p = p->lchild; }     // 一路向左
        else { Pop(S, q); cout << q->data; p = q->rchild; }  // 访问后转右
    }
}
```

<div class="study-case">

**例题 · 遍历恢复树**

已知先序 `ABDECF`、中序 `DBEAFC`，能否唯一还原二叉树？

<details class="kb-reveal">
<summary>查看解析</summary>

先序首字符 A 为根；中序中 A 左边 `DBE` 为左子树、右边 `FC` 为右子树；递归可得唯一二叉树。仅靠先序 `ABDECF` + 后序 `DEBFCA` **不能**唯一确定（左右子树划分不唯一）。

</details>

</div>

### 5.5 线索二叉树（★★）
利用 n 个结点的二叉树中 `n+1` 个空指针，指向前驱／后继（`ltag/rtag` 区分指向孩子还是线索），便于无栈中序遍历。
- n 个结点的二叉链表共 `2n` 个指针域，其中 `n−1` 个用于孩子边，故恰有 **n+1 个空链域**可用于线索化。
- 中序线索化规则：`lchild` 为空 → 指向中序**前驱**；`rchild` 为空 → 指向中序**后继**（对应 tag 置 1）。
- 中序后继查找：有右子树 → 右子树**最左下**结点；无右子树 → 沿 `rthread` 直接得到，无需栈与递归。

### 5.6 树、森林与二叉树（★★）
- 树→二叉树：孩子兄弟表示法（左孩子、右兄弟）。
- 森林→二叉树：各树转二叉树后，根之间以右指针相连。
- 遍历对应：树先根↔ 二叉树先序；树后根↔ 二叉树中序；森林先序／中序↔ 二叉树先序／中序。

::: tip 补充考点 · 树的结点数与边数
任何树（含森林中每棵树）都满足 **边数 = 结点数 − 1**（所有结点除根外恰有一条指向双亲的边）。由此推出常考结论：① 度为 m 的树中，总结点数 $n= 1+ \sum(i \times n_{i})$（ni 为度 i 的结点数）；② 含 n 个结点的完全二叉树有 $n- 1$ 条边、`⌊n/2⌋` 个分支结点、$n- ⌊\dfrac{n}{2}⌋= ⌈\dfrac{n}{2}⌉$ 个叶子；③ 二叉树的 $n_{0}= n_{2}+ 1$ 由"边数 = $n- 1= n_{1}+ 2n_{2}$"与"$n= n_{0}+n_{1}+n_{2}$"联立即得——这是最常考的推导题。
:::

### 5.7 哈夫曼树与编码（★★★）
- 带权路径长度 $WPL= \sum w_{i} \times l_{i}$；**哈夫曼树**是 WPL 最小的二叉树（最优二叉树）。
- 构造：每次取权值最小的两棵合并，新结点权为二者之和，重复至单树。
- **哈夫曼编码**：左／右分支记 0/1，叶子对应字符，是前缀码（无歧义、压缩率高）。

**关键算法（构造哈夫曼树）**：
```cpp
#include <iostream>
struct HTNode { int weight, parent, lchild, rchild; };
using HuffmanTree = HTNode*;

// 候选至少两个。保留最小、次小两个结点下标，同权先选下标小的。
void Select(HuffmanTree h, int end, int &a, int &b) {
    a = b = 0;
    for (int i = 1; i <= end; ++i) {
        if (h[i].parent) continue;
        if (!a || h[i].weight < h[a].weight) {
            b = a;
            a = i;
        } else if (!b || h[i].weight < h[b].weight) {
            b = i;
        }
    }
}
// 假设 n ≥ 2，输入 n 个有效权值，权值总和能用 int 表示。用完后 delete[] HT。
void CreateHuffmanTree(HuffmanTree &HT, int n) {
    if (n <= 1) return;
    int m = 2 * n - 1, i, s1, s2;
    HT = new HTNode[m + 1];                         // 0 号单元不用
    for (i = 1; i <= m; ++i)
        HT[i].parent = HT[i].lchild = HT[i].rchild = 0;
    for (i = 1; i <= n; ++i) std::cin >> HT[i].weight;   // 读 n 个叶子权值
    for (i = n + 1; i <= m; ++i) {                  // n-1 次"选-删-并"
        Select(HT, i - 1, s1, s2);                  // 选双亲为 0 且权最小两结点
        HT[s1].parent = HT[s2].parent = i;
        HT[i].lchild = s1; HT[i].rchild = s2;
        HT[i].weight = HT[s1].weight + HT[s2].weight;
    }
}
```

::: danger 易错 · 二叉树
- 性质 3（$n_{0}=n_{2}+1$）只对二叉树成立，对一般树不成立。
- 结点标识互异的普通二叉树通常不能仅用"先序＋后序"唯一恢复；"中序＋先序"或"中序＋后序"可以。若另知每个内部结点有两个孩子（严格二叉树），先序＋后序也可唯一恢复。
- 哈夫曼树可能不唯一（权值相同时合并顺序可变），但最小 WPL 数值相同；编码长度取决于合并路径。
:::

<div class="study-case">

**例题 · 哈夫曼 WPL**

权值 `w=(5,29,7,8,14,23,3,11)`，求哈夫曼树结点数与带权路径长度。

<details class="kb-reveal">
<summary>查看解析</summary>

8 个叶结点，结点总数为 2 × 8 − 1＝15。

每次合并最小的两个权值，新结点依次为 8、15、19、29、42、58、100。

**WPL** 为各次合并代价之和，即 271。

</details>

</div>

根 1 的左右孩子是 2、3，2 的左右孩子是 4、5，3 只有右孩子 6。先序为 1、2、4、5、3、6，中序为 4、2、5、1、3、6，后序为 4、5、2、6、3、1。结点值互异时，中序配合先序或后序可唯一还原。

**试一试**　一棵非空二叉树有 7 个双孩子结点，能确定叶子数吗？

<details class="kb-reveal">
<summary>查看解析</summary>

能，有 8 个。把边数分别按孩子数和总结点数减一计算，只有一个孩子的结点数恰好抵消。

</details>

---

## 第 6 章 图

同一张图，为什么换一种存储方式就会改变遍历成本？

### 6.1 定义与术语（★★）
图 `G=(V, E)`。无向图边 `(u,v)`；有向图弧 `<u,v>`。度（无向）／入度出度（有向）；连通（无向）／强连通（有向）；连通分量／强连通分量；生成树（n 顶点 n−1 边、连通无环）；生成森林。
完全图边数：无向 $K_{n}$ 有 $\dfrac{n(n- 1)}{2}$ 条边、有向完全图有 $n(n- 1)$ 条弧；n 个顶点的无向连通图至少有 $n- 1$ 条边；恰有 $n-1$ 条边时为树，此时再增加任意一条边必形成环。

### 6.2 存储（★★★）
- **邻接矩阵**：$\lvert V\rvert\times\lvert V\rvert$ 矩阵，无向图对称、空间 $O(\lvert V\rvert^{2})$；适合稠密图，查边 $O(1)$。
- **邻接表**：顶点表 ＋ 边链表，空间 $O(|V|+|E|)$；适合稀疏图。
- 还有十字链表（有向）、邻接多重表（无向，便于删边）。

### 6.3 遍历（★★★）
**遍历整个图要花多久？** 先看怎样找邻居。DFS 用递归或栈深入一条路径，BFS 用队列逐层访问。遍历所有连通分量时，从尚未访问的顶点重新出发，得到遍历森林。

| 存储方式 | 枚举邻居的工作量 | DFS 和 BFS 的总时间 |
| --- | --- | --- |
| 邻接表 | 每个顶点只扫描自己的边表 | $O(V+E)$ |
| 邻接矩阵 | 每个顶点检查一整行 | $O(V^2)$ |

例如一条有 100 个顶点的无向链，邻接表共记录 198 个邻接项，矩阵遍历需要检查 10 000 个位置。这里 $V$、$E$ 分别表示顶点数和边数。

下面用 C++ 风格伪代码描述两种遍历。矩阵示例约定 0 表示无边，带零权边时需另设无边标记。
```cpp
// DFS：从 v 出发，递归访问邻接点
void DFS_AM(AMGraph G, int v) {
    cout << v; visited[v] = true;
    for (w = 0; w < G.vexnum; w++)
        if (G.arcs[v][w] != 0 && !visited[w]) DFS_AM(G, w);
}

// BFS：队列保证"先访问的顶点其邻接点先被访问"
void BFS(Graph G, int v) {
    cout << v; visited[v] = true;
    InitQueue(Q); EnQueue(Q, v);
    while (!QueueEmpty(Q)) {
        DeQueue(Q, u);
        for (w = FirstAdjVex(G, u); w >= 0; w = NextAdjVex(G, u, w))
            if (!visited[w]) {
                cout << w; visited[w] = true; EnQueue(Q, w);
            }
    }
}
```
> 试着把 DFS 的整行扫描改为沿边表访问。遍历顺序可能随邻居的排列改变，访问标记仍要保留。

### 6.4 应用（★★★）

| 问题 | 算法 | 时间复杂度 | 要点 |
| --- | --- | --- | --- |
| 最小生成树 MST | Prim | $O(\|V\|^{2})$ | 适合稠密图（与边数无关） |
| 最小生成树 MST | Kruskal | $O(\lvert E\rvert\log\lvert E\rvert)$ | 适合稀疏图（并查集） |
| 单源最短路径 | Dijkstra | $O(\|V\|^{2})$（堆优化 $O((V+E)\log V)$） | **不能处理负权边** |
| 各顶点最短路径 | Floyd | $O(\|V\|^{3})$ | 可处理负权（无负权回路） |
| 单源最短路径（含负权） | Bellman-Ford | $O(\|V\| \cdot \|E\|)$ | 对所有边做 V−1 轮松弛；第 V 轮仍可松弛可检测从源点可达的负权回路；受该回路影响的顶点不存在有限最短路径 |
| 拓扑排序 | Kahn / DFS | $O(\lvert V\rvert+\lvert E\rvert)$ | AOV 网，可判有环 |
| 关键路径 | AOE | $O(\lvert V\rvert+\lvert E\rvert)$ | 最长路径，求 ve/vl、e/l |

> **跨科提示**：Dijkstra/Bellman-Ford 对应 [计算机网络](/notes/network.html) 的 OSPF/RIP；算法复杂度按图规模计，路由协议还受收敛、策略与消息开销约束。

关键算法（Prim、Dijkstra）：
```c
// Prim（邻接矩阵）：closedge[j]={adjvex,lowcost}，MaxInt 表示无边。
// 用布尔标记判断顶点已入树，不能用边权 0 作标记，因为零权边可以是 MST 的边。
void MiniSpanTree_Prim(AMGraph G, VerTexType u) {
    int k = LocateVex(G, u);
    bool inTree[MAX] = {false};
    for (int j = 0; j < G.vexnum; ++j)
        if (j != k) closedge[j] = {u, G.arcs[k][j]};
    inTree[k] = true;
    for (int i = 1; i < G.vexnum; ++i) {
        k = -1;
        for (int j = 0; j < G.vexnum; ++j)
            if (!inTree[j] && closedge[j].lowcost < MaxInt &&
                (k == -1 || closedge[j].lowcost < closedge[k].lowcost)) k = j;
        if (k == -1) { cout << "图不连通"; return; }
        cout << closedge[k].adjvex << G.vexs[k];
        inTree[k] = true;
        for (int j = 0; j < G.vexnum; ++j)
            if (!inTree[j] && G.arcs[k][j] < closedge[j].lowcost)
                closedge[j] = {G.vexs[k], G.arcs[k][j]};
    }
}

// Dijkstra：O(n^2)，无负权；D 为最短距离，Path 记录前驱
void ShortestPath_DIJ(AMGraph G, int v0) {
    n = G.vexnum;
    for (v = 0; v < n; ++v) {
        S[v] = false; D[v] = G.arcs[v0][v];
        Path[v] = (D[v] < MaxInt) ? v0 : -1;
    }
    S[v0] = true; D[v0] = 0; Path[v0] = -1;
    for (i = 1; i < n; ++i) {                         // 其余 n-1 个顶点
        min = MaxInt; v = -1;
        for (w = 0; w < n; w++)
            if (!S[w] && D[w] < min) { v = w; min = D[w]; }
        if (v == -1) break;                        // 剩余顶点都不可达
        S[v] = true;
        for (w = 0; w < n; w++)
            if (!S[w] && G.arcs[v][w] < MaxInt &&
                (long long)D[v] + G.arcs[v][w] < D[w]) {
                D[w] = D[v] + G.arcs[v][w]; Path[w] = v;
            }
    }
}
```

::: tip 工作示例 · Dijkstra 读路径
从源点 `v0` 到终点 `v5`：沿 $Path[5] \to Path[3] \to Path[4] \to 0$ 反向得到路径 $0 \to 4 \to 3 \to 5$。每轮把"距离最小的未确定顶点"加入 S 集，并用它松弛其余顶点。
:::

### 6.4.1 Kruskal 算法（代码）

Kruskal 与 Prim 思想相反：Prim 是"加点"（每次并入离已选集合最近的顶点），Kruskal 是"加边"（每次选全局最短且不成环的边），用**并查集**判环，更适合稀疏图。

::: tip 补充考点 · 并查集的两个优化
并查集（Union-Find）维护不相交集合，支持 Find（查根）与 Union（合并）。朴素实现最坏退化为链（$O(n)$），两个优化后接近 $O(1)$（反阿克曼函数 $\alpha(n) \le 4$）：
① **按大小/秩合并**：把小树根挂到大树根下，避免树变高；
② **路径压缩**：Find 时把沿途结点直接挂到根上，压扁树。
应用：Kruskal 判环、等价类划分、判断无向图连通分量个数。
:::

```c
// Kruskal：边按权升序，并查集避免成环，O(E log E)
void MiniSpanTree_Kruskal(MGraph G) {
    Sort(edges);                               // 边按权升序排序
    InitVexSet(vexset, G.vexnum);              // 并查集：每个顶点自成一集合
    for (i = 0; i < G.arcnum; ++i) {
        v1 = LocateVex(G, edges[i].Head);
        v2 = LocateVex(G, edges[i].Tail);
        vs1 = Find(vexset, v1); vs2 = Find(vexset, v2);
        if (vs1 != vs2) {                       // 两端不在同一集合 ⇒ 加此边无环
            cout << edges[i].Head << edges[i].Tail;
            Union(vexset, vs1, vs2);            // 合并两集合
        }
    }
}
```

### 6.4.2 Floyd 算法（各顶点对最短路，代码＋例题）

Floyd 用动态规划：以 `k` 为中转点递推 $D[i][j]= \min(D[i][j], D[i][k]+D[k][j])$，三维可优化为二维（覆盖写）。可处理负权边（只要无负权回路），时间 $O(V^{3})$。用整数哨兵表示无穷时，必须先排除不可达的两段路径，且哨兵值应大于有限路径上界、求和避免溢出；算法结束时若存在 $D[i][i]<0$，说明图中存在负权环，受该环影响的顶点对没有有限最短距离。以下代码假设有限路径总长度可用 int 表示。

```c
void ShortestPath_Floyd(AMGraph G, int D[][MAX], int Path[][MAX]) {
    for (i = 0; i < G.vexnum; ++i)
        for (j = 0; j < G.vexnum; ++j) {
            D[i][j] = (i == j && G.arcs[i][j] > 0) ? 0 : G.arcs[i][j];
            Path[i][j] = (D[i][j] < MaxInt && i != j) ? i : -1;
        }
    for (k = 0; k < G.vexnum; ++k)             // 新增允许的中转点 k
        for (i = 0; i < G.vexnum; ++i)
            for (j = 0; j < G.vexnum; ++j)
                if (D[i][k] != MaxInt && D[k][j] != MaxInt &&
                    (long long) D[i][k] + D[k][j] < D[i][j]) {   // 两段均可达且经 k 更短才更新
                    D[i][j] = (int) ((long long) D[i][k] + D[k][j]);
                    Path[i][j] = Path[k][j];
                }
}
```

::: tip 工作示例 · Floyd 一步更新
设 A、B、C 三点，边 `A-B=3`、`B-C=4`、`A-C=10`。初始 `D[A][C]=10`；当 `k=B` 时，`D[A][B]+D[B][C]=3+4=7 < 10`，于是 `D[A][C]` 被更新为 `7`（绕 B 更短）。最终 `Path[A][C]=B`，沿 `Path` 逐层回溯得 $A \to B \to C$。
:::

### 6.4.3 拓扑排序（代码）

AOV 网（顶点表活动、有向边表先后约束）。**Kahn 算法**维护入度为 0 的顶点栈，逐个输出并把后继入度减 1；若最终输出顶点数 `< n` 说明存在回路（无法进行拓扑排序）。

```c
void TopologicalSort(ALGraph G, int indegree[]) {
    InitStack(S); count = 0;
    for (i = 0; i < G.vexnum; ++i)
        if (indegree[i] == 0) Push(S, i);      // 入度为 0 入栈
    while (!StackEmpty(S)) {
        Pop(S, i); cout << i; ++count;          // 输出顶点
        for (p = G.vertices[i].firstarc; p; p = p->nextarc) {
            k = p->adjvex;
            if (!(--indegree[k])) Push(S, k);   // 后继入度−1，归零则入栈
        }
    }
    if (count < G.vexnum) cout << " 存在回路！";
}
```

### 6.4.4 关键路径（ve/vl 例题）

AOE 网（边表活动、边权＝非负工期；此处假设唯一源点与汇点），关键路径是"从源点到汇点的最长路径"，其长度＝最短总工期；缩短非关键活动不缩短总工期；有多条关键路径时，只缩短其中一条可能也不缩短总工期，需令所有关键路径缩短。多源/多汇 DAG 可用零权边引入虚拟源点、汇点。计算：
- **ve（最早发生时间）**：源点 `ve[0]=0`，`ve[j]=max{ve[i]+<i,j>的权}`，自前向后。
- **vl（最迟发生时间）**：汇点 `vl[n-1]=ve[n-1]`，`vl[i]=min{vl[j]−<i,j>的权}`，自后向前。
- 活动 `a=<i,j>`：`e=ve[i]`（最早开始），`l=vl[j]−权`（最迟开始）；`e==l` 的活动为**关键活动**，连成关键路径。

<div class="study-case">

**例题 · 关键路径演算**

活动与权：$v0 \to v1:3$，$v0 \to v2:2$，$v1 \to v3:4$，$v2 \to v3:1$，$v3 \to v4:6$，$v2 \to v4:3$。

<details class="kb-reveal">
<summary>查看解析</summary>

- ve：ve[0]=0；ve[1]=3；ve[2]=2；$ve[3]=\max(3+4, 2+1)=7$；$ve[4]=\max(7+6, 2+3)=13$。
- vl：vl[4]=13；$vl[3]=13- 6=7$；$vl[2]=\min(7- 1, 13- 3)=6$；$vl[1]=7- 4=3$；$vl[0]=\min(3- 3, 6- 2)=0$。
- 关键活动（e=l）：$v0 \to v1(0=0)$、$v1 \to v3(3=3)$、$v3 \to v4(7=7)$；关键路径 $v0 \to v1 \to v3 \to v4$，总工期 **13**。

</details>

</div>

::: danger 易错 · 图
- Dijkstra **不支持负权边**；有负权用 Bellman-Ford / SPFA；若负权回路从源点可达且能到达目标，则该目标没有有限最短距离；其他目标仍可能有有限最短距离。
- 拓扑排序仅在 AOV 网（活动顶点、边表优先关系）上有意义；若输出顶点数 < n 说明有环。
- 关键路径是"最长路径"（决定工期），不是最短；缩短非关键活动不缩短总工期。
- 邻接矩阵无向图对称；邻接表空间与边数相关。
:::

无向图的邻接表按顶点 1 至 5 依次为 {2,3}、{1,4}、{1,4,5}、{2,3,5}、{3,4}。表项共 12 个，对应 6 条边。矩阵第 3 行为 1、0、0、1、1，第 3 列相同。

**试一试**　无向链有 n 个顶点，从一端做 BFS，邻接表和邻接矩阵各要检查多少个邻接项？

<details class="kb-reveal">
<summary>查看解析</summary>

表中每条边存两次，共检查 2(n − 1) 项。矩阵需扫 n 行、每行 n 项，共 n² 项。两者都只需将各顶点入队一次。

</details>

---

## 第 7 章 查找

### 7.1 基本概念（★★）
查找：在数据结构上找出关键字等于给定值的记录。**平均查找长度 ASL** 分查找成功与失败：成功时 $ASL=\sum p_i c_i$（$\sum p_i=1$，$c_i$ 为第 i 个记录的比较次数）；失败时按失败探查次数另计。

### 7.2 静态查找（★★★）
二分查找为什么要有序？

在升序数组中，若中间值小于目标值，可排除中点及其左侧。把数组改成 1、9、3、7、8，查找 9 时若仍按升序规则操作，第一步就会丢掉目标。关键是利用[单调性](math.md#_3-2-单调性、凹凸性、极值与渐近线)排除一侧。

- 顺序查找：等概率**查找成功** $ASL  =  \dfrac{n+1}{2}$，$O(n)$，对表无要求；**查找失败 ASL**：只比较 n 个元素记 n；若“比较到哨兵”也算一次，则记 $n+1$（教材口径不同，按题设计数）。
- **折半查找**：在有序数组中可常数时间访问中点，每次折半，$O(\log n)$；判定树为平衡二叉树，等概率查找成功时按层加权。若 $n=2^h-1$，则 $ASL=\sum_{k=1}^h k2^{k-1}/n=h-1+h/n$。例如 7 个元素的成功平均比较次数为 $(1+4+12)/7=17/7$。非满树按实际层数和结点数计算。有序链表也能按中点缩小范围，但定位中点需要顺链移动，比较次数为对数级不代表总时间也是对数级。
- 分块查找（索引顺序）：块内无序、块间有序，$ASL=L_I+L_S$（查索引 ＋ 块内查找）；$n$ 个元素均分为 $b$ 块、每块 $s$ 个，索引与块内均顺序查找时，$s=\sqrt{n}$ 使 $ASL$ 最小 $\approx\sqrt{n}+1$。
- 折半查找**判定树**：n 个结点的判定树树高 $⌈\log_{2}(n+1)⌉$，失败结点（外部结点）只出现在最下两层。

**关键算法（折半查找）**：
```c
typedef int KeyType;
typedef struct { KeyType key; } Record;
typedef struct { Record *R; int length; } SSTable;  // 升序，R[0] 留空
int Search_Bin(SSTable ST, KeyType key) {
    int low = 1, high = ST.length;
    while (low <= high) {                 // 注意是 <=，low==high 时还要比一次
        int mid = low + (high - low) / 2;
        if (key == ST.R[mid].key) return mid;
        else if (key < ST.R[mid].key) high = mid - 1;
        else low = mid + 1;
    }
    return 0;                             // 查找失败
}
```

<div class="study-case">

**例题 · 折半查找**

有序表 `(5,16,20,27,30,36,44,55,60,67,71)` 查 27，再查 65。给出折半查找过程。

<details class="kb-reveal">
<summary>查看解析</summary>

`mid=6`$(36)>27 \to high=5$；`mid=3`$(20)<27 \to low=4$；`mid=4`(27)=27 成功，比较 3 次。查 65：`mid=6`（36）小于 65，`low=7`；`mid=9`（60）小于 65，`low=10`；`mid=10`（67）大于 65，`high=9`，`low>high` 失败，比较 3 次。

</details>

</div>

### 7.3 动态查找（★★★）
- **二叉排序树 BST**：中序遍历有序；查找／插入／删除平均 $O(\log n)$，最坏（退化为单支）$O(n)$。删除分叶子、独子、双子三种情况，双子时用前驱／后继替代最稳。
- **平衡二叉树 AVL**：任一结点左右子树深度差（平衡因子 BF）绝对值 ≤ 1。插入／删除后若失衡，通过 LL / RR / LR / RL 四种旋转调整，维持 $O(\log n)$。
- **B-树（m 阶）**：平衡多路查找树，每个结点最多 m−1 个关键字、m 个孩子；非根结点至少有 $\lceil m/2\rceil-1$ 个关键字，非叶结点的孩子数比关键字数多 1，非叶根至少有两个孩子；用于**外存**索引；插入可能分裂、删除可能合并／借位，所有叶子在同一层。
  - **B+树**：非叶结点只作索引（关键字重复出现在叶子），叶子用指针串成有序链表，**范围查询／全表扫描高效**，是数据库索引主流。
  - **红黑树**：自平衡二叉查找树（源自 Bayer 的对称二叉 B-树，1978 年由 Guibas/Sedgewick 提出），满足五条性质：① 结点非红即黑；② 根结点为黑；③ 红结点的孩子必为黑（无连续红结点）；④ 任一结点到其所有后代 NIL 叶子的路径上含相同数目的黑结点（黑高一致）；⑤ 叶子（NIL）为黑。由③④⑤可推：从根到叶的最长路径不超过最短路径的 2 倍，故树高 $h\le 2\log_{2}(n+1)$（上界，并非近似等式），查找／插入／删除均 **$O(\log n)$**。与 AVL 相比：AVL 平衡更严（查询略快），红黑树插入删除旋转更少（增删略快），工程实现（C++ STL `map`、Java `TreeMap`、Linux 内核）多选用红黑树。**伸展树（splay）** 则每次访问后将结点旋到根，均摊 $O(\log n)$，利于局部性访问。

> **跨科提示**：B+树范围扫描依赖叶子链，节点通常落在 [操作系统](/notes/os.html) 页缓存/数据库 Buffer Pool；[组成原理](/notes/coa.html) 的 Cache 行局部性降低每页成本。

> **跨科提示**：红黑树支撑 [Java](/notes/java.html) `TreeMap` 与 [操作系统](/notes/os.html) CFS/EEVDF；均为 $O(\log n)$，数据库磁盘索引通常选扇出更大的 B+树，见 [数据库](/notes/database.html)。

关键算法（BST 查找、插入、删除-双子情况）：
```cpp
using KeyType = int;
struct ElemType { KeyType key; };
struct BSTNode { ElemType data; BSTNode *lchild, *rchild; };
using BSTree = BSTNode*;  // 空树为 nullptr，重复键不再插入

// 查找：O(h)
BSTree SearchBST(BSTree T, KeyType key) {
    if (!T || key == T->data.key) return T;
    if (key < T->data.key) return SearchBST(T->lchild, key);
    else return SearchBST(T->rchild, key);
}

// 插入（新结点必为叶子）：O(h)
void InsertBST(BSTree &T, ElemType e) {
    if (!T) {
        T = new BSTNode{e, nullptr, nullptr};
    }
    else if (e.key < T->data.key) InsertBST(T->lchild, e);
    else if (e.key > T->data.key) InsertBST(T->rchild, e);
}

// 引用参数使删除根结点后，调用方也能得到新的根
bool DeleteBST(BSTree &T, KeyType key) {
    if (!T) return false;
    if (key < T->data.key) return DeleteBST(T->lchild, key);
    if (key > T->data.key) return DeleteBST(T->rchild, key);
    if (T->lchild && T->rchild) {
        BSTree pred = T->lchild;
        while (pred->rchild) pred = pred->rchild;
        T->data = pred->data;     // 用左子树最大记录替换，再删掉原前驱
        return DeleteBST(T->lchild, T->data.key);
    }
    BSTree old = T;
    T = T->lchild ? T->lchild : T->rchild;  // 叶子变空，单孩子直接接上
    delete old;
    return true;
}
```

::: tip AVL 四种失衡与旋转
失衡结点 `BF=+2`（左重）→ 看左孩子 BF：左孩子 $BF \ge 0$ 用 LL（右旋）；左孩子 `BF<0` 用 LR（先左后右）。$BF=- 2$（右重）→ 看右孩子 BF：右孩子 $BF \le 0$ 用 RR（左旋）；右孩子 `BF>0` 用 RL（先右后左）。旋转后保持 BST 中序有序；插入引发的失衡修复后子树恢复到插入前的高度。删除时高度可能降低，也可能保持不变，须继续判断祖先是否失衡。
:::

**关键算法（AVL 旋转与再平衡）**：以下采用记录子树高度的 C++ 实现（空树高为 0，叶高为 1）。BF 由左右子树高度计算，无需分别维护四种情形的 BF 更新表；插入或删除递归返回时，对每个沿途结点调用 `Rebalance` 即可。

```cpp
#include <algorithm>
typedef struct AVLNode {
    ElemType data;
    int height;
    AVLNode *lchild, *rchild;
} *AVLTree;

int Height(AVLTree p) { return p ? p->height : 0; }
int BF(AVLTree p) {
    return p ? Height(p->lchild) - Height(p->rchild) : 0;
}
void UpdateHeight(AVLTree p) {
    p->height = 1 + std::max(Height(p->lchild), Height(p->rchild));
}

// 右旋（LL）：左孩子上升，先更新旧根、再更新新根
void R_Rotate(AVLTree &p) {
    AVLTree lc = p->lchild;
    p->lchild = lc->rchild;
    lc->rchild = p;
    UpdateHeight(p);
    UpdateHeight(lc);
    p = lc;
}

// 左旋（RR）：右孩子上升
void L_Rotate(AVLTree &p) {
    AVLTree rc = p->rchild;
    p->rchild = rc->lchild;
    rc->lchild = p;
    UpdateHeight(p);
    UpdateHeight(rc);
    p = rc;
}

void Rebalance(AVLTree &p) {
    if (!p) return;
    UpdateHeight(p);
    if (BF(p) > 1) {
        if (BF(p->lchild) < 0) L_Rotate(p->lchild); // LR：先左旋真正的左子树
        R_Rotate(p);                              // LL / LR
    } else if (BF(p) < -1) {
        if (BF(p->rchild) > 0) R_Rotate(p->rchild); // RL：先右旋真正的右子树
        L_Rotate(p);                              // RR / RL
    }
}

void InsertAVL(AVLTree &p, const ElemType &e) {
    if (!p) {
        p = new AVLNode{e, 1, nullptr, nullptr};
        return;
    }
    if (e.key < p->data.key) InsertAVL(p->lchild, e);
    else if (e.key > p->data.key) InsertAVL(p->rchild, e);
    else return; // 本例不保存重复关键字
    Rebalance(p);
}

// 删除：用中序后继替换有两个孩子的结点，递归返回时逐层再平衡。
void DeleteAVL(AVLTree &p, int key) {
    if (!p) return;
    if (key < p->data.key) DeleteAVL(p->lchild, key);
    else if (key > p->data.key) DeleteAVL(p->rchild, key);
    else if (!p->lchild || !p->rchild) {
        AVLTree old = p;
        p = p->lchild ? p->lchild : p->rchild;
        delete old;
    } else {
        AVLTree s = p->rchild;
        while (s->lchild) s = s->lchild;
        p->data = s->data;
        DeleteAVL(p->rchild, s->data.key);
    }
    Rebalance(p);
}
```

例如依次插入 30、10、20：30 的 BF 为 +2，左孩子 10 的 BF 为 −1，故对 30 的左孩子先左旋，再对 30 右旋，得到根 20、左子 10、右子 30。双旋时必须修改父结点的孩子指针，不能只旋转局部指针副本。删除也调用同一再平衡函数，子树 BF 为 0 时采用单旋。

从插入点向根找第一个失衡结点。LL 右旋，RR 左旋，LR 先左旋左孩子再右旋根，RL 先右旋右孩子再左旋根。旋转前后中序序列不变。

### 7.3.1 B-树插入与分裂（m 阶）

**插入**：若目标叶子结点关键字数 $< m- 1$，直接按序插入；否则该结点溢出（关键字数达 `m`），取**中位数关键字上移至父结点**，该结点分裂为左右两结点；若父结点也溢出则继续向上分裂，直至根——根分裂会使**树高 +1**。

**删除**　若关键字在内部结点，可用其中序前驱或后继替换，再到最底层关键字结点删除替代项。非根结点至少保留 $\lceil m/2\rceil-1$ 个关键字。下溢时从同一双亲下有余量的相邻兄弟借位，借不到则连同双亲的分隔关键字一起合并。合并后向上检查，根失去最后一个关键字且只剩一棵子树时，子树成为新根，树高减一。

::: tip 工作示例 · B-树（m=3）分裂
插入后结点暂存 `[52,55,58]`，超过两个关键字的上限。将中位数 `55` 上移至双亲，左右分别保留 `[52]`、`[58]`。若双亲也溢出，继续向上分裂。
:::

**例题 · 三阶 B 树连续删除**　根为 `[30]`，左右孩子为 `[10,20]` 和 `[40]`。依次删除 40、10，各如何调整？

<details class="kb-reveal">
<summary>查看解析</summary>

1. 删除 40，右孩子下溢。左孩子有两个关键字，可以借位。根的 30 下移至右孩子，左孩子的 20 上移。根变为 `[20]`，左右孩子为 `[10]`、`[30]`。
2. 删除 10，左孩子下溢。右孩子只有一个关键字，不能借。将两个孩子与根的 20 合并为 `[20,30]`，原根变空，合并结点成为新根。

借位时经双亲交换关键字以保持有序，合并时才会减少双亲的关键字数。

</details>

### 7.4 散列表（★★★）
- **哈希函数**：除留余数法 `H(key)=key mod p`（p 取不大于表长的最大素数最佳）、直接定址、数字分析、平方取中、折叠法等。
- **冲突处理**：
  - 开放定址：线性探测（易"聚集"）、二次探测、伪随机探测；
  - **链地址法**（同义词拉链）：不易聚集，装载因子 α 可 >1，常用。
  - 二次探测增量序列 $d_{i}= 1^{2},- 1^{2},2^{2},- 2^{2}, \cdots$（表长为素数且 $m \equiv 3 \pmod 4$ 时，交替正负平方可遍历所有位置（含初始位置）；只用正平方则至多覆盖约一半位置）；冲突处理另有**再哈希法**与**建立公共溢出区**。
- **装填因子** $\alpha=\dfrac{\text{记录数}}{\text{表长}}$，决定 ASL；α 越大冲突越多。链地址法等概率**查找成功** $ASL \approx 1+\dfrac{\alpha}{2}$。 对均匀散列、头插法、等概率成功查找，更精确的期望为 $1+(n-1)/(2m)$，其中 m 为桶数；失败查找平均检查约 $\alpha$ 个结点（不计桶访问）。开放定址法要求装填因子小于 1 才能保证空槽存在。

**线性探测查找**　设表长 `m > 0`、关键字为非负整数，初始地址为 `key % m`。查到目标返回下标，找不到返回 `-1`。

```c
typedef enum { EMPTY, OCCUPIED, DELETED } SlotState;
typedef struct { int key; SlotState state; } Slot;

int SearchHash(const Slot table[], int m, int key) {
    int pos = key % m;
    for (int i = 0; i < m; ++i) {
        if (table[pos].state == EMPTY) return -1;
        if (table[pos].state == OCCUPIED && table[pos].key == key)
            return pos;
        pos = (pos + 1) % m;
    }
    return -1;
}
```

**删除后为什么还要继续查？** 例如表长 7，依次插入 6、13、20，三个键都从下标 6 开始，分别落在 6、0、1。删除 13 后，查 20 必须跳过下标 0 的 `DELETED`。若直接改成从未使用的 `EMPTY`，查找就会提前结束。

插入时可记住第一个已删除的位置。若不允许重复键，仍要沿探测序列检查后面是否已有该键。最多查 `m` 个位置，避免满表时一直绕圈。

> 口径：随机散列、等概率查找、按关键字比较计次；开放定址法 $\alpha<1$，链地址法的 $\alpha$ 可大于 1。

> **跨科提示**：哈希 ASL 的 $O(1)$ 是均摊/低装载假设；[Java](/notes/java.html) `HashMap` 用 `equals/hashCode` 判同，[数据库](/notes/database.html) HASH 索引只擅长等值。

| 处理冲突方法 | 查找成功 ASL | 查找失败 ASL |
| --- | --- | --- |
| 线性探测法 | $\dfrac{1}{2}\left(1+\dfrac{1}{1- \alpha}\right)$ | $\dfrac{1}{2}\left(1+\dfrac{1}{(1- \alpha)^{2}}\right)$ |
| 均匀散列开放定址（理想模型） | $- \dfrac{1}{\alpha}\ln(1- \alpha)$（近似上界） | $\dfrac{1}{1- \alpha}$（上界） |
| 链地址法 | $1+ \dfrac{\alpha}{2}$（近似） | $\alpha$ |

::: danger 易错 · 查找
- 折半查找的对数时间依赖有序且能随机访问的存储方式。普通链表不能常数时间访问中点，直接套用折半查找并不能获得 $O(\log n)$ 的总时间。
- BST 退化成单支时退化为 $O(n)$，故实际多用 AVL／红黑树／B-树。
- 关键字域大于槽位数时，鸽巢原理保证不同关键字中存在冲突，但某个实际集合仍可能无冲突；线性探测会产生"一次聚集"。
- B-树阶 m：非根结点至少 $\lceil m/2\rceil-1$ 个关键字，最多 m−1 个；非叶结点的孩子数等于关键字数加 1；非叶根至少 2 棵子树。
:::

按关键字除以 7 的余数分桶。12 个关键字的装填因子为 $12/7≈1.71$。按尾插顺序，桶 1 为 8 → 15 → 22，桶 2 为 16 → 23 → 9。查找时只沿对应链比较。

**试一试**　长度为 7 的空散列表按关键字除以 7 取余，依次插入 8、15、22。线性探测查找 22 要比较几次？

<details class="kb-reveal">
<summary>查看解析</summary>

三次。它们的初始地址都为 1，依次落在 1、2、3 号位。查找沿同一探测序列进行。

</details>

---

## 第 8 章 排序

### 8.1 基本概念（★★）
- **稳定性**：关键字相等记录在排序前后相对次序不变 → 稳定（如直接插入、冒泡、归并、基数）；否则不稳定（如希尔、快速、简单选择、堆）。
- 内／外部排序：记录全在内存为内部排序；需外存为外部排序。
- 分类（按扩大有序区方式）：插入类、交换类、选择类、归并类、分配类（基数，无需比较）。
- 效率指标：比较次数 ＋ 移动次数 ＋ 辅助空间。

### 8.2 插入排序（★★★）
- 直接插入：最好 $O(n)$、平均／最坏 $O(n^{2})$；稳定；适合基本有序、小规模。
- 折半插入：减少比较（$O(n\log n)$ 比较）但不减移动，仍为 $O(n^{2})$。
- 希尔排序按递减增量分组做插入排序，最后一轮增量为 1。时间复杂度取决于增量序列，不能统一记为某个固定幂次。跨组移动可能改变相等关键字的相对顺序，故不稳定。

<!-- demo:insertion -->

**关键算法（直接插入、折半插入）**：
```cpp
// 第 8 章共用声明。独立练习后面的排序时，把这三行放在文件开头。
#include <utility>
struct RedType { int key; int next = 0; };
struct SqList { RedType *r; int length; };

// 例如 RedType a[] = {{}, {3}, {1}, {2}}; SqList L{a, 3};
// r[0] 留作临时位置，有效记录从 r[1] 到 r[length]。
// 直接插入排序：监视哨 r[0]，最好 O(n)，最坏/平均 O(n^2)，稳定
void InsertSort(SqList &L) {
    for (int i = 2; i <= L.length; ++i)
        if (L.r[i].key < L.r[i-1].key) {
            L.r[0] = L.r[i];                       // 暂存到监视哨
            L.r[i] = L.r[i-1];
            int j;
            for (j = i - 2; L.r[0].key < L.r[j].key; --j)
                L.r[j+1] = L.r[j];                 // 记录后移
            L.r[j+1] = L.r[0];                      // 插入
        }
}

// 折半插入排序：比较降至 O(n log n)，移动仍 O(n^2)
void BInsertSort(SqList &L) {
    for (int i = 2; i <= L.length; ++i) {
        L.r[0] = L.r[i]; int low = 1, high = i - 1;
        while (low <= high) {                        // 折半找插入位置
            int mid = low + (high - low) / 2;
            if (L.r[0].key < L.r[mid].key) high = mid - 1;
            else low = mid + 1;
        }
        for (int j = i - 1; j >= high + 1; --j) L.r[j+1] = L.r[j];
        L.r[high + 1] = L.r[0];
    }
}
```

**希尔排序（代码＋例题）**：
```cpp
// 希尔排序按增量 dk 分组插入。最后一个增量为 1，耗时取决于增量序列。
void ShellInsert(SqList &L, int dk) {
    for (int i = dk + 1; i <= L.length; ++i)
        if (L.r[i].key < L.r[i - dk].key) {
            L.r[0] = L.r[i];
            int j;
            for (j = i - dk; j > 0 && L.r[0].key < L.r[j].key; j -= dk)
                L.r[j + dk] = L.r[j];        // 组内后移
            L.r[j + dk] = L.r[0];
        }
}
void ShellSort(SqList &L, int dlta[], int t) {
    for (int k = 0; k < t; ++k) ShellInsert(L, dlta[k]);  // 增量序列，如 5,3,1
}
```

<div class="study-case">

**例题 · 希尔排序**

序列 `49,38,65,97,76,13,27,49,55,04`，取 `dk=5`，求第一趟结果。

<details class="kb-reveal">
<summary>查看解析</summary>

`(49,13)(38,27)(65,49)(97,55)(76,04)` 各组内插入排序 → `13,27,49,55,04,49,38,65,97,76`；

再 `dk=3`、`dk=1` 逐步缩距，最终有序。增量互质可避免某些间隔始终不被比较。

</details>

</div>

### 8.3 交换排序（★★★）
- 冒泡排序：最好 $O(n)$（加 flag 提前结束）、最坏 $O(n^{2})$；稳定。
- **快速排序**：选枢轴划分，递归；平均 $O(n\log n)$、最坏（已序／逆序选端点为轴）$O(n^{2})$；**不稳定**；普通双递归的栈空间平均 $O(\log n)$、最坏 $O(n)$。只递归较短的一侧，较长的一侧用循环处理，可将最坏栈空间降至 $O(\log n)$，最坏时间仍为平方级。

关键算法（冒泡、快排 Partition/QSort）：
```cpp
// 冒泡排序：flag 提前结束，最好 O(n)，最坏 O(n^2)，稳定
void BubbleSort(SqList &L) {
    int m = L.length - 1, flag = 1;
    while (m > 0 && flag == 1) {
        flag = 0;
        for (int j = 1; j <= m; j++)
            if (L.r[j].key > L.r[j+1].key) {
                std::swap(L.r[j], L.r[j+1]);
                flag = 1;                           // 本趟发生交换
            }
        --m;
    }
}

// 快速排序：平均 O(n log n)，最坏 O(n^2)，不稳定
int Partition(SqList &L, int low, int high) {
    L.r[0] = L.r[low]; auto pivotkey = L.r[low].key; // 首元素作枢轴
    while (low < high) {
        while (low < high && L.r[high].key >= pivotkey) --high;
        L.r[low] = L.r[high];
        while (low < high && L.r[low].key <= pivotkey) ++low;
        L.r[high] = L.r[low];
    }
    L.r[low] = L.r[0]; return low;                   // 枢轴归位
}
void QSort(SqList &L, int low, int high) {
    if (low < high) {
        int pivotloc = Partition(L, low, high); // 必须是当前递归帧私有变量
        QSort(L, low, pivotloc - 1);
        QSort(L, pivotloc + 1, high);
    }
}
void QuickSort(SqList &L) { QSort(L, 1, L.length); }
```

### 8.4 选择排序（★★★）
- 简单选择：无论初始状态均 $O(n^{2})$；**不稳定**（如 `2,2,1`）。
- **堆排序**：建大顶堆后反复取堆顶，$O(n\log n)$ 且最坏也是 $O(n\log n)$；**不稳定**；空间 $O(1)$；适合大数据。
- 升序排序用**大顶堆**、降序用小顶堆；堆还常解 **Top-K 问题**（求最大 K 个数时维护大小为 K 的**小顶堆**，$O(n \log K)$）。

**关键算法（堆调整、堆排序）**：
```cpp
// 筛选法调整堆（大根堆）：O(log n)
void HeapAdjust(SqList &L, int s, int m) {
    RedType rc = L.r[s];
    for (int j = 2 * s; j <= m; j *= 2) {
        if (j < m && L.r[j].key < L.r[j+1].key) ++j;  // 取较大孩子
        if (rc.key >= L.r[j].key) break;
        L.r[s] = L.r[j]; s = j;
    }
    L.r[s] = rc;
}
// 堆排序：建堆 O(n) + n-1 次调整，最坏仍 O(n log n)，不稳定，空间 O(1)
void HeapSort(SqList &L) {
    int n = L.length;
    for (int i = n / 2; i > 0; --i) HeapAdjust(L, i, n);  // 自底向上建大根堆
    for (int i = n; i > 1; --i) {
        std::swap(L.r[1], L.r[i]);                          // 堆顶与末尾交换
        HeapAdjust(L, 1, i - 1);
    }
}
```

<div class="study-case">

**例题 · 堆排序完整手算（数组下标从 1 起）**

初始序列 `[27,17,3,16,13,10]`。用大顶堆升序排序。

<details class="kb-reveal">
<summary>查看解析</summary>

自底向上建堆：i=3 时 3 与左孩子 10 交换；i=2、i=1 均无需调整，得大顶堆 `[27,17,10,16,13,3]`。

| 阶段 | 堆顶与末尾交换 | 对前 i−1 个元素下沉 | 当前序列 |
| --- | --- | --- | --- |
| 第 1 趟 | 27 ↔ 3 | 3 → 17 → 16 | `[17,16,10,3,13,27]` |
| 第 2 趟 | 17 ↔ 13 | 13 → 16 | `[16,13,10,3,17,27]` |
| 第 3 趟 | 16 ↔ 3 | 3 → 13 | `[13,3,10,16,17,27]` |
| 第 4 趟 | 13 ↔ 10 | 无需（10 > 3） | `[10,3,13,16,17,27]` |
| 第 5 趟 | 10 ↔ 3 | 堆长已为 1 | `[3,10,13,16,17,27]` |

验算：每趟取出的堆顶依次为 27、17、16、13、10、3，故有序后缀依次为这些值；最终得到升序序列 `[3,10,13,16,17,27]`。

</details>

</div>

**简单选择排序（代码）**：
```cpp
// 简单选择排序：每趟选最小与未排序首元素交换，O(n^2)，不稳定
void SelectSort(SqList &L) {
    for (int i = 1; i < L.length; ++i) {
        int k = i;                                   // 记录最小者位置
        for (int j = i + 1; j <= L.length; ++j)
            if (L.r[j].key < L.r[k].key) k = j;
        if (k != i) std::swap(L.r[i], L.r[k]);
    }
}
```

### 8.5 归并排序（★★★）
- 2-路归并：分治合并，时间复杂度固定为 $O(n\log n)$、空间 $O(n)$；排序**稳定**；适合外部排序与链表。

关键算法（Merge、MergeSort）：
```cpp
// 合并两个有序段 R[low..mid] 与 R[mid+1..high]
void Merge(RedType R[], RedType T[], int low, int mid, int high) {
    int i = low, j = mid + 1, k = low;
    while (i <= mid && j <= high)
        if (R[i].key <= R[j].key) T[k++] = R[i++];
        else T[k++] = R[j++];
    while (i <= mid) T[k++] = R[i++];
    while (j <= high) T[k++] = R[j++];
}
// 归并排序（递归）：O(n log n)，稳定，空间 O(n)
void MSort(RedType R[], RedType T[], int low, int high) {
    if (low >= high) return;
    int mid = low + (high - low) / 2;
    MSort(R, T, low, mid);
    MSort(R, T, mid + 1, high);
    Merge(R, T, low, mid, high);      // T 与 R 不能是同一数组
    for (int i = low; i <= high; ++i) R[i] = T[i];
}
void MergeSort(SqList &L) {
    RedType *temp = new RedType[L.length + 1];
    MSort(L.r, temp, 1, L.length);
    delete[] temp;
}
```

### 8.6 基数排序（★★）
- 按"位"分配-收集（LSD/MSD），不需比较关键字；时间 $O(d(n+r))$（d 位数、r 基数）；**稳定**；适合整数／字符串等长码。

**基数排序（代码＋例题）**。本例只修改每条记录的 `next`，数组的物理顺序不变。排序后从 `L.r[0].next` 开始，沿 `next` 读到 0 为止。
```cpp
// 基数排序（LSD，按位从低到高分配-收集，r=10 个桶）：O(d(n+r))，稳定
// 仅对非负整数。place 从个位开始，不足位按 0。
void RadixSort(SqList &L) {
    L.r[0].next = L.length ? 1 : 0;
    if (L.length == 0) return;                                      // 头结点指向首元结点
    int largest = 0;
    for (int i = 1; i <= L.length; ++i) {
        L.r[i].next = i + 1;
        if (L.r[i].key > largest) largest = L.r[i].key;
    }  // 建静态链表
    L.r[L.length].next = 0;
    for (int place = 1; ; place *= 10) {                  // 每位一次分配+收集
        int front[10] = {0}, rear[10] = {0};                // 10 个桶首尾游标
        for (int p = L.r[0].next; p; p = L.r[p].next) {
            int d = L.r[p].key / place % 10;
            if (!front[d]) front[d] = p; else L.r[rear[d]].next = p;
            rear[d] = p;
        }
        int j = 0;                                             // 收集：10 桶首尾相接
        for (int d = 0; d < 10; ++d) if (front[d]) {
            L.r[j].next = front[d]; j = rear[d];
        }
        L.r[j].next = 0;
        if (largest / place < 10) break;  // 已处理最高位，避免再乘 10 溢出
    }
}
```

<div class="study-case">

**例题 · 基数排序**

序列 `278,109,063,930,589,184,505,269,008,083`，如何进行低位优先基数排序？

<details class="kb-reveal">
<summary>查看解析</summary>

先按**个位**分配收集：930, 063, 083, 184, 505, 278, 008, 109, 589, 269。

再按**十位**分配收集：505, 008, 109, 930, 063, 269, 278, 083, 184, 589。

最后按**百位**分配收集：008, 063, 083, 109, 184, 269, 278, 505, 589, 930。每趟桶内保持上一趟顺序，不发生关键字间比较。

结果：`008,063,083,109,184,269,278,505,589,930`。

</details>

</div>

### 8.7 外部排序（★★）
- 多路平衡归并 ＋ 置换-选择生成初始归并段 ＋ **最佳归并树**（哈夫曼思想）减少归并趟数／I/O。

::: tip 补充考点 · 归并趟数公式与最佳归并树
**先数段，再数趟，最后按块数 I/O。**
- 固定分批时，每次装入 m 条记录，n 条共 $r=\lceil n/m\rceil$ 段。用置换选择时，新读入的记录若小于刚输出的值，留到下一段。此时按实际段数计算。
- k 路平衡归并每趟把段数缩至原来的约 1/k，趟数为 $\lceil\log_k r\rceil$。若每趟完整读写 B 块，归并阶段每趟传输 2B 块。
- **败者树**减少段首记录的比较，每次更新约需 $O(\log k)$ 次比较。**最佳归并树**让长段少参与归并，减少总读写量。

构造 k 叉最佳归并树时，先补最少的零长虚段，使段数减一能被 k − 1 整除，再反复合并最短的 k 段。
:::

| 排序 | 平均时间 | 最坏时间 | 空间 | 稳定性 |
| --- | --- | --- | --- | --- |
| 直接插入 | $O(n^{2})$ | $O(n^{2})$ | $O(1)$ | 稳定 |
| 折半插入 | $O(n^{2})$ | $O(n^{2})$ | $O(1)$ | 稳定 |
| 希尔 | 与增量序列有关 | 原始折半增量可达 $\Theta(n^2)$ | $O(1)$ | 不稳定 |
| 冒泡 | $O(n^{2})$ | $O(n^{2})$ | $O(1)$ | 稳定 |
| 快速 | $O(n\log n)$ | $O(n^{2})$ | 平均 $O(\log n)$、最坏 $O(n)$ | 不稳定 |
| 简单选择 | $O(n^{2})$ | $O(n^{2})$ | $O(1)$ | 不稳定 |
| 堆 | $O(n\log n)$ | $O(n\log n)$ | $O(1)$ | 不稳定 |
| 2-路归并 | $O(n\log n)$ | $O(n\log n)$ | $O(n)$ | 稳定 |
| 基数 | $O(d(n+r))$ | $O(d(n+r))$ | $O(n+r)$ | 稳定 |

::: danger 易错 · 排序
- 快排最坏发生在"每次划分极不均衡"（如已序且选端点为轴），用随机／三者取中选轴。
- 堆排序建堆 $O(n)$（自底向上下沉），之后每次取顶 $O(\log n)$，共 $O(n\log n)$，**不受初始序影响**。
- 稳定性易记反：插／冒／归／基 稳；希／快／选／堆 不稳。
- 基数排序"不比较关键字"，靠分配收集；适合定长多关键字。
:::

**试一试**　16 个初始归并段做四路平衡归并，要几趟？每趟都完整读写 100 个磁盘块，合计多少次块传输？

<details class="kb-reveal">
<summary>查看解析</summary>

16 → 4 → 1，共两趟。每趟读 100 块、写 100 块，共 400 次，不含生成初始段。

</details>

---

## 第 9 章 算法设计与分析

::: info 本章定位
第 1–8 章以"数据结构"为主线；本章以"算法设计"为主线，把散落在各章的算法思想（递归分治、贪心求 MST/最短路、回溯求 N 皇后、动态规划求最短路等）归纳成五大范式，并补充红黑树等自平衡查找结构。这部分是算法分析与设计课程的核心，也常与数据结构联合命题。
:::

### 9.1 五大范式一览（★★★）

| 范式 | 核心思想 | 典型问题 | 关键性质 |
| --- | --- | --- | --- |
| 分治法 | 分解 → 递归解决 → 合并 | 归并排序、快速排序、二分查找、大整数乘法 | 子问题独立且规模相近 |
| 贪心法 | 每步取当前局部最优 | 活动安排、Huffman、Prim、Kruskal、Dijkstra、可拆背包 | 贪心选择性质 ＋ 最优子结构 |
| 动态规划 | 记忆化重叠子问题 | 0-1 背包、LCS、矩阵连乘、Floyd | 最优子结构 ＋ 重叠子问题 |
| 回溯法 | 深度优先遍历解空间树 ＋ 剪枝 | N 皇后、0-1 背包、子集和、m 着色 | 求全部解 ／ 一个解 |
| 分支限界法 | 队列或优先队列维护活结点 ＋ 限界函数 | 0-1 背包（最优）、TSP | 求最优解，可剪掉无望改善当前最优值的分支 |

### 9.2 分治法与 Master 定理（★★★）
分治三步骤：分解（原问题 → 若干规模更小的子问题）、解决（递归求解子问题）、合并（子问题解 → 原问题解）。递归方程 $T(n)= aT\left(\dfrac{n}{b}\right)+ f(n)$（a≥1，b>1）。
**主定理**：记 $c = \log_b a$，比较 `f(n)` 与 $n^c$：
1. 若 $f(n)=O(n^{c-\epsilon})$（$\epsilon>0$），则 $T(n)=\Theta(n^c)$；
2. 若 $f(n)= \Theta(n^c \log^k n)$，则 $T(n)= \Theta(n^c \log^{k+1} n)$；
3. 若 $f(n)= \Omega(n^{c+\epsilon})$ 且正规（存在常数 $0<\delta<1$ 使充分大 $n$ 时 $a f(n/b)\le\delta f(n)$），则 $T(n)= \Theta(f(n))$。
例：归并排序 $a=b=2 \Rightarrow c=1$，$f(n)=\Theta(n)$ 属第 2 类 ⇒ $\Theta(n \log n)$；二分查找 a=1，$b=2 \Rightarrow c=0$，$f(n)=\Theta(1)$ ⇒ $\Theta(\log n)$。

### 9.3 贪心算法（★★★）
两个基本要素：**贪心选择性质**（整体最优可由一系列局部最优达到，不依赖子问题解）＋ **最优子结构**（问题最优解包含子问题最优解）。
- 典型：活动安排（按结束时间最早选，$O(n\log n)$）、Huffman、Prim/Kruskal、Dijkstra。
- **陷阱**：贪心不保证全局最优。如硬币面值 `{1,5,11}`、找 15 分，贪心给 `11+1+1+1=4` 枚，而 `5+5+5=3` 枚更优。0-1 背包按单位价值贪心不保证最优，可用动态规划或分支限界法。可拆分背包可按单位价值从高到低装入。

### 9.4 回溯法（★★★）
解空间树：① **子集树**（每层 2 叉，$2^{n}$ 叶子，如 0-1 背包、子集和、装载）；② **排列树**（$n!$ 叶子，如 N 皇后、TSP、全排列）。算法 ＝ 深度优先遍历解空间树 ＋ **约束函数**（剪去不满足约束的分支）＋ **限界函数**（剪去不可能更优的分支）。N 皇后：每行放一后，约束为不同列、不同正/反对角线。

子集树每层决定选或不选，剪枝前有 $2^n$ 个叶子。排列树每层从剩余元素中选一个，剪枝前有 $n!$ 个叶子。深度优先搜索时，约束条件排除非法分支，界限排除不可能改进当前最优值的分支。

关键算法（N 皇后回溯）：
```c
// N 皇后回溯：每行放一后，约束为不同列、不同正/反对角线
// 已包含 <stdio.h>、<stdlib.h>；宏 N 为允许的最大规模，调用 NQueens(1,n)，1<=n<=N
int x[N + 1];                         // x[k] = 第 k 行皇后所在列
int Place(int k) {                    // 判断第 k 行能否放 x[k] 列
    for (int i = 1; i < k; ++i)
        if (x[i] == x[k] || abs(x[i] - x[k]) == abs(i - k)) return 0;
    return 1;
}
void NQueens(int k, int n) {
    if (k > n) {
        for (int i = 1; i <= n; ++i) printf("%d ", x[i]);
        printf("\n");
        return;                      // 已放完 n 个皇后 ⇒ 一组解
    }
    for (int col = 1; col <= n; ++col) { // 每个递归帧独立保存循环变量
        x[k] = col;
        if (Place(k)) NQueens(k + 1, n);  // 满足约束才向下搜索，否则剪枝
    }
}
```

::: tip 工作示例 · 回溯剪枝
4 皇后从第一行逐列试放：放 (1,1) 后，第二行不能再放第 1 列（同列）也不能放第 2 列（主对角 `|1-2|=|1-2|`）；若整行都冲突则该分支回溯。最终得到全部合法布局（4 皇后有 2 解）。
:::

### 9.5 分支限界法（★★）
与回溯同围绕解空间树，但目标为"求一个最优解"，采用 FIFO 队列或**优先队列**（按收益上界或代价下界优先）管理活结点；用**限界函数**估计子树优劣，剪去不可能产生更优解的分支。效率取决于界的质量、搜索顺序及实例，不保证总比回溯快。常用于 0-1 背包、TSP 的最优解求解。

### 9.6 动态规划（★★★）
基本要素：**最优子结构** ＋ **重叠子问题**。设计步骤：定义状态 → 写状态转移方程 → 定边界 → 选计算序（自底向上或带备忘自顶向下）。
- 0-1 背包：$dp[i][c]= \max(dp[i- 1][c], dp[i- 1][c- w_{i}]+ v_{i})$。
- 最长公共子序列 LCS、矩阵连乘、Floyd（各顶点最短路）均属 DP。

<div class="study-case">

**例题 · 0-1 背包（DP）**

容量 `C=10`，物品 `(w,v)={(2,6),(2,3),(6,5),(5,4),(4,6)}`。`dp[i][c]` 表示前 `i` 件、容量限制 `c` 下的最大价值。

<details class="kb-reveal">
<summary>查看解析</summary>

状态转移：$dp[i][c]= \max(dp[i-1][c], dp[i-1][c-w_{i}]+ v_{i})$（$c \ge w_{i}$，否则沿用 `dp[i-1][c]`）；

边界 `dp[0][*]=0`。

填表后 `dp[5][10]=15`，对应选物品 **1、2、5**（重 $2+2+4=8 \le 10$，价值 `6+3+6=15`）。注意与"可拆背包"不同：0-1 背包每件只能选 0 或 1 次，可用动态规划，贪心（按 `v/w` 降序）不能保证最优。

</details>

</div>

::: danger 易错 · 算法范式
- 贪心 vs DP：都需最优子结构；但贪心每步不依赖子问题解（只看当前局部），DP 每步依赖子问题解。可拆背包按单位重量价值贪心得最优；0-1 背包该贪心不保证最优，可用动态规划、搜索或分支限界。
- 回溯常用深度优先求可行解或枚举全部解；分支限界常用 FIFO 队列或优先队列保存活结点，按上界/下界剪枝求最优解。二者开销依赖实例与界函数，不能保证谁总是更快。
- 分治通常适合独立子问题；朴素 Fibonacci 递归因重复求解同一子问题耗时指数级，记忆化或迭代能降为线性次基本运算。并非所有有重叠的递归都为指数级。
- 主定理先算 $c=\log_{b}a$，再与 `f(n)` 比阶；第 2 类别忘了 $\log^{k+1}n$。
- 红黑树"黑高一致"保证高度 $h\le 2\log_2(n+1)$，是工程首选；AVL 更平衡但增删旋转多。
:::

**试一试**　面额 1、3、4 的硬币数量不限，凑 6 时每次先拿大面额能保证枚数最少吗？

<details class="kb-reveal">
<summary>查看解析</summary>

不能。贪心得到 4 + 1 + 1，最优为 3 + 3。动态规划可枚举最后一枚，再比较剩余金额的最少枚数。

</details>

---

## 附录 A 公式与结论速查

| 类别 | 公式／结论 |
| --- | --- |
| 顺序表地址 | $LOC(a_i)=LOC(a_1)+(i-1)L$；二维默认 i/j 从 0：行优先 $base+(i \times n+j)L$、列优先 $base+(j \times m+i)L$；从 1 时改为 $(i-1) \times n+(j-1)$、$(j-1) \times m+(i-1)$ |
| 对称矩阵压缩 | 行优先、i/j/k 从 1：$k=\dfrac{i(i-1)}{2}+j$（$i\ge j$）；均从 0：$k=\dfrac{i(i+1)}{2}+j$ |
| 三对角／上三角压缩 | 三对角 i/j 从 1、k 从 0：$k=2i+j-3$；上三角 i/j/k 从 1：$k=\dfrac{(i-1)(2n-i+2)}{2}+(j-i+1)$ |
| 顺序表增删 | 平均移动 $n/2$、$\dfrac{n- 1}{2}$，$O(n)$ |
| 单链表插入 | 先 `s->next=p->next` 后 `p->next=s`；平均 $O(n)$ |
| 时间复杂度阶 | $O(1)<O(\log n)<O(n)<O(n\log n)<O(n^{2})<O(n^{3})<O(2^{n})$ |
| 循环队列 | 队空 `front==rear`；队满 `(rear+1)%MAX==front`；长度 `(rear-front+MAX)%MAX` |
| 串匹配 | BF $O(n \cdot m)$；KMP $O(n+m)$，`next[j]`=最长相等前后缀长+1 |
| 二叉树性质 | $n_{0}=n_{2}+1$；第 $i$ 层至多 $2^{i-1}$；深度 $k$ 时最多 $2^{k}-1$；完全树深度 $\lfloor\log_{2}n\rfloor+1$ |
| 哈夫曼 WPL | $WPL=\sum w_{i}l_{i}$（最小） |
| 折半查找 ASL | 等概率成功 $ASL\approx\log_{2}(n+1)-1$，$O(\log n)$；判定树高 $\lceil\log_{2}(n+1)\rceil$ |
| 分块查找 ASL | $L_{I}+ L_{S}$（索引＋块内）；二者均顺序查找时 $s= \sqrt{n}$ 最小 $\approx \sqrt{n}+ 1$ |
| AVL | 平衡因子 $BF \in\{-1,0,1\}$，失衡用 LL/RR/LR/RL 旋转，$O(\log n)$ |
| 哈希 ASL（链地址） | 等概率成功 $\approx 1+\dfrac{\alpha}{2}$（$\alpha$ 为装填因子） |
| 图 MST | Prim $O(V^{2})$、Kruskal $O(E \log E)$ |
| 图 最短路 | Dijkstra $O(V^{2})$（无负权）、Floyd $O(V^{3})$ |
| 排序（稳定且最坏不退化） | 归并排序 |
| 排序（不稳定） | 希尔、快速、简单选择、堆 |
| 分治主定理 | $T(n)=aT\left(\dfrac{n}{b}\right)+f(n)$，$c=\log_{b}a$；比阶定 $\Theta$ |
| 红黑树 | 5 性质保黑高一致；树高 $h \le 2\log_{2}(n+1)$（**上界，非约等于**），故查找 $O(\log n)$ |
| 贪心要素 | 贪心选择性质 ＋ 最优子结构 |
| 回溯解空间树 | 子集树 $2^{n}$ 叶、排列树 $n!$ 叶；约束/限界剪枝 |

## 附录 B 各章易错点速查

1. 数据结构＝逻辑结构（集合／线性／树／图）× 存储结构（顺序／链式／索引／散列）。
2. 算法 5 特性：有穷、确定、可行、输入、输出；复杂度看增长率而非具体步数。
3. 顺序表插入／删除需移动元素（平均 $O(n)$）；链表只需改指针但需先找前驱。
4. 单链表插入必须 `s->next=p->next` 在前、`p->next=s` 在后。
5. 循环队列队满用 `(rear+1)%MAX==front`，不能再用 `rear==front`（与队空冲突）。
6. 栈 LIFO、队列 FIFO；递归靠系统栈实现，可借栈改写为非递归。
7. KMP 用 next/nextval 避免主串回退，$O(n+m)$；next 为最长相等真前后缀长度 ＋1，nextval 在重复字符处继续回退。
8. 矩阵压缩先声明下标基准：二维地址默认 0 起；对称矩阵 1 起用 $k=i(i-1)/2+j$，三对角 i/j 从 1、k 从 0 用 $k=2i+j-3$。
9. 二叉树 $n_{0}=n_{2}+1$ 仅对二叉树成立；"先序＋后序"不能确定一棵二叉树。
10. 标识互异时，中序配合先序或后序可唯一还原普通二叉树。二叉排序树的中序遍历有序。
11. 哈夫曼树 WPL 最小但不唯一；编码为前缀码。
12. 遍历全图时 DFS/BFS 用邻接表为 $O(V+E)$，用邻接矩阵为 $O(V^2)$。Dijkstra 要求边权非负。
13. 拓扑排序顶点数 < n 说明有环；关键路径是最长路径（决定工期）。
14. 静态查找折半要求"有序 ＋ 顺序存储"；链表不能折半。
15. BST 可退化成单支，查找最坏 $O(n)$；实际用 AVL／B-树等平衡结构。
16. AVL 失衡四类：LL(右旋)／RR(左旋)／LR(先左后右)／RL(先右后左)。
17. B-树阶 m：最多 m−1 关键字、m 子树；B+树叶子串链表利于范围查询。
18. 哈希冲突不可避免；线性探测有聚集；链地址法 α 可 >1。
19. 排序稳定性：插／冒／归／基 稳，希／快／选／堆 不稳。
20. 快排最坏 $O(n^{2})$（已序且选端点轴）；堆排序最坏仍是 $O(n\log n)$。
21. 基数排序不比较关键字，靠分配-收集，适合定长码。
22. 外排序用多路归并 ＋ 最佳归并树减少 I/O 趟数。
23. 贪心与 DP 都利用最优子结构，贪心另需可安全的局部选择；分数背包允许分割、按单位价值贪心，一般 0-1 背包可用 DP 或搜索等方法精确求解。
24. 回溯（深度优先、求全部解）vs 分支限界（优先队列、求一个最优解）：后者求最优时更高效。
25. 分治通常适合独立子问题；朴素 Fibonacci 递归重复计算可改记忆化/DP，不能一概断定所有重叠子问题导致指数级。
26. 主定理先算 $c=\log_{b}a$ 再比阶；第 2 类莫忘 $\log^{k+1}n$。
27. 红黑树靠"黑高一致"保证高度 $h\le 2\log_{2}(n+1)$（**是上界**：由"根到叶的黑高相同 + 红节点不相邻"推出，最短路径至少含一半黑节点）；AVL 高度 $\le 1.44\log_{2}(n+2)$ 更平衡但增删旋转多，工程（如 Java HashMap、Linux CFS）多取红黑树。

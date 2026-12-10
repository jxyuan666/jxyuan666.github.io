---
title: "\u5E76\u884C\u53C2\u6570\u8BBE\u7F6E"
date: 2026-12-10
categories:
  - "VASP"
tags:
  - "DFT"
draft: false
---

## 并行

```latex
CORES = KPAR * NPAR * NCORE
```

* KPAR：K点并行组数，即把总核心分成KPAR个大组，同时并行计算不同的k点，优先改善，可以让vasp线性提速
* NPAR：能带并行组数，每个大组分成NPAR个小组，并行计算不同的电子能带
* NCORE：单条能带占用的核心数

所以下述写法

```txt
NCORE = 8
KPAR = 4
CORES=64
代表把申请的核数分成4个大组
四个大组分成2个小组
每个小组八核心计算能带

NCORE = 4
KPAR = 4
CORES = 64
代表申请的核数分成4个大组，并行计算k点
四个大组每个大组分成4个小组
每个小组4核心计算能带
```

## 注意

**优先提升KPAR，满足下面约束**

* KPAR整除总核数，也就是CORES / KPAR == 0
* 不能大于NKPTS，不可约K点，可以vasp_std --dry--run，去IBZKPT第二行查看
* 整除NKPTS

所以KPAR应该可以让CORES整除，还得整除NKPTS

所以64核的任务，NKPTS为4，那么他尽量设置成4(不超过不可约点数，并且可以让CORES整除)

**确定了KPAR，就知道了每组k点得到的核数`C_k = NCORES / KPAR`，此时按照下面方法选择NCORE**

`NCORE = /sqrt C_k`，即64/4再开根号，可以让能带并行与平面波并行最平衡

## 体系配置

64核；NKPTS=16



那么KPAR = 16

得到C_k = 64/16 = 4

所以NCORE = 4开根号 = 2

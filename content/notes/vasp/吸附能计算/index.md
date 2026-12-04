---
title: "\u5438\u9644\u80FD\u8BA1\u7B97"
date: 2026-12-04
categories:
  - "VASP"
tags:
  - "DFT"
draft: false
---

## 吸附能计算公式

$$
E_{\text{ads}} = E_{\text{ads+slab}} - E_{\text{slab}} - E_{\text{mol}}

$$

其中，Eads代表吸附能；Eads+slab代表整个吸附体系的能量；Eslab代表平板模型能量；Emol代表分子能量

## 吸附能计算流程

* 分子优化 --> 提取能量
* slab优化&scf --> 提取能量
* ads优化&scf --> 提取能量

* ads优化&scf --> CONTCAR画图

## 提取能量指令

```bash
grep "energy(sigma->0)" mol-opt/OUTCAR | tail -n 1
```

## 注意事项

* 只取零温外推能量energy(sigma->0)
* 没有离子步，不会出现reach required accuracy，需要查看OSZICAR，确认最后一步迭代步数小于NELM
* 赝势库版本一致
* K点slab跟ads一致
* vasp版本一致
* 核心参数：IVDW、PREC、LREAL、EDIFF、ENCUT一致

## 示例

1. mol能量

mol的incar参数：PREC=accu.；ENCUT=500；ISPIN=1；LREAL=.FALSE.

```bash
grep "energy(sigma->0)" OUTCAR | tail -n 1

energy  without entropy=     -109.67203482  energy(sigma->0) =     -109.67203482
```

2. slab能量

slab的incar参数：PREC=accu.；ENCUT=500；ISPIN=2；LREAL=.FALSE.

```bash
grep "energy(sigma->0)" OUTCAR | tail -n 1

energy  without entropy=     -200.17054234  energy(sigma->0) =     -200.17805471
```

3. ads能量

ads的incar参数：PREC=accu.；ENCUT=500；ISPIN=2；LREAL=.FALSE.

```bash
grep "energy(sigma->0)" OUTCAR | tail -n 1

energy  without entropy=     -311.07113436  energy(sigma->0) =     -311.07938000
```

即：

Eads+slab=-311.07938000

Emol=-109.67203482

Eslab=-200.17805471

Eads=Eads+slab -  Eslab -Emol = -1.22929047 eV

> 计算示例来自本科毕设分子吸附体系


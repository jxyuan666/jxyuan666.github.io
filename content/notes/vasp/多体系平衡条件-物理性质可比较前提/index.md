---
title: "快速收敛-自洽物理量可比"
date: 2026-12-10
categories:
  - "VASP"
tags:
  - "DFT"
draft: false
---

## 背景

研究目的如果是比较多个体系**在各自平衡条件下的物理性质**，那么结构优化阶段的**核心要求**是获取具有**足够几何精度的可靠平衡结构**；

后续性质计算阶段需要采用统一并且足够严格的电子结构计算参数，**两者不要求优化算法完全一致**

一句话总结：体系只要正常收敛到同一个EDIFFG，就可以进入自洽比较能量，不管设置的参数如何，例如IBRION，NFREE，EDIFF，NSW等，但是涉及到精度的参数要保持统一，也就是寻优的参数可以改

## 修改判据

incar参数能不能修改主要看参数性质以及当前为何不收敛原因

**不收敛原因**

| 状态                                                         | 原因                                   |
| ------------------------------------------------------------ | -------------------------------------- |
| DVE跑满但是不收敛                                            | 电子步自洽困难 -> 修改ALGO             |
| curvate频繁为大负值且step小于.01                             | 离子步长过大 -> 修改POTIM              |
| 电子步很快收敛，能量与力一致，但是上百步dis极小，dE只有0.5-2meV，最大受力还在0.1eV/angstrom | 体系存在大的刚度差 ->   切换IBRIOM算法 |

> step代表VASP预测当前搜索方向走到极小值所需的最佳步长倍数，最佳POTIM=当前POTIM*STEP

**参数性质**

| 参数类别          | INCAR参数                                                    | 对结果影响                                                  |
| ----------------- | ------------------------------------------------------------ | ----------------------------------------------------------- |
| 寻路/求解算法     | **IBRION、POTIM、ALGO、NELM...**                             | 只改变优化路径，不改变势能面和能量零点                      |
| 数值精度/网格     | LREAL、PREC、EDIFF...                                        | **改变实空间/倒空间或FFT网格，引入系统性能量偏移,建议一致** |
| 物理模型/哈密顿量 | ENCUT、KPOINTS、GGA、IVDW、ISMEAR、SIGMA、ISPIN、LSORBIT、IDIPOL、LDIPOL... | **直接改变物理势能面，平衡构型和电子结构，建议一致**        |

> 对于续算任务，如果只改正IBRION，POTIM等，结构收敛到同样标准，能量完全可以比较

## 示例

```bash
       N       E                     dE             d eps       ncg     rms          rms(c)
DAV:   1    -0.695983406175E+03    0.28610E-02   -0.74045E-01  3512   0.847E-01    0.275E-01
DAV:   2    -0.695985361039E+03   -0.19549E-02   -0.21801E-02  4128   0.175E-01    0.135E-01
DAV:   3    -0.695985353988E+03    0.70504E-05   -0.72709E-04  4600   0.412E-02    0.872E-02
DAV:   4    -0.695985380160E+03   -0.26172E-04   -0.15415E-04  3792   0.156E-02    0.234E-02
DAV:   5    -0.695985389955E+03   -0.97953E-05   -0.43280E-05  3560   0.749E-03
 231 F= -.71518718E+03 E0= -.71518718E+03  d E =-.166817E-02
 curvature:   9.92 expect dE= 0.166E+00 dE for cont linesearch  0.217E-02
 ZBRENT: bracketing found
 ZBRENT: interpolating
 opt :   2.3828  next Energy=  -715.187901 (dE=-0.239E-02)
 bond charge predicted
       N       E                     dE             d eps       ncg     rms          rms(c)
DAV:   1    -0.695985486109E+03   -0.10595E-03   -0.33769E-01  3528   0.572E-01    0.178E-01
DAV:   2    -0.695986375280E+03   -0.88917E-03   -0.99813E-03  4120   0.119E-01    0.943E-02
DAV:   3    -0.695986366675E+03    0.86051E-05   -0.32998E-04  4568   0.274E-02    0.625E-02
DAV:   4    -0.695986376764E+03   -0.10090E-04   -0.77216E-05  3640   0.116E-02    0.169E-02
DAV:   5    -0.695986381785E+03   -0.50205E-05   -0.20106E-05  2992   0.533E-03
 232 F= -.71518793E+03 E0= -.71518793E+03  d E =-.241951E-02
 curvature:  -0.85 expect dE=-0.558E-02 dE for cont linesearch -0.665E-06
 trial: gam= 3.41499 g(F)=  0.654E-02 g(S)=  0.000E+00 ort = 0.696E-04 (trialstep = 0.480E-01)
 search vector abs. value=  0.796E-01
 bond charge predicted
       N       E                     dE             d eps       ncg     rms          rms(c)
DAV:   1    -0.695986652800E+03   -0.27604E-03   -0.54540E-03  3536   0.728E-02    0.206E-02
DAV:   2    -0.695986666367E+03   -0.13567E-04   -0.15839E-04  3984   0.159E-02    0.138E-02
DAV:   3    -0.695986666040E+03    0.32691E-06   -0.43939E-06  2140   0.371E-03
 233 F= -.71518824E+03 E0= -.71518824E+03  d E =-.310236E-03
 ZBRENT: can't locate minimum, use default step
 trial-energy change:   -0.000310  1 .order   -0.000310   -0.000325   -0.000295
 step:   0.1920(harm=  0.5207)  dis= 0.00228  next Energy=  -715.189698 (dE=-0.176E-02)
 bond charge predicted
       N       E                     dE             d eps       ncg     rms          rms(c)
DAV:   1    -0.695987226568E+03   -0.56020E-03   -0.49125E-02  3512   0.219E-01    0.696E-02
DAV:   2    -0.695987351646E+03   -0.12508E-03   -0.14061E-03  4144   0.447E-02    0.346E-02
DAV:   3    -0.695987352790E+03   -0.11438E-05   -0.46694E-05  3912   0.106E-02
 234 F= -.71518901E+03 E0= -.71518901E+03  d E =-.107523E-02
 curvature:  -1.58 expect dE=-0.555E-02 dE for cont linesearch -0.375E-03
 ZBRENT: increasing intervall
 opt :   0.4799  next Energy=  -715.189743 (dE=-0.181E-02)
 bond charge predicted
```

* curvate正负反复改变
* step小

IBRION算法进入钙钛矿体系刚性共价键+柔性有机分子转动构成的高曲率狭窄峡谷，丧失跨步能力

**incar修改**

```txt
SYSTEM = PBI/FAI-TERMINAL-RELAX

#泛函
GGA = PE

#全局精度
ENCUT = 500
PREC = ACCURATE
LREAL = Auto

#电子步
EDIFF = 1E-5
NELM = 150
ALGO = Normal
ISMEAR = 0
SIGMA = 0.05

#离子步
EDIFFG = -0.02
NSW = 300
#IBRION = 2
IBRION = 1
#POTIM=0.5
POTIM = 0.2
ISIF = 2

#体系特调
IVDW = 12
IDIPOL = 3
LDIPOL = .TRUE.

#并行加速
LWAVE = .FALSE.
LCHARG = .FALSE.
NCORE = 8
KPAR = 4
```

调整离子步优化算法为IBRION=1，辅助POTIM=0.2优化incar

**结果**

```bash
(base) [mcli2@login03 PBI-TERMINAL-WOIVDW-RUN2]$ grep "FORCES: max atom" OUTCAR
  FORCES: max atom, RMS     0.075006    0.021892
  FORCES: max atom, RMS     0.049518    0.013768
  FORCES: max atom, RMS     0.037687    0.011542
  FORCES: max atom, RMS     0.017129    0.005980
(base) [mcli2@login03 PBI-TERMINAL-WOIVDW-RUN2]$ grep "reached required accuracy" OUTCAR
 reached required accuracy - stopping structural energy minimisation
```


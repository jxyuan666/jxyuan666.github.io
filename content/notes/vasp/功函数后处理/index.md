---
title: "\u529F\u51FD\u6570\u540E\u5904\u7406"
date: 2026-12-05
categories:
  - "VASP"
tags:
  - "DFT"
draft: false
---

## 功函数计算公式

<center>Φ = E_vac - E_F

其中E-vac为真空能级，E-F为费米能级（OUTCAR），E-vac为顶表面外侧真空平台的平面平均静电式（LOCPOT）

更新[来自2026/12/29]：直接vaspkit-->426-->3即可，从输出中读取WF，PLANAR_AVERAGE.dat辅助判断偶极修正是否成功校正平台，而没有出现平台歪斜。

## 数据提取过程

### E-F提取过程

```bash
grep "aborting loop because EDIFF is reached" OUTCAR && grep "E-fermi" OUTCAR | tail -n 1

------------------------ aborting loop because EDIFF is reached ----------------------------------------
 E-fermi :  -0.2195     XC(G=0):  -5.2690     alpha+bet : -4.3635
```

**E-fermi=-0.2195**

### E-vac提取过程

```bash
vaspkit --> 426 --> 3
#得到PLANAR_AVERAGE.dat文件
```

```bash
awk '$1>=22.5 && $1<=25.0 {printf "z=%6.2f A V=%10.5f eV\n", $1, $2; sum+=$2; n++} END {printf "E_vac = %.4f eV\n", sum/n}' PLANAR_AVERAGE.dat
```

```txt
output:
z= 22.53 A   V=   4.17499 eV
z= 22.60 A   V=   4.17541 eV
z= 22.67 A   V=   4.17574 eV
z= 22.74 A   V=   4.17604 eV
z= 22.81 A   V=   4.17627 eV
z= 22.87 A   V=   4.17649 eV
z= 22.94 A   V=   4.17665 eV
z= 23.01 A   V=   4.17681 eV
z= 23.08 A   V=   4.17694 eV
z= 23.15 A   V=   4.17706 eV
z= 23.21 A   V=   4.17715 eV
z= 23.28 A   V=   4.17724 eV
z= 23.35 A   V=   4.17732 eV
z= 23.42 A   V=   4.17739 eV
z= 23.49 A   V=   4.17745 eV
z= 23.55 A   V=   4.17752 eV
z= 23.62 A   V=   4.17757 eV
z= 23.69 A   V=   4.17762 eV
z= 23.76 A   V=   4.17767 eV
z= 23.83 A   V=   4.17772 eV
z= 23.89 A   V=   4.17776 eV
z= 23.96 A   V=   4.17781 eV
z= 24.03 A   V=   4.17785 eV
z= 24.10 A   V=   4.17789 eV
z= 24.17 A   V=   4.17793 eV
z= 24.24 A   V=   4.17797 eV
z= 24.30 A   V=   4.17801 eV
z= 24.37 A   V=   4.17805 eV
z= 24.44 A   V=   4.17808 eV
z= 24.51 A   V=   4.17812 eV
z= 24.58 A   V=   4.17815 eV
z= 24.64 A   V=   4.17819 eV
z= 24.71 A   V=   4.17823 eV
z= 24.78 A   V=   4.17826 eV
z= 24.85 A   V=   4.17829 eV
z= 24.92 A   V=   4.17833 eV
z= 24.98 A   V=   4.17836 eV
E_vac = 4.1774 eV
```

上述指令代表，从第一行挑出大于等于22.5并且小于25的数据行，并且逐行打印第一列和第二列数据，最终将第一列数值累加并除以数据点数目，得到均值

```bash
phi = E-vac - E-fermi
phi = 4.1774 - (-0.2195) = 4.3969 eV
```

> 上述数值为复现[含磺酰胺基团分子吸附于 FAPbI₃钙钛矿表面效应的第一性原理研究 --- Investigation of the Effect of Molecules Containing Sulfonamide Moiety Adsorbed on the FAPbI3 Perovskite Surface: A First-Principles Study](https://www.mdpi.com/1420-3049/30/11/2463)文章的FI-I数据

> 下面数值为Pb-I的功函数：
>
> phi = E-vac - E-F
>
> phi = 4.3415 eV - （-0.4542 eV） = 4.7957 eV

符合趋势

## 数值绘图

直接拖到ORIGIN中，以distance为X列，以PLANAR-AVERAGE-POTENTIOL为Y列绘制得到

其中靠近底层原子的最近的平台是算表面吸附功函数使用的功函数数值

而远离底层原子的平台是周期性条件下，底层原子下面的功函数数值

因此计算表面吸附功函数，就读取靠近底面的最近的平台的数值

![功函数](images/%E5%8A%9F%E5%87%BD%E6%95%B0.png)

上述awk公式即为：**从钙钛矿表面到偶极修正留出安全距离的这段空间**的能级数值，取平均值后作为真空能级数值。

**<font color=red> 注意指定上下限很可能换个体系就不靠谱了，因此采用斜率定义最稳妥，即跨过最后一道谷变为平缓的区域为下限。平缓即将爬升的区域为上限</font>**

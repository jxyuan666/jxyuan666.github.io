---
title: "\u529F\u51FD\u6570\u590D\u73B02"
date: 2026-12-14
categories:
  - "VASP"
tags:
  - "DFT"
draft: false
---

## 复现文献

 Yang et al., *Investigation of the Effect of Molecules Containing Sulfonamide Moiety Adsorbed on the FAPbI₃ Perovskite Surface: A First-Principles Study*, Molecules, 2025, 30, 2463. DOI: 10.3390/molecules30112463

**待复现参数**

| 体系         | 复现  | 功函数 |
| ------------ | ----- | ------ |
| PbI2终止面   | 5.102 | 5.752  |
| PbI2@H4N2O2S |       | 5.514  |
| FAI终止面    | 4.735 | 4.811  |
| FAI@H4N2O2S  |       | 4.619  |

## 1、bulk优化

作者研究的是α相FAPbI3，晶格常数为The calculated lattice constants of the α-FAPbI₃ are a = 6.369 Å, b = 6.425 Å, and c = 6.402 Å.

![FAPbI3晶胞](images/FAPbI3%E6%99%B6%E8%83%9E.png)

**incar**

incar参数原文设置，详细如下：

```txt
SYSTEM = FAPBI3-RELAX

#泛函指认
GGA = PE

#全局精度
ENCUT = 500
PREC = ACCURATE
LREAL = .FALSE.

#电子步
EDIFF = 1E-5
NELM = 150
ALGO = Normal
ISMEAR = 0
SIGMA = 0.05

#离子步
EDIFFG = -0.02
NSW = 300
IBRION = 2
ISIF = 3

#体系特调
IVDW = 12

#并行加速
LWAVE = .FALSE.
LCHARG = .FALSE.
NCORE = 8
KPAR = 4
```

**KPOINTS**

参照原文设置：

```bash
N = (2π/a) / (2π * ρ)
ρ = 8 * 6.4 = 0.02
```

```txt
FAPBI3-RELAX
0
Gamma
8 8 8
0 0 0
```

**POTCAR**

使用超算集群PBE54经由VASPKIT生成

```bash
echo 103 | vaspkit
```

**优化结果**

```bash
grep "reached required accuracy" OUTCAR

reached required accuracy - stopping structural energy minimisation
```



## 2、分子结构

作者使用了三种分子，分别是H4N2O2S,CH8N4O3S,C2H12N6O4S，后称MOL1,MOL2,MOL3

结构为：

![MOL123](images/MOL123.png)

![H4N2O2S结构](images/H4N2O2S%E7%BB%93%E6%9E%84.png)

为了追求最快复现原文数值趋势，仅使用最小分子MOL1进行优化

**incar**

```bash
SYSTEM = MOLECULE-RELAX

#泛函
GGA = PE

#精度
ENCUT = 500
PREC = ACCURACY
LREAL = .FALSE.

#电子步
EDIFF = 1E-5
NELM = 150
ALGO = Normal
ISMAER = 0
SIGMA = 0.05

#离子步
IBRION = 2
NSW = 300
EDIFFG = -0.02
ISIF = 2

#体系特调
ISPIN = 1
ISYM = 0

#加速
LWAVE = .FALSE.
LCHARG = .FALSE.
NCORE = 8
```

**KPOINTS**

```ttx
MOLECULE-RELAX
0
Gamma
1 1 1
0 0 0
```

**POTCAR**

PBE54生成

**优化结果**

```bash
grep "reached required accuracy" OUTCAR
reached required accuracy - stopping structural energy minimisation
```



## 3、slab优化

将优化后的CONTCAR晶胞下载下来作为切面的原始晶胞，并且按照原文设置：

```txt
切割面：（001）
SLAB模型：2*2*2
原子层数：7
真空层厚度：15 Angstrom
KPOINTS：2*2*1
固定原子层：底部四层
弛豫原子层：上面三层
```

![FAI-terminal](images/FAI-terminal.png)

![PbI-terminal](images/PbI-terminal.png)

固定底四层：

```bash
使用python完成，最终效果：

FAPbI3 (001) FAI-terminated 7-layer slab: bottom 4 layers fixed (F), top 3 layers relaxed (T)
1.00000000000000
     12.8996000000      0.0000000000      0.0000000000
      0.0000000000     12.5463000000      0.0000000000
      0.0000000000      0.0000000000     34.0502000000
    Pb     I     C     N     H
    12    40    16    32    80
Selective dynamics
Direct
      0.0000000000      0.4912700000      0.0932500000   F   F   F
      0.5000000000      0.4912700000      0.0932500000   F   F   F
      0.0000000000      0.9912700000      0.0932500000   F   F   F
      0.5000000000      0.9912700000      0.0932500000   F   F   F
      0.0000000000      0.4912700000      0.2797400000   F   F   F
      0.5000000000      0.4912700000      0.2797400000   F   F   F
      0.0000000000      0.9912700000      0.2797400000   F   F   F
      0.5000000000      0.9912700000      0.2797400000   F   F   F
      0.0000000000      0.4912700000      0.4662300000   T   T   T
      0.5000000000      0.4912700000      0.4662300000   T   T   T
      0.0000000000      0.9912700000      0.4662300000   T   T   T
      0.5000000000      0.9912700000      0.4662300000   T   T   T
      0.0000000000      0.4692200000      0.0000000000   F   F   F
      0.5000000000      0.4692200000      0.0000000000   F   F   F
      0.0000000000      0.9692200000      0.0000000000   F   F   F
      0.5000000000      0.9692200000      0.0000000000   F   F   F
      0.2500000000      0.0000500000      0.0932500000   F   F   F
      0.7500000000      0.0000500000      0.0932500000   F   F   F
      0.0000000000      0.2398900000      0.0932500000   F   F   F
      0.5000000000      0.2398900000      0.0932500000   F   F   F
      0.2500000000      0.5000500000      0.0932500000   F   F   F
      0.7500000000      0.5000500000      0.0932500000   F   F   F
      0.0000000000      0.7398900000      0.0932500000   F   F   F
      0.5000000000      0.7398900000      0.0932500000   F   F   F
      0.0000000000      0.4692200000      0.1864900000   F   F   F
      0.5000000000      0.4692200000      0.1864900000   F   F   F
      0.0000000000      0.9692200000      0.1864900000   F   F   F
      0.5000000000      0.9692200000      0.1864900000   F   F   F
      0.2500000000      0.0000500000      0.2797400000   F   F   F
      0.7500000000      0.0000500000      0.2797400000   F   F   F
      0.0000000000      0.2398900000      0.2797400000   F   F   F
      0.5000000000      0.2398900000      0.2797400000   F   F   F
      0.2500000000      0.5000500000      0.2797400000   F   F   F
      0.7500000000      0.5000500000      0.2797400000   F   F   F
      0.0000000000      0.7398900000      0.2797400000   F   F   F
      0.5000000000      0.7398900000      0.2797400000   F   F   F
      0.0000000000      0.4692200000      0.3729800000   T   T   T
      0.5000000000      0.4692200000      0.3729800000   T   T   T
      0.0000000000      0.9692200000      0.3729800000   T   T   T
      0.5000000000      0.9692200000      0.3729800000   T   T   T
      0.2500000000      0.0000500000      0.4662300000   T   T   T
      0.7500000000      0.0000500000      0.4662300000   T   T   T
      0.0000000000      0.2398900000      0.4662300000   T   T   T
      0.5000000000      0.2398900000      0.4662300000   T   T   T
      0.2500000000      0.5000500000      0.4662300000   T   T   T
      0.7500000000      0.5000500000      0.4662300000   T   T   T
      0.0000000000      0.7398900000      0.4662300000   T   T   T
      0.5000000000      0.7398900000      0.4662300000   T   T   T
      0.0000000000      0.4692200000      0.5594700000   T   T   T
      0.5000000000      0.4692200000      0.5594700000   T   T   T
      0.0000000000      0.9692200000      0.5594700000   T   T   T
      0.5000000000      0.9692200000      0.5594700000   T   T   T
      0.2500000000      0.2690500000      0.0000000000   F   F   F
      0.7500000000      0.2690500000      0.0000000000   F   F   F
      0.2500000000      0.7690500000      0.0000000000   F   F   F
      0.7500000000      0.7690500000      0.0000000000   F   F   F
      0.2500000000      0.2690500000      0.1864900000   F   F   F
      0.7500000000      0.2690500000      0.1864900000   F   F   F
      0.2500000000      0.7690500000      0.1864900000   F   F   F
      0.7500000000      0.7690500000      0.1864900000   F   F   F
      0.2500000000      0.2690500000      0.3729800000   T   T   T
      0.7500000000      0.2690500000      0.3729800000   T   T   T
      0.2500000000      0.7690500000      0.3729800000   T   T   T
      0.7500000000      0.7690500000      0.3729800000   T   T   T
      0.2500000000      0.2690500000      0.5594700000   T   T   T
      0.7500000000      0.2690500000      0.5594700000   T   T   T
      0.2500000000      0.7690500000      0.5594700000   T   T   T
      0.7500000000      0.7690500000      0.5594700000   T   T   T
      0.1596900000      0.2212600000      0.0000000000   F   F   F
      0.3403100000      0.2212600000      0.0000000000   F   F   F
      0.6596900000      0.2212600000      0.0000000000   F   F   F
      0.8403100000      0.2212600000      0.0000000000   F   F   F
      0.1596900000      0.7212600000      0.0000000000   F   F   F
      0.3403100000      0.7212600000      0.0000000000   F   F   F
      0.6596900000      0.7212600000      0.0000000000   F   F   F
      0.8403100000      0.7212600000      0.0000000000   F   F   F
      0.1596900000      0.2212600000      0.1864900000   F   F   F
      0.3403100000      0.2212600000      0.1864900000   F   F   F
      0.6596900000      0.2212600000      0.1864900000   F   F   F
      0.8403100000      0.2212600000      0.1864900000   F   F   F
      0.1596900000      0.7212600000      0.1864900000   F   F   F
      0.3403100000      0.7212600000      0.1864900000   F   F   F
      0.6596900000      0.7212600000      0.1864900000   F   F   F
      0.8403100000      0.7212600000      0.1864900000   F   F   F
      0.1596900000      0.2212600000      0.3729800000   T   T   T
      0.3403100000      0.2212600000      0.3729800000   T   T   T
      0.6596900000      0.2212600000      0.3729800000   T   T   T
      0.8403100000      0.2212600000      0.3729800000   T   T   T
      0.1596900000      0.7212600000      0.3729800000   T   T   T
      0.3403100000      0.7212600000      0.3729800000   T   T   T
      0.6596900000      0.7212600000      0.3729800000   T   T   T
      0.8403100000      0.7212600000      0.3729800000   T   T   T
      0.1596900000      0.2212600000      0.5594700000   T   T   T
      0.3403100000      0.2212600000      0.5594700000   T   T   T
      0.6596900000      0.2212600000      0.5594700000   T   T   T
      0.8403100000      0.2212600000      0.5594700000   T   T   T
      0.1596900000      0.7212600000      0.5594700000   T   T   T
      0.3403100000      0.7212600000      0.5594700000   T   T   T
      0.6596900000      0.7212600000      0.5594700000   T   T   T
      0.8403100000      0.7212600000      0.5594700000   T   T   T
      0.1503200000      0.1405100000      0.0000000000   F   F   F
      0.3496800000      0.1405100000      0.0000000000   F   F   F
      0.6503200000      0.1405100000      0.0000000000   F   F   F
      0.8496800000      0.1405100000      0.0000000000   F   F   F
      0.0950100000      0.2677600000      0.0000000000   F   F   F
      0.4049900000      0.2677600000      0.0000000000   F   F   F
      0.5950100000      0.2677600000      0.0000000000   F   F   F
      0.9049900000      0.2677600000      0.0000000000   F   F   F
      0.2500000000      0.3561200000      0.0000000000   F   F   F
      0.7500000000      0.3561200000      0.0000000000   F   F   F
      0.1503200000      0.6405100000      0.0000000000   F   F   F
      0.3496800000      0.6405100000      0.0000000000   F   F   F
      0.6503200000      0.6405100000      0.0000000000   F   F   F
      0.8496800000      0.6405100000      0.0000000000   F   F   F
      0.0950100000      0.7677600000      0.0000000000   F   F   F
      0.4049900000      0.7677600000      0.0000000000   F   F   F
      0.5950100000      0.7677600000      0.0000000000   F   F   F
      0.9049900000      0.7677600000      0.0000000000   F   F   F
      0.2500000000      0.8561200000      0.0000000000   F   F   F
      0.7500000000      0.8561200000      0.0000000000   F   F   F
      0.1503200000      0.1405100000      0.1864900000   F   F   F
      0.3496800000      0.1405100000      0.1864900000   F   F   F
      0.6503200000      0.1405100000      0.1864900000   F   F   F
      0.8496800000      0.1405100000      0.1864900000   F   F   F
      0.0950100000      0.2677600000      0.1864900000   F   F   F
      0.4049900000      0.2677600000      0.1864900000   F   F   F
      0.5950100000      0.2677600000      0.1864900000   F   F   F
      0.9049900000      0.2677600000      0.1864900000   F   F   F
      0.2500000000      0.3561200000      0.1864900000   F   F   F
      0.7500000000      0.3561200000      0.1864900000   F   F   F
      0.1503200000      0.6405100000      0.1864900000   F   F   F
      0.3496800000      0.6405100000      0.1864900000   F   F   F
      0.6503200000      0.6405100000      0.1864900000   F   F   F
      0.8496800000      0.6405100000      0.1864900000   F   F   F
      0.0950100000      0.7677600000      0.1864900000   F   F   F
      0.4049900000      0.7677600000      0.1864900000   F   F   F
      0.5950100000      0.7677600000      0.1864900000   F   F   F
      0.9049900000      0.7677600000      0.1864900000   F   F   F
      0.2500000000      0.8561200000      0.1864900000   F   F   F
      0.7500000000      0.8561200000      0.1864900000   F   F   F
      0.1503200000      0.1405100000      0.3729800000   T   T   T
      0.3496800000      0.1405100000      0.3729800000   T   T   T
      0.6503200000      0.1405100000      0.3729800000   T   T   T
      0.8496800000      0.1405100000      0.3729800000   T   T   T
      0.0950100000      0.2677600000      0.3729800000   T   T   T
      0.4049900000      0.2677600000      0.3729800000   T   T   T
      0.5950100000      0.2677600000      0.3729800000   T   T   T
      0.9049900000      0.2677600000      0.3729800000   T   T   T
      0.2500000000      0.3561200000      0.3729800000   T   T   T
      0.7500000000      0.3561200000      0.3729800000   T   T   T
      0.1503200000      0.6405100000      0.3729800000   T   T   T
      0.3496800000      0.6405100000      0.3729800000   T   T   T
      0.6503200000      0.6405100000      0.3729800000   T   T   T
      0.8496800000      0.6405100000      0.3729800000   T   T   T
      0.0950100000      0.7677600000      0.3729800000   T   T   T
      0.4049900000      0.7677600000      0.3729800000   T   T   T
      0.5950100000      0.7677600000      0.3729800000   T   T   T
      0.9049900000      0.7677600000      0.3729800000   T   T   T
      0.2500000000      0.8561200000      0.3729800000   T   T   T
      0.7500000000      0.8561200000      0.3729800000   T   T   T
      0.1503200000      0.1405100000      0.5594700000   T   T   T
      0.3496800000      0.1405100000      0.5594700000   T   T   T
      0.6503200000      0.1405100000      0.5594700000   T   T   T
      0.8496800000      0.1405100000      0.5594700000   T   T   T
      0.0950100000      0.2677600000      0.5594700000   T   T   T
      0.4049900000      0.2677600000      0.5594700000   T   T   T
      0.5950100000      0.2677600000      0.5594700000   T   T   T
      0.9049900000      0.2677600000      0.5594700000   T   T   T
      0.2500000000      0.3561200000      0.5594700000   T   T   T
      0.7500000000      0.3561200000      0.5594700000   T   T   T
      0.1503200000      0.6405100000      0.5594700000   T   T   T
      0.3496800000      0.6405100000      0.5594700000   T   T   T
      0.6503200000      0.6405100000      0.5594700000   T   T   T
      0.8496800000      0.6405100000      0.5594700000   T   T   T
      0.0950100000      0.7677600000      0.5594700000   T   T   T
      0.4049900000      0.7677600000      0.5594700000   T   T   T
      0.5950100000      0.7677600000      0.5594700000   T   T   T
      0.9049900000      0.7677600000      0.5594700000   T   T   T
      0.2500000000      0.8561200000      0.5594700000   T   T   T
      0.7500000000      0.8561200000      0.5594700000   T   T   T
```

**incar**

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
IBRION = 2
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

**KPOINTS**

> pho = 0.02 -> N = 1/(12*0.02) = 1.47 = 2

```bash
PBI/FAI-TERMINAL RELAX
0
Gamma
2 2 1
0 0 0
```

**POTCAR**

生成

**最终结果**

```bash
(base) [mcli2@login05 FAI-TERMINAL-WOIVDW]$ grep "reached required accuracy" OUTCAR
 reached required accuracy - stopping structural energy minimisation
 # FAI面正常收敛
```

```bash
# PBI面修改了incar参数：IBRION=2 --> IBRION = 1; POTIM = 0.2
(base) [mcli2@login05 PBI-TERMINAL-WOIVDW-RUN2]$ grep "reached required accuracy" OUTCAR
 reached required accuracy - stopping structural energy minimisation
```

**加了不带IVDW的消融对比**

```incar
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
IBRION = 2
ISIF = 2

#体系特调
IDIPOL = 3
LDIPOL = .TRUE.

#并行加速
LWAVE = .FALSE.
LCHARG = .FALSE.
NCORE = 4
KPAR = 4
```

**结果**

```bash
#诊断
FAI-WOIVDW
#最大受力原子
grep "FORCES: max atom" OUTCAR | tail -n 20

  FORCES: max atom, RMS     0.050611    0.020532
  FORCES: max atom, RMS     0.072118    0.028207
  FORCES: max atom, RMS     0.071224    0.022040
  FORCES: max atom, RMS     0.076259    0.022715
  FORCES: max atom, RMS     0.049187    0.017867
  FORCES: max atom, RMS     0.110707    0.033047
  FORCES: max atom, RMS     0.096247    0.028912
  FORCES: max atom, RMS     0.054672    0.019621
  FORCES: max atom, RMS     0.097508    0.033473
  FORCES: max atom, RMS     0.050431    0.020568
  FORCES: max atom, RMS     0.042529    0.013461
  FORCES: max atom, RMS     0.039363    0.014673
  FORCES: max atom, RMS     0.039015    0.012919
  FORCES: max atom, RMS     0.043615    0.017894
  FORCES: max atom, RMS     0.061098    0.022576
  FORCES: max atom, RMS     0.056761    0.021172
  FORCES: max atom, RMS     0.042521    0.017348
  FORCES: max atom, RMS     0.047254    0.014392
  FORCES: max atom, RMS     0.105931    0.029435
  FORCES: max atom, RMS     0.065794    0.017492
#能量变化
 147 F= -.85315584E+03 E0= -.85315584E+03  d E =-.175729E-02
 148 F= -.85315631E+03 E0= -.85315631E+03  d E =-.222755E-02
 149 F= -.85315749E+03 E0= -.85315749E+03  d E =-.118008E-02
 150 F= -.85315812E+03 E0= -.85315812E+03  d E =-.181153E-02
 151 F= -.85315926E+03 E0= -.85315926E+03  d E =-.113550E-02
 152 F= -.85315982E+03 E0= -.85315982E+03  d E =-.170347E-02
 153 F= -.85316041E+03 E0= -.85316041E+03  d E =-.589506E-03
 154 F= -.85316153E+03 E0= -.85316153E+03  d E =-.170377E-02
 155 F= -.85316098E+03 E0= -.85316098E+03  d E =-.115528E-02
 156 F= -.85316179E+03 E0= -.85316179E+03  d E =-.196242E-02
 157 F= -.85316222E+03 E0= -.85316222E+03  d E =-.430994E-03
 158 F= -.85316244E+03 E0= -.85316244E+03  d E =-.652150E-03
 159 F= -.85316276E+03 E0= -.85316276E+03  d E =-.321276E-03
 160 F= -.85316330E+03 E0= -.85316330E+03  d E =-.860572E-03
 161 F= -.85316334E+03 E0= -.85316334E+03  d E =-.906474E-03
 162 F= -.85316356E+03 E0= -.85316356E+03  d E =-.211834E-03
 163 F= -.85316409E+03 E0= -.85316409E+03  d E =-.741998E-03
 164 F= -.85316477E+03 E0= -.85316477E+03  d E =-.142555E-02
 165 F= -.85316451E+03 E0= -.85316451E+03  d E =-.116422E-02
 166 F= -.85316493E+03 E0= -.85316493E+03  d E =-.158770E-02
#位移变化
grep "dis" run.log | tail -n 20
step:   0.3406(harm=  0.6741)  dis= 0.01739  next Energy=  -853.115726 (dE=-0.693E-02)
 step:   0.5966(harm=  0.5966)  dis= 0.00976  next Energy=  -853.116737 (dE=-0.176E-02)
 step:   0.5054(harm=  0.5054)  dis= 0.00971  next Energy=  -853.119177 (dE=-0.231E-02)
 step:   0.5900(harm=  0.5900)  dis= 0.00680  next Energy=  -853.120854 (dE=-0.145E-02)
 step:   0.4504(harm=  1.0300)  dis= 0.00924  next Energy=  -853.124639 (dE=-0.371E-02)
 step:   0.1916(harm=  0.9209)  dis= 0.01061  next Energy=  -853.130361 (dE=-0.647E-02)
 step:   0.4098(harm=  0.4098)  dis= 0.01199  next Energy=  -853.131520 (dE=-0.287E-02)
 step:   0.4498(harm=  0.6092)  dis= 0.01428  next Energy=  -853.135786 (dE=-0.385E-02)
 step:   0.4185(harm=  0.5776)  dis= 0.01192  next Energy=  -853.139372 (dE=-0.300E-02)
 step:   0.8007(harm=  1.0121)  dis= 0.01981  next Energy=  -853.145345 (dE=-0.547E-02)
 step:   0.3284(harm=  0.4094)  dis= 0.01314  next Energy=  -853.150018 (dE=-0.360E-02)
 step:   0.7278(harm=  0.7278)  dis= 0.01696  next Energy=  -853.154252 (dE=-0.329E-02)
 step:   0.4099(harm=  0.4099)  dis= 0.01197  next Energy=  -853.156398 (dE=-0.232E-02)
 step:   0.5492(harm=  0.5492)  dis= 0.01253  next Energy=  -853.158041 (dE=-0.173E-02)
 step:   0.7708(harm=  0.7708)  dis= 0.00619  next Energy=  -853.159924 (dE=-0.180E-02)
 step:   0.2882(harm=  0.4303)  dis= 0.00541  next Energy=  -853.161753 (dE=-0.193E-02)
 step:   0.3547(harm=  0.3547)  dis= 0.00143  next Energy=  -853.162460 (dE=-0.674E-03)
 step:   0.7500(harm=  1.1216)  dis= 0.00198  next Energy=  -853.163500 (dE=-0.106E-02)
 step:   0.2016(harm=  0.6275)  dis= 0.00145  next Energy=  -853.164709 (dE=-0.137E-02)
 step:   0.4081(harm=  0.4081)  dis= 0.00201  next Energy=  -853.165504 (dE=-0.572E-03)
```



## 4、SLAB自洽

两个slab平板模型均已收敛，下面进行自洽运算，并且开启LVHAR=TRUE输出静电势

```bash
cp CONTCAR POSCAR
```

```txt
KPOINTS:
FAI/PBI-SCF
0
Gamma
2 2 1
0 0 0
```

```txt
incar:
SYSTEM = FAI/PBI-SCF

#泛函
GGA = PE

#精度
ENCUT = 500
PREC = ACCURACTE
LREAL = .FALSE.

#电子步
EDIFFG = 1E-5
NELM = 150
ISMEAR = 0
SIGMA = 0.05
ALGO = Normal

#离子步
IBRION = -1
NSW = 0

#体系特调
IVDW = 12
LDIPOL = .TRUE.
IDIPOL =3
LVHAR = .TRUE.

#并行加速
LWAVE = .FALSE.
LCHARG = .TRUE.
NCORE = 8
KPAR = 4
```

```POTCAR
POTCAR
PBE54生成
```

**结果**

**FAI**

```txt
(base) [mcli2@login05 FAI]$ grep "E-fermi" OUTCAR
 E-fermi :  -0.3422     XC(G=0):  -5.2511     alpha+bet : -4.5860

vaspkit-->426-->3：.dat绘图，得到E-vac为4.393
φ = E-vac - E-fermi = 4.393 - (-0.342) = 4.735 eV
```

![FAI-E-vac](images/FAI-E-vac.png)

**PBI**

```bash
(base) [mcli2@login05 PBI]$ grep "E-fermi" OUTCAR
 E-fermi :  -0.4942     XC(G=0):  -5.3610     alpha+bet : -4.7960
 
 vaspkit-->426-->3：.dat绘图，得到E-vac为4.609
 φ = E-vac - E-fermi = 4.609 - (-0.492) = 5.102 eV
```

![PBI-E-vac](images/PBI-E-vac.png)

## 5、吸附体系构建

参照原文平行与垂直构型 && 与原文中测试过的最低能量位点

**收敛情况说明**

| 体系              | 收敛                             |
| ----------------- | -------------------------------- |
| FAI-parallel      | T                                |
| FAI-perpendicular | T                                |
| PbI-parallel      | **<font color = green>T</font>** |
| PbI-perpendicular | **<font color = green>T</font>** |

```bash
# FAI-para
(base) [mcli2@login01 FAI-para-final]$ grep "reached required accuracy" OUTCAR
 reached required accuracy - stopping structural energy minimisation
 
# FAI-perp
(base) [mcli2@login01 FAI-perp-final]$ grep "reached required accuracy" OUTCAR
 reached required accuracy - stopping structural energy minimisation
 
 #PbI-para
 (base) [mcli2@login01 PBI-para-final]$ grep "reached required accuracy" OUTCAR
 reached required accuracy - stopping structural energy minimisation
 
 #PbI-perp
 (base) [mcli2@login01 PBI-perp-final]$ grep "reached required accuracy" OUTCAR
 reached required accuracy - stopping structural energy minimisation
```

**PBI-TERMIANL**

![PBI@mol-Perpendculiar](images/PBI%40mol-Perpendculiar.png)

上图为垂直构型，按照图1b的方式摆放，位点按照图2e的方式摆放，放在PBI原子面的铅原子正上方。

![PBI@mol-parallel](images/PBI%40mol-parallel.png)

上图为平行构型，按照图1a的方式摆放，位点按照图2e的方式摆放，在PBI终止面的Pb原子正上方

> 注：所有POSCAR均固定底四层，放开上三层弛豫

```bash
SYSTEM = ADSORB@MOL-Parallel_Perpendculiar

#泛函
GGA = PE

#精度
ENCUT = 500
PREC = ACCURATE
LREAL = .FALSE.

#电子步
EDIFF = 1E-5
ALGO = Normal
NELM = 150
ISMEAR = 0
SIGMA = 0.05

#离子步
IBRION = 2
EDIFFG = -0.05
NSW = 100
ISIF = 2

#体系特调
IVDW = 12
LDIPOL = .TRUE.
IDIPOL = 3

#并行加速
LWAVE = .TRUE.
LCHARG = .FALSE.
NCORE = 4
KPAR = 4
```

```bash
kpoints
ADSORB-RELAX
0
Gamma
2 2 1
0 0 0
```

**FAI-TERMINAL**

![FAI@mol-parallel](images/FAI%40mol-parallel.png)

上述构型为FAI终止面的平行构型，参考1a构造，位点参考2f构造，其中A6能量最低，所以选择A6作为吸附位点

![FAI@mol-perpendculiar](images/FAI%40mol-perpendculiar.png)

上述构型为FAI终止面的垂直构型。参考图1b构造，位点参考图2f构造，A6能量最低

> 注：所有POSCAR均固定底四层，放开上三层弛豫

**incar，kpoints使用均与PBI相同**

**最终稳定构型**

```bash
#FAI
#para:
(base) [mcli2@login01 FAI-para-final]$ grep "(sigma->0)" OUTCAR | tail -n 1
  energy  without entropy=     -920.99779562  energy(sigma->0) =     -920.99779562
  
#perp
(base) [mcli2@login01 FAI-perp-final]$ grep "(sigma->0)" OUTCAR | tail -n 1
  energy  without entropy=     -921.08015724  energy(sigma->0) =     -921.08015724
  
最终结果是FAI的吸附构型中，垂直吸附构型更加稳定
```

```bash
#PBI
#para
(base) [mcli2@login01 PBI-para-final]$ grep "(sigma->0)" OUTCAR | tail -n 1
  energy  without entropy=     -764.39486710  energy(sigma->0) =     -764.39486710
  
#perp
(base) [mcli2@login01 PBI-perp-final]$ grep "(sigma->0)" OUTCAR | tail -n 1
  energy  without entropy=     -764.51503934  energy(sigma->0) =     -764.51503934
  
最终结果是PBI吸附构型中，垂直吸附构型更加稳定
```

**两个稳定构型可视化**

![优化后PBI-FAI吸附体系可视化](images/%E4%BC%98%E5%8C%96%E5%90%8EPBI-FAI%E5%90%B8%E9%99%84%E4%BD%93%E7%B3%BB%E5%8F%AF%E8%A7%86%E5%8C%96.png)

## 6、吸附体系自洽

**INCAR**

```bash
SYSTEM = ads-scf

#泛函
GGA = PE

#精度
ENCUT = 500
PREC = ACCURACTE
LREAL = .FALSE.

#电子步
EDIFFG = 1E-5
NELM = 150
ISMEAR = 0
SIGMA = 0.05
ALGO = Normal

#离子步
IBRION = -1
NSW = 0

#体系特调
IVDW = 12
LDIPOL = .TRUE.
IDIPOL =3
LVHAR = .TRUE.

#并行加速
LWAVE = .FALSE.
LCHARG = .TRUE.
NCORE = 4
KPAR = 4
```

**KPOINTS**

```txt
ADSORB-SCF
0
Gamma
2 2 1
0 0 0
```

```bash
#FAI结果
(base) [mcli2@login01 FAI-perp-scf]$ grep "E-fermi" OUTCAR
 E-fermi :  -0.3089     XC(G=0):  -5.3967     alpha+bet : -4.6793
 
VASPKIT -> 426 -> 3，绘图得到E-vac = 4.411 eV

最终FAI功函数：
φ = E-vac - E-fermi = 4.411 - (-0.309) = 4.720 eV
```

![FAI-perp-WF](images/FAI-perp-WF.png)

```bash
#PBI结果
(base) [mcli2@login01 PBI-perp-scf]$ grep "E-fermi" OUTCAR
 E-fermi :  -0.3107     XC(G=0):  -5.5070     alpha+bet : -4.9388
 
 vaspkit -> 426 ->3，绘图得到E-vac = 4.556 eV
 
 最终PBI功函数：
φ = E-vac - E-fermi = 4.556 - (-0.311)  = 4.867 eV
```

![PBI-perp-WF](images/PBI-perp-WF.png)

## 7、最终趋势

| 体系     | 复现数据 | 文章数据 |
| -------- | -------- | -------- |
| FAI-bare | 4.735    | 4.811    |
| PBI-bare | 5.102    | 5.752    |
| FAI@MOL  | 4.720    | 4.619    |
| PBI@MOL  | 4.867    | 5.514    |


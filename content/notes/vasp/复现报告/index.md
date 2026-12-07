---
title: "\u590D\u73B0\u62A5\u544A"
date: 2026-12-07
categories:
  - "VASP"
draft: false
---

## 复现文献及数据

待复现文献：**Inorganic wide-bandgap perovskite subcells with dipole bridge for all-perovskite tandems**

```csv
钙钛矿表面, 功函数数值
Bare, 4.80	
PEA, 4.77	
F-PEA, 5.29	
CF₃-PEA, 5.65	
```

## 预计复现流程

建立六个文件夹，分别完成：

* bulk优化
* 分子优化
* slab优化
* slab自洽
* ads优化
* ads自洽

## 1、bulk优化

实验采用钙钛矿晶胞为CsPbI3晶胞

进行计算晶胞图像：

![CsPbI3晶胞](images/CsPbI3%E6%99%B6%E8%83%9E.png)

**原文用于晶胞优化的参数设置**

```bash
计算软件：VASP
泛函：PBE泛函HSE杂化泛函
范德华修正:DFT-D3
自旋轨道耦合:SOC，hartree-fock混合参数alpha=0.45

其余计算参数
ENCUT=400
EDIFF=1E-5
EDIFFG=-0.03
KPOINTS:Gamma-centred
KPOINTS:2Π*0.03angstrom
真空层：20 angstrom
```

**预计采用incar**

```txt
SYSTEM = CsPbI3

# 指认泛函
GGA = PE

#全局精度
ENCUT = 400
PREC = ACCURATE
LREAL = .FALSE.

#电子步
EDIFF = 1E-5
NELM = 150
ALGO = Normal
ISMEAR = 0
SIGMA = 0.05

#离子步
IBRION = 2
NSW = 300
EDIFFG = -0.03
ISIF = 3

#体系适配
IVDW = 12

#并行加速
LWAVE = .FALSE.
LCHARG = .FALSE.
NCORE = 8
KPAR = 4
```

**预计使用KPOINTS**

```txt
作者设定K点密度为2Π*0.03，而bulk晶格常数为6.27，根据公式N_1=N_2=N_3=倒格矢/ΔK计算得到，N=2Π/6.27/（2Π*0.03）= 5.312 = 6
```

```txt
bulk-rlx
0
Gamma
6 6 6
0 0 0
```

**预计使用赝势版本**

```txt
#直接使用曙光超算集群的POTCAR
PBE_PATH = ~/POTCAR/PBE
POTCAR_TYPE = PBE

echo 103 | vaspkit
```

**最终结果**

```bash 
grep "reached required accuracy" OUTCAR

reached required accuracy - stopping structural energy minimisation
```

成功收敛

任务完成

***

## 2. 分子优化

共计三个分子：PCE、4-F-PEA、CF3-PEA

预计放入周期性盒子20 20 20 进行优化（使用程序完成，放在20 20 20盒子正中央）

**incar**

```txt
SYSTEM = molecule-rlx

#泛函
GGA = PE

#精度
ENCUT = 400
PREC = ACCURACY
LREAL = .FALSE.

#电子步
EDIFF = 1E-5
NELM = 150
ALGO = Normal
ISMAER = 0
SIGMA = 0.01

#离子步
IBRION = 2
NSW = 300
EDIFFG = -0.03
ISIF = 2

#体系特调
NELECT = 72  #(根据价电子数调整)
ISPIN = 1
IDIPOL = 4
LDIPOL = .TRUE.
DIPOL = 0.5 0.5 0.5

#加速
LWAVE = .FALSE.
LCHARG = .FALSE.
NCORE = 8
```

**final**

三个分子全部收敛

## 3、SLAB模型优化

* **使用bulk优化后的CONTCAR文件进行SLAB构建**

![裸钙钛矿表面建模](images/%E8%A3%B8%E9%92%99%E9%92%9B%E7%9F%BF%E8%A1%A8%E9%9D%A2%E5%BB%BA%E6%A8%A1.png)

> 裸钙钛矿的模型构建与原图相同，共计7层原子层，Cs-I到Pb-I到Cs-I到Pb-I...，固定底四层

```bash
#固定底四层原子层
代码固定 --> 不再对称，需要开启偶极修正
```



**预计使用incar**

```ttx
SYSTEM = slab

#泛函指认
GGA = PE

#全局精度
ENCUT = 400
PREC = ACCURATE
LREAL = .FALSE.

#电子步
EDIFF = 1E-5
NELM = 150
ALGO = Normal
ISMEAR = 0
SIGMA = 0.05

#离子步
IBRION = 2
NSW = 300
ISIF = 2
EDIFFG = -0.03

#体系特调
IVDW = 12
LDIPOL = .TRUE.
IDIPOL = 3

#并行加速
LWAVE = .FALSE.
LCHARG = .FALSE.
NCORE = 8
KPAR = 4
```

**预计使用KPOINTS**

```txt
SLAB-rlx
0
Gamma
6 6 1
0 0 0
```

保障赝势版本同样使用PBE54，构造POTCAR

* **构造SLAB@Vcs**

本步骤的目的是得到弛豫的SLAB@Vcs，便于后续放进分子进行ads体系构建

> 构建SLAB，以及SLAB@Vcs是为了比较功函数，原文中信息模糊，但是跟吸附后的体系进行功函数比较，我认为control还可能是Vcs，即带有空位的作为CONTROL，但是fig1d中，control是干净的SLAB模型，所以这里计算两个的优化与自洽，便于后续比较

## 4、SLAB模型自洽

跑完结构优化之后，下一步是SLAB模型的自洽，这里自洽不需要固定底四层了。

自洽跟结构优化不可使用同一个incar参数，因此预计采用incar:

```txt
SYSTEM = SLAB-SCF

#泛函指认
GGA = PE

#全局精度
ENCUT = 400
PREC = ACCURACY
LREAL = .FALSE.

#电子步
EDIFF = 1E-5
NELM = 150
ALGO = Normal
ISMEAR = 0
SIGMA = 0.05

#离子步
IBRION = -1
NSW = 0

#体系特调
IVDW = 12
LDIPOL = .TRUE.
IDIPOL = 3
LVHAR = .TRUE.  #输出静电式

#并行加速
LWAVE = .FALSE.
LCHARG = .TRUE.
NCORE = 8
KPAR = 4
```

```txt
KPOINTS-SLAB
0
Gamma
6 6 1
0 0 0
```

```bash
# 提取功函数
grep "E-fermi" OUTCAR
vaspkit 426 3获取.dat文件，绘图后使用在平台区读取

SLAB:
E-fermi :  -0.7063     XC(G=0):  -4.3579     alpha+bet : -4.1277
```

.dat文件绘图：

![功函数SLAB](images/%E5%8A%9F%E5%87%BD%E6%95%B0SLAB.png)

其中平台区数值为：3.90

∴ Φ = 3.90 - （-0.71）= 4.61 eV

同理得到SLAB@Vcs = 6.61 eV

## 5、吸附体系构建

参考作者FIG1进行构建，共计三个吸附模型：

**SLAB@Vcs@PEA**

使用程序构建，具体吸附位点为Cs空位上方，并排列组合不同倾角与面位角，构成下面四种方式：



![四种吸附形态](images/%E5%9B%9B%E7%A7%8D%E5%90%B8%E9%99%84%E5%BD%A2%E6%80%81.png)

其余SLAB@Vcs@4-F-PEA、SLAB@Vcs@CF3-PEA均采用上述方式进行构建，固定底层四层原子，共计12个构型，优化之后选择能量最低的构型

 **incar**

incar与SLAB@Vcs相同，便于比较功函数数值

```txt
SYSTEM = slab

#泛函指认
GGA = PE

#全局精度
ENCUT = 400
PREC = ACCURATE
LREAL = .FALSE.

#电子步
EDIFF = 1E-5
NELM = 150
ALGO = Normal
ISMEAR = 0
SIGMA = 0.05

#离子步
IBRION = 2
NSW = 300
ISIF = 2
EDIFFG = -0.03

#体系特调
IVDW = 12
LDIPOL = .TRUE.
IDIPOL = 3

#并行加速
LWAVE = .FALSE.
LCHARG = .FALSE.
NCORE = 8
KPAR = 4
```

**kpoints**

```txt
slab@vcs@pea
0
Gamma
6 6 1
0 0 0
```

**赝势**

所有赝势采用PBE54版本，借助vaspkit生成

**第一轮收敛情况**

| 构型          | 是否收敛                       |
| ------------- | ------------------------------ |
| PEA-0-0       | <font color=red>F</font>       |
| PEA-0_45      | <FONT COLOR=GREEN>**T**</FONT> |
| PEA-15_0      | <font color=red>F</font>       |
| PEA-15_45     | <font color=red>F</font>       |
| 4-F-PEA-0_0   | <font color=red>F</font>       |
| 4-F-PEA-0_45  | <FONT COLOR=GREEN>**T**</FONT> |
| 4-F-PEA-15_0  | <font color=red>F</font>       |
| 4-F-PEA-15_45 | <font color=red>F</font>       |
| CF3-PEA-0_0   | <font color=red>F</font>       |
| CF3-PEA-0_45  | <FONT COLOR=GREEN>**T**</FONT> |
| CF3-PEA-15_0  | <font color=red>F</font>       |
| CF3-PEA-15_45 | <font color=red>F</font>       |

**续跑收敛情况**

| 构型          | 是否收敛                       |
| ------------- | ------------------------------ |
| PEA-0-0       | <FONT COLOR=GREEN>**T**</FONT> |
| PEA-0_45      | <FONT COLOR=GREEN>**T**</FONT> |
| PEA-15_0      | <FONT COLOR=GREEN>**T**</FONT> |
| PEA-15_45     | <FONT COLOR=GREEN>**T**</FONT> |
| 4-F-PEA-0_0   | <FONT COLOR=GREEN>**T**</FONT> |
| 4-F-PEA-0_45  | <FONT COLOR=GREEN>**T**</FONT> |
| 4-F-PEA-15_0  | <FONT COLOR=GREEN>**T**</FONT> |
| 4-F-PEA-15_45 | <FONT COLOR=GREEN>**T**</FONT> |
| CF3-PEA-0_0   | <FONT COLOR=GREEN>**T**</FONT> |
| CF3-PEA-0_45  | <FONT COLOR=GREEN>**T**</FONT> |
| CF3-PEA-15_0  | <FONT COLOR=GREEN>**T**</FONT> |
| CF3-PEA-15_45 | <FONT COLOR=GREEN>**T**</FONT> |

**4-F-PEA：最稳定吸附构型为15倾角，45度面位角构型**

```bash
4-F-PEA能量提取情况
grep "energy(sigma->0)" "$f"

0-0:-174.21893634
0-45:-174.27096832
15-0:-174.28758624
15-45:-174.29583825
```

**F-PEA：最稳定吸附构型为15倾角，0度面位角构型**

```bash
F-PEA
grep "energy(sigma->0)" "$f"

0-0:-173.98510531
0-45:-173.98689603
15-0:-174.01265006
15-45:-174.00845989
```

**CF3-PEA：最稳定吸附构型为15倾角，45度面位角构型**

```bash
CF3-PEA
grep "energy(sigma->0)" "$f"

0-0:-191.89687544
0-45:-191.94629618
15-0:-191.99723511
15-45:-192.00379350
```

## 6、吸附体系弛豫

**挑选上述最稳定构型，cp CONTCAR POSCAR后使用与SLAB@Vcs相同的自洽INCAR参数进行高精度弛豫，最终得到功函数**

**incar**

```txt
SYSTEM = ADS-SCF

#泛函指认
GGA = PE

#全局精度
ENCUT = 400
PREC = ACCURACY
LREAL = .FALSE.

#电子步
EDIFF = 1E-5
NELM = 150
ALGO = Normal
ISMEAR = 0
SIGMA = 0.05

#离子步
IBRION = -1
NSW = 0

#体系特调
IVDW = 12
LDIPOL = .TRUE.
IDIPOL = 3
LVHAR = .TRUE.

#并行加速
LWAVE = .FALSE.
LCHARG = .TRUE.
NCORE = 8
KPAR = 4
```

**POTCAR**

使用集群PBE54版本，借助vaspkit生成

**KPOINTS**

保持与SLAB@Vcs一致

```txt
ADS-SCF
0
Gamma
6 6 1
0 0 0
```

**最终结果**

```bash
PEA
grep "E-fermi" OUTCAR
E-fermi :  -0.3600     XC(G=0):  -5.1523     alpha+bet : -4.6761

vaspkit -> 426 -> 3
.dat绘图 -> E-vac = 4.10

φ = 4.10 - (-0.36) = 4.46 eV
```

![PEA-E-vac](images/PEA-E-vac.png)

```txt
4-F-PEA
grep "E-fermi"OUTCAR
E-fermi :  -0.5347     XC(G=0):  -5.1704     alpha+bet : -4.7362

vaspkit -> 426 -> 3
.dat绘图 -> E-vac = 5.02

φ = 5.02 - (0.54) = 5.56 eV
```

![4-F-PEA-E-vac](images/4-F-PEA-E-vac.png)

```txt
CF3-PEA
grep "E-fermi"OUTCAR
E-fermi :  -0.6660     XC(G=0):  -5.3791     alpha+bet : -4.7999

vaspkit -> 426 -> 3
.dat绘图 -> E-vac = 5.58

φ = 5.58 - (0.67) = 6.25 eV
```

![CF3-PEA-E-vac](images/CF3-PEA-E-vac.png)

## 7、最终趋势

| 体系           | 复现结果 | 文章结果 |
| -------------- | -------- | -------- |
| SLAB           | 4.61 eV  | 4.80 eV  |
| SLAB@Vcs       | 6.61 eV  | --       |
| ADSORB@PEA     | 4.46 eV  | 4.77 eV  |
| ADSORB@4-F-PEA | 5.56 eV  | 5.29 eV  |
| ADSORB@CF3-PEA | 6.25 eV  | 5.65 eV  |

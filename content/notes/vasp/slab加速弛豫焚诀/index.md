---
title: "SLAB\u52A0\u901F\u5F1B\u8C6B\u711A\u8BC0"
date: 2026-12-10
categories:
  - "VASP"
tags:
  - "DFT"
draft: false
---

## SLAB弛豫

对于构造的超胞平板结构，往往原子数动辄几百上下，就算固定了底四层原子，需要优化的原子数仍在数十数量级，因此需要一个粗优化（ALGO=FAST或者ALGO=NORMAL，IBRION=2)，依靠共轭梯度的可靠算法，找到临近极小值的峡谷，然后cp CONTCAR POSCAR，并且修改INCAR参数续跑

## 细节

**如何判断是否粗优化结束，即临近极小值？**

最近在复现文章过程中发现NSW=300时，跑的后几步很多都是在来回震荡，并且d E变化极小，此时就想着换个IBRION进行优化，结果`cp CONTCAR POSCAR`之后，结构仅迭代三个离子步就收敛了，所以我想肯定存在一种经验是先粗优化，再切换离子步优化算法进行细优化加速收敛

那么该如何判断是否粗优化到极小值附近了呢？

```bash
# 第一条：查看最大受力原子
grep "FORCES: max atom" OUTCAR | tail -n 20

  FORCES: max atom, RMS     0.093716    0.022380
  FORCES: max atom, RMS     0.175414    0.031107
  FORCES: max atom, RMS     0.091128    0.023221
  FORCES: max atom, RMS     0.185974    0.034997
  FORCES: max atom, RMS     0.122481    0.021936
  FORCES: max atom, RMS     0.144670    0.028353
  FORCES: max atom, RMS     0.102379    0.020232
  FORCES: max atom, RMS     0.164787    0.028081
  FORCES: max atom, RMS     0.096233    0.021907
  FORCES: max atom, RMS     0.156773    0.035598
  FORCES: max atom, RMS     0.123097    0.029441
  FORCES: max atom, RMS     0.171863    0.043729
  FORCES: max atom, RMS     0.128628    0.036124
  FORCES: max atom, RMS     0.158095    0.030344
  FORCES: max atom, RMS     0.377771    0.079395
  FORCES: max atom, RMS     0.265081    0.053272
  FORCES: max atom, RMS     0.216636    0.046445
  FORCES: max atom, RMS     0.197773    0.040202
  FORCES: max atom, RMS     0.204900    0.045179
  FORCES: max atom, RMS     0.171268    0.037160
```

> 查看最后20步（已经跑了200步了），发现离子步优化算法一直无法有效的降低最大受力原子的受力数值，并且出现震荡

```bash
#第二条：查看dis
grep "dis" run.log | tail -n 20

step:   1.0059(harm=  1.0059)  dis= 0.04271  next Energy=  -920.883214 (dE=-0.647E-02)
 step:   0.1549(harm=  0.3840)  dis= 0.02111  next Energy=  -920.890592 (dE=-0.735E-02)
 step:   0.2144(harm=  0.3131)  dis= 0.00756  next Energy=  -920.892588 (dE=-0.226E-02)
 step:   0.5133(harm=  0.5133)  dis= 0.00751  next Energy=  -920.895407 (dE=-0.204E-02)
 step:   0.4321(harm=  0.4321)  dis= 0.00614  next Energy=  -920.897481 (dE=-0.194E-02)
 step:   0.5356(harm=  0.5356)  dis= 0.00497  next Energy=  -920.899070 (dE=-0.143E-02)
 step:   0.6843(harm=  0.8558)  dis= 0.00877  next Energy=  -920.901729 (dE=-0.260E-02)
 step:   0.5834(harm=  0.5834)  dis= 0.00836  next Energy=  -920.904150 (dE=-0.247E-02)
 step:   0.4498(harm=  0.4629)  dis= 0.01056  next Energy=  -920.906541 (dE=-0.236E-02)
 step:   0.4522(harm=  0.4522)  dis= 0.00719  next Energy=  -920.909247 (dE=-0.231E-02)
 step:   0.5092(harm=  0.5092)  dis= 0.00727  next Energy=  -920.911364 (dE=-0.207E-02)
 step:   0.5218(harm=  0.5218)  dis= 0.00932  next Energy=  -920.913545 (dE=-0.217E-02)
 step:   0.6678(harm=  0.6678)  dis= 0.01175  next Energy=  -920.916502 (dE=-0.293E-02)
 step:   0.3942(harm=  0.3942)  dis= 0.00928  next Energy=  -920.918712 (dE=-0.219E-02)
 step:   0.5032(harm=  0.5032)  dis= 0.00932  next Energy=  -920.920588 (dE=-0.183E-02)
 step:   0.7573(harm=  0.7573)  dis= 0.01506  next Energy=  -920.923302 (dE=-0.269E-02)
 step:   0.5781(harm=  0.6128)  dis= 0.01885  next Energy=  -920.926802 (dE=-0.348E-02)
 step:   0.4420(harm=  0.7802)  dis= 0.02202  next Energy=  -920.934520 (dE=-0.757E-02)
 step:   0.2837(harm=  0.3561)  dis= 0.02781  next Energy=  -920.939823 (dE=-0.483E-02)
 step:   0.5177(harm=  0.5881)  dis= 0.02184  next Energy=  -920.945631 (dE=-0.555E-02)
```

> 查看原子位移，多数位移达到小碎步级别，0.00几，并且step一直为0.几（说明最优POTIM为实际POTIM的step倍），说明已经达到极小值附近，一直碰壁出现小碎步划入谷底的情况

```bash
#第三步：查看d E
grep F OSZICAR | tail -n 20

151 F= -.92091295E+03 E0= -.92091295E+03  d E =-.157589E-02
 152 F= -.92091357E+03 E0= -.92091357E+03  d E =-.219660E-02
 153 F= -.92091557E+03 E0= -.92091557E+03  d E =-.199531E-02
 154 F= -.92091652E+03 E0= -.92091652E+03  d E =-.294831E-02
 155 F= -.92091828E+03 E0= -.92091828E+03  d E =-.175606E-02
 156 F= -.92091875E+03 E0= -.92091875E+03  d E =-.223444E-02
 157 F= -.92092015E+03 E0= -.92092015E+03  d E =-.139201E-02
 158 F= -.92092061E+03 E0= -.92092061E+03  d E =-.185863E-02
 159 F= -.92092234E+03 E0= -.92092234E+03  d E =-.172331E-02
 160 F= -.92092332E+03 E0= -.92092332E+03  d E =-.271184E-02
 161 F= -.92092479E+03 E0= -.92092479E+03  d E =-.146302E-02
 162 F= -.92092695E+03 E0= -.92092695E+03  d E =-.363001E-02
 163 F= -.92092897E+03 E0= -.92092897E+03  d E =-.201302E-02
 164 F= -.92093330E+03 E0= -.92093330E+03  d E =-.634126E-02
 165 F= -.92093394E+03 E0= -.92093394E+03  d E =-.698266E-02
 166 F= -.92093499E+03 E0= -.92093499E+03  d E =-.803622E-02
 167 F= -.92093673E+03 E0= -.92093673E+03  d E =-.173794E-02
 168 F= -.92093977E+03 E0= -.92093977E+03  d E =-.477623E-02
 169 F= -.92094008E+03 E0= -.92094008E+03  d E =-.508841E-02
 170 F= -.92094227E+03 E0= -.92094227E+03  d E =-.219110E-02
```

> 如果相邻步之间的d E已经非常小，达到1-3meV窗口（该体系是0.22*10^-2，即0.0022eV = 2.2meV；-0.80 *10^-2=0.008eV=8meV；）基本就是单步能量降幅很缓了，可以切换

如果满足上述三条，我认为就可以scancel job，然后`cp CONTCAR POSCAR`直接切换INCAR（IBRION=2 -> IBRION=1,POTIM=0.2）然后续算了

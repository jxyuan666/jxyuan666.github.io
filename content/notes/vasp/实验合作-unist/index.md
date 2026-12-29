---
title: "\u5B9E\u9A8C\u5408\u4F5C-unist"
date: 2026-12-29
categories:
  - "Machine"
draft: false
---

# 实验合作

## 1、规划

**分子筛选标准**

```txt
1、分子半径位于丙胺阳离子与丁胺阳离子之间
2、分子含有胺基
3、分子可购买
```

**数学表达**

* 分子半径

$$
R(A_{Et}^{+}) < R_{moleclue} < R(A_{Pr}^{+}) 
$$

* 分子含有胺基

```txt
SMARTS: [#6]-[NX4;H3;+1]

其中：#6代表六号元素碳；  -代表单键连接； NX4的表N原子成四个键；  H3代表连接三个H；  +1代表含有+1的电荷
```

* 可购买性：可购买程序自动校验

**规划**

```bash
01-molecule-screening
02-molecule-Size
03-molecule-available
```

## 2、Molucule-screening

**下载pubchem数据库 --> 分子筛选 --> 得到待计算分子**

* 下载最新版本Pubchem Compound数据库

```txt
更新截至日期26/12/25
转化为csv文件，表头：CID，SMILES
```

* 执行筛选程序

```bash
筛选分子含有NH3+

对盐剥离阴离子

对重复阳离子进行合并（CC[NH3+].[Cl-] -> CC[NH3+]；  CC[NH3+].[Br-] -> CC[NH3+]）

得到最终csv表格，共计125,095,284条记录

执行筛选程序
```

```python
import csv
from pathlib import Path

from rdkit import Chem, RDLogger

RDLogger.DisableLog("rdApp.*")
HERE = Path(__file__).resolve().parent
C_NH3 = Chem.MolFromSmarts("[#6]-[NX4;H3;+1]")


def filter_nh3(input_csv, output_tsv):
    unique = {}
    with open(input_csv, encoding="utf-8", newline="") as src:
        # 1. 预筛含 NH3+ 的记录
        for cid, smiles in csv.reader(line for line in src if "NH3+" in line):
            # 2. 拆盐，只保留含 C–NH3+ 且净电荷为正的片段
            for frag in smiles.split("."):
                if "NH3+" not in frag:
                    continue
                mol = Chem.MolFromSmiles(frag)
                if mol is None or Chem.GetFormalCharge(mol) <= 0 or not mol.HasSubstructMatch(C_NH3):
                    continue

                # 3. 按含立体信息的规范 SMILES 去重，保留首个 CID
                unique.setdefault(Chem.MolToSmiles(mol), cid)

    with open(output_tsv, "w", encoding="utf-8") as out:
        out.write("CID\tCanonical_SMILES\n")
        for smiles, cid in unique.items():
            out.write(f"{cid}\t{smiles}\n")
    print(f"共得到 {len(unique)} 个去重后的 C–NH3+ 阳离子。")


if __name__ == "__main__":
    filter_nh3(HERE.parent / "pubchem-database/pubchem.csv", HERE / "nh3_cations.tsv")
```

**结果**

得到46108个分子，命中率0.0369%

![pubchem-screening](images/pubchem-screening.png)

## 2、Molecule-Size

采用高斯软件进行离子半径计算

计算方法采用Gaussian+Multiwfn方法，该方法直接基于第一性原理优化构型与波函数电子密度（ρ = 0.001a.u.）进行自动化后处理

在计算容差因子时，通常采用KC即Kieslich-Cheetham方法进行计算，该方法依赖于最远端非氢原子的半径，不适合开展高通量筛选。

**待复现分子半径**

复现文章：Journal American Chemical Society 7 March 2018; 140 (9): 3345–3351.

| 阳离子 |  半径   |
| :----: | :-----: |
|  MA+   | 2.37  Å |
|  FA+   | 2.48  Å |
|  DMA+  | 2.67 Å  |
|  GUA+  | 2.68  Å |

**复现流程**

* 阳离子建模：找到离子对应结构文件，转化为高斯输入文件gjf
* 高斯计算并检测是否收敛无虚频
* 套用Kieslich-Cheetham几何公式计算半径

**01、阳离子建模**

![cation-structure](images/cation-structure.png)

**02、高斯计算**

```bash
#流程

#转化为gjf输入文件
obabel *.cif -O *.gjf

#修改任务
%nprocshared=4
%mem=4GB
%chk=DMA_plus.chk
#p opt freq b3lyp/6-311++g(d,p) em=gd3bj

Dimethylammonium cation (DMA+, (CH3)2NH2+)

1 1
...（原子坐标）

几何优化opt -> 振动频率分析 -> 经典杂化泛函B3LYP+含弥散与计划函数的三种劈裂基组+D3BJ色散校正
```

```txt
%nprocshared=4
%mem=4GB
%chk=DMA_plus.chk
#p opt freq b3lyp/6-311++g(d,p) em=gd3bj

Dimethylammonium cation (DMA+, (CH3)2NH2+)

1 1
N        0.000000       0.000000       0.350000
C       -1.250000       0.000000      -0.460000
C        1.250000       0.000000      -0.460000
H        0.000000       0.830000       0.950000
H        0.000000      -0.830000       0.950000
H       -2.114000       0.000000       0.205000
H       -1.276000       0.890000      -1.089000
H       -1.276000      -0.890000      -1.089000
H        2.114000       0.000000       0.205000
H        1.276000       0.890000      -1.089000
H        1.276000      -0.890000      -1.089000
```

```bash
#!/bin/bash
#SBATCH -p debug
#SBATCH -N 1
#SBATCH -n 1
#SBATCH -c 4
#SBATCH --mem=6G
#SBATCH --time=04:00:00
set -e
module purge
module load apps/gaussian/g16-avx2
k=$(basename "$PWD")
g16 < "$k.gjf" > "$k.log"
tail -5 "$k.log" | grep 'Normal termination'
grep -m1 'Optimization completed' "$k.log"
awk '/Frequencies --/{n++;if($3<=0)exit 1}END{if(!n)exit 1}' "$k.log"
```

```bash
#检验结果
1、grep -c "Normal termination" *.log

2、grep "Frequencies --" AM_plus.log | head -n 1

(base) [jxyuan@admin1 DMA_plus]$ grep -c "Normal termination" *.log
2
(base) [jxyuan@admin1 DMA_plus]$ grep "Frequencies --" *.log | head -n 1
 Frequencies --    199.7018               265.8183               382.2614
 
 opt freq均完成并且没有虚频
```

其余照例完成即可

**03、数据后处理**

```bash
formchk:chk --> fchk
Multiwfn:12->0
Bader ρ：0.001 a.u.
读取Volume
根据球体半径公式得到半径
```

| 离子 | 文献    | 复现       |
| ---- | ------- | ---------- |
| MA+  | 2.37  Å | 2.360478 Å |
| FA+  | 2.48  Å | 2.474984 Å |
| DMA+ | 2.67 Å  | 2.661737 Å |
| GUA+ | 2.68  Å | 2.673290 Å |

**04、结论**

复现方法准确，采用相同的方法计算丙胺PA+与丁胺BA+的阳离子半径

初始结构：

![BA&PA](images/BA%26PA.png)

泛函基组：#p opt freq b3lyp/6-311++g(d,p) em=gd3bj

电荷与自由度：1 1

| 离子 | 半径       |
| ---- | ---------- |
| PA+  | 2.897919 Å |
| BA+  | 3.106113   |

**05、初筛方法选择**

分子数量四万加，使用高斯全量计算不现实

计划采用较精准的多种分子半径估计方式跟高斯计算的结果比对

选取误差最小的快速估算方式进行预筛选

高斯计算分子20组，估算方法六种

分别是RDKIT3D、VABC、McGowan

对应于rdkit3d构象三维网格积分计算范德华体积；  2D拓扑估算，计算原子与键对范德华体积的贡献； 2D拓扑McGowan估算

结果如下：

整理如下：

| 阳离子                         | 高斯计算半径 | McGowan估算 | VABC估算 | RDKit三维体积估算 |
| ------------------------------ | -----------: | ----------: | -------: | ----------------: |
| 甲铵 (MA+)                     |     2.360478 |    2.068634 | 2.088662 |          2.173891 |
| 甲脒鎓 (FA+)                   |     2.474984 |    2.169284 | 2.231213 |          2.267579 |
| 二甲铵 (DMA+)                  |     2.661737 |    2.303080 | 2.365771 |          2.431151 |
| 胍鎓 (GUA+)                    |     2.673290 |    2.326397 | 2.394720 |          2.435130 |
| 正丙铵 (PA+)                   |     2.897919 |    2.497580 | 2.589804 |          2.632975 |
| 正丁铵 (BA+)                   |     3.106113 |    2.665750 | 2.780612 |          2.813010 |
| 异丙铵 (iPA+)                  |     2.901300 |    2.497580 | 2.589804 |          2.632837 |
| 苯铵 (Anil+)                   |     3.153055 |    2.714355 | 2.815436 |          2.859542 |
| 叔丁铵 (tBA+)                  |     3.101399 |    2.665750 | 2.780612 |          2.812728 |
| 质子化甘氨酸 (GlyH+)           |     2.786226 |    2.409689 | 2.561592 |          2.576310 |
| 3-羟基丙铵 (OHPA+)             |     2.976713 |    2.570325 | 2.690158 |          2.713026 |
| 2-巯基乙铵 (CysAm+)            |     2.937604 |    2.526085 | 2.604117 |          2.649775 |
| 烯丙铵 (Allyl+)                |     2.822992 |    2.441474 | 2.558137 |          2.568095 |
| 2-氰基乙铵 (CyanoEA+)          |     2.902640 |    2.515063 | 2.656008 |          2.652538 |
| "1,3-二羟基丙-2-铵 (Serinol+)" |     3.068762 |    2.639170 | 2.783537 |          2.812969 |
| 3-氯丙铵 (ClPA+)               |     3.096018 |    2.644870 | 2.758986 |          2.801681 |
| 环丁铵 (cBA+)                  |     2.990300 |    2.538124 | 2.647131 |          2.719486 |
| 2-甲氧基乙铵 (MeOEA+)          |     2.997557 |    2.570325 | 2.690158 |          2.730653 |
| "2,2,2-三氟乙铵 (TFEA+)"       |     2.818219 |    2.380137 | 2.600517 |          2.625977 |
| 环戊铵 (cPeA+)                 |     3.161384 |    2.701441 | 2.830548 |          2.872350 |

![筛选方法](images/%E7%AD%9B%E9%80%89%E6%96%B9%E6%B3%95.png)

发现图像形状基本一致，可能存在线性关系，因此采用线性回归拟合公式，得到下面关系式：
$$
R_{Gaussian} = 1.245420 × R_{McGowan} − 0.209470
$$
训练R2：0.9993；测试R2：0.9607，十折交叉验证OOF R2：0.9894

![高斯计算半径McGowan拟合](images/%E9%AB%98%E6%96%AF%E8%AE%A1%E7%AE%97%E5%8D%8A%E5%BE%84McGowan%E6%8B%9F%E5%90%88.png)

拟合后的曲线：最大绝对误差：0.0634 angstrom，大部分离子误差在0.02angstrom以内

![拟合后](images/%E6%8B%9F%E5%90%88%E5%90%8E.png)

**06、开始初筛**

使用线性拟合公式搭配McGowan估算对46000+分子进行预筛选

同时为了防止线性拟合引入误差，此处将放宽初筛标准为2.8，3.2，原为2.89-3.10

结果：剩余606个分子

![初筛后剩余](images/%E5%88%9D%E7%AD%9B%E5%90%8E%E5%89%A9%E4%BD%99.png)

**07、高斯计算**

* 使用相同高斯、multiwfn参数
* pubchem搜索分子结构，无结构直接从smiles构建，并使用MMFF94力场优化，选能量最低的作为初始构象
* 全流程+1价分子较多，也有少量大于+1价的离子

计算结果：

606行数据中，14行已有计算；256行使用pubchem3D构象；323行使用2D生成构象，7行由SMILES构建；均已计算完成，其中6个离子无MMFF94立场参数和无法确定自由度被剔除

![候选分子半径计算](images/%E5%80%99%E9%80%89%E5%88%86%E5%AD%90%E5%8D%8A%E5%BE%84%E8%AE%A1%E7%AE%97.png)

> **使用公式得到的半径跟实际计算半径高度相符**

绘制计算值与预测值的分布图得到：

![高斯计算分子](images/%E9%AB%98%E6%96%AF%E8%AE%A1%E7%AE%97%E5%88%86%E5%AD%90.png)

> 计算590个； 缺少立场参数3个； 无法确认自由度分子3个； 基组不支持计算1个； 重试三次仍旧虚频的9个

使用成功计算的590个分子重新线性拟合，R2为0.89，其中平均偏差为0.005埃；99%分为为0.097埃

即0.1埃的初筛覆盖了99%的误差情况，精筛区间内的目标全部落在初筛结果中，McGowan预测的落入精筛区间的分子，经过计算后确实全部落在精筛区间

会在初筛存在极少数因偏差漏掉的分子

**08、确认筛选结果**

最终经过筛选范围[(2.897919,3.106113)，剩余284个阳离子

分别对阳离子加阴离子Cl，Br后得到盐情况如下：

| 查询        | 数量 |
| ----------- | ---: |
| 有CID的氯盐 |  290 |
| 有CID的溴盐 |  109 |
| 盐 CID 合计 |  399 |

## 3、Molecule Available

使用编写分子可购买性程序，检测所有候选分子的可购买性

![rdius-screening](images/rdius-screening.png)

| 查询结果               |  数量 |
| ---------------------- | ----: |
| 盐 CID 合计            |   399 |
| 有供应商链接的盐 CID   |   210 |
| 未找到商品链接的盐 CID |   189 |
| 供应商商品链接总数     | 6,374 |

最终共计得到可购买的候选分子共计210个

## 4、筛选流程

|        筛选阶段         |  剩余数量   |
| :---------------------: | :---------: |
|      PubChem 全库       | 125,095,284 |
| C–NH₃⁺ 阳离子筛选及去重 |   46,108    |
|    McGowan 半径初筛     |     606     |
| 成功获得 Gaussian 半径  |     590     |
| 严格满足 PA⁺ < r < BA⁺  |     284     |

284个阳离子，按照氯盐、溴盐配平得到399种盐

399种盐找到210种可购买

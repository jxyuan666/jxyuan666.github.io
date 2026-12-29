---
title: "\u7B5B\u9009\u6761\u4EF62"
date: 2026-12-29
categories:
  - "Project"
tags:
  - "\u5B9E\u9A8C\u5408\u4F5C"
draft: false
---

## 约束条件

* 只要氯盐
* 不要C=C双键等易加合反应的结构
* 不要二铵或多胺，只要一级胺
* 不要环丁基、环丙基
* 不要芳香胺
* 分子量尽可能小，标记出分子量
* 只要sigma-aldrich跟TCI供应商

## 沟通确认量化

* 只考虑氯盐 --> 筛选到阳离子后只添加Cl-
* 只要伯胺 --> 收紧SMARTS表达[CX4]-[NX4;H3;+1]

> 上述SMARTS代表一个NH3+连在一个sp3杂化的碳上，并且是单键连接

* 只考虑sigma-aldrich跟TCI出版 --> 过滤molbuy的信息
* 分子量 --> 给出分子量信息
* C=C双键这种容易加和反应的基团 -->  只有单键BondType=single
* 无环 --> Ring=0

```python
from pathlib import Path
import csv
from rdkit import Chem

ROOT = Path(__file__).resolve().parent
INPUT = ROOT.parent / "V1/筛选数据/PA_BA_284_cations.csv"
primary = Chem.MolFromSmarts("[CX4]-[NX4;H3;+1]")
amine = Chem.MolFromSmarts("[#6]-[N;X3,X4;!$(N-[C,S,P]=[O,S,N]);!$(N=*);!$(N#*)]")
#匹配广义的胺与胺盐


def read(path):
    with path.open(encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def save(name, rows):
    with (ROOT / name).open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


def checks(smiles):
    m = Chem.MolFromSmiles(smiles)
    sites = {n for c, n in m.GetSubstructMatches(primary)}
    other = {n for c, n in m.GetSubstructMatches(amine)} - sites
    return {
        "净电荷为+1": Chem.GetFormalCharge(m) == 1,
        "一个烷基伯铵位点": len(sites) == 1,
        "无其他胺基": not other,
        "无芳香性": not any(a.GetIsAromatic() for a in m.GetAtoms()),
        "只含单键": all(b.GetBondType() == Chem.BondType.SINGLE for b in m.GetBonds()),
        "无环": m.GetRingInfo().NumRings() == 0,
        "无同位素标记": not any(a.GetIsotope() for a in m.GetAtoms()),
    }


def main():
    rows = read(INPUT)
    assert len(rows) == len({r["SMILES"] for r in rows}) == 284
    audit, hits = [], []
    for r in rows:
        flags = checks(r["SMILES"])
        fail = next((k for k, v in flags.items() if not v), "")
        m = Chem.MolFromSmiles(r["SMILES"])
        audit.append(
            dict(
                r,
                **flags,
                First_failure=fail,
                Radical_electrons=sum(a.GetNumRadicalElectrons() for a in m.GetAtoms()),
                Charged_atoms=sum(bool(a.GetFormalCharge()) for a in m.GetAtoms())
            )
        )
        if not fail:
            hits.append(
                dict(Original_CID=r["CID"], Cation_SMILES=r["SMILES"], Radius_A=r["gaussian_r"])
            )
    save("01_audit.csv", audit)
    save("02_cations.csv", sorted(hits, key=lambda r: float(r["Radius_A"])))
    print(len(hits), "cations")


if __name__ == "__main__":
    main()
```

上述脚本中：

```txt
静电荷=+1： NH3+，只有一个铵基
一个烷基伯胺位点: 在SMARTS定义的一级胺中，只有一个匹配的位点
无其他胺基： 没有其他SMARTS定义的广义胺基与铵盐
上述三条保障阳离子只有一个一级胺

无芳香性：通过芳香原子判断，有芳香原子的全部剔除
只有单键：BondType=Single
没有环：ring=0
无同位素标记：同位素阳离子不好购买，实验完全不需要
```

**最终筛选结果：284-->58**

![284-58](images/284-58.png)

**pubchem匹配的氯盐：58-->47**

![58-47](images/58-47.png)

**有供应商信息：47-->8**

![筛选2finalresults](images/%E7%AD%9B%E9%80%892finalresults.png)


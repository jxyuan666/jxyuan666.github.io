---
title: "\u8D5D\u52BF\u6587\u4EF6"
date: 2026-12-06
categories:
  - "VASP"
draft: false
---

## 确认集群赝势库

```bash
grep -E "PBE_PATH"|"POTCAR_TYPE" ~./vaspkit

PBE_PATH                      =     ~/POTCAR/PBE                   #  Path of PBE potential
POTCAR_TYPE                   =      PBE                           #  PBE, PW91 or LDA; Set PBE if you want to make PBE-POTCAR file
```

上述信息代表使用的PBE库路径是~/POTCAR/PBE,赝势形式是PBE赝势

## vaspkit生成POTCAR

```bash
echo 103 | vaspkit
```

## 验证

```bash
grep "TITEL" POTCAR
head -n 8 POSCAR
```

上述指令会返回POTCAR的元素顺序以及POSCAR的元素顺序，需要元素顺序对的上才行

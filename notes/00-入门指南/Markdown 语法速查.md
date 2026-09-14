---
title: Markdown 语法速查
date: 2026-09-10
tags: [说明, 速查]
---

本页把常用的 Markdown 写法都放了一遍，顺便用来验证渲染效果。

## 文本

**粗体**、*斜体*、***粗斜体***、~~删除线~~、`行内代码`、[链接](https://github.com)、普通文字。

转义：\*不是斜体\*、\`不是代码\`。

## 标题与分割线

用 `##` 到 `######` 表示二到六级标题，标题会自动出现在右侧目录里。

---

## 列表

无序列表：

- 第一项
- 第二项
  - 嵌套项 A
  - 嵌套项 B
    - 再深一层
- 第三项

有序列表：

1. 第一步
2. 第二步
   1. 子步骤
   2. 子步骤
3. 第三步

任务列表：

- [x] 已完成的事情
- [ ] 还没做的事情
- [ ] 另一件待办

## 引用

> 单层引用：把重要结论放在这里。
>
> 可以有多段。
>
> > 嵌套引用用来放补充说明。

## 代码

行内代码 `np.mean(arr, axis=0)`，围栏代码块带语言名即可自动高亮：

```python
import torch
import torch.nn.functional as F


def predictive_entropy(logits: torch.Tensor, tau: float = 1.0) -> torch.Tensor:
    """对 T 次 MC 采样的平均预测分布计算熵（逐像素）。"""
    probs = F.softmax(logits / tau, dim=1)      # (T, N, C, H, W)
    mean_probs = probs.mean(dim=0)              # (N, C, H, W)
    return -(mean_probs * torch.log(mean_probs + 1e-12)).sum(dim=1)
```

```bash
# 训练 + 评估一条龙
python train.py --config configs/exp001.yaml --gpus 0
CUDA_VISIBLE_DEVICES=1 python eval.py --ckpt runs/best.pt --tta 16
```

```javascript
const { files } = await fetch('manifest.json').then(r => r.json());
const recent = Object.values(files)
  .sort((a, b) => new Date(b.mtime) - new Date(a.mtime))
  .slice(0, 10);
console.log(recent.map(f => f.title).join('\n'));
```

```yaml
model:
  name: BayesianUNet
  base_channels: 32
  dropout_p: 0.2
train:
  epochs: 120
  lr: 1.0e-3
  batch_size: 8
```

```json
{ "exp": "EXP001", "miou": 0.8421, "ece": 0.0312, "converged": true }
```

## 表格

| 方法 | mIoU ↑ | ECE ↓ | 参数量 |
| :--- | ---: | ---: | :--- |
| U-Net (baseline) | 0.8103 | — | 7.8 M |
| MC Dropout (T=16) | 0.8294 | 0.0452 | 7.8 M |
| **Ours (Bayesian)** | **0.8421** | **0.0312** | 8.1 M |

## 数学公式

行内公式用单个 `$`：不确定性可以用预测熵刻画 $H[y \mid x] = -\sum_{c} p(y=c \mid x)\log p(y=c \mid x)$。

块级公式用 `$$`：

$$
\mathcal{L}_{\text{ELBO}}(\theta) = \mathbb{E}_{q(\omega)}\big[\log p(\mathcal{D} \mid \omega)\big] - \mathrm{KL}\big(q(\omega)\,\|\,p(\omega)\big)
$$

> 公式需要联网加载 KaTeX。如果网络不通，会退化成等宽字体显示原始 LaTeX，不影响阅读。

## 折叠块

<details>
<summary>点开看一个折叠的补充说明</summary>

这里可以放推导过程、长代码或者结论备注，正文里用原始 HTML 的 `<details>` 即可。

</details>

## 图片

```markdown
![图注文字](images/example.png)
```

把图片放在笔记同级目录的 `images/` 下，构建时会自动复制到站点里。

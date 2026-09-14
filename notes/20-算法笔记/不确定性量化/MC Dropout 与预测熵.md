---
title: MC Dropout 与预测熵
date: 2026-09-09
tags: [算法, 不确定性, 贝叶斯]
---

## 为什么 dropout 能当作贝叶斯近似

把 dropout 看成对权重做**伯努利变分分布** $q(\omega)$ 的采样，则最小化交叉熵等价于优化 ELBO 的一项。推理时保持 dropout 开启并多次前向，就得到后验的近似样本：

$$
\hat{p}(y \mid x) \approx \frac{1}{T} \sum_{t=1}^{T} p\big(y \mid x, \hat{\omega}_t\big),
\qquad \hat{\omega}_t \sim q(\omega)
$$

## 三种常用不确定性

| 名称 | 含义 | 计算 |
| :--- | :--- | :--- |
| 预测熵 | 总体不确定性 | $H[\bar{p}]$ |
| 期望熵 | 数据固有噪声（aleatoric） | $\frac{1}{T}\sum_t H[p_t]$ |
| 互信息 | 模型认知不确定性（epistemic） | 两者之差 |

> **直觉**：如果 $T$ 次采样结果彼此一致但都很犹豫 → 数据本身模糊（aleatoric）；
> 如果 $T$ 次结果互相矛盾 → 模型没见过这种样本（epistemic），适合送去标注。

## 实现

```python
import torch
import torch.nn.functional as F


@torch.no_grad()
def mc_predict(model, x, T: int = 16, tau: float = 1.0):
    """返回平均概率、预测熵、互信息（形状均为 N,H,W）。"""
    model.train()                     # 关键：保持 dropout 开启
    probs = torch.stack([F.softmax(model(x) / tau, dim=1) for _ in range(T)])

    mean_p = probs.mean(0)                                   # (N,C,H,W)
    entropy = -(mean_p * (mean_p + 1e-12).log()).sum(1)      # H[mean p]
    exp_entropy = -(probs * (probs + 1e-12).log()).sum(2).mean(0)
    mutual_info = entropy - exp_entropy
    return mean_p, entropy, mutual_info
```

`model.train()` 是新手最容易漏的一步——`eval()` 会关掉 dropout，$T$ 次结果完全一样，熵恒为 0。

## 温度系数 τ 的作用

- $\tau = 1$：标准 MC Dropout
- $\tau > 1$：软化分布，熵整体变大，但**排序关系基本不变**
- 若发现熵图「糊成一片」，先检查 τ 和 logits 的量级，而不是急着调阈值

## 与 Deep Ensembles 对比

| | MC Dropout | Deep Ensembles |
| :--- | :--- | :--- |
| 训练成本 | 1× | 5×以上 |
| 推理成本 | $T$× | 5× |
| 不确定性质量 | 中上 | 更好 |
| 实现复杂度 | 低 | 低 |

先上 MC Dropout，如果实验显示不确定性质量不够，再考虑集成。

## 常见坑

- [x] 忘了 `model.train()` → 熵全 0
- [x] 在 softmax 之后再算方差（应该用概率方差，不是 logits）
- [ ] 忘记 `torch.no_grad()`，显存爆掉
- [ ] $T$ 太小（< 8）导致熵图有明显伪影

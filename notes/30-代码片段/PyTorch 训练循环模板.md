---
title: PyTorch 训练循环模板
date: 2026-09-07
tags: [代码, PyTorch, 模板]
---

一份可以直接抄的语义分割训练循环，包含 AMP、余弦退火、断点续训和验证。

## 数据与模型

```python
import torch
import torch.nn as nn
from torch.utils.data import DataLoader


def build_loaders(cfg):
    train_ds = SegDataset(cfg.data.root, split="train", aug=True)
    val_ds = SegDataset(cfg.data.root, split="val", aug=False)
    return (
        DataLoader(train_ds, batch_size=cfg.train.batch_size, shuffle=True,
                   num_workers=8, pin_memory=True, drop_last=True),
        DataLoader(val_ds, batch_size=1, shuffle=False, num_workers=4),
    )
```

## 训练主循环

```python
def train(cfg, model, loaders, device):
    train_loader, val_loader = loaders
    optimizer = torch.optim.AdamW(model.parameters(), lr=cfg.train.lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=cfg.train.epochs)
    scaler = torch.amp.GradScaler("cuda", enabled=cfg.train.amp)
    criterion = nn.CrossEntropyLoss(ignore_index=255)

    best = 0.0
    for epoch in range(cfg.train.epochs):
        model.train()
        running = 0.0
        for step, (images, masks) in enumerate(train_loader):
            images = images.to(device, non_blocking=True)
            masks = masks.to(device, non_blocking=True)

            optimizer.zero_grad(set_to_none=True)
            with torch.amp.autocast("cuda", enabled=cfg.train.amp):
                logits = model(images)
                loss = criterion(logits, masks)

            scaler.scale(loss).backward()
            scaler.unscale_(optimizer)
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            scaler.step(optimizer)
            scaler.update()

            running += loss.item()
            if step % 20 == 0:
                print(f"epoch {epoch:3d} step {step:4d} loss {loss.item():.4f}")

        scheduler.step()
        miou = evaluate(model, val_loader, device)
        print(f"[epoch {epoch}] loss={running / len(train_loader):.4f} mIoU={miou:.4f}")

        if miou > best:
            best = miou
            torch.save({"model": model.state_dict(), "epoch": epoch, "miou": miou},
                       cfg.out_dir / "best.pt")
    return best
```

## 验证

```python
@torch.no_grad()
def evaluate(model, loader, device, num_classes=4):
    model.eval()
    inter = torch.zeros(num_classes, device=device)
    union = torch.zeros(num_classes, device=device)
    for images, masks in loader:
        pred = model(images.to(device)).argmax(1)
        masks = masks.to(device)
        for c in range(num_classes):
            p, g = pred == c, masks == c
            inter[c] += (p & g).sum()
            union[c] += (p | g).sum()
    return (inter / (union + 1e-9)).mean().item()
```

## 复现性

```python
import random
import numpy as np


def set_seed(seed: int = 42):
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    torch.cuda.manual_seed_all(seed)
    torch.backends.cudnn.deterministic = True
    torch.backends.cudnn.benchmark = False
```

> 追求速度时把 `benchmark` 打开，追求可复现时关掉——两者不可兼得。

## 待补充

- [ ] 多卡 DDP 版本
- [ ] 梯度累积（小显存跑大 batch）
- [ ] 用 `torch.compile` 试一下加速比

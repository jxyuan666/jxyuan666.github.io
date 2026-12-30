---
title: "MLP"
date: 2026-12-30
categories:
  - "Machine"
tags:
  - "Multi Linear Perception"
draft: false
---

## Multi Linear Preception

多层感知机

本质是**全连接层**与**GELU激活函数**交替叠起来，做特征组合或者非线性打分

## code

```python
def mlp(input,output):
    retrun nn.Sequential(nn.Linear(input,48),nn.GELU(),nn.Linear(48,output))
```

输入特征向量x维度

1. nn.Linear(input,48)：线性加权求和W1.x + b1
2. nn.GELU()：非线性激活
3. nn.Linear(48,output)：再次线性加权：W2.h + b2

## visualize

![image-20261230174809225](images/image-20261230174809225.png)

```python
self.connect=mlp(26,1)

#上述代码过程
nn.Linear(26,48)
GELU
nn.Linear(48,1)
```

将输入的26维度特征

隐藏层中，每个节点将自己收到的权重加上Bias

再经过一次GELU非线性激活

最终汇总48个中间判断，给出1个是否属于晶粒的打分

## MLP role

想象一个2->1的打分场景：

(x,y）分别代表PVK，跟PBI2，需要判断这里是不是同相

(1,1)代表这里有PVK也有PBI2

(1,0)代表这里有PVK，没有PBI2

(0,0)代表这里没有PVK，也没有PBI2

(0,1)代表这里没有PVK，有PBI2

带入w1.x1+w2.xw+b = z的公式

z>0代表是同相,z<0是异相

带入得到

1. w1+w2+b>0
2. w1+b<0
3. b>0
4. w2+b<0

相加得到

1. w1+w2+2b<0(1+3)
2. w1+w2+2b>0(2+4)

矛盾，所以采用2->1，永远会有打分错误



如何解决这种打分问题，只需要引入RELU非线性激活函数即可：

用隐藏神经元h1=RELU(x1-x2)；h2=RELU(x2-x1)即可

RELU是将小于零的情况归零，也就是赋予线性拐弯的能力

| **输入 (x1,x2)** | **h1** | **h2** | **输出 z** | **判断结果** |
| ---------------- | ------ | ------ | ---------- | ------------ |
| `(0, 0)`         | `0`    | `0`    | **`+1`**   | 对了（同相） |
| `(1, 1)`         | `0`    | `0`    | **`+1`**   | 对了（同相） |
| `(0, 1)`         | `0`    | `1`    | **`-1`**   | 对了（异相） |
| `(1, 0)`         | `1`    | `0`    | **`-1`**   | 对了（异相） |

赋予非线性就是赋予的学习任何复杂关系的能力

## conclusion

把一对相邻像素的特征打包成26维特征输入



经过隐藏层与GELU激活函数，学习到这些数字怎么才能组合出如何判断它们是否应该相连



所以MLP更适合叫做learning module

***

**输入整理好的特征向量**

**经过MLP：隐藏层与GELU**

**LOSS函数修正MLP自身参数**

**得到我们想要的东西，例如logits判断输入的特征向量到底反映什么问题**

***


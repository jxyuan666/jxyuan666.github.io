---
title: "slurm\u8C03\u5EA6\u5668"
date: 2026-12-03
categories:
  - "Linux"
tags:
  - "Linux"
draft: false
---

## slurm

slurm，Simple Linux Utility for Resource Management是一种常用的HPC集群任务调度系统



* Node：节点，node1,node2,...
* Partition：分区，debug，small，test
* Job：任务名称
* Job ID：每个任务的ID
* CPU：申请几何
* GPU：申请的GPU资源
* Memory：申请的内存
* Time：任务允许的最长时间



Slurm负责资源分配，任务启动和队列管理；资源不足等待排队，资源足够分配节点-->RUNNING

## 查看集群资源

```bash
sinfo  #查看分区，可获取性，时间限制，节点数目，状态
```

```txt
PARTITION AVAIL  TIMELIMIT  NODES  STATE NODELIST
debug        up 5-00:00:00      1    mix comput5
debug        up 5-00:00:00      5  alloc comput[1-4,6]
small        up 30-00:00:0      1    mix comput5
small        up 30-00:00:0      5  alloc comput[1-4,6]
normal*      up 60-00:00:0     10  alloc comput[6-15]
operation    up   infinite      8  alloc comput[6-11,14-15]
amd2025      up 30-00:00:0      2    mix comput[18,20]
amd2025      up 30-00:00:0      5  alloc comput[16-17,19,21-22]
test         up 10-00:00:0      2    mix gpu2,zkti
sementa      up 10-00:00:0      1  alloc comput2
```

其中，mix代表某些节点被占用；alloc代表满载；down代表节点不可用；idle代表节点空闲

## 查看与提交

```bash
squeue  #查看任务
sbatch *.sh  #提交任务
scontrol show job  #查看任务详情
```

## sh脚本编写

```bash
#!/bin/bash

#资源申请
#SBATCH --job-name = **
#SBATCH --partition = **
#SBATCH --nodes = **  #申请节点数目
#SBATCH --ntasks = **  #多少个任务进程
#SBATCH --cpus-per-task = **  #每个进程多少个CPU
#SBATCH --mem=**G
#SBATCH --time=32:00:00

# GPU申请
#SBATCH --gres=gpu:1
#SBATCH --gres=gpu:2(分别表示需要一张GPU和需要两张GPU

#SBATCH --output = slurm_%j.out
#SBATCH --error = slurm_%j.err

# 脚本内容
# 模块加载
module purge #清除加载moudle
module load **(例如vasp计算，需要module load前置资源intel编译器跟intelmpi以及vasp软件)
# 环境管理
source ~/miniconda3/etc/profile.d/conda.sh  #初始化conda环境
conda activate pytorch  #激活conda虚拟环境

#执行程序
***
```

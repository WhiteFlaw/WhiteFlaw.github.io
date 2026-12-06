---
title: HP450服务器：远程连接与Docker
date: 2026-12-06
cover: /img/d6.webp
desc: 'Ubuntu 装好后用 ZeroTier 组网跨网 SSH 连回老本，再装 Docker，为部署 nexus-admin 做准备'
tags: ['后端', 'Ubuntu', '服务器', 'Docker']
sticky: false
---

# 前言

上一篇把 HP450 从 Windows 装成了 Ubuntu Server 24.04.5，但只是装好，还连不上。

新电脑和老本不在一个网段——新电脑连着手机热点，老本连着路由器，直接 SSH 永远超时。所以得先解决「跨网连着」这件事，再谈部署。

这篇按真实顺序写：为什么跨网直连不行、选什么组网、两台机器怎么加入、SSH 怎么连、Docker 怎么装。

---

# 一、跨网连接

## 1.1 为什么不直连

装完系统第一件事就是在新电脑上 SSH 老本，超时。

查了一下两边的 IP：

```text
新电脑  192.168.131.x   ← 连的手机热点
老本    192.168.1.x     ← 连的路由器
```

不在同一个网段，互相 ping 都不通，SSH 自然超时。把新电脑的 WiFi 切到路由器那个网段能解决，但换个地方、换个网就不行了。

所以需要一个不依赖当前网络的连接方式。

## 1.2 为什么选 ZeroTier

思路是建一个虚拟局域网：两台机器各装一个客户端，登录同一个网络，不管各自连的是什么网，都能通过虚拟 IP 互相访问。

选型的两个候选是 Tailscale 和 ZeroTier：

- **Tailscale**：底层是 WireGuard，性能更好，但控制面和中继（DERP）都在国外，国内登录和首次连接看运气；
- **ZeroTier**：国内用的人多，根服务器虽然也在国外，但打洞失败可以自建 moon 节点中转，教程也多。

家里的网段以后会变，机器可能搬走、换 WiFi、甚至带到外面，直连靠不住。最后选了 ZeroTier。

---

# 二、组网

## 2.1 建网络

打开 https://my.zerotier.com ，注册账号，点 **Create A Network**，会得到一个 16 位的 Network ID。

![ZeroTier 网络成员](../../../img/后端/2026年/12月/HP450远程连接与Docker/1.jpg)

这个 ID 就是后面两台机器要加入的网络。

## 2.2 老本加入网络

老本上执行：

```bash
curl -s https://install.zerotier.com | sudo bash
sudo zerotier-cli join <NetworkID>
```

装完会打印一个 node address，`join` 返回 `200 join OK` 就成了。

![join 成功](../../../img/后端/2026年/12月/HP450远程连接与Docker/2.jpg)

然后回 my.zerotier.com 的 Members 页面，把这台设备勾选授权（Authorized）。

## 2.3 新电脑加入并授权

Windows 上装 ZeroTier One 客户端，托盘图标右键 → **Join Network**，填同一个 Network ID。

同样回网页授权。

两台都 Authorized 之后，Members 列表里能看到各自的 `100.x.x.x` 虚拟 IP。这个 IP 是 ZeroTier 分配的，跟当前连什么网无关。

---

# 三、SSH 连上去

## 3.1 用虚拟 IP 登录

新电脑终端：

```bash
ssh <用户名>@<虚拟IP>
```

第一次会问 fingerprint，输 `yes`，再输密码（不显示字符）。

![SSH 登录成功](../../../img/后端/2026年/12月/HP450远程连接与Docker/3.jpg)

看到 `<用户名>@hp450:~$` 就算通了。以后所有操作都在这一个窗口里，不用再接老本的键盘显示器。

## 3.2 确认环境

顺手确认一下系统：

```bash
uname -a
ip a
```

`uname -a` 出现 `Ubuntu 24.04.5`，`ip a` 里 `eno1` 有 `192.168.1.x`，说明网络正常。

---

# 四、装 Docker

## 4.1 安装

```bash
sudo apt update
sudo apt install -y docker.io docker-compose-v2
sudo usermod -aG docker $USER
```

`usermod` 之后要重新登录（或者 `newgrp docker`），组权限才会生效。

![Docker 安装完成](../../../img/后端/2026年/12月/HP450远程连接与Docker/4.jpg)

## 4.2 验证

```bash
docker ps
```

不报权限错、输出空表头就成。`docker compose` 也随 v2 包一起装好了。

---

# 五、总结

现在的状态：

- HP450 跑着 Ubuntu 24.04.5，SSH 可以远程进；
- ZeroTier 让两台机器跨网互通，换 WiFi、搬走都不影响；
- Docker 装好了，就等部署 nexus-admin。

下一篇写部署。

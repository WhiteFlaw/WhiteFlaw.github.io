---
title: This branch is 1 commit behind main
date: 2026-12-24
cover: /img/d5.webp
desc: '在 dev 上开发、合并到 main 之后，GitHub 为什么会提示 dev 落后 main，以及让 dev 追上来的几种做法'
tags: ['Git']
sticky: false
---

# This branch is 1 commit behind main

基于git和github仓库对个人博客进行版本管理时出现的问题.
起初我并不觉得这是问题, 我在本地dev分支进行开发, 推送到远端的dev分支再向main合并, 但每次合并完成后, dev分支总会提示

```text
This branch is 1 commit behind main;
```

难道是dev上的变更应用到了main上, 导致dev没有应用上变更反倒落后于main,导致我们需要把main的变更再...?
并不是这样, 今天我发现虽然可以创建合并请求让main->dev, 但是并没有实际的变更会应用于dev; 这个合并请求不是什么都不做, 它只是会给dev多出一个merge commit（文件没有变化）, 所以也不需要特意去创建.
这就有问题了.

![在这里插入图片描述](../../../img/2026年/12月/This%20branch%20is%201%20commit%20behind%20main/1.png)
别在意ahead还是behind, 都是同样的原因造成.

## 为什么 dev 会落后 main

为何会这样?这不是多此一举吗.
合并 dev -> main 时，main 上生成了一个新的合并提交（merge commit）
而dev上没有这个merge commit , 所以 dev 就比 main 落后 1 个 commit.

额, 难道merge commit也算变更内容吗?
这个多出来的merge commit不算文件内容的变动, 但它属于main的提交历史, GitHub才会显示两分支有差距, 可以这么理解.
在 Git 眼里，commit 本身就是历史内容的一部分，所以 main 多了 merge commit，就会被算作两分支有差距
Git 比较时看的不是文件差异，而是提交历史, main 的历史里有一个提交（merge commit），而dev 的提交历史里没有, 所以 dev 少一个提交，显示 behind.

只要是用 GitHub 的普通 Merge（创建 merge commit）把 dev 合进 main，每次都会出现

关键是让 dev 合并后也追上 main，或者根本不在 main 上产生这种多出来的 merge commit。

## 让 dev 追上 main 的方法

合并后把 main 同步回 dev（最常用）
合并完立刻：

```bash
git fetch origin
git checkout dev
git pull origin dev
git merge origin/main # 或 git rebase origin/main
git push origin dev
```

这样 dev 就包含那个 merge commit 了，不会显示落后。
团队通常会在合并后做这一步，保持 dev 与 main 同步。

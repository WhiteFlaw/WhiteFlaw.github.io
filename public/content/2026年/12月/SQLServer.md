---
title: SQL Server 建库建表
date: 2026-12-15
cover: /img/d3.webp
desc: 在 SSMS 里建库建表、把表结构和数据导出成 SQL 脚本，顺带记几条 WinForms 的注意事项。
tags: ["数据库"]
sticky: false
---

# 建库与建表

在对象资源管理器里右键「数据库」，选「新建数据库」。

![对象资源管理器里右键数据库](../../../img/2026年/12月/SQLServer/1.png)

新建数据库对话框，填数据库名。这里先填的是 Test。

![新建数据库对话框](../../../img/2026年/12月/SQLServer/2.png)

建好后在数据库下面右键「表」，新建一张表。

![右键数据库，新建表](../../../img/2026年/12月/SQLServer/3.png)

表设计器里第一列是 ID，右键选「设置主键」。

![设置主键](../../../img/2026年/12月/SQLServer/4.png)

在列属性里打开「标识规范」，标识增量、标识种子都保持 1，这样 ID 会自动递增。

![标识规范](../../../img/2026年/12月/SQLServer/5.png)

接着把字段放进去：ID、Code、Name、Birthday、Position、Email 几个，类型和是否允许 Null 如图。建好后在弹窗里填表名 Teacher。

![表设计和表名](../../../img/2026年/12月/SQLServer/6.png)

# 生成 SQL 脚本

右键数据库，任务 → 生成脚本。

![任务，生成脚本](../../../img/2026年/12月/SQLServer/7.png)

目标选「保存到单个脚本文件」，填好文件路径，编码用 Unicode。

![生成脚本向导：保存到文件](../../../img/2026年/12月/SQLServer/8.png)

「要编写脚本的数据的类型」选「架构和数据」，这样建表语句和表里的数据会一起导出来。

![脚本的数据类型](../../../img/2026年/12月/SQLServer/9.png)

# Visual Studio 里的界面

如果右侧停靠的是「类视图」，从「视图」菜单里点「解决方案资源管理器」切回来。

![视图菜单](../../../img/2026年/12月/SQLServer/10.png)

属性窗口也在「视图」菜单里，快捷键 Ctrl+W, P。

![属性窗口入口](../../../img/2026年/12月/SQLServer/11.png)

这就是类视图的样子，它展示的是类之间的继承关系，不是文件。

![类视图](../../../img/2026年/12月/SQLServer/12.png)

解决方案资源管理器里才是 Form1.cs、Form1.Designer.cs、Form1.resx、Program.cs 这些文件。

![解决方案资源管理器](../../../img/2026年/12月/SQLServer/13.png)

# 代码笔记

- 不需要类视图。如果右侧显示的是类视图，从「视图」菜单点「解决方案资源管理器」切换。
- 出了问题不用去 Form.cs，直接看 Form1.Designer.cs 里有没有 0 引用的变量，问题往往出在这里。
- 解决完 bug 要重跑一遍，UI 才会重新显示。
- 类体里只能放声明，不能放可执行语句；调用函数必须在某个方法内，而非暴露于类体中。

## 连接字符串

`Data Source` 指 SQL Server 实例的地址，`Data Source` 和 `Server` 是同义词。

| 写法 | 含义 |
| --- | --- |
| `.` 或 `localhost` | 本机默认实例 |
| `.\MSSQLSERVER01` | 本机命名实例 |
| `192.168.1.10` | 指定 IP |
| `192.168.1.10,1433` | IP 加端口 |

先把常量声明出来：

```csharp
private const string ConnStr = "data source=数据库地址;database=数据库名;uid=用户名;pwd=密码;TrustServerCertificate=True";
```

## 读写

添加数据用 `ExecuteNonQuery()`，这正是你说的 noquery；`SqlDataAdapter` 负责查询、填充 `DataTable` 给界面显示。

## 控件

- MenuStrip（菜单栏）、ToolStrip（工具栏）、StatusStrip（状态栏）

## 打开窗体

```csharp
using (var f = new 窗体类名())
{
    f.ShowDialog(this);
}// 显示某窗体
```

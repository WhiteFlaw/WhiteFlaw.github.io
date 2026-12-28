---
title: C#窗体应用读写数据库
date: 2026-12-24
cover: /img/d6.webp
desc: "在 WinForms 里用 SqlConnection 连接 SQL Server：用 SqlDataAdapter 查询并绑定 DataGridView，用 ExecuteNonQuery 添加数据，再用 Show() 切换窗体。"
tags: ["数据库", "后端"]
sticky: false
---

# Visual Studio 里的界面

如果右侧停靠的是「类视图」，从「视图」菜单里点「解决方案资源管理器」切回来。

![视图菜单](../../../img/2026年/12月/CSharp窗体应用读写数据库/1.png)

属性窗口也在「视图」菜单里，快捷键 Ctrl+W, P。

![属性窗口入口](../../../img/2026年/12月/CSharp窗体应用读写数据库/2.png)

这就是类视图的样子，它展示的是类之间的继承关系，不是文件。

![类视图](../../../img/2026年/12月/CSharp窗体应用读写数据库/3.png)

解决方案资源管理器里才是 Form1.cs、Form1.Designer.cs、Form1.resx、Program.cs 这些文件。

![解决方案资源管理器](../../../img/2026年/12月/CSharp窗体应用读写数据库/4.png)

# 代码笔记

- 不需要类视图。如果右侧显示的是类视图，从「视图」菜单点「解决方案资源管理器」切换。
- 出了问题不用去 Form.cs，直接看 Form1.Designer.cs 里有没有 0 引用的变量，问题往往出在这里。
- 解决完 bug 要重跑一遍，UI 才会重新显示。
- 类体里只能放声明，不能放可执行语句；调用函数必须在某个方法内，而非暴露于类体中。

## 连接字符串

`Data Source` 指 SQL Server 实例的地址，`Data Source` 和 `Server` 是同义词。

| 写法                | 含义         |
| ------------------- | ------------ |
| `.` 或 `localhost`  | 本机默认实例 |
| `.\MSSQLSERVER01`   | 本机命名实例 |
| `192.168.1.10`      | 指定 IP      |
| `192.168.1.10,1433` | IP 加端口    |

先把常量声明出来：

```csharp
private const string ConnStr = "data source=数据库地址;database=数据库名;uid=用户名;pwd=密码;TrustServerCertificate=True";
```

## 读写

添加数据用 `ExecuteNonQuery()`，这正是你说的 noquery；`SqlDataAdapter` 负责查询、填充 `DataTable` 给界面显示。

### 用 SqlDataAdapter 查询

点查询按钮后，从 `课程名输入框` 拿到用户输入的课程名，用 `SqlDataAdapter` 执行查询并把结果装进 `DataTable`，最后交给 `课程表` 显示。

```csharp
private void 查询按钮_Click(object sender, EventArgs e)
{
    string connstr = "data source=.;database=Exam;uid=sa;pwd=lydxysxq"; //定义连接字符串
    SqlConnection conn = new SqlConnection(connstr); //创建连接对象
    string cname = 课程名输入框.Text; //获取用户输入的信息
    string sql = string.Format("select * from Courses where Name='{0}'", cname); //定义sql语句
    SqlDataAdapter sda = new SqlDataAdapter(sql, conn); //创建数据适配器对象
    DataTable dt = new DataTable(); //创建数据表对象
    sda.Fill(dt); //将查询结果填充到数据表dt中
    conn.Close(); //关闭数据库
    课程表.DataSource = dt; //将数据表的内容显示在数据网格上
}
```

### 用 ExecuteNonQuery 添加

点添加按钮后，把几个文本框里的内容拼成 `insert` 语句，用 `SqlCommand.ExecuteNonQuery()` 执行；返回受影响的行数，大于 0 就提示「添加成功！」。

```csharp
private void 添加按钮_Click(object sender, EventArgs e)
{
    string connstr = "data source=.;database=Exam;uid=sa;pwd=lydxysxq"; //定义连接字符串
    SqlConnection conn = new SqlConnection(connstr); //创建连接对象
    conn.Open(); //打开数据库
    string cname = 课程名输入框.Text;
    string time = 时间输入框.Text;
    string where = 地点输入框.Text;
    string tname = 教师名输入框.Text; //获取用户输入的各项信息，ID字段不允许输入
    string sql = string.Format("insert into Courses (Name,Time,[Where],TeacherName) values ('{0}','{1}','{2}','{3}')", cname, time, where, tname);
    SqlCommand comm = new SqlCommand(sql, conn); //创建命令对象
    int result = comm.ExecuteNonQuery(); //执行sql语句
    if (result > 0) //根据执行结果给出相应提示
        MessageBox.Show("添加成功！");
    else
        MessageBox.Show("添加失败！");
    conn.Close();
}
```

## 控件

- MenuStrip（菜单栏）、ToolStrip（工具栏）、StatusStrip（状态栏）

## 打开窗体

```csharp
using (var f = new 窗体类名())
{
    f.ShowDialog(this);
}// 显示某窗体
```

### 切换窗口显示

主窗体的菜单项被点击时，new 一个对应的子窗体，再调用 `Show()` 把它显示出来；退出菜单项调用 `Application.Exit()`。

```csharp
private void 添加菜单项_Click(object sender, EventArgs e)
{
    添加窗体 窗体 = new 添加窗体();
    窗体.Show();
}

private void 查询菜单项_Click(object sender, EventArgs e)
{
    查询窗体 窗体 = new 查询窗体();
    窗体.Show();
}

private void 退出菜单项_Click(object sender, EventArgs e)
{
    Application.Exit();
}
```


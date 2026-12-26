# And& 演出日历

非官方排期整理。资料和海报来自 [And_Official](https://weibo.com/u/8219237641) 的公开微博。演出调整以官博最新消息为准。

## 数据与更新

由 GitHub Actions 每天北京时间 10:17、14:17、18:17、22:17 检查[新浪公开页面](https://www.sina.cn/media/8219237641)，实际执行可能延迟。只解析匹配账号和发布时间的排期正文。编辑过的周报按原帖整体替换，明确的取消标注在对应场次，其余变动提供原文核对。无法验证时使用最近的有效快照。页面不需要登录。所有资源随站发布。

## 运行

安装 Node.js 24 后，执行 `node test.mjs`、`node sync.mjs`、`node build.mjs`。输出目录为 `public`。可直接运行构建使用已有数据。仓库 Pages 的发布源选 GitHub Actions。

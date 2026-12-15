# Simple Git Sync

面向多机切换、Agent 协作和大型游戏仓库。开发预览要求 Paseo 0.21.4+ 和 Daemon 主机上的 Git。尚待真实宿主联调。

在工作区右上角查看分支、↑ 领先、↓ 落后和 ● 本地修改数。点击打开菜单，选择 Sync、Fetch、Pull 或 Push。计数基于本地跟踪引用，刷新只读取本地状态。窄窗口由 Paseo 决定入口位置。左侧工作区徽标仅显示已观察到的运行或失败任务。

在 Paseo 设置 → 插件 → Simple Git Sync 调整本设备的偏好。默认四个字段全部显示，语言跟随 Paseo（中文及英文，其他语言回退英文）。可以单独切换语言、隐藏字段、为 Sync 启用确认，或将 Sync 限制为仅 Fetch。手动 Pull 和 Push 保持可用。

默认 Sync 立即获取当前分支的上游。落后时只快进，领先时普通推送已有提交。仅支持常规远端跟踪分支。允许未提交修改，Git 拒绝覆盖时停止。分歧时保留现场。任务在插件服务进程内执行，点击任务查看最近日志。取消后应重新 Fetch 确认远端状态。

可单独复制此目录，用 Node.js 24、npm 11 执行：

```sh
npm ci --ignore-scripts
npm run typecheck
npm run build
npm test
```

build 输出 dist 供编译验证。Paseo 从源文件加载。获授权后可在此目录执行 `paseo plugin install .`，修改后用 `paseo plugin reload simple-git-sync`。

[需求](docs/requirements.md) · [设计](docs/architecture.md) · [路线图](docs/roadmap.md) · [变更](CHANGELOG.md)

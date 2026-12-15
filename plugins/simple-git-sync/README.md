# Simple Git Sync

面向多机切换、Agent 协作和大型游戏仓库。当前为 Paseo 0.21.4 官方双端示例，侧栏打开问候页面，通过 RPC 获取回复。尚无 Git 操作。

可单独复制此目录，用 Node.js 24、npm 11 执行：

```sh
npm ci --ignore-scripts
npm run typecheck
npm run build
npm test
```

build 输出 dist 供编译验证。Paseo 从源文件加载。获授权后可在此目录执行 `paseo plugin install .`，修改后用 `paseo plugin reload simple-git-sync`。

[需求](docs/requirements.md) · [设计](docs/architecture.md) · [路线图](docs/roadmap.md) · [变更](CHANGELOG.md)

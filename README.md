# demo-paseo-plugins

个人 Paseo 插件 Monorepo。每个 plugins/<id>/ 都可以单独复制、安装依赖、测试和发布。根目录无需安装依赖。

当前插件 [Simple Git Sync](plugins/simple-git-sync/README.md) 正在开发手动同步和后台任务。

使用 Node.js 24 和 npm，在根目录运行：

```sh
npm run plugin:list
npm run plugin:check-all -- --ci
```

[开发与命令](docs/development.md) · [架构](docs/architecture.md) · [规范](docs/conventions.md) · [独立发布](docs/publishing.md) · [参考项目](references/README.md)

保留仓库原有 [MIT LICENSE](LICENSE)。插件独立分发时的最终许可安排待决定。

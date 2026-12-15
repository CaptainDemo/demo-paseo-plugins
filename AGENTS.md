# demo-paseo-plugins

本仓库用 TypeScript 和 Paseo SDK 开发多个独立插件。每个插件单独管理依赖、测试、版本和发布。

## 工作入口

先确定目标插件，阅读 `plugins/<id>/AGENTS.md` 和该插件 `docs/` 下的相关设计文档。默认只修改目标插件目录。需要改动仓库级文件或其他插件时，说明原因。

- `plugins/<id>/` 是插件根目录，包含清单、运行入口、依赖锁文件和测试。当前插件见 [Simple Git Sync 工作指南](plugins/simple-git-sync/AGENTS.md)。
- [scripts/plugin.mjs](scripts/plugin.mjs) 负责发现插件和执行根目录命令。[CI 配置](.github/workflows/ci.yml) 定义跨平台检查。

## 按任务查阅

- 修改入口、RPC 或后台任务前，读[运行环境与模块边界](docs/architecture.md)。
- 新建插件、配置环境或排查检查失败时，读[开发指南](docs/development.md)。
- 调整依赖、命名或测试时，读[工程约定](docs/conventions.md)。引入第三方代码前查阅[参考索引](references/README.md)，核对对应版本的许可证。
- 安装、重载、打标签或提交市场审核前，读[独立发布指南](docs/publishing.md)。

## 开发与验证

- 保持插件自包含。依赖及锁文件在插件内维护，禁止引用其他插件的内部源码。出现稳定复用需求后再抽象。
- Client 负责界面，Server 负责文件和进程，Shared 只放两端可用的契约与纯逻辑。服务端长任务的生命周期独立于单次 RPC。
- 重要行为补自动化测试，实现变更同步更新相关文档。优先验证 Windows，兼顾 Linux 和 macOS。
- 使用 Node.js 24 和 npm 11，在仓库根目录运行 `npm run plugin:list` 确认 ID，再用 `npm run plugin:check -- <id>` 执行类型检查、构建和测试。首次安装或锁文件变化时追加 `--ci` 重装依赖。
- 改动仓库级脚本后运行 `npm run plugin:check-all`。未经明确授权，不得安装、覆盖或重载正在使用的 Daemon 插件。

## Git 与提交

- 使用 Conventional Commits，格式为 `type(scope): short imperative summary`。范围可省略，修改单个插件时优先用插件 ID。常用类型有 `feat`、`fix`、`docs`、`test`、`refactor`、`chore`。
- 每次提交只包含一个可审查的改动。暂存后核对范围，排除实验输出、参考源码和无关文件。提交消息只写一行简短的祈使句标题，省略正文、协作者署名和自动尾注。
- 未经明确授权，不得推送、创建发布标签、发布插件或执行破坏性 Git 操作。

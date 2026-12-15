# Simple Git Sync

先读 docs/requirements.md、docs/architecture.md、docs/roadmap.md。当前只保留示例 RPC。开发命令见 README.md，依赖变更后运行 npm ci --ignore-scripts，再执行 npm run typecheck、npm run build、npm test。

Git 只能在服务端执行。按 common directory 串行协调写操作，在执行前复核外部修改。不得自动清理、重置、强推或创建快照。继承用户 Git 配置，日志脱敏。客户端断开不得取消任务。

新增 Git 行为使用临时仓库和本地 bare remote 测试，覆盖多 worktree、脏工作区、分歧、断连、超时与取消。禁止拿用户工作区做写入测试。替换示例时同步替换 tests/skeleton.test.mjs 中的示例断言。

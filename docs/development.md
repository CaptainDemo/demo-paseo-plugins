# 本地开发

基线为 Node.js 24、npm 11、Paseo CLI 0.21.4。PowerShell 若限制脚本执行，可用 npm.cmd。CLI 未加入 PATH 时，可在 PowerShell 会话中执行：

```powershell
$env:Path = "$env:ProgramFiles\Paseo\resources\bin;$env:Path"
paseo --version
```

在仓库根目录：

```sh
npm run plugin:list
npm run plugin:check -- simple-git-sync --ci
npm run plugin:check -- simple-git-sync
npm run plugin:check-all
npm run plugin:install -- simple-git-sync --dry-run
npm run plugin:reload -- simple-git-sync --dry-run
```

--ci 在各插件内先执行 npm ci --ignore-scripts，重建 node_modules。常规检查复用已有依赖，依次执行 typecheck、build、test。CI 在三个系统执行 check-all 并传 --ci。预演只展示命令，实际安装和重载见[发布指南](publishing.md)。

## 新插件

参考[官方快速入门](https://paseo.sh/docs/plugins.md)。从根运行 `paseo plugin init plugins/my-plugin`，仅后端可追加 --server-only。进入新目录，设置显示名，执行 npm install --ignore-scripts 并保留锁文件。补齐 build、test、测试、AGENTS.md、README、OVERVIEW、CHANGELOG 和设计文档，再从根运行 `npm run plugin:check -- my-plugin --ci`。直接使用目标 CLI 生成模板，避免维护过期副本。

# 独立安装与发布

以下为授权后的操作示例。示例 owner、版本及市场标识需替换。安装会信任插件代码，先确认目标 Daemon 和运行 ID。

## 本地开发

从仓库根运行 `npm run plugin:install -- simple-git-sync`，等价于在插件目录运行 `paseo plugin install .`。目录必须在 Daemon 主机可访问。修改源码后运行 `npm run plugin:reload -- simple-git-sync`，对应 `paseo plugin reload simple-git-sync`。用 `paseo plugin ls` 检查 running 和错误。在自定义 --id 下安装时需直接向 CLI 传实际运行 ID。

## Git 和版本

仅在目标插件内更新 package.json 版本、锁文件、CHANGELOG、OVERVIEW 和兼容性要求。执行单插件 --ci 检查，检查 npm pack --dry-run 清单及源码依赖。确认分发许可和发布授权后，针对通过验证的提交创建 <plugin-id>-v<version> 标签。标签指向整个仓库，其他插件不跟随发版。

```sh
paseo plugin install git:owner/demo-paseo-plugins:plugins/simple-git-sync
paseo plugin install git:owner/demo-paseo-plugins:plugins/simple-git-sync --ref simple-git-sync-v0.1.0
```

--ref 可指定分支、标签或提交，用完整提交固定内容。私库需要 Daemon 的 Git 访问权限。子目录选择不隔离仓库读取权限。将来可单独导出插件目录到公开仓库，暂不做镜像。

当前源码直接加载。若 Git 包需要 npm 运行依赖，提交同步锁文件并评估官方 Manifest 准备命令 `"build": [["npm", "ci", "--omit=dev", "--ignore-scripts"]]`。Daemon 需能运行 npm。

## 官方市场

1. 准备公开 GitHub 目录链接，如 `https://github.com/owner/demo-paseo-plugins/tree/main/plugins/simple-git-sync`，另附目标提交或标签。也可提交公开 npm 包及版本。私库、本地路径和市场 ID 不能作为审核源。
2. 核对 [发布规范](https://paseo.sh/docs/plugins/publishing.md) 和 [审核政策](https://github.com/getpaseo/plugins/blob/main/REVIEW.md)。确保固定版本含入口、全部导入文件、清单、OVERVIEW.md、实际使用的图标和截图。说明权限、数据流和限制。介绍页不写安装命令。
3. 通过[官方表单](https://github.com/getpaseo/plugins/issues/new?template=submit-plugin.yml)填写名称、来源、分类和展示图片。机器人创建审核 PR，按反馈提供新修订。审核通过后以批准的固定版本上线，用户用 `paseo plugin install owner/slug` 安装。新标签不会自动更新审核版本。

## 可选 npm 渠道

目前插件 package.json 保持 private。决定公开后在独立发布副本中确认可用包名、移除 private、核对 files。需要安装运行依赖时按官方要求用 npm shrinkwrap 生成随包发布的锁，普通 package-lock.json 不随 npm 包发布。检查实际压缩包，授权后才执行 npm publish。版本安装示例为 `paseo plugin install npm:@owner/simple-git-sync@0.1.0`。

# 架构

单一 Git 历史。根 package.json 为 private，只调度 scripts/plugin.mjs。没有工作区、依赖提升、子模块或共享运行库。插件直接子目录名与 Manifest id 一致，目录中保留独立 package.json、锁文件、入口、测试及文档。脚本逐个切换工作目录执行 npm，发现缺失的清单或锁文件即失败。

依据 [Paseo 插件参考](https://paseo.sh/docs/plugins/reference.md)，0.21.4 的双端模板采用约定入口，Manifest 记录身份和兼容范围。

- index.client.tsx 注册 UI。client/ 使用宿主提供的 React Native 和插件 Client API，不访问 Node、凭据或 Git。
- index.server.ts 注册处理器。server/ 在 Daemon 机器的受信任子进程执行，负责文件、进程和任务生命周期。
- shared/ 只放两端可加载的契约、校验与纯逻辑。两端禁止互相导入。RPC 和订阅传递可序列化数据。

Paseo 分别从入口打包。当前插件只用宿主模块，SDK 等开发依赖用于本地检查。无需上传 dist 或设置 Manifest build。未来若增加服务端运行依赖，按发布指南检查安装方式。

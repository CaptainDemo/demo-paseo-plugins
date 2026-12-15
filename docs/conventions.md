# 工程约定

插件 ID 用小写字母、数字和连字符。显示名称放在 paseo-plugin.json 的 name。package.json 的 version 独立遵循 SemVer，requirements.paseo 是宿主兼容范围。每次改依赖都在插件目录更新 package-lock.json。

运行代码、配置与测试只能引用插件内文件或明确声明的依赖。禁止跨插件源码引用和依赖根目录工具包。出现稳定重复需求后再讨论共享模块。

保持入口简短。测试涵盖正常、失败和取消路径。Windows 优先覆盖空格、非 ASCII 路径和进程树清理。不得记录密钥、含凭据的远端地址或本地用户路径。

文档区分已实现、设计目标和待验证能力。第三方来源按 references/sources.json 登记版本和许可，复制前审核授权、署名和分发义务。

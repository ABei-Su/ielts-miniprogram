# 雅思自习室 · 微信小程序

使用微信原生 WXML、WXSS 和 JavaScript 开发的雅思学习课程项目。界面采用米白和暖棕配色，包含听读写练习、词汇复习、学习记录和录音跟读。

## 功能

| 模块 | 功能 |
| --- | --- |
| 题库与练习 | 搜索、题型和状态筛选、阅读作答、客观题判分与解析 |
| 听力 | 内置音频、定位、倍速、A–B 循环、原文与进度恢复 |
| 写作 | 字数统计、自查清单、草稿恢复、修改备注与历史版本 |
| 词汇 | 100词、美式音标和示范音、生词收藏、拼写自测、SM-2间隔复习 |
| 跟读 | 麦克风授权、录音回放、个人自查与需再练标记 |
| 学习记录 | 错题复练、到期词、历史与统计、JSON备份导出和恢复 |
| 可选云端 | 微信身份隔离、版本比较、同步重试、幂等处理与冲突副本 |

内置3组阅读、3组听力和4个写作任务，均为自编教学样例。103段音频已随工程提供，无需生成。官方资料仅提供来源入口，不将这些样例称为雅思真题。

## 在微信开发者工具中运行

1. 下载或克隆本仓库。
2. 导入仓库根目录，也就是包含 `project.config.json` 的目录。
3. 将 AppID 改为自己的小程序 AppID，或在开发工具中选择可用测试模式。
4. 点击编译。本地学习功能不需要构建 npm 或连接云服务。

公开版本采用示例 AppID、空云环境和关闭网络服务的默认配置，不包含开发者的实际云环境或密钥。游客/测试模式的录音与真机预览能力以微信开发者工具支持情况为准。

## 可选云开发

云同步代码包含在 `cloudfunctions/study` 与 `miniprogram/services` 中。使用者需要自己的 CloudBase 环境、集合权限和云函数部署。

- 在 `miniprogram/config.js` 填入自己的 `cloudEnv`，配置好云端后再开启 `networkServicesEnabled` 和 `autoSyncEnabled`。
- 数据集合为 `study_profiles`、`study_quota`、`study_speech`，客户端直接读写应关闭，由云函数使用微信上下文确定用户身份。
- 安装并审计依赖后，运行 `npm run bundle:cloud`，上传生成的 `tmp/cloud-deploy/study` 单文件部署目录。
- AppSecret、语音服务密钥等只在云端配置，不写入客户端或 Git 仓库。

详细说明见 [SECURITY.md](SECURITY.md)、[免费服务接入说明](docs/free-services.md) 和 [依赖部署决策](docs/adr/0005-cloud-dependency-security.md)。云服务价格和可用额度由服务提供方决定，本仓库不保证长期免费。

## 验证

需要 Node.js 20 或更新版本与 npm：

```sh
npm ci
npm ci --ignore-scripts --prefix cloudfunctions/study
npm run verify
```

`verify` 包括构建、格式、JavaScript/JSON、事件与资源检查、自动测试及依赖审计。测试中的云端存储替身不等同于真实环境验收。GitHub Actions 会执行相同检查。

## 项目结构

```text
miniprogram/       页面、领域规则、本地存储、题库与音频
cloudfunctions/    云函数及语音服务适配
scripts/           构建、检查与部署打包
tests/             自动测试
docs/              架构决策、资料来源与历史验证记录
```

## 当前边界

录音回放与个人自查可用，真实自动发音评分尚未接入，不提供模拟分数。写作只提供字数统计与自查。云端已有历史联调记录，双手机同步的正式验收仍待完成。`docs` 中的日期记录描述当时的开发状态，公开版本以本页说明的默认配置为准。

音标数据来源及第三方许可见 [资料来源](docs/content-sources.md) 和 [IPA 数据许可](docs/licenses/ipa-dict-MIT.txt)。

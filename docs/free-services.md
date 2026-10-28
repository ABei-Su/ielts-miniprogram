# 零费用服务接入

更新于2026-10-16。体验环境 YOUR_CLOUD_ENV_ID、study云函数及三个集合已就绪，自动同步已启用。真实云读写、独立客户端拉取与修复版同步回归已有通过记录。真实双手机验收待完成，评分未启用。原截图到期时间为2027-04-15 23:59:59，实际期限与额度以账号控制台为准。本地学习可离线使用。

## 自动同步：CloudBase 免费体验环境

官方入口：https://www.cloudbase.net/pricing 。选择免费体验环境，在云控制台核实账号资格、到期时间、资源额度及能否关联当前小程序。不要使用微信开发者工具中19.9元套餐入口，不选择自动续费或付费升级。免费体验并非永久无限资源，领取和续期以账号控制台实际结果为准。

现有工程已完成以下同步配置，仅重建环境时执行：取得免费环境后，将环境关联当前AppID，在数据库创建 study_profiles、study_speech、study_quota 三个集合，客户端读写权限均禁止，仅由云函数访问。先按README运行npm run bundle:cloud，再上传tmp/cloud-deploy/study打包目录，函数名称study；不要云端重新安装依赖。环境ID填入 miniprogram/config.js 的 cloudEnv，再开启 networkServicesEnabled；autoSyncEnabled 已开启。仅同步时保持 speechEnabled 为 false。

同一微信账号在两台设备验证：A提交练习，B前台自动获取；B修改收藏，A获取；断网编辑后重连；两端同时修改时显示冲突，明确选择前保留两份备份。实际编辑期间不拉取覆盖草稿。不同微信账号应互不可见。后台暂停轮询，前台每30秒检查、保存后3秒防抖；网络失败最多按2、5、15秒重试。

## 自动评分：Azure Speech F0 候选方案

价格依据：https://azure.microsoft.com/en-us/pricing/details/speech/ 。功能依据：https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-pronunciation-assessment 。免费页列出语音转文字月度额度，基础发音评测使用对应计费模型；必须在实际账号确认F0资源支持所需发音评测、免费额度及区域可达性，不能仅凭配置字符串认为已获得免费资格。没有F0选项或提示收费时停止，不升级S0。

确认资源后，只在云函数环境变量设置：SPEECH_PROVIDER=azure-f0、AZURE_SPEECH_TIER=F0、AZURE_SPEECH_ENDPOINT（资源HTTPS端点）、AZURE_SPEECH_KEY（密钥）。密钥不要填入前端、仓库或聊天。重新部署后再打开客户端 speechEnabled。仅填写F0无法检查实际订阅SKU，需控制台核实。

客户端录制16kHz单声道WAV，服务端验证PCM 16bit与0.4—10.5秒时长；返回服务的AccuracyScore和音素反馈，不生成模拟分数，不把分数换算为雅思成绩。关闭额外韵律评测。每用户每日最多30次，全应用每月预算12000秒，每次预留11秒，失败不返还；这不是整个Azure账号的额度管理，资源不应与其他应用共享使用。

验收需真实手机对至少10个词录制并观察音素反馈，检查无声/权限拒绝/超时/额度耗尽。当前单元测试使用协议样例，不能代替该验收。若免费资源资格、区域或网络不可用，则保持评分关闭并继续使用录音回放，不将其标记为自动评分完成。

## 最新状态：数据库已就绪

用户完成集合权限设置后，真实health检查全部通过，客户端直接读取三个集合均被拒绝。networkServicesEnabled=true、autoSyncEnabled=true、speechEnabled=false；已启用同步，真实云端快照与本机一致，独立空白客户端拉取通过。还需两台真实手机验证；Azure F0尚未配置。

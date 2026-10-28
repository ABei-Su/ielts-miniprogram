# 数据和部署说明

## 依赖修复状态

2026-10-16：原6项npm依赖告警（1中危、5高危）已修复，本地重新执行npm ci后完整依赖审计为0。保持wx-server-sdk 4.0.2，通过overrides固定Axios 0.34.0、lodash.unset 4.18.0；将仍有漏洞的独立lodash.set替换为项目薄适配包，实际调用官方Lodash 4.18.1的set实现。不是忽略告警或仅改版本标签。来源与兼容性取舍见docs/adr/0005-cloud-dependency-security.md。

审计命令：npm run audit。完整验证：先npm ci，再npm ci --ignore-scripts --prefix cloudfunctions/study，然后npm run verify。审计数据库会更新，0告警只代表本次已知依赖漏洞检查，不等于不存在其他安全问题。

部署必须运行npm run bundle:cloud，将已审计依赖打包到tmp/cloud-deploy/study/index.js，再上传该目录；不要直接上传源码目录或让云端重新安装依赖。本次实测平台对随包node_modules的处理不可靠，故采用单文件部署，消除远端安装差异。真实health响应的dependencies字段用于核对实际加载版本，不包含密钥或文件路径。适配包源码在cloudfunctions/study/vendor内，Lodash原许可随npm依赖保留。上游SDK解决旧依赖后应移除适配层并重新验证。

## 数据边界

学习记录保留本机副本并同步到用户的体验环境。三个数据库集合禁止客户端读写，云函数只以微信上下文OPENID确定归属；不信任客户端身份字段，不开放匿名HTTP入口。

评分尚未启用。将来录音仅在主动确认后发送到配置的Azure F0资源，原始录音不写入数据库。所有密钥只存云函数环境变量，不写入前端、仓库或聊天。JSON备份含作文与学习记录，请妥善保管。

反馈问题只提供脱敏错误码、版本与复现步骤，不附密钥、录音或个人备份。

线上已核对修复版本：health返回上述版本，三个集合正常；事务、幂等重放和学习快照一致性验证通过。

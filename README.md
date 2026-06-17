# HomeLedger

## 配置测试环境

将 `project.config.example.json` 复制为 `project.config.json`，填入自己的小程序标识。把 `miniprogram/envList.example.js` 复制为同目录的 `envList.js`，设置云开发测试环境。在 `adminOps` 云函数的环境变量 `HOMELEDGER_ADMIN_OPENIDS` 中设置管理员标识，多个值用英文逗号分隔。留空时拒绝所有管理员请求。使用微信开发者工具打开项目根目录，用模拟数据验证云函数。


[English](README.en.md)

HomeLedger 是用于家庭记账的微信小程序。家庭成员可以记录收支、查看统计并管理共享权限。客户端代码位于 `miniprogram/`，云函数位于 `cloudfunctions/`。

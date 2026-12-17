# 衣先知

管理自己的衣物，组合并保存穿搭，需要时再生成试穿效果。原生网页界面通过 Capacitor 打包 Android，后端使用 Node.js 和 SQLite。

这是从原型中筛选代码后建立的独立仓库，不包含真实账号数据、密钥、参考项目或旧 APK。当前为 1.7.6 团队版，包含日常穿搭与网购试搭两条链路，支持批量整理、天气选搭、自由画布、任务找回、次数明细与订单反馈，提供调试 APK 和可部署后端；验收状态见 [任务看板](documents/task-tracker.md)。

## 1.7.6 电脑试衣演示

使用 Node.js 24。在仓库根目录执行以下命令，打开 [本机试衣间](http://127.0.0.1:17651/)。按 Ctrl+C 停止服务。

```sh
npm ci
npm run demo:desktop
```

首次打开会载入三件示例衣物。点击单品选中或移除，拖动衣物调整位置。上拉中间的灰色横条可展开衣橱，下拉可放大预览。左侧可以切换屏幕尺寸。衣橱和拼贴保存在当前浏览器。此入口只在回环地址运行，无需邮箱或 AI 密钥，不提供真实生图、账号同步和支付。演示脚本位于 `scripts/desktop/`，不会打入正式网页或 APK。

## 团队接入

试衣页支持三档预览、场景编辑和已选单品清单。试穿记录支持查看单品和恢复搭配。请一起更新前后端，以启用相同搭配提醒与显式重新生成。模型、鉴权、会员计次、结果同步仍由团队后端管理。Android 首次构建请在安装依赖后执行 `npm run android:sync`，详见[部署指南](documents/core/deployment.md)。

## 开发

需要 Node.js 24 和 npm。先安装依赖，再构建静态页面：

```sh
npm ci
npm run build:web
npm start
```

打开 `http://localhost:8394/login.html`。本地开发网页默认同源请求后端；生产配置从 `server/.env.example` 复制到 `server/.env`，由部署者填写；不要提交该文件。客户端不提供本地演示或服务地址配置入口，AI 能力全部由服务端配置；连接或配置异常时页面直接提示对应能力暂不可用。

```sh
npm test
npm run test:product
npm run test:journeys
npm run test:sync
npm run test:release
npm run test:membership
npm run test:production
```

已实现 6 件可隐藏预设、已拥有/想买衣物、原图及透明派生图、免费条件选搭、自配穿搭与收藏、独立 AI 推荐/试穿、持久任务与费用约束、私有图片、增量同步、备份及账号注销。进入页面和换衣不调用 AI；真实模型和邮箱配置由部署者填写。本地生图/检查/去背景接口见 [接入契约](documents/contracts/local-ai.md)，未配置时保持禁用。

第三轮增加 [会员与订单](documents/modules/m5-billing.md)、渠道验签、后台查单与对账、云端试穿、HTTPS 代理、数据库与图片快照。支付渠道和供应商默认关闭。购买次数包，次数立即到账、长期有效、可叠加，无自动扣款和月份周期。

Android 构建与后端部署见 [部署指南](documents/core/deployment.md)。[文档索引](documents/index.md) 按核心规范、客户端、业务模块和接口契约组织。

先了解产品可读 [Android 产品需求](documents/clients/android/prd.md)；了解代码和数据可读 [架构说明](documents/core/tech-stack.md)、[数据库设计](documents/contracts/database.md) 与 [接口契约](documents/contracts/api.md)。当前实际检查结果见 [验证记录](documents/testing/latest.md)。

素材来源与待核验事项见 [素材清单](documents/core/assets.md)。本仓库尚未自行指定整仓开源许可证，不能把图标或字体的许可当作所有继承代码与图片的许可。

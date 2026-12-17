# 衣先知

管理自己的衣物，组合并保存穿搭，需要时再生成试穿效果。原生网页界面通过 Capacitor 打包 Android，后端使用 Node.js 和 SQLite。

团队版 1.7.6（Android versionCode 20）基于 [胡智杰的 CNB 1.5.1](https://cnb.cool/agazigi/yixianzhi) 提交 `852389c`。改动前构建的 336 个前端应用资源与群内 `app-debug.apk.1` 逐字节一致，未比较打包工具生成的两个桥接文件。APK 无法验证服务器版本。示例配置已清空邮箱凭据。

本版保留局域网连接、千问试穿与去背景，增加三档试衣布局、已选单品列表、画布位置保存、历史搭配恢复和重复试穿提醒。

电脑预览使用 Node.js 24，运行 `npm ci` 和 `npm run demo:desktop`，打开 `http://127.0.0.1:17651/`。该模式使用本地拼贴。真人试穿需要在服务器的 `server/.env` 配置 `DASHSCOPE_API_KEY`、独立的 `AUTH_SECRET` 及登录邮件服务，手机在服务连接页填写同一局域网的服务器地址。

## 开发

需要 Node.js 24 和 npm。先安装依赖，再构建静态页面：

```sh
npm ci
npm run build:web
npm start
```

打开 `http://localhost:8394/login.html`，在服务连接页选择本地演示。生产配置从 `server/.env.example` 复制到 `server/.env`，由部署者填写；不要提交该文件。

```sh
npm test
npm run test:product
npm run test:journeys
npm run test:sync
npm run test:release
```

已实现 6 件可隐藏预设、已拥有/想买衣物、原图及透明派生图、免费条件选搭、自配穿搭与收藏、独立 AI 推荐/试穿、持久任务与费用约束、私有图片、增量同步、备份及账号注销。进入页面和换衣不调用 AI；真实模型和邮箱配置由部署者填写。本地生图/检查/去背景接口见 [接入契约](documents/contracts/local-ai.md)，未配置时保持禁用。

Android 构建与后端部署见 [部署指南](documents/core/deployment.md)。[文档索引](documents/index.md) 按核心规范、客户端、业务模块和接口契约组织。

先了解产品可读 [Android 产品需求](documents/clients/android/prd.md)；了解代码和数据可读 [架构说明](documents/core/tech-stack.md)、[数据库设计](documents/contracts/database.md) 与 [接口契约](documents/contracts/api.md)。当前实际检查结果见 [验证记录](documents/testing/latest.md)。

素材来源与待核验事项见 [素材清单](documents/core/assets.md)。本仓库尚未自行指定整仓开源许可证，不能把图标或字体的许可当作所有继承代码与图片的许可。

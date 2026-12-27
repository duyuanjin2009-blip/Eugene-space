# Eugene Space 3.1.0

首页保留四套原有主题。新增入口使用原有导航和主题色。

- [消息](https://duyuanjin2009.site/#messages)提供联系人、多助手讨论、临时会话和资料操作。会话保存在当前浏览器，模型调用取决于后台配置和 API 服务商。
- [公共聊天室](https://duyuanjin2009.site/#rooms)支持游客、注册用户和管理员。使用 WebSocket，历史记录由房间独立保存。站主可以配置密码、成员、附件、慢速发言、屏蔽词和总结开关。聊天存档与站点备份分开。
- [文章管理](https://duyuanjin2009.site/#posts)和[写文章](https://duyuanjin2009.site/#publish)支持草稿、修订、可视化编辑、Markdown、内容区块、预览和定时公开。编辑器之间转换限于兼容格式，复杂 HTML 应先保留原文。
- [网页复刻](https://duyuanjin2009.site/#clone)用于已获授权的公开 HTTPS 静态页面。会跳过脚本、表单及不受支持的资源。源站依赖动态接口时需要自行补充后端。
- [费用控制中心](https://duyuanjin2009.site/#cost)默认仅提醒。预算根据站内模型用量和后台单价估算，报表区分 Cloudflare 采样与站内计数。账单以服务商为准。预算拦截仅在管理员主动启用并配置后生效。
- [个人中心](https://duyuanjin2009.site/#mine)、[笔记](https://duyuanjin2009.site/#journal)、[工具](https://duyuanjin2009.site/#kits)、[备份与检查](https://duyuanjin2009.site/#backup)分别提供个人记录、云文档、浏览器本地工具和站点维护操作。

## 部署与回退

运行 `npm ci`、`npm run build` 和 `node build-manifest.mjs`。将 `worker.js` 按 ESM 格式打包。上传 `public` 下的静态资源，并将 `public/_headers` 作为静态资源的 `config._headers`。保留原有数据库、对象存储、定时任务和密钥，API 与管理入口继续优先交由 Worker 处理。

为 `rooms.js` 单独建立内部 Worker `eugene-space-rooms`，首次部署迁移标签为 `rooms-v1`，新建 SQLite 类 `OrbitRoom`，绑定同名类为 `ROOMS` 并复用 `MEDIA` 存储桶。无需外网路由。主 Worker 将 `ROOMS` 指向该脚本导出的类。后续部署不要重复创建类。主站可独立切回先前版本，房间历史和对象存储无需删除。

## 验证

`npm test` 包含原有回归测试与 `node tests/run.cjs --community`。可通过 `CHROMIUM_PATH` 指定 Chromium 路径。社区用例在本地测试站点运行，网页导入使用固定样例。另在本地安装 `miniflare@4.20260405.0` 后运行 `node tests/rooms.cjs`，验证双客户端收发、投票、禁言、重连、撤回和会话注销。

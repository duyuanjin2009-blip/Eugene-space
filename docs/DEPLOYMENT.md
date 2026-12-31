# Cloudflare 手动部署和恢复

本文针对当前 Worker 部署方式。GitHub main 保存代码，提交不会自动更新线上站点。

## 当前资源

| 项目 | 值 |
|---|---|
| Worker | `eugene-space` |
| 正式域名 | https://duyuanjin2009.site |
| Workers 备用域名 | https://eugene-space.duyuanjin2009.workers.dev |
| D1 数据库 | `eugene-space` |
| R2 私有标准桶 | `eugene-space-media` |
| Worker 入口 | `worker.js` |
| 静态资源目录 | `public/` |
| 兼容日期 | `2026-12-24` |
| Cron | `17 * * * *` |

## 新账户首次安装

先从 GitHub 克隆仓库。需要 Node.js 22.13 或以上版本：

```bash
git clone https://github.com/duyuanjin2009-blip/Eugene-space.git
cd Eugene-space
npm ci
npm run build
```

在 Cloudflare D1 创建目标数据库。在新库的 SQL Console 执行仓库根目录的 `schema.sql`。它建立站点配置、会话、计数、文件索引、留言、活动和成绩等表。已有生产数据库不要删表重建。

创建 R2 桶并保持私有访问。HTML 游戏内容通过 Worker 权限路由返回。D1 的文件索引和 R2 对象要一起备份迁移。

在 Workers 创建 `eugene-space` 模块 Worker，将 `worker.js` 设为入口并部署 `public/` 静态资源。配置 Assets 的 worker-first 路由 `/api/*`、`/admin`、`/admin/`、`/u/*`。其余静态资源交给 Assets。不要通过 Pages 项目上传目录来代替本项目的 Worker。

| Binding | 类型 | 用途 |
|---|---|---|
| `DB` | D1 Database | 对应上面创建的库 |
| `MEDIA` | R2 Bucket | 对应私有桶 |
| `STATUS` | D1 Database | 独立监控数据库 `eugene-space-status` |
| `TS_KEY` | Text | Turnstile Site key |

另外创建三个 Worker Secret。Cloudflare 控制台不会再次展示 secret 内容，首次设置时请在密码管理器里保管。

| Secret | 内容 |
|---|---|
| `TS_SECRET` | Turnstile Private key |
| `SETUP_HASH` | 初始化码小写 SHA-256 十六进制摘要 |
| `PEPPER` | 至少 32 随机字节转换成十六进制 |

在受保护的本机终端生成初始化码和 pepper。将显示出来的一次性码私下交给站主，只把摘要放入 Worker Secret。不要把输出复制到 GitHub、README 或公开截图：

```bash
node -e "const c=require('node:crypto');const code=c.randomBytes(20).toString('hex');console.log('一次性初始化码:',code);console.log('SETUP_HASH:',c.createHash('sha256').update(code).digest('hex'));console.log('PEPPER:',c.randomBytes(32).toString('hex'))"
```

Turnstile 建立 Managed widget，将正式和备用域名都加入允许主机名列表。`TS_KEY` 和 `TS_SECRET` 必须来自同一 widget。绑定正式域名到 Worker Custom Domain，避免修改现有邮件 DNS。保留 Workers 备用域名。添加 Cron `17 * * * *`，用于每小时清理到期文件记录、相应 R2 对象和过期会话。

发布后访问 `/api/auth`，首次启动应显示 setup 为 true。打开 `/#admin`，用初始化码设置至少 12 位的管理员密码。提交后初始化码即失效。退出并用新密码重新登录，从「系统」下载私密备份。确认 `/api/admin/dashboard` 未登录返回 401。

## 独立状态服务

1. 在独立的 D1 库 `eugene-space-status` 执行 `status.sql`。主 Worker 的 `STATUS` 也指向此库。
2. 建立 `eugene-space-status` Worker，入口 `status.js`，绑定主库 `DB`、主桶 `MEDIA`、监控库 `STATUS`。无需主站密钥。更换域名时同步替换代码里的主站地址以及前台链接。
3. 绑定 `status.duyuanjin2009.site`，设置 Cron `*/5 * * * *`。通过 `/api/status` 验证最新时间、延迟和状态。没有采样时保留未知状态。
4. 主站后台的「运行状态」可配置监控名称、阈值、同站静态文件及公告。更换主站版本不需要清空监控库。手工部署状态服务时保持原调度。

## 日常手动更新

1. 执行 `npm ci`、`npm run build`、`node build-manifest.mjs` 和 `npm test`。提交源码及 `manifest.js` 到 GitHub main，核对提交 SHA。生成的 `authlib.js` 仅随主站部署，禁止放入 public。
2. 先部署资源服务 `eugene-space-showcase`（入口 `showcase.js`），再部署主站 `eugene-space`（入口 `worker.js`，静态目录 `public/`）。两个 Worker 都导入 `./public/package-rules.js`，使用打包工具时将依赖一并打包。通过模块 API 上传时两边都需附带名为 `public/package-rules.js` 的 ES 模块。主站还需带上 `hub.js`、`security.js`、`authlib.js`、`system.js` 和 `manifest.js`。主站静态目录保留 package-rules.js给浏览器使用，并应用 `public/_headers` 中的响应头。
3. 核对原有 `DB`、`MEDIA`、`TS_KEY`、`STATUS` 四个绑定和 `TS_SECRET`、`SETUP_HASH`、`PEPPER` 三个 secrets 仍在。确认 Assets 路由仍覆盖 API 与后台路径。
4. 保留当前 Custom Domain、备用域名和 Cron，不切换到 GitHub 自动部署。
5. 等待 Cloudflare 部署显示 Active。检查首页、`/api/site`、`/api/auth`、图片、游戏资源、播放器及后台登录。
6. 在后台用小文件做一次上传和下载检查。登记 GitHub 提交 SHA 与 Cloudflare deployment ID。

生产环境必须沿用原 D1 和 R2。若连接空数据库，网站会重新显示首次设置，但原站内容不会自动出现。secret 不会从 GitHub 恢复。

### 2.0.4 启动动画结束时机

新字标完整绘制后才结束启动过渡，首页加载和动画分别就绪时才淡出。使用独立版本号记录本会话的动画状态，旧版会话记录不会让新版动画提前关闭。跳过、减少动态效果和加载保护均保留。

### 2.0.3 启动动画

首页启动时以 SVG 笔画绘制 Eugene Du. 品牌字标，兼容窄屏和横屏，提供跳过入口。系统开启减少动态效果时会跳过绘制。动画和原有星空背景、首页淡出衔接。首页资源使用 public Assets 发布。

### 2.0.2 绑定与回滚

本次升级复用原有表结构。保留 PEPPER，否则验证器密钥、API 密钥和恢复码可能无法使用。安全中心要求正式域名。更换域名前先验证恢复码和可用备用登录方式，在 security.js 调整域名后重新注册密钥。

- 主站明文变量 RELEASE_SHA、RELEASE_DATE 分别记录实际提交和 ISO 时间。RELEASE_HISTORY 为说明字符串的 JSON 数组。USAGE_SNAPSHOT 为包含 end、A、B、workers 的 JSON 对象，分别记录采样时间、当月标准存储两类操作和 UTC 当日 Worker 请求数。
- 实时检查可选配置 CF_ACCOUNT_ID 和只读分析 secret CF_READ_TOKEN。缺失时仍可查看本地统计和部署时账户快照。请勿把账户令牌放在前端或仓库里。
- 若要回退到不支持新认证策略的旧版本，请先限制后台访问。旧版只识别密码，不能继续强制第二因素。记录两个 Worker 的版本，优先向前修复。回退不应覆盖 D1 或 R2。

## 备份和恢复

后台系统下载的 JSON 含站点内容、私人工作台、业务表记录和文件索引。导入只恢复站点配置和工作台，不能恢复 R2 文件本体，也不会重放历史留言、统计和活动数据。应另存 D1 备份及 R2 对象副本，并标记相同时间点。

新版本故障时在 Cloudflare Workers → Deployments 选择上一正常版本回滚。Worker 回滚不会撤销 D1 或 R2 的新写入。发现数据损坏时暂停管理写入，另存当前快照，再从匹配的 D1 恢复点和 R2 备份恢复。

忘记管理员密码时，不能通过删 D1 表来重置。后台登录只允许首次设置时使用初始化码。请使用 Workers 服务端的受控管理流程重设密码，并清理旧 sessions，然后重新登录。若无受控运行环境，先保留原 D1 与 R2，避免意外抹掉站点内容。

## 验证与排错

| 检查 | 预期 |
|---|---|
| `/api/auth` | JSON 显示 admin 状态与 setup 状态，不包含机密 |
| `/api/site` | 返回公开首页配置 |
| 未登录打开 `/api/admin/dashboard` | HTTP 401 |
| 错误初始化码 | HTTP 403 |
| 留言等写入 | 必须通过有效 Turnstile token |

首页资源 404 时检查完整静态目录和大小写。API 500 时核对绑定名称、`schema.sql` 和 Worker 运行日志。验证码拒绝时确认本站 host 在 allowlist 且两个 key 匹配。文件不能下载时检查权限、期限，并分别核对 D1 文件索引与 R2 对象。生产资源用量以 Cloudflare 账单为准，站点显示的统计只是自身估算。

`POST` API 需同源、携带 `X-Space: 1` 和 JSON。后台接口要求管理员会话。不要用脚本绕过前端流程修改生产数据。



## 2.0 独立运行域名与升级

- 主站继续使用原有 DB、MEDIA、STATUS、TS_KEY、TS_SECRET、PEPPER 和 SETUP_HASH。密钥必须保留，首次配置 AI 参见 [AI 接入指南](AI-DESIGN.md)。主站不再依赖 Workers AI 绑定。
- 创建模块 Worker `eugene-space-showcase`，入口 `showcase.js`，只绑定主库 DB 和桶 MEDIA。分别绑定 `pages.duyuanjin2009.site`、`3d.duyuanjin2009.site` 和 `games.duyuanjin2009.site`。主域名不要绑定到此 Worker。迁移站点时统一替换主机校验、域名拼接和分享 URL。
- 发布前检查子域名冲突。先发布独立运行 Worker，再上传主站全量静态资源和模块，最后更新状态 Worker。原有安装无需清空或重建表。新版本使用 config 记录网页、历史版本、AI 密文、项目详情和分片任务。
- 更新后首次保存站点会分离大块项目元数据。跨版本回滚前请同时备份 D1 和 R2，旧版本不认识新增素材权限和分离后的数据。管理页导出的 JSON 包含私密数据及网页预览凭据，严禁提交到版本库。


### 3.0 数据与回滚

发布前运行 npm run build 生成 public/vendor 和 authlib.js，再运行 node build-manifest.mjs。使用 npm test 运行原有套件和单独的 3.0 测试库。线上保留原有数据库、对象桶、Secrets、路由与触发器。新记录使用现有 config 表，回退到 2.0.4 时保留这些记录，旧版不会显示新增的功能。切勿用测试数据库替换生产数据。上一个正式 Worker 版本为 63beb649-b7f7-4415-a4e8-d1c07701094e。

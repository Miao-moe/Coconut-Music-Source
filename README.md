# 拾光音源 (Shiguang Music Source)

拾一束光，让每一首歌重新响起。

> 拾った光を、歌に還す。

> 本项目前身为 **新星澜音乐源 (StellarWave Music Source)**，现更名为 **拾光音源**；仓库同步更名为 [Miao-moe/Lumen-Music-Source](https://github.com/Miao-moe/Lumen-Music-Source)。原作者为 曦&無名&云汀（Miao-moe），在此致谢。

拾光音源是专为洛雪音乐（LX Music）打造的自定义聚合音源，覆盖 QQ、网易、酷我、酷狗、咪咕、汽水六大平台，并同时提供 MusicFree 与 QZMusic 的五个单平台插件。春·惊蛰起新增从 MusicFree（MF）插件静态移植的 LX 上游，只保留取链逻辑，不依赖 axios，也不会远程执行插件代码。每个平台维护一条按实测可用性排序的后端兜底链，配合路由级失败冷却、4.5 秒单后端硬超时、7 秒总预算、15 分钟 LRU 缓存与逐级降音质；所有取链动作均有日志输出，可在控制台执行 __coconutLog.dump() 导出。

版本号采用「季·节气」制：当前季为 **夏**，当前版本为 **小满**，首版为 **立春**（二十四节气之首），后续随维护按节气顺延。主脚本命名为 `lumen.js`，旧的 `coconut.js` 已移除，请改用新地址订阅。

---

## 目录

- [特性](#-特性)
- [支持平台与音质](#-支持平台与音质)
- [安装与使用](#-安装与使用)
- [获取音源脚本](#-获取音源脚本)
- [多端插件](#-多端插件musicfreeqzmusic澜音青听)
- [可选配置](#-可选配置)
- [更新日志](#-更新日志)
- [路线图](#-路线图)
- [接口维护](#-接口维护)
- [常见问题](#-常见问题)
- [相关链接](#-相关链接)
- [许可证](#-许可证)

---

## ✨ 特性

- **QQ 直链修复**：新增落月直链接口（`api.vkeys.cn/music/tencent/song/link`），按 6/8/10/14 音质代码逐档取链。实测 VIP《晴天》128k 4,317,292 字节、320k 10,792,943 字节、FLAC 55,397,039 字节、臻品母带 186,980,254 字节，Range 206 与文件头全部通过；风控（110001）时自动换邻近档，RS01/RS02 试听一律丢弃。
- **多端插件**：除 LX 脚本外，另提供 MusicFree 与 QZMusic 各五个单平台插件（`mf/`、`qz/` 目录），每个插件自带搜索、取链与歌词；MusicFree 另附订阅清单 [`mf/plugins.json`](./mf/plugins.json) 可一次导入五平台。澜音 v3 插件 [`lumen.ceru.js`](./lumen.ceru.js) 与青听配置 [`lumen.qing.json`](./lumen.qing.json) 继续提供，澜音插件目前仅 QQ。
- **残像 API 接入**：QQ（128/320/flac/hires/master/atmos）、酷我（128/320/flac）、汽水（higher/highest/lossless/hi_res）走 `api.cxzja.cn`，用户 token 加密存于 `KEY_VAULT`，`@canxiang_token` 可覆盖。
- **汽水音乐**：新增 `qs` 平台，官方 `seo_track` 明文 AAC 128k/320k + 残像 `qsmusic2` 高音质兜底。
- **母带优先**：标准 LX 的 `flac24bit` 与 Walnut 的 `master / atmos_plus / atmos / hires` 均进入最高音质链，按 Master → Hi-Res/臻品 → FLAC 尝试；上游静默降级为 MP3 时不会冒充母带。
- **QQ VIP 与 Walnut 修复**：支持纯数字 songId 自动转换 songmid/mediaMid（改用 `c.y.qq.com` 搜索接口，不依赖时好时坏的 `ws.suol.cc`）；官方请求会从 `@tx_cookie` 提取匹配的 `uin/loginType`。
- **MF 转 LX 上游**：静态移植 Z·QQ、Thomas·网易/酷我/酷狗、咪咕 PC、温·咪咕六个 MF 取链后端，统一转换为 LX 音质与 URL 格式。
- **多后端兜底**：五大平台共 31 个后端，任一后端失效自动切换下一个，单一后端故障不影响整体可用性。
- **结构化调度**：统一音源注册表集中管理平台、音质和后端；网络故障采用 10 分钟路由冷却，同一请求内不重复撞击，内容缺失或无权限不误伤整个后端。
- **LRU 缓存**：同一歌曲同一音质 15 分钟内直接复用链接（最多 300 条），避免旧版 6 小时缓存复用已过期的签名 URL。
- **音质自动降级**：从请求档位向低逐级回退（flac24bit → flac → 320k → 128k），优先保证能播。
- **试听片段识别**：QQ 平台识别 RS01/RS02 试听直链并直接跳过，不让 60 秒片段冒充正曲；酷我识别 `bitrate$1` 试听片段直链并跳过。
- **酷狗 v5 签名直连**：内置 `gateway.kugou.com/v5/url` 参数签名算法，免费歌曲实测可取直链。
- **咪咕双路兜底**：官方 listen-url v2.4 / v2.2 与自建 H5 v2.4 转发接口（带防爬请求头）多路尝试；咪咕 ID 缺失时自动经公开搜索接口解析并缓存。
- **密钥加密存储**：脚本正文完全明文可读，仅将内置 API 密钥/Token 以「XOR + Base64」加密存放，运行时解密使用。
- **双端兼容**：同时兼容洛雪桌面版与移动版自定义源规范，移动端无 Node/Browser 宿主 API 依赖。

---

## 📦 支持平台与音质

| 平台 | 支持音质 |
| --- | --- |
| QQ 音乐 (tx) | 128k, 320k, flac, flac24bit |
| 网易云音乐 (wy) | 128k, 320k, flac, flac24bit |
| 酷我音乐 (kw) | 128k, 320k, flac, flac24bit |
| 酷狗音乐 (kg) | 128k, 320k, flac, flac24bit |
| 咪咕音乐 (mg) | 128k, 320k, flac, flac24bit |
| 汽水音乐 (qs) | 128k, 320k（官方明文 AAC）, flac, flac24bit（残像 qsmusic2） |

标准洛雪使用 `128k / 320k / flac / flac24bit`；Walnut 移动端扩展的 `master / atmos_plus / atmos / hires` 也已适配，并统一进入母带优先链。高音质能否获取取决于歌曲版权与账号权限：无权限时自动降级为普通音质，不做任何会员绕过。

---

## 🔧 安装与使用

1. 打开洛雪音乐，进入「设置」→「音源管理」→「自定义音源」。
2. 点击右上角「+」（或「新建」），把音源脚本的完整内容粘贴进编辑框。
3. 保存并启用该音源，在播放页右上角把音源切换为「拾光音源」即可。

---

## 📄 获取音源脚本

- **方式一（推荐）**：直接下载仓库根目录的 [`lumen.js`](./lumen.js)，用文本编辑器打开后复制全部内容。
- **方式二**：用命令行获取：

```bash
curl -O https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/lumen.js
```

注意：脚本必须完整复制（从开头 `/**` 注释块到最后一行 `console.log`），中间截断会导致初始化失败。

---

## 🧩 多端插件：MusicFree、QZMusic、澜音、青听

### MusicFree（五个单平台插件 + 订阅）

| 平台 | 文件 | 网络地址 |
| --- | --- | --- |
| QQ 音乐 | [`mf/lumen-tx.js`](./mf/lumen-tx.js) | `https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/mf/lumen-tx.js` |
| 网易云音乐 | [`mf/lumen-wy.js`](./mf/lumen-wy.js) | `https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/mf/lumen-wy.js` |
| 酷我音乐 | [`mf/lumen-kw.js`](./mf/lumen-kw.js) | `https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/mf/lumen-kw.js` |
| 酷狗音乐 | [`mf/lumen-kg.js`](./mf/lumen-kg.js) | `https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/mf/lumen-kg.js` |
| 咪咕音乐 | [`mf/lumen-mg.js`](./mf/lumen-mg.js) | `https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/mf/lumen-mg.js` |

订阅地址（「插件管理」→ 右上角 → 订阅 → 添加）：

```text
https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/mf/plugins.json
```

- 每个插件只负责一个平台，自带搜索、`low / standard / high / super` 四档取链与歌词，安装后即可独立搜索。
- 酷狗无登录态只能取到免费歌曲直链，付费/会员歌曲会明确提示「可能需要会员或已下架」。
- QQ 插件继续使用落月直链，VIP 歌曲按音质档逐级回退。

### QZMusic（五个单平台插件）

| 平台 | 文件 | 插件 ID |
| --- | --- | --- |
| QQ 音乐 | [`qz/lumen-tx.js`](./qz/lumen-tx.js) | `lumen-tx` |
| 网易云音乐 | [`qz/lumen-wy.js`](./qz/lumen-wy.js) | `lumen-wy` |
| 酷我音乐 | [`qz/lumen-kw.js`](./qz/lumen-kw.js) | `lumen-kw` |
| 酷狗音乐 | [`qz/lumen-kg.js`](./qz/lumen-kg.js) | `lumen-kg` |
| 咪咕音乐 | [`qz/lumen-mg.js`](./qz/lumen-mg.js) | `lumen-mg` |

- QZ 插件按 v2 规范导出 `pluginInfo`，各自实现 `musicSearch.search`、`getUrl`、`getLyric`，音质档为 `128k / 320k / flac / flac24bit`。
- 网易、酷我、酷狗、咪咕不再依赖青听内置节点，安装对应插件后即可搜索与播放。

### 其他客户端

| 客户端 | 文件 | 安装方式 |
| --- | --- | --- |
| 澜音 v3 | [`lumen.ceru.js`](./lumen.ceru.js) | 「设置 → 插件管理 → 添加插件」选择本地文件（目前仅 QQ） |
| 青听音乐 | [`lumen.qing.json`](./lumen.qing.json) | 「我的 → 导入音源配置」粘贴 `https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/lumen.qing.json` |
| 旧版单文件（仅 QQ） | [`lumen.mf.js`](./lumen.mf.js)、[`lumen.qz.js`](./lumen.qz.js) | 兼容旧订阅，建议改用 `mf/`、`qz/` 下的分平台版本 |

- 澜音插件提供 `music.search@1`、`music.resolve@1`、`music.lyrics@1` 三个协议，源码位于 [`ceru-src`](./ceru-src)，修改后执行 `npm install && npm run build`，再把 `dist/plugin.js` 复制为根目录的 `lumen.ceru.js`。
- 青听的「导入音源配置」只接受节点清单，实际取链由青听内置函数完成；想使用落月直链，请在其 MusicFree 运行时安装 `mf/lumen-tx.js`。

---

## 🔑 可选配置

在脚本头部注释区按需填写（`null` 表示不启用）：

| 配置项 | 说明 |
| --- | --- |
| `@tx_cookie` | QQ 音乐 Cookie，填写后 QQ 官方后端按登录态请求（可解锁 VIP 歌曲完整文件） |
| `@wy_cookie` | 网易云 Cookie（`MUSIC_U=...`），按账号权限请求高音质；不填则按免登录权限请求 |
| `@wanfeng_key` | 晚风 API 密钥，填写后优先使用；不填使用内置加密默认值 |
| `@yunmge_token` | 云萌阁 API token，填写后优先使用；不填使用内置加密默认值 |
| `@apizero_key` | 极数本源 API key，选填，仅填写后启用 |
| `@migu_wen_key` | 温·咪咕公共接口 key，选填；不填使用插件公共默认值 |
| `@canxiang_token` | 残像 API（`api.cxzja.cn`）token（选填），影响 QQ / 酷我 / 汽水后端 |
| `@hewoyi_key` | 合我意解析 API Key（选填），汽水 128k 兜底 / 酷狗解析 |
| `@hewoyi_sign` | 合我意解析 Secret（选填），用于生成 `X-Api-Sign` 请求头 |

咪咕官方接口（listen-url v2.4/v2.2 设备 token）与自建咪咕 H5 v2.4 接口（地址、token、防爬 headers）均为维护者固定配置，已内置并加密存储，不需要用户填写。

⚠️ Cookie 与密钥请妥善保管，不要把填写了个人 Cookie 的脚本分享给他人。

---

## 📈 更新日志

### 夏·小满 (2026-12-27)

- 接入残像 API（`api.cxzja.cn`）：QQ 支持 128/320/flac/hires/master/atmos，酷我支持 128/320/flac，汽水支持 higher/highest/lossless/hi_res。用户 token 以「XOR + Base64」存入 `KEY_VAULT`，请求时还原后原样携带，不影响接口返回；`@canxiang_token` 可覆盖。
- 新增「汽水音乐（qs）」平台：官方 `seo_track`（`beta-luna.douyin.com` / `api.qishui.com`）提供明文 AAC 128k/320k，高音质走残像 `qsmusic2`；实测 128k/320k 为 MP4/M4A、flac 为 fLaC，均 Range 206。
- QQ 官方 vkey 参考杰翔「越权」策略，filename 增加 songmid 双写/单写变体。
- 残像网易（仅 163 外链跳转）、酷狗（400）、咪咕（404）本轮实测不可用，未接入。
- 注意：Thomas 网易接口 `wy_song_kw.php` 已 404 下线，其余第三方网易后端在本沙箱亦全部失效，网易链路待真机复测与后续修复。
- 完成 GZ_Music 3.1.2 APK 分析（自研 EM 插件体系，QQ 走官方 musicu、酷狗走 gateway.kugou.com）。

### 夏·立夏 (2026-12-20)

- MusicFree 与 QZMusic 由「仅 QQ 单文件」拆分为五个单平台插件（`mf/`、`qz/` 下的 tx / wy / kw / kg / mg），每个插件自带搜索、取链与歌词。
- MusicFree 新增订阅清单 `mf/plugins.json`，可一次导入五个平台；QZMusic 五个插件可分别导入。
- 网易搜索改用 `/api/v1/search/get`，避开验证码风控；酷我、酷狗、咪咕补齐单平台搜索接口。
- 酷我 Thomas 的 `jymaster / hires` 会对部分歌曲静默降级为 M800 有损文件，已按有损特征过滤并继续取 lossless；酷我歌词风控失败时按歌名+歌手取网易云歌词兜底。
- 酷狗统一走 v5 签名直链与移动端兜底，无登录态时仅免费歌曲可播，付费歌曲返回明确提示。
- 插件版本字段升至 `0.2.0`，显示名统一为「夏·立夏」。

### 春·谷雨 (2026-12-20)

- 新增「落月直链」QQ 后端，按 6/8/10/14 逐档取链；VIP《晴天》128k/320k/FLAC/臻品母带四档全部 Range 206，文件头分别为 ID3 与 fLaC。
- 接口风控（110001）时自动尝试邻近音质档，并继续过滤 RS01/RS02 试听片段；旧版 vkeys 接口降为兜底。
- 数字 songId 转换改用 `c.y.qq.com` 搜索接口；`ws.suol.cc` 本轮 TLS 失败，不再作为唯一转换来源。
- 新增免登录 vkey 变体（copws `req_1` + guid + loginflag=1）作为官方兜底。
- 项目更名为 **拾光音源**，作者改为 **栀夏**；新增 MusicFree 插件与澜音 v3 插件。

### 春·清明 (2026-12-05)

- 按 [Walnut 移动端源码](https://github.com/WalnutBai/lx-lxwalnut-music-mobile) 适配 `master / atmos_plus / atmos / hires`，修复扩展档被音源当成未知类型的问题。
- QQ 支持纯数字 songId 自动解析 songmid/strMediaMid，并兼容 meta 嵌套和 tx_ 前缀；MF·Z 接口全链路 HTTPS。
- 总取链预算降为 7 秒，避开客户端默认 8 秒主流程超时。
- 免费 QQ、VIP QQ、数字 ID 和 Walnut 四个扩展档均通过客户端同款 Android UA 的 Range 206 与 ffprobe 解码验证；五平台 Range 回归全部通过。

### 春·春分 (2026-12-05)

- 全平台最高档改为母带优先，并按 Master → Hi-Res/臻品 → FLAC → 320k → 128k 逐级回退。
- 新增 Thomas 网易母带后端，《海阔天空》超清母带实测 181,756,578 字节；原 GD 503、ikun 停用时不再影响网易播放。
- QQ VIP《一笑倾城》四档实测通过：128k、320k、FLAC、臻品全景声均取得完整 HTTPS 直链；移除误用 AI 人声消音的档位。
- 脚本固定为 `coconut.js`，以后只更新节气版本号，不再改变订阅地址。

### 春·惊蛰 (2026-12-05)

- 新增五个实测可用的 MF 转 LX 上游，五平台 320k 均通过真实取链与音频 HEAD 验证；网易/酷我/酷狗/咪咕 FLAC 亦完成验证。
- 修复 QQ `strMediaMid` 文件名、酷狗 v5 key 签名、咪咕 contentId/copyrightId 解析，以及签名 URL 长时间缓存导致的二次播放失败。
- 新增统一后端注册表、单后端硬超时、逐级降音质和更精确的路由冷却；QQ RS 试听过滤扩展到跨平台换源链接。

### 春·雨水 (2026-11-21)

- 兜底链重写：废除首两后端并发竞速，改为按实测可用性排序的顺序兜底，修复大面积「测试接口失败」。
- 实测重排后端：可用后端前置（酷我手机版/官方/ikun、网易云官方/gdstudio/ikun、酷狗 v5 签名），需填 API/Token 的后端统一后置。
- 新增日志输出系统：控制台实时输出 + 环形缓冲 300 条，控制台执行 `__coconutLog.dump()` 可导出全部日志。
- 新增失败冷却（10 分钟自动跳过死接口）与单次 9.5 秒时间预算；音质降级链简化为「请求音质 → 128k」两轮。
- 清理实测下线后端（念心/晚风/远梦/长青海棠/星海/笒鬼鬼/ygking/HelloWorld/旧版 FishAPI/酷我流媒体）；HYWmusic 改为 `@hyw_key` 用户填写。

### 春·立春 (2026-11-21)

- 拾光音源首版（由新星澜音乐源 v0.0.14 改版而来，版本号采用「季·节气」制，自二十四节气之首「立春」起）。
- 网易云修复：不再无 Cookie 时强制降 128k，按请求音质直取；实测免费歌曲 320k 直链文件大小与官方预期一致。
- QQ 修复：识别并跳过 vkeys 等后端返回的 RS01/RS02 试听片段直链，避免试听冒充正曲。
- 酷狗新增：酷狗 v5 签名直连后端（gateway.kugou.com/v5/url，实测免费歌曲返回直链），排入第一梯队；酷狗官方后端补齐 mid/dfid/appid/clientver 与 kg_mid Cookie。
- 咪咕新增：官方 listen-url v2.4（channel 014000D + 内置设备 token）与 v2.2（channel 0146951）后端；自建 H5 v2.4 转发服务器 2026-11-21 起失联，超时收紧为 4 秒。
- 酷我调整：手机版（kwplayerhd 源）优先，官方 jiakong 源其次；新增 ikun 酷我后端；防盗链过滤增加 `bitrate$1` 试听片段识别。
- 全部后端超时收紧至 4~5 秒；名称、作者、版本改版（作者：栀夏，仅音源内署名）。

### v0.0.14 (2026-11-08，原新星澜音乐源)

见 [CHANGELOG.md](./CHANGELOG.md)。

---

## 🗺 路线图

- **下一版「夏·立夏」：适配 [Baka V2 插件](https://github.com/Zencok/baka-plugin-dev/blob/main/SKILL.md)**。目标形态为单个 UTF-8 无 BOM 的 `.js`，首行 `// @baka-provider 2`，导出 `module.exports = { manifest, handlers }`，handler 统一使用 `(request, sdk)`；优先交付 QQ 音乐的搜索与解析能力，取链复用本仓库已验证的落月直链。
- 后续计划：MusicFree、澜音、QZMusic、青听、Baka 五端的平台覆盖逐步对齐，并继续沿用日系文案与节气版本号。

---

## 📋 接口维护

各后端的地址、参数与最近实测状态记录在 [`接口维护记录.md`](./接口维护记录.md)。第三方公益接口可能随时失效或迁移，遇到大面积失败时请先查看该文档，也欢迎在 Issue 中反馈失效后端。

---

## ❓ 常见问题

**Q：提示「所有后端均失败」？**
A：脚本会把每个后端的失败原因按音质列在报错信息里。常见原因：第三方接口临时失效、歌曲在对应平台无版权或下架。可切换音质重试，或查看接口维护记录。

**Q：为什么部分平台音质列表只有官方四种？**
A：音源音质取值遵循洛雪官方自定义源文档的有效值范围，超出范围的自定义音质标记不属于标准行为。

**Q：QQ VIP 歌曲提示「仅试听片段」？**
A：拾光音源拒绝把 60 秒试听片段当正曲返回。在脚本头部 `@tx_cookie` 填写你的 QQ 音乐 Cookie 后，官方后端会按账号权限请求完整文件。

**Q：网易云 VIP 歌曲只返回试听？**
A：在脚本头部 `@wy_cookie` 填写你的网易 Cookie 后，脚本会按账号实际权限请求高音质；无权限时自动降级为普通音质。

**Q：我的密钥 / Cookie 安全吗？**
A：脚本不收集、不上传任何数据；Cookie 仅随请求发往对应平台官方接口。内置密钥在脚本中以加密形式存储。

**Q：如何更新？**
A：用新版本脚本内容整体替换旧脚本并保存即可，头部配置（Cookie 等）重新填写。

---

## 🔗 相关链接

- MF 移植参考：[Z 系列反编译插件](https://github.com/martin65536/z-music-plugins)、[Thomas MF](https://github.com/ThomasBy2025/musicfree)、[Domdkw MusicFree-migu](https://gitee.com/Domdkw/MusicFree-migu)、温·咪咕（图中 `wmg.js`）。
- 合我意解析 API：[注册地址](https://api.hewoyi.com/user/register?cps=JICxg4yr)（注册即走此推广链接）、[接口文档](https://api.hewoyi.com/doc/45)。
- QQ 取链参考：[copws/qq-music-api](https://github.com/copws/qq-music-api)、[博客园 QQ音乐API](https://www.cnblogs.com/yueyongsheng/p/12574940.html)、[落月 API](https://api.vkeys.cn/)。
- MusicFree 插件协议：https://musicfree.catcat.work/plugin/protocol.html
- 澜音 v3 插件文档：https://ceru.docs.shiqianjiang.cn/guide/plugins/v3/manifest.html
- 洛雪音乐官网：https://lxmusic.toside.cn/
- 自定义源脚本说明（桌面版）：https://lxmusic.toside.cn/desktop/custom-source
- 自定义源脚本说明（移动版）：https://lxmusic.toside.cn/mobile/custom-source
- 原项目（新星澜音乐源）：https://github.com/Miao-moe/Stellarwave-Music-Source

---

## 📄 许可证

本项目采用 MIT 许可证，允许自由使用、修改、分发，只需保留版权声明。详见 [LICENSE](./LICENSE)。

---

拾光音源 —— 拾一束光，让每一首歌重新响起。

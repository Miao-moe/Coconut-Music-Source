# 更新日志 (CHANGELOG)

本文件记录拾光音源（前身新星澜音乐源、星澜聚合音源）的版本历史。`README.md` 为长期项目介绍，不绑定具体版本；各版本改动以本文件为准。

## 夏·小满 (2026-12-27，拾光音源)

- **残像 API 接入**：新增 `https://api.cxzja.cn/api/<sign>?token=&id=&br=` 后端。QQ（`qqmusic`）支持 `128/320/flac/m4a/hires/master/atmos/atmos2.0`，酷我（`kwmusic`）支持 `128/320/flac`，汽水（`qsmusic2`）支持 `auto/medium/higher/highest/lossless/hi_res`。实测 QQ《晴天》`flac` 与 `master`、酷我 228908 `320`、汽水 `highest` 均 Range 206。
- **新增汽水音乐平台（qs）**：官方 `beta-luna.douyin.com/luna/h5/seo_track?track_id=`（备用 `api.qishui.com`）返回 `track_player.video_model.video_list`，含 medium/higher/highest 明文 AAC；128k 选 `higher`、320k 选 `highest`，高音质由残像 `qsmusic2` 兜底。实测 128k/320k 文件头 `ftyp M4A`、flac 为 `fLaC`，均 Range 206。
- **QQ 官方 vkey 文件名变体**：参考杰翔音乐源 v2.4.8「QQ越权」，filename 由单一 mediaMid 扩展为 `mediaMid` / `songmid+songmid` / `songmid` 三种形态依次尝试。
- **未接入项**：残像网易仅回 `music.163.com/song/media/outer/url` 跳转（Range 得 HTML）、酷狗回 400、咪咕对 copyrightId 回 404；`adad23u.appinstall.life` 有 Joken JS 挑战未取到源码；墨澜音乐源自校验 + 远程 verify，未提取明文后端。
- **失效告警**：Thomas 网易 `musicapi.haitangw.net/music/wy_song_kw.php` 已 404 下线（kw/kg 路径仍可用）；oiapi、toubiec、lerd、yaohud、chksz、zrcdy、zddyr 等杰翔系网易后端在本沙箱全部不可用；网易官方 `player/url` 返回 `url:null code 404`。网易链路需真机复测。
- **酷狗修复**：Thomas 酷狗 `kg_song_kw.php` 现可跨平台换源，VIP 曲实测 `standard` 4.12 MB、`exhigh` 10.29 MB、`lossless` 52.83 MB（`fLaC` 头）均 Range 206。`lumen.js` 与 `mf/`、`qz/` 的酷狗插件均改为 Thomas 优先，失败再走 v5 签名 / 移动端；`super` / `flac` 取不到无损时回退 320k 并如实标注音质。
- **合我意解析接入**：新增 `api.hewoyi.com` 后端。签名按 `X-Api-Sign = HMAC-SHA256(secret, "key=<apiKey>&timestamp=<秒级时间戳>")` 生成，配合 `X-Api-Key`、`X-Api-Timestamp` 三个请求头；`lumen.js` 内置纯 JS SHA-256 / HMAC 实现，不依赖宿主 crypto。汽水解析实测可用（`https://www.douyin.com/qishui/song/<track_id>` → `code 200` + `audio_url`），仅作 128k 兜底；酷狗解析接口当前返回「解析失败」，已保留待恢复。配置项 `@hewoyi_key` / `@hewoyi_sign` 可覆盖。
- **GZ_Music 分析**：3.1.2 APK 使用自研 `em.register` 插件体系；QQ 走 `u.y.qq.com/cgi-bin/musicu.fcg` + `GetVkey/UrlGetVkey/CgiGetDownUrl`，酷狗走 `gateway.kugou.com`（签名常量含 `OIlwieks28dk2k092lksi2UIkp` 与 `...20489` 变体），与 LX 自定义源不同体系。
- **LX-X 跟进**：baiji6 下游已接入汽水（qs）搜索/播放/逐字歌词与 CENC 解密，音质类型为 `128k | 320k | flac | hires | atmos | atmos_plus | master`，本脚本均已映射。

## 夏·立夏 (2026-12-20，拾光音源)

- **单平台拆分**：MusicFree 与 QZMusic 不再共用「仅 QQ」单文件，改为五个单平台插件——`mf/lumen-tx.js`、`mf/lumen-wy.js`、`mf/lumen-kw.js`、`mf/lumen-kg.js`、`mf/lumen-mg.js` 与 `qz/` 下同名五个文件。每个插件自带搜索、取链与歌词，安装后独立可用。
- **MusicFree 订阅**：新增 `mf/plugins.json`，按 MusicFree 订阅格式列出五个插件，可一次导入；五个插件版本字段统一为 `0.2.0`，显示名带「夏·立夏」。
- **自建搜索**：网易改用 `music.163.com/api/v1/search/get`（旧接口触发验证码风控）；酷我继续使用 `search.kuwo.cn/r.s`；酷狗使用 `songsearch.kugou.com/song_search_v2`；咪咕使用 `search_all.do`。QZ 插件全部自行搜索并返回，不再依赖青听内置节点。
- **酷我有损过滤**：Thomas 酷我 `jymaster / hires` 档对部分歌曲静默返回 M800 MP3，现按 `M500/M800/C2000...` 特征过滤并继续取 `lossless`；实测《晴天》128k/320k/FLAC 均 `Range 206`，FLAC 文件头 `fLaC`。
- **酷狗直链**：统一走 v5 签名直链（内置纯 JS MD5，不依赖 crypto），失败时用 `m.kugou.com` 移动端接口兜底；无登录态仅免费歌曲可播，付费歌曲返回明确提示。
- **歌词兜底**：酷我歌词接口存在随机风控（`音乐查询失败 / 301`），失败时按歌名+歌手取网易云歌词；酷狗歌词经 `krcs` + `lyrics.kugou.com` 下载并内置 Base64 解码。
- **实测结果**：MusicFree 五个插件均通过搜索；QQ 128k/320k/FLAC/臻品母带、网易 320k/FLAC、酷我 128k/320k/FLAC、咪咕 PQ/ZQ24 全部 `Range 206` 且文件头正确；酷狗免费曲目 128k 通过。QZ 五个插件同样通过。

## 春·谷雨 (2026-12-20，拾光音源)

- **QQ 直链修复**：新增落月直链后端 `GET https://api.vkeys.cn/music/tencent/song/link?mid=&quality=`，音质代码 6/8/10/13/14 逐档尝试。VIP《晴天》实测：128k 4,317,292 字节、320k 10,792,943 字节、FLAC 55,397,039 字节、AI00 臻品母带 186,980,254 字节，全部 `Range: bytes=0-65535` 返回 206，文件头为 ID3 / fLaC。
- **风控与试听处理**：接口在账号风控时返回 110001，脚本自动换邻近档；代码 11 返回 `RS01*.flac` 试听片段，统一由 `isTxTrialUrl` 过滤，不冒充正曲。
- **数字 songId 转换**：改用 `c.y.qq.com/soso/fcgi-bin/client_search_cp` 搜索 songmid/media_mid；`ws.suol.cc` 本轮 TLS 握手失败（HTTP 000），MF·Z 降为队尾兜底。
- **免登录 vkey**：依据 copws/qq-music-api 与 cnblogs 抓包，新增 `req_1` + guid + loginflag=1 变体；本网络仍返回空 purl，保留为免费歌曲兜底。
- **更名与署名**：项目更名为「拾光音源」，作者改为「栀夏」，版本按节气顺延至春·谷雨；主脚本更名为 `lumen.js`，旧名 `coconut.js` 已移除。
- **多端插件**：新增 `lumen.mf.js`（MusicFree，搜索/四档取链/歌词）、`lumen.ceru.js`（澜音 v3，search/resolve/lyrics）、`lumen.qz.js`（QZMusic v2，搜索/取链/歌词/热搜）与 `lumen.qing.json`（青听音乐节点配置）；澜音源码位于 `ceru-src/`，构建校验通过。

## 春·清明 (2026-12-05，拾光音源)

- **Walnut 音质适配**：根据 `WalnutBai/lx-lxwalnut-music-mobile` 的 `Quality` 定义与 `QUALITY_RANK`，新增 `master / atmos_plus / atmos / hires` 请求档识别，统一映射到母带优先链；标准 LX 的 `flac24bit` 保留。
- **QQ 数字 ID 修复**：移植 Z·QQ 的 `resolveSongBySongId` 搜索转换，纯数字 songId 可自动取得 songmid 和 strMediaMid；同时兼容 meta 嵌套、tx_ 前缀与 strMediaMid 缺省，vkeys 不再强行把 songmid 当 mediaMid。
- **移动网络兼容**：MF·Z 搜索和取链请求均由 HTTP 改为 HTTPS；免费与 VIP 返回的 QQ CDN 地址继续使用 HTTPS。
- **8 秒客户端窗口**：Walnut `withMainProcessTimeout` 默认 8 秒，脚本总预算由 9.5 秒降为 7 秒，避免直链已生成却被主流程提前取消。
- **提高播放验证标准**：不再只验证 HEAD。使用客户端同款 Android User-Agent，QQ 免费/VIP/纯数字 ID 均通过 `GET Range: bytes=0-65535` 的 206 响应、文件头检查、ffprobe 解码与完整时长检查；Walnut 四个扩展档全部通过，五平台 Range 回归全部通过。

## 春·春分 (2026-12-05，拾光音源)

- **全平台母带优先**：最高档统一按 Master → Hi-Res/臻品 → Lossless 尝试。新增 Thomas 网易 `wy_song_kw.php` 母带后端，网易官方与 Thomas 酷我/酷狗均支持 `jymaster / hires / lossless`；QQ 使用 vkeys 当前最高可用的臻品档位；咪咕保留已验证的 ZQ24。网易《海阔天空》超清母带实测 181,756,578 字节。
- **拒绝虚标音质**：Thomas 对不支持的高级 level 可能静默返回 M500/M800 等 MP3，现在会识别并继续尝试下一档/后端，不再将有损音频冒充母带或无损。
- **QQ VIP 修复**：vkeys 前置；128k/320k/FLAC/最高档代码分别修正为 6/8/11/14，移除会返回 AI 人声消音的 16；补充 mediaMid 并将直链升级为 HTTPS。VIP《一笑倾城》四档均通过真实 HEAD，320k 9,278,268 字节、FLAC 28,133,874 字节、臻品全景声 27,552,584 字节。
- **QQ 登录态**：官方 vkey 从 `@tx_cookie` 提取 uin 与 loginType，并同步到 param/loginUin/comm，避免 Cookie 已填写但请求仍使用空 uin。
- **固定订阅地址**：主脚本改名为 `coconut.js`，后续节气升级不再修改文件名；本版为春分，下一版也继续使用该地址。

## 春·惊蛰 (2026-12-05，拾光音源)

- **新增 MF 转 LX 适配层**：静态移植 MusicFree 插件的 `getMediaSource` 逻辑为五个 LX 后端，不依赖 axios、不远程执行插件代码。新增 Z·QQ（`ws.suol.cc`）、Thomas·酷我/酷狗（`musicapi.haitangw.net`）、Domdkw 咪咕 PC（`app.c.vip.migu.cn`）与温·咪咕（`101.200.224.166/musicfree`）。
- **真实播放验证**：在模拟 LX 宿主中注册脚本并走真实网络，五平台 320k 全部成功；网易、酷我、酷狗、咪咕 FLAC 均取得有效直链。对返回 URL 继续执行 HEAD，确认 HTTP 200、非 HTML/JSON 响应及实际文件大小；咪咕 24bit FLAC 实测 50,663,556 字节。
- **修复 QQ 官方 vkey**：文件名改用 `strMediaMid / mediaMid / mediaId`，`songmid` 只作为查询参数，修复旧版混用导致 purl 为空的问题。
- **修复酷狗 v5 签名**：按 Thomas MF 重新实现 key（hash + 固定种子 + appid + mid + userid），补齐随机 mid、album_audio_id、clientver 12029、secret 与新请求头；无登录态会员限制不再触发全局路由冷却。
- **咪咕 ID 与音质转换**：已有真实 contentId/copyrightId 时不再重复搜索；只有 copyrightId 时通过公开搜索补全。按 MF 原规则将 PQ 路径转换为 HQ/SQ/ZQ24，并同步替换扩展名、移除过期签名参数。
- **调度结构优化**：新增统一 `SOURCE_CONFIG` 注册表；音质从请求档位逐级回退至 128k；单后端增加 4.5 秒硬超时；网络故障在同一请求内不重复尝试，内容缺失、未配置、无权限与歌曲下线不再触发 10 分钟全局冷却。
- **缓存与试听修复**：签名播放 URL 的 LRU 缓存从 6 小时缩短至 15 分钟，避免二次播放使用过期链接；QQ RS 试听片段过滤应用于所有来源，覆盖 MF 跨平台换源。
- **实测清理**：GD 音乐台当前仅支持网易；Meting 测试返回空响应；简云公共 key 返回密钥错误；Z·酷我路由 404；以上均未接入。OneMusic 为混淆插件，未远程执行或引入其代码。

## 春·雨水 (2026-11-21，拾光音源)

- **兜底链重写（废除竞速）**：移除「第一梯队前两个后端并发竞速（promiseAny）」调度，改为严格按实测可用性排序的顺序兜底。竞速会把最慢后端的超时叠加进每次取链、失败信息混杂，是源测试大面积「测试接口失败」的主因之一。
- **实测重排后端**（沙箱三次实测，2026-11-21）：可用后端前置——酷我手机版/官方（128k~flac 直链）、ikun 酷我（flac 兜底实测成功）、网易云官方 EAPI（320k/flac24bit 实测 166ms）、gdstudio 网易（320k/flac 复测直链可用，升级为 ✅）、酷狗 v5 签名（status=1）；**需要填 API/Token 的后端（极数 @apizero_key、云萌阁 @yunmge_token、HYW @hyw_key、残像 @canxiang_token、晚风 @wanfeng_key）统一放到队尾**，不填写也不影响主力链路。
- **新增日志输出系统**：所有取链动作带时间戳/级别/平台标签实时输出到控制台，环形缓冲保留最近 300 条；在脚本控制台执行 `__coconutLog.dump()` 导出全部日志、`__coconutLog.last(20)` 查看最近 20 条；初始化时输出平台顺序、后端数量、兜底策略与可选配置填写状态。
- **新增失败冷却机制**：某后端失败后 10 分钟内自动跳过（全部冷却时忽略冷却照常尝试），避免每次播放都重复撞死接口；实测 QQ 全失败后第二次取链从 532ms 降至约 220ms（跳过网络重连）。
- **新增单次请求时间预算**：9.5 秒总预算，剩余不足 1.2 秒立即停止尝试并返回已收集的错误摘要，不再无限拖长；配合音质降级链简化为「请求音质 → 128k」两轮。
- **下线后端清理（实测确认移除）**：念心系列（nxinxz，404）、晚风（nonebot.top，路由 404）、远梦 mmp（公告停服，新站 api.qzqi.com 接口形态未确认）、长青海棠（公告停止服务）、星海（zddyr.top，域名失联）、笒鬼鬼（Cloudflare 521）、ygking / HelloWorld / apibyte（无响应）、旧版 FishAPI 签名接口（/time 无响应）、酷我流媒体（175.27.166.236:8928 音质参数已变更，直链无法校验）。HYWmusic 内置卡密实测 401「卡密不存在」，改为 `@hyw_key` 用户填写；云萌阁内置 token 复测仍有效。
- **来源展示顺序**调整为 网易 → 酷我 → QQ → 酷狗 → 咪咕（可用源优先）。脚本 1220 → 1095 行，五平台后端 34 → 23 个，全部为实测有响应或在队尾保留的受限接口。

## 春·立春 (2026-11-21，拾光音源)

- 拾光音源首版：由新星澜音乐源 v0.0.14 改版更名而来（原作者 曦&無名&云汀，Miao-moe/Stellarwave-Music-Source）。版本号采用「季·节气」制：当前季为春，自二十四节气之首「立春」起；作者署名改为 栀夏（仅音源脚本内）。
- 网易云修复（针对源测试「高音质恒为 128k」）：移除「无 Cookie 时强制请求 128k」的降级逻辑，改为按请求音质直取；免费歌曲无 Cookie 亦可获得 320k/flac，VIP 歌曲无权限时由官方后端抛错并走音质降级链。实测「一笑倾城」320k 直链文件 8.85MB，与元数据预期一致。
- QQ 修复（针对源测试「无法匹配任何档位(大小: 0.92MB)」）：识别 vkeys 等后端返回的 RS01/RS02 试听片段直链（60 秒试听，文件名以 RS 开头），直接拒绝并继续兜底，不再把试听片段冒充正曲返回；QQ 官方 vkey 后端同样加入识别。VIP 歌曲在无 Cookie 时为诚实失败，配置 `@tx_cookie` 后按账号权限获取。
- 酷狗修复（针对源测试「所有获取播放链接的方式均失败」）：新增「酷狗v5签名」后端并排入第一梯队——`gateway.kugou.com/v5/url`，参数按 key 排序拼接、`signature=md5("OIlwieks28dk2k092lksi2UIkp"+参数串+"OIlwieks28dk2k092lksi2UIkp")`、请求头 `KG-THash/KG-Rec/KG-RC/x-router`，实测免费歌曲返回 `fsandroid.tx.kugou.com` 直链（status=1），VIP 歌曲无登录态返回 status=2 诚实跳过；「酷狗官方」后端补齐随机 mid、`dfid=-`、`appid=1014`、`clientver=10000`、`ctype=51` 与 `kg_mid` Cookie，降低 30020 风控概率。
- 咪咕修复（针对源测试「音质请求超时(5秒)」）：自建 H5 v2.4 转发服务器 2026-11-21 起失联（连通测试 8 秒无响应），超时由 10 秒收紧为 4 秒避免拖垮兜底链；新增官方后端「咪咕官方v2.4」（`listen-url/v2.4`，channel `014000D` + 内置设备 token/aversionid，songId=copyrightId，返回 data[0].url）与「咪咕官方v2.2」（channel `0146951` + uid 0，返回 data.url）；实测 v2.4 在线（内置 token 过期时返回「歌曲下线」软拒，保留兜底），v2.2 返回 870001 内部错误（保留兜底）。
- 酷我优化：第一梯队调整为「酷我手机版（kwplayerhd 源）」优先——实测 320k 直链与 flac（O600 文件）均可返回，官方 jiakong 源其次（flac 会命中防盗链试听片段）；新增「ikun酷我」后端（`c.wwwweb.top`，实测返回真实直链）；防盗链过滤增加 `bitrate$1`/`bitrate$0` 试听片段识别。
- 超时收紧：全部后端超时统一为 4~5 秒，适配源测试/播放器 5 秒取链窗口，避免单一失联后端拖垮整条链。
- 接口维护记录同步 2026-11-21 二次实测结论（hhlqilongzhu 聚合 API 已下线、md.khkj.xyz 404、HelloWorld 响应退化、vkeys 间歇 503 等）。

## v0.0.14 (2026-11-08，新星澜音乐源)

- 自建咪咕 H5 v2.4 修复与验证：维护者确认 token 原本即完整（`KonekoIloveyou@2026.....99-_`，`.....` 为字面量点号），并非被遮蔽；此前实测失败原因是**未携带固定防爬请求头**。带 `Koneko: Iloveyou` / `ynx: Iloveyou` / `des: 2026IloveyouIwant99It'sSOOOOOspecial` 请求头后实测返回 HTTP 200 与可播直链；不带请求头返回 403 验证页。该接口状态由 🟡 更新为 ✅。
- 新增咪咕歌曲 ID 搜索解析兜底（`resolveMiguIds`）：该接口的 contentId 必须为真实值（实测用 copyrightId 冒充会返回 500），而 LX 咪咕 musicInfo 通常只带 copyrightId。现在会先经咪咕公开搜索接口（`app.c.nf.migu.cn/MIGUM2.0/v1.0/content/search_all.do`，实测可用）按歌名+歌手匹配出真实 contentId/copyrightId 再请求，结果缓存 6 小时；musicInfo 已带真实 contentId 时直连优先。musicInfo 完全无 ID 时允许按歌名走纯搜索兜底。
- 网易云梯队微调（按 2026-11-08 二次实测）：ikun（c.wwwweb.top）实测返回直链，升入第一梯队与网易云官方 EAPI 并发竞速；gdstudio（music-api.gdstudio.xyz）当前对 128/320 均返回空 url，降入第二梯队保留兜底。
- 接口维护记录同步二次实测结论：QQ 官方 vkey retcode=0 但 purl 被风控剥离（数据中心 IP）；vkeys / HelloWorld / 酷我双官方后端 / 网易云官方（免费歌）复核可用。

## v0.0.13 (2026-11-08)

- 依据维护对话重新提取上游 API，重建 QQ / 网易 / 酷我 / 酷狗 / 咪咕五平台后端兜底链，共 35 个后端。
- 脚本正文恢复明文可读：去除旧版对 URL 的整体字符混淆，接口地址、参数、逻辑全部明文；仅将内置 API 密钥/Token（晚风、云萌阁、自建咪咕 H5 v2.4、HYWmusic 卡密、317ak ckey、残像 token）以「XOR + Base64」加密存储，运行时由内置保险库函数解密。
- 按 2026-11-08 实测重排后端优先级：
  - 已验证可用并排入第一梯队：酷我官方（mobi.kuwo.cn）、酷我手机版（nmobi.kuwo.cn）、vkeys、HelloWorld、gdstudio（网易）、网易云官方 EAPI、ikun、酷狗官方。
  - 仍在线但受限：HYWmusic（卡密待轮换）、云萌阁（token 待授权）。
  - 已停服接口降级为短超时最后兜底：念心（nxinxz）、星海（zddyr）、远梦 mmp.cc（已公告停运）、长青海棠（haitangw，已公告停止服务）、旧版 FishAPI 签名接口。
- 音质列表与脚本结构对齐洛雪官方自定义源文档（桌面版 + 移动版）：音质取值限定 128k / 320k / flac / flac24bit；`actions` 仅注册 `musicUrl`；初始化发送 `inited` 事件并声明 `sources`。
- 网易云未配置 Cookie 时优先请求普通音质（128k），避免先撞 VIP 403 拖慢兜底链；配置 `@wy_cookie` 后按账号权限请求高音质，试听/无权限自动降级。
- 保留并确认：LRU 缓存（6 小时 TTL / 300 条）、音质自动降级、分批竞速调度（第一梯队并发、第二梯队顺序）、酷我防盗链高风险直链过滤、自建咪咕 H5 v2.4 固定接口（token 与防爬 headers 加密内置，不需要用户填写）。
- 兼容性：移动端无 `Promise.any` 依赖（内置 promiseAny 封装）、无 `URL` 构造器依赖（正则取 host）、无 Node/Browser 宿主 API 依赖，仅使用 `lx.utils.crypto.md5 / aesEncrypt` 与 `setTimeout`。

## v0.0.12 (2026-10-25)

- 自建咪咕 H5 v2.4 转发接口改为脚本内固定完整链接与固定 headers，删除 `@migu_h5v24_*` 用户配置项与解析逻辑；token 与 headers 用于自建接口访问控制与防爬，不属于用户鉴权项。

## v0.0.11 (2026-10-25)

- 自建咪咕 H5 v2.4 默认 IP 由 `171.80.3.149` 更换为 `111.170.163.118`，端口（3037）、路径（`/migu/url/h5v2.4`）、token、headers、参数与音质映射保持不变。

## v0.0.10 (2026-10-25)

- 竞速逻辑重构：分批并发 + 单后端软超时 + 403/无权限快速跳过；调整网易、酷我、咪咕、酷狗后端优先级。
- 网易云无 Cookie 时仅优先尝试普通音质。

## v0.0.9 (2026-10-25)

- 网易云官方 EAPI 加密请求（`wyEapi`），增加游客/低音质兜底，改进 VIP/试听/无权限判断（`freeTrialInfo` 检测）。

## v0.0.8 (2026-10-25)

- 修正文档说明：咪咕 H5 v2.4 为维护者自建转发接口，token/headers 为防爬与访问控制用途。

## v0.0.7 (2026-10-25)

- 咪咕支持官方音质参数 PQ/HQ/SQ/ZQ 与自动降级；网易云按账号权限请求高音质、无权限自动降级；不实现任何“低音质链接升高音质”的绕过逻辑。

## v0.0.6 (2026-10-25)

- 云萌阁 token 支持用户优先（`@yunmge_token`）、默认值兜底；酷我保留多后端 fallback。

## v0.0.5 (2026-10-25)

- 新增晚风（nonebot）、极数本源（apibyte）、云萌阁（yunmge）等免费接口作为酷我兜底；密钥采用“用户填写优先、下载版内置默认兜底”策略。

## v0.0.4 (2026-10-25)

- 咪咕歌词获取优化；酷我增加防盗链链接过滤，避免直接返回需要 Referer/鉴权的播放地址。

## v0.0.3 (2026-10-25)

- 低音质兜底接口修复：酷我默认低音质接口调整，咪咕默认音质由 HQ 调整为 PQ，增加 `walkmanInfo.playUrl` 字段提取；QQ 越权类后端与已失效 FFAPI 移出请求链。

## v0.0.2 (2026-10-25)

- 修复低音质兜底：QQ、网易云、酷我、咪咕优先保留官方/可验证接口；README 改为长期项目介绍（不绑定版本号）。

## v0.0.1 (2026-10-25)

- 初始维护版：由星澜聚合音源 v4.0.0 衍生，整理项目说明、去除旧仓库链接、调整发布包结构，音源文件名加版本号。

## v4.0.0 (2026-09-12，星澜聚合音源)

- 合并墨澜 v2.3.3（修复 kw、kg，删除失效 API），精简后端池，修复网易云官方后端 form 传参兼容性，重构 extractUrl 支持数组候选，缓存写入刷新 LRU 顺序。

/**
 * @name 拾光·QQ音乐（QZMusic·夏·立夏）
 * @version 夏·立夏
 * @author 栀夏
 * @description QZMusic v2 插件：QQ 音乐搜索、播放直链、歌词与热搜，取链复用拾光音源已验证的落月直链接口。
 * @homepage https://github.com/Miao-moe/Lumen-Music-Source
 */

const SOURCE_ID = 'lumen-qq'
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

const QQ_HEADERS = {
  'User-Agent': USER_AGENT,
  Referer: 'https://y.qq.com/',
  Accept: 'application/json',
}

// QQ 音质代码：6=128k、8=320k、10=FLAC、13/14=臻品母带系，按邻近档逐级回退。
const QUALITY_CODE = {
  '128k': ['6'],
  '320k': ['8', '6'],
  flac: ['10', '8', '6'],
  flac24bit: ['14', '13', '10', '8', '6'],
}

const quality = [
  { id: '128k', name: '标准音质', ui: '128K' },
  { id: '320k', name: '高音质', ui: '320K' },
  { id: 'flac', name: '无损', ui: 'FLAC' },
  { id: 'flac24bit', name: '臻品母带', ui: '24BIT' },
]

const pluginInfo = {
  info: {
    id: SOURCE_ID,
    name: '拾光·QQ音乐（夏·立夏）',
    description: 'QQ 音乐搜索与播放，取链基于实测可用的落月直链接口。',
    version: '0.2.0',
  },
  supportFunc: ['search_song'],
  quality,
  env: [],
  ext: [],
}

const isTrialUrl = (url) => /\/RS\d{2}[0-9A-Za-z]+\.(?:mp3|flac|m4a|aac)/i.test(url)

const toQuery = (params) =>
  Object.keys(params)
    .map((key) => encodeURIComponent(key) + '=' + encodeURIComponent(String(params[key])))
    .join('&')

const artworkOf = (albumMid) =>
  albumMid ? 'https://y.gtimg.cn/music/photo_new/T002R500x500M000' + albumMid + '.jpg' : ''

const formatSize = (bytes) => {
  const size = Number(bytes) || 0
  if (!size) return ''
  return (size / 1024 / 1024).toFixed(1) + ' MB'
}

const formatInterval = (seconds) => {
  const total = Number(seconds) || 0
  if (!total) return ''
  const m = Math.floor(total / 60)
  const s = total % 60
  return (m < 10 ? '0' + m : String(m)) + ':' + (s < 10 ? '0' + s : String(s))
}

async function requestJson(url, options) {
  const res = await fetch(url, Object.assign({ headers: QQ_HEADERS }, options))
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return await res.json()
}

async function searchSongs(keyword, page) {
  const query = toQuery({ p: page || 1, n: 30, w: keyword, format: 'json' })
  const data = await requestJson('https://c.y.qq.com/soso/fcgi-bin/client_search_cp?' + query)
  const song = data && data.data && data.data.song
  const rows = (song && song.list) || []
  return {
    list: rows.map((row) => {
      const sizes = {}
      const map = {
        '128k': formatSize(row.size128),
        '320k': formatSize(row.size320),
        flac: formatSize(row.sizeflac),
      }
      Object.keys(map).forEach((key) => {
        if (map[key]) sizes[key] = map[key]
      })
      return {
        id: String(row.songmid || ''),
        name: String(row.songname || ''),
        artists: (row.singer || []).map((singer) => singer && singer.name).filter(Boolean).join('、'),
        source: SOURCE_ID,
        pic: artworkOf(row.albummid),
        sPic: artworkOf(row.albummid),
        mPic: artworkOf(row.albummid),
        albumName: String(row.albumname || ''),
        albumId: String(row.albummid || ''),
        interval: formatInterval(row.interval),
        qualities: sizes,
        extra: { mediaMid: String(row.media_mid || '') },
      }
    }),
    page: page || 1,
    limit: 30,
    total: Number((song && song.totalnum) || 0),
    has_more: rows.length >= 30,
  }
}

async function getPlayUrl(songId, qualityId) {
  const codes = QUALITY_CODE[qualityId] || QUALITY_CODE['128k']
  let lastError = '无可用直链'
  for (const code of codes) {
    const data = await requestJson(
      'https://api.vkeys.cn/music/tencent/song/link?' + toQuery({ mid: songId, quality: code }),
    )
    const url = data && data.data && data.data.url
    if (Number(data && data.code) !== 0 || !url) {
      lastError = (data && data.message) || 'quality ' + code + ' 无数据'
      continue
    }
    if (isTrialUrl(url)) {
      lastError = 'quality ' + code + ' 仅试听片段'
      continue
    }
    return url.replace(/^http:\/\//, 'https://')
  }
  throw new Error(lastError)
}

async function getLyricText(songId) {
  const query = toQuery({ songmid: songId, format: 'json', nobase64: 1, g_tk: 5381 })
  const data = await requestJson('https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?' + query)
  const lyric = data && typeof data.lyric === 'string' ? data.lyric : ''
  return lyric || '[00:00.00] 暂无歌词'
}

const plugin = {
  pluginInfo,

  musicSearch: {
    search: searchSongs,
  },

  async getUrl(songId, qualityId) {
    try {
      return await getPlayUrl(songId, qualityId)
    } catch (e) {
      return 'msg:' + ((e && e.message) || '获取播放链接失败')
    }
  },

  async getLyric(songId) {
    try {
      return await getLyricText(songId)
    } catch (e) {
      return '[00:00.00] 暂无歌词'
    }
  },

  hotSearch: {
    async getList() {
      const data = await requestJson('https://c.y.qq.com/splcloud/fcgi-bin/gethotkey.fcg?format=json')
      const rows = (data && data.data && data.data.hotkey) || []
      return rows.map((row) => row && row.k).filter(Boolean).slice(0, 20)
    },
  },
}

module.exports = plugin

/**
 * @name 拾光·咪咕音乐（QZMusic·夏·立夏）
 * @version 0.2.0
 * @author 栀夏
 * @description QZMusic v2 单平台插件：咪咕音乐搜索、PC 接口取链（音质目录转换）、温·咪咕兜底与歌词。
 * @homepage https://github.com/Miao-moe/Lumen-Music-Source
 */

const SOURCE_ID = 'lumen-mg'
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

const MIGU_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36',
  Accept: 'application/json',
  Referer: 'https://m.music.migu.cn/',
}

// 温·咪咕公共接口默认 key，与拾光音源（lumen.js）使用同一份配置。
const VAULT_SEED = 'StellarWave@2026#vault'
const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const unlockKey = (packed) => {
  const clean = String(packed || '').replace(/=+$/, '')
  const bytes = []
  let bits = 0
  let acc = 0
  for (const ch of clean) {
    const idx = B64_ALPHABET.indexOf(ch)
    if (idx < 0) continue
    acc = (acc << 6) | idx
    bits += 6
    if (bits >= 8) {
      bits -= 8
      bytes.push((acc >> bits) & 0xff)
    }
  }
  let out = ''
  for (let i = 0; i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i] ^ VAULT_SEED.charCodeAt(i % VAULT_SEED.length))
  }
  return out
}
const MIGU_WEN_KEY = unlockKey('ZUQHXFhQQTJSE1VwU1VRVEdDV0dZQzVCVQlUUUEyUUQ=')

const TONE_FLAG = { '128k': 'PQ', '320k': 'HQ', flac: 'SQ', flac24bit: 'ZQ24' }

const MIGU_PATH = {
  LQ: encodeURI('全曲试听/Mp3_64_22_16'),
  PQ: encodeURI('标清高清/MP3_128_16_Stero'),
  HQ: encodeURI('标清高清/MP3_320_16_Stero'),
  SQ: encodeURI('歌曲下载/flac'),
  ZQ24: encodeURI('歌曲下载/flac_24bit'),
}
const MIGU_EXT = { LQ: '.mp3', PQ: '.mp3', HQ: '.mp3', SQ: '.flac', ZQ24: '.flac' }

const quality = [
  { id: '128k', name: '标准音质', ui: '128K' },
  { id: '320k', name: '高音质', ui: '320K' },
  { id: 'flac', name: '无损', ui: 'FLAC' },
  { id: 'flac24bit', name: 'Hi-Res', ui: '24BIT' },
]

const pluginInfo = {
  info: {
    id: SOURCE_ID,
    name: '拾光·咪咕音乐（夏·立夏）',
    description: '咪咕音乐搜索与播放，PC 接口按音质目录转换，温·咪咕与直接源兜底。',
    version: '0.2.0',
  },
  supportFunc: ['search_song'],
  quality,
  env: [],
  ext: [],
}

const toQuery = (params) =>
  Object.keys(params)
    .map((key) => encodeURIComponent(key) + '=' + encodeURIComponent(String(params[key])))
    .join('&')

const normalizeUrl = (url) => (typeof url === 'string' ? url.trim().replace(/\\u0026/g, '&') : '')

const convertMiguQualityUrl = (url, toneFlag) => {
  const clean = normalizeUrl(url).split('?')[0]
  const from = Object.keys(MIGU_PATH).find((key) => clean.includes(MIGU_PATH[key]))
  if (!from) throw new Error('无法识别音质目录')
  let converted = clean.replace(MIGU_PATH[from], MIGU_PATH[toneFlag])
  const fromExt = MIGU_EXT[from]
  if (fromExt && converted.toLowerCase().endsWith(fromExt)) {
    converted = converted.slice(0, -fromExt.length) + MIGU_EXT[toneFlag]
  }
  return converted
}

const formatInterval = (seconds) => {
  const total = Number(seconds) || 0
  if (!total) return ''
  const m = Math.floor(total / 60)
  const s = total % 60
  return (m < 10 ? '0' + m : String(m)) + ':' + (s < 10 ? '0' + s : String(s))
}

const pickArtwork = (row) => {
  const items = (row && row.imgItems) || []
  const preferred = items.find((item) => item && item.imgSizeType === '02') || items[0]
  return (preferred && preferred.img) || ''
}

async function requestJson(url, options) {
  const res = await fetch(url, Object.assign({ headers: MIGU_HEADERS }, options))
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return await res.json()
}

async function searchRaw(keyword, page, size) {
  const query = toQuery({
    text: keyword,
    pageNo: page || 1,
    pageSize: size || 30,
    searchSwitch: JSON.stringify({ song: 1 }),
  })
  const data = await requestJson('https://app.c.nf.migu.cn/MIGUM2.0/v1.0/content/search_all.do?' + query)
  const rows = data && data.songResultData && data.songResultData.result
  return Array.isArray(rows) ? rows : []
}

const buildId = (row) =>
  [String(row.contentId || ''), String(row.copyrightId || ''), String(row.lyricUrl || '')].join('|')

const parseId = (songId) => {
  const parts = String(songId || '').split('|')
  return { contentId: parts[0] || '', copyrightId: parts[1] || '', lyricUrl: parts[2] || '' }
}

async function searchSongs(keyword, page) {
  const rows = await searchRaw(keyword, page || 1, 30)
  return {
    list: rows.map((row) => ({
      id: buildId(row),
      name: String(row.name || ''),
      artists: (row.singers || []).map((singer) => singer && singer.name).filter(Boolean).join('、'),
      source: SOURCE_ID,
      pic: pickArtwork(row),
      sPic: pickArtwork(row),
      mPic: pickArtwork(row),
      albumName: String((row.albums && row.albums[0] && row.albums[0].name) || ''),
      albumId: String((row.albums && row.albums[0] && row.albums[0].id) || ''),
      interval: formatInterval(row.duration),
      qualities: { '128k': '', '320k': '', flac: '' },
      extra: { contentId: String(row.contentId || ''), copyrightId: String(row.copyrightId || '') },
    })),
    page: page || 1,
    limit: 30,
    total: 0,
    has_more: rows.length >= 30,
  }
}

async function miguPc(ids, toneFlag) {
  const query = toQuery({
    contentId: ids.contentId,
    copyrightId: ids.copyrightId,
    resourceType: 2,
    toneFlag: 'PQ',
  })
  const data = await requestJson('https://app.c.vip.migu.cn/MIGUM3.0/strategy/pc/listen/v1.0?' + query, {
    headers: { Channel: '014X031', 'User-Agent': USER_AGENT, Accept: 'application/json' },
  })
  const url = data && data.data && data.data.url
  if (String(data && data.code) !== '000000' || !url) return ''
  return convertMiguQualityUrl(url, toneFlag)
}

async function miguWen(ids, toneFlag) {
  const query = toQuery({
    key: MIGU_WEN_KEY,
    action: 'musicSource',
    id: ids.contentId,
    copyright_id: ids.copyrightId,
    resource_type: 2,
    quality: toneFlag === 'ZQ24' ? 'SQ' : toneFlag,
  })
  const data = await requestJson('http://101.200.224.166/musicfree/index.php?' + query)
  const url = data && data.url
  return typeof url === 'string' && url.startsWith('http') ? url : ''
}

async function miguDirect(copyrightId, toneFlag) {
  const query = toQuery({ copyrightId, type: 1, level: toneFlag === 'ZQ24' ? 'SQ' : toneFlag })
  const data = await requestJson('https://music.migu.cn/v3/api/music/audioPlayer/getPlayInfo?' + query, {
    headers: { 'User-Agent': USER_AGENT, Referer: 'https://music.migu.cn/', Accept: 'application/json' },
  })
  const url =
    (data && data.data && (data.data.url || data.data.playUrl)) || (data && (data.playUrl || data.url)) || ''
  return typeof url === 'string' && url.startsWith('http') ? url : ''
}

async function getPlayUrl(songId, qualityId) {
  const ids = parseId(songId)
  const toneFlag = TONE_FLAG[qualityId] || 'PQ'
  let lastError = '无可用直链'
  if (!ids.contentId || !ids.copyrightId) throw new Error('缺少咪咕歌曲 ID')
  try {
    const url = await miguPc(ids, toneFlag)
    if (url) return url
  } catch (e) {
    lastError = (e && e.message) || lastError
  }
  try {
    const url = await miguWen(ids, toneFlag)
    if (url) return url
  } catch (e) {
    lastError = (e && e.message) || lastError
  }
  try {
    const url = await miguDirect(ids.copyrightId, toneFlag)
    if (url) return url
  } catch (e) {
    lastError = (e && e.message) || lastError
  }
  throw new Error(lastError)
}

async function getLyricText(songId) {
  const ids = parseId(songId)
  if (!ids.lyricUrl) return '[00:00.00] 暂无歌词'
  const res = await fetch(ids.lyricUrl, { headers: { 'User-Agent': USER_AGENT } })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const text = await res.text()
  return text || '[00:00.00] 暂无歌词'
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
}

module.exports = plugin

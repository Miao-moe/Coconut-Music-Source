/**
 * @name 拾光·咪咕音乐（夏·立夏）
 * @version 0.2.0
 * @author 栀夏
 * @description MusicFree 单平台插件：咪咕音乐搜索、PC 接口取链（音质目录转换）、温·咪咕兜底与歌词。
 * @homepage https://github.com/Miao-moe/Lumen-Music-Source
 * @srcUrl https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/mf/lumen-mg.js
 */

const axios = require('axios')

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

const TONE_FLAG = { low: 'PQ', standard: 'PQ', high: 'HQ', super: 'ZQ24' }

const MIGU_PATH = {
  LQ: encodeURI('全曲试听/Mp3_64_22_16'),
  PQ: encodeURI('标清高清/MP3_128_16_Stero'),
  HQ: encodeURI('标清高清/MP3_320_16_Stero'),
  SQ: encodeURI('歌曲下载/flac'),
  ZQ24: encodeURI('歌曲下载/flac_24bit'),
}
const MIGU_EXT = { LQ: '.mp3', PQ: '.mp3', HQ: '.mp3', SQ: '.flac', ZQ24: '.flac' }

const normalizeUrl = (url) => (typeof url === 'string' ? url.trim().replace(/\\u0026/g, '&') : '')

const convertMiguQualityUrl = (url, toneFlag) => {
  const clean = normalizeUrl(url).split('?')[0]
  const from = Object.keys(MIGU_PATH).find((key) => clean.includes(MIGU_PATH[key]))
  if (!from) throw new Error('咪咕: 无法识别音质目录')
  let converted = clean.replace(MIGU_PATH[from], MIGU_PATH[toneFlag])
  const fromExt = MIGU_EXT[from]
  if (fromExt && converted.toLowerCase().endsWith(fromExt)) {
    converted = converted.slice(0, -fromExt.length) + MIGU_EXT[toneFlag]
  }
  return converted
}

const normalizeCn = (text) => String(text || '').toLowerCase().replace(/\s+/g, '').replace(/[(（].*?[)）]/g, '')

const searchRaw = async (keyword, page, size) => {
  const res = await axios.get('https://app.c.nf.migu.cn/MIGUM2.0/v1.0/content/search_all.do', {
    params: {
      text: keyword,
      pageNo: page || 1,
      pageSize: size || 20,
      searchSwitch: JSON.stringify({ song: 1 }),
    },
    headers: MIGU_HEADERS,
    timeout: 8000,
  })
  const result = res.data && res.data.songResultData && res.data.songResultData.result
  return Array.isArray(result) ? result : []
}

const pickArtwork = (row) => {
  const items = (row && row.imgItems) || []
  const preferred = items.find((item) => item && item.imgSizeType === '02') || items[0]
  return preferred && preferred.img
}

const resolveIds = async (musicItem) => {
  const contentId = String(musicItem.contentId || '').trim()
  const copyrightId = String(musicItem.copyrightId || musicItem.id || '').trim()
  if (contentId && copyrightId) return { contentId, copyrightId }

  const name = musicItem.title || ''
  const artist = musicItem.artist || ''
  const keywords = []
  if (name && artist) keywords.push(name + ' ' + artist)
  if (name) keywords.push(name)
  const normName = normalizeCn(name)
  const normArtist = normalizeCn(artist)
  for (const keyword of keywords) {
    let rows = []
    try {
      rows = await searchRaw(keyword, 1, 10)
    } catch (e) {
      rows = []
    }
    const hit = rows.find((row) => {
      if (!row || !row.contentId || !row.copyrightId) return false
      const rowName = normalizeCn(row.name)
      const rowSinger = normalizeCn((row.singers || []).map((singer) => singer && singer.name).join(','))
      const nameOk = normName ? rowName === normName || rowName.includes(normName) : true
      const artistOk = normArtist ? rowSinger.includes(normArtist) : true
      return nameOk && artistOk
    })
    if (hit) return { contentId: String(hit.contentId), copyrightId: String(hit.copyrightId) }
  }
  if (contentId && copyrightId) return { contentId, copyrightId }
  throw new Error('咪咕: 未匹配到歌曲 ID')
}

const miguPc = async (ids, toneFlag) => {
  const res = await axios.get('https://app.c.vip.migu.cn/MIGUM3.0/strategy/pc/listen/v1.0', {
    params: {
      contentId: ids.contentId,
      copyrightId: ids.copyrightId,
      resourceType: 2,
      toneFlag: 'PQ',
    },
    headers: { Channel: '014X031', 'User-Agent': USER_AGENT, Accept: 'application/json' },
    timeout: 8000,
  })
  const body = res.data || {}
  const url = body.data && body.data.url
  if (String(body.code) !== '000000' || !url) return ''
  return convertMiguQualityUrl(url, toneFlag)
}

const miguWen = async (ids, toneFlag) => {
  const res = await axios.get('http://101.200.224.166/musicfree/index.php', {
    params: {
      key: MIGU_WEN_KEY,
      action: 'musicSource',
      id: ids.contentId,
      copyright_id: ids.copyrightId,
      resource_type: 2,
      quality: toneFlag === 'ZQ24' ? 'SQ' : toneFlag,
    },
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    timeout: 8000,
  })
  const url = res.data && res.data.url
  return typeof url === 'string' && url.startsWith('http') ? url : ''
}

const miguDirect = async (copyrightId, toneFlag) => {
  const res = await axios.get('https://music.migu.cn/v3/api/music/audioPlayer/getPlayInfo', {
    params: { copyrightId, type: 1, level: toneFlag === 'ZQ24' ? 'SQ' : toneFlag },
    headers: { 'User-Agent': USER_AGENT, Referer: 'https://music.migu.cn/', Accept: 'application/json' },
    timeout: 8000,
  })
  const body = res.data || {}
  const url =
    (body.data && (body.data.url || body.data.playUrl)) ||
    body.playUrl ||
    body.url ||
    ''
  return typeof url === 'string' && url.startsWith('http') ? url : ''
}

module.exports = {
  platform: '拾光·咪咕音乐（夏·立夏）',
  version: '0.2.0',
  author: '栀夏',
  description: '咪咕音乐搜索与播放，PC 接口按音质目录转换，温·咪咕与直接源兜底。',
  srcUrl: 'https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/mf/lumen-mg.js',
  supportedSearchType: ['music', 'lyric'],

  async search(query, page, type) {
    if (type !== 'music' && type !== 'lyric') return { isEnd: true, data: [] }
    const limit = 20
    const list = await searchRaw(query, page || 1, limit)
    const data = list.map((row) => ({
      id: String(row.copyrightId || ''),
      title: String(row.name || ''),
      artist: (row.singers || []).map((singer) => singer && singer.name).filter(Boolean).join(' / '),
      album: String((row.albums && row.albums[0] && row.albums[0].name) || ''),
      albumId: String((row.albums && row.albums[0] && row.albums[0].id) || ''),
      artwork: pickArtwork(row),
      duration: Math.round((Number(row.duration) || 0) / 1000),
      contentId: String(row.contentId || ''),
      copyrightId: String(row.copyrightId || ''),
      lyricUrl: row.lyricUrl || '',
    }))
    return { isEnd: list.length < limit, data }
  },

  async getMediaSource(musicItem, quality) {
    const toneFlag = TONE_FLAG[quality] || 'PQ'
    const ids = await resolveIds(musicItem)
    let lastError = '无可用直链'
    try {
      const url = await miguPc(ids, toneFlag)
      if (url) return { url, quality, maxAge: 900, headers: { 'User-Agent': USER_AGENT } }
    } catch (e) {
      lastError = (e && e.message) || lastError
    }
    try {
      const url = await miguWen(ids, toneFlag)
      if (url) return { url, quality, maxAge: 900, headers: { 'User-Agent': USER_AGENT } }
    } catch (e) {
      lastError = (e && e.message) || lastError
    }
    try {
      const url = await miguDirect(ids.copyrightId, toneFlag)
      if (url) return { url, quality, maxAge: 900, headers: { 'User-Agent': USER_AGENT } }
    } catch (e) {
      lastError = (e && e.message) || lastError
    }
    throw new Error('咪咕直链获取失败：' + lastError)
  },

  async getMusicInfo(musicItem) {
    return musicItem.artwork ? { artwork: musicItem.artwork } : {}
  },

  async getLyric(musicItem) {
    let lyricUrl = musicItem.lyricUrl || ''
    if (!lyricUrl) {
      try {
        const ids = await resolveIds(musicItem)
        const rows = await searchRaw((musicItem.title || '') + ' ' + (musicItem.artist || ''), 1, 10)
        const hit = rows.find((row) => String(row.contentId) === ids.contentId)
        lyricUrl = (hit && hit.lyricUrl) || ''
      } catch (e) {
        lyricUrl = ''
      }
    }
    if (!lyricUrl) return null
    const res = await axios.get(lyricUrl, {
      headers: { 'User-Agent': USER_AGENT },
      responseType: 'text',
      transformResponse: [(data) => data],
      timeout: 8000,
    })
    const rawLrc = typeof res.data === 'string' ? res.data : ''
    return rawLrc ? { rawLrc, translation: '' } : null
  },
}

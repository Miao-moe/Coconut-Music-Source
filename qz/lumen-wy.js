/**
 * @name 拾光·网易云音乐（QZMusic·夏·立夏）
 * @version 0.2.0
 * @author 栀夏
 * @description QZMusic v2 单平台插件：网易云音乐搜索、播放直链与歌词（Thomas / gdstudio / ikun）。
 * @homepage https://github.com/Miao-moe/Lumen-Music-Source
 */

const SOURCE_ID = 'lumen-wy'
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

const WY_HEADERS = {
  'User-Agent': USER_AGENT,
  Referer: 'https://music.163.com/',
  Accept: 'application/json',
}

const QUALITY_LEVELS = {
  '128k': ['standard'],
  '320k': ['exhigh'],
  flac: ['lossless'],
  flac24bit: ['jymaster', 'hires', 'lossless'],
}

const GD_BR = { '128k': 128, '320k': 320, flac: 740, flac24bit: 999 }
const IKUN_QUALITY = { '128k': '128k', '320k': '320k', flac: 'flac', flac24bit: 'flac24bit' }
const LOSSY_URL = /\/(?:M500|M800|C2000|C4000|C6000|O6000)/i

const quality = [
  { id: '128k', name: '标准音质', ui: '128K' },
  { id: '320k', name: '高音质', ui: '320K' },
  { id: 'flac', name: '无损', ui: 'FLAC' },
  { id: 'flac24bit', name: '超清母带', ui: '24BIT' },
]

const pluginInfo = {
  info: {
    id: SOURCE_ID,
    name: '拾光·网易云音乐（夏·立夏）',
    description: '网易云音乐搜索与播放，Thomas 母带 / gdstudio / ikun 三路兜底。',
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

const formatInterval = (seconds) => {
  const total = Number(seconds) || 0
  if (!total) return ''
  const m = Math.floor(total / 60)
  const s = total % 60
  return (m < 10 ? '0' + m : String(m)) + ':' + (s < 10 ? '0' + s : String(s))
}

async function requestJson(url, options) {
  const res = await fetch(url, Object.assign({ headers: WY_HEADERS }, options))
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return await res.json()
}

async function searchSongs(keyword, page) {
  const query = toQuery({ s: keyword, type: 1, limit: 30, offset: ((page || 1) - 1) * 30 })
  const data = await requestJson('https://music.163.com/api/v1/search/get?' + query)
  const result = (data && data.result) || {}
  const rows = result.songs || []
  return {
    list: rows.map((row) => ({
      id: String(row.id || ''),
      name: String(row.name || ''),
      artists: (row.artists || []).map((singer) => singer && singer.name).filter(Boolean).join('、'),
      source: SOURCE_ID,
      albumName: String((row.album && row.album.name) || ''),
      albumId: String((row.album && row.album.id) || ''),
      interval: formatInterval(Math.round((Number(row.duration) || 0) / 1000)),
      qualities: { '128k': '', '320k': '', flac: '' },
      extra: {},
    })),
    page: page || 1,
    limit: 30,
    total: Number(result.songCount || 0),
    has_more: rows.length >= 30,
  }
}

async function getThomas(id, level) {
  const data = await requestJson(
    'https://musicapi.haitangw.net/music/wy_song_kw.php?' + toQuery({ id, type: 'json', level }),
  )
  const url = data && data.data && (data.data.url || data.data.music_url)
  if (Number(data && data.code) !== 200 || !url || url === 'None') return ''
  return url
}

async function getGdstudio(id, br) {
  const data = await requestJson(
    'https://music-api.gdstudio.xyz/api.php?' + toQuery({ types: 'url', source: 'netease', id, br }),
  )
  const url = data && data.url
  return typeof url === 'string' && url.startsWith('http') ? url : ''
}

async function getIkun(id, qualityId) {
  const data = await requestJson('https://c.wwwweb.top/music/url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'lx-music-request/2.9.0' },
    body: JSON.stringify({ source: 'wy', musicId: id, quality: qualityId }),
  })
  return Number(data && data.code) === 200 && data.url ? data.url : ''
}

async function getPlayUrl(songId, qualityId) {
  const levels = QUALITY_LEVELS[qualityId] || QUALITY_LEVELS['128k']
  let lastError = '无可用直链'
  for (const level of levels) {
    try {
      const url = await getThomas(songId, level)
      if (url && !LOSSY_URL.test(url)) return url
      if (url) lastError = level + ' 仅返回有损音频'
    } catch (e) {
      lastError = (e && e.message) || lastError
    }
  }
  try {
    const url = await getGdstudio(songId, GD_BR[qualityId] || 128)
    if (url) return url
  } catch (e) {
    lastError = (e && e.message) || lastError
  }
  try {
    const url = await getIkun(songId, IKUN_QUALITY[qualityId] || '128k')
    if (url) return url
  } catch (e) {
    lastError = (e && e.message) || lastError
  }
  throw new Error(lastError)
}

async function getLyricText(songId) {
  const data = await requestJson(
    'https://music.163.com/api/song/lyric?' + toQuery({ id: songId, lv: 1, kv: 1, tv: -1 }),
  )
  const lyric = (data && data.lrc && data.lrc.lyric) || ''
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
}

module.exports = plugin

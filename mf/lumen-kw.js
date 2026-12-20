/**
 * @name 拾光·酷我音乐（夏·立夏）
 * @version 0.2.0
 * @author 栀夏
 * @description MusicFree 单平台插件：酷我音乐搜索、播放直链与歌词，Thomas / 手机版 / 官方三路兜底。
 * @homepage https://github.com/Miao-moe/Lumen-Music-Source
 * @srcUrl https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/mf/lumen-kw.js
 */

const axios = require('axios')

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

const KW_HEADERS = {
  'User-Agent': USER_AGENT,
  Referer: 'http://www.kuwo.cn/',
  Accept: 'application/json',
}

const QUALITY_LEVELS = {
  low: ['standard'],
  standard: ['standard'],
  high: ['exhigh'],
  super: ['jymaster', 'hires', 'lossless'],
}

const BR_MAP = { low: '128kmp3', standard: '128kmp3', high: '320kmp3', super: '2000kflac' }

// Thomas 的 jymaster/hires 档会对酷我静默降级成 M800 有损文件，不能冒充无损。
const LOSSY_URL = /\/(?:M500|M800|C2000|C4000|C6000|O6000)/i

const normalizeUrl = (url) => (typeof url === 'string' ? url.trim().replace(/\\u0026/g, '&') : '')

// 酷我部分后端返回防盗链地址或 bitrate$1 试听片段，播放器无法直接使用。
const isHotlinkRisk = (url) => {
  const u = normalizeUrl(url)
  const host = (/^https?:\/\/([^/\s?#]+)/i.exec(u) || [])[1]
  if (!host) return true
  const hostname = host.toLowerCase()
  if (['www.kuwo.cn', 'kuwo.cn', 'mobi.kuwo.cn', 'nmobi.kuwo.cn', 'antiserver.kuwo.cn'].includes(hostname)) return true
  if (u.includes('/url?') || u.includes('/mobi.s') || u.includes('/anti.s')) return true
  if (u.includes('bitrate$1') || u.includes('bitrate$0')) return true
  return false
}

const thomas = async (rid, level) => {
  const res = await axios.get('https://musicapi.haitangw.net/music/kw.php', {
    params: { id: rid, type: 'json', level },
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    timeout: 8000,
  })
  const body = res.data || {}
  const url = body.data && (body.data.url || body.data.music_url)
  if (Number(body.code) !== 200 || !url || url === 'None') return ''
  return url
}

const kuwoMobile = async (rid, br) => {
  const res = await axios.get('https://nmobi.kuwo.cn/mobi.s', {
    params: {
      f: 'web',
      user: 0,
      source: 'kwplayerhd_ar_4.3.0.8_tianbao_T1A_qirui.apk',
      type: 'convert_url_with_sign',
      rid,
      br,
    },
    headers: KW_HEADERS,
    timeout: 8000,
  })
  const body = res.data || {}
  return (body.data && (body.data.url || body.data.surl)) || ''
}

const kuwoOfficial = async (rid, br) => {
  const res = await axios.get('https://mobi.kuwo.cn/mobi.s', {
    params: { f: 'web', rid, br, source: 'jiakong', type: 'convert_url_with_sign', surl: 1 },
    headers: KW_HEADERS,
    timeout: 8000,
  })
  const body = res.data || {}
  return (body.data && (body.data.surl || body.data.url)) || ''
}

const formatLrcTime = (seconds) => {
  const total = Number(seconds) || 0
  const m = Math.floor(total / 60)
  const s = total - m * 60
  return '[' + (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s.toFixed(2) : s.toFixed(2)) + ']'
}

// 酷我歌词接口有随机风控，失败时按歌名+歌手取网易云歌词兜底。
const neteaseLyric = async (title, artist) => {
  const keyword = [title, artist].filter(Boolean).join(' ')
  if (!keyword) return null
  try {
    const searchRes = await axios.get('https://music.163.com/api/v1/search/get', {
      params: { s: keyword, type: 1, limit: 1, offset: 0 },
      headers: {
        'User-Agent': USER_AGENT,
        Referer: 'https://music.163.com/',
        Accept: 'application/json',
      },
      timeout: 8000,
    })
    const songs = (searchRes.data && searchRes.data.result && searchRes.data.result.songs) || []
    const song = songs[0]
    if (!song) return null
    const lyricRes = await axios.get('https://music.163.com/api/song/lyric', {
      params: { id: song.id, lv: 1, kv: 1, tv: -1 },
      headers: {
        'User-Agent': USER_AGENT,
        Referer: 'https://music.163.com/',
        Accept: 'application/json',
      },
      timeout: 8000,
    })
    const rawLrc = (lyricRes.data && lyricRes.data.lrc && lyricRes.data.lrc.lyric) || ''
    return rawLrc ? { rawLrc, translation: '' } : null
  } catch (e) {
    return null
  }
}

module.exports = {
  platform: '拾光·酷我音乐（夏·立夏）',
  version: '0.2.0',
  author: '栀夏',
  description: '酷我音乐搜索与播放，支持 128k / 320k / FLAC 逐级回退。',
  srcUrl: 'https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/mf/lumen-kw.js',
  supportedSearchType: ['music', 'lyric'],

  async search(query, page, type) {
    if (type !== 'music' && type !== 'lyric') return { isEnd: true, data: [] }
    const limit = 20
    const res = await axios.get('https://search.kuwo.cn/r.s', {
      params: {
        client: 'kt',
        all: query,
        pn: (page || 1) - 1,
        rn: limit,
        uid: '794762570',
        ver: 'kwplayer_ar_9.2.2.1',
        vipver: 1,
        show_copyright_off: 1,
        newver: 1,
        ft: 'music',
        cluster: 0,
        strategy: '2012',
        encoding: 'utf8',
        rformat: 'json',
        vermerge: 1,
        mobi: 1,
      },
      headers: KW_HEADERS,
      responseType: 'text',
      transformResponse: [(data) => data],
      timeout: 8000,
    })
    const body = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
    const list = (body && body.abslist) || []
    const data = list.map((row) => ({
      id: String(row.MUSICRID || '').replace(/^MUSIC_/, ''),
      title: String(row.NAME || row.SONGNAME || ''),
      artist: String(row.ARTIST || row.FARTIST || ''),
      album: String(row.ALBUM || ''),
      albumId: String(row.ALBUMID || ''),
      artwork: row.web_albumpic_short
        ? 'https://img1.kuwo.cn/star/albumcover/' + row.web_albumpic_short
        : undefined,
      duration: Number(row.DURATION) || 0,
    }))
    return { isEnd: list.length < limit, data }
  },

  async getMediaSource(musicItem, quality) {
    const rid = String(musicItem.id || '').replace(/^MUSIC_/, '')
    const br = BR_MAP[quality] || BR_MAP.standard
    const levels = QUALITY_LEVELS[quality] || QUALITY_LEVELS.standard
    let lastError = '无可用直链'
    for (const level of levels) {
      try {
        const url = await thomas(rid, level)
        if (url && !isHotlinkRisk(url) && !(quality === 'super' && LOSSY_URL.test(url))) {
          return { url, quality, maxAge: 900, headers: { 'User-Agent': USER_AGENT } }
        }
      } catch (e) {
        lastError = (e && e.message) || lastError
      }
    }
    for (const fetchUrl of [kuwoMobile, kuwoOfficial]) {
      try {
        const url = await fetchUrl(rid, br)
        if (url && !isHotlinkRisk(url)) {
          return { url, quality, maxAge: 900, headers: { 'User-Agent': USER_AGENT } }
        }
      } catch (e) {
        lastError = (e && e.message) || lastError
      }
    }
    throw new Error('酷我直链获取失败：' + lastError)
  },

  async getMusicInfo() {
    return {}
  },

  async getLyric(musicItem) {
    const reqId = Date.now().toString(16) + Math.random().toString(16).slice(2, 10)
    try {
      const res = await axios.get('https://m.kuwo.cn/newh5/singles/songinfoandlrc', {
        params: { musicId: musicItem.id, httpsStatus: 1, reqId },
        headers: {
          'User-Agent':
            'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
          Referer: 'https://m.kuwo.cn/',
        },
        timeout: 8000,
      })
      const rows = (res.data && res.data.data && res.data.data.lrclist) || []
      if (rows.length) {
        const rawLrc = rows
          .filter((row) => row && typeof row.lineLyric === 'string')
          .map((row) => formatLrcTime(row.time) + row.lineLyric)
          .join('\n')
        if (rawLrc) return { rawLrc, translation: '' }
      }
    } catch (e) {
      // 酷我歌词接口有风控，失败时走网易云歌词兜底
    }
    return await neteaseLyric(musicItem.title, musicItem.artist)
  },
}

/**
 * @name 拾光·酷我音乐（QZMusic·夏·立夏）
 * @version 0.2.0
 * @author 栀夏
 * @description QZMusic v2 单平台插件：酷我音乐搜索、播放直链与歌词（Thomas / 手机版 / 官方）。
 * @homepage https://github.com/Miao-moe/Lumen-Music-Source
 */

const SOURCE_ID = 'lumen-kw'
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

const KW_HEADERS = {
  'User-Agent': USER_AGENT,
  Referer: 'http://www.kuwo.cn/',
  Accept: 'application/json',
}

const QUALITY_LEVELS = {
  '128k': ['standard'],
  '320k': ['exhigh'],
  flac: ['lossless'],
  flac24bit: ['jymaster', 'hires', 'lossless'],
}

const BR_MAP = { '128k': '128kmp3', '320k': '320kmp3', flac: '2000kflac', flac24bit: '4000kflac' }

// Thomas 的 jymaster/hires 档会对酷我静默降级成 M800 有损文件，不能冒充无损。
const LOSSY_URL = /\/(?:M500|M800|C2000|C4000|C6000|O6000)/i

const quality = [
  { id: '128k', name: '标准音质', ui: '128K' },
  { id: '320k', name: '高音质', ui: '320K' },
  { id: 'flac', name: '无损', ui: 'FLAC' },
  { id: 'flac24bit', name: 'Hi-Res', ui: '24BIT' },
]

const pluginInfo = {
  info: {
    id: SOURCE_ID,
    name: '拾光·酷我音乐（夏·立夏）',
    description: '酷我音乐搜索与播放，支持 128k / 320k / FLAC 逐级回退。',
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

const isHotlinkRisk = (url) => {
  const u = String(url || '').trim()
  const host = (/^https?:\/\/([^/\s?#]+)/i.exec(u) || [])[1]
  if (!host) return true
  const hostname = host.toLowerCase()
  if (['www.kuwo.cn', 'kuwo.cn', 'mobi.kuwo.cn', 'nmobi.kuwo.cn', 'antiserver.kuwo.cn'].includes(hostname)) return true
  if (u.includes('/url?') || u.includes('/mobi.s') || u.includes('/anti.s')) return true
  if (u.includes('bitrate$1') || u.includes('bitrate$0')) return true
  return false
}

const formatInterval = (seconds) => {
  const total = Number(seconds) || 0
  if (!total) return ''
  const m = Math.floor(total / 60)
  const s = total % 60
  return (m < 10 ? '0' + m : String(m)) + ':' + (s < 10 ? '0' + s : String(s))
}

const formatLrcTime = (seconds) => {
  const total = Number(seconds) || 0
  const m = Math.floor(total / 60)
  const s = total - m * 60
  return '[' + (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s.toFixed(2) : s.toFixed(2)) + ']'
}

async function requestJson(url, options) {
  const res = await fetch(url, Object.assign({ headers: KW_HEADERS }, options))
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return await res.json()
}

const parseSongId = (songId) => {
  const parts = String(songId || '').split('|')
  return {
    rid: (parts[0] || '').replace(/^MUSIC_/, ''),
    title: parts[1] || '',
    artist: parts[2] || '',
  }
}

// 酷我歌词接口有随机风控，失败时按歌名+歌手取网易云歌词兜底。
async function neteaseLyric(title, artist) {
  const keyword = [title, artist].filter(Boolean).join(' ')
  if (!keyword) return ''
  try {
    const query = toQuery({ s: keyword, type: 1, limit: 1, offset: 0 })
    const searchData = await requestJson('https://music.163.com/api/v1/search/get?' + query, {
      headers: {
        'User-Agent': USER_AGENT,
        Referer: 'https://music.163.com/',
        Accept: 'application/json',
      },
    })
    const songs = (searchData && searchData.result && searchData.result.songs) || []
    const song = songs[0]
    if (!song) return ''
    const lyricData = await requestJson(
      'https://music.163.com/api/song/lyric?' + toQuery({ id: song.id, lv: 1, kv: 1, tv: -1 }),
      {
        headers: {
          'User-Agent': USER_AGENT,
          Referer: 'https://music.163.com/',
          Accept: 'application/json',
        },
      },
    )
    return (lyricData && lyricData.lrc && lyricData.lrc.lyric) || ''
  } catch (e) {
    return ''
  }
}

async function searchSongs(keyword, page) {
  const params = {
    client: 'kt',
    all: keyword,
    pn: (page || 1) - 1,
    rn: 30,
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
  }
  const res = await fetch('https://search.kuwo.cn/r.s?' + toQuery(params), { headers: KW_HEADERS })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const text = await res.text()
  const data = JSON.parse(text)
  const rows = (data && data.abslist) || []
  return {
    list: rows.map((row) => ({
      id: [String(row.MUSICRID || '').replace(/^MUSIC_/, ''), String(row.NAME || ''), String(row.ARTIST || '')].join('|'),
      name: String(row.NAME || row.SONGNAME || ''),
      artists: String(row.ARTIST || row.FARTIST || ''),
      source: SOURCE_ID,
      pic: row.web_albumpic_short ? 'https://img1.kuwo.cn/star/albumcover/' + row.web_albumpic_short : '',
      sPic: row.web_albumpic_short ? 'https://img1.kuwo.cn/star/albumcover/' + row.web_albumpic_short : '',
      mPic: row.web_albumpic_short ? 'https://img1.kuwo.cn/star/albumcover/' + row.web_albumpic_short : '',
      albumName: String(row.ALBUM || ''),
      albumId: String(row.ALBUMID || ''),
      interval: formatInterval(row.DURATION),
      qualities: { '128k': '', '320k': '', flac: '' },
      extra: {},
    })),
    page: page || 1,
    limit: 30,
    total: Number((data && data.TOTAL) || 0),
    has_more: rows.length >= 30,
  }
}

async function getThomas(rid, level) {
  const data = await requestJson(
    'https://musicapi.haitangw.net/music/kw.php?' + toQuery({ id: rid, type: 'json', level }),
  )
  const url = data && data.data && (data.data.url || data.data.music_url)
  if (Number(data && data.code) !== 200 || !url || url === 'None') return ''
  return url
}

async function getKuwoMobile(rid, br) {
  const params = {
    f: 'web',
    user: 0,
    source: 'kwplayerhd_ar_4.3.0.8_tianbao_T1A_qirui.apk',
    type: 'convert_url_with_sign',
    rid,
    br,
  }
  const data = await requestJson('https://nmobi.kuwo.cn/mobi.s?' + toQuery(params))
  return (data && data.data && (data.data.url || data.data.surl)) || ''
}

async function getKuwoOfficial(rid, br) {
  const params = { f: 'web', rid, br, source: 'jiakong', type: 'convert_url_with_sign', surl: 1 }
  const data = await requestJson('https://mobi.kuwo.cn/mobi.s?' + toQuery(params))
  return (data && data.data && (data.data.surl || data.data.url)) || ''
}

async function getPlayUrl(songId, qualityId) {
  const rid = parseSongId(songId).rid
  const br = BR_MAP[qualityId] || BR_MAP['128k']
  const levels = QUALITY_LEVELS[qualityId] || QUALITY_LEVELS['128k']
  let lastError = '无可用直链'
  for (const level of levels) {
    try {
      const url = await getThomas(rid, level)
      if (url && !isHotlinkRisk(url) && !((qualityId === 'flac' || qualityId === 'flac24bit') && LOSSY_URL.test(url))) {
        return url
      }
    } catch (e) {
      lastError = (e && e.message) || lastError
    }
  }
  for (const fetchUrl of [getKuwoMobile, getKuwoOfficial]) {
    try {
      const url = await fetchUrl(rid, br)
      if (url && !isHotlinkRisk(url)) return url
    } catch (e) {
      lastError = (e && e.message) || lastError
    }
  }
  throw new Error(lastError)
}

async function getLyricText(songId) {
  const song = parseSongId(songId)
  const reqId = Date.now().toString(16) + Math.random().toString(16).slice(2, 10)
  try {
    const data = await requestJson(
      'https://m.kuwo.cn/newh5/singles/songinfoandlrc?' +
        toQuery({ musicId: song.rid, httpsStatus: 1, reqId }),
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
          Referer: 'https://m.kuwo.cn/',
        },
      },
    )
    const rows = (data && data.data && data.data.lrclist) || []
    if (rows.length) {
      const lrc = rows
        .filter((row) => row && typeof row.lineLyric === 'string')
        .map((row) => formatLrcTime(row.time) + row.lineLyric)
        .join('\n')
      if (lrc) return lrc
    }
  } catch (e) {
    // 落入网易云歌词兜底
  }
  return (await neteaseLyric(song.title, song.artist)) || '[00:00.00] 暂无歌词'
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

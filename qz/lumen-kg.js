/**
 * @name 拾光·酷狗音乐（QZMusic·夏·立夏）
 * @version 0.2.0
 * @author 栀夏
 * @description QZMusic v2 单平台插件：酷狗音乐搜索、v5 签名直链、移动端兜底与歌词。
 * @homepage https://github.com/Miao-moe/Lumen-Music-Source
 */

const SOURCE_ID = 'lumen-kg'
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

const KG_MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'

const KG_V5_SIGN_A = 'OIlwieks28dk2k092lksi2UIkp'
const KG_V5_KEY_SEED = '57ae12eb6890223e355ccfcb74edf70d'

const quality = [
  { id: '128k', name: '标准音质', ui: '128K' },
  { id: '320k', name: '高音质', ui: '320K' },
  { id: 'flac', name: '无损', ui: 'FLAC' },
  { id: 'flac24bit', name: 'Hi-Res', ui: '24BIT' },
]

const pluginInfo = {
  info: {
    id: SOURCE_ID,
    name: '拾光·酷狗音乐（夏·立夏）',
    description: '酷狗音乐搜索与播放，v5 签名直连，无版权授权歌曲自动降档。',
    version: '0.2.0',
  },
  supportFunc: ['search_song'],
  quality,
  env: [],
  ext: [],
}

const utf8Bytes = (str) => {
  const bytes = []
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i)
    if (code < 0x80) bytes.push(code)
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 63))
    else if (code < 0xd800 || code >= 0xe000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63))
    } else {
      i++
      code = 0x10000 + (((code & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff))
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 63),
        0x80 | ((code >> 6) & 63),
        0x80 | (code & 63),
      )
    }
  }
  return bytes
}

// 插件运行环境不一定提供 crypto，这里内置精简 MD5。
const md5 = (input) => {
  const bytes = utf8Bytes(String(input))
  const bitLen = bytes.length * 8
  bytes.push(0x80)
  while (bytes.length % 64 !== 56) bytes.push(0)
  for (let i = 0; i < 8; i++) bytes.push(i < 4 ? (bitLen >>> (8 * i)) & 0xff : 0)

  const S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ]
  const K = []
  for (let i = 0; i < 64; i++) K.push(Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  for (let offset = 0; offset < bytes.length; offset += 64) {
    const M = []
    for (let i = 0; i < 16; i++) {
      const p = offset + i * 4
      M.push(bytes[p] | (bytes[p + 1] << 8) | (bytes[p + 2] << 16) | (bytes[p + 3] << 24))
    }
    let A = a0
    let B = b0
    let C = c0
    let D = d0
    for (let i = 0; i < 64; i++) {
      let F
      let g
      if (i < 16) {
        F = (B & C) | (~B & D)
        g = i
      } else if (i < 32) {
        F = (D & B) | (~D & C)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        F = B ^ C ^ D
        g = (3 * i + 5) % 16
      } else {
        F = C ^ (B | ~D)
        g = (7 * i) % 16
      }
      const tmp = D
      D = C
      C = B
      const sum = (A + F + K[i] + M[g]) | 0
      B = (B + ((sum << S[i]) | (sum >>> (32 - S[i])))) | 0
      A = tmp
    }
    a0 = (a0 + A) | 0
    b0 = (b0 + B) | 0
    c0 = (c0 + C) | 0
    d0 = (d0 + D) | 0
  }

  const toHex = (n) => {
    let out = ''
    for (let i = 0; i < 4; i++) out += ((n >>> (i * 8)) & 0xff).toString(16).padStart(2, '0')
    return out
  }
  return toHex(a0) + toHex(b0) + toHex(c0) + toHex(d0)
}

const randomGuid = () => {
  const hex = '0123456789abcdef'
  let out = ''
  for (let i = 0; i < 32; i++) out += hex[Math.floor(Math.random() * 16)]
  return out
}

const sortedParams = (obj, sep) => {
  const keys = Object.keys(obj).sort()
  return keys.map((key, i) => key + '=' + obj[key] + (i !== keys.length - 1 ? sep : '')).join('')
}

const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

const utf8Decode = (bytes) => {
  let out = ''
  let i = 0
  while (i < bytes.length) {
    const b = bytes[i++]
    if (b < 0x80) out += String.fromCharCode(b)
    else if (b < 0xe0) out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i++] & 0x3f))
    else if (b < 0xf0) {
      out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f))
    } else {
      const code =
        (((b & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f)) -
        0x10000
      out += String.fromCharCode(0xd800 + (code >> 10), 0xdc00 + (code & 0x3ff))
    }
  }
  return out
}

const decodeBase64 = (input) => {
  const clean = String(input || '').replace(/[^A-Za-z0-9+/]/g, '')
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
  return utf8Decode(bytes)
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

// 搜索结果的 id 里携带备用 hash 与专辑信息，供 getUrl 分档取链。
const buildId = (row) =>
  [
    String(row.FileHash || '').toLowerCase(),
    String(row.HQFileHash || '').toLowerCase(),
    String(row.SQFileHash || '').toLowerCase(),
    String(row.ResFileHash || '').toLowerCase(),
    String(row.AlbumID || ''),
    String(row.MixSongID || row.Audioid || ''),
  ].join('|')

const parseId = (songId) => {
  const parts = String(songId || '').split('|')
  return {
    fileHash: parts[0] || '',
    hqHash: parts[1] || '',
    sqHash: parts[2] || '',
    resHash: parts[3] || '',
    albumId: parts[4] || '',
    albumAudioId: parts[5] || '',
  }
}

async function requestJson(url, options) {
  const res = await fetch(url, Object.assign({ headers: { 'User-Agent': USER_AGENT } }, options))
  if (!res.ok) throw new Error('HTTP ' + res.status)
  return await res.json()
}

async function searchSongs(keyword, page) {
  const params = {
    keyword,
    page: page || 1,
    pagesize: 30,
    platform: 'WebFilter',
    userid: -1,
    clientver: 2000,
    iscorrection: 1,
    privilege_filter: 0,
    filter: 10,
  }
  const data = await requestJson('https://songsearch.kugou.com/song_search_v2?' + toQuery(params))
  const rows = (data && data.data && data.data.lists) || []
  return {
    list: rows.map((row) => ({
      id: buildId(row),
      name: String(row.SongName || ''),
      artists: String(row.SingerName || ''),
      source: SOURCE_ID,
      albumName: String(row.AlbumName || ''),
      albumId: String(row.AlbumID || ''),
      interval: formatInterval(row.Duration),
      qualities: { '128k': '', '320k': '', flac: '' },
      extra: { hash: String(row.FileHash || '').toLowerCase() },
    })),
    page: page || 1,
    limit: 30,
    total: Number((data && data.data && data.data.total) || 0),
    has_more: rows.length >= 30,
  }
}

async function kgV5Url(hash, albumId, albumAudioId, qualityId) {
  if (!hash) return ''
  const qMap = { '128k': '128', '320k': '320', flac: 'flac', flac24bit: 'flac' }
  const normalizedHash = String(hash).toLowerCase()
  const mid = randomGuid()
  const appid = '1005'
  const userid = '0'
  const key = md5(normalizedHash + KG_V5_KEY_SEED + appid + mid + userid)
  const params = {
    quality: qMap[qualityId] || '128',
    hash: normalizedHash,
    mid,
    appid,
    userid,
    key,
    album_id: albumId || '0',
    album_audio_id: albumAudioId || '0',
    clienttime: Math.floor(Date.now() / 1000),
    token: '',
    area_code: 1,
    module: '',
    ssa_flag: 'is_fromtrack',
    clientver: '12029',
    vipType: 6,
    ptype: 0,
    auth: '',
    mtype: 0,
    behavior: 'play',
    pid: 2,
    dfid: '-',
    pidversion: 3001,
    secret: randomGuid(),
  }
  const signature = md5(KG_V5_SIGN_A + sortedParams(params, '') + KG_V5_SIGN_A)
  const data = await requestJson(
    'https://gateway.kugou.com/v5/url?' + sortedParams(params, '&') + '&signature=' + signature,
    {
      headers: {
        'User-Agent': 'Android800-AndroidPhone-12029-56-0-starlive-ctnet(13)',
        'KG-THash': '595ff94',
        'KG-FAKE': userid,
        'KG-Rec': '1',
        'KG-RC': '1',
        'x-router': 'tracker.kugou.com',
      },
    },
  )
  if (data && data.status === 1 && Array.isArray(data.url) && data.url[0]) return data.url[0]
  return ''
}

// Thomas 酷狗接口会跨平台换源，VIP 曲也能取到 320k / FLAC 直链，优先使用。
const THOMAS_LEVEL = { '128k': ['standard'], '320k': ['exhigh'], flac: ['lossless'], flac24bit: ['lossless'] }

async function thomasKgUrl(hash, level) {
  const data = await requestJson(
    'https://musicapi.haitangw.net/music/kg_song_kw.php?' + toQuery({ id: hash, type: 'json', level }),
  )
  const url = data && data.data && data.data.url
  if (Number(data && data.code) !== 200 || !url || url === 'None') return ''
  return url
}

async function kgMobileUrl(hash) {
  const data = await requestJson('https://m.kugou.com/app/i/getSongInfo.php?' + toQuery({ cmd: 'playInfo', hash }), {
    headers: { 'User-Agent': KG_MOBILE_UA, Referer: 'https://m.kugou.com/' },
  })
  const url = data && data.url
  return typeof url === 'string' && url.startsWith('http') ? url : ''
}

async function getPlayUrl(songId, qualityId) {
  const id = parseId(songId)
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const level of THOMAS_LEVEL[qualityId] || THOMAS_LEVEL['128k']) {
      try {
        const url = await thomasKgUrl(id.fileHash, level)
        if (url) return url.replace(/^http:\/\//, 'https://')
      } catch (e) {
        // 接口偶发超时，重试一轮后落入签名直链
      }
    }
  }
  const candidates = []
  if (qualityId === 'flac24bit' && id.resHash) candidates.push({ hash: id.resHash, quality: 'flac24bit' })
  if ((qualityId === 'flac' || qualityId === 'flac24bit') && id.sqHash) {
    candidates.push({ hash: id.sqHash, quality: 'flac' })
  }
  if (qualityId !== '128k' && id.hqHash) candidates.push({ hash: id.hqHash, quality: '320k' })
  if (id.fileHash) candidates.push({ hash: id.fileHash, quality: '128k' })

  for (const candidate of candidates) {
    const url = await kgV5Url(candidate.hash, id.albumId, id.albumAudioId, candidate.quality)
    if (url) return url.replace(/^http:\/\//, 'https://')
  }
  if (qualityId === 'flac' || qualityId === 'flac24bit') {
    try {
      const url = await thomasKgUrl(id.fileHash, 'exhigh')
      if (url) return url.replace(/^http:\/\//, 'https://')
    } catch (e) {
      // 继续移动端兜底
    }
  }
  const fallback = await kgMobileUrl(id.fileHash)
  if (fallback) return fallback.replace(/^http:\/\//, 'https://')
  throw new Error('该歌曲可能需要会员或已下架')
}

async function getLyricText(songId) {
  const hash = parseId(songId).fileHash
  const searchData = await requestJson(
    'https://krcs.kugou.com/search?' + toQuery({ ver: 1, man: 'yes', client: 'mobi', keyword: '', duration: '', hash }),
  )
  const candidate = searchData && searchData.candidates && searchData.candidates[0]
  if (!candidate) return '[00:00.00] 暂无歌词'
  const downloadData = await requestJson(
    'https://lyrics.kugou.com/download?' +
      toQuery({ ver: 1, client: 'pc', id: candidate.id, accesskey: candidate.accesskey, fmt: 'lrc', charset: 'utf8' }),
  )
  const content = downloadData && downloadData.content
  const lyric = content ? decodeBase64(content) : ''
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

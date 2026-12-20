/**
 * @name 拾光·QQ音乐
 * @version 0.1.0
 * @author 栀夏
 * @description MusicFree 插件：QQ 音乐搜索、播放直链与歌词，与拾光音源（coconut.js）共用同一套已实测的取链逻辑。
 * @homepage https://github.com/Miao-moe/Coconut-Music-Source
 * @srcUrl https://raw.githubusercontent.com/Miao-moe/Coconut-Music-Source/main/shiguang.mf.js
 */

const axios = require('axios')

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

const QQ_HEADERS = {
  'User-Agent': USER_AGENT,
  Referer: 'https://y.qq.com/',
  Accept: 'application/json',
}

// QQ 音质代码：6=128k、8=320k、10=FLAC、13/14=臻品母带系。
// MusicFree 音质为 low/standard/high/super，逐档映射并允许向下回退。
const QUALITY_CODE = {
  low: ['6'],
  standard: ['6'],
  high: ['8', '6'],
  super: ['10', '14', '8', '6'],
}

const CODE_QUALITY = { 6: 'standard', 8: 'high', 10: 'super', 13: 'super', 14: 'super' }

// RS01/RS02 是 60 秒试听片段，不能当作正曲返回。
const isTrialUrl = (url) => /\/RS\d{2}[0-9A-Za-z]+\.(?:mp3|flac|m4a|aac)/i.test(url)

const artworkOf = (albumMid) =>
  albumMid ? 'https://y.gtimg.cn/music/photo_new/T002R500x500M000' + albumMid + '.jpg' : undefined



module.exports = {
  platform: '拾光·QQ音乐',
  version: '0.1.0',
  author: '栀夏',
  description: 'QQ 音乐搜索与播放，取链基于实测可用的落月直链接口。',
  srcUrl: 'https://raw.githubusercontent.com/Miao-moe/Coconut-Music-Source/main/shiguang.mf.js',
  supportedSearchType: ['music', 'lyric'],

  async search(query, page, type) {
    if (type !== 'music' && type !== 'lyric') return { isEnd: true, data: [] }
    const limit = 20
    const res = await axios.get('https://c.y.qq.com/soso/fcgi-bin/client_search_cp', {
      params: { p: page || 1, n: limit, w: query, format: 'json' },
      headers: QQ_HEADERS,
      timeout: 8000,
    })
    const song = res.data && res.data.data && res.data.data.song
    const list = (song && song.list) || []
    const data = list.map((row) => ({
      id: String(row.songmid || ''),
      title: String(row.songname || ''),
      artist: (row.singer || []).map((singer) => singer && singer.name).filter(Boolean).join(' / '),
      album: String(row.albumname || ''),
      albumMid: String(row.albummid || ''),
      artwork: artworkOf(row.albummid),
      duration: Number(row.interval) || 0,
    }))
    return { isEnd: list.length < limit, data }
  },

  async getMediaSource(musicItem, quality) {
    const codes = QUALITY_CODE[quality] || QUALITY_CODE.standard
    let lastError = '无可用直链'
    for (const code of codes) {
      const res = await axios.get('https://api.vkeys.cn/music/tencent/song/link', {
        params: { mid: musicItem.id, quality: code },
        headers: QQ_HEADERS,
        timeout: 8000,
      })
      const body = res.data || {}
      const url = body.data && body.data.url
      if (Number(body.code) !== 0 || !url) {
        lastError = body.message || 'quality ' + code + ' 无数据'
        continue
      }
      if (isTrialUrl(url)) {
        lastError = 'quality ' + code + ' 仅试听片段'
        continue
      }
      return {
        url: url.replace(/^http:\/\//, 'https://'),
        quality: CODE_QUALITY[code] || quality,
        maxAge: 900,
        headers: { Referer: 'https://y.qq.com/', 'User-Agent': USER_AGENT },
      }
    }
    throw new Error('QQ 直链获取失败：' + lastError)
  },

  async getMusicInfo(musicItem) {
    if (!musicItem.albumMid) return {}
    return {
      artwork: artworkOf(musicItem.albumMid),
      album: musicItem.album,
    }
  },

  async getLyric(musicItem) {
    const res = await axios.get('https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg', {
      params: { songmid: musicItem.id, format: 'json', nobase64: 1, g_tk: 5381 },
      headers: {
        'User-Agent': USER_AGENT,
        Referer: 'https://y.qq.com/',
        Accept: 'application/json',
      },
      timeout: 8000,
    })
    const body = res.data || {}
    const rawLrc = typeof body.lyric === 'string' ? body.lyric : ''
    const translation = typeof body.trans === 'string' ? body.trans : ''
    if (!rawLrc) return null
    return { rawLrc, translation }
  },
}

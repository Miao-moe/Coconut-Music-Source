/**
 * @name 拾光·网易云音乐（夏·立夏）
 * @version 0.2.0
 * @author 栀夏
 * @description MusicFree 单平台插件：网易云音乐搜索、播放直链与歌词，后端按实测可用性排序。
 * @homepage https://github.com/Miao-moe/Lumen-Music-Source
 * @srcUrl https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/mf/lumen-wy.js
 */

const axios = require('axios')

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

const WY_HEADERS = {
  'User-Agent': USER_AGENT,
  Referer: 'https://music.163.com/',
  Accept: 'application/json',
}

// 网易云最高档严格按「母带 → Hi-Res → 无损」尝试；M500/M800 等有损文件不能冒充无损。
const QUALITY_LEVELS = {
  low: ['standard'],
  standard: ['standard'],
  high: ['exhigh'],
  super: ['jymaster', 'hires', 'lossless'],
}

const GD_BR = { low: 128, standard: 128, high: 320, super: 999 }
const IKUN_QUALITY = { low: '128k', standard: '128k', high: '320k', super: 'flac24bit' }
const LOSSY_URL = /\/(?:M500|M800|C2000|C4000|C6000|O6000)/i

const thomas = async (id, level) => {
  const res = await axios.get('https://musicapi.haitangw.net/music/wy_song_kw.php', {
    params: { id, type: 'json', level },
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    timeout: 8000,
  })
  const body = res.data || {}
  const url = body.data && (body.data.url || body.data.music_url)
  if (Number(body.code) !== 200 || !url || url === 'None') return ''
  return url
}

const gdstudio = async (id, br) => {
  const res = await axios.get('https://music-api.gdstudio.xyz/api.php', {
    params: { types: 'url', source: 'netease', id, br },
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    timeout: 8000,
  })
  const url = res.data && res.data.url
  return typeof url === 'string' && url.startsWith('http') ? url : ''
}

const ikun = async (id, quality) => {
  const res = await axios.post(
    'https://c.wwwweb.top/music/url',
    { source: 'wy', musicId: id, quality },
    { headers: { 'Content-Type': 'application/json', 'User-Agent': 'lx-music-request/2.9.0' }, timeout: 8000 },
  )
  const body = res.data || {}
  return Number(body.code) === 200 && body.url ? body.url : ''
}

module.exports = {
  platform: '拾光·网易云音乐（夏·立夏）',
  version: '0.2.0',
  author: '栀夏',
  description: '网易云音乐搜索与播放，Thomas 母带 / gdstudio / ikun 三路兜底。',
  srcUrl: 'https://raw.githubusercontent.com/Miao-moe/Lumen-Music-Source/main/mf/lumen-wy.js',
  supportedSearchType: ['music', 'lyric'],

  async search(query, page, type) {
    if (type !== 'music' && type !== 'lyric') return { isEnd: true, data: [] }
    const limit = 20
    const res = await axios.get('https://music.163.com/api/v1/search/get', {
      params: { s: query, type: 1, limit, offset: ((page || 1) - 1) * limit },
      headers: WY_HEADERS,
      timeout: 8000,
    })
    const result = (res.data && res.data.result) || {}
    const list = result.songs || []
    const data = list.map((row) => ({
      id: String(row.id || ''),
      title: String(row.name || ''),
      artist: (row.artists || []).map((singer) => singer && singer.name).filter(Boolean).join(' / '),
      album: String((row.album && row.album.name) || ''),
      albumId: String((row.album && row.album.id) || ''),
      duration: Math.round((Number(row.duration) || 0) / 1000),
    }))
    return { isEnd: list.length < limit, data }
  },

  async getMediaSource(musicItem, quality) {
    const id = musicItem.id
    const levels = QUALITY_LEVELS[quality] || QUALITY_LEVELS.standard
    let lastError = '无可用直链'
    for (const level of levels) {
      try {
        const url = await thomas(id, level)
        if (url && !LOSSY_URL.test(url)) {
          return { url, quality, maxAge: 900, headers: { 'User-Agent': USER_AGENT } }
        }
        if (url) lastError = level + ' 仅返回有损音频'
      } catch (e) {
        lastError = (e && e.message) || lastError
      }
    }
    try {
      const url = await gdstudio(id, GD_BR[quality] || 128)
      if (url) return { url, quality, maxAge: 900, headers: { 'User-Agent': USER_AGENT } }
    } catch (e) {
      lastError = (e && e.message) || lastError
    }
    try {
      const url = await ikun(id, IKUN_QUALITY[quality] || '128k')
      if (url) return { url, quality, maxAge: 900, headers: { 'User-Agent': USER_AGENT } }
    } catch (e) {
      lastError = (e && e.message) || lastError
    }
    throw new Error('网易云直链获取失败：' + lastError)
  },

  async getMusicInfo(musicItem) {
    try {
      const res = await axios.get('https://music.163.com/api/song/detail/', {
        params: { id: musicItem.id, ids: '[' + musicItem.id + ']' },
        headers: WY_HEADERS,
        timeout: 8000,
      })
      const song = res.data && res.data.songs && res.data.songs[0]
      const pic = song && song.album && song.album.picUrl
      return pic ? { artwork: pic, album: song.album.name } : {}
    } catch (e) {
      return {}
    }
  },

  async getLyric(musicItem) {
    const res = await axios.get('https://music.163.com/api/song/lyric', {
      params: { id: musicItem.id, lv: 1, kv: 1, tv: -1 },
      headers: WY_HEADERS,
      timeout: 8000,
    })
    const body = res.data || {}
    const rawLrc = (body.lrc && body.lrc.lyric) || ''
    if (!rawLrc) return null
    return { rawLrc, translation: (body.tlyric && body.tlyric.lyric) || '' }
  },
}

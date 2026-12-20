import { definePlugin } from '@shiqianjiang/ceru-plugin-sdk'
import type {
  ContentEntity,
  CrLyric,
  LyricLine,
  OperationContext,
  ResolveResult,
  ResourceRef,
  SearchRequest,
} from '@shiqianjiang/ceru-plugin-sdk'

const PROVIDER_ID = 'qq'
const PERMISSION_KEY = 'qq-http'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

/** 与 manifest.provides.providers[].qualities 顺序一致，由低到高。 */
const QUALITIES = ['128k', '320k', 'flac', 'flac24bit']

/** QQ 音质代码：6=128k、8=320k、10=FLAC、13/14=臻品母带系；按邻近档逐级回退。 */
const LINK_QUALITY: Record<string, string[]> = {
  '128k': ['6'],
  '320k': ['8', '6'],
  flac: ['10', '8', '6'],
  flac24bit: ['14', '13', '10', '8', '6'],
}

/** RS01/RS02 为 60 秒试听片段，不能作为正曲返回。 */
const isTrialUrl = (url: string) => /\/RS\d{2}[0-9A-Za-z]+\.(?:mp3|flac|m4a|aac)/i.test(url)

const buildQuery = (params: Record<string, string | number>) =>
  Object.keys(params)
    .map((key) => encodeURIComponent(key) + '=' + encodeURIComponent(String(params[key])))
    .join('&')

const artworkOf = (albumMid: string) =>
  albumMid ? `https://y.gtimg.cn/music/photo_new/T002R500x500M000${albumMid}.jpg` : undefined

const parseLrc = (raw: string): Map<number, string> => {
  const map = new Map<number, string>()
  if (!raw) return map
  for (const line of raw.split(/\r?\n/)) {
    const match = /^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/.exec(line)
    if (!match) continue
    const ms = Math.round(Number(match[1]) * 60000 + Number(match[2]) * 1000)
    map.set(ms, match[3].trim())
  }
  return map
}

export default definePlugin(async (ctx) => {
  ctx.providers.register(PROVIDER_ID, {
    tracks: {
      async search(request: SearchRequest, operation: OperationContext) {
        const limit = Math.min(Math.max(1, request.limit || 20), 50)
        const page = Math.max(1, Number(request.cursor) || 1)
        const query = buildQuery({ p: page, n: limit, w: request.query, format: 'json' })
        const res = await ctx.http.request({
          url: 'https://c.y.qq.com/soso/fcgi-bin/client_search_cp?' + query,
          method: 'GET',
          permissionKey: PERMISSION_KEY,
          operation,
          timeoutMs: 8000,
          headers: { 'User-Agent': UA, Referer: 'https://y.qq.com/', Accept: 'application/json' },
        })
        const body = res.body as any
        const song = body && body.data && body.data.song
        const list: any[] = song && Array.isArray(song.list) ? song.list : []
        const total = Number((song && song.totalnum) || 0)

        const items: ContentEntity[] = list.map((row) => {
          const artists: string[] = (row.singer || [])
            .map((singer: any) => (singer && singer.name) || '')
            .filter((name: string) => !!name)
          const durationMs = (Number(row.interval) || 0) * 1000
          return {
            ref: {
              providerId: PROVIDER_ID,
              kind: 'track',
              id: String(row.songmid || ''),
              scope: 'provider',
            },
            title: String(row.songname || ''),
            subtitle: artists.join(' / '),
            durationMs,
            playable: true,
            capabilities: ['play'],
            metadata: {
              artists,
              album: row.albumname ? { id: String(row.albummid || ''), title: String(row.albumname) } : undefined,
              artworkUrl: artworkOf(String(row.albummid || '')),
              durationMs,
              qualities: QUALITIES,
            },
          }
        })

        const nextCursor =
          list.length >= limit && (!total || page * limit < total) ? String(page + 1) : undefined
        return { items, nextCursor, totalEstimate: total || undefined }
      },

      async resolve(
        ref: ResourceRef,
        quality: string | undefined,
        operation: OperationContext,
      ): Promise<ResolveResult> {
        const requested = quality && QUALITIES.includes(quality) ? quality : 'flac24bit'
        const candidates = LINK_QUALITY[requested] || LINK_QUALITY['128k']
        let lastError = '无可用直链'
        for (const q of candidates) {
          const res = await ctx.http.request({
            url:
              'https://api.vkeys.cn/music/tencent/song/link?' +
              buildQuery({ mid: ref.id, quality: q }),
            method: 'GET',
            permissionKey: PERMISSION_KEY,
            operation,
            timeoutMs: 8000,
            headers: { 'User-Agent': UA, Accept: 'application/json', Referer: 'https://y.qq.com/' },
          })
          const body = res.body as any
          const url = body && body.data && body.data.url
          if (Number(body && body.code) !== 0 || typeof url !== 'string' || !url) {
            lastError = (body && body.message) || 'quality ' + q + ' 无数据'
            continue
          }
          if (isTrialUrl(url)) {
            lastError = 'quality ' + q + ' 仅试听片段'
            continue
          }
          return {
            ok: true,
            url: url.replace(/^http:\/\//, 'https://'),
            expiresAt: Date.now() + 15 * 60 * 1000,
            requestHeaders: { Referer: 'https://y.qq.com/', 'User-Agent': UA },
          }
        }
        return ctx.playback.failure({ code: 'NOT_FOUND', message: 'QQ 直链获取失败：' + lastError })
      },

      async lyrics(ref: ResourceRef, operation: OperationContext): Promise<CrLyric> {
        const res = await ctx.http.request({
          url:
            'https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?' +
            buildQuery({ songmid: ref.id, format: 'json', nobase64: 1, g_tk: 5381 }),
          method: 'GET',
          permissionKey: PERMISSION_KEY,
          operation,
          timeoutMs: 8000,
          headers: { 'User-Agent': UA, Referer: 'https://y.qq.com/', Accept: 'application/json' },
        })
        const body = res.body as any
        const raw = typeof body?.lyric === 'string' ? body.lyric : ''
        const trans = typeof body?.trans === 'string' ? body.trans : ''
        const transMap = parseLrc(trans)
        const lines: LyricLine[] = []
        for (const [ms, text] of parseLrc(raw)) {
          if (!text) continue
          const line: LyricLine = { startTimeMs: ms, text }
          const translation = transMap.get(ms)
          if (translation) line.translation = translation
          lines.push(line)
        }
        lines.sort((a, b) => a.startTimeMs - b.startTimeMs)
        const result: CrLyric = {
          format: 'crlyric',
          version: 1,
          track: ref,
          offsetMs: 0,
          lines,
        }
        if (!lines.length && raw) result.plainText = raw.replace(/^\[[^\]]*\]/gm, '').trim()
        return result
      },
    },
  })
})

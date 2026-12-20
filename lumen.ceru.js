exports.manifest = {
  manifestVersion: 3,
  id: "io.github.miao-moe.lumen-qq",
  name: "拾光·QQ音乐（夏·立夏）",
  version: "0.2.0",
  description: "拾光音源的澜音 v3 插件：QQ 音乐搜索、播放直链与歌词。",
  author: "栀夏",
  homepage: "https://github.com/Miao-moe/Lumen-Music-Source",
  dataSchemas: {
    config: 1,
    state: 1
  },
  engines: {
    hostApi: "^3.0.0",
    logicRuntime: "ceru-js@1"
  },
  entry: {
    logic: {
      activation: [
        "onProvider:qq"
      ],
      module: "logic.main"
    }
  },
  provides: {
    providers: [
      {
        id: "qq",
        name: "拾光·QQ音乐（夏·立夏）",
        protocols: [
          "music.search@1",
          "music.resolve@1",
          "music.lyrics@1"
        ],
        qualities: [
          "128k",
          "320k",
          "flac",
          "flac24bit"
        ],
        icon: {
          kind: "host",
          name: "platform.tx"
        },
        connectionMode: "none"
      }
    ]
  },
  uses: {
    permissions: [
      {
        key: "qq-http",
        name: "network.request",
        reason: "按关键词搜索 QQ 音乐、解析播放直链并读取歌词"
      }
    ]
  },
  config: {
    apiOrigin: "https://c.y.qq.com",
    displayName: "拾光·QQ音乐"
  }
};
exports.package = {
  formatVersion: 2,
  syntax: "js",
  signature: null
};
// Invisible plugin logic
const LogicMain = /* @ceru-self-contained */ async function LogicMain(ctx) {
"use strict";
const __ceru_entry = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/index.ts
  var index_exports = {};
  __export(index_exports, {
    default: () => index_default
  });

  // node_modules/@shiqianjiang/ceru-plugin-sdk/dist/lifecycle.js
  var LIFECYCLE_NAMES = ["onAppReady", "onInstall", "onUninstall", "onEnable", "onDisable", "onUpdate", "onOnline", "onOffline", "onLocaleChange", "onBeforeQuit", "onWindowShow", "onWindowHide", "onWindowFocus", "onWindowBlur", "onSuspend", "onResume", "onLock", "onUnlock", "onThemeChange", "onConfigChange", "onPermissionChange"];

  // node_modules/@shiqianjiang/ceru-plugin-sdk/dist/index.js
  function definePlugin(entry) {
    if (typeof entry === "function")
      return entry;
    return (ctx) => {
      const single = ctx.lifecycleOnly;
      if (single) {
        if (single === "onUpdate" && entry.onUpdate)
          ctx.lifecycle.onUpdate((update) => entry.onUpdate(ctx, update));
        else if (single !== "onUpdate" && entry[single])
          ctx.lifecycle[single](() => entry[single](ctx));
        return;
      }
      for (const name of LIFECYCLE_NAMES) {
        const handler = entry[name];
        if (!handler)
          continue;
        if (name === "onThemeChange")
          ctx.lifecycle.onThemeChange((theme) => entry.onThemeChange(ctx, theme));
        else if (name === "onUpdate")
          ctx.lifecycle.onUpdate((update) => entry.onUpdate(ctx, update));
        else if (name === "onLocaleChange")
          ctx.lifecycle.onLocaleChange((locale) => entry.onLocaleChange(ctx, locale));
        else if (name === "onConfigChange" || name === "onPermissionChange")
          ctx.lifecycle[name]((keys) => entry[name](ctx, keys));
        else
          ctx.lifecycle[name](() => entry[name](ctx));
      }
      if (entry.onIdle) {
        const { milliseconds, handler } = entry.onIdle;
        ctx.lifecycle.onIdle(milliseconds, () => handler(ctx));
      }
      return entry.setup(ctx);
    };
  }

  // src/index.ts
  var PROVIDER_ID = "qq";
  var PERMISSION_KEY = "qq-http";
  var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";
  var QUALITIES = ["128k", "320k", "flac", "flac24bit"];
  var LINK_QUALITY = {
    "128k": ["6"],
    "320k": ["8", "6"],
    flac: ["10", "8", "6"],
    flac24bit: ["14", "13", "10", "8", "6"]
  };
  var isTrialUrl = (url) => /\/RS\d{2}[0-9A-Za-z]+\.(?:mp3|flac|m4a|aac)/i.test(url);
  var buildQuery = (params) => Object.keys(params).map((key) => encodeURIComponent(key) + "=" + encodeURIComponent(String(params[key]))).join("&");
  var artworkOf = (albumMid) => albumMid ? `https://y.gtimg.cn/music/photo_new/T002R500x500M000${albumMid}.jpg` : void 0;
  var parseLrc = (raw) => {
    const map = /* @__PURE__ */ new Map();
    if (!raw) return map;
    for (const line of raw.split(/\r?\n/)) {
      const match = /^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/.exec(line);
      if (!match) continue;
      const ms = Math.round(Number(match[1]) * 6e4 + Number(match[2]) * 1e3);
      map.set(ms, match[3].trim());
    }
    return map;
  };
  var index_default = definePlugin(async (ctx) => {
    ctx.providers.register(PROVIDER_ID, {
      tracks: {
        async search(request, operation) {
          const limit = Math.min(Math.max(1, request.limit || 20), 50);
          const page = Math.max(1, Number(request.cursor) || 1);
          const query = buildQuery({ p: page, n: limit, w: request.query, format: "json" });
          const res = await ctx.http.request({
            url: "https://c.y.qq.com/soso/fcgi-bin/client_search_cp?" + query,
            method: "GET",
            permissionKey: PERMISSION_KEY,
            operation,
            timeoutMs: 8e3,
            headers: { "User-Agent": UA, Referer: "https://y.qq.com/", Accept: "application/json" }
          });
          const body = res.body;
          const song = body && body.data && body.data.song;
          const list = song && Array.isArray(song.list) ? song.list : [];
          const total = Number(song && song.totalnum || 0);
          const items = list.map((row) => {
            const artists = (row.singer || []).map((singer) => singer && singer.name || "").filter((name) => !!name);
            const durationMs = (Number(row.interval) || 0) * 1e3;
            return {
              ref: {
                providerId: PROVIDER_ID,
                kind: "track",
                id: String(row.songmid || ""),
                scope: "provider"
              },
              title: String(row.songname || ""),
              subtitle: artists.join(" / "),
              durationMs,
              playable: true,
              capabilities: ["play"],
              metadata: {
                artists,
                album: row.albumname ? { id: String(row.albummid || ""), title: String(row.albumname) } : void 0,
                artworkUrl: artworkOf(String(row.albummid || "")),
                durationMs,
                qualities: QUALITIES
              }
            };
          });
          const nextCursor = list.length >= limit && (!total || page * limit < total) ? String(page + 1) : void 0;
          return { items, nextCursor, totalEstimate: total || void 0 };
        },
        async resolve(ref, quality, operation) {
          const requested = quality && QUALITIES.includes(quality) ? quality : "flac24bit";
          const candidates = LINK_QUALITY[requested] || LINK_QUALITY["128k"];
          let lastError = "无可用直链";
          for (const q of candidates) {
            const res = await ctx.http.request({
              url: "https://api.vkeys.cn/music/tencent/song/link?" + buildQuery({ mid: ref.id, quality: q }),
              method: "GET",
              permissionKey: PERMISSION_KEY,
              operation,
              timeoutMs: 8e3,
              headers: { "User-Agent": UA, Accept: "application/json", Referer: "https://y.qq.com/" }
            });
            const body = res.body;
            const url = body && body.data && body.data.url;
            if (Number(body && body.code) !== 0 || typeof url !== "string" || !url) {
              lastError = body && body.message || "quality " + q + " 无数据";
              continue;
            }
            if (isTrialUrl(url)) {
              lastError = "quality " + q + " 仅试听片段";
              continue;
            }
            return {
              ok: true,
              url: url.replace(/^http:\/\//, "https://"),
              expiresAt: Date.now() + 15 * 60 * 1e3,
              requestHeaders: { Referer: "https://y.qq.com/", "User-Agent": UA }
            };
          }
          return ctx.playback.failure({ code: "NOT_FOUND", message: "QQ 直链获取失败：" + lastError });
        },
        async lyrics(ref, operation) {
          const res = await ctx.http.request({
            url: "https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?" + buildQuery({ songmid: ref.id, format: "json", nobase64: 1, g_tk: 5381 }),
            method: "GET",
            permissionKey: PERMISSION_KEY,
            operation,
            timeoutMs: 8e3,
            headers: { "User-Agent": UA, Referer: "https://y.qq.com/", Accept: "application/json" }
          });
          const body = res.body;
          const raw = typeof body?.lyric === "string" ? body.lyric : "";
          const trans = typeof body?.trans === "string" ? body.trans : "";
          const transMap = parseLrc(trans);
          const lines = [];
          for (const [ms, text] of parseLrc(raw)) {
            if (!text) continue;
            const line = { startTimeMs: ms, text };
            const translation = transMap.get(ms);
            if (translation) line.translation = translation;
            lines.push(line);
          }
          lines.sort((a, b) => a.startTimeMs - b.startTimeMs);
          const result = {
            format: "crlyric",
            version: 1,
            track: ref,
            offsetMs: 0,
            lines
          };
          if (!lines.length && raw) result.plainText = raw.replace(/^\[[^\]]*\]/gm, "").trim();
          return result;
        }
      }
    });
  });
  return __toCommonJS(index_exports);
})();

if (typeof __ceru_entry.default !== "function") throw new Error("Entry must default-export a function");
return __ceru_entry.default(ctx);
};

// Embedded static resources
const resources = {};

// Public plugin exports

exports.activate = LogicMain;

exports.resources = resources;

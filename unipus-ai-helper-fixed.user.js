// ==UserScript==
// @name         UnipusAI-Helper (U校园 AI 版全功能助手)
// @namespace    https://github.com/YSJohnson/UnipusAI-Helper
// @version      0.1.15
// @description  轻量级 U 校园 AI 版油猴/脚本猫自动化学习助手：支持双代播放器(course-v2/v3)、官方答案接口、OpenAI 兼容大模型、全题型自动作答、虚拟麦克风口语注入、目标正确率控分与磨砂悬浮工作台。
// @author       YSJohnson
// @license      AGPL-3.0-or-later
// @homepageURL  https://github.com/YSJohnson/UnipusAI-Helper
// @supportURL   https://github.com/YSJohnson/UnipusAI-Helper/issues
// @downloadURL  https://github.com/YSJohnson/UnipusAI-Helper/releases/latest/download/unipus-ai-helper.user.js
// @updateURL    https://github.com/YSJohnson/UnipusAI-Helper/releases/latest/download/unipus-ai-helper.user.js
// @match        https://ucloud.unipus.cn/*
// @match        https://ucontent.unipus.cn/*
// @match        https://uai.unipus.cn/*
// @match        https://ipub.unipus.cn/*
// @match        https://ipublish.unipus.cn/*
// @match        https://*.unipus.cn/*
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_listValues
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @connect      *
// ==/UserScript==

"use strict";
(() => {
  // src/core/crypto.ts
  function hexToBytes(hex) {
    const text = String(hex ?? "").replace(/\s+/g, "");
    if (text.length % 2 !== 0 || /[^0-9a-fA-F]/.test(text)) {
      throw new Error("Invalid hex string");
    }
    const out = new Uint8Array(text.length / 2);
    for (let i = 0; i < out.length; i += 1) {
      out[i] = parseInt(text.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
  }
  var B64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var B64_LOOKUP = (() => {
    const table = {};
    for (let i = 0; i < B64_ALPHABET.length; i += 1) table[B64_ALPHABET[i]] = i;
    table["-"] = 62;
    table["_"] = 63;
    return table;
  })();
  function base64Encode(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i];
      const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
      const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
      out += B64_ALPHABET[b0 >> 2];
      out += B64_ALPHABET[(b0 & 3) << 4 | b1 >> 4];
      out += i + 1 < bytes.length ? B64_ALPHABET[(b1 & 15) << 2 | b2 >> 6] : "=";
      out += i + 2 < bytes.length ? B64_ALPHABET[b2 & 63] : "=";
    }
    return out;
  }
  function base64UrlEncode(bytes) {
    return base64Encode(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }
  function base64UrlDecode(text) {
    const cleaned = String(text ?? "").replace(/\s+/g, "");
    let buffer = 0;
    let bits = 0;
    const out = [];
    for (const ch of cleaned) {
      if (ch === "=") break;
      const value = B64_LOOKUP[ch];
      if (value === void 0) throw new Error("Invalid base64 string");
      buffer = buffer << 6 | value;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out.push(buffer >> bits & 255);
      }
    }
    return new Uint8Array(out);
  }
  var SHA256_K = new Uint32Array([
    1116352408,
    1899447441,
    3049323471,
    3921009573,
    961987163,
    1508970993,
    2453635748,
    2870763221,
    3624381080,
    310598401,
    607225278,
    1426881987,
    1925078388,
    2162078206,
    2614888103,
    3248222580,
    3835390401,
    4022224774,
    264347078,
    604807628,
    770255983,
    1249150122,
    1555081692,
    1996064986,
    2554220882,
    2821834349,
    2952996808,
    3210313671,
    3336571891,
    3584528711,
    113926993,
    338241895,
    666307205,
    773529912,
    1294757372,
    1396182291,
    1695183700,
    1986661051,
    2177026350,
    2456956037,
    2730485921,
    2820302411,
    3259730800,
    3345764771,
    3516065817,
    3600352804,
    4094571909,
    275423344,
    430227734,
    506948616,
    659060556,
    883997877,
    958139571,
    1322822218,
    1537002063,
    1747873779,
    1955562222,
    2024104815,
    2227730452,
    2361852424,
    2428436474,
    2756734187,
    3204031479,
    3329325298
  ]);
  function rotr(value, bits) {
    return value >>> bits | value << 32 - bits;
  }
  function sha256(message) {
    const data = ArrayBuffer.isView(message) ? new Uint8Array(message.buffer, message.byteOffset, message.byteLength) : new Uint8Array(message);
    const bitLength = data.length * 8;
    const total = data.length + 9 + 63 >>> 6 << 6 >>> 0;
    const buffer = new Uint8Array(total);
    buffer.set(data);
    buffer[data.length] = 128;
    const view = new DataView(buffer.buffer);
    view.setUint32(total - 8, Math.floor(bitLength / 4294967296), false);
    view.setUint32(total - 4, bitLength >>> 0, false);
    let h0 = 1779033703;
    let h1 = 3144134277;
    let h2 = 1013904242;
    let h3 = 2773480762;
    let h4 = 1359893119;
    let h5 = 2600822924;
    let h6 = 528734635;
    let h7 = 1541459225;
    const w = new Uint32Array(64);
    for (let offset = 0; offset < total; offset += 64) {
      for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4, false);
      for (let i = 16; i < 64; i += 1) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ w[i - 15] >>> 3;
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ w[i - 2] >>> 10;
        w[i] = w[i - 16] + s0 + w[i - 7] + s1 >>> 0;
      }
      let a = h0;
      let b = h1;
      let c = h2;
      let d = h3;
      let e = h4;
      let f = h5;
      let g = h6;
      let h = h7;
      for (let i = 0; i < 64; i += 1) {
        const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = e & f ^ ~e & g;
        const temp1 = h + s1 + ch + SHA256_K[i] + w[i] >>> 0;
        const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = a & b ^ a & c ^ b & c;
        const temp2 = s0 + maj >>> 0;
        h = g;
        g = f;
        f = e;
        e = d + temp1 >>> 0;
        d = c;
        c = b;
        b = a;
        a = temp1 + temp2 >>> 0;
      }
      h0 = h0 + a >>> 0;
      h1 = h1 + b >>> 0;
      h2 = h2 + c >>> 0;
      h3 = h3 + d >>> 0;
      h4 = h4 + e >>> 0;
      h5 = h5 + f >>> 0;
      h6 = h6 + g >>> 0;
      h7 = h7 + h >>> 0;
    }
    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((value, index) => {
      outView.setUint32(index * 4, value, false);
    });
    return out;
  }
  function hmacSha256(key, message) {
    const blockSize = 64;
    let normalizedKey = ArrayBuffer.isView(key) ? new Uint8Array(key.buffer, key.byteOffset, key.byteLength) : new Uint8Array(key);
    if (normalizedKey.length > blockSize) normalizedKey = sha256(normalizedKey);
    const padded = new Uint8Array(blockSize);
    padded.set(normalizedKey);
    const innerPad = new Uint8Array(blockSize);
    const outerPad = new Uint8Array(blockSize);
    for (let i = 0; i < blockSize; i += 1) {
      innerPad[i] = padded[i] ^ 54;
      outerPad[i] = padded[i] ^ 92;
    }
    const inner = new Uint8Array(blockSize + message.length);
    inner.set(innerPad);
    inner.set(message, blockSize);
    const innerHash = sha256(inner);
    const outer = new Uint8Array(blockSize + innerHash.length);
    outer.set(outerPad);
    outer.set(innerHash, blockSize);
    return sha256(outer);
  }
  function utf8Encode(text) {
    return new TextEncoder().encode(String(text ?? ""));
  }
  var AES_SBOX = new Uint8Array([
    99,
    124,
    119,
    123,
    242,
    107,
    111,
    197,
    48,
    1,
    103,
    43,
    254,
    215,
    171,
    118,
    202,
    130,
    201,
    125,
    250,
    89,
    71,
    240,
    173,
    212,
    162,
    175,
    156,
    164,
    114,
    192,
    183,
    253,
    147,
    38,
    54,
    63,
    247,
    204,
    52,
    165,
    229,
    241,
    113,
    216,
    49,
    21,
    4,
    199,
    35,
    195,
    24,
    150,
    5,
    154,
    7,
    18,
    128,
    226,
    235,
    39,
    178,
    117,
    9,
    131,
    44,
    26,
    27,
    110,
    90,
    160,
    82,
    59,
    214,
    179,
    41,
    227,
    47,
    132,
    83,
    209,
    0,
    237,
    32,
    252,
    177,
    91,
    106,
    203,
    190,
    57,
    74,
    76,
    88,
    207,
    208,
    239,
    170,
    251,
    67,
    77,
    51,
    133,
    69,
    249,
    2,
    127,
    80,
    60,
    159,
    168,
    81,
    163,
    64,
    143,
    146,
    157,
    56,
    245,
    188,
    182,
    218,
    33,
    16,
    255,
    243,
    210,
    205,
    12,
    19,
    236,
    95,
    151,
    68,
    23,
    196,
    167,
    126,
    61,
    100,
    93,
    25,
    115,
    96,
    129,
    79,
    220,
    34,
    42,
    144,
    136,
    70,
    238,
    184,
    20,
    222,
    94,
    11,
    219,
    224,
    50,
    58,
    10,
    73,
    6,
    36,
    92,
    194,
    211,
    172,
    98,
    145,
    149,
    228,
    121,
    231,
    200,
    55,
    109,
    141,
    213,
    78,
    169,
    108,
    86,
    244,
    234,
    101,
    122,
    174,
    8,
    186,
    120,
    37,
    46,
    28,
    166,
    180,
    198,
    232,
    221,
    116,
    31,
    75,
    189,
    139,
    138,
    112,
    62,
    181,
    102,
    72,
    3,
    246,
    14,
    97,
    53,
    87,
    185,
    134,
    193,
    29,
    158,
    225,
    248,
    152,
    17,
    105,
    217,
    142,
    148,
    155,
    30,
    135,
    233,
    206,
    85,
    40,
    223,
    140,
    161,
    137,
    13,
    191,
    230,
    66,
    104,
    65,
    153,
    45,
    15,
    176,
    84,
    187,
    22
  ]);
  var AES_INV_SBOX = (() => {
    const table = new Uint8Array(256);
    for (let i = 0; i < 256; i += 1) table[AES_SBOX[i]] = i;
    return table;
  })();
  function xtime(value) {
    return (value << 1 ^ (value & 128 ? 27 : 0)) & 255;
  }
  function gmul(a, b) {
    let left = a;
    let right = b;
    let result = 0;
    while (right > 0) {
      if (right & 1) result ^= left;
      left = xtime(left);
      right >>= 1;
    }
    return result & 255;
  }
  function expandAes128Key(key) {
    if (key.length !== 16) {
      throw new Error(`AES-128 key must be 16 bytes, got ${key.length}`);
    }
    const rounds = 10;
    const expanded = new Uint8Array(16 * (rounds + 1));
    expanded.set(key);
    let rcon = 1;
    for (let round = 1; round <= rounds; round += 1) {
      const offset = round * 16;
      let t0 = expanded[offset - 4];
      let t1 = expanded[offset - 3];
      let t2 = expanded[offset - 2];
      let t3 = expanded[offset - 1];
      const first5 = t0;
      t0 = AES_SBOX[t1] ^ rcon;
      t1 = AES_SBOX[t2];
      t2 = AES_SBOX[t3];
      t3 = AES_SBOX[first5];
      rcon = xtime(rcon);
      expanded[offset] = expanded[offset - 16] ^ t0;
      expanded[offset + 1] = expanded[offset - 15] ^ t1;
      expanded[offset + 2] = expanded[offset - 14] ^ t2;
      expanded[offset + 3] = expanded[offset - 13] ^ t3;
      for (let i = 4; i < 16; i += 1) {
        expanded[offset + i] = expanded[offset + i - 16] ^ expanded[offset + i - 4];
      }
    }
    return expanded;
  }
  function addRoundKey(state, roundKeys, round) {
    const offset = round * 16;
    for (let i = 0; i < 16; i += 1) state[i] ^= roundKeys[offset + i];
  }
  function subBytes(state) {
    for (let i = 0; i < 16; i += 1) state[i] = AES_SBOX[state[i]];
  }
  function invSubBytes(state) {
    for (let i = 0; i < 16; i += 1) state[i] = AES_INV_SBOX[state[i]];
  }
  function shiftRows(state) {
    for (let row = 1; row < 4; row += 1) {
      const values = [0, 0, 0, 0];
      for (let col = 0; col < 4; col += 1) values[col] = state[row + 4 * col];
      for (let col = 0; col < 4; col += 1) state[row + 4 * col] = values[(col + row) % 4];
    }
  }
  function invShiftRows(state) {
    for (let row = 1; row < 4; row += 1) {
      const values = [0, 0, 0, 0];
      for (let col = 0; col < 4; col += 1) values[col] = state[row + 4 * col];
      for (let col = 0; col < 4; col += 1) {
        state[row + 4 * ((col + row) % 4)] = values[col];
      }
    }
  }
  function mixColumns(state) {
    for (let col = 0; col < 4; col += 1) {
      const i = 4 * col;
      const a0 = state[i];
      const a1 = state[i + 1];
      const a2 = state[i + 2];
      const a3 = state[i + 3];
      state[i] = gmul(a0, 2) ^ gmul(a1, 3) ^ a2 ^ a3;
      state[i + 1] = a0 ^ gmul(a1, 2) ^ gmul(a2, 3) ^ a3;
      state[i + 2] = a0 ^ a1 ^ gmul(a2, 2) ^ gmul(a3, 3);
      state[i + 3] = gmul(a0, 3) ^ a1 ^ a2 ^ gmul(a3, 2);
    }
  }
  function invMixColumns(state) {
    for (let col = 0; col < 4; col += 1) {
      const i = 4 * col;
      const a0 = state[i];
      const a1 = state[i + 1];
      const a2 = state[i + 2];
      const a3 = state[i + 3];
      state[i] = gmul(a0, 14) ^ gmul(a1, 11) ^ gmul(a2, 13) ^ gmul(a3, 9);
      state[i + 1] = gmul(a0, 9) ^ gmul(a1, 14) ^ gmul(a2, 11) ^ gmul(a3, 13);
      state[i + 2] = gmul(a0, 13) ^ gmul(a1, 9) ^ gmul(a2, 14) ^ gmul(a3, 11);
      state[i + 3] = gmul(a0, 11) ^ gmul(a1, 13) ^ gmul(a2, 9) ^ gmul(a3, 14);
    }
  }
  function encryptBlock(block, roundKeys) {
    const state = new Uint8Array(block);
    addRoundKey(state, roundKeys, 0);
    for (let round = 1; round <= 10; round += 1) {
      subBytes(state);
      shiftRows(state);
      if (round !== 10) mixColumns(state);
      addRoundKey(state, roundKeys, round);
    }
    return state;
  }
  function decryptBlock(block, roundKeys) {
    const state = new Uint8Array(block);
    addRoundKey(state, roundKeys, 10);
    for (let round = 9; round >= 0; round -= 1) {
      invShiftRows(state);
      invSubBytes(state);
      addRoundKey(state, roundKeys, round);
      if (round !== 0) invMixColumns(state);
    }
    return state;
  }
  function assertBlockInput(ciphertext, key) {
    if (!ArrayBuffer.isView(key) || key.byteLength !== 16) {
      throw new Error(`AES-128 key must be 16 bytes, got ${key?.byteLength ?? key?.length ?? 0}`);
    }
    if (!ArrayBuffer.isView(ciphertext) || ciphertext.byteLength === 0 || ciphertext.byteLength % 16 !== 0) {
      throw new Error("AES-128-ECB data length must be a positive multiple of 16 bytes");
    }
  }
  function aes128EcbEncrypt(plaintext, key) {
    assertBlockInput(plaintext, key);
    const roundKeys = expandAes128Key(key);
    const out = new Uint8Array(plaintext.length);
    for (let offset = 0; offset < plaintext.length; offset += 16) {
      out.set(encryptBlock(plaintext.subarray(offset, offset + 16), roundKeys), offset);
    }
    return out;
  }
  function aes128EcbDecrypt(ciphertext, key) {
    assertBlockInput(ciphertext, key);
    const roundKeys = expandAes128Key(key);
    const out = new Uint8Array(ciphertext.length);
    for (let offset = 0; offset < ciphertext.length; offset += 16) {
      out.set(decryptBlock(ciphertext.subarray(offset, offset + 16), roundKeys), offset);
    }
    return out;
  }

  // src/core/gm.ts
  var GmHttpError = class extends Error {
    status;
    body;
    constructor(status, body, message) {
      super(message ?? `HTTP ${status}: ${body.slice(0, 300)}`);
      this.name = "GmHttpError";
      this.status = status;
      this.body = body;
    }
  };
  function hasGm() {
    return typeof GM_xmlhttpRequest === "function";
  }
  function hasGmStorage() {
    return typeof GM_getValue === "function" && typeof GM_setValue === "function" && typeof GM_deleteValue === "function";
  }
  var memoryStore = /* @__PURE__ */ new Map();
  function memoryGet(key, fallback) {
    return memoryStore.has(key) ? memoryStore.get(key) : fallback;
  }
  function cloneForStorage(value) {
    if (value === void 0) return void 0;
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return value;
    }
  }
  var defaultAdapter = {
    getValue(key, fallback) {
      if (hasGmStorage()) {
        try {
          return GM_getValue(key, fallback);
        } catch {
          return fallback;
        }
      }
      return memoryGet(key, fallback);
    },
    setValue(key, value) {
      if (hasGmStorage()) {
        GM_setValue(key, value);
        return;
      }
      memoryStore.set(key, cloneForStorage(value));
    },
    deleteValue(key) {
      if (hasGmStorage()) {
        GM_deleteValue(key);
        return;
      }
      memoryStore.delete(key);
    },
    listValues() {
      if (hasGmStorage()) {
        try {
          return GM_listValues() ?? [];
        } catch {
          return [];
        }
      }
      return [...memoryStore.keys()];
    },
    registerMenuCommand(name, callback) {
      if (typeof GM_registerMenuCommand === "function") {
        try {
          return GM_registerMenuCommand(name, callback);
        } catch {
          return void 0;
        }
      }
      return void 0;
    },
    request(details) {
      if (hasGm()) return GM_xmlhttpRequest(details);
      return fetchFallback(details);
    },
    pageWindow() {
      if (typeof unsafeWindow !== "undefined" && unsafeWindow) return unsafeWindow;
      if (typeof window !== "undefined") return window;
      return null;
    }
  };
  var activeAdapter = null;
  function getGmAdapter() {
    return activeAdapter ?? defaultAdapter;
  }
  function gmGetValue(key, fallback) {
    try {
      return getGmAdapter().getValue(key, fallback);
    } catch {
      return fallback;
    }
  }
  function gmSetValue(key, value) {
    getGmAdapter().setValue(key, value);
  }
  function gmDeleteValue(key) {
    getGmAdapter().deleteValue(key);
  }
  function gmRegisterMenuCommand(name, callback) {
    try {
      return getGmAdapter().registerMenuCommand(name, callback);
    } catch {
      return void 0;
    }
  }
  function getPageWindow() {
    try {
      return getGmAdapter().pageWindow();
    } catch {
      return typeof window !== "undefined" ? window : null;
    }
  }
  function gmRequest(details) {
    return getGmAdapter().request(details);
  }
  function gmRequestPromise(details) {
    return new Promise((resolve, reject) => {
      try {
        gmRequest({
          ...details,
          onload: (response) => {
            const raw = response.response;
            const text = typeof response.responseText === "string" ? response.responseText : typeof raw === "string" ? raw : raw === void 0 || raw === null ? "" : safeStringify(raw);
            resolve({
              status: Number(response.status) || 0,
              statusText: response.statusText ?? "",
              text,
              response: raw,
              finalUrl: response.finalUrl,
              headers: response.responseHeaders
            });
          },
          onerror: (response) => {
            const detail = (response && typeof response === "object" && "error" in response ? String(response.error ?? "") : "") || "network error";
            reject(new Error(`GM request failed: ${detail}`));
          },
          ontimeout: () => reject(new Error("GM request timeout")),
          onabort: () => reject(new Error("GM request aborted"))
        });
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }
  async function gmRequestArrayBuffer(url, options = {}) {
    const response = await gmRequestPromise({
      method: "GET",
      url,
      headers: options.headers,
      timeout: options.timeout,
      responseType: "arraybuffer"
    });
    if (response.status < 200 || response.status >= 300) {
      throw new GmHttpError(response.status, response.text);
    }
    const raw = response.response;
    if (ArrayBuffer.isView(raw)) {
      return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    }
    if (raw && Object.prototype.toString.call(raw) === "[object ArrayBuffer]") {
      return raw;
    }
    if (typeof raw === "string") return new TextEncoder().encode(raw).buffer;
    throw new Error("GM response is not binary");
  }
  function safeStringify(value) {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  function fetchFallback(details) {
    const controller = new AbortController();
    let timer = null;
    if (details.timeout && details.timeout > 0) {
      timer = setTimeout(() => controller.abort(), details.timeout);
    }
    const method = (details.method ?? "GET").toUpperCase();
    const init2 = {
      method,
      headers: details.headers,
      body: method === "GET" || method === "HEAD" ? void 0 : details.data,
      signal: controller.signal
    };
    void (async () => {
      try {
        const response = await fetch(details.url, init2);
        const responseType = details.responseType ?? "text";
        let payload;
        let text = "";
        if (responseType === "arraybuffer") {
          payload = await response.arrayBuffer();
          text = "";
        } else if (responseType === "blob") {
          payload = await response.blob();
          text = "";
        } else {
          text = await response.text();
          payload = text;
        }
        const result = {
          status: response.status,
          statusText: response.statusText,
          readyState: 4,
          finalUrl: response.url,
          response: payload,
          responseText: text
        };
        details.onload?.(result);
      } catch (error) {
        if (controller.signal.aborted) {
          details.ontimeout?.({ status: 0, statusText: "timeout", readyState: 4 });
        } else {
          details.onerror?.({
            status: 0,
            statusText: "error",
            readyState: 4,
            error: error instanceof Error ? error.message : String(error)
          });
        }
      } finally {
        if (timer !== null) clearTimeout(timer);
      }
    })();
    return {
      abort() {
        if (timer !== null) clearTimeout(timer);
        controller.abort();
      }
    };
  }

  // src/api/token.ts
  var HEX32_PATTERN = /^[0-9a-fA-F]{32}$/;
  var PLACEHOLDER_OPEN_ID = "0".repeat(32);
  var COOKIE_NAME = "jwt";
  var LEGACY_STORAGE_KEY = "__token";
  var PORTAL_STORAGE_KEY = "PORTAL_STATE_PERSISTENT";
  var LEGACY_KEYS = ["rt", "jwt", "rtExpire", "jwtExpire"];
  function isPlainObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }
  function safeUnquote(text) {
    try {
      return decodeURIComponent(text);
    } catch {
      return text;
    }
  }
  function readStorageJson(storage, key) {
    if (!storage) return null;
    try {
      const raw = storage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return isPlainObject(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  function writeStorageJson(storage, key, value) {
    if (!storage) return;
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch {
    }
  }
  function storageOf(win) {
    try {
      return win?.localStorage ?? null;
    } catch {
      return null;
    }
  }
  function parseAuthToken(raw) {
    let parsed = isPlainObject(raw) ? raw : null;
    let token = parsed !== null ? "" : String(raw ?? "").trim();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (parsed !== null || !token) break;
      let decoded;
      try {
        decoded = JSON.parse(token);
      } catch {
        if (token.length >= 2 && token[0] === token[token.length - 1] && ['"', "'"].includes(token[0])) {
          token = token.slice(1, -1).trim();
          continue;
        }
        break;
      }
      if (typeof decoded === "string") {
        token = decoded.trim();
      } else if (isPlainObject(decoded)) {
        parsed = decoded;
      } else {
        break;
      }
    }
    if (parsed !== null) {
      const tokenInfo = isPlainObject(parsed.tokenInfo) ? parsed.tokenInfo : {};
      let jwt = parsed.jwt || parsed.Authorization;
      if (!jwt && tokenInfo.jwt) jwt = tokenInfo.jwt;
      if (typeof jwt === "string" && jwt.toLowerCase().startsWith("bearer ")) {
        jwt = jwt.slice(7).trim();
      }
      if (typeof jwt !== "string" || jwt.split(".").length !== 3) {
        return [null, null];
      }
      const hasLegacyShape = LEGACY_KEYS.every((key) => key in parsed);
      return [hasLegacyShape ? JSON.stringify(parsed) : null, jwt];
    }
    if (token.toLowerCase().startsWith("bearer ")) token = token.slice(7).trim();
    if (token.split(".").length === 3 && token.split(".").every(Boolean)) {
      return [null, token];
    }
    return [null, null];
  }
  function portalJwt(portal) {
    if (!portal) return "";
    const authorization = portal.Authorization;
    if (typeof authorization === "string" && authorization) return authorization;
    const tokenInfo = isPlainObject(portal.tokenInfo) ? portal.tokenInfo : {};
    const jwt = tokenInfo.jwt;
    return typeof jwt === "string" ? jwt : "";
  }
  function legacyJwt(legacy) {
    if (!legacy) return "";
    return typeof legacy.jwt === "string" ? legacy.jwt : "";
  }
  function readCookieValue(win, name) {
    try {
      const cookie = win?.document?.cookie ?? "";
      for (const part of cookie.split(";")) {
        const index = part.indexOf("=");
        if (index < 0) continue;
        if (part.slice(0, index).trim() !== name) continue;
        let value = part.slice(index + 1).trim();
        value = safeUnquote(value);
        if (value.length >= 2 && value[0] === value[value.length - 1] && ['"', "'"].includes(value[0])) {
          value = value.slice(1, -1);
        }
        return value;
      }
    } catch {
      return "";
    }
    return "";
  }
  function readLiveToken(win) {
    const target = win === void 0 ? getPageWindow() : win;
    const storage = storageOf(target);
    const legacy = readStorageJson(storage, LEGACY_STORAGE_KEY);
    const portal = readStorageJson(storage, PORTAL_STORAGE_KEY);
    return legacyJwt(legacy) || portalJwt(portal) || readCookieValue(target, COOKIE_NAME);
  }
  function syncAuthState(win, configToken) {
    const target = win === void 0 ? getPageWindow() : win;
    const storage = storageOf(target);
    const [configuredLegacy, configuredJwt] = parseAuthToken(configToken);
    let legacy = readStorageJson(storage, LEGACY_STORAGE_KEY);
    const portal = readStorageJson(storage, PORTAL_STORAGE_KEY) ?? {};
    const cookieJwt = readCookieValue(target, COOKIE_NAME);
    const liveJwt = legacyJwt(legacy);
    const savedPortalJwt = portalJwt(portal);
    const existingJwt = liveJwt || savedPortalJwt || cookieJwt || "";
    let jwt = existingJwt || configuredJwt || "";
    let source = liveJwt ? "legacy" : savedPortalJwt ? "portal" : cookieJwt ? "cookie" : configuredJwt ? "configured" : "none";
    if (!existingJwt && configuredLegacy) {
      try {
        const parsed = JSON.parse(configuredLegacy);
        if (isPlainObject(parsed)) {
          legacy = parsed;
          if (typeof parsed.jwt === "string") jwt = parsed.jwt || jwt;
          source = "configured-legacy";
          writeStorageJson(storage, LEGACY_STORAGE_KEY, parsed);
        }
      } catch {
      }
    }
    if (jwt) {
      if (!savedPortalJwt) {
        const tokenInfo = isPlainObject(portal.tokenInfo) ? { ...portal.tokenInfo } : {};
        portal.Authorization = jwt;
        tokenInfo.jwt = jwt;
        portal.tokenInfo = tokenInfo;
        writeStorageJson(storage, PORTAL_STORAGE_KEY, portal);
      }
      if (!cookieJwt) {
        try {
          if (target?.document) {
            target.document.cookie = `${COOKIE_NAME}=${jwt}; domain=.unipus.cn; path=/; Secure; SameSite=None`;
          }
        } catch {
        }
      }
    }
    return {
      jwt,
      source,
      hasLegacy: Boolean(legacy && typeof legacy.jwt === "string" && legacy.jwt),
      hasPortal: Boolean(portal.Authorization || isPlainObject(portal.tokenInfo) && portal.tokenInfo.jwt)
    };
  }
  function decodeJwtPayload(token) {
    const parts = String(token ?? "").split(".");
    if (parts.length < 2 || !parts[1]) return null;
    try {
      const bytes = base64UrlDecode(parts[1]);
      const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      const parsed = JSON.parse(text);
      return isPlainObject(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }
  function openIdFromToken(token) {
    let text = safeUnquote(String(token ?? "").trim());
    if (text.toLowerCase().startsWith("bearer ")) text = text.slice(7).trim();
    const parts = text.split(".");
    if (parts.length < 2) return null;
    const claims = decodeJwtPayload(text);
    if (!claims) return null;
    for (const key of ["openId", "open_id", "openid", "openID"]) {
      const value = claims[key];
      if (isValidOpenId(value)) return String(value).trim();
    }
    return null;
  }
  function readOpenIdFromCookie(doc) {
    const cookie = doc !== void 0 ? String(doc?.cookie ?? "") : String(typeof document !== "undefined" ? document.cookie : "");
    if (!cookie) return null;
    for (const part of cookie.split(";")) {
      const index = part.indexOf("=");
      if (index < 0) continue;
      if (part.slice(0, index).trim() !== COOKIE_NAME) continue;
      const value = safeUnquote(part.slice(index + 1).trim());
      return openIdFromToken(value);
    }
    return null;
  }
  function isValidOpenId(value) {
    return typeof value === "string" && HEX32_PATTERN.test(value.trim());
  }
  function normalizeOpenId(value) {
    const text = String(value ?? "").trim();
    return isValidOpenId(text) ? text : PLACEHOLDER_OPEN_ID;
  }
  function maskOpenId(value) {
    const text = String(value ?? "");
    if (!text) return "(空)";
    return text.length > 4 ? `${text.slice(0, 4)}…` : "…";
  }

  // src/core/py.ts
  var HEX = "0123456789abcdef";
  function isAlwaysSafeAscii(code) {
    return code >= 48 && code <= 57 || code >= 65 && code <= 90 || code >= 97 && code <= 122 || code === 95 || // _
    code === 46 || // .
    code === 45 || // -
    code === 126;
  }
  function quoteWithSafe(input, safe) {
    const text = String(input ?? "");
    const safeAscii = /* @__PURE__ */ new Set();
    for (const ch of safe) {
      const code = ch.codePointAt(0);
      if (code !== void 0 && code < 128) safeAscii.add(code);
    }
    const bytes = new TextEncoder().encode(text);
    let out = "";
    for (const byte of bytes) {
      if (byte < 128 && (isAlwaysSafeAscii(byte) || safeAscii.has(byte))) {
        out += String.fromCharCode(byte);
      } else {
        out += `%${HEX[byte >> 4 & 15].toUpperCase()}${HEX[byte & 15].toUpperCase()}`;
      }
    }
    return out;
  }
  function truncInt(value) {
    return value < 0 ? Math.ceil(value) : Math.floor(value);
  }
  function clamp(value, min, max) {
    if (!Number.isFinite(value)) return min;
    if (value < min) return min;
    if (value > max) return max;
    return value;
  }
  function decimalFraction(absValue, count) {
    const text = absValue.toFixed(count);
    const dot = text.indexOf(".");
    return dot < 0 ? "" : text.slice(dot + 1);
  }
  function pythonRound(value, digits = 0) {
    const num = Number(value);
    if (!Number.isFinite(num)) return num;
    const places = Number.isFinite(digits) ? Math.trunc(digits) : 0;
    if (places < 0) {
      const factor2 = Math.pow(10, -places);
      const rounded2 = pythonRound(num / factor2, 0) * factor2;
      return Object.is(rounded2, -0) ? 0 : rounded2;
    }
    if (num === 0) return 0;
    const sign = num < 0 ? -1 : 1;
    const abs = Math.abs(num);
    const factor = Math.pow(10, places);
    const scaled = abs * factor;
    if (!Number.isFinite(scaled)) return num;
    const floor = Math.floor(scaled);
    const diff = scaled - floor;
    let rounded;
    if (diff === 0.5) {
      const fraction = decimalFraction(abs, places + 25);
      const digit = fraction.charAt(places);
      const rest = fraction.slice(places + 1);
      if (digit === "5" && /^0*$/.test(rest)) {
        rounded = floor % 2 === 0 ? floor : floor + 1;
      } else if (digit > "5" || digit === "5" && /[1-9]/.test(rest)) {
        rounded = floor + 1;
      } else {
        rounded = floor;
      }
    } else if (diff > 0.5) {
      rounded = floor + 1;
    } else {
      rounded = floor;
    }
    const result = sign * rounded / factor;
    return Object.is(result, -0) ? 0 : result;
  }
  function formatG(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return String(num);
    if (Number.isInteger(num)) return String(num);
    const rounded = Number(num.toPrecision(6));
    if (Number.isInteger(rounded)) return String(rounded);
    return String(rounded);
  }
  function truthy(value, defaultValue = true) {
    if (value === null || value === void 0) return defaultValue;
    if (typeof value === "boolean") return value;
    if (typeof value === "number") return value !== 0;
    if (typeof value === "bigint") return value !== BigInt(0);
    const text = String(value).trim().toLowerCase();
    if (text === "" || text === "none" || text === "null") return defaultValue;
    return !["0", "false", "no", "off", "disabled", "disable"].includes(text);
  }
  function collapseSpaces(text) {
    return String(text ?? "").replace(/\s+/g, " ").trim();
  }
  var URL_IN_TEXT_RE = /[a-z][a-z0-9+.-]*:\/\/[^\s'"<>()]+/gi;
  var JWT_IN_TEXT_RE = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;
  function redactErrorText(text, secrets = []) {
    let raw = String(text ?? "");
    for (const secret of secrets) {
      const value = String(secret ?? "");
      if (value.length >= 6) {
        raw = raw.split(value).join("<redacted>");
      }
    }
    raw = raw.replace(URL_IN_TEXT_RE, (match) => {
      try {
        const parsed = new URL(match);
        const scheme = parsed.protocol.replace(/:$/, "") || "https";
        const host = parsed.hostname || "<host>";
        let path = parsed.pathname || "";
        if (path.length > 64) path = `${path.slice(0, 61)}...`;
        const query = parsed.search ? "?<redacted>" : "";
        return `${scheme}://${host}${path}${query}`;
      } catch {
        return "<redacted-url>";
      }
    });
    raw = raw.replace(JWT_IN_TEXT_RE, "<redacted-jwt>");
    return raw;
  }
  function abortReason(signal) {
    const reason = signal.reason;
    if (reason !== void 0) return reason;
    try {
      return new DOMException("Aborted", "AbortError");
    } catch {
      return new Error("Aborted");
    }
  }
  function sleep(ms, signal) {
    const delay = Math.max(0, Number(ms) || 0);
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(abortReason(signal));
        return;
      }
      let timer = null;
      const cleanup = () => {
        if (timer !== null) clearTimeout(timer);
        timer = null;
        signal?.removeEventListener("abort", onAbort);
      };
      const onAbort = () => {
        cleanup();
        reject(abortReason(signal));
      };
      timer = setTimeout(() => {
        cleanup();
        resolve();
      }, delay);
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
  function md5Hex(input) {
    const bytes = new TextEncoder().encode(String(input ?? ""));
    return bytesToHexLocal(md5Bytes(bytes));
  }
  function bytesToHexLocal(bytes) {
    let out = "";
    for (const byte of bytes) out += byte.toString(16).padStart(2, "0");
    return out;
  }
  var MD5_SHIFTS = [
    7,
    12,
    17,
    22,
    7,
    12,
    17,
    22,
    7,
    12,
    17,
    22,
    7,
    12,
    17,
    22,
    5,
    9,
    14,
    20,
    5,
    9,
    14,
    20,
    5,
    9,
    14,
    20,
    5,
    9,
    14,
    20,
    4,
    11,
    16,
    23,
    4,
    11,
    16,
    23,
    4,
    11,
    16,
    23,
    4,
    11,
    16,
    23,
    6,
    10,
    15,
    21,
    6,
    10,
    15,
    21,
    6,
    10,
    15,
    21,
    6,
    10,
    15,
    21
  ];
  var MD5_K = (() => {
    const table = new Uint32Array(64);
    for (let i = 0; i < 64; i += 1) {
      table[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
    }
    return table;
  })();
  function md5Bytes(input) {
    const bitLength = input.length * 8;
    const total = ((input.length + 8 >>> 6) + 1) * 64;
    const buffer = new Uint8Array(total);
    buffer.set(input);
    buffer[input.length] = 128;
    const view = new DataView(buffer.buffer);
    view.setUint32(total - 8, bitLength >>> 0, true);
    view.setUint32(total - 4, Math.floor(bitLength / 4294967296), true);
    let a0 = 1732584193;
    let b0 = 4023233417;
    let c0 = 2562383102;
    let d0 = 271733878;
    const words = new Uint32Array(16);
    for (let offset = 0; offset < total; offset += 64) {
      for (let i = 0; i < 16; i += 1) words[i] = view.getUint32(offset + i * 4, true);
      let a = a0;
      let b = b0;
      let c = c0;
      let d = d0;
      for (let i = 0; i < 64; i += 1) {
        let f;
        let g;
        if (i < 16) {
          f = b & c | ~b & d;
          g = i;
        } else if (i < 32) {
          f = d & b | ~d & c;
          g = (5 * i + 1) % 16;
        } else if (i < 48) {
          f = b ^ c ^ d;
          g = (3 * i + 5) % 16;
        } else {
          f = c ^ (b | ~d);
          g = 7 * i % 16;
        }
        const sum = a + f + MD5_K[i] + words[g] >>> 0;
        const rotated = (sum << MD5_SHIFTS[i] | sum >>> 32 - MD5_SHIFTS[i]) >>> 0;
        a = d;
        d = c;
        c = b;
        b = b + rotated >>> 0;
      }
      a0 = a0 + a >>> 0;
      b0 = b0 + b >>> 0;
      c0 = c0 + c >>> 0;
      d0 = d0 + d >>> 0;
    }
    const digest = new Uint8Array(16);
    const out = new DataView(digest.buffer);
    out.setUint32(0, a0, true);
    out.setUint32(4, b0, true);
    out.setUint32(8, c0, true);
    out.setUint32(12, d0, true);
    return digest;
  }

  // src/browser/domUtils.ts
  function resolveWindow(win) {
    if (win) return win;
    return typeof window !== "undefined" ? window : null;
  }
  function resolveDocument(doc, win) {
    if (doc) return doc;
    const resolved = resolveWindow(win);
    return resolved ? resolved.document : null;
  }
  function elementText(el) {
    if (!el) return "";
    const inner = el.innerText;
    if (typeof inner === "string") return inner;
    return el.textContent ?? "";
  }
  function cleanText(text) {
    return String(text ?? "").replace(/\s+/g, " ").trim();
  }
  var layoutSupportCache = /* @__PURE__ */ new WeakMap();
  function isLayoutAvailable(win) {
    const resolved = resolveWindow(win);
    if (!resolved) return false;
    if (layoutSupportCache.get(resolved) === true) return true;
    let width = NaN;
    try {
      width = Number(resolved.innerWidth);
    } catch {
      width = NaN;
    }
    if (Number.isFinite(width) && width === 0) return false;
    let supported = false;
    try {
      const doc = resolved.document;
      const probe = doc.createElement("div");
      probe.style.cssText = "position:absolute;left:0;top:0;width:10px;height:10px;visibility:hidden;";
      (doc.body ?? doc.documentElement).appendChild(probe);
      supported = probe.getBoundingClientRect().width > 0;
      probe.remove();
    } catch {
      supported = false;
    }
    if (supported) layoutSupportCache.set(resolved, true);
    return supported;
  }
  function styleOf(el, win) {
    try {
      if (win && typeof win.getComputedStyle === "function") {
        return win.getComputedStyle(el);
      }
      return el.ownerDocument?.defaultView?.getComputedStyle(el) ?? null;
    } catch {
      return null;
    }
  }
  function isReallyVisible(el, win) {
    if (!el) return false;
    if (!el.isConnected) return false;
    const html = el;
    if (html.hidden === true || el.hasAttribute("hidden")) return false;
    const resolved = resolveWindow(win ?? el.ownerDocument?.defaultView);
    let node = el;
    let depth = 0;
    while (node && depth <= 3) {
      const style = styleOf(node, resolved);
      if (style) {
        const display = String(style.display ?? "");
        const visibility = String(style.visibility ?? "");
        if (display === "none") return false;
        if (visibility === "hidden" || visibility === "collapse") return false;
      }
      node = node.parentElement;
      depth += 1;
    }
    if (resolved && isLayoutAvailable(resolved)) {
      try {
        return el.getClientRects().length > 0;
      } catch {
        return false;
      }
    }
    return true;
  }
  function geometry(el) {
    try {
      const rect = el.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2
      };
    } catch {
      return { x: 0, y: 0 };
    }
  }
  function dispatchMouse(target, win, type, point) {
    const Ctor = win && typeof win.MouseEvent === "function" ? win.MouseEvent : typeof MouseEvent === "function" ? MouseEvent : null;
    let event;
    try {
      if (!Ctor) throw new Error("no MouseEvent");
      event = new Ctor(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: win,
        clientX: point.x,
        clientY: point.y,
        button: 0,
        buttons: type.endsWith("down") ? 1 : 0
      });
    } catch {
      const doc = target.ownerDocument ?? (win ? win.document : null);
      const DocCtor = doc?.defaultView?.Event ?? (typeof Event === "function" ? Event : null);
      if (!DocCtor) return false;
      event = new DocCtor(type, { bubbles: true, cancelable: true });
    }
    try {
      target.dispatchEvent(event);
      return true;
    } catch {
      return false;
    }
  }
  function safeClick(el, win) {
    if (!el) return false;
    const resolved = resolveWindow(win ?? el.ownerDocument?.defaultView);
    try {
      el.scrollIntoView?.({ block: "center", inline: "center" });
    } catch {
    }
    const point = geometry(el);
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup"]) {
      dispatchMouse(el, resolved, type, point);
    }
    try {
      el.click?.();
      return true;
    } catch {
      return false;
    }
  }
  function jsMouseClick(el, win) {
    if (!el) return false;
    const resolved = resolveWindow(win ?? el.ownerDocument?.defaultView);
    const point = geometry(el);
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
      dispatchMouse(el, resolved, type, point);
    }
    return true;
  }
  function fireEvent(el, win, type, init2 = {}) {
    const view = win ?? el.ownerDocument?.defaultView ?? null;
    try {
      const Ctor = view && typeof view.Event === "function" ? view.Event : typeof Event === "function" ? Event : null;
      if (!Ctor) return false;
      el.dispatchEvent(new Ctor(type, { bubbles: true, cancelable: true, ...init2 }));
      return true;
    } catch {
      return false;
    }
  }
  function fireInputEvent(el, win, value) {
    const view = win ?? el.ownerDocument?.defaultView ?? null;
    try {
      const Ctor = view && typeof view.InputEvent === "function" ? view.InputEvent : typeof InputEvent === "function" ? InputEvent : null;
      if (!Ctor) return fireEvent(el, win, "input");
      el.dispatchEvent(
        new Ctor("input", {
          bubbles: true,
          cancelable: true,
          inputType: value ? "insertText" : "deleteContentBackward",
          data: value || null
        })
      );
      return true;
    } catch {
      return fireEvent(el, win, "input");
    }
  }
  function setReactInputValue(el, value, win) {
    if (!el) return "";
    const resolved = resolveWindow(win ?? el.ownerDocument?.defaultView);
    const next = String(value ?? "");
    try {
      el.focus?.({ preventScroll: true });
    } catch {
      try {
        el.focus?.();
      } catch {
      }
    }
    const prev = el.value;
    let proto = Object.getPrototypeOf(el);
    let desc;
    for (let depth = 0; proto && depth < 4; depth += 1) {
      desc = Object.getOwnPropertyDescriptor(proto, "value");
      if (desc) break;
      proto = Object.getPrototypeOf(proto);
    }
    try {
      if (desc && typeof desc.set === "function") {
        desc.set.call(el, next);
      } else {
        el.value = next;
      }
    } catch {
      try {
        el.value = next;
      } catch {
      }
    }
    const tracker = el._valueTracker;
    if (tracker && typeof tracker.setValue === "function") {
      try {
        tracker.setValue(prev === next ? next ? "" : " " : prev);
      } catch {
      }
    }
    fireInputEvent(el, resolved, next);
    fireEvent(el, resolved, "compositionend");
    fireEvent(el, resolved, "change");
    fireEvent(el, resolved, "blur");
    return el.value;
  }
  function fillTextInputVerified(el, value, win, retries = 3) {
    if (!el) return false;
    const expected = String(value ?? "").trim();
    const attempts = Math.max(1, Math.trunc(retries));
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const written = setReactInputValue(el, value, win);
      if (written.trim() === expected) return true;
    }
    return el.value.trim() === expected;
  }
  async function simulateDrag(source, target, opts = {}) {
    if (!source || !target) return false;
    const resolved = resolveWindow(opts.win ?? source.ownerDocument?.defaultView);
    const from = opts.from ?? geometry(source);
    const to = opts.to ?? geometry(target);
    const steps = Math.max(1, Math.trunc(opts.steps ?? 8));
    const usePointer = opts.usePointer !== false;
    const delay = Math.max(0, Math.trunc(opts.delayMs ?? 0));
    const doc = source.ownerDocument ?? resolved?.document ?? null;
    const send = (node, type, point) => {
      if (usePointer) dispatchMouse(node, resolved, `pointer${type}`, point);
      dispatchMouse(node, resolved, `mouse${type}`, point);
    };
    send(source, "down", from);
    for (let step = 1; step <= steps; step += 1) {
      if (opts.signal?.aborted) return false;
      const ratio = step / steps;
      const point = {
        x: from.x + (to.x - from.x) * ratio,
        y: from.y + (to.y - from.y) * ratio
      };
      if (doc) {
        if (usePointer) dispatchMouse(doc, resolved, "pointermove", point);
        dispatchMouse(doc, resolved, "mousemove", point);
      }
      if (delay > 0) {
        try {
          await sleep(delay, opts.signal);
        } catch {
          return false;
        }
      }
    }
    send(target, "up", to);
    dispatchMouse(target, resolved, "click", to);
    return true;
  }
  function latin1Bytes(text) {
    const out = [];
    for (let index = 0; index < text.length; index += 1) {
      const code = text.charCodeAt(index);
      out.push(code <= 255 ? code : 63);
    }
    return out;
  }
  function wrapPdfText(text, width = 82) {
    const words = String(text ?? "").replace(/\s+/g, " ").trim().split(" ").filter((word) => word.length > 0);
    const lines = [];
    let current = "";
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= width) {
        current += ` ${word}`;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines;
  }
  function asciiBytes(text) {
    const out = [];
    for (let index = 0; index < text.length; index += 1) {
      out.push(text.charCodeAt(index) & 255);
    }
    return out;
  }
  function buildMinimalPdfBytes(text) {
    let lines = wrapPdfText(text, 82).slice(0, 24);
    if (!lines.length) lines = ["My voice answer"];
    const textOps = ["BT", "/F1 12 Tf", "72 760 Td", "16 TL"];
    for (const line of lines) {
      const escaped = line.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
      textOps.push(`(${escaped}) Tj`);
      textOps.push("T*");
    }
    textOps.push("ET");
    const stream = latin1Bytes(textOps.join("\n"));
    const objects = [
      asciiBytes("<< /Type /Catalog /Pages 2 0 R >>"),
      asciiBytes("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
      asciiBytes(
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>"
      ),
      asciiBytes("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"),
      [
        ...asciiBytes(`<< /Length ${stream.length} >>
stream
`),
        ...stream,
        ...asciiBytes("\nendstream")
      ]
    ];
    const content = [...asciiBytes("%PDF-1.4\n")];
    const offsets = [0];
    objects.forEach((object, position) => {
      offsets.push(content.length);
      content.push(...asciiBytes(`${position + 1} 0 obj
`));
      content.push(...object);
      content.push(...asciiBytes("\nendobj\n"));
    });
    const xrefOffset = content.length;
    content.push(...asciiBytes(`xref
0 ${objects.length + 1}
`));
    content.push(...asciiBytes("0000000000 65535 f \n"));
    for (const offset of offsets.slice(1)) {
      content.push(...asciiBytes(`${String(offset).padStart(10, "0")} 00000 n 
`));
    }
    content.push(
      ...asciiBytes(
        `trailer
<< /Size ${objects.length + 1} /Root 1 0 R >>
startxref
${xrefOffset}
%%EOF
`
      )
    );
    return new Uint8Array(content);
  }
  function attachPdfToFileInput(input, text, filename = `unipus_my_voice_${Date.now()}.pdf`) {
    if (!input) return false;
    const win = resolveWindow(input.ownerDocument?.defaultView);
    const bytes = buildMinimalPdfBytes(text);
    const FileCtor = win && typeof win.File === "function" ? win.File : typeof File === "function" ? File : null;
    if (!FileCtor) return false;
    let file;
    try {
      const blobPart = bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength
      );
      file = new FileCtor([blobPart], filename, { type: "application/pdf" });
    } catch {
      return false;
    }
    let assigned = false;
    const DataTransferCtor = win && typeof win.DataTransfer === "function" ? win.DataTransfer : typeof DataTransfer === "function" ? DataTransfer : null;
    if (DataTransferCtor) {
      try {
        const transfer = new DataTransferCtor();
        transfer.items.add(file);
        input.files = transfer.files;
        assigned = true;
      } catch {
        assigned = false;
      }
    }
    if (!assigned) {
      try {
        Object.defineProperty(input, "files", {
          configurable: true,
          value: [file]
        });
        assigned = true;
      } catch {
        assigned = false;
      }
    }
    if (!assigned) return false;
    fireEvent(input, win, "input");
    fireEvent(input, win, "change");
    return true;
  }
  var IMAGE_REFERER = "https://ucontent.unipus.cn/";
  var MAX_IMAGE_DATA_URLS = 4;
  function toBytes(value) {
    if (value instanceof Uint8Array) return value;
    if (ArrayBuffer.isView(value)) {
      return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    }
    return new Uint8Array(value);
  }
  function detectImageMime(bytes, contentType) {
    const declared = String(contentType ?? "").split(";")[0].trim().toLowerCase();
    if (declared.startsWith("image/")) return declared;
    if (bytes.length >= 8) {
      if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) {
        return "image/png";
      }
      if (bytes[0] === 255 && bytes[1] === 216) return "image/jpeg";
      if (bytes[0] === 71 && bytes[1] === 73 && bytes[2] === 70) {
        return "image/gif";
      }
      if (bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70 && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80) {
        return "image/webp";
      }
    }
    return "image/png";
  }
  async function defaultImageFetcher(url, headers) {
    const response = await gmRequestPromise({
      method: "GET",
      url,
      headers,
      responseType: "arraybuffer",
      timeout: 2e4
    });
    if (response.status < 200 || response.status >= 300) {
      throw new Error(`HTTP ${response.status}`);
    }
    const raw = response.response;
    if (ArrayBuffer.isView(raw)) {
      return {
        bytes: new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength),
        contentType: response.headers
      };
    }
    if (Object.prototype.toString.call(raw) === "[object ArrayBuffer]") {
      return { bytes: new Uint8Array(raw), contentType: response.headers };
    }
    if (typeof raw === "string") {
      return { bytes: new TextEncoder().encode(raw), contentType: response.headers };
    }
    throw new Error("image response is not binary");
  }
  function headerContentType(headers) {
    if (!headers) return void 0;
    const match = /content-type\s*:\s*([^\r\n;]+)/i.exec(headers);
    return match ? match[1].trim() : void 0;
  }
  async function extractImagesAsDataUrls(elements, fetcher) {
    const urls = [];
    const seen = /* @__PURE__ */ new Set();
    for (const container of elements ?? []) {
      if (!container || typeof container.querySelectorAll !== "function") continue;
      const images = container.querySelectorAll("img[src], img[data-src]");
      for (const image of images) {
        const src = image.getAttribute("data-src") ?? image.getAttribute("src") ?? "";
        const url = src.trim();
        if (!url || seen.has(url)) continue;
        seen.add(url);
        urls.push(url);
        if (urls.length >= MAX_IMAGE_DATA_URLS) break;
      }
      if (urls.length >= MAX_IMAGE_DATA_URLS) break;
    }
    const out = [];
    for (const url of urls) {
      if (url.startsWith("data:image/")) {
        out.push(url);
        continue;
      }
      try {
        const result = fetcher ? await fetcher(url, { Referer: IMAGE_REFERER }) : await defaultImageFetcher(url, { Referer: IMAGE_REFERER });
        const bytes = toBytes(result.bytes);
        const mime = detectImageMime(
          bytes,
          headerContentType(result.contentType) ?? result.contentType
        );
        out.push(`data:${mime};base64,${base64Encode(bytes)}`);
      } catch {
      }
    }
    return out;
  }
  var SCORE_IGNORE_SELECTOR = 'nav, header, script, style, [class*="slider-menu"], [class*="pc-menu"], [class*="break-crumb"], [class*="breadcrumb"], [class*="pc-header"]';
  function collectVisibleText(doc, win) {
    if (!doc.body) return "";
    const NodeFilterCtor = doc.defaultView?.NodeFilter ?? (typeof NodeFilter !== "undefined" ? NodeFilter : null);
    if (!NodeFilterCtor) return cleanText(doc.body.textContent ?? "");
    const walker = doc.createTreeWalker(doc.body, NodeFilterCtor.SHOW_TEXT);
    const texts = [];
    let node = walker.nextNode();
    while (node) {
      const parent = node.parentElement;
      if (parent && isReallyVisible(parent, win) && !parent.closest(SCORE_IGNORE_SELECTOR)) {
        const text = (node.nodeValue ?? "").trim();
        if (text) texts.push(text);
      }
      node = walker.nextNode();
    }
    return cleanText(texts.join(" "));
  }
  function readPageScore(doc) {
    const target = resolveDocument(doc);
    if (!target) return null;
    const body = collectVisibleText(target);
    const summary = body.match(
      /(?:最终得分|本次得分|得分|成绩|分数|总分)\s*[:：]?\s*(\d{1,3}(?:\.\d+)?)(?:\s*分)?(?![\u4e00-\u9fffA-Za-z0-9.])/
    ) ?? body.match(/(?<![\d.])(\d{1,3}(?:\.\d+)?)\s*分(?![\u4e00-\u9fffA-Za-z0-9])/);
    if (summary) {
      const value2 = Number.parseFloat(summary[1]);
      if (Number.isFinite(value2) && value2 >= 0 && value2 <= 100) {
        return pythonRound(value2, 1);
      }
      return null;
    }
    const scores = [];
    for (const el of target.querySelectorAll(".score_layout")) {
      if (!isReallyVisible(el)) continue;
      const hit = cleanText(elementText(el)).match(/(\d{1,3}(?:\.\d+)?)/);
      if (hit) scores.push(Number.parseFloat(hit[1]));
    }
    if (!scores.length) return null;
    let value = scores[0];
    if (scores.length > 1) {
      value = Math.round(scores.reduce((sum, item) => sum + item, 0) / scores.length * 10) / 10;
    }
    if (!Number.isFinite(value) || value < 0 || value > 100) return null;
    return pythonRound(value, 1);
  }
  function readAnswerAnalysis(doc) {
    const target = resolveDocument(doc);
    if (!target) return "";
    const nodes = target.querySelectorAll(
      '[class*="analysis"], [class*="answer-detail"], [class*="correct-answer"], .answer-content'
    );
    const text = [...nodes].filter((node) => isReallyVisible(node)).map((node) => elementText(node)).join("\n");
    const match = text.match(/(正确答案|参考答案|答案解析)[\s\S]{0,1500}/);
    return match ? match[0].slice(0, 1500).trim() : "";
  }
  async function waitForCondition(check, timeoutMs, intervalMs = 100, signal) {
    const timeout = Math.max(0, Number(timeoutMs) || 0);
    const interval = Math.max(1, Math.trunc(intervalMs || 100));
    const start = Date.now();
    for (; ; ) {
      if (signal?.aborted) {
        throw new Error("等待条件已停止");
      }
      let value;
      try {
        value = await check();
      } catch (error) {
        if (signal?.aborted) throw error;
        value = false;
      }
      if (value) return value;
      if (Date.now() - start >= timeout) {
        throw new Error(`等待条件超时（${timeout}ms）`);
      }
      try {
        await sleep(interval, signal);
      } catch {
        throw new Error("等待条件已停止");
      }
    }
  }

  // src/browser/bootstrap.ts
  var BG_GUARD_EVENT_TYPES = /* @__PURE__ */ new Set(["visibilitychange", "webkitvisibilitychange"]);
  var BG_GUARD_GATED_EVENT_TYPES = /* @__PURE__ */ new Set(["blur"]);
  var SUBMIT_URL_RE = /(?:submit|grade\/content)(?:[/?#]|$)/i;
  function pageWindow(win) {
    const resolved = win ?? getPageWindow() ?? resolveWindow(null);
    return resolved;
  }
  function defineGetter(target, prop, value) {
    if (!target) return;
    try {
      Object.defineProperty(target, prop, {
        configurable: true,
        get: () => value
      });
    } catch {
    }
  }
  function installOpenCapture(win) {
    const page = pageWindow(win);
    if (!page) return null;
    if (page.__unipusOpenCapture && page.__unipusOpenCaptureInstalled) {
      return page.__unipusOpenCapture;
    }
    const state = { active: false, urls: [], redirectSameTab: true };
    const record = page;
    const nativeOpen = typeof record.open === "function" ? record.open.bind(page) : null;
    const navigate = (url) => {
      let target = url;
      try {
        target = new URL(url, page.location?.href ?? "").href;
      } catch {
        target = url;
      }
      try {
        page.location.assign(target);
        return;
      } catch {
      }
      try {
        page.location.href = target;
      } catch {
      }
    };
    const patched = function openPatched(url, target, features) {
      const raw = String(url ?? "").trim();
      if (!state.active) {
        return nativeOpen ? nativeOpen(url, target, features) : null;
      }
      if (!raw || raw === "about:blank") {
        return nativeOpen ? nativeOpen(url, target, features) : null;
      }
      state.urls.push(raw);
      state.active = false;
      if (!state.redirectSameTab && nativeOpen) {
        let handle = null;
        try {
          handle = nativeOpen(url, target, features);
        } catch {
          handle = null;
        }
        if (handle) return handle;
      }
      navigate(raw);
      return null;
    };
    try {
      record.open = patched;
    } catch {
      return null;
    }
    page.__unipusOpenCapture = state;
    page.__unipusOpenCaptureInstalled = true;
    return state;
  }
  async function withOpenCapture(win, fn) {
    const capture = installOpenCapture(win ?? null);
    if (capture) {
      capture.urls.length = 0;
      capture.active = true;
    }
    try {
      return await fn(capture);
    } finally {
      if (capture) capture.active = false;
    }
  }
  function installBackgroundGuard(win) {
    const page = pageWindow(win);
    if (!page) return null;
    if (page.__unipusBgGuardInstalled && page.__ucBgGuard) return page.__ucBgGuard;
    const guard = {
      installed: true,
      rafFallbackActive: false,
      allowEvents: false
    };
    page.__ucBgGuard = guard;
    page.__unipusBgGuardInstalled = true;
    const doc = page.document;
    defineGetter(doc, "hidden", false);
    defineGetter(doc, "webkitHidden", false);
    defineGetter(doc, "visibilityState", "visible");
    defineGetter(doc, "webkitVisibilityState", "visible");
    try {
      Object.defineProperty(doc, "hasFocus", {
        configurable: true,
        writable: true,
        value: () => true
      });
    } catch {
      try {
        doc.hasFocus = () => true;
      } catch {
      }
    }
    const wrapAddEventListener = (target) => {
      if (typeof target.addEventListener !== "function") return;
      const original = target.addEventListener.bind(target);
      const originalRemove = typeof target.removeEventListener === "function" ? target.removeEventListener.bind(target) : null;
      const gated = /* @__PURE__ */ new Map();
      const gatedWrapper = (type, listener) => {
        let byListener = gated.get(type);
        if (!byListener) {
          byListener = /* @__PURE__ */ new Map();
          gated.set(type, byListener);
        }
        const existing = byListener.get(listener);
        if (existing) return existing;
        const wrapper = (event) => {
          if (!guard.allowEvents && event.isTrusted && event.target === page) return;
          if (typeof listener === "function") {
            listener.call(target, event);
          } else if (listener && typeof listener.handleEvent === "function") {
            listener.handleEvent(event);
          }
        };
        byListener.set(listener, wrapper);
        return wrapper;
      };
      const wrapped = function addEventListener(type, listener, options) {
        const name = String(type ?? "").toLowerCase();
        if (BG_GUARD_EVENT_TYPES.has(name) && !guard.allowEvents) {
          const internal = typeof options === "object" && options !== null && Boolean(options.unipusInternal);
          if (!internal) return;
        }
        if (listener && BG_GUARD_GATED_EVENT_TYPES.has(name) && !guard.allowEvents) {
          original(type, gatedWrapper(name, listener), options);
          return;
        }
        original(type, listener, options);
      };
      try {
        Object.defineProperty(target, "addEventListener", {
          configurable: true,
          writable: true,
          value: wrapped
        });
        if (originalRemove) {
          Object.defineProperty(target, "removeEventListener", {
            configurable: true,
            writable: true,
            value: function removeEventListener(type, listener, options) {
              const name = String(type ?? "").toLowerCase();
              const wrapper = listener ? gated.get(name)?.get(listener) : void 0;
              originalRemove(type, wrapper ?? listener, options);
            }
          });
        }
      } catch {
        try {
          target.addEventListener = wrapped;
        } catch {
        }
      }
    };
    wrapAddEventListener(page);
    wrapAddEventListener(doc);
    const origSetTimeout = page.setTimeout.bind(page);
    const origClearTimeout = page.clearTimeout.bind(page);
    const origRaf = typeof page.requestAnimationFrame === "function" ? page.requestAnimationFrame.bind(page) : null;
    const origCancelRaf = typeof page.cancelAnimationFrame === "function" ? page.cancelAnimationFrame.bind(page) : null;
    const now = () => typeof page.performance?.now === "function" ? page.performance.now() : Date.now();
    const pending = /* @__PURE__ */ new Map();
    let nextId = 1;
    let probePending = false;
    let lastProbe = 0;
    let probeRafId = null;
    let probeTimerId = null;
    const runEntry = (id, callback, time) => {
      const entry = pending.get(id);
      if (!entry) return;
      pending.delete(id);
      if (entry.rafId !== null && origCancelRaf) {
        try {
          origCancelRaf(entry.rafId);
        } catch {
        }
      }
      if (entry.timerId !== null) {
        try {
          origClearTimeout(entry.timerId);
        } catch {
        }
      }
      if (typeof callback === "function") callback(time);
    };
    const maybeProbeNative = () => {
      if (!origRaf || probePending) return;
      const stamp = Date.now();
      if (stamp - lastProbe < 2e3) return;
      lastProbe = stamp;
      probePending = true;
      let settled = false;
      probeTimerId = origSetTimeout(() => {
        if (settled) return;
        settled = true;
        probePending = false;
        probeTimerId = null;
        if (probeRafId !== null && origCancelRaf) {
          try {
            origCancelRaf(probeRafId);
          } catch {
          }
        }
        probeRafId = null;
      }, 50);
      probeRafId = origRaf(() => {
        if (settled) return;
        settled = true;
        if (probeTimerId !== null) {
          try {
            origClearTimeout(probeTimerId);
          } catch {
          }
          probeTimerId = null;
        }
        probePending = false;
        probeRafId = null;
        guard.rafFallbackActive = false;
      });
    };
    const requestAnimationFrame = (callback) => {
      const id = nextId;
      nextId += 1;
      const entry = { rafId: null, timerId: null };
      pending.set(id, entry);
      if (guard.rafFallbackActive || !origRaf) {
        if (origRaf) maybeProbeNative();
        entry.timerId = origSetTimeout(() => runEntry(id, callback, now()), 16);
        return id;
      }
      entry.timerId = origSetTimeout(() => {
        guard.rafFallbackActive = true;
        lastProbe = Date.now();
        runEntry(id, callback, now());
      }, 80);
      entry.rafId = origRaf((timestamp) => runEntry(id, callback, timestamp));
      return id;
    };
    const cancelAnimationFrame = (id) => {
      const entry = pending.get(id);
      if (!entry) return;
      pending.delete(id);
      if (entry.rafId !== null && origCancelRaf) {
        try {
          origCancelRaf(entry.rafId);
        } catch {
        }
      }
      if (entry.timerId !== null) {
        try {
          origClearTimeout(entry.timerId);
        } catch {
        }
      }
    };
    try {
      Object.defineProperty(page, "requestAnimationFrame", {
        configurable: true,
        writable: true,
        value: requestAnimationFrame
      });
      Object.defineProperty(page, "cancelAnimationFrame", {
        configurable: true,
        writable: true,
        value: cancelAnimationFrame
      });
    } catch {
      try {
        page.requestAnimationFrame = requestAnimationFrame;
        page.cancelAnimationFrame = cancelAnimationFrame;
      } catch {
      }
    }
    const wrapAudioContext = (name) => {
      const holder = page;
      const Original = holder[name];
      if (typeof Original !== "function") return;
      if (Original.__ucBgWrapped) return;
      const Wrapped = function AudioContextWrapper(...args) {
        const ctx = new Original(...args);
        try {
          if (ctx && typeof ctx.addEventListener === "function" && typeof ctx.resume === "function") {
            let lastResume = 0;
            ctx.addEventListener("statechange", () => {
              if (ctx.state === "suspended") {
                const stamp = Date.now();
                if (stamp - lastResume >= 200) {
                  lastResume = stamp;
                  try {
                    const result = ctx.resume();
                    if (result && typeof result.catch === "function") result.catch(() => {
                    });
                  } catch {
                  }
                }
              }
            });
          }
        } catch {
        }
        return ctx;
      };
      Wrapped.prototype = Original.prototype;
      try {
        Object.setPrototypeOf(Wrapped, Original);
      } catch {
      }
      Wrapped.__ucBgWrapped = true;
      holder[name] = Wrapped;
    };
    wrapAudioContext("AudioContext");
    wrapAudioContext("webkitAudioContext");
    return guard;
  }
  function setBackgroundGuardEventAllowance(win, allowed) {
    const page = pageWindow(win) ?? pageWindow(getPageWindow());
    if (!page?.__ucBgGuard) return;
    page.__ucBgGuard.allowEvents = Boolean(allowed);
  }
  function audioBufferOf(value) {
    if (!value || typeof value !== "object") return null;
    const candidate = value;
    if (typeof candidate.duration !== "number") return null;
    if (typeof candidate.getChannelData !== "function") return null;
    return candidate;
  }
  function installVirtualMicHook(win) {
    const page = pageWindow(win);
    if (!page) return null;
    if (page.__ucRec) return page.__ucRec;
    const nav = page.navigator;
    let mediaDevices = nav.mediaDevices;
    if (!mediaDevices) {
      const stub = {};
      try {
        Object.defineProperty(nav, "mediaDevices", { configurable: true, value: stub });
      } catch {
        try {
          nav.mediaDevices = stub;
        } catch {
          return null;
        }
      }
      mediaDevices = nav.mediaDevices ?? stub;
    }
    const nativeGetUserMedia = typeof mediaDevices.getUserMedia === "function" ? mediaDevices.getUserMedia.bind(mediaDevices) : null;
    const nativeGetDisplayMedia = typeof mediaDevices.getDisplayMedia === "function" ? mediaDevices.getDisplayMedia.bind(mediaDevices) : null;
    const api = {
      armed: false,
      buf: null,
      ctx: null,
      pad: 0.8,
      calls: 0,
      dur: 0,
      srcDur: 0,
      maxDur: 0,
      rolePlayQueue: [],
      ctxOf() {
        if (api.ctx) {
          try {
            void api.ctx.resume();
          } catch {
          }
          return api.ctx;
        }
        const holder = page;
        const Ctor = holder.AudioContext ?? holder.webkitAudioContext;
        if (typeof Ctor !== "function") {
          throw new Error("AudioContext 不可用");
        }
        const ctx = new Ctor();
        api.ctx = ctx;
        try {
          void ctx.resume();
        } catch {
        }
        return ctx;
      },
      stream() {
        const ctx = api.ctxOf();
        const selected = api.rolePlayQueue.length > 0 ? api.rolePlayQueue.shift() ?? null : api.buf;
        if (!selected) {
          return ctx.createMediaStreamDestination().stream;
        }
        const padSeconds = Number(api.pad) || 0;
        const sampleRate = selected.sampleRate;
        let sourceFrames = selected.length;
        const maxFrames = api.maxDur > 0 ? Math.round(api.maxDur * sampleRate) : 0;
        if (maxFrames > 0 && sourceFrames > maxFrames) sourceFrames = maxFrames;
        const padFrames = Math.round(padSeconds * sampleRate);
        const frames = sourceFrames + padFrames;
        const channels = Math.max(1, selected.numberOfChannels || 1);
        const buffer = ctx.createBuffer(channels, Math.max(1, frames), sampleRate);
        const fade = Math.min(Math.round(0.25 * sampleRate), Math.floor(sourceFrames / 4));
        for (let channel = 0; channel < channels; channel += 1) {
          const source2 = selected.getChannelData(Math.min(channel, selected.numberOfChannels - 1));
          const destination2 = buffer.getChannelData(channel);
          destination2.set(source2.subarray(0, sourceFrames), padFrames);
          for (let index = 0; index < fade; index += 1) {
            destination2[frames - 1 - index] *= index / fade;
          }
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const destination = ctx.createMediaStreamDestination();
        source.connect(destination);
        source.start();
        api.calls += 1;
        api.dur = buffer.duration;
        return destination.stream;
      },
      async loadAudioBytes(data, pad = 0.8, maxDur = 0) {
        const padSeconds = typeof pad === "number" ? pad : 0.8;
        const maxSeconds = typeof maxDur === "number" ? maxDur : 0;
        api.pad = padSeconds;
        api.maxDur = maxSeconds;
        const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
        if (!bytes.byteLength) {
          return {
            ok: true,
            dur: api.dur,
            srcDur: api.srcDur,
            pad: padSeconds,
            maxDur: maxSeconds,
            reused: true
          };
        }
        try {
          const ctx = api.ctxOf();
          const arrayBuffer = bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength
          );
          const decoded = await new Promise((resolve, reject) => {
            let settled = false;
            const done = (buffer) => {
              if (settled) return;
              settled = true;
              resolve(buffer);
            };
            const fail = (error) => {
              if (settled) return;
              settled = true;
              reject(error);
            };
            try {
              const maybe = ctx.decodeAudioData(arrayBuffer, done, fail);
              if (maybe && typeof maybe.then === "function") {
                maybe.then(done, fail);
              }
            } catch (error) {
              fail(error);
            }
          });
          api.buf = decoded;
          api.srcDur = decoded.duration;
          const usable2 = maxSeconds > 0 ? Math.min(decoded.duration, maxSeconds) : decoded.duration;
          api.dur = usable2 + padSeconds;
          return {
            ok: true,
            dur: api.dur,
            srcDur: api.srcDur,
            sr: decoded.sampleRate,
            pad: padSeconds,
            maxDur: maxSeconds
          };
        } catch (error) {
          return {
            ok: false,
            error: error instanceof Error ? error.message : String(error)
          };
        }
      },
      arm(flag) {
        api.armed = Boolean(flag);
        return api.getState();
      },
      pushRolePlayBuffers(buffers) {
        for (const buffer of buffers ?? []) {
          const audio = audioBufferOf(buffer);
          if (audio) api.rolePlayQueue.push(audio);
        }
        return api.getState();
      },
      clearRolePlayQueue() {
        api.rolePlayQueue.length = 0;
        return api.getState();
      },
      getState() {
        return {
          armed: api.armed,
          hasBuffer: Boolean(api.buf),
          calls: api.calls,
          dur: api.dur,
          srcDur: api.srcDur,
          pad: api.pad,
          maxDur: api.maxDur,
          queued: api.rolePlayQueue.length
        };
      }
    };
    const getUserMedia = function getUserMedia2(...args) {
      if (api.armed && (api.buf || api.rolePlayQueue.length > 0)) {
        try {
          return Promise.resolve(api.stream());
        } catch (error) {
          return Promise.reject(error);
        }
      }
      if (nativeGetUserMedia) {
        return nativeGetUserMedia(...args);
      }
      return Promise.reject(new Error("getUserMedia is not available"));
    };
    try {
      mediaDevices.getUserMedia = getUserMedia;
    } catch {
    }
    const getDisplayMedia = function getDisplayMedia2(...args) {
      if (api.armed) {
        try {
          return Promise.resolve(api.ctxOf().createMediaStreamDestination().stream);
        } catch (error) {
          return Promise.reject(error);
        }
      }
      if (nativeGetDisplayMedia) {
        return nativeGetDisplayMedia(...args);
      }
      return Promise.reject(new Error("getDisplayMedia is not available"));
    };
    try {
      mediaDevices.getDisplayMedia = getDisplayMedia;
    } catch {
    }
    page.__ucRec = api;
    return api;
  }
  function inspectSubmitResponse(state, url, status, bodyText) {
    const target = String(url ?? "");
    const body = String(bodyText ?? "");
    if (status >= 400) {
      state.lastError = `HTTP ${status} ${target.slice(-60)}`;
      state.gradingPending = false;
      return;
    }
    if (/icorrectId/i.test(body) || /\\?"GradeStatus\\?"\s*:\s*0/.test(body)) {
      state.gradingPending = true;
      return;
    }
    if (/\\?"GradeStatus\\?"\s*:\s*1/.test(body)) {
      state.gradingPending = false;
      return;
    }
    if (/\/submit(?:[/?#]|$)/i.test(target) && /"code"\s*:\s*0/.test(body)) {
      state.gradingPending = false;
      state.submitSucceeded = true;
      return;
    }
    if (/\/grade\/content/i.test(target) && /"code"\s*:\s*10/.test(body)) {
      state.gradingPending = true;
    }
  }
  function installSubmitNetworkHook(win) {
    const page = pageWindow(win);
    if (!page) return null;
    if (page.__unipusSubmitMonitor) {
      page.__unipusSubmitMonitor.reset();
      return page.__unipusSubmitMonitor;
    }
    const state = {
      reqCount: 0,
      inFlight: 0,
      gradingPending: false,
      submitSucceeded: false,
      lastError: "",
      reset() {
        state.reqCount = 0;
        state.inFlight = 0;
        state.gradingPending = false;
        state.submitSucceeded = false;
        state.lastError = "";
      }
    };
    page.__unipusSubmitMonitor = state;
    const isTarget = (url) => SUBMIT_URL_RE.test(String(url ?? ""));
    if (typeof page.fetch === "function") {
      const originalFetch = page.fetch;
      const wrappedFetch = function fetchHook(...args) {
        const raw = args[0];
        const url = String(
          raw && typeof raw === "object" && "url" in raw ? raw.url : raw ?? ""
        );
        if (!isTarget(url)) {
          return originalFetch.apply(this, args);
        }
        state.reqCount += 1;
        state.inFlight += 1;
        return originalFetch.apply(this, args).then(
          (response) => {
            try {
              response.clone().text().then((text) => inspectSubmitResponse(state, url, response.status, text)).catch(() => {
              });
            } catch {
            }
            state.inFlight = Math.max(0, state.inFlight - 1);
            return response;
          },
          (error) => {
            state.inFlight = Math.max(0, state.inFlight - 1);
            state.lastError = String(
              error?.message ?? error ?? "fetch error"
            ).slice(0, 80);
            throw error;
          }
        );
      };
      try {
        page.fetch = wrappedFetch;
      } catch {
      }
    }
    const XhrCtor = page.XMLHttpRequest;
    if (XhrCtor && XhrCtor.prototype) {
      const proto = XhrCtor.prototype;
      const originalOpen = proto.open;
      const originalSend = proto.send;
      proto.open = function openHook(method, url, async, username, password) {
        this.__unipusHookUrl = String(url ?? "");
        return originalOpen.call(this, method, url, async ?? true, username, password);
      };
      proto.send = function sendHook(body) {
        const url = this.__unipusHookUrl ?? "";
        if (isTarget(url)) {
          state.reqCount += 1;
          state.inFlight += 1;
          this.addEventListener("loadend", () => {
            state.inFlight = Math.max(0, state.inFlight - 1);
            let responseText = "";
            try {
              responseText = typeof this.responseText === "string" ? this.responseText : "";
            } catch {
              responseText = "";
            }
            inspectSubmitResponse(state, url, this.status, responseText);
          });
        }
        return originalSend.call(this, body ?? null);
      };
      page.__unipusSubmitHookInstalled = true;
    }
    state.reset();
    return state;
  }
  var RULE_POPUP_LABELS = /* @__PURE__ */ new Set(["我知道了", "知道了", "确定"]);
  function compactText(el) {
    return elementText(el).replace(/\s+/g, "");
  }
  function clickIfVisible(el, win) {
    if (!isReallyVisible(el, win)) return false;
    try {
      el.click();
      return true;
    } catch {
      return false;
    }
  }
  function dismissRulesPopup(doc, win) {
    let clicked = 0;
    const modals = doc.querySelectorAll(
      '.ipublish-modal, [role="dialog"], [class*="modal"], [class*="dialog"]'
    );
    for (const modal of modals) {
      if (!isReallyVisible(modal, win)) continue;
      if (!compactText(modal).includes("单元学习规则")) continue;
      const buttons = modal.querySelectorAll(
        'button, [role="button"], [class*="btn"], a, span, div'
      );
      for (const button of buttons) {
        if (!isReallyVisible(button, win)) continue;
        if (button.disabled) continue;
        if (!RULE_POPUP_LABELS.has(compactText(button))) continue;
        if (clickIfVisible(button, win)) clicked += 1;
        break;
      }
      if (clicked) break;
    }
    return clicked;
  }
  var CONFIRM_PRIMARY_SELECTOR = ".ant-modal-confirm-btns .ant-btn-primary";
  var DANGEROUS_MODAL_TEXT_RE = /提交|交卷|放弃|离开|确定要|字数不足|未作答|没有作答/;
  var SAFE_MODAL_TEXT_RE = /提交成功|已提交/;
  function isDangerousConfirmPrimary(button) {
    const modal = button.closest('.ant-modal-confirm, .ant-modal, [role="dialog"]');
    if (!modal) return false;
    const body = compactText(modal);
    if (SAFE_MODAL_TEXT_RE.test(body)) return false;
    return DANGEROUS_MODAL_TEXT_RE.test(body);
  }
  function dismissKnownPopups(doc) {
    const target = doc ?? (typeof document !== "undefined" ? document : null);
    if (!target) return 0;
    const win = target.defaultView ?? null;
    for (const selector of [
      ".know-box .iKnow",
      CONFIRM_PRIMARY_SELECTOR,
      ".system-info-cloud-ok-button"
    ]) {
      for (const button of target.querySelectorAll(selector)) {
        if (!isReallyVisible(button, win)) continue;
        if (selector === CONFIRM_PRIMARY_SELECTOR && isDangerousConfirmPrimary(button)) {
          continue;
        }
        if (clickIfVisible(button, win)) return 1;
      }
    }
    return dismissRulesPopup(target, win) ? 1 : 0;
  }
  function startPopupWatcher(win, intervalMs = 1500) {
    const page = pageWindow(win);
    if (!page) return () => {
    };
    const existing = page.__unipusPopupWatcherStop;
    if (typeof existing === "function") return existing;
    const interval = Math.max(100, Math.trunc(intervalMs || 1500));
    let stopped = false;
    const collectDocuments = () => {
      const docs = [];
      const push = (current) => {
        if (!current) return;
        try {
          const doc = current.document;
          if (doc && !docs.includes(doc)) docs.push(doc);
        } catch {
        }
      };
      push(page);
      let frames = [];
      try {
        frames = Array.from(page.frames ?? []);
      } catch {
        frames = [];
      }
      for (const frame of frames) push(frame);
      return docs;
    };
    const tick = () => {
      if (stopped) return;
      for (const doc of collectDocuments()) {
        try {
          if (dismissKnownPopups(doc) > 0) break;
        } catch {
        }
      }
    };
    tick();
    const timer = setInterval(tick, interval);
    const stop = () => {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
      if (page.__unipusPopupWatcherStop === stop) page.__unipusPopupWatcherStop = null;
    };
    page.__unipusPopupWatcherStop = stop;
    return stop;
  }
  function bootstrapDocumentStart(win) {
    const page = pageWindow(win);
    if (!page) {
      return { installed: false, win: null, stop: () => {
      } };
    }
    if (page.__unipusBootstrapped) {
      return {
        installed: false,
        win: page,
        stop: () => page?.__unipusBootstrapStop?.()
      };
    }
    installBackgroundGuard(page);
    installVirtualMicHook(page);
    installOpenCapture(page);
    installSubmitNetworkHook(page);
    const stopWatcher = startPopupWatcher(page);
    const stop = () => {
      stopWatcher();
      if (page) page.__unipusBootstrapStop = void 0;
    };
    page.__unipusBootstrapStop = stop;
    page.__unipusBootstrapped = true;
    return { installed: true, win: page, stop };
  }

  // src/types/models.ts
  function questionTypeName(question) {
    if (!question || typeof question !== "object") return "";
    const raw = question.q_type;
    if (!raw) return "";
    if (typeof raw === "string") return raw;
    if (typeof raw === "object" && raw !== null) {
      const name = raw.name;
      if (typeof name === "string") return name;
    }
    return String(raw);
  }
  function questionAnswerCount(question) {
    if (!question) return 0;
    if (typeof question.answer_count === "number" && Number.isFinite(question.answer_count)) {
      return Math.trunc(question.answer_count);
    }
    const blankCount = typeof question.blank_count === "number" ? question.blank_count : 0;
    if (blankCount) return Math.trunc(blankCount);
    return Array.isArray(question.inputs) ? question.inputs.length : 0;
  }
  function isPhraseMode(question) {
    const options = question?.banked_options ?? [];
    if (!options.length) return false;
    const phrases = options.filter((opt) => {
      const text = String(opt ?? "").trim();
      return text.includes(" ") || text.length > 15;
    }).length;
    return phrases / options.length > 0.3;
  }
  var ANSWER_API_ITEM_KINDS = /* @__PURE__ */ new Set([
    "choice",
    "true_false",
    "fill",
    "dropdown",
    "sorting",
    "link_match",
    "text"
  ]);

  // src/core/answerParser.ts
  var ANSWER_LABEL_PATTERN = "(?:My voice文字作答|简答题|选词/选择填空|填空题|答案|选词填空|翻译|Answer)";
  var NUMBER_PREFIX_PATTERN = "(?:空\\s*)?\\d+\\s*[.、:：\\)\\]]|Blank\\s*\\d+\\s*[.、:：\\)\\]]";
  var CJK_HINT_PATTERN = /[（(]\s*([\u4e00-\u9fa5][^（）()]{0,40}?)\s*[）)]/g;
  var CJK_CHAR_PATTERN = /[\u4e00-\u9fa5]/;
  var EXPRESSION_BANK_PATTERN = /expressions?\s+given\s+below|fill\s+in\s+the\s+blanks\s+with\s+the\s+expressions/i;
  var EXPRESSION_FORM_PATTERN = /change\s+the\s+form/i;
  var EXPRESSION_ONCE_PATTERN = /each\s+expression|expressions?\s+can\s+be\s+used/i;
  var EXPRESSION_BANK_HINTS = [
    "【短语变形填空】请输出按句子语法变形后的完整表达，不要照抄词库原形。",
    "1. 不规则动词整体变化：dig up→dug up、take up→took up、come to the rescue→came to the rescue。",
    "2. 空格若缺助动词或 be 动词，要一并写进空里：will get away from、are equipped with（be 随主语变位）。",
    "3. take ... for granted 的 ... 要换成句子需要的宾语；put one's feet up 的 one's 要按主语换成 their / his / her。",
    "4. 词库里每个表达恰好用一次：不要重复、不要漏用；先通读全部句子做全局分配，再逐空给答案。",
    "5. 每个空可以包含多个单词，答案里不要带括号注释、词形解释或其它说明。",
    "6. 只有空位在句首时首字母才大写：At the heart of / Early on / In the course of；句中一律保持小写：distinguish / come up with / wrestled with / rather than / refrain from。平台大小写也计分。"
  ];
  var PREFIX_STOPWORDS = /* @__PURE__ */ new Set([
    "a",
    "an",
    "the",
    "and",
    "or",
    "of",
    "to",
    "in",
    "on",
    "at",
    "for",
    "with",
    "by",
    "as",
    "is",
    "are",
    "was",
    "were",
    "be",
    "been",
    "being",
    "that",
    "this",
    "these",
    "those",
    "it",
    "its",
    "their",
    "his",
    "her",
    "our",
    "your",
    "my",
    "from",
    "into",
    "about",
    "than",
    "then",
    "so",
    "but",
    "if",
    "when",
    "while",
    "can",
    "will",
    "would",
    "should",
    "could",
    "may",
    "might",
    "must",
    "have",
    "has",
    "had",
    "do",
    "does",
    "did",
    "not",
    "no",
    "more",
    "most",
    "very",
    "also",
    "such",
    "which",
    "who",
    "whom",
    "whose",
    "there",
    "here",
    "we",
    "you",
    "they",
    "he",
    "she",
    "i",
    "per",
    "all",
    "any",
    "some",
    "each",
    "every",
    "both",
    "other",
    "same",
    "own"
  ]);
  function numberPrefixPattern(number) {
    return `(?:(?:空\\s*)?${number}\\s*[.、:：\\)\\]]|Blank\\s*${number}\\s*[.、:：\\)\\]])`;
  }
  var REFERENCE_WORDS = [
    "para",
    "paragraph",
    "section",
    "chapter",
    "line",
    "fig",
    "figure",
    "table",
    "page",
    "step",
    "unit",
    "column",
    "appendix",
    "exhibit"
  ];
  var REFERENCE_WORD_GUARD = `(?<!\\b(?:${REFERENCE_WORDS.map(
    (word) => word.split("").map((char) => `[${char.toLowerCase()}${char.toUpperCase()}]`).join("")
  ).join("|")})\\.?\\s)`;
  function normalizeAnswerLabels(answer) {
    const pattern = new RegExp(
      `(?<!^)(?<![$\\w])\\s+${REFERENCE_WORD_GUARD}((?:${ANSWER_LABEL_PATTERN}\\s*[：:]\\s*)?(?:${NUMBER_PREFIX_PATTERN}))`,
      "gi"
    );
    return String(answer ?? "").trim().replace(pattern, "\n$1");
  }
  function cleanExtractedAnswer(answer) {
    let text = String(answer ?? "").trim();
    text = text.replace(new RegExp(`^${ANSWER_LABEL_PATTERN}\\s*[：:]\\s*`, "i"), "");
    text = text.replace(new RegExp(`^(?:${NUMBER_PREFIX_PATTERN})\\s*`, "i"), "");
    text = text.replace(new RegExp(`\\s*${ANSWER_LABEL_PATTERN}\\s*[：:]\\s*$`, "i"), "");
    return text.trim();
  }
  function extractAnswerByNumber(answer, questionNumber) {
    const text = normalizeAnswerLabels(answer);
    const labelPrefix = `(?:${ANSWER_LABEL_PATTERN}\\s*[：:]\\s*${REFERENCE_WORD_GUARD})?`;
    const numberPrefix = numberPrefixPattern(questionNumber);
    const nextPrefix = `(?<![$\\w])(?:${ANSWER_LABEL_PATTERN}\\s*[：:]\\s*)?${REFERENCE_WORD_GUARD}(?:${NUMBER_PREFIX_PATTERN})`;
    const pattern = new RegExp(
      `(?<![$\\w])${REFERENCE_WORD_GUARD}${labelPrefix}${numberPrefix}\\s*(.+?)(?=\\s*${nextPrefix}\\s*|$)`,
      "s"
    );
    const match = pattern.exec(text);
    if (match) return cleanExtractedAnswer(match[1]);
    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
    const stripPrefix = new RegExp(
      `^(?:${ANSWER_LABEL_PATTERN}\\s*[：:]\\s*)?(?:${NUMBER_PREFIX_PATTERN})\\s*`,
      "i"
    );
    const matchesThisNumber = new RegExp(
      `^(?:${ANSWER_LABEL_PATTERN}\\s*[：:]\\s*)?${numberPrefix}`,
      "i"
    );
    for (const line of lines) {
      const clean = line.replace(stripPrefix, "").trim();
      if (clean && !/^\d/.test(clean) && matchesThisNumber.test(line)) {
        return cleanExtractedAnswer(clean);
      }
    }
    return "";
  }
  function splitNumberedAnswers(answer, expectedCount) {
    const text = String(answer ?? "").trim().replace(new RegExp(`^${ANSWER_LABEL_PATTERN}\\s*[：:]\\s*`, "i"), "");
    const tokenRe = /(?<![\d.])(?:(?:空|Blank)\s*)?(?<!\b(?:para|paragraph|section|chapter|line|fig|figure|table|page|step|unit|column|appendix|exhibit)\.?\s)(\d{1,2})\s*(?:\.(?!\d)|\.(?=\d+\.\d)|[、:：)\]])/gi;
    const tokens2 = [];
    let match;
    while ((match = tokenRe.exec(text)) !== null) {
      tokens2.push([Number(match[1]), match.index, match.index + match[0].length]);
    }
    if (!tokens2.length) return [];
    const chosen = /* @__PURE__ */ new Map();
    let cursor = 0;
    for (let number = 1; number <= expectedCount; number += 1) {
      const candidate = tokens2.find((token) => token[0] === number && token[1] >= cursor);
      if (!candidate) return [];
      chosen.set(number, candidate);
      cursor = candidate[2];
    }
    const result = [];
    for (let number = 1; number <= expectedCount; number += 1) {
      const current = chosen.get(number);
      const start = current[2];
      const end = number < expectedCount ? chosen.get(number + 1)[1] : text.length;
      const value = text.slice(start, end).trim().replace(/[\s,，;；]+$/, "");
      if (!value) return [];
      result.push(value);
    }
    return result;
  }
  function parseBankedAnswer(answer, expectedCount) {
    const result = new Array(Math.max(0, expectedCount)).fill("");
    if (expectedCount <= 0) return result;
    let text = normalizeAnswerLabels(answer);
    text = text.replace(new RegExp(`^${ANSWER_LABEL_PATTERN}\\s*[：:]\\s*`, "i"), "").trim();
    const numbered = splitNumberedAnswers(text, expectedCount);
    if (numbered.length) return numbered;
    const labelPrefix = `(?:${ANSWER_LABEL_PATTERN}\\s*[：:]\\s*)?`;
    const nextPrefix = `(?<![$\\w])(?:${ANSWER_LABEL_PATTERN}\\s*[：:]\\s*)?${REFERENCE_WORD_GUARD}(?:${NUMBER_PREFIX_PATTERN})`;
    let matchedAny = false;
    for (let i = 1; i <= expectedCount; i += 1) {
      const numberPrefix = numberPrefixPattern(i);
      const pattern = new RegExp(
        `${labelPrefix}${REFERENCE_WORD_GUARD}${numberPrefix}\\s*(.*?)(?=\\s*${nextPrefix}\\s*|$)`,
        "s"
      );
      const match = pattern.exec(text);
      if (match) {
        result[i - 1] = cleanExtractedAnswer(match[1]).replace(/\n/g, " ");
        matchedAny = true;
      }
    }
    if (matchedAny) return result;
    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
    const stripPrefix = new RegExp(
      `^(?:${ANSWER_LABEL_PATTERN}\\s*[：:]\\s*)?(?:${NUMBER_PREFIX_PATTERN})\\s*`,
      "i"
    );
    const contentLines = [];
    for (const line of lines) {
      const clean = line.replace(stripPrefix, "").trim();
      if (clean && !/^\d+$/.test(clean)) {
        contentLines.push(cleanExtractedAnswer(clean));
      }
    }
    contentLines.slice(0, expectedCount).forEach((value, index) => {
      result[index] = value;
    });
    return result;
  }
  var NUMBERED_MAP_MARKER = /(?:^|[\s,;，；])(?:空\s*)?(\d{1,2})\s*[.、:：)）]/g;
  function stripCharsBothEnds(value, chars) {
    let start = 0;
    let end = value.length;
    while (start < end && chars.includes(value[start])) start += 1;
    while (end > start && chars.includes(value[end - 1])) end -= 1;
    return value.slice(start, end);
  }
  function parseNumberedMap(text) {
    const result = /* @__PURE__ */ new Map();
    const raw = String(text ?? "");
    if (!raw.trim()) return result;
    const matches = [];
    let match;
    NUMBERED_MAP_MARKER.lastIndex = 0;
    while ((match = NUMBERED_MAP_MARKER.exec(raw)) !== null) {
      matches.push({ number: Number(match[1]), start: match.index, end: match.index + match[0].length });
    }
    for (let i = 0; i < matches.length; i += 1) {
      const end = i + 1 < matches.length ? matches[i + 1].start : raw.length;
      const value = stripCharsBothEnds(raw.slice(matches[i].end, end).trim(), " .,;，。；");
      if (value && !result.has(matches[i].number)) result.set(matches[i].number, value);
    }
    if (!result.size) {
      for (const line of raw.split(/\r?\n/)) {
        const cleaned = stripCharsBothEnds(
          line.replace(/^\s*(?:空\s*)?\d{1,2}\s*[.、:：)）]\s*/, "").trim(),
          " .,;，。；"
        );
        if (cleaned) result.set(result.size + 1, cleaned);
      }
    }
    return result;
  }
  function parseChoiceLetters(answer, validLetters) {
    let text = String(answer ?? "").replace(/^\s*(?:单选题|多选题)\s*[：:]\s*/, "");
    text = cleanExtractedAnswer(text).replace(/[.。]+$/g, "").toUpperCase();
    if (!/^[A-Z][A-Z\s,，、/;&+]*$/.test(text)) return [];
    const letters = [...new Set(text.match(/[A-Z]/g) ?? [])];
    const valid = new Set(validLetters.map((letter) => String(letter).toUpperCase()));
    return setSubset(letters, valid) ? letters : [];
  }
  function setSubset(values, valid) {
    return values.every((value) => valid.has(value));
  }
  function lettersFromOptionText(answer, question) {
    const text = String(answer ?? "").trim();
    if (!text) return [];
    const lowered = collapseSpaces(text.toLowerCase());
    const hits = [];
    for (const option of question.options ?? []) {
      let body = String(option.text ?? "").trim().toLowerCase();
      if (body.length < 6) continue;
      body = collapseSpaces(body);
      const head = body.slice(0, 40);
      if (head && lowered.includes(head)) hits.push(String(option.letter).toUpperCase());
    }
    return [...new Set(hits)];
  }
  function parseSortingOrder(answer, validLetters) {
    const valid = validLetters.filter(Boolean).map((letter) => String(letter).toUpperCase());
    const validSet = new Set(valid);
    if (!valid.length) return [];
    let upper = String(answer ?? "").toUpperCase();
    const single = /^\s*\d+\s*[.、:：)\]]\s*([A-Z][A-Z\s,，、;；>→-]*)\s*$/.exec(upper);
    if (single) upper = single[1];
    const numbered = [...upper.matchAll(/\d+\s*[.、)\]]\s*([A-Z])\b/g)].map((m) => m[1]);
    let candidates = numbered.length ? numbered : [...upper.matchAll(/\b([A-Z])\b/g)].map((m) => m[1]);
    if (candidates.length < valid.length) {
      for (const chunk of upper.matchAll(/[A-Z]+/g)) {
        const letters = [...chunk[0]].filter((ch) => validSet.has(ch));
        if (letters.length >= valid.length) {
          candidates = letters;
          break;
        }
      }
    }
    const order = [];
    for (const letter of candidates) {
      const upperLetter = letter.toUpperCase();
      if (validSet.has(upperLetter) && !order.includes(upperLetter)) order.push(upperLetter);
    }
    return order.length === valid.length ? order : [];
  }
  function parseMatchingLetters(answer, total, pool) {
    const raw = String(answer ?? "");
    const valid = new Set(
      (pool.length ? pool : [..."ABCDEFGH"]).map((letter) => String(letter).toUpperCase()).filter((letter) => letter.trim())
    );
    const numbered = /* @__PURE__ */ new Map();
    const numberedRe = /(?:^|[\s,;，；、])(\d{1,2})\s*[.、:：)）=\-]\s*([A-Za-z])(?=$|[\s,.;:：，；、)）\]\n（(])/g;
    for (const match of raw.matchAll(numberedRe)) {
      const index = Number(match[1]) - 1;
      const letter = match[2];
      const upper = letter.toUpperCase();
      if (index < 0 || index >= total || !valid.has(upper)) continue;
      const tail = raw.slice((match.index ?? 0) + match[0].length, (match.index ?? 0) + match[0].length + 24);
      if (letter === "a" && /^[ \t]+[a-z]{2,}/.test(tail)) continue;
      if (!numbered.has(index)) numbered.set(index, upper);
    }
    if (numbered.size) {
      return Array.from({ length: total }, (_, index) => numbered.get(index) ?? "");
    }
    const seq = [];
    for (const line of raw.split(/\r?\n/)) {
      const cleaned = line.trim().replace(/^(?:答案|参考答案|Answer|Answers|Result)\s*[：:]\s*/i, "").trim();
      if (!cleaned) continue;
      if (/^[A-Z]{2,}$/.test(cleaned) && [...cleaned].every((ch) => valid.has(ch))) {
        seq.push(...cleaned);
        continue;
      }
      if (/^[a-z]{2,}$/.test(cleaned) && cleaned.length === total && [...cleaned].every((ch) => valid.has(ch.toUpperCase()))) {
        seq.push(...cleaned.toUpperCase());
        continue;
      }
      if (/[A-Za-z]{2,}/.test(cleaned)) continue;
      for (const match of cleaned.matchAll(/(?<![A-Za-z])([A-Za-z])(?![A-Za-z])/g)) {
        const upper = match[1].toUpperCase();
        if (valid.has(upper)) seq.push(upper);
      }
    }
    const trimmed = seq.length >= total ? seq.slice(0, total) : seq;
    return trimmed.length ? trimmed : [];
  }
  function parseParagraphLetters(answer, total, pool) {
    const text = String(answer ?? "").toUpperCase();
    const valid = new Set(pool.map((letter) => String(letter).toUpperCase()));
    const found = /* @__PURE__ */ new Map();
    const numberedRe = /(?:^|[\s,;，；])(\d{1,2})\s*[.、:：)）=\-]?\s*([A-Z])(?![A-Z])/g;
    for (const match of text.matchAll(numberedRe)) {
      const index = Number(match[1]) - 1;
      const letter = match[2];
      if (index >= 0 && index < total && valid.has(letter) && !found.has(index)) {
        found.set(index, letter);
      }
    }
    if (found.size) {
      return Array.from({ length: total }, (_, index) => found.get(index) ?? "");
    }
    const seq = [...text.matchAll(/(?<![A-Z])([A-Z])(?![A-Z])/g)].map((match) => match[1]).filter((letter) => valid.has(letter));
    return seq.concat(new Array(total).fill("")).slice(0, total);
  }
  function parseLinkAnswer(answer, promptCount, optionCount) {
    const pairs = [];
    const seen = /* @__PURE__ */ new Set();
    for (const match of String(answer ?? "").matchAll(/(\d+)\s*[.\-:：)）]?\s*([A-Za-z])/g)) {
      const index = Number(match[1]) - 1;
      const position = match[2].toUpperCase().charCodeAt(0) - 65;
      if (!(index >= 0 && index < promptCount && position >= 0 && position < optionCount)) continue;
      if (seen.has(index)) continue;
      seen.add(index);
      pairs.push([index, match[2].toUpperCase()]);
    }
    return pairs;
  }
  function extractSingleAnswer(aiResponse, questionNumber) {
    const text = String(aiResponse ?? "");
    const answer = extractAnswerByNumber(text, questionNumber);
    if (answer) return answer;
    if (new RegExp(`${REFERENCE_WORD_GUARD}(?:${NUMBER_PREFIX_PATTERN})`, "i").test(text)) return "";
    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
    if (questionNumber >= 1 && questionNumber <= lines.length) return lines[questionNumber - 1];
    return "";
  }
  function cleanDirectTextAnswer(answer) {
    let text = String(answer ?? "").trim();
    text = text.replace(/^(My voice文字作答|简答题|答案|Answer)[：:]\s*/i, "");
    text = text.replace(/^\d+\s*[.、)\]]\s*/, "");
    return text.trim();
  }
  function limitTextAnswer(answer, maxChars) {
    const text = String(answer ?? "").replace(/\s+/g, " ").trim();
    if (text.length <= maxChars) return text;
    const clipped = text.slice(0, maxChars).replace(/\s+$/, "");
    const sentenceEnd = Math.max(
      clipped.lastIndexOf("."),
      clipped.lastIndexOf("!"),
      clipped.lastIndexOf("?")
    );
    if (sentenceEnd >= maxChars * 0.6) return clipped.slice(0, sentenceEnd + 1);
    return clipped;
  }
  function stripGivenPrefix(hint, answer) {
    const text = String(answer ?? "").trim();
    const prefix = String(hint ?? "").trim();
    if (!text || !prefix) return text;
    if (text.length > prefix.length && text.slice(0, prefix.length).toLowerCase() === prefix.toLowerCase()) {
      return text.slice(prefix.length).replace(/^\s+/, "");
    }
    return text;
  }
  function looksLikeGivenPrefix(hint) {
    const text = String(hint ?? "").trim();
    if (!text || text.length > 5) return false;
    if (PREFIX_STOPWORDS.has(text.toLowerCase())) return false;
    return /^[A-Za-z][A-Za-z'\-]*$/.test(text);
  }
  function extractCjkHints(text) {
    CJK_HINT_PATTERN.lastIndex = 0;
    return [...String(text ?? "").matchAll(CJK_HINT_PATTERN)].map((match) => match[1].trim()).filter(Boolean);
  }
  function blankCjkHints(question) {
    const inputs = question?.inputs ?? [];
    const count = inputs.length;
    if (count <= 0) return [];
    const aligned = [];
    for (const blank of (question?.banked_blanks ?? []).slice(0, count)) {
      const around = `${String(blank.right_context ?? "")} ${String(
        blank.context ?? ""
      )}`;
      const found = extractCjkHints(around);
      aligned.push(found[0] ?? "");
    }
    if (aligned.length === count && aligned.every(Boolean)) return aligned;
    const hints = extractCjkHints(question?.text ?? "");
    return hints.length === count ? hints : [];
  }
  function isExpressionBankQuestion(question) {
    const text = `${question?.directions ?? ""}
${question?.text ?? ""}`;
    if (EXPRESSION_BANK_PATTERN.test(text)) return true;
    return EXPRESSION_FORM_PATTERN.test(text) && EXPRESSION_ONCE_PATTERN.test(text);
  }
  function matchToOption(answer, options, isPhraseMode2, allowRewrite = true) {
    if (!answer || !options?.length) return null;
    const answerLower = answer.toLowerCase().trim();
    if (!answerLower) return null;
    const validOptions = options.filter(
      (option) => typeof option === "string" && option.trim() !== ""
    );
    if (!validOptions.length) return null;
    for (const option of validOptions) {
      if (option.toLowerCase().trim() === answerLower) {
        return allowRewrite ? option : answer;
      }
    }
    if (isPhraseMode2) {
      for (const option of validOptions) {
        const optLower = option.toLowerCase().trim();
        if (optLower.includes("...") || optLower.includes("…") || optLower.includes("_")) {
          const parts = optLower.split(/\.\.\.|…|_/).map((part) => part.trim()).filter(Boolean);
          for (const part of parts) {
            if (part.length >= 2 && (answerLower.startsWith(part.slice(0, 3)) || part.startsWith(answerLower.slice(0, 3)))) {
              return answer;
            }
          }
          continue;
        }
        if (answerLower.length >= 4 && optLower.includes(answerLower)) {
          if (!allowRewrite) continue;
          return option;
        }
        if (optLower && answerLower.includes(optLower)) return answer;
      }
      return null;
    }
    for (const option of validOptions) {
      const optLower = option.toLowerCase().trim();
      if (optLower.length < 2) continue;
      if (answerLower.startsWith(optLower.slice(0, 3))) {
        const stem = optLower.slice(0, -1);
        const forms = [
          `${optLower}s`,
          `${optLower}es`,
          `${optLower}d`,
          `${optLower}ed`,
          `${optLower}ing`,
          `${stem}ies`,
          `${stem}ied`,
          `${stem}ing`,
          `${optLower}${optLower.slice(-1)}ed`,
          `${optLower}${optLower.slice(-1)}ing`
        ];
        if (forms.includes(answerLower)) return answer;
      }
      if (answerLower.length >= 2 && optLower.startsWith(answerLower.slice(0, 3))) {
        const forms = [
          `${answerLower}s`,
          `${answerLower}es`,
          `${answerLower}d`,
          `${answerLower}ed`,
          `${answerLower}ing`
        ];
        if (forms.includes(optLower)) return option;
      }
    }
    return null;
  }
  var PARTICIPLE_REPLACEMENTS = {
    go: "going",
    have: "having",
    get: "getting",
    meet: "meeting",
    visit: "visiting",
    watch: "watching",
    see: "seeing",
    start: "starting"
  };
  function listeningLeftExpectsIng(leftContext) {
    const left = leftContext.trim().toLowerCase();
    return /\b(?:i'm|we're|you're|they're|he's|she's|is|are|am)\s*$/.test(left);
  }
  function toPresentParticiplePhrase(answer) {
    const match = /^([A-Za-z]+)\b(.*)$/.exec(answer.trim());
    if (!match) return answer;
    const verb = match[1];
    const rest = match[2];
    const lower = verb.toLowerCase();
    if (lower.endsWith("ing")) return answer;
    const replacement = PARTICIPLE_REPLACEMENTS[lower];
    if (!replacement) return answer;
    const cased = /^[A-Z]/.test(verb) ? replacement.charAt(0).toUpperCase() + replacement.slice(1) : replacement;
    return cased + rest;
  }
  function normalizeListeningBlankAnswer(blankInfo, answer) {
    let ans = cleanExtractedAnswer(answer).replace(/\s+/g, " ").trim();
    const left = String(blankInfo?.left_context ?? "").toLowerCase();
    const right = String(blankInfo?.right_context ?? "").toLowerCase();
    const prepMatch = /\b(to|for|at|in|on)\s*$/.exec(left);
    if (prepMatch) {
      ans = ans.replace(new RegExp(`^${prepMatch[1]}\\s+`, "i"), "").trim();
    }
    if (right.startsWith("at ") || right.startsWith("at the ")) {
      ans = ans.replace(/\s+at\s+.+$/i, "").trim();
    }
    if (right.startsWith("in ") || right.startsWith("in the ")) {
      ans = ans.replace(/\s+in\s+.+$/i, "").trim();
    }
    if (ans.split(/\s+/).filter(Boolean).length > 8) {
      for (const connector of ["at", "in", "to", "and"]) {
        const splitMatch = new RegExp(`\\s+${connector}\\s+`, "i").exec(ans);
        if (splitMatch) {
          ans = ans.slice(0, splitMatch.index).trim();
          break;
        }
      }
    }
    if (listeningLeftExpectsIng(left)) ans = toPresentParticiplePhrase(ans);
    return ans;
  }
  function cleanSpeechScript(text) {
    let value = String(text ?? "").trim();
    value = value.replace(/^```[a-zA-Z]*\s*|\s*```$/g, "").trim();
    value = value.replace(/^(口语稿|参考答案|Answer|Script)\s*[:：]\s*/i, "");
    value = value.replace(/[*_`#>]+/g, " ");
    return value.replace(/\s+/g, " ").trim();
  }
  function detectTranslationDirection(questionText, directions = "") {
    const text = String(questionText ?? "");
    const combined = String(directions ?? "");
    const dirToEn = /into\s+english|(?:翻?译[成为]|汉译|中译)英[文语]?/i.test(combined);
    const dirToZh = /into\s+chinese|(?:翻?译[成为]|英译)[中汉][文语]?/i.test(combined);
    if (dirToEn && !dirToZh) return "en";
    if (dirToZh && !dirToEn) return "zh";
    if (/(?:翻?译[成为]|汉译|中译)英[文语]?/.test(text)) return "en";
    if (/(?:翻?译[成为]|英译)[中汉][文语]?/.test(text)) return "zh";
    if (/translat|翻译/i.test(combined)) return CJK_CHAR_PATTERN.test(text) ? "generic" : "zh";
    return "";
  }
  function capitalizeSentenceStartIfNeeded(text, values) {
    return values.map((value, index) => {
      const marker = `(${index + 1})`;
      const position = String(text ?? "").indexOf(marker);
      if (position < 0) return value;
      let needsCapital = position === 0;
      if (!needsCapital) {
        const prefix = String(text ?? "").slice(0, position).replace(/\s+$/, "");
        needsCapital = !prefix || ".!?;:。！？；：".includes(prefix[prefix.length - 1]);
      }
      if (needsCapital && value && /^\p{L}$/u.test(value[0])) {
        return value[0].toUpperCase() + value.slice(1);
      }
      return value;
    });
  }

  // src/core/accuracyControl.ts
  var OBJECTIVE_TYPE_NAMES = /* @__PURE__ */ new Set([
    "SINGLE_CHOICE",
    "LISTENING_CHOICE",
    "VIDEO_CHOICE",
    "VOCABULARY_TEST",
    "MULTIPLE_CHOICE",
    "TRUE_FALSE",
    "SORTING",
    "MATCHING",
    "PARAGRAPH_MATCH",
    "LINK_MATCH",
    "DROPDOWN_SELECT",
    "BANKED_CLOZE",
    "FILL_IN",
    "LISTENING_FILL_IN"
  ]);
  var RANGE_PATTERN = /^\s*(\d+(?:\.\d+)?)\s*%?\s*(?:[-~–—]\s*(\d+(?:\.\d+)?)\s*%?)?\s*$/;
  var DefaultAccuracyRng = class {
    next() {
      return Math.random();
    }
    pick(values) {
      return values[Math.floor(this.next() * values.length)];
    }
    sampleRange(n, k) {
      const pool = Array.from({ length: Math.max(0, n) }, (_, index) => index);
      const count = clamp(truncInt(k), 0, pool.length);
      for (let i = 0; i < count; i += 1) {
        const j = i + Math.floor(this.next() * (pool.length - i));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      return pool.slice(0, count);
    }
  };
  var defaultAccuracyRng = new DefaultAccuracyRng();
  function fmtNumber(value) {
    const rounded = pythonRound(value, 2);
    if (Number.isInteger(rounded)) return String(truncInt(rounded));
    return formatG(rounded);
  }
  function parseTargetAccuracy(raw) {
    if (raw === null || raw === void 0) return [100, 100, "100"];
    if (typeof raw === "string" && !raw.trim()) return [100, 100, "100"];
    if (typeof raw === "boolean") {
      throw new Error("目标正确率必须是 0–100 的数值或区间（如 85 或 80-90）");
    }
    if (typeof raw === "number") {
      if (!Number.isFinite(raw) || raw < 0 || raw > 100) {
        throw new Error("目标正确率必须是 0–100 之间的数值");
      }
      const value = pythonRound(raw, 2);
      return [value, value, fmtNumber(value)];
    }
    const text = String(raw).trim();
    const match = RANGE_PATTERN.exec(text);
    if (!match) {
      throw new Error("目标正确率必须是 0–100 的数值或区间（如 85 或 80-90）");
    }
    const low = Number(match[1]);
    const high = match[2] !== void 0 ? Number(match[2]) : low;
    if (!Number.isFinite(low) || !Number.isFinite(high)) {
      throw new Error("目标正确率必须是 0–100 之间的数值");
    }
    if (!(low >= 0 && low <= high && high <= 100)) {
      throw new Error("目标正确率区间需满足 0 ≤ 下限 ≤ 上限 ≤ 100");
    }
    const roundedLow = pythonRound(low, 2);
    const roundedHigh = pythonRound(high, 2);
    const canonical = roundedLow === roundedHigh ? fmtNumber(roundedLow) : `${fmtNumber(roundedLow)}-${fmtNumber(roundedHigh)}`;
    return [roundedLow, roundedHigh, canonical];
  }
  function effectiveScoreThreshold(scoreThreshold, targetRange, options) {
    if (options.isRecordOrSubjective) return Number(options.recordScoreThreshold);
    const [low, high] = targetRange;
    if (low >= 100 && high >= 100) return Number(scoreThreshold);
    const tolerance = options.tolerance ?? 10;
    return Math.min(Number(scoreThreshold), Math.max(0, low - tolerance));
  }
  var INVISIBLE_OR_CTRL_RE = /[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+/g;
  function normalizeTrueFalse(answer) {
    let raw = String(answer ?? "").replace(INVISIBLE_OR_CTRL_RE, "").trim();
    if (!raw) return "";
    const labeledMatches = [
      ...raw.matchAll(/(?:^|\n)\s*(?:答案|Answer)\s*[：:]\s*(.+)/gi)
    ];
    if (labeledMatches.length) {
      raw = labeledMatches[labeledMatches.length - 1][1].trim();
    }
    const stripped = raw.replace(/^(?:[\(\（]\s*\d+\s*[\)\）]|\d+\s*[.、:：)）\]])\s*/, "").trim();
    const compact = stripped.replace(/\s+/g, "");
    const upper = stripped.toUpperCase();
    const leadingEn = /^(TRUE|FALSE|T|F)(?=$|[\s,.;:：，。、!！)）\]（(—\-])/.exec(upper);
    if (leadingEn) {
      return leadingEn[1] === "TRUE" || leadingEn[1] === "T" ? "T" : "F";
    }
    if (/^(?:不|非|并非|未|没|没有|不是)\s*(?:完全)?\s*(?:正确|对|是|真)/.test(compact) || /^(?:错误|错|否|×|不对|假)(?=$|[，。、；：,.;:!?！？)）\]（(—\-])/.test(compact)) {
      return "F";
    }
    if (/^(?:正确|对|是|√|真)(?=$|[，。、；：,.;:!?！？)）\]（(—\-])/.test(compact)) {
      return "T";
    }
    if (/(?:不|非|并非|未|没|没有|不是)\s*(?:完全)?\s*(?:正确|对|是|真)/.test(compact) || compact.includes("错误") || ["错", "否", "×", "不对", "假", "不是"].includes(compact.replace(/[。.]+$/, "")) || /\b(?:NOT\s*[-_]?\s*(?:TRUE|T)|ISN['’]?T\s+TRUE|UNTRUE|INCORRECT|FALSE)\b/.test(upper)) {
      return "F";
    }
    if (compact.includes("正确") || ["对", "是", "√", "真"].includes(compact.replace(/[。.]+$/, ""))) {
      return "T";
    }
    const text = upper.replace(/^[\d\s.、):：\]]+/, "");
    const match = /(?<![A-Z])(TRUE|FALSE|T|F)(?![A-Z])/.exec(text);
    if (!match) return "";
    return match[1] === "TRUE" || match[1] === "T" ? "T" : "F";
  }
  function optionLetters(question) {
    return (question.options ?? []).map(
      (option, index) => String(option.letter || String.fromCharCode(65 + index)).toUpperCase()
    );
  }
  function formatNumbered(values) {
    return values.map((value, index) => value ? `${index + 1}.${value}` : "").filter(Boolean).join(" ");
  }
  function parseNumberedLetters(answer, total, pool) {
    return parseParagraphLetters(answer, total, pool);
  }
  function inspectItem(question, answer) {
    if (!answer || !String(answer).trim()) return null;
    const qName = questionTypeName(question);
    if (!OBJECTIVE_TYPE_NAMES.has(qName)) return null;
    if (question.is_evaluation) return null;
    if (["SINGLE_CHOICE", "LISTENING_CHOICE", "VIDEO_CHOICE", "VOCABULARY_TEST"].includes(qName)) {
      const valid = optionLetters(question);
      if (valid.length < 2) return null;
      const letters = parseChoiceLetters(answer, valid);
      if (letters.length !== 1) return null;
      return { kind: "single_choice", valid, current: letters[0], perturbable: [0] };
    }
    if (qName === "TRUE_FALSE") {
      const letter = normalizeTrueFalse(answer);
      if (letter !== "T" && letter !== "F") return null;
      return { kind: "true_false", current: letter, perturbable: [0] };
    }
    if (qName === "MULTIPLE_CHOICE") {
      const valid = optionLetters(question);
      if (valid.length < 2) return null;
      const letters = parseChoiceLetters(answer, valid);
      if (!letters.length) return null;
      return { kind: "multiple_choice", valid, current: letters, perturbable: [0] };
    }
    if (qName === "SORTING") {
      const valid = optionLetters(question);
      const order = parseSortingOrder(answer, valid);
      if (order.length < 2) return null;
      return { kind: "sorting", order, perturbable: [0] };
    }
    if (qName === "MATCHING" || qName === "PARAGRAPH_MATCH") {
      const inputs = question.inputs ?? [];
      const blanks = question.banked_blanks ?? [];
      const total = inputs.length || blanks.length;
      if (total <= 0) return null;
      let pool;
      if (qName === "MATCHING") {
        pool = (question.options ?? []).map((option) => String(option.letter ?? "").toUpperCase()).filter(Boolean);
        if (!pool.length) {
          pool = (question.banked_options ?? []).map((value) => String(value).toUpperCase());
        }
        if (!pool.length) pool = [..."ABCDEF"];
      } else {
        pool = (question.banked_options ?? []).map((value) => String(value).toUpperCase());
        if (!pool.length) pool = [..."ABCDEFGHIJKLMNO"];
      }
      if (pool.length < 2) return null;
      const letters = parseNumberedLetters(answer, total, pool);
      if (!letters.some(Boolean)) return null;
      return {
        kind: "letter_blanks",
        pool,
        values: letters,
        perturbable: letters.map((value, index) => value ? index : -1).filter((index) => index >= 0)
      };
    }
    if (qName === "LINK_MATCH") {
      const linkItems = (question.link_items ?? []).filter(
        (item) => Boolean(item) && typeof item === "object"
      );
      const prompts = linkItems.filter((item) => item.side === "right");
      const options = linkItems.filter((item) => item.side === "left");
      if (prompts.length < 1 || options.length < 2) return null;
      const pairs = parseLinkAnswer(answer, prompts.length, options.length);
      if (!pairs.length) return null;
      return {
        kind: "link_match",
        pairs,
        option_count: options.length,
        perturbable: pairs.map((_, index) => index)
      };
    }
    if (qName === "DROPDOWN_SELECT") {
      const blanks = question.banked_blanks ?? [];
      const count = blanks.length || questionAnswerCount(question);
      if (count <= 0) return null;
      const values = parseBankedAnswer(answer, count);
      if (values.length !== count || !values.some(Boolean)) return null;
      const globalPool = (question.banked_options ?? []).map((option) => String(option).trim()).filter(Boolean);
      const pools = [];
      const perturbable = [];
      for (let index = 0; index < count; index += 1) {
        const blank = blanks[index];
        const blankOptions = blank && typeof blank === "object" && Array.isArray(blank.options) ? blank.options.map((option) => String(option).trim()).filter(Boolean) : [];
        const pool = blankOptions.length ? blankOptions : globalPool;
        pools.push(pool);
        const value = values[index].trim();
        if (value && pool.some((option) => option.toLowerCase() !== value.toLowerCase())) {
          perturbable.push(index);
        }
      }
      if (!perturbable.length) return null;
      return { kind: "dropdown", values, pools, perturbable };
    }
    if (["BANKED_CLOZE", "FILL_IN", "LISTENING_FILL_IN"].includes(qName)) {
      const blanks = question.banked_blanks ?? [];
      const count = qName === "BANKED_CLOZE" && blanks.length ? blanks.length : questionAnswerCount(question) || blanks.length;
      if (count <= 0) return null;
      const values = parseBankedAnswer(answer, count);
      if (values.length !== count || !values.some(Boolean)) return null;
      const hints = Array.from({ length: count }, (_, index) => {
        const blank = blanks[index];
        return blank && typeof blank === "object" ? String(blank.hint ?? "").trim() : "";
      });
      const pool = (question.banked_options ?? []).map((option) => String(option).trim()).filter(Boolean);
      const perturbable = values.map((value, index) => value.trim() ? index : -1).filter((index) => index >= 0);
      if (!perturbable.length) return null;
      return { kind: "text_blanks", values, hints, pool, perturbable };
    }
    return null;
  }
  var AccuracyController = class _AccuracyController {
    low;
    high;
    rng;
    _debt = 0;
    _log;
    constructor(low = 100, high = 100, rng = defaultAccuracyRng, log = () => void 0) {
      this.low = Number(low);
      this.high = Number(high);
      this.rng = rng;
      this._log = log;
    }
    static fromConfigValue(raw, rng) {
      const [low, high] = parseTargetAccuracy(raw);
      return new _AccuracyController(low, high, rng ?? defaultAccuracyRng);
    }
    get enabled() {
      return this.low < 100 || this.high < 100;
    }
    get targetRange() {
      return [this.low, this.high];
    }
    get label() {
      if (this.low === this.high) return `${fmtNumber(this.low)}%`;
      return `${fmtNumber(this.low)}–${fmtNumber(this.high)}%`;
    }
    get debt() {
      return this._debt;
    }
    reset() {
      this._debt = 0;
    }
    planWrongIndices(totalItems, options = {}) {
      const total = truncInt(totalItems);
      if (!this.enabled || total <= 0) return [/* @__PURE__ */ new Set(), 1];
      const rate = (this.low + (this.high - this.low) * this.rng.next()) / 100;
      let wrong;
      if (options.enforceSubmitFloor) {
        const desired = truncInt(pythonRound(total * (1 - rate)));
        if (this.low >= 60) {
          const maxWrong = Math.floor(total * 2 / 5);
          wrong = clamp(desired, 0, maxWrong);
        } else {
          wrong = clamp(desired, 0, total);
        }
      } else {
        const rawWrong = total * (1 - rate) + this._debt;
        wrong = clamp(truncInt(pythonRound(rawWrong)), 0, total);
        this._debt = clamp(rawWrong - wrong, -1, 1);
      }
      const chosen = wrong > 0 ? new Set(this.rng.sampleRange(total, wrong)) : /* @__PURE__ */ new Set();
      return [chosen, rate];
    }
    applyToBlankList(answers, options = {}) {
      const values = [...answers];
      if (!this.enabled || !values.length) return [values, 0];
      const validIndices = values.map((value, index) => String(value ?? "").trim() ? index : -1).filter((index) => index >= 0);
      if (!validIndices.length) return [values, 0];
      const [wrongSlots, rate] = this.planWrongIndices(validIndices.length, {
        enforceSubmitFloor: options.enforceSubmitFloor
      });
      if (!wrongSlots.size) return [values, 0];
      const targetIndices = new Set([...wrongSlots].map((slot) => validIndices[slot]));
      const pool = (options.bankedOptions ?? []).map((option) => String(option).trim()).filter(Boolean);
      const original = [...values];
      let changed = 0;
      for (const index of [...targetIndices].sort((a, b) => a - b)) {
        const hint = options.hints && index < options.hints.length ? options.hints[index] : "";
        const newValue = this.pickWrongBlankValue(original, index, hint, pool);
        if (newValue && newValue.toLowerCase() !== values[index].trim().toLowerCase()) {
          values[index] = newValue;
          changed += 1;
        }
      }
      if (changed) {
        this._log(
          `    正确率控制：目标 ${this.label}（抽样 ${Math.round(rate * 100)}%），本批 ${validIndices.length} 空，刻意错答 ${changed} 空`
        );
      }
      return [values, changed];
    }
    applyToItems(items, options = {}) {
      const outputs = items.map(([, answer]) => answer);
      if (!this.enabled || !items.length) return [outputs, 0];
      const parsedStates = [];
      const atomicEntries = [];
      items.forEach(([question, answer], itemIndex) => {
        const state = inspectItem(question, answer);
        parsedStates.push(state);
        if (!state) return;
        for (const subIndex of state.perturbable) {
          atomicEntries.push({ item_index: itemIndex, sub_index: subIndex });
        }
      });
      const totalUnits = atomicEntries.length;
      if (totalUnits === 0) return [outputs, 0];
      const [wrongSlots, rate] = this.planWrongIndices(totalUnits, {
        enforceSubmitFloor: options.enforceSubmitFloor
      });
      if (!wrongSlots.size) return [outputs, 0];
      const selectedByItem = /* @__PURE__ */ new Map();
      for (const slot of [...wrongSlots].sort((a, b) => a - b)) {
        const entry = atomicEntries[slot];
        if (!entry) continue;
        const list = selectedByItem.get(entry.item_index) ?? [];
        list.push(entry.sub_index);
        selectedByItem.set(entry.item_index, list);
      }
      let changedUnits = 0;
      for (const [itemIndex, subIndices] of selectedByItem) {
        const state = parsedStates[itemIndex];
        if (!state) continue;
        const [newAnswer, delta] = this.applyItemPerturbation(state, subIndices, {
          enforceSubmitFloor: Boolean(options.enforceSubmitFloor),
          totalUnits,
          alreadyChanged: changedUnits
        });
        if (delta > 0 && newAnswer) {
          outputs[itemIndex] = newAnswer;
          changedUnits += delta;
        }
      }
      if (changedUnits) {
        this._log(
          `    正确率控制：目标 ${this.label}（抽样 ${Math.round(rate * 100)}%），共 ${totalUnits} 项客观小题，刻意错答 ${changedUnits} 项`
        );
      }
      return [outputs, changedUnits];
    }
    applyItemPerturbation(state, subIndices, context) {
      switch (state.kind) {
        case "single_choice": {
          const alternatives = state.valid.filter((letter) => letter !== state.current);
          if (!alternatives.length) return ["", 0];
          return [this.rng.pick(alternatives), 1];
        }
        case "true_false":
          return [state.current === "T" ? "F" : "T", 1];
        case "multiple_choice": {
          const selected = [...state.current];
          const unselected = state.valid.filter((letter) => !selected.includes(letter));
          const choices = [];
          if (selected.length >= 2) {
            const drop = this.rng.pick(selected);
            choices.push(selected.filter((letter) => letter !== drop));
          }
          if (unselected.length) {
            const add = this.rng.pick(unselected);
            choices.push([...selected, add]);
            if (selected.length === 1) choices.push([add]);
          }
          if (!choices.length) return ["", 0];
          const picked = [...this.rng.pick(choices)].sort();
          return [picked.join(""), 1];
        }
        case "sorting": {
          const order = [...state.order];
          const position = Math.min(
            order.length - 2,
            Math.floor(this.rng.next() * (order.length - 1))
          );
          [order[position], order[position + 1]] = [order[position + 1], order[position]];
          return [order.join(" "), 1];
        }
        case "letter_blanks": {
          const values = [...state.values];
          let changed = 0;
          for (const index of subIndices) {
            const alternatives = state.pool.filter((letter) => letter !== values[index]);
            if (alternatives.length) {
              values[index] = this.rng.pick(alternatives);
              changed += 1;
            }
          }
          return [formatNumbered(values), changed];
        }
        case "link_match": {
          const pairs = state.pairs.map(([index, letter]) => [index, letter]);
          const optionLetters3 = Array.from(
            { length: state.option_count },
            (_, index) => String.fromCharCode(65 + index)
          );
          const used = new Set(pairs.map(([, letter]) => letter));
          const unused = optionLetters3.filter((letter) => !used.has(letter));
          const targets = [...subIndices];
          if (targets.length >= 2) {
            const assigned = targets.map((index) => pairs[index][1]);
            const rotated = [...assigned.slice(1), assigned[0]];
            targets.forEach((index, slot) => {
              pairs[index] = [pairs[index][0], rotated[slot]];
            });
            return [formatLinkPairs(pairs), targets.length];
          }
          if (targets.length === 1) {
            const index = targets[0];
            if (unused.length) {
              pairs[index] = [pairs[index][0], this.rng.pick(unused)];
              return [formatLinkPairs(pairs), 1];
            }
            if (pairs.length >= 2) {
              const maxWrong = context.enforceSubmitFloor && this.low >= 60 ? Math.floor(context.totalUnits * 2 / 5) : context.totalUnits;
              if (context.alreadyChanged + 2 <= maxWrong) {
                const others = pairs.map((_, position) => position).filter((position) => position !== index);
                const other = this.rng.pick(others);
                const [indexP, indexLetter] = pairs[index];
                const [otherP, otherLetter] = pairs[other];
                pairs[index] = [indexP, otherLetter];
                pairs[other] = [otherP, indexLetter];
                return [formatLinkPairs(pairs), 2];
              }
            }
          }
          return ["", 0];
        }
        case "dropdown": {
          const values = [...state.values];
          let changed = 0;
          for (const index of subIndices) {
            const alternatives = state.pools[index].filter(
              (option) => option.toLowerCase() !== values[index].trim().toLowerCase()
            );
            if (alternatives.length) {
              values[index] = this.rng.pick(alternatives);
              changed += 1;
            }
          }
          return [formatNumbered(values), changed];
        }
        case "text_blanks": {
          const originalValues = [...state.values];
          const values = [...originalValues];
          let changed = 0;
          for (const index of subIndices) {
            const newValue = this.pickWrongBlankValue(
              originalValues,
              index,
              state.hints[index],
              state.pool
            );
            if (newValue && newValue.toLowerCase() !== values[index].trim().toLowerCase()) {
              values[index] = newValue;
              changed += 1;
            }
          }
          return [formatNumbered(values), changed];
        }
        default:
          return ["", 0];
      }
    }
    pickWrongBlankValue(values, index, hint, pool) {
      return pickWrongBlankValue(values, index, hint, pool, this.rng);
    }
  };
  function pickWrongBlankValue(values, index, hint, pool, rng = defaultAccuracyRng) {
    const current = String(values[index] ?? "").trim();
    if (!current) return current;
    const prefix = String(hint ?? "").trim().toLowerCase();
    const isNumeric = /\d/.test(current) && !/[A-Za-z]/.test(current);
    const compatible = (candidate) => {
      const cand = String(candidate ?? "").trim();
      if (!cand || cand.toLowerCase() === current.toLowerCase()) return false;
      const candNumeric = /\d/.test(cand) && !/[A-Za-z]/.test(cand);
      if (isNumeric !== candNumeric) return false;
      if (prefix) return cand.length > prefix.length && cand.toLowerCase().startsWith(prefix);
      return true;
    };
    const poolAlternatives = pool.filter(compatible);
    if (poolAlternatives.length) return rng.pick(poolAlternatives);
    const peerAlternatives = values.map((value, position) => ({ value: String(value ?? "").trim(), position })).filter(({ value, position }) => position !== index && compatible(value)).map(({ value }) => value);
    if (peerAlternatives.length) return rng.pick(peerAlternatives);
    return perturbFreeText(current, hint, rng);
  }
  function formatLinkPairs(pairs) {
    return pairs.map(([, letter], index) => `${index + 1}.${letter}`).join(" ");
  }
  function perturbFreeText(value, hint, rng) {
    const raw = String(value ?? "").trim();
    if (!raw) return raw;
    const prefix = String(hint ?? "").trim();
    let keepPrefix = "";
    let mutable = raw;
    if (prefix && raw.length > prefix.length && raw.slice(0, prefix.length).toLowerCase() === prefix.toLowerCase()) {
      keepPrefix = raw.slice(0, prefix.length);
      mutable = raw.slice(prefix.length);
    }
    const numeric = /\d+/.exec(mutable);
    if (numeric && !/[A-Za-z]/.test(mutable)) {
      const shifted = String(Number.parseInt(numeric[0], 10) + 1);
      return keepPrefix + mutable.slice(0, numeric.index) + shifted + mutable.slice(numeric.index + numeric[0].length);
    }
    const words = [...mutable.matchAll(/[A-Za-z]+/g)];
    if (words.length) {
      let target = words[0];
      for (const word of words) if (word[0].length > target[0].length) target = word;
      const original = target[0];
      const mutated = mutateWord(original, rng);
      if (mutated.toLowerCase() !== original.toLowerCase()) {
        return keepPrefix + mutable.slice(0, target.index) + mutated + mutable.slice(target.index + original.length);
      }
    }
    const suffix = mutable.toLowerCase().endsWith("s") ? "e" : "s";
    return keepPrefix + mutable + suffix;
  }
  function mutateWord(word, rng) {
    const text = String(word ?? "");
    if (text.length >= 4) {
      const swapPositions = [];
      for (let i = 1; i < text.length - 2; i += 1) {
        if (text[i].toLowerCase() !== text[i + 1].toLowerCase()) swapPositions.push(i);
      }
      if (swapPositions.length) {
        const position = rng.pick(swapPositions);
        return text.slice(0, position) + text[position + 1] + text[position] + text.slice(position + 2);
      }
    }
    if (text.length >= 2) {
      const vowelMap = { a: "e", e: "a", i: "o", o: "i", u: "a" };
      for (let index = text.length - 1; index >= 0; index -= 1) {
        const lower = text[index].toLowerCase();
        if (lower in vowelMap) {
          let replacement = vowelMap[lower];
          if (text[index] === text[index].toUpperCase() && text[index] !== text[index].toLowerCase()) {
            replacement = replacement.toUpperCase();
          }
          return text.slice(0, index) + replacement + text.slice(index + 1);
        }
      }
      if (text[text.length - 1].toLowerCase() !== "s") {
        return text + (text === text.toUpperCase() ? "S" : "s");
      }
      return text.slice(0, -1);
    }
    return text.toLowerCase() !== "e" ? "e" : "a";
  }

  // src/core/recordSkip.ts
  var SKIP_RECORD_MODES = ["off", "follow_aloud", "all"];
  function normalizeSkipRecordMode(raw) {
    if (raw === null || raw === void 0) return "off";
    if (typeof raw === "boolean") return raw ? "all" : "off";
    const value = String(raw).trim().toLowerCase();
    if (!value) return "off";
    if (SKIP_RECORD_MODES.includes(value)) {
      return value;
    }
    throw new Error("skip_record_mode 必须是 off、follow_aloud 或 all");
  }
  function isRecordQuestion(question) {
    const name = questionTypeName(question);
    return name === "RECORD" || name === "ORAL_ALOUD";
  }
  function asRecordItem(item) {
    return item && typeof item === "object" ? item : {};
  }
  function recordItemsOf(question) {
    const items = question?.record_items;
    return Array.isArray(items) ? items : [];
  }
  function isFollowAloudQuestion(question) {
    const name = questionTypeName(question);
    if (name === "ORAL_ALOUD") return true;
    if (name !== "RECORD") return false;
    const items = recordItemsOf(question);
    if (items.length === 0) return false;
    const first5 = asRecordItem(items[0]);
    if (first5.vocab || first5.role_play) return true;
    const groupType = String(first5.group_type ?? "").trim();
    if (groupType === "vocabulary_group") return true;
    if (groupType === "oral_personal_state_group") {
      return items.some((item) => String(asRecordItem(item).url ?? "").trim() !== "");
    }
    const needsScript = question?.needs_speech_script;
    if (typeof needsScript === "boolean") return !needsScript;
    return !items.some(
      (item) => !String(asRecordItem(item).url ?? "").trim() && !String(asRecordItem(item).text ?? "").trim()
    );
  }
  function shouldSkipRecordQuestion(question, mode) {
    const normalized = normalizeSkipRecordMode(mode);
    if (normalized === "off" || !isRecordQuestion(question)) return false;
    if (normalized === "all") return true;
    return isFollowAloudQuestion(question);
  }
  function shouldSkipPublishGroupFast(groupType, mode) {
    const normalized = normalizeSkipRecordMode(mode);
    if (normalized === "off") return false;
    if (normalized === "all") return true;
    if (String(groupType ?? "").trim() === "vocabulary_group") return true;
    return null;
  }

  // src/core/config.ts
  var CONFIG_STORAGE_KEY = "unipus.config.v1";
  var DEFAULT_CONFIG = {
    api_key: "",
    base_url: "",
    model: "",
    max_tokens: 32768,
    temperature: 0.3,
    record_score_threshold: 70,
    score_threshold: 80,
    target_accuracy: "100",
    skip_record_mode: "off",
    token_full: "",
    debug_mode: false,
    screenshot: false,
    answer_api_enabled: true,
    answer_api_cache: true,
    answer_api_host: "",
    answer_api_secret: "",
    answer_api_open_id: "",
    answer_api_timeout: 30,
    stt_enabled: false,
    stt_base_url: "",
    stt_api_key: "",
    stt_model: "whisper-1",
    tts_engine: "off",
    tts_base_url: "",
    tts_api_key: "",
    tts_model: "tts-1",
    tts_voice: "alloy",
    tts_custom_url: "",
    tts_auto_youdao: true,
    auto_submit: true,
    video_playback_rate: 2,
    exclude_ungraded: false,
    exclude_completed: true,
    vocab_record_enabled: true,
    record_score_gate: true,
    record_pass_score: 80,
    record_gate_rounds: 3,
    record_gate_wait_ms: 9e4,
    role_play_prefer_role: "A",
    no_question_wait_ms: 6e4,
    random_answer_on_open: true,
    review_check_enabled: true,
    review_check_max_rounds: 3,
    /** 每道小题的停留秒数：所有作答页按小题数真实停留，靠停留累计学习时长。 */
    question_dwell_seconds: 30,
    /** 听力题是否把本页 `<audio>` 真正播放一遍（平台按音频时长记听力时长）。 */
    play_page_audio: true,
    /** 平台弹「请休息一会儿」提醒时，点掉「我已知晓」后停手多久。 */
    rest_reminder_enabled: true,
    rest_pause_minutes: 5,
    study_time_enabled: true,
    study_time_minutes_listen_speak: 120,
    study_time_minutes_read_write: 480,
    study_time_minutes_default: 0,
    study_time_strategy: "spread",
    study_time_max_pad_min: 15,
    study_time_keepalive: true
  };
  var STUDY_TIME_STRATEGIES = ["spread", "tail"];
  var TTS_ENGINES = ["baidu", "openai", "custom", "youdao", "off"];
  function asRecord(raw) {
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  }
  function asString(value, fallback) {
    if (value === null || value === void 0) return fallback;
    return String(value).trim();
  }
  function asNumber(value, fallback) {
    if (value === null || value === void 0 || value === "") return fallback;
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
  }
  function asScore(value, fallback, key) {
    if (value === null || value === void 0 || value === "") return fallback;
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0 || num > 100) {
      throw new Error(`${key} 必须是 0–100 之间的分数`);
    }
    return num;
  }
  function validateConfig(raw) {
    const data = asRecord(raw);
    const targetAccuracy = parseTargetAccuracy(data.target_accuracy ?? DEFAULT_CONFIG.target_accuracy)[2];
    const skipMode = normalizeSkipRecordMode(data.skip_record_mode ?? DEFAULT_CONFIG.skip_record_mode);
    const ttsEngineRaw = asString(data.tts_engine, DEFAULT_CONFIG.tts_engine).toLowerCase();
    const ttsEngine = TTS_ENGINES.includes(ttsEngineRaw) ? ttsEngineRaw : DEFAULT_CONFIG.tts_engine;
    const timeoutRaw = asNumber(data.answer_api_timeout, DEFAULT_CONFIG.answer_api_timeout);
    const answerApiTimeout = Math.min(120, Math.max(5, timeoutRaw || DEFAULT_CONFIG.answer_api_timeout));
    const maxTokensRaw = asNumber(data.max_tokens, DEFAULT_CONFIG.max_tokens);
    const maxTokens = maxTokensRaw > 0 ? Math.trunc(maxTokensRaw) : DEFAULT_CONFIG.max_tokens;
    const playbackRaw = asNumber(data.video_playback_rate, DEFAULT_CONFIG.video_playback_rate);
    const playbackRate = Math.min(4, Math.max(0.25, playbackRaw > 0 ? playbackRaw : DEFAULT_CONFIG.video_playback_rate));
    return {
      api_key: asString(data.api_key, DEFAULT_CONFIG.api_key),
      base_url: asString(data.base_url, DEFAULT_CONFIG.base_url),
      model: asString(data.model, DEFAULT_CONFIG.model),
      max_tokens: maxTokens,
      temperature: Math.min(2, Math.max(0, asNumber(data.temperature, DEFAULT_CONFIG.temperature))),
      record_score_threshold: asScore(
        data.record_score_threshold,
        DEFAULT_CONFIG.record_score_threshold,
        "record_score_threshold"
      ),
      score_threshold: asScore(data.score_threshold, DEFAULT_CONFIG.score_threshold, "score_threshold"),
      target_accuracy: targetAccuracy,
      skip_record_mode: skipMode,
      token_full: asString(data.token_full, DEFAULT_CONFIG.token_full),
      debug_mode: truthy(data.debug_mode ?? DEFAULT_CONFIG.debug_mode, DEFAULT_CONFIG.debug_mode),
      screenshot: truthy(data.screenshot ?? DEFAULT_CONFIG.screenshot, DEFAULT_CONFIG.screenshot),
      answer_api_enabled: truthy(
        data.answer_api_enabled ?? DEFAULT_CONFIG.answer_api_enabled,
        DEFAULT_CONFIG.answer_api_enabled
      ),
      answer_api_cache: truthy(
        data.answer_api_cache ?? DEFAULT_CONFIG.answer_api_cache,
        DEFAULT_CONFIG.answer_api_cache
      ),
      answer_api_host: asString(data.answer_api_host, DEFAULT_CONFIG.answer_api_host),
      answer_api_secret: asString(data.answer_api_secret, DEFAULT_CONFIG.answer_api_secret),
      answer_api_open_id: asString(data.answer_api_open_id, DEFAULT_CONFIG.answer_api_open_id),
      answer_api_timeout: answerApiTimeout,
      stt_enabled: truthy(data.stt_enabled ?? DEFAULT_CONFIG.stt_enabled, DEFAULT_CONFIG.stt_enabled),
      stt_base_url: asString(data.stt_base_url, DEFAULT_CONFIG.stt_base_url),
      stt_api_key: asString(data.stt_api_key, DEFAULT_CONFIG.stt_api_key),
      stt_model: asString(data.stt_model, DEFAULT_CONFIG.stt_model),
      tts_engine: ttsEngine,
      tts_base_url: asString(data.tts_base_url, DEFAULT_CONFIG.tts_base_url),
      tts_api_key: asString(data.tts_api_key, DEFAULT_CONFIG.tts_api_key),
      tts_model: asString(data.tts_model, DEFAULT_CONFIG.tts_model),
      tts_voice: asString(data.tts_voice, DEFAULT_CONFIG.tts_voice),
      tts_custom_url: asString(data.tts_custom_url, DEFAULT_CONFIG.tts_custom_url),
      record_score_gate: truthy(
        data.record_score_gate ?? DEFAULT_CONFIG.record_score_gate,
        DEFAULT_CONFIG.record_score_gate
      ),
      record_pass_score: Math.min(
        100,
        Math.max(0, Math.round(asNumber(data.record_pass_score, DEFAULT_CONFIG.record_pass_score)))
      ),
      record_gate_rounds: Math.min(
        10,
        Math.max(0, Math.round(asNumber(data.record_gate_rounds, DEFAULT_CONFIG.record_gate_rounds)))
      ),
      record_gate_wait_ms: Math.min(
        6e5,
        Math.max(5e3, Math.round(asNumber(data.record_gate_wait_ms, DEFAULT_CONFIG.record_gate_wait_ms)))
      ),
      role_play_prefer_role: /^b$/i.test(
        asString(data.role_play_prefer_role, DEFAULT_CONFIG.role_play_prefer_role)
      ) ? "B" : "A",
      tts_auto_youdao: truthy(
        data.tts_auto_youdao ?? DEFAULT_CONFIG.tts_auto_youdao,
        DEFAULT_CONFIG.tts_auto_youdao
      ),
      auto_submit: truthy(data.auto_submit ?? DEFAULT_CONFIG.auto_submit, DEFAULT_CONFIG.auto_submit),
      video_playback_rate: playbackRate,
      exclude_ungraded: truthy(
        data.exclude_ungraded ?? DEFAULT_CONFIG.exclude_ungraded,
        DEFAULT_CONFIG.exclude_ungraded
      ),
      exclude_completed: truthy(
        data.exclude_completed ?? DEFAULT_CONFIG.exclude_completed,
        DEFAULT_CONFIG.exclude_completed
      ),
      vocab_record_enabled: truthy(
        data.vocab_record_enabled ?? DEFAULT_CONFIG.vocab_record_enabled,
        DEFAULT_CONFIG.vocab_record_enabled
      ),
      no_question_wait_ms: Math.max(
        0,
        Math.trunc(asNumber(data.no_question_wait_ms, DEFAULT_CONFIG.no_question_wait_ms))
      ),
      random_answer_on_open: truthy(
        data.random_answer_on_open ?? DEFAULT_CONFIG.random_answer_on_open,
        DEFAULT_CONFIG.random_answer_on_open
      ),
      review_check_enabled: truthy(
        data.review_check_enabled ?? DEFAULT_CONFIG.review_check_enabled,
        DEFAULT_CONFIG.review_check_enabled
      ),
      review_check_max_rounds: Math.min(
        10,
        Math.max(0, Math.trunc(asNumber(data.review_check_max_rounds, DEFAULT_CONFIG.review_check_max_rounds)))
      ),
      question_dwell_seconds: Math.min(
        600,
        Math.max(
          0,
          Math.trunc(
            asNumber(
              data.question_dwell_seconds ?? data.media_wait_per_question_seconds,
              DEFAULT_CONFIG.question_dwell_seconds
            )
          )
        )
      ),
      play_page_audio: truthy(
        data.play_page_audio ?? DEFAULT_CONFIG.play_page_audio,
        DEFAULT_CONFIG.play_page_audio
      ),
      rest_reminder_enabled: truthy(
        data.rest_reminder_enabled ?? DEFAULT_CONFIG.rest_reminder_enabled,
        DEFAULT_CONFIG.rest_reminder_enabled
      ),
      rest_pause_minutes: Math.min(
        60,
        Math.max(
          0,
          Math.trunc(asNumber(data.rest_pause_minutes, DEFAULT_CONFIG.rest_pause_minutes))
        )
      ),
      study_time_enabled: truthy(
        data.study_time_enabled ?? DEFAULT_CONFIG.study_time_enabled,
        DEFAULT_CONFIG.study_time_enabled
      ),
      study_time_minutes_listen_speak: Math.min(
        24 * 60,
        Math.max(0, Math.trunc(asNumber(data.study_time_minutes_listen_speak, DEFAULT_CONFIG.study_time_minutes_listen_speak)))
      ),
      study_time_minutes_read_write: Math.min(
        24 * 60,
        Math.max(0, Math.trunc(asNumber(data.study_time_minutes_read_write, DEFAULT_CONFIG.study_time_minutes_read_write)))
      ),
      study_time_minutes_default: Math.min(
        24 * 60,
        Math.max(0, Math.trunc(asNumber(data.study_time_minutes_default, DEFAULT_CONFIG.study_time_minutes_default)))
      ),
      study_time_strategy: STUDY_TIME_STRATEGIES.includes(
        String(data.study_time_strategy)
      ) ? String(data.study_time_strategy) : DEFAULT_CONFIG.study_time_strategy,
      study_time_max_pad_min: Math.min(
        240,
        Math.max(0, Math.trunc(asNumber(data.study_time_max_pad_min, DEFAULT_CONFIG.study_time_max_pad_min)))
      ),
      study_time_keepalive: truthy(
        data.study_time_keepalive ?? DEFAULT_CONFIG.study_time_keepalive,
        DEFAULT_CONFIG.study_time_keepalive
      )
    };
  }
  function cloneConfig(config = DEFAULT_CONFIG) {
    return { ...config };
  }
  function loadConfig() {
    const raw = gmGetValue(CONFIG_STORAGE_KEY, null);
    if (raw === null || raw === void 0) return cloneConfig();
    if (typeof raw === "string") {
      try {
        return validateConfig(JSON.parse(raw));
      } catch {
        return cloneConfig();
      }
    }
    try {
      return validateConfig(raw);
    } catch {
      return cloneConfig();
    }
  }
  function saveConfig(config) {
    const normalized = validateConfig(config);
    gmSetValue(CONFIG_STORAGE_KEY, normalized);
    return normalized;
  }
  function isAiConfigured(config) {
    if (!config) return false;
    return Boolean(
      String(config.base_url ?? "").trim() && String(config.api_key ?? "").trim() && String(config.model ?? "").trim()
    );
  }

  // src/api/answerApi.ts
  var DEFAULT_SECRET = "a824b379f126b8b7aa5e33dee83fb0a05aa7462c";
  var ISSUER = "c4f772063dcfa98e9c50";
  var DEFAULT_HOST = "https://ucontent.unipus.cn";
  var KEY_PREFIX = "1a2b3c4d";
  var CIPHER_PREFIX = "unipus.";
  var MIN_REQUEST_INTERVAL = 0.8;
  var RETRY_DELAYS = [1, 3];
  var MAX_CACHE_ENTRIES = 500;
  var CN_TZ_OFFSET_MS = 8 * 3600 * 1e3;
  var HEX_SEGMENT_PATTERN = /^[0-9a-f]{12,}$/i;
  var COURSEWARE_NODE_PATTERN = /^[a-zA-Z]\d+[a-zA-Z0-9_-]*$/;
  var INSTANCE_PATTERN = /^course-[A-Za-z0-9:._+-]{1,180}$/;
  var NODE_PATTERN = /^[A-Za-z0-9_-]{2,128}$/;
  var SAFE_HOSTNAME_PATTERN = /^[a-z0-9.-]+$/;
  var CONTROL_CHAR_RE = /[\x00-\x1f\x7f]/;
  var CODE_MESSAGES = {
    0: "成功",
    2: "该任务没有答案记录（taskId 可能取成了祖先节点）",
    100100: "用户不存在（openId 不是 32 位十六进制）",
    100200: "请求参数无效（openId 为空）"
  };
  var AnswerApiError = class extends Error {
    constructor(message) {
      super(message);
      this.name = "AnswerApiError";
    }
  };
  var AnswerApiDependencyError = class extends AnswerApiError {
    constructor(message) {
      super(message);
      this.name = "AnswerApiDependencyError";
    }
  };
  function buildToken(openId = PLACEHOLDER_OPEN_ID, options = {}) {
    const secret = options.secret ?? DEFAULT_SECRET;
    if (!secret) throw new AnswerApiError("答案接口签名密钥为空");
    const clock = options.now ?? Date.now() / 1e3;
    const ttl = options.expiresMs === void 0 ? 31536e6 : Math.trunc(options.expiresMs);
    const header = { typ: "JWT", alg: "HS256" };
    const payload = {
      open_id: normalizeOpenId(openId),
      iss: options.issuer ?? ISSUER,
      name: "",
      email: "",
      administrator: false,
      exp: Math.trunc(clock * 1e3) + ttl,
      aud: "edx.unipus.cn"
    };
    const signing = `${base64UrlEncode(utf8Encode(JSON.stringify(header)))}.${base64UrlEncode(
      utf8Encode(JSON.stringify(payload))
    )}`;
    const signature = hmacSha256(utf8Encode(secret), utf8Encode(signing));
    return `${signing}.${base64UrlEncode(signature)}`;
  }
  function isValidInstance(value) {
    if (typeof value !== "string") return false;
    const text = value.trim();
    return Boolean(text) && !text.includes("..") && INSTANCE_PATTERN.test(text);
  }
  function isValidNode(value) {
    if (typeof value !== "string") return false;
    const text = value.trim();
    return Boolean(text) && !text.includes("..") && NODE_PATTERN.test(text);
  }
  function safeUnquote2(text) {
    try {
      return decodeURIComponent(text);
    } catch {
      return text;
    }
  }
  function parsePlayerUrl(url) {
    const text = String(url ?? "").trim();
    if (!text) throw new Error("播放器地址为空");
    let parsed;
    try {
      parsed = new URL(text);
    } catch {
      parsed = new URL(text, "https://ucontent.unipus.cn/");
    }
    const fragment = safeUnquote2(parsed.hash.replace(/^#/, ""));
    const fragPath = fragment.split("?")[0];
    const segments = fragPath.split(/[/?#]/).filter(Boolean);
    let instance = segments.find((segment) => isValidInstance(segment)) ?? "";
    if (!instance) {
      for (const key of ["courseInstanceId", "course_instance_id", "courseId"]) {
        for (const value of parsed.searchParams.getAll(key)) {
          const cleaned = String(value ?? "").trim();
          if (isValidInstance(cleaned)) {
            instance = cleaned;
            break;
          }
        }
        if (instance) break;
      }
    }
    if (!instance) throw new Error("地址里找不到课程实例 id（course-…）");
    const hexes = segments.filter(
      (segment) => HEX_SEGMENT_PATTERN.test(segment) && isValidNode(segment)
    );
    if (hexes.length) return [instance, hexes[hexes.length - 1]];
    if (segments.includes("courseware")) {
      const tail = segments.slice(segments.indexOf("courseware") + 1);
      const nodes = tail.filter(
        (segment) => COURSEWARE_NODE_PATTERN.test(segment) && isValidNode(segment)
      );
      if (nodes.length) return [instance, nodes[nodes.length - 1]];
    }
    throw new Error("地址里找不到 taskId（12 位以上的 hex 段）");
  }
  function isIpv4(host) {
    const parts = host.split(".");
    if (parts.length !== 4) return false;
    return parts.every(
      (part) => /^(?:0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255
    );
  }
  function isIpv6(host) {
    if (!host.includes(":") || !/^[0-9a-f:.]+$/i.test(host)) return false;
    let text = host;
    if (/(?:^|:)(?:\d{1,3}\.){3}\d{1,3}$/.test(text)) {
      const lastColon = text.lastIndexOf(":");
      if (!isIpv4(text.slice(lastColon + 1))) return false;
      text = `${text.slice(0, lastColon + 1)}0`;
    }
    if (!/^[0-9a-f:]+$/i.test(text)) return false;
    const doubleColon = text.includes("::");
    if (doubleColon && text.indexOf("::") !== text.lastIndexOf("::")) return false;
    const groups = text.split(":").filter(Boolean);
    if (groups.some((group) => group.length > 4)) return false;
    return doubleColon ? groups.length <= 7 : groups.length === 8;
  }
  function validateAnswerApiHost(host, options = {}) {
    if (typeof host !== "string") throw new Error("答案接口地址必须是字符串");
    const cleaned = host.trim();
    if (!cleaned) throw new Error("答案接口地址为空");
    if (CONTROL_CHAR_RE.test(cleaned) || /\s/.test(cleaned)) {
      throw new Error("答案接口地址包含非法控制或空白字符");
    }
    const match = /^([A-Za-z][A-Za-z0-9+.-]*):\/\/([^/?#]*)([^?#]*)(?:\?[^#]*)?(?:#.*)?$/.exec(
      cleaned
    );
    if (!match) throw new Error("答案接口仅允许使用 https:// 协议");
    if (match[1].toLowerCase() !== "https") {
      throw new Error("答案接口仅允许使用 https:// 协议");
    }
    const authority = match[2];
    const path = match[3];
    if (authority.includes("@")) throw new Error("答案接口地址不允许包含内嵌凭据");
    if (cleaned.includes("?") || cleaned.includes("#")) {
      throw new Error("答案接口基地址不允许包含查询串或片段");
    }
    if (path !== "" && path !== "/") {
      throw new Error("答案接口基地址不允许包含自定义路径");
    }
    let hostname = "";
    let portText = null;
    const bracketed = authority.startsWith("[");
    if (bracketed) {
      const close = authority.indexOf("]");
      if (close < 0) throw new Error("答案接口主机名包含非法字符");
      hostname = authority.slice(1, close);
      const rest = authority.slice(close + 1);
      if (rest) {
        if (!rest.startsWith(":")) throw new Error("答案接口主机名包含非法字符");
        portText = rest.slice(1);
      }
      if (!isIpv6(hostname)) throw new Error("答案接口主机名包含非法字符");
    } else {
      const colon = authority.lastIndexOf(":");
      if (colon >= 0) {
        hostname = authority.slice(0, colon);
        portText = authority.slice(colon + 1);
      } else {
        hostname = authority;
      }
    }
    if (!hostname) throw new Error("答案接口地址缺少主机名");
    let port = null;
    if (portText !== null && portText !== "") {
      if (!/^\d+$/.test(portText)) throw new Error("答案接口端口无效");
      port = Number(portText);
      if (port < 1 || port > 65535) throw new Error("答案接口端口超出合法范围");
    }
    const ip = isIpv4(hostname) || isIpv6(hostname);
    if (ip && options.restrictToUnipus) {
      throw new Error("答案接口不允许直接指向 IP 地址");
    }
    let hostNorm;
    if (ip) {
      hostNorm = hostname.includes(":") ? `[${hostname.toLowerCase()}]` : hostname.toLowerCase();
    } else {
      let parsed;
      try {
        parsed = new URL(cleaned);
      } catch {
        throw new Error("答案接口主机名 IDNA 编码无效");
      }
      hostNorm = String(parsed.hostname ?? "").replace(/\.+$/, "").toLowerCase();
      if (!hostNorm || hostNorm.includes("..") || !SAFE_HOSTNAME_PATTERN.test(hostNorm)) {
        throw new Error("答案接口主机名包含非法字符");
      }
    }
    if (options.restrictToUnipus && !(hostNorm === "unipus.cn" || hostNorm.endsWith(".unipus.cn"))) {
      throw new Error(`答案接口仅允许访问 *.unipus.cn 域名，已拒绝：${hostNorm}`);
    }
    return port === null ? `https://${hostNorm}` : `https://${hostNorm}:${port}`;
  }
  function reprString(value) {
    return `'${value.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
  }
  function decryptAnswers(data, k) {
    if (typeof data !== "string" || !data.startsWith(CIPHER_PREFIX)) {
      throw new AnswerApiError("答案密文格式不正确（缺少 unipus. 前缀）");
    }
    const key = utf8Encode(KEY_PREFIX + String(k ?? ""));
    if (key.length !== 16) {
      throw new AnswerApiError(
        `AES 密钥长度异常（${key.length} 字节），k=${reprString(String(k ?? ""))}`
      );
    }
    let raw;
    try {
      raw = hexToBytes(data.slice(CIPHER_PREFIX.length));
    } catch {
      throw new AnswerApiError("答案密文不是合法 hex");
    }
    if (raw.length === 0 || raw.length % 16 !== 0) {
      throw new AnswerApiError("答案密文长度不是 AES 分组（16 字节）的整数倍");
    }
    let plain;
    try {
      plain = aes128EcbDecrypt(raw, key);
    } catch {
      throw new AnswerApiError("答案密文 AES 解密失败");
    }
    let end = plain.length;
    while (end > 0 && plain[end - 1] === 0) end -= 1;
    const trimmed = plain.subarray(0, end);
    let payload;
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(trimmed);
      payload = JSON.parse(text);
    } catch {
      throw new AnswerApiError("答案明文不是合法 JSON（k 可能已轮换）");
    }
    if (!Array.isArray(payload)) throw new AnswerApiError("答案明文不是数组");
    return payload.filter(isPlainObject2);
  }
  function isPlainObject2(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }
  function childAnswers(item) {
    if (!isPlainObject2(item)) return null;
    const raw = item.answer;
    let payload;
    if (typeof raw === "string") {
      try {
        const decoded = JSON.parse(raw || "{}");
        payload = isPlainObject2(decoded) ? decoded : decoded;
      } catch {
        return null;
      }
    } else if (isPlainObject2(raw)) {
      payload = raw;
    } else {
      payload = {};
    }
    if (!isPlainObject2(payload)) return null;
    const children = payload.children;
    if (children === void 0 || children === null) return [];
    if (!Array.isArray(children)) return null;
    const result = [];
    for (const child of children) {
      if (!isPlainObject2(child)) return null;
      const values = child.answers;
      if (values === void 0 || values === null) {
        result.push([]);
      } else if (typeof values === "string") {
        const text = values.trim();
        result.push(text ? [text] : []);
      } else if (Array.isArray(values)) {
        const cleaned = values.filter((value) => value !== null && value !== void 0 && String(value).trim()).map((value) => String(value).trim());
        result.push(cleaned);
      } else {
        result.push([String(values).trim()]);
      }
    }
    return result;
  }
  function flattenItems(items) {
    const flat = [];
    for (const item of items ?? []) {
      const values = childAnswers(item);
      if (values === null) continue;
      for (const answers of values) flat.push(answers.length ? answers[0] : null);
    }
    return flat;
  }
  function isObjectiveAnswers(values) {
    if (!values || !values.length) return false;
    return values.every((answers) => answers.length > 0);
  }
  function gmAnswerTransport() {
    return async (request) => {
      const response = await gmRequestPromise({
        method: "GET",
        url: request.url,
        headers: request.headers,
        timeout: Math.max(1, Math.round(request.timeout * 1e3)),
        responseType: "text",
        // 与 Python `requests.get` 一致：绝不携带站点 Cookie
        anonymous: true
      });
      return {
        status: response.status,
        text: response.text,
        finalUrl: response.finalUrl
      };
    };
  }
  function decodePathname(url) {
    try {
      return decodeURIComponent(url.pathname);
    } catch {
      return url.pathname;
    }
  }
  function isRedirectedResponse(url, finalUrl) {
    let request = null;
    let final = null;
    try {
      request = new URL(url);
    } catch {
      request = null;
    }
    try {
      final = new URL(finalUrl);
    } catch {
      final = null;
    }
    if (!request || !final) return finalUrl.trim() !== url.trim();
    if (request.origin !== final.origin) return true;
    return decodePathname(request) !== decodePathname(final);
  }
  async function fetchAnswers(instance, node, openId = PLACEHOLDER_OPEN_ID, options = {}) {
    const instanceText = String(instance ?? "").trim();
    const nodeText2 = String(node ?? "").trim();
    if (!instanceText || !nodeText2) {
      return { ok: false, code: -1, message: "课程实例或任务节点为空" };
    }
    if (!isValidInstance(instanceText) || !isValidNode(nodeText2)) {
      return { ok: false, code: -1, message: "课程实例或任务节点格式非法" };
    }
    let safeHost;
    try {
      safeHost = validateAnswerApiHost(options.host ?? DEFAULT_HOST);
    } catch (error) {
      return { ok: false, code: -1, message: error instanceof Error ? error.message : String(error) };
    }
    const secret = options.secret ?? DEFAULT_SECRET;
    let token;
    try {
      token = buildToken(openId, { secret });
    } catch (error) {
      return { ok: false, code: -1, message: error instanceof Error ? error.message : String(error) };
    }
    const url = safeHost + "/course/api/v3/answer/" + quoteWithSafe(instanceText, ":-_.+") + "/" + quoteWithSafe(nodeText2, "-_") + "/default";
    const headers = {
      "x-annotator-auth-token": token,
      Accept: "application/json"
    };
    const transport = options.transport ?? gmAnswerTransport();
    const nap = options.sleep ?? ((seconds) => sleep(seconds * 1e3));
    const log = options.log ?? (() => void 0);
    const retries = options.retries ?? 2;
    const timeout = options.timeout ?? 30;
    const attempts = Math.max(0, Math.trunc(retries)) + 1;
    const sensitive = [secret, String(openId ?? ""), token];
    let lastError = "";
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      let response = null;
      try {
        response = await transport({ url, method: "GET", headers, timeout });
      } catch (error) {
        const name = error instanceof Error ? error.name : "Error";
        const message = error instanceof Error ? error.message : String(error);
        lastError = redactErrorText(`${name}: ${message}`, sensitive);
      }
      if (response) {
        const status = Number(response.status) || 0;
        if (status >= 300 && status < 400) {
          return {
            ok: false,
            code: status,
            http_status: status,
            message: `HTTP ${status}（答案接口拒绝重定向）`
          };
        }
        if (response.finalUrl && isRedirectedResponse(url, response.finalUrl)) {
          return {
            ok: false,
            code: 302,
            http_status: 302,
            message: "HTTP 302（答案接口拒绝重定向）"
          };
        }
        if (status === 200) {
          let body;
          try {
            body = response.json ? response.json() : JSON.parse(response.text);
          } catch {
            return { ok: false, code: 200, message: "响应不是 JSON" };
          }
          if (!isPlainObject2(body)) {
            return { ok: false, code: 200, message: "响应结构异常" };
          }
          const code = body.code;
          if (code !== 0) {
            const message = typeof body.message === "string" && body.message || (typeof code === "number" ? CODE_MESSAGES[code] : void 0) || "未知错误";
            return {
              ok: false,
              code: typeof code === "number" ? code : -1,
              message
            };
          }
          const k = String(body.k || "");
          try {
            const items = decryptAnswers(String(body.data || ""), k);
            return {
              ok: true,
              code: 0,
              k,
              publish_version: body.publish_version,
              items,
              flat: flattenItems(items)
            };
          } catch (error) {
            if (error instanceof AnswerApiDependencyError) {
              return {
                ok: false,
                code: 0,
                message: error.message,
                k,
                missing_dependency: true
              };
            }
            return {
              ok: false,
              code: 0,
              message: error instanceof Error ? error.message : String(error),
              k
            };
          }
        }
        lastError = `HTTP ${status}`;
        if (status >= 300 && status < 400) {
          return {
            ok: false,
            code: status,
            http_status: status,
            message: `HTTP ${status}（答案接口拒绝重定向）`
          };
        }
        if ([400, 401, 403, 404].includes(status)) {
          return {
            ok: false,
            code: status,
            http_status: status,
            message: `HTTP ${status}（签名、iss 或任务标识不正确）`
          };
        }
        if (status < 500) {
          return { ok: false, code: status, http_status: status, message: `HTTP ${status}` };
        }
      }
      if (attempt < attempts - 1) {
        const delay = RETRY_DELAYS[Math.min(attempt, RETRY_DELAYS.length - 1)];
        log(`    答案接口请求失败（${lastError}），${delay.toFixed(0)}s 后重试`);
        await nap(delay);
      }
    }
    return { ok: false, code: -1, message: `请求失败：${lastError}` };
  }
  function todayStamp(moment) {
    const clockMs = moment === void 0 ? Date.now() : Number(moment) * 1e3;
    return new Date(clockMs + CN_TZ_OFFSET_MS).toISOString().slice(0, 10).replace(/-/g, "");
  }
  function isDateStamp(value) {
    if (!/^\d{8}$/.test(value)) return false;
    const year = Number(value.slice(0, 4));
    const month = Number(value.slice(4, 6));
    const day = Number(value.slice(6, 8));
    const date = new Date(Date.UTC(year, month - 1, day));
    date.setUTCFullYear(year);
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }
  function taskKey(instance, node) {
    return `${instance}|${node}`;
  }
  var AnswerCache = class _AnswerCache {
    static VERSION = 1;
    enabled;
    storageKey;
    _maxEntries;
    _storage;
    _now;
    constructor(options = {}) {
      this.enabled = options.enabled ?? true;
      this._maxEntries = Math.max(1, Math.trunc(options.maxEntries ?? MAX_CACHE_ENTRIES));
      this.storageKey = options.storageKey ?? "unipus.answerCache.v1";
      this._now = options.now ?? (() => Date.now());
      this._storage = options.storage ?? {
        get: (key, fallback) => gmGetValue(key, fallback),
        set: (key, value) => gmSetValue(key, value)
      };
    }
    get version() {
      return _AnswerCache.VERSION;
    }
    _read() {
      if (!this.enabled) return {};
      let raw;
      try {
        raw = this._storage.get(this.storageKey, null);
      } catch {
        return {};
      }
      if (typeof raw === "string") {
        try {
          raw = JSON.parse(raw);
        } catch {
          return {};
        }
      }
      if (!isPlainObject2(raw)) return {};
      if (raw.version !== _AnswerCache.VERSION) return {};
      const entries = raw.entries;
      return isPlainObject2(entries) ? entries : {};
    }
    _write(entries) {
      if (!this.enabled) return;
      try {
        this._storage.set(this.storageKey, { version: _AnswerCache.VERSION, entries });
      } catch {
      }
    }
    get(instance, node, options = {}) {
      const stamp = options.k || todayStamp(options.moment);
      const entry = this._read()[taskKey(instance, node)];
      if (!isPlainObject2(entry)) return null;
      if (String(entry.k ?? "") !== stamp) return null;
      const items = entry.items;
      if (!Array.isArray(items) || !items.length) return null;
      return entry;
    }
    put(instance, node, options) {
      if (!this.enabled) return;
      const stamp = String(options.k ?? "");
      const today = todayStamp(options.moment);
      const entries = this._read();
      const cleaned = {};
      for (const [key, value] of Object.entries(entries)) {
        if (!isPlainObject2(value)) continue;
        const entryK = String(value.k ?? "");
        if (isDateStamp(entryK) && entryK < today) continue;
        cleaned[key] = value;
      }
      cleaned[taskKey(instance, node)] = {
        k: stamp,
        publish_version: options.publish_version,
        ts: Math.trunc(this._now() / 1e3),
        items: [...options.items]
      };
      let finalEntries = cleaned;
      if (Object.keys(cleaned).length > this._maxEntries) {
        const ordered = Object.entries(cleaned).sort((left, right) => {
          const leftTs = isPlainObject2(left[1]) ? Number(left[1].ts ?? 0) : 0;
          const rightTs = isPlainObject2(right[1]) ? Number(right[1].ts ?? 0) : 0;
          return leftTs - rightTs;
        });
        finalEntries = Object.fromEntries(ordered.slice(-this._maxEntries));
      }
      this._write(finalEntries);
    }
    clear() {
      if (!this.enabled) return false;
      this._write({});
      return true;
    }
  };
  function currentUrlOf(driver) {
    if (!driver || typeof driver !== "object") return "";
    try {
      const record = driver;
      const value = record.current_url ?? record.currentUrl;
      return typeof value === "string" ? value : "";
    } catch {
      return "";
    }
  }
  var OfficialAnswerProvider = class {
    enabled;
    secret;
    host;
    timeout;
    cache;
    log;
    stats = { requests: 0, cache_hits: 0, used: 0, fallback: 0 };
    instance = "";
    node = "";
    taskUrl = "";
    k = "";
    publishVersion = null;
    items = [];
    flat = [];
    openId = "";
    openIdSource = "";
    active = false;
    abandoned = false;
    reason;
    _cursor = 0;
    _lastRequest = 0;
    _aesChecked = false;
    _disabledReason = "";
    _configuredOpenId;
    _providedOpenId;
    _transport;
    _sleep;
    _clock;
    _readOpenId;
    _document;
    _win;
    constructor(config = null, options = {}) {
      const source = config ?? {};
      this.enabled = truthy(source.answer_api_enabled, true);
      this.secret = String(source.answer_api_secret ?? "").trim() || DEFAULT_SECRET;
      this.host = String(source.answer_api_host ?? "").trim() || DEFAULT_HOST;
      const timeoutRaw = Number(source.answer_api_timeout ?? 30);
      this.timeout = clamp(Number.isFinite(timeoutRaw) && timeoutRaw ? timeoutRaw : 30, 5, 120);
      this.log = options.log ?? (() => void 0);
      this.cache = options.cache ?? new AnswerCache({ enabled: truthy(source.answer_api_cache, true) });
      this._transport = options.transport;
      this._sleep = options.sleep ?? ((seconds) => sleep(seconds * 1e3));
      this._clock = options.clock ?? (() => Date.now() / 1e3);
      this._configuredOpenId = String(source.answer_api_open_id ?? "").trim();
      this._document = options.document ?? null;
      this._win = options.win ?? null;
      this._providedOpenId = isValidOpenId(options.openId) ? String(options.openId).trim() : "";
      this._readOpenId = options.readOpenId ?? ((driver) => {
        return readOpenIdFromCookie(this._document ?? this._win?.document ?? null);
      });
      this.reason = this.enabled ? "尚未准备" : "已在配置里关闭官方答案接口";
    }
    get itemCount() {
      return this.items.length;
    }
    /** 按小题计。 */
    get remaining() {
      return this.flat.length ? Math.max(0, this.flat.length - this._cursor) : 0;
    }
    /** 按大题计。 */
    get remainingItems() {
      return this.items.length ? Math.max(0, this.items.length - this._cursor) : 0;
    }
    get taskKey() {
      return this.instance && this.node ? taskKey(this.instance, this.node) : "";
    }
    get cursor() {
      return this._cursor;
    }
    snapshot() {
      return {
        enabled: this.enabled,
        active: this.active,
        abandoned: this.abandoned,
        reason: this.reason,
        instance: this.instance,
        node: this.node,
        k: this.k,
        items: this.items.length,
        flat: this.flat.length,
        cursor: this._cursor,
        open_id: maskOpenId(this.openId),
        open_id_source: this.openIdSource,
        stats: { ...this.stats }
      };
    }
    describe() {
      if (!this.enabled) {
        if (this._disabledReason) return `官方答案接口已停用（${this._disabledReason}）`;
        return "官方答案接口已关闭";
      }
      if (!this.active) return `官方答案接口未命中（${this.reason}）`;
      return `官方答案接口就绪：${this.instance}/${this.node}，${this.items.length} 个大题，游标 ${this._cursor}，k=${this.k}`;
    }
    /** 父端/编排器可随时补上合法 openId（下次 `prepare()` 生效）。 */
    setOpenId(openId) {
      if (isValidOpenId(openId)) this._providedOpenId = String(openId).trim();
    }
    _resolveOpenId(driver) {
      if (isValidOpenId(this._configuredOpenId)) {
        this.openId = this._configuredOpenId.trim();
        this.openIdSource = "config";
        return;
      }
      if (isValidOpenId(this._providedOpenId)) {
        this.openId = this._providedOpenId;
        this.openIdSource = "options";
        return;
      }
      let fromToken = null;
      try {
        fromToken = openIdFromToken(
          readLiveToken(this._win)
        );
      } catch {
        fromToken = null;
      }
      if (fromToken) {
        this.openId = fromToken;
        this.openIdSource = "storage";
        return;
      }
      let fromCookie = null;
      try {
        fromCookie = this._readOpenId(driver);
      } catch {
        fromCookie = null;
      }
      if (fromCookie) {
        this.openId = fromCookie;
        this.openIdSource = "cookie";
        return;
      }
      this.openId = PLACEHOLDER_OPEN_ID;
      this.openIdSource = "placeholder";
    }
    async _throttle() {
      const elapsed = this._clock() - this._lastRequest;
      if (elapsed > 0 && elapsed < MIN_REQUEST_INTERVAL) {
        await this._sleep(MIN_REQUEST_INTERVAL - elapsed);
      }
      this._lastRequest = this._clock();
    }
    _disableForDependency(reason) {
      this._disabledReason = String(reason || "缺少必需依赖");
      this.enabled = false;
      this.reason = this._disabledReason;
      this.log(`    官方答案接口已停用：${this._disabledReason}`);
    }
    _ensureAesReady() {
      if (this._disabledReason) {
        this.reason = this._disabledReason;
        return false;
      }
      if (this._aesChecked) return true;
      this._aesChecked = true;
      try {
        const probe = new Uint8Array(16);
        const key = new Uint8Array(16);
        const restored = aes128EcbDecrypt(aes128EcbEncrypt(probe, key), key);
        if (restored.length !== probe.length || restored.some((value, index) => value !== probe[index])) {
          throw new AnswerApiDependencyError("AES 自检失败");
        }
        return true;
      } catch (error) {
        this._disableForDependency(error instanceof Error ? error.message : String(error));
        return false;
      }
    }
    async prepare(url, driver, candidates) {
      this.reset();
      this.stats.used = 0;
      this.stats.fallback = 0;
      if (!this.enabled) {
        this.reason = this._disabledReason || "已在配置里关闭官方答案接口";
        return false;
      }
      const urls = [String(url ?? "").trim()];
      const driverUrl = currentUrlOf(driver);
      if (driverUrl) urls.push(driverUrl);
      const candidateList = Array.isArray(candidates) ? candidates : [];
      for (const candidate of candidateList) urls.push(String(candidate ?? "").trim());
      let instance = "";
      let node = "";
      let rawUrl = "";
      let parseError = "";
      for (const candidate of urls) {
        if (!candidate) continue;
        try {
          [instance, node] = parsePlayerUrl(candidate);
          rawUrl = candidate;
          break;
        } catch (error) {
          parseError = parseError || (error instanceof Error ? error.message : String(error));
        }
      }
      if (!instance || !node) {
        this.reason = `未能从当前地址解析任务：${parseError || "地址为空"}`;
        return false;
      }
      this.instance = instance;
      this.node = node;
      this.taskUrl = rawUrl;
      this._resolveOpenId(driver);
      const cached = this.cache.get(instance, node);
      if (cached) {
        this.items = Array.isArray(cached.items) ? cached.items.filter(isPlainObject2) : [];
        this.flat = flattenItems(this.items);
        this.k = String(cached.k ?? "");
        this.publishVersion = cached.publish_version;
        this.active = this.items.length > 0;
        this.reason = this.active ? "命中本地缓存" : "缓存内容为空";
        this.stats.cache_hits += 1;
        if (this.active) {
          this.log(
            `    官方答案已就绪（命中缓存）：${this.items.length} 个大题 / ${this.flat.length} 个小题`
          );
        }
        return this.active;
      }
      if (!this._ensureAesReady()) {
        this.active = false;
        return false;
      }
      await this._throttle();
      this.stats.requests += 1;
      let result;
      try {
        result = await fetchAnswers(instance, node, this.openId, {
          secret: this.secret,
          host: this.host,
          timeout: this.timeout,
          transport: this._transport,
          log: this.log,
          sleep: this._sleep
        });
      } catch (error) {
        if (error instanceof AnswerApiDependencyError) {
          this._disableForDependency(error.message);
        } else {
          const name = error instanceof Error ? error.name : "Error";
          const message = error instanceof Error ? error.message : String(error);
          this.reason = redactErrorText(`答案接口异常：${name}: ${message}`, [
            this.secret,
            this.openId
          ]);
        }
        this.active = false;
        return false;
      }
      if (!result.ok) {
        this.reason = result.message || "答案接口未返回答案";
        if (result.missing_dependency) this._disableForDependency(this.reason);
        this.active = false;
        return false;
      }
      this.items = result.items.filter(isPlainObject2);
      this.flat = [...result.flat];
      this.k = String(result.k ?? "");
      this.publishVersion = result.publish_version;
      this.active = this.items.length > 0;
      this.reason = this.active ? "已取到答案" : "接口返回空答案";
      if (this.active) {
        this.cache.put(instance, node, {
          k: this.k,
          items: this.items,
          publish_version: this.publishVersion
        });
        this.log(
          `    官方答案已就绪：${this.items.length} 个大题 / ${this.flat.length} 个小题`
        );
      }
      return this.active;
    }
    answersAt(index) {
      if (!this.active || index < 0 || index >= this.items.length) return null;
      return childAnswers(this.items[index]);
    }
    peekAligned(childCount, lookahead = 2) {
      if (!this.active || this.abandoned || childCount <= 0) return null;
      const limit = Math.min(this.items.length, this._cursor + Math.max(0, Math.trunc(lookahead)) + 1);
      for (let index = this._cursor; index < limit; index += 1) {
        const values = childAnswers(this.items[index]);
        if (values === null || values.length !== childCount) continue;
        return [index, values];
      }
      return null;
    }
    answersFor(groupIndex, childCount, lookahead = 2) {
      if (!this.active || this.abandoned || childCount <= 0) return null;
      if (groupIndex !== null && groupIndex !== void 0 && Number(groupIndex) >= 0) {
        const values = this.answersAt(Math.trunc(Number(groupIndex)));
        if (values !== null && values.length === childCount) {
          if (isObjectiveAnswers(values)) return [Math.trunc(Number(groupIndex)), values];
          return null;
        }
      }
      return this.peekAligned(childCount, lookahead);
    }
    consume(index) {
      this._cursor = Math.max(this._cursor, Math.trunc(index) + 1);
      this.stats.used += 1;
    }
    markFallback() {
      this.stats.fallback += 1;
    }
    abandon(reason = "") {
      this.abandoned = true;
      if (reason) {
        this.reason = reason;
        this.log(`    官方答案接口本任务停用：${reason}；剩余题目交回 AI`);
      }
    }
    reset() {
      this.instance = "";
      this.node = "";
      this.taskUrl = "";
      this.k = "";
      this.publishVersion = null;
      this.items = [];
      this.flat = [];
      this.openId = "";
      this.openIdSource = "";
      this.active = false;
      this.abandoned = false;
      this._cursor = 0;
    }
  };
  var ANSWER_API_SINGLE_CHOICE_TYPES = /* @__PURE__ */ new Set([
    "SINGLE_CHOICE",
    "LISTENING_CHOICE",
    "VIDEO_CHOICE",
    "VOCABULARY_TEST"
  ]);
  var ANSWER_API_FILL_TYPES = /* @__PURE__ */ new Set([
    "FILL_IN",
    "BANKED_CLOZE",
    "LISTENING_FILL_IN",
    "DROPDOWN_SELECT"
  ]);
  var ANSWER_API_SUPPORTED_TYPES = /* @__PURE__ */ new Set([
    ...ANSWER_API_SINGLE_CHOICE_TYPES,
    ...ANSWER_API_FILL_TYPES,
    "MULTIPLE_CHOICE",
    "TRUE_FALSE",
    "SORTING",
    "LINK_MATCH",
    "MATCHING",
    "PARAGRAPH_MATCH",
    "TEXT"
  ]);
  function answerApiQuestionSlots(question) {
    const qName = questionTypeName(question);
    if (qName === "SORTING") return (question.options ?? []).length || 1;
    if (qName === "LINK_MATCH") {
      const prompts = (question.link_items ?? []).filter(
        (item) => item && typeof item === "object" && item.side === "right"
      );
      if (prompts.length) return prompts.length;
    }
    if (["FILL_IN", "BANKED_CLOZE", "LISTENING_FILL_IN", "DROPDOWN_SELECT", "MATCHING", "PARAGRAPH_MATCH", "TEXT"].includes(
      qName
    )) {
      const count = questionAnswerCount(question) || (question.banked_blanks ?? []).length;
      if (count > 0) return count;
    }
    return 1;
  }
  function effectiveOptionLetters(question) {
    const letters = (question.options ?? []).map((option) => String(option.letter ?? "").toUpperCase()).filter(Boolean);
    if (letters.length) return letters;
    return (question.options ?? []).map((_, index) => String.fromCharCode(65 + index));
  }
  function answerApiChoiceLetter(question, value) {
    const valid = effectiveOptionLetters(question);
    const text = String(value ?? "").trim();
    const compact = text.replace(/^[\d\s.、):：\]]+/, "").toUpperCase();
    if (compact && valid.includes(compact)) return compact;
    const match = /(?<![A-Z])([A-Z])(?![A-Z])/.exec(compact);
    if (match && valid.includes(match[1])) return match[1];
    for (const option of question.options ?? []) {
      if (String(option.text ?? "").trim().toLowerCase() === text.toLowerCase()) {
        return String(option.letter ?? "").toUpperCase();
      }
    }
    return "";
  }
  function answerApiChoiceLetters(question, values) {
    const valid = effectiveOptionLetters(question);
    const letters = [];
    for (const value of values) {
      const text = String(value ?? "").trim().toUpperCase();
      if (valid.includes(text)) {
        if (!letters.includes(text)) letters.push(text);
        continue;
      }
      for (const char of text.match(/[A-Z]/g) ?? []) {
        if (valid.includes(char) && !letters.includes(char)) letters.push(char);
      }
    }
    return letters.length && letters.every((letter) => valid.includes(letter)) ? letters : [];
  }
  var LINK_VALUE_PATTERN = /^\s*\d*\s*[.\-:：)）]?\s*([A-Za-z])\s*$/;
  function answerApiLinkAnswer(values) {
    const pairs = [];
    values.forEach((value, index) => {
      const match = LINK_VALUE_PATTERN.exec(String(value ?? ""));
      if (!match) return;
      pairs.push(`${index + 1}.${match[1].toUpperCase()}`);
    });
    return pairs.length === values.length ? pairs.join(" ") : "";
  }
  function answerApiLetterSequenceAnswer(question, values) {
    const count = questionAnswerCount(question) || values.length;
    if (!count || values.length !== count) return "";
    const letters = [];
    for (const value of values) {
      const match = LINK_VALUE_PATTERN.exec(String(value ?? ""));
      if (!match) return "";
      letters.push(match[1].toUpperCase());
    }
    if (count === 1) return letters[0];
    return letters.map((letter, index) => `${index + 1}.${letter}`).join(" ");
  }
  function answerApiFillAnswer(question, values) {
    const count = questionAnswerCount(question) || 1;
    const hints = (question.banked_blanks ?? []).map((blank) => String(blank?.hint ?? ""));
    if (count === 1) {
      const answer = String(values[0] ?? "").trim();
      return hints[0] ? stripGivenPrefix(hints[0], answer) : answer;
    }
    if (values.length !== count) return "";
    const parts = [];
    for (let index = 0; index < values.length; index += 1) {
      const hint = index < hints.length ? hints[index] : "";
      const value = (hint ? stripGivenPrefix(hint, values[index]) : String(values[index] ?? "")).trim();
      if (!value) return "";
      parts.push(`${index + 1}.${value}`);
    }
    return parts.join("\n");
  }
  function answerApiQuestionAnswer(question, values) {
    const cleaned = values.map((value) => String(value ?? "").trim()).filter(Boolean);
    if (!cleaned.length) return "";
    const qName = questionTypeName(question);
    if (ANSWER_API_SINGLE_CHOICE_TYPES.has(qName)) {
      return answerApiChoiceLetter(question, cleaned[0]);
    }
    if (qName === "MULTIPLE_CHOICE") {
      return answerApiChoiceLetters(question, cleaned).join(" ");
    }
    if (qName === "TRUE_FALSE") {
      for (const value of cleaned) {
        const letter = normalizeTrueFalse(value);
        if (letter) return letter;
      }
      return "";
    }
    if (qName === "SORTING") {
      const letters = cleaned.map((value) => value.trim().toUpperCase());
      const valid = (question.options ?? []).map((option) => String(option.letter ?? "").toUpperCase()).filter(Boolean);
      if (!valid.length || letters.length !== valid.length) return "";
      if (letters.some((letter) => !valid.includes(letter))) return "";
      return letters.join(" ");
    }
    if (qName === "LINK_MATCH") {
      return answerApiLinkAnswer(cleaned);
    }
    if (qName === "MATCHING" || qName === "PARAGRAPH_MATCH") {
      return answerApiLetterSequenceAnswer(question, cleaned);
    }
    if (ANSWER_API_FILL_TYPES.has(qName) || qName === "TEXT") {
      return answerApiFillAnswer(question, cleaned);
    }
    return "";
  }
  function answerApiConvert(questions, values) {
    if (!questions.length || !values.length) return null;
    const slotCounts = questions.map((question) => answerApiQuestionSlots(question));
    let grouped = values;
    if (values.length !== questions.length) {
      const totalSlots = slotCounts.reduce((sum, count) => sum + count, 0);
      if (totalSlots !== values.length) return null;
      const chunks = [];
      let offset = 0;
      for (const slots of slotCounts) {
        const chunk = values.slice(offset, offset + slots);
        offset += slots;
        if (chunk.some((item) => !item.length)) return null;
        chunks.push(chunk.map((item) => item[0]));
      }
      grouped = chunks;
    } else if (questions.length === 1 && slotCounts[0] > 1 && values[0].length !== slotCounts[0]) {
      return null;
    }
    const converted = [];
    for (let index = 0; index < questions.length; index += 1) {
      const answer = answerApiQuestionAnswer(questions[index], grouped[index] ?? []);
      if (!answer) return null;
      converted.push(answer);
    }
    return converted;
  }
  function answerApiAlign(provider, questions, groupIndex = null) {
    if (!provider || !questions.length) return null;
    const questionCount = questions.length;
    const slotCount = questions.reduce((sum, question) => sum + answerApiQuestionSlots(question), 0);
    const counts = slotCount === questionCount ? [slotCount] : [slotCount, questionCount];
    const seen = /* @__PURE__ */ new Set();
    for (const count of counts) {
      if (count <= 0 || seen.has(count)) continue;
      seen.add(count);
      const aligned = groupIndex !== null && groupIndex !== void 0 ? provider.answersFor(groupIndex, count) : provider.peekAligned(count);
      if (!aligned) continue;
      const [index, values] = aligned;
      const converted = answerApiConvert(questions, values);
      if (converted !== null) return [index, converted];
    }
    return null;
  }

  // src/api/aiClient.ts
  var MAX_VOCAB_PAIRS = 80;
  var VOCAB_STORAGE_KEY = "unipus.vocab.v1";
  function normalizeVocabKey(text) {
    let value = String(text ?? "").trim();
    value = value.replace(/[（(].*?[)）]/g, "");
    value = value.replace(/[\s，,。.；;、:：!！?？'"“”‘’…—-]+/g, "");
    return value.toLowerCase();
  }
  function vocabularySimilarity(left, right) {
    if (!left || !right) return 0;
    if (left === right) return 1;
    const leftSet = /* @__PURE__ */ new Set([...left]);
    const rightSet = /* @__PURE__ */ new Set([...right]);
    let common = 0;
    for (const ch of leftSet) if (rightSet.has(ch)) common += 1;
    const base = Math.max(leftSet.size, rightSet.size) || 1;
    return common / base * 0.9;
  }
  var VocabularyStore = class {
    static MAX_PAIRS = MAX_VOCAB_PAIRS;
    pairs = /* @__PURE__ */ new Map();
    rows = [];
    get size() {
      return this.rows.length;
    }
    get length() {
      return this.rows.length;
    }
    clear() {
      this.pairs.clear();
      this.rows = [];
    }
    addPair(en, zh) {
      return this.add(en, zh);
    }
    addRows(rows) {
      let added = 0;
      for (const row of rows ?? []) {
        let en;
        let zh;
        if (row && typeof row === "object" && !Array.isArray(row)) {
          const record = row;
          en = record.en ?? record.english;
          zh = record.zh ?? record.chinese;
        } else if (Array.isArray(row) && row.length >= 2) {
          [en, zh] = row;
        } else {
          continue;
        }
        if (this.add(en, zh)) added += 1;
      }
      return added;
    }
    add(en, zh) {
      let english = String(en ?? "").replace(/\s+/g, " ").replace(/^[ .;:-]+|[ .;:-]+$/g, "");
      english = english.replace(/\.(wav|mp3|m4a|ogg|flac)$/i, "").trim();
      let chinese = String(zh ?? "").replace(/\s+/g, " ").replace(/^[ .;:-]+|[ .;:-]+$/g, "");
      if (!english || !chinese) return false;
      if (!/[A-Za-z]{2}/.test(english) || !/[\u4e00-\u9fa5]/.test(chinese)) return false;
      if (english.length > 80 || chinese.length > 40) return false;
      const key = normalizeVocabKey(chinese);
      if (!key) return false;
      if ((this.pairs.get(key) ?? "").toLowerCase() === english.toLowerCase()) return false;
      if (!this.pairs.has(key) && this.rows.length >= MAX_VOCAB_PAIRS) return false;
      this.pairs.set(key, english);
      this.rows = this.rows.filter(([, rowChinese]) => normalizeVocabKey(rowChinese) !== key);
      this.rows.push([english, chinese]);
      return true;
    }
    lookup(hint) {
      const key = normalizeVocabKey(hint);
      if (!key) return null;
      const exact = this.pairs.get(key);
      if (exact) return exact;
      for (const [candidate, english] of this.pairs) {
        if (!candidate || candidate.length < 2) continue;
        if (key.length >= 2 && (key.includes(candidate) || candidate.includes(key))) {
          return english;
        }
      }
      let best = null;
      let bestScore = 0;
      for (const [candidate, english] of this.pairs) {
        const score = vocabularySimilarity(key, candidate);
        if (score > bestScore) {
          best = english;
          bestScore = score;
        }
      }
      return bestScore >= 0.84 ? best : null;
    }
    /** Python `prompt_lines`：`    中文 = 英文`。 */
    promptLines(limit = 40) {
      return this.rows.slice(0, limit).map(([english, chinese]) => `     ${chinese} = ${english}`);
    }
    toPromptBlock(limit = 40) {
      return this.promptLines(limit).join("\n");
    }
    /** 可序列化的 `[english, chinese]` 行（供 `GM_setValue` 持久化）。 */
    toJSON() {
      return this.rows.map(([english, chinese]) => [english, chinese]);
    }
    /** 合并一组持久化数据（接受 JSON 字符串或数组），返回新增对数。 */
    fromJSON(data) {
      let payload = data;
      if (typeof payload === "string") {
        try {
          payload = JSON.parse(payload);
        } catch {
          return 0;
        }
      }
      if (!Array.isArray(payload)) return 0;
      return this.addRows(payload);
    }
    /** 从 `GM_getValue` 恢复词库（缺省键 `unipus.vocab.v1`），返回新增对数。 */
    loadFromStorage(key = VOCAB_STORAGE_KEY) {
      try {
        return this.fromJSON(gmGetValue(key, null));
      } catch {
        return 0;
      }
    }
    /** 落盘到 `GM_setValue`；返回是否写入。 */
    saveToStorage(key = VOCAB_STORAGE_KEY) {
      if (!this.rows.length) return false;
      try {
        gmSetValue(key, this.toJSON());
        return true;
      } catch {
        return false;
      }
    }
  };
  var OBJECTIVE_TYPES = /* @__PURE__ */ new Set([
    "SINGLE_CHOICE",
    "MULTIPLE_CHOICE",
    "LISTENING_CHOICE",
    "VIDEO_CHOICE",
    "TRUE_FALSE",
    "SORTING",
    "FILL_IN",
    "LISTENING_FILL_IN"
  ]);
  function optionLetters2(question) {
    return (question.options ?? []).map(
      (option, index) => String(option.letter || String.fromCharCode(65 + index))
    );
  }
  function linkLabel(text, numbered = true) {
    const pattern = numbered ? /^\s*\d{1,2}\s*[.、:：)）]\s+/ : /^\s*[A-Za-z]\s*[.、:：)）]\s+/;
    return String(text ?? "").replace(pattern, "").trim();
  }
  function hasOptionImages(question) {
    const candidates = [
      question.element ?? null,
      ...(question.options ?? []).map((option) => option.element ?? null)
    ];
    for (const element of candidates) {
      try {
        if (element && typeof element.querySelector === "function") {
          if (element.querySelector("img[src], img[data-src]")) return true;
        }
      } catch {
      }
    }
    return false;
  }
  var PromptBuilder = class {
    vocabStore;
    constructor(vocabStore) {
      this.vocabStore = vocabStore ?? null;
    }
    build(questions, globalDirections = "", options = {}) {
      const lines = [];
      const materialCount = options.materialCount ?? 0;
      if (materialCount > 1) {
        lines.push(
          `【注意】本章节共有 ${materialCount} 份材料/音频转写，请根据问题判断使用哪份。`
        );
        lines.push("");
      }
      let effectiveDirections = String(globalDirections ?? "");
      if (!effectiveDirections && questions.length) {
        effectiveDirections = String(questions[0].directions ?? "");
      }
      if (effectiveDirections) {
        lines.push(`【题目指示】${effectiveDirections}`);
        lines.push("");
      }
      lines.push(...this.vocabularyBlock(questions));
      const typeCounts = /* @__PURE__ */ new Map();
      for (const question of questions) {
        const name = questionTypeName(question);
        typeCounts.set(name, (typeCounts.get(name) ?? 0) + 1);
      }
      if (typeCounts.has("VOCABULARY_TEST")) lines.push(...this.vocabularyTestHints());
      if (typeCounts.has("BANKED_CLOZE")) lines.push(...this.bankedClozeHints());
      const textQuestionCount = typeCounts.get("TEXT") ?? 0;
      for (const question of questions) {
        const name = questionTypeName(question);
        if (name === "TEXT") {
          lines.push(
            ...this.buildText(question, effectiveDirections, textQuestionCount > 1)
          );
        } else {
          lines.push(...this.buildQuestion(question, name));
        }
      }
      if (questions.some((question) => OBJECTIVE_TYPES.has(questionTypeName(question)))) {
        lines.push(
          "【核对要求】作答前逐题回到材料原文核对：选择题排除与原文矛盾的选项；填空题逐空定位原句并抄写缺失词，不要添加修饰词，排序题按各选项在原文中首次出现的先后排列。"
        );
        lines.push("");
      }
      lines.push(...this.formatInstructions(typeCounts));
      return lines.join("\n");
    }
    vocabularyBlock(questions) {
      if (!this.vocabStore || !this.vocabStore.size) return [];
      const needed = questions.some((question) => {
        const name = questionTypeName(question);
        if (name === "RECORD") return true;
        if (["FILL_IN", "TEXT", "BANKED_CLOZE", "MY_VOICE_TEXT"].includes(name)) {
          return blankCjkHints(question).length > 0 || /[\u4e00-\u9fa5]/.test(String(question.text ?? ""));
        }
        return false;
      });
      if (!needed) return [];
      return [
        "【Vocabulary 对照表（来自本单元 Vocabulary 页，填空/口语稿的用词以它为准）】",
        ...this.vocabStore.promptLines(),
        "【要求】中文括注的空位若在下表里出现，用词必须取自表里的英文写法，不要自己意译或换同义词。",
        "【词形】词形由你按句子语法判断——该用 -ing / -ed / 复数 / 首字母大写时就改，但词干必须与表里一致；改完要保证整句读起来通顺。",
        ""
      ];
    }
    vocabularyTestHints() {
      return [
        "【重要提示】这是词汇测试题，包含以下类型：",
        "- 类型A（英文→中文）：题干是英文单词，选项是中文释义",
        "- 类型B（中文→英文）：题干是中文释义，选项是英文单词",
        "- 类型C（语境填空）：题干是英文句子，选项是单词填入",
        "请仔细分析每道题的具体类型，选择最准确的答案。\n"
      ];
    }
    bankedClozeHints() {
      return [
        "【重要提示】这是选词填空题，请从给定的单词/短语列表中选择最合适的填入空白处。\n",
        "【格式要求】只需返回答案本身，不要添加括号注释、不要解释、不要变形说明！",
        "【词形】若 Directions 要求 Change the form where necessary，答案必须是变形后的形式，不是词库原样。"
      ];
    }
    buildQuestion(question, name) {
      switch (name) {
        case "VOCABULARY_TEST":
          return this.buildVocabTest(question);
        case "BANKED_CLOZE":
          return this.buildBankedCloze(question);
        case "DROPDOWN_SELECT":
          return this.buildDropdownSelect(question);
        case "SINGLE_CHOICE":
          return this.buildSingleChoice(question);
        case "MULTIPLE_CHOICE":
          return this.buildMultipleChoice(question);
        case "TRUE_FALSE":
          return this.buildTrueFalse(question);
        case "SORTING":
          return this.buildSorting(question);
        case "FILL_IN":
          return this.buildFillIn(question);
        case "MY_VOICE_TEXT":
          return this.buildMyVoiceText(question);
        case "DISCUSSION_BOARD":
          return this.buildDiscussionBoard(question);
        case "VIDEO":
        case "VOCABULARY_FLASHCARD":
          return [];
        case "LISTENING_FILL_IN":
          return this.buildListeningFillIn(question);
        case "LISTENING_CHOICE":
          return this.buildListeningChoice(question);
        case "VIDEO_CHOICE":
          return this.buildVideoChoice(question);
        case "MATCHING":
          return this.buildMatching(question);
        case "PARAGRAPH_MATCH":
          return this.buildParagraphMatch(question);
        case "LINK_MATCH":
          return this.buildLinkMatch(question);
        default:
          return this.buildUnknown(question);
      }
    }
    buildLinkMatch(question) {
      const prompts = (question.link_items ?? []).filter((item) => item.side === "right");
      const lines = [
        `${question.number}. 【连线匹配】把每个提示和它对应的选项连起来`,
        "   提示:"
      ];
      prompts.forEach((item, index) => {
        lines.push(`     ${index + 1}. ${linkLabel(item.text, true)}`);
      });
      lines.push("   选项:");
      for (const option of question.options ?? []) {
        lines.push(`     ${option.letter}. ${option.text}`);
      }
      lines.push(
        "   请判断每个提示对应哪个选项（同一选项不应重复使用），",
        `   只返回 {提示序号}.{选项字母}，例如 1.D 2.C 3.A 4.B（共 ${prompts.length} 组）`,
        ""
      );
      return lines;
    }
    buildMatching(question) {
      const letters = question.banked_options?.length ? question.banked_options : optionLetters2(question);
      const lines = [
        `${question.number}. 【匹配题】把陈述和人物字母配对`,
        "   本题的空里只需要填一个字母，不要写单词或句子。",
        `   可选字母: ${letters.join(" / ")}`
      ];
      (question.banked_blanks ?? []).forEach((blank, index) => {
        lines.push(`   空${(blank.index ?? index) + 1}: ${blank.statement ?? ""}`);
      });
      lines.push(
        "   请根据音频/视频转写判断每个人说了哪一句，",
        `   只返回 {空号}.{字母}，例如 1.A 2.C（共 ${(question.banked_blanks ?? []).length} 个空）`,
        "   同一个字母可以在不同题里重复使用，但如果人数与陈述数相同则不要重复。",
        ""
      );
      return lines;
    }
    buildParagraphMatch(question) {
      const letters = question.banked_options?.length ? question.banked_options : [..."ABCDEFGHIJKLMNO"];
      const lines = [
        `${question.number}. 【段落信息匹配】阅读带字母的段落，判断每条陈述出自哪一段`,
        `   可选段落字母: ${letters.join(" ")}`,
        "   【阅读材料】",
        String(question.text ?? "").slice(0, 12e3),
        "",
        "   【陈述】"
      ];
      (question.banked_blanks ?? []).forEach((blank, index) => {
        lines.push(`   ${(blank.index ?? index) + 1}. ${blank.statement ?? ""}`);
      });
      lines.push(
        "",
        "   要求：每条陈述只填一个段落字母，不要写单词或句子；同一个段落可以被多条陈述重复选用。",
        `   只返回 空号.字母，例如 1.${letters[0]} 2.${letters[letters.length - 1]}（共 ${(question.banked_blanks ?? []).length} 个空）`,
        ""
      );
      return lines;
    }
    buildSorting(question) {
      const lines = [
        `${question.number}. 【排序题】${question.text}`,
        "   请先在材料/转写中定位每个选项的原句，再按原句首次出现的先后排序。",
        "   不要按常识、重要性或选项当前顺序排列。"
      ];
      for (const option of question.options ?? []) {
        lines.push(`   ${option.letter}. ${option.text}`);
      }
      lines.push("", "   要求：只返回排序后的选项字母，格式如：B E A D C F", "");
      return lines;
    }
    buildVideoChoice(question) {
      const lines = [
        `${question.number}. 【视频选择题】${question.text}`,
        "   请根据前面提供的视频转写内容选择最佳答案。"
      ];
      for (const option of question.options ?? []) {
        lines.push(`   ${option.letter}. ${option.text}`);
      }
      lines.push("");
      return lines;
    }
    buildListeningChoice(question) {
      const lines = [
        `${question.number}. 【听力选择题】${question.text}`,
        "   请结合前面提供的音频转写内容和题干、选项中的图片信息选择最佳答案。"
      ];
      for (const option of question.options ?? []) {
        lines.push(`   ${option.letter}. ${option.text}`);
      }
      lines.push("");
      return lines;
    }
    buildListeningFillIn(question) {
      const directions = String(question.directions ?? "").toLowerCase();
      const mediaLabel = ["watch", "video", "clip", "view"].some((keyword) => directions.includes(keyword)) ? "视频填空题" : "听力填空题";
      const lines = [
        `${question.number}. 【${mediaLabel}】`,
        String(question.text ?? ""),
        "",
        "【答题要求】",
        "1. 这是一个音频/视频理解题，请同时根据转写内容和每个空的左右上下文作答",
        "2. 答案优先照抄转写原文里的片段，取刚好能填进空的最短片段，保留原文的冠词、介词、数字和单位写法，不要同义改写或概括",
        "3. 每空只填写缺失部分，不要重复空格左边或右边已经出现的词",
        "4. 如果左边已有 be going to / I'm going to / we're 等结构，答案要能直接拼进原句并保持语法通顺",
        "5. 表格或列表题可参考行标题、列标题判断该空该填哪一类信息；同一个信息有几种说法时，选最具体、最贴合标题的那一种",
        "6. 答案形态要与空位一致：行标题本身已经表达的含义（如长度、宽度、时长）不要在答案里再写一遍；同一信息有形容词和名词两种写法时，选能直接嵌进整行的那一种",
        "7. 不要填整句，不要串用其他空的答案",
        ""
      ];
      (question.banked_blanks ?? []).forEach((blank, index) => {
        lines.push(`   空${(blank.index ?? index) + 1}: ${blank.sentence ?? ""}`);
        if (blank.label) lines.push(`      行标题: ${blank.label}`);
        if (blank.left_context || blank.right_context) {
          lines.push(`      左侧: ${blank.left_context ?? ""}`);
          lines.push(`      右侧: ${blank.right_context ?? ""}`);
        }
      });
      lines.push("");
      return lines;
    }
    buildVocabTest(question) {
      const lines = [`${question.number}. 【词汇题】${question.text}`];
      const textClean = String(question.text ?? "").replace(/^\d+[.、)\]]\s*/, "").trim();
      if (/^[a-zA-Z\-]+$/.test(textClean) && textClean.length <= 20) {
        lines.push("   → 选择该英文单词的正确中文释义");
      } else if (/[\u4e00-\u9fa5]/.test(textClean)) {
        lines.push("   → 选择该中文释义对应的正确英文表达");
      } else if (textClean.includes("_") || textClean.length > 50) {
        lines.push("   → 根据句子语境选择最合适的单词");
      }
      for (const option of question.options ?? []) {
        lines.push(`   ${option.letter}. ${option.text}`);
      }
      lines.push("");
      return lines;
    }
    buildBankedCloze(question) {
      const phrase = isPhraseMode(question);
      const lines = [
        `${question.number}. 【选词填空】请从以下选项中选择最合适的${phrase ? "短语" : "单词"}填入空白处：`,
        `   可选${phrase ? "短语" : "单词"}: ${(question.banked_options ?? []).join(", ")}`
      ];
      let material = "";
      for (const line of String(question.text ?? "").split(/\r?\n/)) {
        if (line.startsWith("【全文】")) {
          material = line.slice("【全文】".length).trim();
          break;
        }
      }
      if (material) lines.push(`   全文: ${material.slice(0, 1800)}`);
      lines.push("   注意：题干里的词库一般每个词只能用一次，且必须按语法改变词形。");
      if (String(question.directions ?? "").trim()) {
        lines.push(`   Directions: ${String(question.directions ?? "").trim().slice(0, 400)}`);
      }
      if (isExpressionBankQuestion(question)) lines.push(...EXPRESSION_BANK_HINTS);
      if (phrase) {
        lines.push(
          "注意：这是短语填空！请填写完整短语（如 'in advance' 而不是 'advance'）。",
          "必要时需要改变短语的形式（如时态、单复数等）。"
        );
      } else {
        lines.push(" 注意：必要时需要改变单词形式（如时态、单复数等）。");
      }
      lines.push("");
      (question.banked_blanks ?? []).forEach((blank, index) => {
        const context = String(blank.context ?? "");
        const clipped = context.length > 400 ? `${context.slice(0, 400)}...` : context;
        lines.push(`   空${index + 1}: ${clipped.replace(/<[^>]+>/g, "")}`);
      });
      lines.push("", "   要求：");
      if (phrase) {
        lines.push("1. 必须填写完整短语（不要只填部分）");
        lines.push("2. 按顺序给出答案，格式：1.in advance 2.make the most of ...");
      } else {
        lines.push("1. 按顺序给出答案，格式：1.word1 2.word2 ...");
      }
      lines.push("");
      return lines;
    }
    buildSingleChoice(question) {
      const lines = [`${question.number}. 【单选】${question.text}`];
      for (const option of question.options ?? []) {
        lines.push(` ${option.letter}. ${option.text}`);
      }
      lines.push("");
      return lines;
    }
    buildMultipleChoice(question) {
      const lines = [`${question.number}. 【多选】${question.text}`, "   （注意：本题有多个正确答案）"];
      for (const option of question.options ?? []) {
        lines.push(`   ${option.letter}. ${option.text}`);
      }
      if (hasOptionImages(question)) {
        lines.push(
          "   图片选项必须核对图片人物与听力中的说话者是否对应，包括 he/she；不能只因活动关键词出现在转写中就选该项。"
        );
      }
      lines.push("");
      return lines;
    }
    buildTrueFalse(question) {
      return [
        `${question.number}. 【判断】${question.text}`,
        "   请根据材料/音频/视频内容判断正误，只回答 T（正确）或 F（错误）。",
        ""
      ];
    }
    buildFillIn(question) {
      const lines = [`${question.number}. 【填空】${question.text}`];
      if ((question.inputs ?? []).length > 1) {
        lines.push(`   （共 ${(question.inputs ?? []).length} 个空）`);
      }
      if (isExpressionBankQuestion(question)) lines.push(...EXPRESSION_BANK_HINTS);
      if (question.banked_options?.length) {
        lines.push(`   可选词: ${question.banked_options.join(", ")}`);
        lines.push("   （只能从可选词中选择；必要时改变词形：单复数/时态/词性/派生词）");
        lines.push("   （若空位位于句子开头，首字母必须大写，否则会扣分）");
      }
      const hints = (question.banked_blanks ?? []).map((blank, index) => ({ blank, index })).filter(({ blank }) => Boolean(blank.hint));
      const contexts = (question.banked_blanks ?? []).map((blank, index) => ({ blank, index })).filter(({ blank }) => Boolean(blank.context));
      const cjkHints = blankCjkHints(question);
      const vocabHits = [];
      if (cjkHints.length && this.vocabStore) {
        cjkHints.forEach((hint, index) => {
          const english = this.vocabStore?.lookup(hint);
          if (english) vocabHits.push(`     空${index + 1}: ${hint} → ${english}`);
        });
      }
      if (vocabHits.length) {
        lines.push("   中文括注对应 Vocabulary 里的原词（用词以它为准）:");
        lines.push(...vocabHits);
        lines.push(
          "   （词形按句子语法自行判断：该用 -ing / -ed / 复数 / 首字母大写时就改，词干不要换词）"
        );
      } else if (cjkHints.length) {
        lines.push("   中文括注提示:");
        cjkHints.forEach((hint, index) => {
          lines.push(`     空${index + 1}: ${hint}`);
        });
        lines.push("   （答案是从本单元 Vocabulary 学过的英文表达，请用教材里的固定搭配）");
      }
      if (hints.length) {
        lines.push(
          "   已给出的字母（题干已印在输入框外面，答案请给完整单词，程序会自动去掉这部分）:"
        );
        lines.push(
          "   优先使用上下文里 Learning 页出现的搭配词汇，不要换成同前缀的其它词；按当前句子语法调整单复数、时态等词形。"
        );
        for (const { blank, index } of hints) {
          let line = `     空${(blank.index ?? index) + 1}: 已给出 ${blank.hint}`;
          if (blank.candidates?.length) {
            line += `；课文里以它开头的词: ${blank.candidates.join(", ")}`;
          }
          lines.push(line);
        }
      }
      if (contexts.length) {
        lines.push("   上下文（只给空位附近的一小段）:");
        for (const { blank, index } of contexts) {
          let line = `     空${(blank.index ?? index) + 1}: ${String(blank.context ?? "").slice(0, 140)}`;
          const right = String(blank.right_context ?? "").trim();
          if (right) line += `  ___  ${right.slice(0, 80)}`;
          lines.push(line);
        }
      }
      lines.push("");
      return lines;
    }
    buildText(question, directions = "", multiText = false) {
      const lines = [`${question.number}. 【简答题】${question.text}`];
      if ((question.inputs ?? []).length > 1) {
        lines.push(`   （共 ${(question.inputs ?? []).length} 小题）`);
      }
      const combinedDirections = `${question.directions ?? ""}
${directions ?? ""}`;
      const target = detectTranslationDirection(String(question.text ?? ""), combinedDirections);
      const multiItem = multiText || (question.inputs ?? []).length > 1;
      if (target === "en") {
        const suffix = multiItem ? "请按题号分别编号输出" : "不要保留中文原文或题号";
        lines.push(`   （翻译题：把原文完整翻译成英文，只输出英文译文，${suffix}）`);
      } else if (target === "zh") {
        const suffix = multiItem ? "请按题号分别编号输出" : "不要保留英文原文或题号";
        lines.push(`   （翻译题：把原文完整翻译成中文，只输出中文译文，${suffix}）`);
      } else if (target === "generic") {
        const suffix = multiItem ? "请按题号分别编号输出" : "不要保留原文或题号";
        lines.push(`   （翻译题：请按题目指示完成翻译，只输出译文，${suffix}）`);
      } else {
        lines.push("   （请提供简洁准确的回答，如果不是翻译题，那么只用英文回答）");
      }
      lines.push("");
      return lines;
    }
    buildMyVoiceText(question) {
      return [
        `${question.number}. 【My voice文字作答】${question.text}`,
        "   要求：只输出一段可直接填写到输入框的英文介绍。",
        "   限制：500字符以内，不要说明自己无法录音或上传。",
        ""
      ];
    }
    buildSpeakingScript(question, directions = "", targetSeconds = 90) {
      const seconds = Number(targetSeconds) || 90;
      const wordsLow = Math.max(60, Math.trunc(seconds * 2.1));
      const wordsHigh = Math.max(wordsLow + 20, Math.trunc(seconds * 2.6));
      const lines = [
        "【口语录音题】页面上只有一个计时录音按钮，没有参考答案，需要你自己说一段英文。",
        `【题目要求】${String(question.text ?? "").trim().slice(0, 900)}`
      ];
      const cleanDirections = String(directions ?? "").trim();
      if (cleanDirections && cleanDirections !== String(question.text ?? "")) {
        lines.push(`【题目指示】${cleanDirections.slice(0, 400)}`);
      }
      if (this.vocabStore && this.vocabStore.size) {
        lines.push("【本单元 Vocabulary（尽量自然地用上这些表达，不要硬塞）】");
        lines.push(...this.vocabStore.promptLines(24));
      }
      lines.push(
        "【输出要求】",
        "1. 只输出可以直接朗读的英文正文；不要标题、不要 markdown、不要括号说明、不要中文。",
        `2. 长度约 ${wordsLow}-${wordsHigh} 词，句子短、口语化，适合朗读。`,
        "3. 紧扣题目要求组织内容，并结合相关材料给出具体回答。"
      );
      return lines.join("\n");
    }
    /**
     * B-15：讨论板发帖（Python `_compose`）：
     * 直接要求 60-90 词英文讨论回复，纯文本、无标题/编号/解释。
     */
    buildDiscussionBoard(question) {
      const topic = String(question.text ?? "").trim().slice(0, 1200);
      return [
        `${question.number}. 【讨论题】${topic}`,
        "   请用英文写一段 60-90 词、观点明确的讨论回复（3 个要点，可举例），",
        "   直接输出正文，不要标题、不要编号、不要解释。",
        ""
      ];
    }
    buildUnknown(question) {
      const lines = [`${question.number}. 【题】${question.text}`];
      for (const option of question.options ?? []) {
        lines.push(`   ${option.letter}. ${option.text}`);
      }
      lines.push("");
      return lines;
    }
    /**
     * B-1 / C-21：v3 下拉题在抓到候选前没有 `context`，此时必须走紧凑格式；
     * 只有 v2 完形填空那种带上下文的 `banked_blanks` 才逐空打印 `空N: context`。
     */
    buildDropdownSelect(question) {
      const blanks = question.banked_blanks ?? [];
      const hasContexts = blanks.some((blank) => String(blank.context ?? "").trim());
      const optionsLine = (question.banked_options ?? []).join(", ");
      if (!blanks.length || !hasContexts) {
        const lines2 = [`${question.number}. 【选择填空】${question.text}`];
        const count = blanks.length || (question.inputs ?? []).length || (String(question.text ?? "").match(/\(\d+\)|\b\d{1,2}\)/g) ?? []).length || 1;
        lines2.push(`   （共 ${count} 个空，按空号 1..${count} 顺序作答）`);
        if (optionsLine) {
          lines2.push(`   可选选项: ${optionsLine}`);
          lines2.push("   （只能从选项中选择；必要时按语法改变词形，句首记得大写）");
        }
        lines2.push("   要求：按顺序给出答案，格式：1.答案1 2.答案2 ...");
        lines2.push("");
        return lines2;
      }
      const lines = [
        `${question.number}. 【选择填空】请从选项中选择合适的词填入空白处：`
      ];
      if (optionsLine) lines.push(`   可选选项: ${optionsLine}`);
      const fullTextLine = String(question.text ?? "").split(/\r?\n/).find((line) => line.startsWith("【全文】"));
      const passage = fullTextLine ? fullTextLine.slice("【全文】".length).trim().slice(0, 6e3) : String(question.text ?? "").trim().slice(0, 6e3);
      if (passage) lines.push(`   全文: ${passage}`);
      lines.push("");
      blanks.forEach((blank, index) => {
        const context = String(blank.context ?? "");
        const clipped = context.length > 400 ? `${context.slice(0, 400)}...` : context;
        lines.push(`   空${index + 1}: ${clipped.replace(/<[^>]+>/g, "")}`);
      });
      lines.push("", "要求：按顺序给出答案，格式：1.do 2.make ...", "");
      return lines;
    }
    formatInstructions(typeCounts) {
      const lines = ["-".repeat(50), "请按以下格式回答："];
      const hasSingle = typeCounts.has("SINGLE_CHOICE") || typeCounts.has("VOCABULARY_TEST") || typeCounts.has("LISTENING_CHOICE") || typeCounts.has("VIDEO_CHOICE");
      const hasMultiple = typeCounts.has("MULTIPLE_CHOICE");
      if (hasSingle && !hasMultiple) {
        lines.push("单选题: 直接返回选项字母，如：A 或 1.A");
        lines.push("注意：每道题只选一个答案！");
      } else if (hasMultiple && !hasSingle) {
        lines.push("多选题: 返回多个字母，如：AB 或 1.AB");
        lines.push("注意：每道题可能有一个或多个正确答案！");
      } else if (hasSingle && hasMultiple) {
        lines.push("混合题型：");
        lines.push("- 单选题: 返回单个字母，如：A");
        lines.push("- 多选题: 返回多个字母，如：AB");
        lines.push("请仔细判断每道题是单选还是多选！");
        lines.push("判断依据：题目明确标注'多选'或有多个正确选项时选多个，否则单选");
      }
      if (typeCounts.has("BANKED_CLOZE") || typeCounts.has("DROPDOWN_SELECT")) {
        lines.push("选词/选择填空: 1.答案1 2.答案2 ...（答案可以是多词短语）");
      }
      if (typeCounts.has("FILL_IN")) {
        lines.push("填空题: 每空一行，按空号编号：\n1. 答案1\n2. 答案2 ...（可多词，保留小数）");
      }
      if (typeCounts.has("LISTENING_FILL_IN")) {
        lines.push("听力/视频填空题: 每空一行，按空号编号：\n1. 答案1\n2. 答案2 ...（照抄转写原文，保留小数）");
      }
      if (typeCounts.has("TRUE_FALSE")) lines.push("判断题: 每题回答 T 或 F，如：1.T 2.F");
      if (typeCounts.has("TEXT")) {
        const textCount = typeCounts.get("TEXT") ?? 0;
        lines.push(
          textCount > 1 ? `简答题: 1.答案内容...（本页共 ${textCount} 道简答题，必须从 1 到 ${textCount} 逐题编号、每题单独一行输出；答案正文里出现的 Para. 2. / Note 3. 之类引用不是题号，不要省略）` : "简答题: 1.答案内容..."
        );
      }
      if (typeCounts.has("MY_VOICE_TEXT")) lines.push("My voice文字作答: 1.英文介绍内容（500字符以内）");
      if (typeCounts.has("SORTING")) lines.push("排序题: 按题号返回排序后的字母，如：1.B E A D C F");
      if (typeCounts.has("MATCHING")) lines.push("匹配题: 每空一个字母，格式：1.B 2.A 3.F（不要写单词）");
      if (typeCounts.has("PARAGRAPH_MATCH")) {
        lines.push("段落信息匹配: 1.H 2.N ...（只填段落字母，同一段可重复）");
      }
      if (typeCounts.has("LINK_MATCH")) {
        lines.push("连线匹配: 提示序号配选项字母，格式：1.D 2.C 3.A 4.B（不要写选项原文）");
      }
      lines.push("-".repeat(50));
      return lines;
    }
    /** v3：同一题组多道填小题时，要求按整组空号连续编号。 */
    buildFillFormatHint(questions) {
      const fillQuestions = questions.filter(
        (question) => ["FILL_IN", "DROPDOWN_SELECT"].includes(questionTypeName(question))
      );
      const blankCount = (question) => questionAnswerCount(question) || 1;
      const totalBlanks = fillQuestions.reduce((sum, question) => sum + blankCount(question), 0);
      if (fillQuestions.length < 2 || totalBlanks < 2) return "";
      const ranges = [];
      let offset = 0;
      for (const question of fillQuestions) {
        const count = blankCount(question);
        ranges.push(
          `小题${question.number} 的局部空号 1..${count} 对应整组空号 ${offset + 1}..${offset + count}`
        );
        offset += count;
      }
      return `
【本题组格式】
本题目组共 ${fillQuestions.length} 道小题、${totalBlanks} 个空，请按空号 1..${totalBlanks} 连续编号作答，不要按小题再分组，也不要在答案里加括号或额外题号，例如：1.answer1 2.answer2 3.answer3
` + ranges.join("\n") + "\n";
    }
    /** v3：把每个空抓到的下拉候选写进 prompt。 */
    buildDropdownOptionsPrompt(questions) {
      if (!questions.length) return "";
      const lines = [];
      let offset = 0;
      for (const question of questions) {
        const blanks = question.banked_blanks ?? [];
        blanks.forEach((blank, localIndex) => {
          const index = offset + localIndex + 1;
          const options = (blank.options ?? []).map((option) => String(option ?? "").trim()).filter(Boolean);
          if (options.length) lines.push(`   空${index} 候选: ${options.join(" / ")}`);
        });
        const allOptions = [...new Set(blanks.flatMap((blank) => blank.options ?? []).filter(Boolean))];
        if (allOptions.length && !(question.banked_options ?? []).length) {
          question.banked_options = allOptions;
        }
        offset += questionAnswerCount(question) || blanks.length || 1;
      }
      if (!lines.length) return "";
      return `
【空位候选】每个空只能从下列候选中选择，尽量按原样（含大小写）作答：
${lines.join(
        "\n"
      )}
`;
    }
    buildGroupPrompt(questions, direction = "", groupType = "", kind = "", options = {}) {
      let prompt = this.build(questions, direction, options);
      prompt += this.buildFillFormatHint(questions);
      if (groupType === "fill_blanks_dropdown_group" || kind === "dropdown") {
        prompt += this.buildDropdownOptionsPrompt(questions);
      }
      return prompt;
    }
  };
  var SYSTEM_PROMPT = `你是一个专业的英语教学助手，擅长分析英语题目。
请根据题目要求给出准确答案，注意区分不同题型：
- 词汇匹配题：根据英文选中文，或根据中文选英文
- 选词填空：选择最合适的单词填入
- 阅读理解：基于文章内容作答
- 听力选择题：基于音频转写内容作答
- 视频选择题：基于视频转写内容作答
- 排序题：根据材料出现顺序返回选项字母序列`;
  var AiRequestError = class extends Error {
    status;
    body;
    constructor(message, status = 0, body = "") {
      super(message);
      this.name = "AiRequestError";
      this.status = status;
      this.body = body;
    }
  };
  function defaultAiTransport() {
    return async (request) => {
      const response = await gmRequestPromise({
        method: "POST",
        url: request.url,
        headers: request.headers,
        data: request.body,
        timeout: Math.max(1, Math.round(request.timeout * 1e3)),
        responseType: "text"
      });
      return { status: response.status, text: response.text };
    };
  }
  function contentToText(content) {
    if (typeof content === "string") return content;
    if (Array.isArray(content)) {
      return content.map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && typeof part.text === "string") {
          return part.text;
        }
        return "";
      }).join("");
    }
    return "";
  }
  var OpenAICompatibleClient = class {
    config;
    enabled;
    conversationHistory = [];
    materialMessages = [];
    currentChapterId = null;
    accumulatedPassages = /* @__PURE__ */ new Set();
    _transport;
    _log;
    _sleep;
    _random;
    _stopRequested;
    constructor(options) {
      this.config = options.config;
      this.enabled = isAiConfigured(options.config);
      this._transport = options.transport ?? defaultAiTransport();
      this._log = options.log ?? (() => void 0);
      this._sleep = options.sleep ?? ((seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1e3)));
      this._random = options.random ?? Math.random;
      this._stopRequested = options.stopRequested ?? (() => false);
    }
    startNewChapter(chapterId) {
      this.currentChapterId = String(chapterId ?? "");
      this._log(` 记录章节: ${this.currentChapterId.slice(0, 50)}`);
    }
    forceReset(chapterId) {
      this.conversationHistory = [];
      this.materialMessages = [];
      this.currentChapterId = String(chapterId ?? "");
      this.accumulatedPassages = /* @__PURE__ */ new Set();
      this._log(` 强制重置章节: ${this.currentChapterId.slice(0, 50)}`);
    }
    addPassageIfNew(passage) {
      return this.addContextIfNew(passage, "阅读材料", "材料");
    }
    addAudioTranscriptIfNew(transcript) {
      return this.addContextIfNew(transcript, "听力音频转写", "音频转写");
    }
    addVideoTranscriptIfNew(transcript) {
      return this.addContextIfNew(transcript, "视频转写", "视频转写");
    }
    addContextIfNew(content, label, ackLabel) {
      const text = String(content ?? "");
      if (!text.trim() || label === "阅读材料" && text.length < 50) return false;
      const passageHash = md5Hex(text).slice(0, 16);
      if (this.accumulatedPassages.has(passageHash)) {
        this._log(`    ${ackLabel}已存在，跳过`);
        return false;
      }
      this.accumulatedPassages.add(passageHash);
      const materialIndex = this.accumulatedPassages.size;
      this.materialMessages.push({
        role: "user",
        content: `【${label} ${materialIndex}】

${text}

请理解以上内容，等待后续问题。`
      });
      this.materialMessages.push({
        role: "assistant",
        content: `我已理解${ackLabel} ${materialIndex}。请提出问题。`
      });
      this._log(
        `    新增${ackLabel}（${text.length}字符），当前共${this.accumulatedPassages.size}份上下文`
      );
      return true;
    }
    _screenshotDataUrl(screenshot) {
      if (!screenshot) return null;
      if (typeof screenshot === "string") {
        return screenshot.startsWith("data:") ? screenshot : `data:image/png;base64,${screenshot}`;
      }
      return `data:image/png;base64,${base64Encode(screenshot)}`;
    }
    _chatUrl() {
      const base = String(this.config.base_url ?? "").replace(/\/+$/, "");
      return `${base}/chat/completions`;
    }
    _headers() {
      return {
        "Content-Type": "application/json",
        Authorization: `Bearer ${String(this.config.api_key ?? "")}`
      };
    }
    _isBudgetRejection(message) {
      const text = message.toLowerCase();
      return text.includes("max_tokens") || text.includes("max output") || text.includes("too large") || text.includes("maximum context");
    }
    _isImageUnsupportedError(error) {
      const text = String(error instanceof Error ? error.message : error).toLowerCase();
      if (!["image", "vision", "multimodal", "image_url", "unsupported content"].some(
        (word) => text.includes(word)
      )) {
        return false;
      }
      const status = error instanceof AiRequestError ? error.status : 0;
      return !status || [400, 404, 413, 415, 422].includes(status);
    }
    async _post(body, timeout) {
      const response = await this._transport({
        url: this._chatUrl(),
        method: "POST",
        headers: this._headers(),
        body: JSON.stringify(body),
        timeout
      });
      const status = Number(response.status) || 0;
      if (status < 200 || status >= 300) {
        throw new AiRequestError(`HTTP ${status}: ${response.text.slice(0, 800)}`, status, response.text);
      }
      let parsed;
      try {
        parsed = JSON.parse(response.text);
      } catch {
        throw new AiRequestError("响应不是 JSON", status, response.text);
      }
      if (!parsed || typeof parsed !== "object") {
        throw new AiRequestError("响应结构异常", status, response.text);
      }
      return parsed;
    }
    /**
     * 兼容 §4.1 的 `ask`：预算减半、推理耗尽加倍重试、多模态降级、历史上限 20。
     */
    async ask(prompt, options = {}) {
      if (!this.enabled) {
        this._log("    未配置 AI 接口，无法调用大模型作答");
        return null;
      }
      let screenshot = this._screenshotDataUrl(options.screenshot);
      if (options.requireImage && !screenshot) {
        this._log("   需要题目图片上下文但截图不可用，停止作答");
        return null;
      }
      const retryCount = Math.max(1, Math.trunc(options.retryCount ?? 3));
      const timeout = options.timeout ?? 120;
      const stopRequested = options.stopRequested ?? this._stopRequested;
      let maxTokens = Math.max(Number(this.config.max_tokens ?? 0) || 0, 32768);
      let requestTokens = maxTokens;
      this._log(
        `AI请求: model=${String(this.config.model ?? "")} endpoint=${this._chatUrl()} prompt=${prompt.length}字 材料=${this.materialMessages.length}份 历史=${this.conversationHistory.length}轮 超时=${timeout}s 重试上限=${retryCount}`
      );
      for (let attempt = 0; attempt < retryCount; attempt += 1) {
        if (stopRequested()) return null;
        try {
          const askPrompt = attempt > 0 ? `${prompt}

【重要】请直接给出最终答案，不要输出推理过程，不要解释。` : prompt;
          const userMessage = screenshot ? {
            role: "user",
            content: [
              { type: "text", text: askPrompt },
              { type: "image_url", image_url: { url: screenshot } }
            ]
          } : { role: "user", content: askPrompt };
          const messages = [
            { role: "system", content: SYSTEM_PROMPT },
            ...this.materialMessages,
            ...this.conversationHistory,
            userMessage
          ];
          requestTokens = maxTokens;
          let response;
          for (; ; ) {
            try {
              response = await this._post(
                {
                  model: this.config.model,
                  messages,
                  temperature: this.config.temperature,
                  max_tokens: requestTokens
                },
                timeout
              );
              break;
            } catch (error) {
              const message = error instanceof Error ? error.message : String(error);
              if (this._isBudgetRejection(message) && requestTokens > 4096) {
                requestTokens = Math.floor(requestTokens / 2);
                this._log(
                  `    模型不接受 max_tokens，减半到 ${requestTokens} 重试`
                );
                continue;
              }
              throw error;
            }
          }
          maxTokens = requestTokens;
          const choices = Array.isArray(response.choices) ? response.choices : [];
          const choice = choices[0];
          const finishReason = choice?.finish_reason;
          const answer = contentToText(choice?.message?.content ?? "").trim();
          if (!answer) {
            if (finishReason === "length") {
              if (attempt === retryCount - 1) {
                this._log("推理耗尽 token，已达到最大重试次数");
                return null;
              }
              if (maxTokens < 32768) maxTokens = Math.min(maxTokens * 2, 32768);
              this._log(
                `推理耗尽 token（finish_reason=length），使用 max_tokens=${maxTokens} 和简化问法重试`
              );
              continue;
            }
            this._log(`模型返回空内容（finish_reason=${String(finishReason)}）`);
            return null;
          }
          if (options.remember !== false) {
            this.conversationHistory.push({ role: "user", content: prompt });
            this.conversationHistory.push({ role: "assistant", content: answer });
            this.conversationHistory = this.conversationHistory.slice(-20);
          }
          this._log(`AI响应成功（第 ${attempt + 1}/${retryCount} 次）：${answer.length} 字`);
          return answer;
        } catch (error) {
          if (screenshot && this._isImageUnsupportedError(error)) {
            if (options.requireImage) {
              this._log("   接口无法识别题目图片，停止作答");
              return null;
            }
            screenshot = null;
            this._log("   接口拒绝图片，改用纯文本重试");
          }
          if (attempt < retryCount - 1) {
            const delay = 2 ** attempt + this._random();
            await this._sleep(delay);
          }
          const message = error instanceof Error ? error.message : String(error);
          const status = error instanceof AiRequestError ? error.status : 0;
          this._log(
            `AI调用失败（第 ${attempt + 1}/${retryCount} 次，HTTP ${status || "-"}）：${message.slice(0, 400)}`
          );
        }
      }
      return null;
    }
    /** §6.8 API 探活：POST `ping`，max_tokens=1，15s 超时。 */
    async testConnection(timeout = 15) {
      if (!this.enabled) {
        return { ok: true, apiOk: false, apiFail: false, apiStatus: "未配置 API" };
      }
      const started = Date.now();
      try {
        const response = await this._transport({
          url: this._chatUrl(),
          method: "POST",
          headers: this._headers(),
          body: JSON.stringify({
            model: this.config.model,
            messages: [{ role: "user", content: "ping" }],
            max_tokens: 1
          }),
          timeout
        });
        const elapsedMs = Date.now() - started;
        const status = Number(response.status) || 0;
        if (status >= 200 && status < 300) {
          return {
            ok: true,
            apiOk: true,
            apiFail: false,
            apiStatus: `接口正常 · ${(elapsedMs / 1e3).toFixed(1)} s`,
            elapsedMs,
            statusCode: status
          };
        }
        if (status === 401 || status === 403) {
          return {
            ok: false,
            apiOk: false,
            apiFail: true,
            apiStatus: `API Key 无效 · ${status}`,
            elapsedMs,
            statusCode: status
          };
        }
        return {
          ok: false,
          apiOk: false,
          apiFail: true,
          apiStatus: `接口异常 · ${status}`,
          elapsedMs,
          statusCode: status
        };
      } catch (error) {
        const name = error instanceof Error ? error.name : "Error";
        return {
          ok: false,
          apiOk: false,
          apiFail: true,
          apiStatus: `接口连不上 · ${name}`,
          error: error instanceof Error ? error.message : String(error)
        };
      }
    }
  };

  // src/core/logger.ts
  function logLevel(message) {
    const text = String(message ?? "").toLowerCase();
    if (/失败|异常|错误|阻断/.test(text) || /\b(error|exception|traceback|fatal)\b/.test(text)) {
      return "error";
    }
    if (/警告|重试|超时|跳过|未找到|未能|没有找到|请手动/.test(text) || /(未|没有).{0,6}(完成|成功|提交|就绪)/.test(text) || /\b(warning|warn|retry|timeout|skipped)\b/.test(text)) {
      return "warning";
    }
    if (/成功|完成|就绪|已提交/.test(text)) return "success";
    return "info";
  }
  var SEPARATOR_RE = /^[\s=*\-–—_]+$/;
  var SECRET_KEYS = ["api_key", "token_full", "stt_api_key", "tts_api_key"];
  var LOG_STORAGE_KEY = "unipus.logs.v1";
  var LOG_PERSIST_LIMIT = 300;
  function formatLogTime(date = /* @__PURE__ */ new Date()) {
    const pad = (value) => String(value).padStart(2, "0");
    return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }
  function formatLogDate(date = /* @__PURE__ */ new Date()) {
    const pad = (value) => String(value).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }
  var LOG_LEVELS = /* @__PURE__ */ new Set(["debug", "info", "success", "warning", "error"]);
  function normalizePersistedEntry(raw) {
    if (!raw || typeof raw !== "object") return null;
    const record = raw;
    const message = String(record.message ?? "").trim();
    if (!message) return null;
    const level = String(record.level ?? "info");
    const id = Number(record.id);
    return {
      id: Number.isFinite(id) && id > 0 ? Math.trunc(id) : 0,
      time: String(record.time ?? ""),
      message,
      level: LOG_LEVELS.has(level) ? level : "info",
      ...record.date ? { date: String(record.date) } : {}
    };
  }
  var Logger = class {
    maxEntries;
    debugMode;
    persist;
    persistKey;
    persistLimit;
    _entries = [];
    _id = 0;
    _secrets = [];
    _subscribers = /* @__PURE__ */ new Set();
    constructor(options = {}) {
      this.maxEntries = Math.max(1, Math.trunc(options.maxEntries ?? 500));
      this.debugMode = Boolean(options.debugMode);
      this.persist = options.persist === true;
      this.persistKey = options.persistKey ?? LOG_STORAGE_KEY;
      this.persistLimit = Math.max(1, Math.trunc(options.persistLimit ?? LOG_PERSIST_LIMIT));
      if (options.secrets) this.setSecrets(options.secrets);
      if (options.config) this.setConfig(options.config);
      if (this.persist) this._loadPersisted();
    }
    get entries() {
      return this._entries;
    }
    get size() {
      return this._entries.length;
    }
    subscribe(callback) {
      this._subscribers.add(callback);
      return () => {
        this._subscribers.delete(callback);
      };
    }
    /** 只有用户显式「清空」时才同时清内存与 GM 存储。 */
    clear() {
      this._entries = [];
      if (!this.persist) return;
      try {
        gmDeleteValue(this.persistKey);
      } catch {
      }
    }
    /** 从 GM 存储恢复历史日志（跨页跳转后仍保留）。 */
    _loadPersisted() {
      let raw;
      try {
        raw = gmGetValue(this.persistKey, []);
      } catch {
        return;
      }
      if (typeof raw === "string") {
        try {
          raw = JSON.parse(raw);
        } catch {
          return;
        }
      }
      if (!Array.isArray(raw)) return;
      const entries = [];
      for (const item of raw) {
        const entry = normalizePersistedEntry(item);
        if (entry) entries.push(entry);
      }
      if (!entries.length) return;
      this._entries = entries.slice(-this.maxEntries);
      this._id = this._entries.reduce((max, entry) => Math.max(max, entry.id), 0);
    }
    /** 合并落盘（容错：存储异常绝不能影响主流程）。 */
    _persistEntries() {
      if (!this.persist) return;
      try {
        gmSetValue(this.persistKey, this._entries.slice(-this.persistLimit));
      } catch {
      }
    }
    /** 用配置刷新脱敏 secrets 与 debug 开关。 */
    setConfig(config) {
      if (!config) return;
      if (typeof config.debug_mode === "boolean") this.debugMode = config.debug_mode;
      const secrets = SECRET_KEYS.map((key) => String(config[key] ?? "").trim()).filter(Boolean);
      this.setSecrets(secrets);
    }
    setSecrets(secrets) {
      this._secrets = [...new Set(secrets.map((secret) => String(secret ?? "")).filter(Boolean))];
    }
    redact(message) {
      let text = String(message ?? "");
      for (const secret of this._secrets) {
        text = text.split(secret).join("••••");
      }
      return text;
    }
    log(message, level) {
      const text = String(message ?? "").trim();
      if (!text) return null;
      if (SEPARATOR_RE.test(text)) return null;
      const resolved = level ?? logLevel(text);
      if (resolved === "debug" && !this.debugMode) return null;
      const now = /* @__PURE__ */ new Date();
      const entry = {
        id: this._id += 1,
        time: formatLogTime(now),
        date: formatLogDate(now),
        message: this.redact(text),
        level: resolved
      };
      this._entries.push(entry);
      if (this._entries.length > this.maxEntries) {
        this._entries.splice(0, this._entries.length - this.maxEntries);
      }
      this._persistEntries();
      for (const subscriber of [...this._subscribers]) {
        try {
          subscriber(entry);
        } catch {
        }
      }
      return entry;
    }
    debug(message) {
      return this.log(message, "debug");
    }
    info(message) {
      return this.log(message, "info");
    }
    success(message) {
      return this.log(message, "success");
    }
    warn(message) {
      return this.log(message, "warning");
    }
    error(message, error) {
      const suffix = error === void 0 ? "" : error instanceof Error ? `: ${error.name}: ${error.message}` : `: ${String(error)}`;
      return this.log(`${message}${suffix}`, "error");
    }
    /** 返回副本，避免面板渲染时被后台日志改动。 */
    snapshot() {
      return this._entries.map((entry) => ({ ...entry }));
    }
  };

  // src/core/taskGrading.ts
  function cleanText2(text) {
    return String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  }
  function pathParts(section) {
    return String(section ?? "").split("/").map((part) => cleanText2(part)).filter(Boolean);
  }
  function gradingKey(unitId, parents, name) {
    return JSON.stringify([unitId, parents, name]);
  }
  function taskGradingKey(unitId, section, name) {
    return gradingKey(unitId, pathParts(section), cleanText2(name));
  }
  function isPlainObject3(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }
  function isLeafNode(node) {
    if (!isPlainObject3(node)) return false;
    if (node.role === "unit" || node.role === "section" || node.role === "node") return false;
    const children = node.children;
    return !(Array.isArray(children) && children.length > 0);
  }
  function nodeName(node) {
    const caption = String(node.caption ?? "").trim();
    const name = String(node.name ?? "").trim();
    return `${caption} ${name}`.trim();
  }
  function isScoreNumber(value) {
    return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
  }
  function aggregateLeafChildren(children) {
    if (!children.length || !children.every(isLeafNode)) return null;
    const records = children;
    const flags = records.map((child) => child.scoreTaskFlag);
    let scored;
    if (flags.some((flag) => flag === true)) scored = true;
    else if (flags.every((flag) => flag === false)) scored = false;
    else scored = null;
    let weightedSum = 0;
    let weightTotal = 0;
    const simpleScores = [];
    const scoredScores = [];
    for (const child of records) {
      if (!isScoreNumber(child.score)) continue;
      const value = child.score;
      simpleScores.push(value);
      if (child.scoreTaskFlag === true) {
        scoredScores.push(value);
        const weight = child.taskQuesTotalScore;
        if (typeof weight === "number" && Number.isFinite(weight) && weight > 0) {
          weightedSum += value * weight;
          weightTotal += weight;
        }
      }
    }
    let score;
    if (weightTotal > 0) {
      score = pythonRound(weightedSum / weightTotal, 1);
    } else if (scoredScores.length) {
      score = pythonRound(
        scoredScores.reduce((sum, value) => sum + value, 0) / scoredScores.length,
        1
      );
    } else if (simpleScores.length) {
      score = pythonRound(
        simpleScores.reduce((sum, value) => sum + value, 0) / simpleScores.length,
        1
      );
    } else {
      score = null;
    }
    const progresses = records.map((child) => child.finishProgress);
    const numeric = progresses.filter(
      (value) => typeof value === "number" && Number.isFinite(value)
    );
    let progress;
    if (numeric.length === records.length && numeric.every((value) => value >= 100)) {
      progress = 100;
    } else if (numeric.some((value) => value > 0)) {
      const average = numeric.reduce((sum, value) => sum + value, 0) / records.length;
      progress = Math.max(1, Math.min(99, truncInt(pythonRound(average))));
    } else if (numeric.some((value) => value === 0)) {
      progress = 0;
    } else {
      progress = null;
    }
    return { scored, score, progress };
  }
  function buildRecordIndex(units) {
    const candidates = /* @__PURE__ */ new Map();
    const containerCandidates = /* @__PURE__ */ new Map();
    const visit = (node, unitId, parents) => {
      if (!isPlainObject3(node)) return;
      const name = nodeName(node);
      const children = node.children;
      if (Array.isArray(children) && children.length) {
        if (node.role === "node" && name) {
          const record2 = aggregateLeafChildren(children);
          if (record2) {
            const key2 = gradingKey(
              unitId,
              parents.map((part) => cleanText2(part)),
              cleanText2(name)
            );
            const list2 = containerCandidates.get(key2) ?? [];
            list2.push(record2);
            containerCandidates.set(key2, list2);
          }
        }
        for (const child of children) {
          visit(child, unitId, name ? [...parents, name] : parents);
        }
        return;
      }
      if (node.role === "unit" || node.role === "section" || node.role === "node") return;
      if (!name) return;
      const key = gradingKey(
        unitId,
        parents.map((part) => cleanText2(part)),
        cleanText2(name)
      );
      const rawProgress = node.finishProgress;
      const record = {
        scored: typeof node.scoreTaskFlag === "boolean" ? node.scoreTaskFlag : null,
        score: isScoreNumber(node.score) ? pythonRound(node.score, 1) : null,
        progress: typeof rawProgress === "number" && Number.isFinite(rawProgress) ? truncInt(rawProgress) : null
      };
      const list = candidates.get(key) ?? [];
      list.push(record);
      candidates.set(key, list);
    };
    for (const unit of units ?? []) {
      const unitId = unit?.unit_id;
      if (!unitId) continue;
      for (const root of unit.tree ?? []) {
        if (isPlainObject3(root) && root.nodeId === unitId && root.role === "unit") {
          for (const child of Array.isArray(root.children) ? root.children : []) {
            visit(child, unitId, []);
          }
          break;
        }
      }
    }
    const merged = /* @__PURE__ */ new Map();
    for (const [key, records] of candidates) {
      merged.set(key, records.length === 1 ? records[0] : null);
    }
    for (const [key, records] of containerCandidates) {
      if (!merged.has(key)) merged.set(key, records.length === 1 ? records[0] : null);
    }
    return merged;
  }
  function buildUnitNames(units) {
    const names = /* @__PURE__ */ new Map();
    for (const unit of units ?? []) {
      const unitId = unit?.unit_id;
      if (!unitId) continue;
      for (const root of unit.tree ?? []) {
        if (isPlainObject3(root) && root.nodeId === unitId && root.role === "unit") {
          const label = String(root.name || root.caption || "").trim();
          if (label) names.set(unitId, label.replace(/\s+/g, " "));
          break;
        }
      }
    }
    return names;
  }
  function taskKeys(tasks) {
    return tasks.map((task) => taskGradingKey(String(task._unit_id ?? ""), task.section ?? "", task.l1_title ?? ""));
  }
  var PLACEHOLDER_STATUS_RE = /^(?:已锁定|加载中\.{0,3}|loading\.{0,3}|locked)$/i;
  function assignTaskRecords(tasks, index) {
    const keys = taskKeys(tasks);
    const counts = /* @__PURE__ */ new Map();
    for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
    tasks.forEach((task, position) => {
      const key = keys[position];
      const record = task._unit_id && counts.get(key) === 1 ? index.get(key) ?? null : null;
      task.is_scored = record ? record.scored : null;
      task.score = record ? record.score : null;
      task.progress = record ? record.progress : null;
      if (task.status === "unknown" && typeof task.progress === "number" && Number.isInteger(task.progress)) {
        const statusText = String(task.status_text ?? "").trim();
        const isPlaceholder = !statusText || PLACEHOLDER_STATUS_RE.test(statusText);
        if (task.progress >= 100) {
          task.status = "done";
          if (isPlaceholder) task.status_text = "已完成";
        } else if (task.progress > 0) {
          task.status = "doing";
          if (isPlaceholder) task.status_text = "进行中";
        }
      }
    });
  }
  function scoreText(score) {
    if (typeof score !== "number" || !Number.isFinite(score)) return "";
    if (Number.isInteger(score)) return String(score);
    return String(Number(score.toPrecision(6)));
  }
  function gradingText(scored) {
    if (scored === true) return "计分";
    if (scored === false) return "不计分";
    return "计分未知";
  }
  function selectableTask(task, excludeUngraded = false) {
    return !(excludeUngraded && task.is_scored === false);
  }
  var ALLOWED_GRADING_ORIGINS = /* @__PURE__ */ new Set([
    "https://ucloud.unipus.cn",
    "https://uai.unipus.cn"
  ]);
  function readStorageJson2(storage, key) {
    if (!storage) return {};
    try {
      const parsed = JSON.parse(storage.getItem(key) || "{}");
      return isPlainObject3(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  async function fetchUnitGradingRecords(resourceId, unitIds, options = {}) {
    const units = unitIds.map((unit) => String(unit ?? "").trim()).filter(Boolean);
    const origin = options.origin ?? (typeof location !== "undefined" && location ? location.origin : "");
    if (!ALLOWED_GRADING_ORIGINS.has(origin) || !/^\d+$/.test(String(resourceId ?? ""))) {
      return { units: [], failed: units.length };
    }
    const storage = options.storage !== void 0 ? options.storage : typeof localStorage !== "undefined" ? localStorage : null;
    const fetchImpl = options.fetchImpl ?? (typeof fetch === "function" ? fetch : null);
    if (!fetchImpl) return { units: [], failed: units.length };
    const legacy = readStorageJson2(storage, "__token");
    const portal = readStorageJson2(storage, "PORTAL_STATE_PERSISTENT");
    const tokenInfo = isPlainObject3(portal.tokenInfo) ? portal.tokenInfo : {};
    const jwt = legacy.jwt || portal.Authorization || tokenInfo.jwt;
    const headers = typeof jwt === "string" && jwt ? { Authorization: jwt } : {};
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? 12e3;
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const get = async (path) => {
      const response = await fetchImpl(path, {
        headers,
        credentials: "same-origin",
        signal: controller.signal
      });
      if (!response.ok) throw new Error("records unavailable");
      const body = await response.json();
      if (!isPlainObject3(body) || body.code !== 1 || body.success === false || !body.value) {
        throw new Error("records unavailable");
      }
      return isPlainObject3(body.value) ? body.value : {};
    };
    try {
      const account = await get("/api/account/user/info");
      const user = isPlainObject3(account.userInfo) ? account.userInfo : {};
      const appUserId = user.appUserId;
      const ssoId = user.ssoId;
      if (!appUserId || !ssoId) throw new Error("no user");
      const results = await Promise.all(
        units.map(async (unitId) => {
          try {
            const query = new URLSearchParams({
              id: String(resourceId),
              nodeId: unitId,
              appUserId: String(appUserId),
              ssoId: String(ssoId)
            });
            const value = await get(
              `/api/tla/learningDetail/studyRecord/unitTaskSituation?${query.toString()}`
            );
            if (!Array.isArray(value.list)) throw new Error("no tree");
            return { unit_id: unitId, tree: value.list };
          } catch {
            return null;
          }
        })
      );
      return {
        units: results.filter((item) => item !== null),
        failed: results.filter((item) => item === null).length
      };
    } catch (error) {
      options.log?.(
        `学习记录读取失败：${error instanceof Error ? error.message : String(error)}`
      );
      return { units: [], failed: units.length };
    } finally {
      clearTimeout(timer);
    }
  }

  // src/browser/playerDetect.ts
  var PUBLISH_FRAME_SELECTORS = [
    "iframe#ipublish-pc-book-easy-iframe",
    'iframe[id*="ipublish"][id*="iframe"]',
    'iframe[src*="ipub.unipus.cn"]'
  ];
  var V3_MARKER_SELECTOR = '[data-ipublish-question-group-type], [data-ipublish-event-type="question-submit"]';
  var V3_QUIZ_MARKER_SELECTOR = '[data-lexical-node-type="quiz-paper-link"], .quiz-paper-link';
  var DIRECTORY_CONTAINER_SELECTOR = '[class*="unitTabScrollContainer"], [class*="taskItemInnerLayout"], [class*="nodeItemInnerLayout"]';
  var DIRECTORY_ROUTE_RE = /\/app\/cmgt\/(?:resource|course)-detail\/[^/?#]+/i;
  var SSO_PATH_RE = /^\/(?:sso|login)(?:\/|$)/i;
  function parseUrl(url) {
    try {
      return new URL(url);
    } catch {
      return null;
    }
  }
  function safeDocument(doc) {
    if (doc) return doc;
    return typeof document !== "undefined" ? document : null;
  }
  function hasAny(doc, selector) {
    if (!doc) return false;
    try {
      return Boolean(doc.querySelector(selector));
    } catch {
      return false;
    }
  }
  function hasDirectoryContainers(doc) {
    return hasAny(safeDocument(doc), DIRECTORY_CONTAINER_SELECTOR);
  }
  function hasLoginForm(doc) {
    const target = safeDocument(doc);
    return hasAny(target, "#username") && hasAny(target, "#password");
  }
  function isPublishShellUrl(url) {
    const route = String(url ?? "");
    if (!route.includes("publishpc_default")) return false;
    const parsed = parseUrl(route);
    if (!parsed) return false;
    const host = parsed.hostname.toLowerCase();
    return host === "unipus.cn" || host.endsWith(".unipus.cn");
  }
  function looksLikeQuiz(url, doc) {
    if (/\/(?:testing|quiz)\//i.test(url.pathname) || /[?&](?:quiz|testing)=/i.test(url.search)) {
      return true;
    }
    if (/quiz/i.test(url.pathname)) return true;
    return hasAny(doc, V3_QUIZ_MARKER_SELECTOR);
  }
  function findPublishIframe(doc) {
    const target = safeDocument(doc);
    if (!target) return null;
    for (const selector of PUBLISH_FRAME_SELECTORS) {
      try {
        const frame = target.querySelector(selector);
        if (frame && frame.nodeType === 1 && frame.tagName === "IFRAME") {
          return frame;
        }
      } catch {
      }
    }
    return null;
  }
  function contentDocumentOf(frame) {
    if (!frame) return null;
    try {
      return frame.contentDocument ?? null;
    } catch {
      return null;
    }
  }
  function isPublishPage(url, doc) {
    if (isPublishShellUrl(url)) return true;
    const target = safeDocument(doc);
    if (hasAny(target, V3_MARKER_SELECTOR)) return true;
    const frameDoc = contentDocumentOf(findPublishIframe(target));
    return hasAny(frameDoc, V3_MARKER_SELECTOR);
  }
  function documentUrl(doc) {
    const target = safeDocument(doc);
    try {
      return target?.defaultView?.location?.href ?? "";
    } catch {
      return "";
    }
  }
  function classifyPage(url, doc) {
    const route = String(url ?? documentUrl(doc));
    const parsed = parseUrl(route);
    if (!parsed) return "other";
    const host = parsed.hostname.toLowerCase();
    const target = safeDocument(doc);
    if (host === "uai.unipus.cn" || host === "ucloud.unipus.cn") {
      if (hasDirectoryContainers(target)) return "ucloud_directory";
      if (SSO_PATH_RE.test(parsed.pathname) || hasLoginForm(target)) return "sso";
      if (DIRECTORY_ROUTE_RE.test(parsed.pathname)) return "ucloud_directory";
      return "ucloud_home";
    }
    if (isPublishShellUrl(route)) return "player_v3_shell";
    if (host === "ipub.unipus.cn") {
      return looksLikeQuiz(parsed, target) ? "player_v3_quiz_frame" : "player_v3_frame";
    }
    if (host === "ucontent.unipus.cn") {
      if (hasAny(target, V3_MARKER_SELECTOR)) {
        return looksLikeQuiz(parsed, target) ? "player_v3_quiz_frame" : "player_v3_frame";
      }
      if (findPublishIframe(target)) return "player_v3_shell";
      const hash = (() => {
        try {
          return decodeURIComponent(parsed.hash || "");
        } catch {
          return parsed.hash || "";
        }
      })();
      if (hash.includes("/course-v3:") || hash.includes("course-v3:")) {
        return "player_v3_shell";
      }
      if (hash.includes("/course-v2:") || hash.includes("course-v2:") || /(?:^|\/)pc\.html$/i.test(parsed.pathname) || parsed.searchParams.has("courseResourceId")) {
        return "player_v2";
      }
      return "other";
    }
    return "other";
  }
  function nonEmptyParam(params, name) {
    return (params.get(name) ?? "").trim();
  }
  function playerDirectoryTarget(route) {
    const parsed = parseUrl(String(route ?? ""));
    if (!parsed || parsed.hostname !== "ucontent.unipus.cn") return ["", ""];
    let resource = nonEmptyParam(parsed.searchParams, "courseResourceId");
    let callback = nonEmptyParam(parsed.searchParams, "sourceCallBackUrl");
    let guard = 0;
    while (!resource && callback && guard < 4) {
      guard += 1;
      let nested = null;
      try {
        nested = new URL(callback, parsed.href);
      } catch {
        break;
      }
      resource = nonEmptyParam(nested.searchParams, "courseResourceId");
      callback = nonEmptyParam(nested.searchParams, "sourceCallBackUrl");
    }
    if (!/^\d+$/.test(resource)) return ["", ""];
    let fragment = parsed.hash.replace(/^#/, "");
    try {
      fragment = decodeURIComponent(fragment);
    } catch {
    }
    const match = /\/courseware\/([^/]+)/.exec(fragment);
    return [resource, match ? match[1] : ""];
  }

  // src/browser/courseCatalog.ts
  var TASK_ITEM_SELECTOR = '[class*="taskItemInnerLayout"], [class*="nodeItemInnerLayout"]';
  var UNIT_TAB_CONTAINER = '[class*="unitTabScrollContainer"]';
  var TASK_NAME_SELECTOR = '[class*="taskTypeName"], [class*="nodeTypeName"]';
  var TASK_STATUS_SELECTOR = '[class*="nodePassStateTip"], [class*="taskPassStateTip"], [class*="PassStateTip"], [class*="passStateTip"]';
  var TASK_STATE_CONTAINER = '[class*="taskStateContainer"], [class*="nodeStateContainer"]';
  var REQUIRE_ICON_SELECTOR = '[class*="taskRequireIcon"], [class*="nodeRequireIcon"]';
  var SPINNER_SELECTOR = '.ant-spin-spinning, [aria-busy="true"]';
  var COLLAPSE_HEADER = ".ant-collapse-header";
  var PLACEHOLDER_STATUS_RE2 = /^(?:已锁定|加载中\.{0,3}|loading\.{0,3}|locked)$/i;
  var UNIT_ID_RE = /^id-(.+)-tab$/;
  var PREVIEW_RE = /preview|intro|预备|预习|准备|starter|start\s*up|导学/i;
  var UNIT_NUMBER_RE = /unit\s*([0-9]+)/i;
  var LEVEL1_TABS = [
    ".pc-header-tabs-container .pc-tab-row > .tab",
    ".pc-header-tabs-container .ant-col.tab",
    '.pc-tab-row > [class*="pc-header-tab"]'
  ];
  var LEVEL2_TABS = [
    ".pc-header-tasks-row > .pc-task",
    ":scope > div > div > .pc-header-tasks-row > .pc-task"
  ];
  var LEVEL2_CONTAINERS = [".pc-header-tasks-container", ".pc-header-tasks-layout"];
  function emitCatalogLog(logger, message, level = "info") {
    if (!logger) return;
    const text = String(message ?? "");
    if (typeof logger === "function") {
      logger(text, level);
      return;
    }
    try {
      if (level === "error") logger.error(text);
      else if (level === "warning") logger.warn(text);
      else if (level === "debug") logger.debug(text);
      else if (level === "success") logger.success(text);
      else logger.info(text);
    } catch {
    }
  }
  function throwIfAborted(signal, message = "单元切换已停止") {
    if (signal?.aborted) throw new Error(message);
  }
  function formatSeconds(ms) {
    const seconds = ms / 1e3;
    return Number.isInteger(seconds) ? String(seconds) : String(Number(seconds.toFixed(3)));
  }
  function windowOf(doc) {
    return doc?.defaultView ?? null;
  }
  function visible(el, win) {
    return isReallyVisible(el, win);
  }
  function statusElementOf(task) {
    return task.querySelector(TASK_STATUS_SELECTOR) ?? task.querySelector(TASK_STATE_CONTAINER);
  }
  function directCollapseHeader(el) {
    try {
      return el.querySelector(`:scope > ${COLLAPSE_HEADER}`);
    } catch {
      for (const child of el.children) {
        if (child.matches(COLLAPSE_HEADER)) return child;
      }
      return null;
    }
  }
  function readVisibleTasks(doc, win) {
    const target = resolveDocument(doc, win);
    if (!target) return [];
    const resolvedWin = resolveWindow(win ?? windowOf(target));
    const all = [...target.querySelectorAll(TASK_ITEM_SELECTOR)];
    const out = [];
    all.forEach((el, index) => {
      if (!visible(el, resolvedWin)) return;
      const nameEl = el.querySelector(TASK_NAME_SELECTOR);
      const statusEl = statusElementOf(el);
      const requireEl = el.querySelector(REQUIRE_ICON_SELECTOR);
      const path = [];
      let parent = el.parentElement;
      while (parent) {
        const head = directCollapseHeader(parent);
        if (head) {
          const text = cleanText(elementText(head)).replace(/必修|选修/g, "").trim();
          if (text) path.unshift(text);
        }
        parent = parent.parentElement;
      }
      out.push({
        index,
        name: cleanText(elementText(nameEl)),
        status: cleanText(elementText(statusEl)),
        compulsory: Boolean(requireEl),
        section: path.join(" / "),
        element: el,
        nameElement: nameEl,
        statusElement: statusEl
      });
    });
    return out;
  }
  function parseUnitLabel(label) {
    const text = String(label ?? "").trim();
    const match = UNIT_NUMBER_RE.exec(text);
    if (match) return [`Unit ${match[1]}`, false];
    if (PREVIEW_RE.test(text)) return [`预备单元 · ${text}`, true];
    if (!/\d/.test(text)) return [`预备单元 · ${text}`, true];
    return [text || "其他单元", false];
  }
  function isPlaceholderUnitLabel(label) {
    return !/[A-Za-z0-9\u4e00-\u9fff]/.test(String(label ?? "").trim());
  }
  function readUnitPanelName(doc) {
    const target = resolveDocument(doc);
    if (!target) return "";
    const nodes = target.querySelectorAll(
      '[class*="unitNameLabel"], [class*="unitName__"], [class*="unitTitle"]'
    );
    for (const node of nodes) {
      if (!visible(node, windowOf(target))) continue;
      if (node.closest(UNIT_TAB_CONTAINER)) continue;
      const text = cleanText(elementText(node));
      if (text) return text;
    }
    return "";
  }
  function resolveUnitDisplay(info, duplicateLabel = false, doc) {
    let display = info.display;
    let isPreview = info.is_preview;
    if (!duplicateLabel && !isPlaceholderUnitLabel(String(info.label ?? ""))) {
      return [display, isPreview];
    }
    const panelName = readUnitPanelName(doc).trim();
    if (!panelName) return [display, isPreview];
    if (UNIT_NUMBER_RE.test(panelName)) return parseUnitLabel(panelName);
    isPreview = PREVIEW_RE.test(panelName);
    display = panelName;
    return [display, isPreview];
  }
  function statusKey(text) {
    const lowered = String(text ?? "").trim().toLowerCase();
    const doingKeywords = [
      "进行中",
      "学习中",
      "作答中",
      "未完成",
      "部分完成",
      "继续",
      "未通过",
      "未达标",
      "重做",
      "in progress",
      "ongoing",
      "incomplete",
      "failed",
      "not completed",
      "uncompleted",
      "unfinished",
      "not finished",
      "not passed"
    ];
    if (doingKeywords.some((keyword) => lowered.includes(keyword)) || /\bnot\s+(?:yet\s+)?(?:completed|finished|passed)\b/.test(lowered)) {
      return "doing";
    }
    const todoKeywords = [
      "未开始",
      "未学习",
      "未做",
      "待学习",
      "待完成",
      "待作答",
      "not started",
      "unstarted",
      "to do",
      "not done",
      "undone"
    ];
    if (todoKeywords.some((keyword) => lowered.includes(keyword)) || /\bnot\s+(?:yet\s+)?done\b/.test(lowered)) {
      return "todo";
    }
    const doneKeywords = [
      "已完成",
      "完成",
      "已通过",
      "通过",
      "满分",
      "已提交",
      "已达标"
    ];
    if (doneKeywords.some((keyword) => lowered.includes(keyword))) return "done";
    if (!/\bnot\s+(?:yet\s+)?(?:completed|finished|passed|done)\b/.test(lowered) && /\b(?:completed|finished|passed|done)\b/.test(lowered)) {
      return "done";
    }
    return "unknown";
  }
  function isCompletedTask(task) {
    if (task.status === "done") return true;
    const progress = task.progress;
    return typeof progress === "number" && Number.isFinite(progress) && progress >= 100;
  }
  function excludeCompletedTasks(tasks, options = {}) {
    if (!options.enabled) return { tasks: [...tasks], dropped: [] };
    const threshold = options.keepBelowScore;
    const hasThreshold = typeof threshold === "number" && Number.isFinite(threshold);
    const kept = [];
    const dropped = [];
    for (const task of tasks) {
      if (!isCompletedTask(task)) {
        kept.push(task);
        continue;
      }
      const score = task.score;
      const lowScore = hasThreshold && typeof score === "number" && Number.isFinite(score) && score < threshold;
      if (lowScore) kept.push(task);
      else dropped.push(task);
    }
    return { tasks: kept, dropped };
  }
  function formatTaskDisplay(compulsory, unitName, section, name, statusText) {
    const prefix = compulsory ? "[必修]" : "[选修]";
    const sectionParts = String(section ?? "").split("/").map((part) => part.trim()).filter(Boolean);
    let cleanedSection = [...new Set(sectionParts)].join(" / ");
    if (cleanedSection.trim().toLowerCase() === String(name ?? "").trim().toLowerCase()) {
      cleanedSection = "";
    }
    const parts = [prefix, unitName];
    if (cleanedSection) parts.push(cleanedSection);
    parts.push(name);
    let display = parts.join(" · ");
    if (statusText) display += ` · ${statusText}`;
    return display;
  }
  function isActiveUnit(element) {
    if (!element) return false;
    const selected = element.getAttribute("aria-selected");
    if (selected === "true") return true;
    if (selected === "false") return false;
    const cls = String(element.getAttribute("class") ?? "");
    if (/tabactive|slideractive/i.test(cls)) return true;
    if (element.querySelector('[class*="sliderActive"]')) return true;
    return /(?:^|[\s_-])(active|selected|current)(?:$|[\s_-])/i.test(cls);
  }
  function readUnitLabel(element) {
    if (!element) return "";
    const node = element.querySelector(
      '[class*="unitName"], [class*="richName"], [class*="name-item"]'
    );
    const title = node ? node.getAttribute("title") || elementText(node) : "";
    return cleanText(title || elementText(element));
  }
  function readUnitTabState(target, doc) {
    const empty = {
      active: false,
      linked: false,
      ready: false,
      loading: false,
      taskCount: 0,
      pendingStatus: false,
      signature: ""
    };
    if (!target) return empty;
    const documentRef = resolveDocument(doc, target.ownerDocument?.defaultView);
    if (!documentRef) return empty;
    const win = windowOf(documentRef);
    const selected = target.getAttribute("aria-selected");
    const cls = String(target.getAttribute("class") ?? "");
    const active = selected === "true" || selected !== "false" && (/tabactive|slideractive/i.test(cls) || Boolean(target.querySelector('[class*="sliderActive"]')) || /(?:^|[\s_-])(active|selected|current)(?:$|[\s_-])/i.test(cls));
    const panelId = target.getAttribute("aria-controls");
    let panel = panelId ? documentRef.getElementById(panelId) : null;
    if (!panel && target.id) {
      panel = [...documentRef.querySelectorAll("[aria-labelledby]")].find(
        (el) => el.getAttribute("aria-labelledby") === target.id
      ) ?? null;
    }
    const root = panel ?? documentRef;
    const tasks = [...root.querySelectorAll(TASK_ITEM_SELECTOR)].filter(
      (el) => visible(el, win)
    );
    const headers = [
      ...root.querySelectorAll(
        `${COLLAPSE_HEADER}, [class*="unitTitle"], [class*="unitName"]`
      )
    ].filter(
      (el) => visible(el, win) && !el.closest(UNIT_TAB_CONTAINER)
    ).map((el) => cleanText(elementText(el)));
    const loading = [...root.querySelectorAll(SPINNER_SELECTOR)].some(
      (el) => visible(el, win)
    );
    const statuses = tasks.map((el) => cleanText(elementText(statusElementOf(el))));
    const pendingStatus = statuses.length > 0 && statuses.every((status) => !status || PLACEHOLDER_STATUS_RE2.test(status));
    const taskSignature = tasks.map((el) => {
      const html = el;
      const dataset = html.dataset ? JSON.stringify({ ...html.dataset }) : "";
      return `${dataset}|${html.innerHTML}`;
    }).join("\n");
    return {
      active,
      linked: Boolean(panel),
      ready: (!panel || visible(panel, win)) && !loading && tasks.length > 0,
      loading,
      taskCount: tasks.length,
      pendingStatus,
      signature: `${headers.join("|")}
${taskSignature}`
    };
  }
  async function waitUnitStatusesSettled(target, doc, options, timeoutMs) {
    const nowFn = options.nowFn ?? Date.now;
    const sleepFn = options.sleepFn ?? (options.nowFn ? async () => {
    } : (ms) => sleep(ms, options.signal));
    const start = nowFn();
    const maxIterations = Math.max(10, Math.ceil(timeoutMs / 100) * 4);
    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      throwIfAborted(options.signal, "单元切换已停止");
      let state;
      try {
        state = readUnitTabState(target, doc);
      } catch {
        return;
      }
      if (state.ready && !state.pendingStatus) return;
      if (nowFn() - start >= timeoutMs) return;
      try {
        await sleepFn(100);
      } catch (error) {
        if (options.signal?.aborted) throw new Error("单元切换已停止");
        throw error;
      }
    }
  }
  async function selectCourseUnit(target, options = {}) {
    throwIfAborted(options.signal, "单元切换已停止");
    if (!target) throw new Error("单元切换目标不存在");
    const doc = resolveDocument(options.doc, options.win ?? target.ownerDocument?.defaultView);
    if (!doc) throw new Error("单元切换缺少文档");
    const win = options.win ?? windowOf(doc);
    const timeoutMs = Math.max(
      1,
      options.timeoutMs ?? (options.timeout !== void 0 ? options.timeout * 1e3 : 12e3)
    );
    const stableMs = Math.max(
      0,
      options.stableSameSignatureMs ?? (options.stableSameSignatureSec !== void 0 ? options.stableSameSignatureSec * 1e3 : 2500)
    );
    const settleMs = Math.max(
      0,
      options.settleTimeoutMs ?? (options.settleTimeout !== void 0 ? options.settleTimeout * 1e3 : 0)
    );
    const intervalMs = Math.max(1, options.intervalMs ?? 500);
    const nowFn = options.nowFn ?? Date.now;
    const sleepFn = options.sleepFn ?? (options.nowFn ? async () => {
    } : (ms) => sleep(ms, options.signal));
    const before = readUnitTabState(target, doc);
    const previousTasks = [...doc.querySelectorAll(TASK_ITEM_SELECTOR)];
    try {
      target.click();
    } catch {
    }
    let stableSince = null;
    let startedAt = null;
    let lastState = before;
    let succeeded = false;
    const maxIterations = Math.max(20, Math.ceil(timeoutMs / intervalMs) * 8 + 20);
    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      throwIfAborted(options.signal, "单元切换已停止");
      const stamp = nowFn();
      if (startedAt === null) startedAt = stamp;
      lastState = readUnitTabState(target, doc);
      if (lastState.active && lastState.ready) {
        if (before.active || lastState.linked || lastState.signature !== before.signature) {
          succeeded = true;
          break;
        }
        const allGone = previousTasks.every((element) => !visible(element, win));
        if (allGone) {
          succeeded = true;
          break;
        }
        if (stableSince === null) {
          stableSince = stamp;
        } else if (stamp - stableSince >= stableMs) {
          succeeded = true;
          break;
        }
      } else {
        stableSince = null;
      }
      if (stamp - startedAt >= timeoutMs) {
        throw new Error(
          `切换Unit超时(${formatSeconds(timeoutMs)}s, active=${lastState.active}, ready=${lastState.ready}, tasks=${lastState.taskCount})`
        );
      }
      try {
        await sleepFn(intervalMs);
      } catch (error) {
        if (options.signal?.aborted) throw new Error("单元切换已停止");
        throw error;
      }
    }
    if (!succeeded) {
      throw new Error(
        `切换Unit超时(${formatSeconds(timeoutMs)}s, active=${lastState.active}, ready=${lastState.ready}, tasks=${lastState.taskCount})`
      );
    }
    if (settleMs > 0 && lastState.pendingStatus) {
      await waitUnitStatusesSettled(target, doc, options, settleMs);
    }
  }
  function resolveUnitTab(info, doc) {
    if (info.element?.isConnected) return info.element;
    const container = doc?.querySelector(UNIT_TAB_CONTAINER) ?? null;
    const tabs = container ? [...container.children] : Array.from(doc?.querySelectorAll(`${UNIT_TAB_CONTAINER} > *`) ?? []);
    if (info.unit_id) {
      const byId = tabs.find(
        (tab) => tab.getAttribute("id") === `id-${info.unit_id}-tab`
      );
      if (byId) return byId;
    }
    return tabs[info.index] ?? null;
  }
  function asDocument(value) {
    if (!value || typeof value !== "object") return null;
    const candidate = value;
    return typeof candidate.querySelectorAll === "function" ? candidate : null;
  }
  async function scanCourseDirectory(options = {}) {
    const logger = options.logger;
    const signal = options.signal;
    let doc = resolveDocument(options.doc, options.win);
    const win = options.win ?? windowOf(doc);
    if (!doc) return [];
    let route = options.route ?? win?.location?.href ?? "";
    const isPublish = options.isPublish ?? isPublishPage(route, doc);
    let resource = "";
    let playerUnit = "";
    let navigatedToDirectory = false;
    const tabs = [];
    try {
      [resource, playerUnit] = playerDirectoryTarget(route);
      if (isPublish && !resource) {
        throw new Error("播放器地址缺少 courseResourceId，无法定位课程目录");
      }
      if (isPublish || resource) {
        if (options.currentUnitOnly && !playerUnit) {
          throw new Error("播放器地址缺少单元标识，无法确认当前单元");
        }
        emitCatalogLog(logger, "从播放器返回本教材课程目录，读取任务列表");
        navigatedToDirectory = true;
        const targetUrl = `https://ucloud.unipus.cn/app/cmgt/resource-detail/${resource}`;
        let replacement = null;
        if (options.navigate) {
          replacement = asDocument(await options.navigate(targetUrl));
        } else {
          try {
            win?.location?.assign(targetUrl);
          } catch {
          }
        }
        if (!replacement) {
          emitCatalogLog(
            logger,
            "已从播放器跳转至课程目录页，等待目录页加载完成后重新扫描"
          );
          return [];
        }
        doc = replacement;
        route = targetUrl;
      }
      const waitMs = Math.max(0, options.waitForUnitsMs ?? 5e3);
      let container = null;
      try {
        container = await waitForCondition(
          () => doc?.querySelector(UNIT_TAB_CONTAINER) ?? null,
          waitMs,
          100,
          signal
        );
      } catch {
        throw new Error("课程目录加载超时");
      }
      if (!container) throw new Error("课程目录加载超时");
      const unitTabs = [...container.children];
      emitCatalogLog(logger, `课程目录页，找到 ${unitTabs.length} 个 Unit`);
      const unitInfos = unitTabs.map((unitTab, index) => {
        let label = "";
        try {
          label = readUnitLabel(unitTab);
        } catch {
          label = cleanText(elementText(unitTab));
        }
        const [display, isPreview] = parseUnitLabel(label);
        const idMatch = UNIT_ID_RE.exec(unitTab.getAttribute("id") ?? "");
        return {
          index,
          label,
          display,
          is_preview: isPreview,
          element: unitTab,
          unit_id: idMatch ? idMatch[1] : ""
        };
      });
      const rawLabelCounts = /* @__PURE__ */ new Map();
      for (const info of unitInfos) {
        rawLabelCounts.set(info.label, (rawLabelCounts.get(info.label) ?? 0) + 1);
      }
      let activeInfo = unitInfos.find((info) => isActiveUnit(info.element)) ?? null;
      if (options.currentUnitOnly && playerUnit) {
        activeInfo = unitInfos.find(
          (info) => info.element?.getAttribute("id") === `id-${playerUnit}-tab`
        ) ?? null;
        if (!activeInfo) throw new Error("课程目录中找不到播放器当前单元");
      }
      const directoryUrl = route;
      const collectUnit = async (info, clickTab) => {
        throwIfAborted(signal, "扫描已停止");
        if (clickTab) {
          const live = resolveUnitTab(info, doc);
          if (!live) {
            emitCatalogLog(
              logger,
              `单元 ${info.display} 已不在目录中，跳过`,
              "warning"
            );
            return;
          }
          try {
            await selectCourseUnit(live, {
              doc,
              win,
              signal,
              settleTimeoutMs: 3e3,
              nowFn: options.nowFn,
              sleepFn: options.sleepFn,
              ...options.selectUnitOptions ?? {}
            });
            info.element = live;
          } catch (error) {
            if (signal?.aborted) throw error;
            emitCatalogLog(
              logger,
              `单元 ${info.display} 未确认加载完成，跳过扫描`,
              "warning"
            );
            return;
          }
        } else {
          await waitVisibleStatusesSettled(doc, {
            signal,
            nowFn: options.nowFn,
            sleepFn: options.sleepFn,
            timeoutMs: 3e3
          });
        }
        const duplicateLabel = (rawLabelCounts.get(info.label) ?? 0) > 1;
        const [unitDisplay, unitPreview] = resolveUnitDisplay(info, duplicateLabel, doc);
        const documentRef = doc;
        if (!documentRef) return;
        const tasks = readVisibleTasks(documentRef, win);
        const elements = [...documentRef.querySelectorAll(TASK_ITEM_SELECTOR)];
        const nameCounts = /* @__PURE__ */ new Map();
        for (const task of tasks) {
          const name = task.name.trim();
          if (!name) continue;
          let element = null;
          if (task.index >= 0 && task.index < elements.length) {
            const host = elements[task.index];
            element = host.querySelector(TASK_NAME_SELECTOR) ?? host ?? null;
          }
          element = element ?? task.nameElement ?? task.element;
          const sectionTitle = task.section.trim();
          const occurrence = nameCounts.get(name) ?? 0;
          nameCounts.set(name, occurrence + 1);
          tabs.push({
            l1_idx: tabs.length,
            l2_idx: -1,
            l1_title: name,
            l2_title: sectionTitle,
            display: formatTaskDisplay(
              task.compulsory,
              unitDisplay,
              sectionTitle,
              name,
              task.status
            ),
            is_l2: false,
            is_compulsory: task.compulsory,
            unit_label: unitDisplay,
            unit_is_preview: unitPreview,
            section: sectionTitle,
            status: statusKey(task.status),
            status_text: task.status.trim(),
            _element: element,
            _unit_idx: info.index,
            _unit_id: info.unit_id,
            _section_title: sectionTitle,
            _name_occurrence: occurrence,
            _directory_url: directoryUrl
          });
        }
      };
      if (options.currentUnitOnly) {
        const info = activeInfo ?? {
          index: 0,
          label: "",
          display: "当前单元",
          is_preview: false,
          element: null,
          unit_id: ""
        };
        emitCatalogLog(
          logger,
          `仅扫描当前单元: ${info.display}（不切换其它单元）`
        );
        await collectUnit(info, Boolean(playerUnit));
      } else {
        for (const info of unitInfos) {
          throwIfAborted(signal, "扫描已停止");
          await collectUnit(info, true);
        }
      }
    } catch (error) {
      if (signal?.aborted) {
        emitCatalogLog(logger, "课程目录扫描已停止", "warning");
        return [];
      }
      const message = error instanceof Error ? error.message : String(error);
      if (isPublish || resource) {
        if (navigatedToDirectory) {
          emitCatalogLog(
            logger,
            `已从播放器跳转至课程目录页，但目录加载失败: ${message.slice(0, 100)}（请确认目录页就绪后重试）`,
            "warning"
          );
        } else {
          emitCatalogLog(logger, `播放器任务扫描失败: ${message.slice(0, 100)}`, "warning");
        }
      }
      emitCatalogLog(logger, `课程目录扫描未命中: ${message}`, "debug");
    }
    if (tabs.length && !signal?.aborted && options.enrich !== false) {
      await enrichTaskGrading(tabs, {
        doc,
        win,
        logger,
        fetchGradingFn: options.fetchGradingFn,
        route,
        signal
      });
    }
    return tabs;
  }
  async function waitVisibleStatusesSettled(doc, options = {}) {
    const target = resolveDocument(doc);
    if (!target) return;
    const win = windowOf(target);
    const nowFn = options.nowFn ?? Date.now;
    const sleepFn = options.sleepFn ?? (options.nowFn ? async () => {
    } : (ms) => sleep(ms, options.signal));
    const timeoutMs = Math.max(0, options.timeoutMs ?? 3e3);
    const start = nowFn();
    const maxIterations = Math.max(10, Math.ceil(timeoutMs / 100) * 4);
    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      throwIfAborted(options.signal, "扫描已停止");
      const tasks = [...target.querySelectorAll(TASK_ITEM_SELECTOR)].filter(
        (el) => visible(el, win)
      );
      const spinning = [...target.querySelectorAll(SPINNER_SELECTOR)].some(
        (el) => visible(el, win)
      );
      const pending = spinning || tasks.length === 0 || tasks.every((el) => {
        const status = cleanText(elementText(statusElementOf(el)));
        return !status || PLACEHOLDER_STATUS_RE2.test(status);
      });
      if (!pending || nowFn() - start >= timeoutMs) return;
      try {
        await sleepFn(100);
      } catch (error) {
        if (options.signal?.aborted) throw new Error("扫描已停止");
        throw error;
      }
    }
  }
  async function enrichTaskGrading(tasks, options = {}) {
    const logger = options.logger;
    const doc = resolveDocument(options.doc, options.win);
    const win = options.win ?? windowOf(doc);
    const route = options.route ?? win?.location?.href ?? "";
    let index = /* @__PURE__ */ new Map();
    let unitNames = /* @__PURE__ */ new Map();
    let parsed = null;
    try {
      parsed = new URL(route);
    } catch {
      parsed = null;
    }
    const resourceMatch = parsed ? /\/app\/cmgt\/(?:resource|course)-detail\/([^/?#]+)/i.exec(parsed.pathname) : null;
    let resourceId = resourceMatch ? resourceMatch[1] : "";
    if (!resourceId && parsed) {
      resourceId = (parsed.searchParams.get("courseResourceId") ?? parsed.searchParams.get("resourceId") ?? "").trim();
    }
    const unitIds = [
      ...new Set(
        tasks.map((task) => String(task._unit_id ?? "")).filter((unitId) => unitId.length > 0)
      )
    ];
    const origin = parsed?.origin ?? "";
    if (ALLOWED_GRADING_ORIGINS.has(origin) && resourceId && unitIds.length) {
      try {
        emitCatalogLog(logger, "正在读取学习记录中的计分标记...");
        const fetchGrading = options.fetchGradingFn ?? fetchUnitGradingRecords;
        const result = await fetchGrading(resourceId, unitIds, {
          log: (message) => emitCatalogLog(logger, message, "debug")
        });
        const units = result?.units ?? [];
        const failedUnits = result?.failed ?? 0;
        if (failedUnits > 0) {
          emitCatalogLog(
            logger,
            `${failedUnits} 个单元的学习记录读取失败，相关任务标记为计分未知`,
            "warning"
          );
        }
        index = buildRecordIndex(units);
        unitNames = buildUnitNames(units);
      } catch {
        emitCatalogLog(
          logger,
          "学习记录计分标记读取失败，保留任务并标记为计分未知",
          "warning"
        );
      }
    }
    const beforeStatusTexts = tasks.map((task) => task.status_text ?? "");
    const beforeUnitLabels = tasks.map((task) => task.unit_label ?? "");
    assignTaskRecords(tasks, index);
    tasks.forEach((task, position) => {
      const oldStatusText = beforeStatusTexts[position];
      const oldUnitLabel = beforeUnitLabels[position];
      const rawUnitLabel = task.unit_label ?? "";
      const unitId = String(task._unit_id ?? "");
      if (rawUnitLabel.startsWith("预备单元 · ") && isPlaceholderUnitLabel(rawUnitLabel.replace("预备单元 · ", "")) && unitNames.get(unitId)) {
        const apiUnitName = unitNames.get(unitId);
        if (UNIT_NUMBER_RE.test(apiUnitName)) {
          const [parsedName, parsedPreview] = parseUnitLabel(apiUnitName);
          task.unit_label = parsedName;
          task.unit_is_preview = parsedPreview;
        } else {
          task.unit_label = apiUnitName;
          task.unit_is_preview = PREVIEW_RE.test(apiUnitName);
        }
      }
      if ((task.status_text ?? "") !== oldStatusText || (task.unit_label ?? "") !== oldUnitLabel) {
        task.display = formatTaskDisplay(
          Boolean(task.is_compulsory),
          task.unit_label ?? "",
          task.section ?? "",
          task.l1_title ?? "",
          task.status_text ?? ""
        );
      }
      task.display += ` · ${gradingText(task.is_scored)}`;
      if (task.score !== null && task.score !== void 0) {
        task.display += ` · 已有 ${scoreText(task.score)} 分`;
      }
    });
    const ungraded = tasks.filter((task) => task.is_scored === false).length;
    const unknown = tasks.filter((task) => task.is_scored === null || task.is_scored === void 0).length;
    const graded = tasks.filter(
      (task) => task.score !== null && task.score !== void 0
    ).length;
    emitCatalogLog(
      logger,
      `计分标记：计分 ${tasks.length - ungraded - unknown}，不计分 ${ungraded}，未知 ${unknown}` + (unknown ? "；未知任务不会被排除，请按需检查学习记录" : "")
    );
    if (graded) {
      emitCatalogLog(logger, `学习记录里已有 ${graded} 个任务带分数`);
    }
    return tasks;
  }
  function uniqueElements(selectors, root) {
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const selector of selectors) {
      let matches = [];
      try {
        matches = [...root.querySelectorAll(selector)];
      } catch {
        continue;
      }
      for (const element of matches) {
        if (seen.has(element)) continue;
        seen.add(element);
        out.push(element);
      }
    }
    return out;
  }
  function firstLineTitle(element, preferAttribute) {
    if (preferAttribute) {
      const attribute = cleanText(element.getAttribute("title") ?? "");
      if (attribute) return attribute;
    }
    const raw = element.innerText;
    const text = typeof raw === "string" ? raw : element.textContent ?? "";
    for (const line of text.split(/\r?\n/)) {
      const title = cleanText(line);
      if (title) return title;
    }
    return "";
  }
  function readLevelTabs(selectors, root, win, preferAttribute) {
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const element of uniqueElements(selectors, root)) {
      if (!visible(element, win)) continue;
      const title = firstLineTitle(element, preferAttribute);
      if (!title || title.length >= 50 || seen.has(title)) continue;
      seen.add(title);
      out.push({ element, title });
    }
    return out;
  }
  function level2ContainerOf(doc) {
    for (const selector of LEVEL2_CONTAINERS) {
      try {
        const container = doc.querySelector(selector);
        if (container) return container;
      } catch {
      }
    }
    return null;
  }
  async function scanLegacyTabs(doc, options = {}) {
    const target = resolveDocument(doc, options.win);
    if (!target) return [];
    const win = options.win ?? windowOf(target);
    const sleepFn = options.sleepFn ?? ((ms) => sleep(ms, options.signal));
    const clickDelayMs = Math.max(0, options.clickDelayMs ?? 1200);
    const tabs = [];
    const level1 = readLevelTabs(LEVEL1_TABS, target, win, true);
    for (let l1Index = 0; l1Index < level1.length; l1Index += 1) {
      throwIfAborted(options.signal, "扫描已停止");
      const l1 = level1[l1Index];
      const clicked = safeClick(l1.element, win);
      if (!clicked) continue;
      if (clickDelayMs > 0) await sleepFn(clickDelayMs);
      throwIfAborted(options.signal, "扫描已停止");
      const container = level2ContainerOf(target) ?? l1.element;
      const level2 = readLevelTabs(LEVEL2_TABS, container, win, false);
      if (!level2.length) {
        tabs.push({
          l1_idx: l1Index,
          l2_idx: -1,
          l1_title: l1.title,
          l2_title: "",
          display: l1.title,
          is_l2: false,
          is_compulsory: true,
          section: "",
          status: "unknown",
          _element: l1.element
        });
        continue;
      }
      level2.forEach((l2, l2Index) => {
        tabs.push({
          l1_idx: l1Index,
          l2_idx: l2Index,
          l1_title: l1.title,
          l2_title: l2.title,
          display: `  - ${l2.title}`,
          is_l2: true,
          is_compulsory: true,
          section: "",
          status: "unknown",
          _element: l2.element
        });
      });
    }
    return tabs;
  }
  function applyCompletedFilter(tasks, options) {
    const { tasks: kept, dropped } = excludeCompletedTasks(tasks, {
      enabled: options.excludeCompleted === true,
      keepBelowScore: options.keepBelowScore
    });
    if (!dropped.length) return kept;
    emitCatalogLog(
      options.logger,
      `已剔除 ${dropped.length} 个已完成任务：${dropped.slice(0, 5).map((task) => task.l1_title || task.display).filter(Boolean).join("、") || "(未命名)"}${dropped.length > 5 ? " 等" : ""}`
    );
    return kept;
  }
  async function scanTasks(options = {}) {
    const tabs = await scanCourseDirectory(options);
    if (tabs.length) {
      const kept = applyCompletedFilter(tabs, options);
      emitCatalogLog(options.logger, `课程目录页发现 ${kept.length} 个任务`);
      return kept;
    }
    if (options.currentUnitOnly || options.signal?.aborted) return [];
    const legacy = await scanLegacyTabs(options.doc, {
      win: options.win,
      signal: options.signal,
      sleepFn: options.sleepFn
    });
    const keptLegacy = applyCompletedFilter(legacy, options);
    emitCatalogLog(options.logger, `章节内部页发现 ${keptLegacy.length} 个任务`);
    return keptLegacy;
  }

  // src/browser/frameBridge.ts
  var BRIDGE_CHANNEL = "UNIPUS_AI_HELPER_BRIDGE_V1";
  function isUnipusOrigin(origin) {
    return /^https:\/\/(?:[a-z0-9-]+\.)*unipus\.cn$/i.test(String(origin ?? ""));
  }
  function createOriginMatcher(matcher) {
    if (matcher === void 0) return isUnipusOrigin;
    if (typeof matcher === "string") {
      return (origin) => origin === matcher;
    }
    if (matcher instanceof RegExp) {
      return (origin) => {
        matcher.lastIndex = 0;
        return matcher.test(origin);
      };
    }
    return (origin) => {
      try {
        return Boolean(matcher(origin));
      } catch {
        return false;
      }
    };
  }
  function resolveWindow2(win) {
    if (win) return win;
    return typeof window !== "undefined" ? window : null;
  }
  var requestCounter = 0;
  function nextRequestId() {
    requestCounter += 1;
    return `${Date.now().toString(36)}-${requestCounter.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
  function errorMessage(error) {
    if (error instanceof Error) return error.message || error.name;
    return String(error);
  }
  function isBridgeMessage(data) {
    if (!data || typeof data !== "object") return false;
    const message = data;
    return message.channel === BRIDGE_CHANNEL && (message.kind === "request" || message.kind === "response" || message.kind === "notification");
  }
  var FrameBridgeHost = class {
    win;
    allowOrigin;
    targetOrigin;
    defaultTimeoutMs;
    pending = /* @__PURE__ */ new Map();
    notifications = /* @__PURE__ */ new Map();
    disposed = false;
    listener;
    constructor(options = {}) {
      this.win = resolveWindow2(options.win);
      this.allowOrigin = createOriginMatcher(options.allowOrigin);
      this.targetOrigin = options.targetOrigin ?? "*";
      this.defaultTimeoutMs = Math.max(1, options.defaultTimeoutMs ?? 15e3);
      this.listener = (event) => this.handleMessage(event);
      this.win?.addEventListener("message", this.listener);
    }
    handleMessage(event) {
      if (this.disposed) return;
      if (!this.allowOrigin(String(event.origin ?? ""))) return;
      const data = event.data;
      if (!isBridgeMessage(data)) return;
      if (data.kind === "response" && data.requestId) {
        const pending = this.pending.get(data.requestId);
        if (!pending) return;
        this.pending.delete(data.requestId);
        this.cleanup(pending);
        if (data.ok) {
          pending.resolve(data.result);
        } else {
          pending.reject(new Error(String(data.error ?? `Bridge call failed: ${pending.action}`)));
        }
        return;
      }
      if (data.kind === "notification") {
        const handlers = this.notifications.get(String(data.action ?? ""));
        if (!handlers) return;
        for (const handler of [...handlers]) {
          try {
            handler(data.payload);
          } catch {
          }
        }
      }
    }
    cleanup(pending) {
      if (pending.timer !== null) {
        clearTimeout(pending.timer);
        pending.timer = null;
      }
      if (pending.signal && pending.onAbort) {
        pending.signal.removeEventListener("abort", pending.onAbort);
      }
    }
    rejectAll(error) {
      for (const [requestId, pending] of [...this.pending]) {
        this.pending.delete(requestId);
        this.cleanup(pending);
        pending.reject(error);
      }
    }
    /**
     * 发送 RPC 请求并等待响应。
     *
     * `timeoutMsOrOptions` 可传毫秒数或 `{ timeoutMs, signal }`；最后一个参数也可传
     * `AbortSignal`（兼容 `call(target, action, payload, timeoutMs, signal)`）。
     */
    call(targetWindow, action, payload, timeoutMsOrOptions, signal) {
      if (this.disposed) return Promise.reject(new Error("Bridge disposed"));
      const looksLikeSignal = typeof timeoutMsOrOptions === "object" && timeoutMsOrOptions !== null && typeof timeoutMsOrOptions.aborted === "boolean";
      const options = looksLikeSignal ? { timeoutMs: void 0, signal: timeoutMsOrOptions } : typeof timeoutMsOrOptions === "object" && timeoutMsOrOptions !== null ? timeoutMsOrOptions : { timeoutMs: timeoutMsOrOptions, signal };
      const timeoutMs = Math.max(1, options.timeoutMs ?? this.defaultTimeoutMs);
      const abortSignal = options.signal;
      return new Promise((resolve, reject) => {
        if (abortSignal?.aborted) {
          reject(new Error(`Bridge call aborted: ${action}`));
          return;
        }
        const requestId = nextRequestId();
        const pending = {
          action,
          resolve,
          reject,
          timer: null,
          signal: abortSignal
        };
        if (abortSignal) {
          pending.onAbort = () => {
            if (!this.pending.has(requestId)) return;
            this.pending.delete(requestId);
            this.cleanup(pending);
            reject(new Error(`Bridge call aborted: ${action}`));
          };
          abortSignal.addEventListener("abort", pending.onAbort, { once: true });
        }
        pending.timer = setTimeout(() => {
          if (!this.pending.has(requestId)) return;
          this.pending.delete(requestId);
          this.cleanup(pending);
          reject(new Error(`Bridge call timeout: ${action}`));
        }, timeoutMs);
        this.pending.set(requestId, pending);
        const message = {
          channel: BRIDGE_CHANNEL,
          kind: "request",
          requestId,
          action,
          payload
        };
        try {
          targetWindow.postMessage(message, this.targetOrigin);
        } catch (error) {
          this.pending.delete(requestId);
          this.cleanup(pending);
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      });
    }
    /** 订阅 iframe 上报的实时日志/进度；返回取消订阅函数。 */
    onNotification(action, handler) {
      const key = String(action ?? "");
      let handlers = this.notifications.get(key);
      if (!handlers) {
        handlers = /* @__PURE__ */ new Set();
        this.notifications.set(key, handlers);
      }
      handlers.add(handler);
      const target = handlers;
      return () => {
        target.delete(handler);
        if (target.size === 0 && this.notifications.get(key) === target) {
          this.notifications.delete(key);
        }
      };
    }
    /** 移除 message 监听、清理所有挂起请求与订阅。 */
    dispose() {
      if (this.disposed) return;
      this.disposed = true;
      this.win?.removeEventListener("message", this.listener);
      this.rejectAll(new Error("Bridge disposed"));
      this.notifications.clear();
    }
  };
  var FrameBridgeChild = class {
    win;
    parent;
    allowOrigin;
    targetOrigin;
    handlers = /* @__PURE__ */ new Map();
    disposed = false;
    listener;
    constructor(options = {}) {
      this.win = resolveWindow2(options.win);
      const parent = options.parent ?? this.win?.parent ?? null;
      this.parent = parent && parent !== this.win ? parent : options.parent ?? null;
      this.allowOrigin = createOriginMatcher(options.allowOrigin);
      this.targetOrigin = options.targetOrigin ?? "*";
      this.listener = (event) => {
        void this.handleMessage(event);
      };
      this.win?.addEventListener("message", this.listener);
    }
    async handleMessage(event) {
      if (this.disposed) return;
      if (!this.allowOrigin(String(event.origin ?? ""))) return;
      const data = event.data;
      if (!isBridgeMessage(data) || data.kind !== "request") return;
      const source = event.source ?? null;
      if (source && this.parent && source !== this.parent) return;
      const action = String(data.action ?? "");
      const handler = this.handlers.get(action);
      if (!handler) return;
      const reply = (message) => {
        const target = source ?? this.parent;
        if (!target) return;
        try {
          target.postMessage(message, this.targetOrigin);
        } catch {
        }
      };
      try {
        const result = await handler(data.payload);
        reply({
          channel: BRIDGE_CHANNEL,
          kind: "response",
          requestId: data.requestId,
          action,
          ok: true,
          result
        });
      } catch (error) {
        reply({
          channel: BRIDGE_CHANNEL,
          kind: "response",
          requestId: data.requestId,
          action,
          ok: false,
          error: errorMessage(error)
        });
      }
    }
    /** 注册命令处理器（`ping` / `captureScope` / `solvePublishTask` …）。 */
    registerHandler(action, handler) {
      const key = String(action ?? "");
      this.handlers.set(key, handler);
      return () => {
        if (this.handlers.get(key) === handler) this.handlers.delete(key);
      };
    }
    /** 向父窗口推送日志/状态。 */
    notifyParent(action, payload) {
      if (this.disposed) return;
      const target = this.parent;
      if (!target) return;
      const message = {
        channel: BRIDGE_CHANNEL,
        kind: "notification",
        action: String(action ?? ""),
        payload
      };
      try {
        target.postMessage(message, this.targetOrigin);
      } catch {
      }
    }
    /** 移除 message 监听并清空所有处理器。 */
    dispose() {
      if (this.disposed) return;
      this.disposed = true;
      this.win?.removeEventListener("message", this.listener);
      this.handlers.clear();
    }
  };

  // src/browser/navigator.ts
  var DEFAULT_WAIT_FOR_UNITS_MS = 12e3;
  var DEFAULT_WAIT_FOR_TASKS_MS = 6e3;
  var DEFAULT_VERIFY_OPEN_MS = 4e3;
  var OPEN_RETRY_CLICK_MS = 1200;
  var NAV_POLL_INTERVAL_MS = 150;
  var PLAYER_MARKER_SELECTOR = [
    ".question-common-course-page",
    "[data-ipublish-question-group-type]",
    ".p-oral-aloud",
    ".vocabulary-wrapper",
    "video",
    "iframe#ipublish-pc-book-easy-iframe"
  ].join(", ");
  function unitTabCandidates(doc) {
    let container = null;
    try {
      container = doc.querySelector(UNIT_TAB_CONTAINER);
    } catch {
      container = null;
    }
    if (container && container.children.length) return [...container.children];
    try {
      return [...doc.querySelectorAll(`${UNIT_TAB_CONTAINER} > *`)];
    } catch {
      return [];
    }
  }
  function normalizeLabel(value) {
    return String(value ?? "").replace(/\s+/g, "").toLowerCase();
  }
  function unitTabMatchesLabel(tab, expected) {
    const want = normalizeLabel(expected);
    if (!want) return false;
    let raw = "";
    try {
      raw = readUnitLabel(tab);
    } catch {
      raw = elementText(tab);
    }
    if (normalizeLabel(raw) === want) return true;
    try {
      return normalizeLabel(parseUnitLabel(raw)[0]) === want;
    } catch {
      return false;
    }
  }
  function findUnitTab(task, doc) {
    const tabs = unitTabCandidates(doc);
    if (!tabs.length) return null;
    const unitId = String(task._unit_id ?? "").trim();
    if (unitId) {
      const byId = tabs.find(
        (tab) => tab.getAttribute("id") === `id-${unitId}-tab`
      );
      if (byId) return byId;
    }
    const expectedLabel = String(task.unit_label ?? "").trim();
    const byLabel = expectedLabel ? tabs.find((tab) => unitTabMatchesLabel(tab, expectedLabel)) ?? null : null;
    const unitIndex = task._unit_idx;
    if (typeof unitIndex === "number" && Number.isInteger(unitIndex) && unitIndex >= 0 && unitIndex < tabs.length) {
      const byIndex = tabs[unitIndex];
      if (byLabel && byLabel !== byIndex && !unitTabMatchesLabel(byIndex, expectedLabel)) {
        return byLabel;
      }
      return byIndex;
    }
    return byLabel;
  }
  function currentHref(win) {
    try {
      return String(win?.location?.href ?? "");
    } catch {
      return "";
    }
  }
  function collapsedChapterHeader(element) {
    const item = element.closest(".ant-collapse-item:not(.ant-collapse-item-active)");
    if (!item) return null;
    for (const child of [...item.children]) {
      if (child.matches(".ant-collapse-header")) return child;
    }
    try {
      return item.querySelector(":scope > .ant-collapse-header");
    } catch {
      return null;
    }
  }
  function collapseHeaderOf(item) {
    for (const child of [...item.children]) {
      if (child.matches(".ant-collapse-header")) return child;
    }
    return null;
  }
  function expandCollapsedSections(doc, win, section) {
    const want = String(section ?? "").replace(/\s+/g, "");
    const parts = want.split("/").map((part) => part.trim()).filter(Boolean);
    let clicked = 0;
    let candidates = [];
    try {
      candidates = [
        ...doc.querySelectorAll(".ant-collapse-item:not(.ant-collapse-item-active)")
      ];
    } catch {
      return 0;
    }
    for (const item of candidates) {
      const header = collapseHeaderOf(item);
      if (!header) continue;
      if (parts.length) {
        const text = elementText(header).replace(/\s+/g, "");
        if (!parts.some((part) => text.includes(part) || part.includes(text))) continue;
      }
      if (safeClick(header, win)) clicked += 1;
      if (clicked >= 20) break;
    }
    return clicked;
  }
  function openObserved(doc, win, hrefBefore, capture) {
    if (capture && capture.urls.length > 0) return true;
    if (win && currentHref(win) !== hrefBefore) return true;
    try {
      if (!hasDirectoryContainers(doc)) return true;
    } catch {
    }
    try {
      return Boolean(doc.querySelector(PLAYER_MARKER_SELECTOR));
    } catch {
      return false;
    }
  }
  function sameTabTarget(anchor, win) {
    if (!anchor || !win) return false;
    let url;
    try {
      url = new URL(String(anchor.href ?? ""));
    } catch {
      return false;
    }
    if (url.protocol !== "https:") return false;
    const host = url.hostname.toLowerCase();
    return host === "unipus.cn" || host.endsWith(".unipus.cn");
  }
  async function verifyTaskOpened(target, doc, win, hrefBefore, capture, options, poll, anchor = null) {
    const verifyMs = Math.max(
      0,
      Math.trunc(options.verifyOpenMs ?? DEFAULT_VERIFY_OPEN_MS)
    );
    if (verifyMs <= 0) return true;
    const start = poll.nowFn();
    const retryAt = Math.min(OPEN_RETRY_CLICK_MS, verifyMs);
    let retried = false;
    let guard = 0;
    let navigating = false;
    let assigned = false;
    const markNavigating = () => {
      navigating = true;
    };
    let listening = false;
    try {
      if (win && typeof win.addEventListener === "function") {
        win.addEventListener("pagehide", markNavigating, { once: true });
        win.addEventListener("beforeunload", markNavigating, { once: true });
        listening = true;
      }
    } catch {
      listening = false;
    }
    try {
      for (; ; ) {
        if (navigating || openObserved(doc, win, hrefBefore, capture)) return true;
        if (poll.signal?.aborted) return false;
        const elapsed = poll.nowFn() - start;
        if (elapsed >= verifyMs) {
          for (let grace = 0; grace < 4; grace += 1) {
            if (navigating || openObserved(doc, win, hrefBefore, capture)) return true;
            try {
              await poll.sleepFn(NAV_POLL_INTERVAL_MS);
            } catch {
              return navigating;
            }
          }
          return navigating || openObserved(doc, win, hrefBefore, capture);
        }
        guard += 1;
        if (guard > 500) return false;
        if (!retried && elapsed >= retryAt) {
          retried = true;
          safeClick(target.element, win);
          jsMouseClick(target.element, win);
          if (target.element.parentElement) safeClick(target.element.parentElement, win);
          const clickableAncestor = target.element.closest('[role="button"], li, .taskItem');
          if (clickableAncestor && clickableAncestor !== target.element) {
            safeClick(clickableAncestor, win);
          }
          const retryAnchor = target.nameElement?.closest("a[href]") ?? target.element.closest("a[href]") ?? target.element.querySelector("a[href]");
          if (retryAnchor) safeClick(retryAnchor, win);
          continue;
        }
        try {
          await poll.sleepFn(NAV_POLL_INTERVAL_MS);
        } catch {
          return navigating;
        }
        if (anchor && !assigned && retried && !navigating && !openObserved(doc, win, hrefBefore, capture) && sameTabTarget(anchor, win)) {
          assigned = true;
          try {
            win?.location.assign(anchor.href);
          } catch {
          }
        }
      }
    } finally {
      if (listening) {
        try {
          win?.removeEventListener("pagehide", markNavigating);
          win?.removeEventListener("beforeunload", markNavigating);
        } catch {
        }
      }
    }
  }
  function pollContext(options) {
    const nowFn = options.nowFn ?? Date.now;
    const sleepFn = options.sleepFn ?? (options.nowFn ? async () => {
    } : (ms) => sleep(ms, options.signal));
    return { nowFn, sleepFn, signal: options.signal };
  }
  async function pollFor(check, timeoutMs, context) {
    const timeout = Math.max(0, Math.trunc(timeoutMs));
    const deadline = context.nowFn() + timeout;
    const maxIterations = Math.ceil(timeout / NAV_POLL_INTERVAL_MS) + 2;
    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      if (context.signal?.aborted) return null;
      let value = null;
      try {
        value = check();
      } catch {
        value = null;
      }
      if (value) return value;
      if (context.nowFn() >= deadline) return null;
      try {
        await context.sleepFn(NAV_POLL_INTERVAL_MS);
      } catch {
        return null;
      }
    }
    return null;
  }
  async function openCatalogTask(task, options = {}) {
    const logger = options.logger;
    if (options.signal?.aborted) return "skipped";
    const doc = resolveDocument(options.doc, options.win);
    if (!doc) return "skipped";
    const win = options.win ?? doc.defaultView ?? null;
    const hasUnitRef = String(task._unit_id ?? "").length > 0 || typeof task._unit_idx === "number" && Number.isInteger(task._unit_idx);
    const poll = pollContext(options);
    if (hasUnitRef) {
      const waitUnitsMs = Math.max(
        0,
        Math.trunc(options.waitForUnitsMs ?? DEFAULT_WAIT_FOR_UNITS_MS)
      );
      const ready = await pollFor(
        () => unitTabCandidates(doc).length ? true : null,
        waitUnitsMs,
        poll
      );
      if (options.signal?.aborted) return "skipped";
      if (!ready) {
        emitCatalogLog(
          logger,
          `课程目录单元列表加载超时（${waitUnitsMs}ms），暂不跳过任务`,
          "warning"
        );
        return "not_ready";
      }
      const tab = findUnitTab(task, doc);
      if (!tab) {
        emitCatalogLog(
          logger,
          `找不到目标单元（${task.unit_label || task._unit_id || task._unit_idx}），跳过任务: ${task.l1_title}`,
          "warning"
        );
        return "skipped";
      }
      try {
        await selectCourseUnit(tab, {
          doc,
          win,
          signal: options.signal,
          nowFn: options.nowFn,
          sleepFn: options.sleepFn,
          ...options.selectUnitOptions ?? {}
        });
      } catch (error) {
        emitCatalogLog(
          logger,
          `切换到单元失败，跳过任务: ${task.l1_title}（${error instanceof Error ? error.message : String(error)}）`,
          "warning"
        );
        return "skipped";
      }
    }
    if (options.signal?.aborted) return "skipped";
    let tasks = readVisibleTasks(doc, win);
    const waitTasksMs = Math.max(
      0,
      Math.trunc(options.waitForTasksMs ?? DEFAULT_WAIT_FOR_TASKS_MS)
    );
    if (!tasks.length && waitTasksMs > 0) {
      tasks = await pollFor(
        () => {
          const visible2 = readVisibleTasks(doc, win);
          return visible2.length ? visible2 : null;
        },
        waitTasksMs,
        poll
      ) ?? [];
      if (options.signal?.aborted) return "skipped";
    }
    const expectedName = String(task.l1_title ?? "").trim();
    const expectedSection = String(task.section ?? "").trim();
    const occurrence = typeof task._name_occurrence === "number" && task._name_occurrence >= 0 ? Math.trunc(task._name_occurrence) : 0;
    let mismatchReported = false;
    const pick = () => {
      const sameName = tasks.filter((item) => item.name.trim() === expectedName);
      const candidate = sameName[occurrence] ?? null;
      if (!candidate) return null;
      if (expectedSection && candidate.section.trim() !== expectedSection) {
        if (!mismatchReported) {
          mismatchReported = true;
          emitCatalogLog(logger, "任务所在章节与扫描结果不一致，跳过", "warning");
        }
        return null;
      }
      return candidate;
    };
    let target = pick();
    if (!target) {
      const expanded = expandCollapsedSections(doc, win, expectedSection);
      if (expanded > 0) {
        emitCatalogLog(logger, `展开 ${expanded} 个折叠章节后重试: ${expectedName}`, "info");
        tasks = readVisibleTasks(doc, win);
        target = pick();
      }
    }
    if (!target) {
      emitCatalogLog(
        logger,
        `当前单元未找到匹配任务（同名第 ${occurrence + 1} 个），跳过: ${expectedName}`,
        "warning"
      );
      return "skipped";
    }
    const element = target.nameElement ?? target.element;
    const anchor = element.closest("a[href]") ?? target.element.closest("a[href]") ?? target.element.querySelector("a[href]");
    if (anchor) {
      const anchorTarget = String(anchor.getAttribute("target") ?? "").trim();
      if (anchorTarget && anchorTarget.toLowerCase() !== "_self") {
        anchor.setAttribute("target", "_self");
      }
    }
    const hrefBefore = currentHref(win);
    const header = collapsedChapterHeader(target.element);
    if (header) {
      emitCatalogLog(logger, `展开折叠章节后点击任务: ${expectedName}`, "info");
      if (options.click) await options.click(header, win);
      else safeClick(header, win);
    }
    let verifyResult = false;
    const clickError = await withOpenCapture(win, async (capture) => {
      try {
        if (options.click) await options.click(element, win);
        else safeClick(element, win);
      } catch (error) {
        emitCatalogLog(
          logger,
          `点击任务失败: ${expectedName}（${error instanceof Error ? error.message : String(error)}）`,
          "warning"
        );
        return error;
      }
      verifyResult = await verifyTaskOpened(
        target,
        doc,
        win,
        hrefBefore,
        capture,
        options,
        poll,
        anchor
      );
      return null;
    });
    if (clickError) return "skipped";
    if (!verifyResult) {
      const classText = String(target.element.getAttribute("class") ?? "").trim();
      const captureNote = win ? win.__unipusOpenCapture?.urls.length ? "已捕获 window.open 但页面未跳转" : "未捕获 window.open" : "窗口不可用";
      emitCatalogLog(
        logger,
        `点击后暂未检测到跳转（${target.element.tagName.toLowerCase()}.${classText || "-"}，${captureNote}），稍后复核: ${expectedName}`,
        "info"
      );
      return "not_opened";
    }
    return "opened";
  }
  var SUBMIT_BUTTON_SELECTORS = [
    ".submit-bar-pc--btn-1_Xvo",
    "button.submit-btn",
    'button[type="submit"]',
    ".question-common-course-page a.btn",
    ".question-common-course-page .btn",
    "a.btn",
    ".btn"
  ];
  var NAVIGATION_KEYWORDS = [
    "上一题",
    "下一题",
    "上一页",
    "下一页",
    "prev",
    "previous",
    "next",
    "nextquestion"
  ];
  var SUBMITTED_KEYWORDS = ["已提交", "已完成", "提交成功", "保存成功", "submitted"];
  var SUBMIT_KEYWORDS = ["提交", "确认提交", "完成", "submit", "done", "finish"];
  function buttonText(element) {
    const text = elementText(element) || element.getAttribute("aria-label") || "";
    return text.replace(/\s+/g, "").toLowerCase();
  }
  function isSubmitButton(element) {
    if (!element) return false;
    const text = buttonText(element);
    if (NAVIGATION_KEYWORDS.some((keyword) => text.includes(keyword))) return false;
    if (SUBMITTED_KEYWORDS.some((keyword) => text.includes(keyword))) return false;
    if (SUBMIT_KEYWORDS.some((keyword) => text.includes(keyword))) return true;
    const tagName = element.tagName.toLowerCase();
    const type = (element.getAttribute("type") ?? "").toLowerCase();
    return tagName === "button" && type === "submit";
  }
  function findVisibleSubmitButton(doc) {
    const target = resolveDocument(doc);
    if (!target) return null;
    const win = target.defaultView ?? null;
    for (const selector of SUBMIT_BUTTON_SELECTORS) {
      let elements = [];
      try {
        elements = [...target.querySelectorAll(selector)];
      } catch {
        continue;
      }
      for (const element of elements) {
        if (!isReallyVisible(element, win)) continue;
        if (!isSubmitButton(element)) continue;
        return element;
      }
    }
    for (const element of target.querySelectorAll("button, a, div, span")) {
      if (!isReallyVisible(element, win)) continue;
      const text = elementText(element).replace(/\s+/g, "");
      if (text !== "提交" && text !== "交卷" && text !== "确认提交") continue;
      if (element.querySelector("button, a, div")) continue;
      return element;
    }
    return null;
  }
  var VALIDATION_RE = /还有.*没有作答|请完成后提交|请先作答|字数不足|不能少于|请先上传/;
  var INFO_OVERLAY_RE = /本单元学习时间|学习截止时间已过|是否必修/;
  function dialogButtons(modal, win) {
    return [...modal.querySelectorAll("button, a.btn, .btn, a")].filter(
      (button) => isReallyVisible(button, win)
    );
  }
  function visibleDialogContainers(doc, win) {
    try {
      return [
        ...doc.querySelectorAll(
          '[role="dialog"], .ant-modal, .ant-modal-confirm, [class*="modal"], [class*="dialog"]'
        )
      ].filter(
        (element) => isReallyVisible(element, win) && !element.classList.contains("ant-modal-mask")
      );
    } catch {
      return [];
    }
  }
  function hasBlockingLayer(doc, win) {
    if (visibleDialogContainers(doc, win).length > 0) return true;
    try {
      return [...doc.querySelectorAll(".ant-modal-mask, .ant-modal-wrap")].some(
        (element) => isReallyVisible(element, win)
      );
    } catch {
      return false;
    }
  }
  function handleConfirmDialog(doc, detail) {
    const target = resolveDocument(doc);
    if (!target) return "none";
    const win = target.defaultView ?? null;
    const containers = visibleDialogContainers(target, win);
    if (!containers.length) return "none";
    for (let index = containers.length - 1; index >= 0; index -= 1) {
      const modal = containers[index];
      const modalText = elementText(modal).replace(/\s+/g, " ").trim();
      if (!modalText) continue;
      const isValidation = VALIDATION_RE.test(modalText);
      const isInfoOverlay = INFO_OVERLAY_RE.test(modalText) || Boolean(modal.querySelector(".system-info-cloud-ok-button"));
      const buttons = dialogButtons(modal, win);
      let targetButton = null;
      if (isValidation || isInfoOverlay) {
        targetButton = buttons.find(
          (button) => button.classList.contains("system-info-cloud-ok-button")
        ) ?? buttons.find((button) => /我知道了|确定|确认|ok/i.test(elementText(button))) ?? buttons[0] ?? null;
        if (targetButton) {
          try {
            targetButton.click();
          } catch {
          }
          if (detail) {
            detail.kind = isValidation ? "validation_error" : "info_overlay";
            detail.text = modalText.slice(0, 80);
            detail.buttonText = elementText(targetButton).replace(/\s+/g, "");
          }
          return isValidation ? "validation_error" : "info_overlay";
        }
      } else {
        for (const button of buttons) {
          const text = elementText(button).replace(/\s+/g, "");
          if (!text || /取消|cancel|关闭|close|返回/i.test(text)) continue;
          if (/确认提交|确认|确定|提交|我知道了|继续|ok|submit/i.test(text)) {
            targetButton = button;
            break;
          }
        }
        if (targetButton) {
          try {
            targetButton.click();
          } catch {
          }
          if (detail) {
            detail.kind = "confirm";
            detail.text = modalText.slice(0, 80);
            detail.buttonText = elementText(targetButton).replace(/\s+/g, "");
          }
          return "confirm";
        }
      }
    }
    return "none";
  }
  function readMonitor(win) {
    if (!win) return null;
    const from = (target) => {
      if (!target) return null;
      const holder = target;
      return holder.__unipusSubmitMonitor ?? null;
    };
    return from(win) ?? from(getPageWindow());
  }
  var SUBMIT_SUCCESS_RE = /(?<!未)(?:提交成功|保存成功|已提交)|\b(?:successfully\s+(?:submitted|saved)|(?:submitted|saved)\s+successfully)\b/;
  var GRADING_KEYWORDS = ["正在提交", "评测中", "评分中"];
  var MAX_RESUBMITS = 3;
  async function waitForSubmitComplete(options = {}) {
    const logger = options.logger;
    const signal = options.signal;
    const doc = resolveDocument(options.doc, options.win);
    if (!doc) return false;
    const win = options.win ?? doc.defaultView ?? null;
    const timeoutMs = Math.max(1, options.timeoutMs ?? 18e3);
    const gradingTimeoutMs = Math.max(
      timeoutMs,
      options.gradingTimeoutMs ?? (options.gradingTimeout !== void 0 ? options.gradingTimeout * 1e3 : 6e4)
    );
    const submitFn = options.submitFn ?? options.submit ?? options.resubmitFn;
    const pollMs = Math.max(1, options.pollMs ?? 500);
    const nowFn = options.nowFn ?? Date.now;
    const sleepFn = options.sleepFn ?? (options.nowFn ? async () => {
    } : (ms) => sleep(ms, signal));
    const doSleep = async (ms) => {
      if (signal?.aborted) return false;
      try {
        await sleepFn(ms);
        return true;
      } catch {
        return false;
      }
    };
    if (!await doSleep(1500)) return false;
    if (signal?.aborted) return false;
    const start = nowFn();
    let effectiveTimeout = timeoutMs;
    let resubmitCount = 0;
    let lastClickElapsed = 0;
    let gradingNotified = false;
    let graceUsed = false;
    let iterations = 0;
    let overlayHandled = 0;
    let lastOverlayText = "";
    const monitorSummary = () => {
      const monitor = readMonitor(win);
      if (!monitor) return "未安装";
      return `请求 ${monitor.reqCount} / 进行中 ${monitor.inFlight}${monitor.gradingPending ? " / 评测中" : ""}${monitor.submitSucceeded ? " / 已确认成功" : ""}`;
    };
    const clickSubmit = async (elapsed) => {
      try {
        if (submitFn) {
          const ok = await submitFn();
          if (ok) lastClickElapsed = elapsed;
          return ok;
        }
        const button = findVisibleSubmitButton(doc);
        if (!button) return false;
        button.click();
        lastClickElapsed = elapsed;
        return true;
      } catch {
        return false;
      }
    };
    const resubmit = async (elapsed, reason) => {
      if (resubmitCount >= MAX_RESUBMITS) return;
      const clicked = await clickSubmit(elapsed);
      if (!clicked) {
        emitCatalogLog(
          logger,
          `重新点击提交失败（${reason}）：页面上找不到可见的提交按钮`,
          "warning"
        );
        return;
      }
      resubmitCount += 1;
      emitCatalogLog(
        logger,
        `已重新点击提交（第 ${resubmitCount}/${MAX_RESUBMITS} 次，原因：${reason}，网络监控：${monitorSummary()}）`,
        "warning"
      );
    };
    const waitLayerGone = async (limitMs) => {
      const deadline = nowFn() + limitMs;
      while (nowFn() < deadline) {
        if (!hasBlockingLayer(doc, win)) return;
        if (!await doSleep(100)) return;
      }
    };
    for (; ; ) {
      if (signal?.aborted) return false;
      iterations += 1;
      if (iterations > 6e3) break;
      const elapsed = nowFn() - start;
      if (elapsed >= effectiveTimeout) {
        if (!graceUsed && !signal?.aborted) {
          const graceDetail = { kind: "none", text: "", buttonText: "" };
          const kind2 = handleConfirmDialog(doc, graceDetail);
          if (kind2 === "validation_error") {
            emitCatalogLog(
              logger,
              "提交被页面拦截（还有题目没有作答），保留任务为未完成",
              "warning"
            );
            return false;
          }
          if (kind2 !== "none") {
            graceUsed = true;
            effectiveTimeout = elapsed + 8e3;
            if (kind2 === "info_overlay") {
              lastOverlayText = graceDetail.text;
              await waitLayerGone(1200);
              const monitor2 = readMonitor(win);
              const noRequest = monitor2 === null || monitor2.reqCount === 0 && monitor2.inFlight === 0;
              if (noRequest) await resubmit(nowFn() - start, "提示弹窗");
            }
            continue;
          }
        }
        break;
      }
      const detail = { kind: "none", text: "", buttonText: "" };
      const kind = handleConfirmDialog(doc, detail);
      if (kind === "validation_error") {
        emitCatalogLog(
          logger,
          "提交被页面拦截（还有题目没有作答），保留任务为未完成",
          "warning"
        );
        return false;
      }
      if (kind === "info_overlay") {
        overlayHandled += 1;
        lastOverlayText = detail.text;
        emitCatalogLog(
          logger,
          `平台提示弹窗已点掉（「${detail.text}」→ ${detail.buttonText || "按钮"}），等遮罩消失后重新提交`,
          "info"
        );
        await waitLayerGone(1200);
        effectiveTimeout = Math.max(effectiveTimeout, nowFn() - start + 6e3);
        const monitor2 = readMonitor(win);
        const noRequest = monitor2 === null || monitor2.reqCount === 0 && monitor2.inFlight === 0;
        if (noRequest) await resubmit(nowFn() - start, "提示弹窗");
        continue;
      }
      if (kind === "confirm") {
        if (!await doSleep(pollMs)) return false;
        continue;
      }
      const submitButton = findVisibleSubmitButton(doc);
      if (!submitButton) {
        emitCatalogLog(logger, "提交按钮已消失，提交完成", "success");
        return true;
      }
      const bodyText = String(
        doc.body?.innerText ?? doc.body?.textContent ?? ""
      ).toLowerCase();
      if (SUBMIT_SUCCESS_RE.test(bodyText)) {
        emitCatalogLog(logger, "检测到成功提示", "success");
        return true;
      }
      const monitor = readMonitor(win);
      if (monitor?.submitSucceeded) {
        emitCatalogLog(logger, "网络层已确认提交成功", "success");
        return true;
      }
      const gradingActive = Boolean(monitor && (monitor.gradingPending || monitor.inFlight > 0)) || GRADING_KEYWORDS.some((keyword) => bodyText.includes(keyword));
      if (gradingActive) {
        if (effectiveTimeout < gradingTimeoutMs) {
          effectiveTimeout = gradingTimeoutMs;
        }
        if (!gradingNotified) {
          emitCatalogLog(
            logger,
            `检测到平台提交/智能评测进行中，延长等待上限至 ${Math.round(
              effectiveTimeout / 1e3
            )}s...`,
            "info"
          );
          gradingNotified = true;
        }
      } else if (monitor && monitor.reqCount === 0 && monitor.inFlight === 0 && !monitor.gradingPending && resubmitCount < MAX_RESUBMITS && elapsed - lastClickElapsed >= 4e3) {
        emitCatalogLog(
          logger,
          `尚未检测到提交请求，尝试重新点击提交按钮（第 ${resubmitCount + 1}/${MAX_RESUBMITS} 次）`,
          "warning"
        );
        await resubmit(elapsed, "未检测到提交请求");
      }
      if (!await doSleep(pollMs)) return false;
    }
    const leftButton = findVisibleSubmitButton(doc);
    const layers = visibleDialogContainers(doc, win).length;
    emitCatalogLog(
      logger,
      [
        `等待提交确认超时（${Math.round(effectiveTimeout / 1e3)}s），保留任务为未完成`,
        `诊断：提交按钮${leftButton ? `仍在（${elementText(leftButton).replace(/\s+/g, "").slice(0, 8) || "无文案"}）` : "已消失"}`,
        `可见弹窗 ${layers} 个${lastOverlayText ? `（最后一个是「${lastOverlayText}」）` : ""}`,
        `网络监控 ${monitorSummary()}`,
        `补点提交 ${resubmitCount} 次${overlayHandled ? `、处理提示弹窗 ${overlayHandled} 次` : ""}`
      ].join("；"),
      "warning"
    );
    return false;
  }
  var NEXT_BUTTON_SELECTORS = [
    ".next-question-btn:not(.disabled)",
    ".btn-next:not([disabled])",
    "button.next:not(.disabled)",
    ".pagination-next:not(.disabled)",
    ".question-next:not(.disabled)",
    ".action.next:not(.disabled)",
    ".submit-bar-pc--btn-next:not(.disabled)",
    ".next-btn:not(.disabled)",
    '[class*="next"]:not(.disabled)',
    ".question-common-course-page a.btn",
    ".question-common-course-page .btn",
    "a.btn",
    'a[class*="btn"]'
  ];
  function isNextText(element) {
    const text = String(
      elementText(element) || element.getAttribute("aria-label") || ""
    ).toLowerCase();
    if (!["下一题", "next", "下一页", "next question"].some((keyword) => text.includes(keyword))) {
      return false;
    }
    return !text.includes("submit") && !text.includes("提交");
  }
  function findNextPageButton(doc) {
    const target = resolveDocument(doc);
    if (!target) return null;
    const win = target.defaultView ?? null;
    for (const selector of NEXT_BUTTON_SELECTORS) {
      let elements = [];
      try {
        elements = [...target.querySelectorAll(selector)];
      } catch {
        continue;
      }
      for (const element of elements) {
        if (!isReallyVisible(element, win)) continue;
        if (element.disabled) continue;
        if (element.getAttribute("disabled") !== null) continue;
        if (!isNextText(element)) continue;
        return element;
      }
    }
    for (const element of target.querySelectorAll("button, a")) {
      if (!isReallyVisible(element, win)) continue;
      if (isNextText(element)) return element;
    }
    return null;
  }
  function generateQuestionsSignature(questions, doc) {
    if (!questions.length) return "empty";
    const progressElement = resolveDocument(doc)?.querySelector(
      ".comp-question-progress .percent"
    );
    const pageProgress = progressElement?.style?.width ?? "";
    const parts = questions.map((question) => {
      const type = questionTypeName(question) || "UNKNOWN";
      let textPreview = String(question.text ?? "").replace(/\s+/g, " ").trim();
      if (type === "RECORD" /* RECORD */ || type === "ORAL_ALOUD" /* ORAL_ALOUD */) {
        const stable = (question.record_items ?? []).map((item) => String(item.prompt ?? item.text ?? "").trim()).filter(Boolean);
        textPreview = stable.join("|");
      }
      const optionPreview = (question.options ?? []).slice(0, 4).map((option) => String(option.text ?? "").slice(0, 30)).join("|");
      const progress = type === "RECORD" /* RECORD */ ? pageProgress : "";
      return `${question.number}:${type}:${textPreview}:${optionPreview}:${progress}`;
    });
    return md5Hex(parts.join("|")).slice(0, 16);
  }
  var DOCUMENT_POSITION_FOLLOWING = 4;
  var QUESTION_BLOCK_SELECTOR = '[data-lexical-node-type="question-block"]';
  var GROUP_SELECTOR = "[data-ipublish-question-group-type]";
  var HEADING_SELECTOR = "h1,h2,h3,h4,h5,h6";
  function following(start, other) {
    try {
      return Boolean(start.compareDocumentPosition(other) & DOCUMENT_POSITION_FOLLOWING);
    } catch {
      return false;
    }
  }
  function anchorOf(element) {
    const anchor = (element.getAttribute("data-lexical-node-anchor") ?? "").trim();
    if (anchor) return anchor;
    return (element.id ?? "").trim();
  }
  function findAnchor(doc, anchor) {
    if (!anchor) return null;
    const byId = doc.getElementById(anchor);
    if (byId) return byId;
    for (const element of doc.querySelectorAll("[data-lexical-node-anchor]")) {
      if ((element.getAttribute("data-lexical-node-anchor") ?? "") === anchor) {
        return element;
      }
    }
    return null;
  }
  function documentUrlOf(doc) {
    try {
      return String(doc.defaultView?.location?.href ?? "").split("#")[0];
    } catch {
      return "";
    }
  }
  function groupElement(group) {
    if (group && typeof group === "object" && "element" in group) {
      return group.element;
    }
    return group;
  }
  function headingLevel(element) {
    const match = /^H([1-6])$/i.exec(element.tagName);
    return match ? Number(match[1]) : 0;
  }
  function textOf(element) {
    return String(elementText(element) || element.textContent || "").trim();
  }
  var PublishTaskScope = class _PublishTaskScope {
    documentUrl;
    startAnchor;
    endAnchor;
    title;
    blockOnly;
    constructor(init2 = {}) {
      this.documentUrl = String(init2.documentUrl ?? "");
      this.startAnchor = String(init2.startAnchor ?? "");
      this.endAnchor = String(init2.endAnchor ?? "");
      this.title = String(init2.title ?? "");
      this.blockOnly = Boolean(init2.blockOnly);
    }
    /** 计算视口内可见高度最高的题块/题组，并回溯最近的前置标题。 */
    static captureVisible(doc) {
      const target = resolveDocument(doc);
      if (!target) throw new Error("无法定位当前可见题块");
      const win = target.defaultView;
      const layout = isLayoutAvailable(win);
      const blocks = [...target.querySelectorAll(`${QUESTION_BLOCK_SELECTOR}, ${GROUP_SELECTOR}`)].filter(
        (element2) => element2.matches(QUESTION_BLOCK_SELECTOR) || !element2.closest(QUESTION_BLOCK_SELECTOR)
      );
      const candidates = [];
      blocks.forEach((element2, order) => {
        let height = 0;
        let visible2 = false;
        if (layout) {
          try {
            const rect = element2.getBoundingClientRect();
            let top = Math.max(0, rect.top);
            let bottom = Math.min(win?.innerHeight ?? 0, rect.bottom);
            let left = Math.max(0, rect.left);
            let right = Math.min(win?.innerWidth ?? 0, rect.right);
            for (let parent = element2.parentElement; parent; parent = parent.parentElement) {
              const style = win ? win.getComputedStyle(parent) : null;
              const box = parent.getBoundingClientRect();
              if (style && /auto|scroll|hidden|clip/.test(style.overflowY)) {
                top = Math.max(top, box.top);
                bottom = Math.min(bottom, box.bottom);
              }
              if (style && /auto|scroll|hidden|clip/.test(style.overflowX)) {
                left = Math.max(left, box.left);
                right = Math.min(right, box.right);
              }
            }
            visible2 = element2.getClientRects().length > 0 && right > left && bottom > top;
            height = visible2 ? bottom - top : 0;
          } catch {
            visible2 = false;
            height = 0;
          }
        } else {
          visible2 = isReallyVisible(element2, win);
          height = visible2 ? 1 : 0;
        }
        candidates.push({ element: element2, anchor: anchorOf(element2), height, order });
      });
      const usable2 = candidates.filter((item) => item.anchor && item.height > 0).sort((a, b) => b.height - a.height || a.order - b.order);
      if (!usable2.length) {
        throw new Error("当前视口没有题目，请先滚动到需要处理的题块");
      }
      const { element, anchor } = usable2[0];
      const root = element.closest(".editor-content") ?? target.body;
      const headings = root ? [...root.querySelectorAll(HEADING_SELECTOR)].filter(
        (heading2) => !heading2.closest(GROUP_SELECTOR) && following(heading2, element)
      ) : [];
      const heading = headings[headings.length - 1];
      return new _PublishTaskScope({
        documentUrl: documentUrlOf(target),
        startAnchor: anchor,
        title: heading ? textOf(heading) : "当前题块",
        blockOnly: true
      });
    }
    /** 按锚点捕获任务范围：题块 → 仅该块；H1..H6 → 到下一个层级 ≤ 自身的标题。 */
    static capture(doc, anchor) {
      const target = resolveDocument(doc);
      if (!target) throw new Error("无法读取当前任务范围");
      const rawAnchor = anchor && anchor.trim() ? anchor.trim() : (() => {
        try {
          return decodeURIComponent(
            String(target.defaultView?.location?.hash ?? "").replace(/^#/, "")
          );
        } catch {
          return "";
        }
      })();
      const url = documentUrlOf(target);
      if (!rawAnchor) {
        if (target.querySelector('[data-lexical-node-type="heading"], [data-marker-id*="#"]')) {
          throw new Error("没有当前任务锚点");
        }
        return new _PublishTaskScope({ documentUrl: url });
      }
      const start = findAnchor(target, rawAnchor);
      if (!start) throw new Error(`找不到当前任务正文锚点: ${rawAnchor}`);
      const title = textOf(start);
      if (!/^H[1-6]$/i.test(start.tagName)) {
        if (start.matches(`${QUESTION_BLOCK_SELECTOR}, ${GROUP_SELECTOR}`)) {
          return new _PublishTaskScope({
            documentUrl: url,
            startAnchor: rawAnchor,
            title,
            blockOnly: true
          });
        }
        throw new Error("当前任务锚点不是可识别的章节标题或题块");
      }
      const root = start.closest(".editor-content") ?? target.body;
      const rank = headingLevel(start);
      const headings = root ? [...root.querySelectorAll(HEADING_SELECTOR)] : [];
      const end = headings.find(
        (heading) => !heading.closest(GROUP_SELECTOR) && headingLevel(heading) <= rank && following(start, heading)
      );
      const endAnchor = end ? anchorOf(end) : "";
      if (end && !endAnchor) throw new Error("下一任务标题缺少定位锚点");
      return new _PublishTaskScope({
        documentUrl: url,
        startAnchor: rawAnchor,
        endAnchor,
        title
      });
    }
    captureVisible(doc) {
      return _PublishTaskScope.captureVisible(doc);
    }
    capture(doc, anchor) {
      return _PublishTaskScope.capture(doc, anchor);
    }
    /**
     * 校验 URL / 首尾锚点 / 文档顺序，返回区间内的题组；越界返回 `null`。
     */
    select(doc, groups) {
      const target = resolveDocument(doc);
      if (!target) return null;
      const currentUrl = documentUrlOf(target);
      if (this.documentUrl && currentUrl !== this.documentUrl) return null;
      const start = this.startAnchor ? findAnchor(target, this.startAnchor) : null;
      const end = this.endAnchor ? findAnchor(target, this.endAnchor) : null;
      if (this.startAnchor && !start || this.endAnchor && !end) return null;
      if (end && start && !following(start, end)) return null;
      const out = [];
      for (const group of groups) {
        const element = groupElement(group);
        if (!element || !element.isConnected) continue;
        if (!start) {
          out.push(group);
          continue;
        }
        if (this.blockOnly) {
          if (start === element || start.contains(element)) out.push(group);
          continue;
        }
        const afterStart = start === element || start.contains(element) || following(start, element);
        const beforeEnd = !end || following(element, end);
        if (afterStart && beforeEnd) out.push(group);
      }
      return out;
    }
  };

  // src/core/recordScores.ts
  var RECORD_BUTTON_SELECTOR = [
    ".record-icon.button-record",
    ".ucomp-recorder .button-record",
    ".button-record",
    ".oral-record-btn",
    ".record-btn",
    ".record-button",
    '[class*="record"][class*="btn"]'
  ].join(", ");
  var RECORD_ROW_SELECTOR = [
    ".oral-study-sentence",
    ".oral-paragraph-container",
    ".record-button-group",
    ".question-video-dub-pc .question-common-abs-reply > .item",
    ".read-aloud-item",
    ".readaloud-item",
    '[class*="readAloud"]',
    '[class*="read-aloud"]',
    ".expression-item",
    ".sentence-item",
    ".practice-item"
  ].join(", ");
  var SCORE_LABEL = /(准确度|流利度|完整度|发音|语调|accuracy|fluency|integrity|pronunciation)\s*[：:]?\s*(\d{1,3})/i;
  var SCORE_LABEL_ALL = /(准确度|流利度|完整度|发音|语调|accuracy|fluency|integrity|pronunciation)\s*[：:]?\s*\d{1,3}/gi;
  var RECORD_CONTROL_TEXT = /\b\d{1,2}\s*[:：]\s*\d{2}\b|点击按钮|点击录音|开始录音|结束录音|停止录音|正在录音|录音中|录音完成|重新录音|重录|我的录音|录音时长|按住|松开|speak now|stop recording|start recording|click (?:the )?button/gi;
  function stripRecordControlText(text) {
    return cleanText(
      String(text ?? "").replace(SCORE_LABEL_ALL, " ").replace(RECORD_CONTROL_TEXT, " ")
    );
  }
  function isRecordControlText(text) {
    const rest = stripRecordControlText(text).replace(/[\s\d.,:;!?()[\]{}'"·—\-–/\\|]+/g, "");
    return rest.length < 2;
  }
  function scoreLabelOfText(text) {
    const match = SCORE_LABEL.exec(cleanText(text));
    if (!match) return null;
    const value = Number(match[2]);
    return Number.isFinite(value) ? value : null;
  }
  function readAloudScoreOf(row) {
    if (!row) return null;
    return scoreLabelOfText(elementText(row));
  }
  function readRecordScore(row) {
    if (!row) return null;
    const layout = row.querySelector(".score_layout") ?? (row.matches(".item") ? row.querySelector(".score") : null);
    if (layout) {
      const match = /(\d{1,3})/.exec(cleanText(elementText(layout)));
      if (match) {
        const value = Number(match[1]);
        if (Number.isFinite(value) && value >= 0 && value <= 100) return value;
      }
    }
    return readAloudScoreOf(row);
  }
  function recordRowLabel(row, fallback = "") {
    const text = cleanText(elementText(row).replace(SCORE_LABEL_ALL, " "));
    return text.slice(0, 60) || fallback;
  }
  function stripRecordScoreLabels(text) {
    return cleanText(String(text ?? "").replace(SCORE_LABEL_ALL, " "));
  }
  function recordRowOf(button, expectedText = "") {
    const known = button.closest(RECORD_ROW_SELECTOR);
    if (known && !isRecordControlText(elementText(known))) return known;
    const needle = cleanText(expectedText).toLowerCase();
    let node = known ?? button.parentElement ?? button;
    let fallback = button;
    let outside = null;
    let depth = 0;
    while (node && depth < 8) {
      const count = node.querySelectorAll(RECORD_BUTTON_SELECTOR).length;
      if (count > 1) break;
      if (count === 1 && !isRecordControlText(elementText(node))) {
        const text = cleanText(elementText(node));
        if (!needle || text.toLowerCase().includes(needle)) return node;
        outside = outside ?? node;
      }
      fallback = node;
      node = node.parentElement;
      depth += 1;
    }
    return outside ?? fallback;
  }
  function recordRowsOf(root, win) {
    if (!root) return [];
    const rows = [];
    const seen = /* @__PURE__ */ new Set();
    for (const button of root.querySelectorAll(RECORD_BUTTON_SELECTOR)) {
      if (win && !isReallyVisible(button, win)) continue;
      const row = recordRowOf(button);
      if (seen.has(row)) continue;
      seen.add(row);
      rows.push(row);
    }
    return rows;
  }
  function recordGateReport(root, threshold, win) {
    const rows = recordRowsOf(root, win).map((element, index) => {
      const score = readRecordScore(element);
      return {
        index: index + 1,
        element,
        label: recordRowLabel(element, `第 ${index + 1} 条`),
        score,
        passed: score !== null && score >= threshold
      };
    });
    const failed = rows.filter((row) => row.score !== null && row.score < threshold);
    const unknown = rows.filter((row) => row.score === null);
    const passed = rows.filter((row) => row.passed);
    const summary = rows.length ? `共 ${rows.length} 条：达标 ${passed.length}，未达标 ${failed.length}，未评分 ${unknown.length}` : "本页没有录音条目";
    return { threshold, rows, passed, failed, unknown, allPassed: failed.length === 0, summary };
  }
  var ROW_MARK_CLASS = "unipus-record-gate-fail";
  var BADGE_CLASS = "unipus-record-gate-badge";
  var GATE_NOTICE_ID = "unipus-record-gate-notice";
  var SKIP_FLAG = "unipusRecordGateSkip";
  function ensureBadge(row, text) {
    let badge = row.querySelector(`.${BADGE_CLASS}`);
    if (!badge) {
      badge = row.ownerDocument.createElement("div");
      badge.className = BADGE_CLASS;
      badge.style.cssText = "position:absolute;top:-10px;right:8px;z-index:2147483000;background:#d93025;color:#fff;font:600 11px/1.4 system-ui,sans-serif;padding:2px 6px;border-radius:999px;box-shadow:0 2px 6px rgba(0,0,0,.25);pointer-events:none;white-space:nowrap;";
      if (!row.style.position) {
        row.style.position = "relative";
      }
      row.appendChild(badge);
    }
    badge.textContent = text;
  }
  function markRecordRow(row, message) {
    const element = row;
    if (!element.dataset.unipusGateOutline) {
      element.dataset.unipusGateOutline = element.style.outline || "none";
    }
    element.classList.add(ROW_MARK_CLASS);
    element.style.outline = "2px solid #d93025";
    element.style.outlineOffset = "2px";
    element.style.borderRadius = element.style.borderRadius || "6px";
    ensureBadge(row, message);
    try {
      element.scrollIntoView({ block: "center", behavior: "smooth" });
    } catch {
    }
  }
  function clearRecordMarks(root) {
    if (!root) return;
    for (const badge of Array.from(root.querySelectorAll(`.${BADGE_CLASS}`))) {
      badge.remove();
    }
    for (const element of Array.from(root.querySelectorAll(`.${ROW_MARK_CLASS}`))) {
      const html = element;
      html.classList.remove(ROW_MARK_CLASS);
      html.style.outline = html.dataset.unipusGateOutline ?? "";
      html.style.outlineOffset = "";
      delete html.dataset.unipusGateOutline;
    }
  }
  function noticeHtml(options) {
    const { threshold, failed, phase, round, rounds } = options;
    const list = failed.slice(0, 6).map(
      (row) => `<li style="margin:2px 0">第 ${row.index} 条 · ${row.score ?? "未评分"} 分 · ${row.label ? row.label.replace(/[<>&]/g, "") : "（无文本）"}</li>`
    ).join("");
    const more = failed.length > 6 ? `<div style="opacity:.8">…另有 ${failed.length - 6} 条</div>` : "";
    const stage = phase === "retry" ? `正在自动重录（第 ${round ?? 1}/${rounds ?? 1} 轮），重录后自动复检` : phase === "manual" ? "也可以直接手动重录，脚本会持续复检，全部达标后自动继续" : "已阻止提交：请手动重录并点「重新检测」";
    return `
    <div style="font:600 13px/1.5 system-ui,sans-serif;color:#d93025;margin-bottom:4px">
      录音评分未达标（通过线 ${threshold} 分）
    </div>
    <ul style="margin:0 0 6px 16px;padding:0;font:12px/1.5 system-ui,sans-serif;color:#333">${list}</ul>
    ${more}
    <div style="font:12px/1.5 system-ui,sans-serif;color:#555;margin-bottom:8px">${stage}</div>
    <div style="display:flex;gap:8px">
      <button data-unipus-gate="recheck" style="flex:1;cursor:pointer;border:0;border-radius:6px;background:#1a73e8;color:#fff;font:600 12px/1.6 system-ui,sans-serif;padding:4px 8px">重新检测</button>
      <button data-unipus-gate="skip" style="flex:1;cursor:pointer;border:1px solid #dadce0;border-radius:6px;background:#fff;color:#5f6368;font:600 12px/1.6 system-ui,sans-serif;padding:4px 8px">本次跳过</button>
    </div>
  `;
  }
  function showRecordGateNotice(doc, options) {
    const body = doc.body;
    if (!body) return null;
    const signature = `${options.phase}|${options.round ?? 0}|${options.threshold}|${options.failed.map((row) => `${row.index}:${row.score ?? "x"}`).join(",")}`;
    let notice = doc.getElementById(GATE_NOTICE_ID);
    if (notice && notice.dataset.signature === signature) return notice;
    if (!notice) {
      notice = doc.createElement("div");
      notice.id = GATE_NOTICE_ID;
      notice.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:2147483001;max-width:340px;background:#fff;border:1px solid #f3b7b2;border-left:4px solid #d93025;border-radius:10px;padding:10px 12px;box-shadow:0 8px 24px rgba(0,0,0,.18);";
      body.appendChild(notice);
    }
    notice.innerHTML = noticeHtml(options);
    notice.dataset.phase = options.phase;
    notice.dataset.signature = signature;
    notice.querySelector('[data-unipus-gate="skip"]')?.addEventListener("click", () => {
      doc.documentElement.dataset[SKIP_FLAG] = "1";
      notice?.remove();
    });
    notice.querySelector('[data-unipus-gate="recheck"]')?.addEventListener("click", () => {
      delete doc.documentElement.dataset[SKIP_FLAG];
      notice?.remove();
    });
    return notice;
  }
  function clearRecordGateNotice(doc) {
    doc.getElementById(GATE_NOTICE_ID)?.remove();
  }
  function recordGateSkipped(doc) {
    return doc.documentElement.dataset[SKIP_FLAG] === "1";
  }
  function resetRecordGateSkip(doc) {
    delete doc.documentElement.dataset[SKIP_FLAG];
  }
  function describeFailedRows(rows) {
    return rows.slice(0, 5).map((row) => `第 ${row.index} 条 ${row.score ?? "未评分"} 分`).join("，");
  }

  // src/core/rolePlayDom.ts
  var ROLE_ONLY = /^[A-Z]$/;
  var ROLE_LINE = /^([A-Z])\s*[.、:：)]?\s*([A-Za-z][\s\S]{3,})$/;
  var MAX_LINE_TEXT = 400;
  var ROLE_CHOICE_SELECTORS = [
    ".role-list label",
    ".role-list li",
    '.role-list [class*="item"]',
    '[class*="role-list"] label',
    '[class*="role-list"] li',
    '[class*="role-list"] [class*="item"]',
    '[class*="roles"] [class*="item"]',
    '[class*="role"] [class*="avatar"]',
    '[class*="role"] [class*="item"]'
  ];
  var ROLE_LINE_SELECTORS = [
    ".list-item-review",
    ".role-reply li",
    ".role-play-quiz li",
    '[class*="list-item"]',
    '[class*="sentence-item"]',
    '[class*="dialogue"] [class*="item"]'
  ];
  function rolePlayRootOf(scope) {
    if (!scope || typeof scope.querySelector !== "function") return null;
    const wrapper = scope.querySelector(".role-play-wrapper");
    if (wrapper) return wrapper;
    if (!isRolePlayPage(scope)) return null;
    let best = null;
    for (const container of Array.from(scope.querySelectorAll(".layoutBody-container"))) {
      if (!isRolePlayPage(container)) continue;
      if (!best || best.contains(container)) best = container;
    }
    if (best) return best;
    return scope.closest(".layoutBody-container") ?? scope;
  }
  function isRolePlayPage(scope) {
    if (!scope) return false;
    const text = cleanText(elementText(scope));
    return /choose a role|select a role|start role-?play/i.test(text);
  }
  function clickableOf(element) {
    let node = element;
    for (let depth = 0; node && depth < 4; depth += 1) {
      if (node.matches?.('button, label, a, li, [role="button"], [role="radio"]') || node.onclick) {
        return node;
      }
      node = node.parentElement;
    }
    return element;
  }
  function roleLabelOf(element) {
    const own = cleanText(elementText(element));
    if (ROLE_ONLY.test(own)) return own;
    for (const node of element.querySelectorAll("label, span, b, strong, em")) {
      const text = cleanText(elementText(node));
      if (ROLE_ONLY.test(text)) return text;
    }
    for (const input of element.querySelectorAll('input[type="radio"], input[type="checkbox"]')) {
      const value = cleanText(String(input.getAttribute("value") ?? input.getAttribute("data-value") ?? ""));
      if (ROLE_ONLY.test(value)) return value;
      const sibling = input.nextElementSibling ?? input.previousElementSibling;
      const siblingText = cleanText(sibling ? elementText(sibling) : "");
      if (ROLE_ONLY.test(siblingText)) return siblingText;
    }
    return null;
  }
  function sizeOf(element) {
    const rect = element.getBoundingClientRect?.();
    if (!rect) return { width: 0, height: 0 };
    return { width: Math.abs(rect.width), height: Math.abs(rect.height) };
  }
  function usable(element, win) {
    if (win && !isReallyVisible(element, win)) return false;
    const { width, height } = sizeOf(element);
    if (width === 0 && height === 0) return true;
    return width >= 12 && height >= 12 && width <= 320 && height <= 320;
  }
  function roleChoicesOf(root, win) {
    const choices = [];
    const seen = /* @__PURE__ */ new Set();
    const push = (role, target) => {
      if (seen.has(target)) return;
      seen.add(target);
      choices.push({ role: role.toUpperCase(), element: target });
    };
    for (const selector of ROLE_CHOICE_SELECTORS) {
      for (const node of Array.from(root.querySelectorAll(selector))) {
        if (!usable(node, win)) continue;
        const role = roleLabelOf(node);
        if (role) push(role, clickableOf(node));
      }
      if (choices.length >= 2) return choices;
    }
    const perRole = /* @__PURE__ */ new Map();
    for (const node of Array.from(root.querySelectorAll("div, span, button, label, li, a, p"))) {
      const text = cleanText(elementText(node));
      if (!ROLE_ONLY.test(text)) continue;
      if (!usable(node, win)) continue;
      const target = clickableOf(node);
      if (!perRole.has(text)) perRole.set(text, target);
    }
    for (const [role, target] of perRole) {
      if (!seen.has(target)) push(role, target);
    }
    return choices;
  }
  function selectedRoleOf(root) {
    for (const input of Array.from(
      root.querySelectorAll('input[type="radio"]:checked, input[type="checkbox"]:checked')
    )) {
      const value = cleanText(String(input.getAttribute("value") ?? ""));
      if (ROLE_ONLY.test(value)) return value;
      const label = input.closest("label") ?? input.parentElement;
      const text = cleanText(label ? elementText(label) : "");
      const match = /(?:^|\s)([A-Z])(?:\s|$)/.exec(text);
      if (match) return match[1];
    }
    for (const node of Array.from(
      root.querySelectorAll(
        '.active, .selected, .is-active, .is-selected, [aria-checked="true"], [aria-selected="true"]'
      )
    )) {
      const text = cleanText(elementText(node));
      if (ROLE_ONLY.test(text)) return text;
    }
    const pageText = cleanText(elementText(root));
    const hint = /choose a role\s*[.：:]\s*([A-Z])\b/i.exec(pageText);
    if (hint) return hint[1].toUpperCase();
    const legacy = root.querySelector(".role-list label, .role-list .label");
    if (legacy) {
      const match = /^([A-Z])(?:[.、:：]|\s)/.exec(cleanText(elementText(legacy)));
      if (match) return match[1];
    }
    return null;
  }
  function needsRoleChoice(root, win) {
    if (selectedRoleOf(root)) return false;
    if (!/choose a role/i.test(cleanText(elementText(root)))) return false;
    return roleChoicesOf(root, win).length > 0;
  }
  function chooseRole(root, prefer, win) {
    const wanted = String(prefer ?? "A").trim().toUpperCase() || "A";
    const choices = roleChoicesOf(root, win);
    if (!choices.length) return null;
    const selected = selectedRoleOf(root);
    if (selected) {
      return choices.find((choice) => choice.role === selected) ?? { role: selected, element: choices[0].element };
    }
    const target = choices.find((choice) => choice.role === wanted) ?? choices[0];
    if (!(safeClick(target.element, win) || jsMouseClick(target.element, win))) {
      safeClick(target.element.querySelector("div, span, img") ?? target.element, win) || jsMouseClick(target.element, win);
    }
    return target;
  }
  function rolePlayLinesOf(root, win) {
    const lines = [];
    const seen = /* @__PURE__ */ new Set();
    const collect = (selector, skipRoleList = false) => {
      for (const node of Array.from(root.querySelectorAll(selector))) {
        if (skipRoleList && node.closest('.role-list, [class*="role-list"]')) continue;
        if (win && !isReallyVisible(node, win)) continue;
        const raw = cleanText(elementText(node));
        if (!raw || raw.length > MAX_LINE_TEXT) continue;
        const match = ROLE_LINE.exec(raw);
        if (!match) continue;
        const text = cleanText(match[2]);
        if (text.length < 4) continue;
        const key = `${match[1]}|${text}`;
        if (seen.has(key)) continue;
        seen.add(key);
        lines.push({ role: match[1], text, element: node });
      }
    };
    for (const selector of ROLE_LINE_SELECTORS) collect(selector);
    if (!lines.length) {
      collect("li", true);
      if (!lines.length) collect("div", true);
    }
    return lines;
  }
  function rolePlayTargetsOf(root, role, win) {
    const lines = rolePlayLinesOf(root, win);
    if (!role) return lines;
    const wanted = role.trim().toUpperCase();
    const mine = lines.filter((line) => line.role === wanted);
    return mine.length ? mine : lines;
  }
  function rolePlayRecordEntryOf(root, win) {
    for (const node of Array.from(root.querySelectorAll(".role-reply .record-seat, .record-seat"))) {
      if (!win || isReallyVisible(node, win)) return node;
    }
    for (const node of Array.from(root.querySelectorAll(RECORD_BUTTON_SELECTOR))) {
      if (!win || isReallyVisible(node, win)) return node;
    }
    for (const node of Array.from(root.querySelectorAll('button, [role="button"], [class*="icon"], [class*="btn"]'))) {
      if (win && !isReallyVisible(node, win)) continue;
      const hint = `${node.getAttribute("aria-label") ?? ""} ${node.getAttribute("title") ?? ""} ${node.className ?? ""}`;
      if (/record|mic|voice|speak/i.test(hint)) return node;
    }
    for (const node of Array.from(root.querySelectorAll("div, p, li, span"))) {
      const text = cleanText(elementText(node));
      if (text.length > 60 || !/start role-?play/i.test(text)) continue;
      const row = node.parentElement ?? node;
      const candidates = Array.from(
        row.querySelectorAll('button, [role="button"], [class*="icon"], [class*="btn"]')
      );
      const last = candidates[candidates.length - 1];
      if (last) return last;
    }
    return null;
  }

  // src/solvers/v2Parser.ts
  var SELECTED_EXCLUDE = /* @__PURE__ */ new Set([
    "unselected",
    "deselected",
    "not_selected",
    "non_selected",
    "inactive",
    "unchecked",
    "selectable",
    "noselect"
  ]);
  var CONTROL_WORDS = /* @__PURE__ */ new Set([
    "ant",
    "el",
    "mui",
    "rc",
    "scoop",
    "dropdown",
    "wrapper",
    "selector",
    "menu",
    "trigger",
    "box",
    "input",
    "control",
    "container",
    "list"
  ]);
  function cssTokens(className) {
    return String(className ?? "").split(/\s+/).map((token) => token.trim().toLowerCase()).filter(Boolean);
  }
  function isSelectedCssClasses(className, opts = {}) {
    for (const token of cssTokens(className)) {
      if (SELECTED_EXCLUDE.has(token) || SELECTED_EXCLUDE.has(token.replace(/-/g, "_"))) continue;
      const parts = token.split(/[-_]+/).filter(Boolean);
      if (!parts.length) continue;
      if (parts.length === 1) {
        const word = parts[0];
        if (word === "selected" || word === "checked" || word === "is-checked") return true;
        if (word === "is-selected") return true;
        if (opts.includeActive && word === "active") return true;
        if (opts.includeSeleToken && word === "sele") return true;
        if (opts.includeSelectToken && word === "select") return true;
        continue;
      }
      if (parts.includes("selected") || parts.includes("checked")) return true;
      if (opts.includeActive && parts.includes("active")) return true;
      if (opts.includeSeleToken && parts.includes("sele")) return true;
      if (opts.includeSelectToken && parts[parts.length - 1] === "select") {
        if (!parts.some((part) => CONTROL_WORDS.has(part))) return true;
      }
    }
    return false;
  }
  function classOf(element) {
    return element?.getAttribute("class") ?? "";
  }
  function matchesAny(element, selector) {
    try {
      return element.matches(selector);
    } catch {
      return false;
    }
  }
  function queryAll(root, selector, win) {
    try {
      return [...root.querySelectorAll(selector)].filter(
        (element) => isReallyVisible(element, win)
      );
    } catch {
      return [];
    }
  }
  function queryAllRaw(root, selector) {
    try {
      return [...root.querySelectorAll(selector)];
    } catch {
      return [];
    }
  }
  function first(root, selectors) {
    for (const selector of selectors) {
      try {
        const hit = root.querySelector(selector);
        if (hit) return hit;
      } catch {
      }
    }
    return null;
  }
  function attr(element, name) {
    return String(element?.getAttribute(name) ?? "").trim();
  }
  function textOf2(element) {
    if (!element) return "";
    return cleanText(elementText(element) || element.textContent || "");
  }
  function linesOf(element) {
    if (!element) return [];
    const raw = element.innerText;
    const text = typeof raw === "string" ? raw : element.textContent ?? "";
    return text.split(/\r?\n/).map((line) => cleanText(line)).filter(Boolean);
  }
  function audioUrlOf(root) {
    if (!root) return "";
    const seen = /* @__PURE__ */ new Set();
    const usable2 = [];
    for (const node of queryAllRaw(root, "audio[src], audio[data-src], source[src]")) {
      if (seen.has(node)) continue;
      seen.add(node);
      if (node.closest(".audio-replay")) continue;
      const src = attr(node, "src") || attr(node, "data-src") || attr(node, "title");
      if (!/^(https?:|data:)/i.test(src)) continue;
      usable2.push({ element: node, src });
    }
    const origin = usable2.find((item) => Boolean(item.element.closest(".question-audio")));
    if (origin) return origin.src;
    if (usable2.length) return usable2[0].src;
    const originNode = root.querySelector(".question-audio.audio-origin[title]");
    const title = attr(originNode, "title");
    if (/^(https?:|data:)/i.test(title)) return title;
    return "";
  }
  function looksLikeExpressionText(raw) {
    const value = cleanText(raw);
    if (!value || value.length > 240) return false;
    if (!/[A-Za-z]{2}/.test(value)) return false;
    if (scoreLabelOfText(value) !== null) return false;
    const cjk = (value.match(/[\u4e00-\u9fff]/g) ?? []).length;
    return cjk / value.length < 0.5;
  }
  function expressionTextOf(row) {
    const candidates = [];
    for (const node of queryAllRaw(
      row,
      '.component-htmlview, .word, .expression, [class*="expression"], [class*="sentence"], p'
    )) {
      candidates.push(textOf2(node));
    }
    candidates.push(...linesOf(row));
    candidates.push(textOf2(row));
    for (const candidate of candidates) {
      if (!looksLikeExpressionText(candidate)) continue;
      return stripRecordScoreLabels(candidate);
    }
    return "";
  }
  function isOpenSpeakingRow(row) {
    if (matchesAny(
      row,
      '.p-oral-personal-state, .oral-personal-state-wrapper, .oral-personal-state-sentence-container, [class*="personal-state"]'
    )) {
      return true;
    }
    const text = stripRecordControlText(elementText(row));
    if (!text) return false;
    if (/\?\s*$/.test(text)) return true;
    return text.length > 240;
  }
  function recordRowTextOf(row) {
    const direct = stripRecordControlText(textOf2(row));
    return direct.slice(0, 300);
  }
  var WORD_COUNTER_PATTERN = /\b\d{1,5}\s*\/\s*\d{1,5}\b/g;
  function stripQuestionNumbering(text) {
    const clean = cleanText(text);
    const stripped = cleanText(clean.replace(/^\d+[\s.、)）\]]+/, ""));
    return stripped || clean;
  }
  function stripLetter(text) {
    return cleanText(text).replace(/^[A-Za-z][.、)\]:：]\s*/, "").trim();
  }
  function optionLetterOf(option, index) {
    const label = first(option, [
      ".caption",
      ".option-label",
      ".choice-label",
      'span[class*="index"]',
      '[class*="optionIndex"]',
      ".MultipleChoice--checkbox-opt-2F4xY"
    ]);
    const raw = textOf2(label).replace(/[.、)\]]/g, "").trim();
    if (/^[A-Za-z]$/.test(raw)) return raw.toUpperCase();
    const explicit = attr(option, "data-option-value") || attr(option, "data-letter");
    if (/^[A-Za-z]$/.test(explicit)) return explicit.toUpperCase();
    return String.fromCharCode(65 + index);
  }
  function optionTextOf(option, letter) {
    const body = first(option, [
      ".component-htmlview.content",
      'div.html-view[class*="content"]',
      ".html-view",
      ".content",
      ".option-content",
      ".choice-text",
      "p"
    ]);
    const text = textOf2(body ?? option);
    if (!text) return "";
    const prefix = body ? new RegExp(`^${letter}\\s*[.、)\\]:：]\\s*`, "i") : new RegExp(`^${letter}\\s*[.、)\\]:：]?\\s*`, "i");
    return cleanText(text.replace(prefix, ""));
  }
  function optionSelected(option) {
    const own = classOf(option);
    if (isSelectedCssClasses(own)) return true;
    if (attr(option, "aria-checked") === "true" || attr(option, "aria-selected") === "true") {
      return true;
    }
    if (option.closest('[aria-checked="true"], [aria-selected="true"]')) return true;
    const checked = option.querySelector('input:checked, [aria-checked="true"]');
    if (checked) return true;
    for (const descendant of queryAllRaw(
      option,
      '[class*="selected"], [class*="checked"], [class*="active"]'
    )) {
      if (isSelectedCssClasses(classOf(descendant))) return true;
    }
    return false;
  }
  var CHOICE_OPTION_SELECTOR = '.option.isNotReview, div.option, .option-wrap .option, .question-common-abs-choice .option, .answer_option, .MultipleChoice--checkbox-item-34A_-, ul[class*="single-choice"] li label, [data-option-value]';
  function extractOptions(root, win) {
    const raw = queryAllRaw(root, CHOICE_OPTION_SELECTOR);
    const seen = /* @__PURE__ */ new Set();
    const options = [];
    for (const element of raw) {
      if (seen.has(element)) continue;
      if (raw.some((other) => other !== element && element.contains(other))) continue;
      seen.add(element);
      if (!isReallyVisible(element, win)) continue;
      const letter = optionLetterOf(element, options.length);
      const text = optionTextOf(element, letter);
      if (!text && !letter) continue;
      element.__letter = letter;
      options.push({
        letter,
        text,
        element,
        is_selected: optionSelected(element)
      });
    }
    return options;
  }
  function containerText(root, limit = 6e3) {
    return textOf2(root).slice(0, limit);
  }
  var LETTER_HEAD_RE = /^([A-Ha-h])\s*[.、)）:：]?\s+([\s\S]+)$/;
  function extractLetteredOptions(root, win) {
    const candidates = [];
    const push = (letter, element, text) => {
      const body = cleanText(text);
      if (!body) return;
      candidates.push({ letter: letter.toUpperCase(), element, text: body });
    };
    for (const element of queryAllRaw(root, "div, li, label, tr, a, button")) {
      const text = textOf2(element);
      if (!text || text.length > 400) continue;
      if (!isReallyVisible(element, win)) continue;
      const head = LETTER_HEAD_RE.exec(text);
      if (head) {
        push(head[1], element, text.replace(LETTER_HEAD_RE, "$2"));
        continue;
      }
      const badge = element.firstElementChild;
      if (!badge) continue;
      const badgeText = textOf2(badge);
      if (!/^[A-Ha-h]$/.test(badgeText)) continue;
      push(badgeText, element, text.slice(1));
    }
    if (candidates.length < 3) return [];
    const innermost = candidates.filter(
      (item) => !candidates.some(
        (other) => other !== item && other.letter === item.letter && item.element.contains(other.element)
      )
    );
    const byLetter = /* @__PURE__ */ new Map();
    for (const item of innermost) {
      const prev = byLetter.get(item.letter);
      if (!prev || item.text.length > prev.text.length) {
        byLetter.set(item.letter, { element: item.element, text: item.text });
      }
    }
    const letters = [...byLetter.keys()].sort();
    if (letters.length < 3) return [];
    for (let index = 0; index < letters.length; index += 1) {
      if (letters[index] !== String.fromCharCode(65 + index)) return [];
    }
    return letters.map((letter) => {
      const item = byLetter.get(letter);
      const text = cleanText(item.text);
      item.element.__letter = letter;
      return {
        letter,
        text,
        element: item.element,
        is_selected: optionSelected(item.element)
      };
    });
  }
  function hasCjk(text) {
    return /[\u4e00-\u9fa5]/.test(text);
  }
  function directionTextOf(doc) {
    return extractDirectionsFromPage(doc);
  }
  var LISTENING_KEYWORDS = [
    "listen",
    "audio",
    "hear",
    "conversation",
    "passage",
    "news"
  ];
  var VIDEO_KEYWORDS = ["watch", "video", "clip"];
  var LISTENING_FILL_KEYWORDS = [...LISTENING_KEYWORDS, "talk", "watch", "video", "clip", "view"];
  function includesAny(text, keywords) {
    const lower = String(text ?? "").toLowerCase();
    return keywords.some((keyword) => lower.includes(keyword));
  }
  function isMultipleChoice(container, directions, title) {
    const cls = classOf(container).toLowerCase();
    if (cls.includes("multiplechoice") || cls.includes("multiple-choice")) return true;
    if (container.querySelector(
      'input[type="checkbox"], [role="checkbox"], .multipleChoice, [class*="MultipleChoice"], [class*="multiple-choice"]'
    )) {
      return true;
    }
    const titles = [...container.querySelectorAll(".ques-title")].map((node) => textOf2(node));
    const instructions = [directions, title, ...titles].filter(Boolean).join(" ");
    if (/多选/.test(instructions)) return true;
    if (/choose (?:the )?true statements|which statements are true/i.test(instructions)) return true;
    if (/(?:choose|select|check|tick|mark)\s+(?:all|two|three|four|five|six|seven|eight|nine|ten|[2-9]|multiple|more than one)\b/i.test(
      instructions
    )) {
      return true;
    }
    if (/\bwhich of the following (?:are|were)\b/i.test(instructions)) return true;
    if (/\b(?:are|were)\s+mentioned\b/i.test(instructions)) return true;
    if (/\ball (?:that apply|of the following|the (?:aspects|statements|items|topics))\b/i.test(instructions)) {
      return true;
    }
    if (/\bcheck (?:the )?(?:aspects|statements|items|topics|points)\b/i.test(instructions)) return true;
    return false;
  }
  function isListeningDirection(text) {
    return includesAny(text, LISTENING_KEYWORDS);
  }
  function isVideoDirection(text) {
    return includesAny(text, VIDEO_KEYWORDS);
  }
  function isChoiceDirection(text) {
    return /\b(?:choose|answer|decide|best answer|true or false|statements)\b/i.test(text);
  }
  function extractDirectionsFromPage(doc) {
    const tiers = [
      ".layout-direction-container .component-htmlview",
      ".layout-direction-container",
      ".abs-direction .content",
      ".abs-direction",
      ".direction-container"
    ];
    for (const selector of tiers) {
      const hits = queryAllRaw(doc, selector);
      const texts = hits.map((hit) => textOf2(hit)).filter(Boolean);
      if (texts.length) return cleanText(texts.join(" "));
    }
    return "";
  }
  function extractReadingPassages(doc) {
    const selectors = [
      ".layout-material-container .component-htmlview",
      ".layout-material-container p",
      ".material-container .component-htmlview",
      ".question-common-abs-scoop .component-htmlview",
      ".has-material .component-htmlview"
    ];
    const seen = /* @__PURE__ */ new Set();
    const parts = [];
    for (const selector of selectors) {
      for (const node of queryAllRaw(doc, selector)) {
        if (seen.has(node)) continue;
        seen.add(node);
        if (node.closest(".question-common-abs-reply, .layout-reply-container")) continue;
        const text = textOf2(node);
        if (text.length >= 20) parts.push(text);
      }
      if (parts.length) break;
    }
    return cleanText(parts.join("\n")).slice(0, 12e3);
  }
  function decodeAudioName(src) {
    try {
      const url = new URL(src, "https://ucontent.unipus.cn/");
      const name = url.searchParams.get("name");
      if (name) {
        return decodeURIComponent(name).replace(/\.(wav|mp3|m4a|ogg|flac)$/i, "").replace(/[_+]+/g, " ").trim();
      }
    } catch {
    }
    const match = /(?:^|[?&])name=([^&#]+)/i.exec(src);
    if (match) {
      try {
        return decodeURIComponent(match[1]).replace(/\.(wav|mp3|m4a|ogg|flac)$/i, "").replace(/[_+]+/g, " ").trim();
      } catch {
        return match[1];
      }
    }
    return "";
  }
  function extractVocabPairsFromPage(doc) {
    const pairs = [];
    const seen = /* @__PURE__ */ new Set();
    const rows = queryAllRaw(
      doc,
      ".vocabulary-list li, .vocabulary-item, .vocabulary-row, .record-button-wrap, .vocabulary-wrapper .swiper-slide"
    );
    for (const row of rows) {
      const audio = audioUrlOf(row);
      let english = decodeAudioName(audio);
      const lines = linesOf(row);
      if (!english) {
        english = lines.find((line) => /[A-Za-z]{2}/.test(line) && !hasCjk(line) && line.length <= 80) ?? "";
      }
      const chinese = lines.find((line) => hasCjk(line) && line.length <= 60) ?? textOf2(row.querySelector(".explanations, .explanation, .chinese, .meaning"));
      const cleanedEnglish = cleanText(english).replace(/\.(wav|mp3|m4a|ogg|flac)$/i, "").trim();
      const cleanedChinese = cleanText(chinese).slice(0, 60);
      if (!cleanedEnglish || !cleanedChinese) continue;
      const key = `${cleanedEnglish}\0${cleanedChinese}`;
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push([cleanedEnglish, cleanedChinese]);
    }
    return pairs;
  }
  function extractLeadingText(inp, container) {
    if (!inp) return { leading: "", hint: "", trailing: "" };
    const anchor = inp.closest(".fe-scoop") ?? inp;
    const BLOCK_TAGS2 = /^(?:P|DIV|TD|TH|LI|TR|TABLE|SECTION)$/;
    const before = [];
    let previous = anchor.previousSibling;
    for (let guard = 0; guard < 12 && previous; guard += 1) {
      if (previous.nodeType === 1) {
        const element = previous;
        if (element.querySelector?.(".fe-scoop")) break;
      }
      before.unshift(previous.textContent ?? "");
      if (previous.nodeType === 1 && BLOCK_TAGS2.test(previous.tagName)) break;
      previous = previous.previousSibling;
    }
    const after = [];
    let next = anchor.nextSibling;
    for (let guard = 0; guard < 8 && next; guard += 1) {
      if (next.nodeType === 1) {
        const element = next;
        if (element.querySelector?.(".fe-scoop")) break;
      }
      after.push(next.textContent ?? "");
      if (next.nodeType === 1 && BLOCK_TAGS2.test(next.tagName)) break;
      next = next.nextSibling;
    }
    const rawBefore = before.join("");
    let leadingRaw = cleanText(rawBefore);
    let leading = leadingRaw;
    let hint = "";
    const tail = /([A-Za-z]{1,4})$/.exec(leadingRaw);
    if (tail && !/\s$/.test(rawBefore) && !hasCjk(tail[1])) {
      hint = tail[1];
      leading = leadingRaw.slice(0, leadingRaw.length - hint.length).trimEnd();
    }
    leading = leading.slice(-180);
    return {
      leading,
      hint,
      trailing: cleanText(after.join("")).slice(0, 90)
    };
  }
  function cleanMatchingStatement(segment) {
    let text = cleanText(segment);
    if (!text) return "";
    text = text.replace(/^(?:[A-H]\s*){2,}/, "").trim();
    const parts = text.split(/(?=(?<!\d)\d{1,2}\s*[.、)）]\s*)/).map((part) => cleanText(part)).filter(Boolean);
    if (parts.length) text = parts[parts.length - 1];
    text = text.replace(/^\d{1,2}\s*[.、)）]\s*/, "").trim();
    return text.slice(-200);
  }
  var CLOZE_DROPDOWN_PLACEHOLDER = "点击选择";
  function dedupeStrings(values) {
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const value of values) {
      const text = cleanText(value);
      if (!text || text === CLOZE_DROPDOWN_PLACEHOLDER || seen.has(text)) continue;
      seen.add(text);
      out.push(text);
    }
    return out;
  }
  function clozeMaterial(container) {
    try {
      const clone = container.cloneNode(true);
      const doc = container.ownerDocument;
      const NodeFilterCtor = doc.defaultView?.NodeFilter ?? (typeof NodeFilter !== "undefined" ? NodeFilter : null);
      if (NodeFilterCtor) {
        const walker = doc.createTreeWalker(clone, NodeFilterCtor.SHOW_TEXT);
        let node = walker.nextNode();
        while (node) {
          if ((node.nodeValue ?? "").trim() === CLOZE_DROPDOWN_PLACEHOLDER) {
            node.nodeValue = " ____ ";
          }
          node = walker.nextNode();
        }
      } else {
        clone.textContent = (clone.textContent ?? "").split(CLOZE_DROPDOWN_PLACEHOLDER).join(" ____ ");
      }
      return cleanText(clone.textContent ?? "");
    } catch {
      return "";
    }
  }
  function replaceTriggerWithBlank(root, trigger) {
    try {
      const clone = root.cloneNode(true);
      const label = textOf2(trigger);
      const doc = root.ownerDocument;
      const NodeFilterCtor = doc.defaultView?.NodeFilter ?? (typeof NodeFilter !== "undefined" ? NodeFilter : null);
      if (NodeFilterCtor) {
        const walker = doc.createTreeWalker(clone, NodeFilterCtor.SHOW_TEXT);
        let node = walker.nextNode();
        while (node) {
          const value = cleanText(node.nodeValue);
          if (value === CLOZE_DROPDOWN_PLACEHOLDER || label && value === label) {
            node.nodeValue = " ____ ";
            break;
          }
          node = walker.nextNode();
        }
      }
      return cleanText(clone.textContent ?? "");
    } catch {
      return "";
    }
  }
  function peekDropdownOptions(trigger, win) {
    if (!trigger) return [];
    const doc = trigger.ownerDocument;
    const read = () => dedupeStrings(
      queryAll(
        doc,
        '.ant-select-item-option, .ant-dropdown-menu-item, [role="option"], li[class*="option"]',
        win
      ).map((node) => textOf2(node))
    );
    try {
      const existing = read();
      if (existing.length) return existing;
      if (!safeClick(trigger, win)) jsMouseClick(trigger, win);
      const options = read();
      try {
        const view = doc.defaultView;
        const KeyboardEventCtor = view?.KeyboardEvent ?? KeyboardEvent;
        if (typeof KeyboardEventCtor === "function") {
          trigger.dispatchEvent(
            new KeyboardEventCtor("keydown", {
              key: "Escape",
              code: "Escape",
              bubbles: true
            })
          );
        }
      } catch {
      }
      return options;
    } catch {
      return [];
    }
  }
  function loggerOf(log, logger) {
    if (log) return log;
    if (typeof logger === "function") return logger;
    if (logger && typeof logger.log === "function") return (message) => logger.log(message);
    return () => void 0;
  }
  var FILL_INPUT_FAMILIES = [
    "input.fill-blank--bc-input-DelG1",
    '.fe-scoop input:not([type="hidden"])',
    ".comp-abs-input input",
    ".blankinput",
    'input[type="text"]',
    "input:not([type])"
  ];
  var FILL_INPUT_SELECTOR = FILL_INPUT_FAMILIES.join(", ");
  var GENERIC_TEXT_INPUT_SELECTOR = 'input[type="text"], input:not([type])';
  var ANSWER_WIDGET_HINT_SELECTOR = [
    ".fe-scoop input",
    ".comp-abs-input input",
    ".scoop-input-wrapper input",
    ".question-common-abs-choice .option",
    ".option-wrapper .option",
    ".banked-options .option",
    "[data-option-value]",
    'input[type="radio"]',
    'input[type="checkbox"]',
    "textarea",
    'input[type="text"]',
    "input:not([type])"
  ].join(", ");
  function hasAnswerWidgets(root, win) {
    let nodes = [];
    try {
      nodes = [...root.querySelectorAll(ANSWER_WIDGET_HINT_SELECTOR)];
    } catch {
      return false;
    }
    return nodes.some(
      (element) => isReallyVisible(element, win) && !element.closest(".popupBox, .questionReplyBox, .video-popup")
    );
  }
  var FILL_TEXTAREA_SELECTOR = [
    "textarea.question-textarea-content",
    "textarea.question-inputbox-input",
    "textarea.scoopFill_textarea",
    "textarea"
  ].join(", ");
  var VIDEO_CONTROL_SELECTOR = [
    "textarea",
    'input:not([type="hidden"])',
    ".fe-scoop",
    ".question-common-abs-choice",
    ".option",
    ".option-wrap",
    ".ant-radio-wrapper",
    ".ant-checkbox-wrapper",
    ".oral-paragraph-container",
    ".oral-study-sentence",
    ".question-common-abs-fill",
    ".question-common-abs-dropdown",
    ".banked-options",
    ".option-wrapper"
  ].join(", ");
  var AUDIO_ONLY_ACK_SELECTOR = [
    "video",
    "textarea",
    'input:not([type="hidden"])',
    ".fe-scoop",
    ".question-common-abs-choice",
    ".option",
    ".option-wrap",
    ".ant-radio-wrapper",
    ".ant-checkbox-wrapper",
    ".oral-paragraph-container",
    ".oral-study-sentence"
  ].join(", ");
  var INTERACTIVE_SELECTOR = [
    'input:not([type="hidden"])',
    "textarea",
    "select",
    '[contenteditable="true"]',
    '[role="combobox"]',
    '[role="textbox"]',
    '[role="radio"]',
    '[role="checkbox"]'
  ].join(", ");
  var ANSWER_WIDGET_SELECTORS = [
    ".question-common-abs-choice",
    ".option-wrapper .option",
    ".option-wrap",
    ".banked-options",
    ".fe-scoop",
    ".question-common-abs-scoop",
    ".comp-abs-input input",
    ".question-inputbox",
    ".question-common-abs-reply",
    ".question-common-abs-textmatch .input-wrapper",
    ".record-icon.button-record",
    ".button-record",
    ".blank-item",
    '[class*="cloze"]',
    '[class*="fill-blank"]',
    'input[type="text"]',
    'input[type="radio"]',
    'input[type="checkbox"]',
    "textarea",
    "select",
    '[contenteditable="true"]'
  ];
  var LOADING_INDICATOR_SELECTOR = '.ant-spin-spinning, [aria-busy="true"], #root-loading';
  var DISPLAY_CONTAINER_SELECTOR = ".layoutBody-container, .layout-container, .question-common-course-page, .component-htmlview";
  function isInteractionVisible(element, win) {
    if (!isReallyVisible(element, win)) return false;
    if (element.closest(".popupBox, .questionReplyBox, .video-popup")) return false;
    return true;
  }
  function sortInputs(inputs) {
    const scoopIndex = (element) => {
      const raw = element?.getAttribute("data-scoop-index");
      const text = raw === null || raw === void 0 ? "" : String(raw).trim();
      if (!text) return Number.NaN;
      const value = Number(text);
      return Number.isFinite(value) ? value : Number.NaN;
    };
    return [...inputs].sort((left, right) => {
      const leftScoop = left.closest("[data-scoop-index]");
      const rightScoop = right.closest("[data-scoop-index]");
      const leftIndex = scoopIndex(leftScoop);
      const rightIndex = scoopIndex(rightScoop);
      if (Number.isFinite(leftIndex) && Number.isFinite(rightIndex) && leftIndex !== rightIndex) {
        return leftIndex - rightIndex;
      }
      return 0;
    });
  }
  function nextBlankBoundary(inp, block) {
    let candidates = [];
    try {
      candidates = [...block.querySelectorAll("input, .fe-scoop, [data-scoop-index]")].filter(
        (candidate) => candidate !== inp && !candidate.contains(inp) && Boolean(inp.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING)
      );
    } catch {
      return null;
    }
    if (!candidates.length) return null;
    return candidates.find(
      (candidate) => !candidates.some((other) => other !== candidate && other.contains(candidate))
    ) ?? candidates[0];
  }
  function blankContext(inp) {
    const block = inp.closest("td, p, li, div") ?? inp.parentElement;
    if (!block) return { left: "", right: "", sentence: "" };
    const before = [];
    const after = [];
    const boundary = nextBlankBoundary(inp, block);
    const doc = block.ownerDocument;
    const NodeFilterCtor = doc.defaultView?.NodeFilter ?? (typeof NodeFilter !== "undefined" ? NodeFilter : null);
    if (NodeFilterCtor) {
      try {
        const walker = doc.createTreeWalker(block, NodeFilterCtor.SHOW_TEXT);
        let node = walker.nextNode();
        while (node) {
          const text = node.nodeValue ?? "";
          if (text.trim()) {
            let position = 0;
            try {
              position = inp.compareDocumentPosition(node);
            } catch {
              position = 0;
            }
            if (position & Node.DOCUMENT_POSITION_PRECEDING) {
              before.push(text);
            } else {
              if (boundary) {
                let reached = false;
                try {
                  reached = boundary === node || boundary.contains(node) || Boolean(
                    boundary.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING
                  );
                } catch {
                  reached = false;
                }
                if (reached) break;
              }
              after.push(text);
            }
          }
          node = walker.nextNode();
        }
      } catch {
      }
    }
    const left = cleanText(before.join(" ")).slice(-180);
    const right = cleanText(after.join(" ")).slice(0, 90);
    const sentence = cleanText(`${textOf2(block).replace(/_{2,}/g, " ____ ")}`);
    return { left, right, sentence };
  }
  function rowLabel(inp) {
    const row = inp.closest("tr");
    if (!row) return "";
    const cell = row.querySelector("td, th");
    const text = textOf2(cell);
    const sentence = textOf2(inp.closest("td, p, div"));
    if (!text || text === sentence) return "";
    return text;
  }
  var V2QuestionParser = class {
    incomplete = false;
    lastError = "";
    log;
    win;
    doc;
    signal;
    /** B-12：每个 dropdown trigger 只同步 peek 一次，避免反复点击弹层。 */
    _peekedDropdownTriggers = /* @__PURE__ */ new WeakSet();
    constructor(options = {}) {
      this.log = loggerOf(options.log, options.logger);
      this.win = options.win ?? null;
      this.doc = options.doc ?? null;
      this.signal = options.signal;
    }
    _doc(doc) {
      return doc ?? this.doc ?? resolveDocument(null, this.win);
    }
    _markIncomplete(message) {
      this.incomplete = true;
      this.lastError = message;
      this.log(`  解析不完整：${message}`);
    }
    _visible(root, selector) {
      return queryAll(root, selector, this.win);
    }
    /** §3.0 的 15 步容器发现，命中即返回该层结果。 */
    findContainers(doc) {
      const target = this._doc(doc);
      if (!target) return [];
      const containers = [];
      containers.push(
        queryAll(target, ".layoutBody-container", this.win).filter(
          (element) => Boolean(element.querySelector(".role-play-wrapper")) || isRolePlayPage(element)
        )
      );
      containers.push(queryAll(target, ".vocabulary-wrapper", this.win));
      containers.push(
        queryAll(target, ".p-oral-aloud", this.win).filter(
          (element) => element.querySelector(".p-oral-aloud-button")
        )
      );
      containers.push(queryAll(target, ".question-video-dub-pc", this.win));
      containers.push(this._findRecordContainers(target));
      containers.push(
        queryAll(target, ".layoutBody-container", this.win).filter(
          (element) => this._looksLikeSelfCheck(element)
        )
      );
      containers.push(this._findReadingQuestionContainers(target));
      containers.push(
        queryAll(target, ".question-common-abs-reply", this.win).filter(
          (element) => element.querySelector(".sequence-view, .sortable-list-wrapper")
        )
      );
      const allChoiceNodes = queryAll(
        target,
        ".question-common-abs-reply > .question-common-abs-choice",
        this.win
      );
      if (allChoiceNodes.length >= 2) {
        const parentReplies = [];
        for (const choice of allChoiceNodes) {
          const parent = choice.parentElement;
          if (parent && matchesAny(parent, ".question-common-abs-reply") && !parentReplies.includes(parent)) {
            parentReplies.push(parent);
          }
        }
        containers.push(parentReplies.length >= 2 ? parentReplies : allChoiceNodes);
      }
      const bankedTier = (selector) => queryAll(target, selector, this.win).filter(
        (element) => Boolean(element.querySelector(".option-wrapper .option, .banked-options .option")) && Boolean(element.querySelector(".fe-scoop, .comp-abs-input input"))
      );
      let tier10 = bankedTier(".layoutBody-container.has-material.has-reply");
      if (!tier10.length) tier10 = bankedTier(".layoutBody-container");
      containers.push(tier10);
      containers.push(
        queryAll(target, ".layoutBody-container, .ticket-view", this.win).filter(
          (element) => element.querySelector(".ticket-view table, .ant-table-tbody") && /got it/i.test(textOf2(element))
        )
      );
      const contentScopes = queryAll(target, ".layout-container, .layoutBody-container", this.win);
      const pageHasAnswers = contentScopes.some(
        (scope) => hasAnswerWidgets(scope, this.win) || extractLetteredOptions(scope, this.win).length >= 3
      );
      const videoTier = pageHasAnswers ? [] : queryAll(
        target,
        ".layoutBody-container, .question-video-point-read, .video-box, .video-js, .question-video-player",
        this.win
      ).filter(
        (element) => Boolean(element.querySelector("video, .video-js, .question-video-player"))
      );
      containers.push(
        videoTier.filter(
          (element) => !videoTier.some((other) => other !== element && other.contains(element))
        )
      );
      containers.push(
        queryAll(target, ".layout-container", this.win).filter(
          (element) => element.querySelector(
            '.question-inputbox, .option, .fe-scoop, textarea, input[type="text"], .scoop-select-wrapper, [role="combobox"]'
          ) !== null || this._hasClozeDropdownPlaceholder(element)
        )
      );
      const fallbackTier = queryAll(
        target,
        ".layoutBody-container, .layout-reply-container, .reply-wrap",
        this.win
      );
      containers.push(
        fallbackTier.filter(
          (element) => !fallbackTier.some((other) => other !== element && other.contains(element))
        )
      );
      containers.push(
        queryAll(target, ".question-common-abs-reply", this.win).filter(
          (element) => element.querySelector("textarea, .fe-scoop input")
        )
      );
      for (const tier of containers) {
        const unique = [];
        const seen = /* @__PURE__ */ new Set();
        for (const element of tier) {
          if (seen.has(element)) continue;
          seen.add(element);
          unique.push(element);
        }
        if (unique.length) return unique;
      }
      return [];
    }
    _findRecordContainers(doc) {
      const out = [];
      const seen = /* @__PURE__ */ new Set();
      for (const button of queryAll(doc, RECORD_BUTTON_SELECTOR, this.win)) {
        let node = button;
        let depth = 0;
        while (node && depth < 10) {
          const cls = classOf(node);
          if (/oral-study-sentence|oral-paragraph-container|record-button-group|layoutBody-container|question-video-dub-pc/.test(
            cls
          ) || cls.includes("question-")) {
            if (!seen.has(node)) {
              seen.add(node);
              out.push(node);
            }
            break;
          }
          node = node.parentElement;
          depth += 1;
        }
      }
      return this._mergeRecordRowContainers(out);
    }
    /**
     * 逐条朗读题的每一行都可能自带 `question-` 类名，按行取容器会变成「一题一行」，
     * 逐行提交既慢又容易反复覆盖成绩。当所有候选都是行级（各含 1 个录音按钮、文本很短）
     * 且同属一个 `.layoutBody-container`、按钮数与之完全对齐时，合并为整页一道题。
     */
    _mergeRecordRowContainers(candidates) {
      if (candidates.length < 2) return candidates;
      const groups = /* @__PURE__ */ new Map();
      for (const candidate of candidates) {
        const body2 = candidate.closest(".layoutBody-container");
        if (!body2 || body2 === candidate) return candidates;
        const list = groups.get(body2) ?? [];
        list.push(candidate);
        groups.set(body2, list);
      }
      if (groups.size !== 1) return candidates;
      const [body, rows] = [...groups.entries()][0];
      const rowLevel = rows.every(
        (row) => row.querySelectorAll(RECORD_BUTTON_SELECTOR).length === 1 && textOf2(row).length <= 320
      );
      const buttonCount = body.querySelectorAll(RECORD_BUTTON_SELECTOR).length;
      if (!rowLevel || buttonCount !== rows.length) return candidates;
      return [body];
    }
    _looksLikeSelfCheck(element) {
      return Boolean(element.querySelector(".ticket-view table, .ant-table-tbody")) && /got it/i.test(textOf2(element)) && Boolean(element.querySelector('.anticon-border, [aria-label="border"]'));
    }
    /** 「点击选择」文本向上 4 层找自定义 dropdown trigger（含 `div[tabindex]`）。 */
    _hasClozeDropdownPlaceholder(container) {
      for (const node of queryAllRaw(container, "span, div, p")) {
        if (!textOf2(node).includes(CLOZE_DROPDOWN_PLACEHOLDER)) continue;
        let current = node;
        let depth = 0;
        while (current && depth < 4) {
          if (matchesAny(current, '.scoop-select-wrapper, [role="combobox"], .ant-select') || current.tagName === "SELECT" || current.hasAttribute("tabindex")) {
            return true;
          }
          current = current.parentElement;
          depth += 1;
        }
      }
      return false;
    }
    _findReadingQuestionContainers(doc) {
      const directions = extractDirectionsFromPage(doc).toLowerCase();
      if (!/answer|question|according to|translate/.test(directions)) return [];
      for (const body of queryAll(
        doc,
        ".layoutBody-container.has-material.has-reply, .layoutBody-container.has-reply",
        this.win
      )) {
        if (body.querySelector(".fe-scoop")) continue;
        if (body.querySelector(".option-wrapper, .banked-options")) continue;
        const replies = [...body.querySelectorAll(".question-common-abs-reply")].filter(
          (reply) => isReallyVisible(reply, this.win) && Boolean(reply.querySelector(".question-inputbox"))
        );
        if (replies.length >= 2) return replies;
      }
      return [];
    }
    // ------------------------------------------------------------------------- //
    // 策略链
    // ------------------------------------------------------------------------- //
    _parseRolePlay(container) {
      const wrapper = rolePlayRootOf(container);
      if (!wrapper && !isRolePlayPage(container)) return null;
      const root = wrapper ?? container;
      const items = [];
      for (const line of rolePlayLinesOf(root, this.win)) {
        items.push({
          text: line.text,
          role: line.role,
          role_play: true,
          lines: [line.text]
        });
      }
      if (!items.length) {
        for (const row of queryAllRaw(
          root,
          ".role-play-quiz .list-item-review, .role-reply .list-item-review"
        )) {
          items.push({
            text: textOf2(row.querySelector(".component-htmlview")) || textOf2(row),
            lines: linesOf(row).slice(0, 4),
            url: audioUrlOf(row),
            role_play: true
          });
        }
      }
      return {
        number: 0,
        text: textOf2(container).slice(0, 900) || "角色扮演",
        q_type: "RECORD" /* RECORD */,
        element: root,
        group: root,
        record_items: items,
        // 角色扮演的台词由页面给定，绝不让 AI 另写稿（会把对方台词也念一遍）。
        needs_speech_script: false,
        blank_count: 1
      };
    }
    _parseParagraphMatching(container) {
      const inputs = this._visible(container, ".question-common-abs-textmatch .input-wrapper input.textbox");
      if (inputs.length < 2) return null;
      const statements = inputs.map((inp, index) => ({
        index,
        statement: textOf2(inp.closest(".input-wrapper")?.querySelector(".component-htmlview")) || textOf2(inp.closest(".input-wrapper"))
      }));
      const letters = [];
      const material = container.querySelector(".layout-material-container") ?? container.ownerDocument.querySelector(".layout-material-container");
      if (material) {
        for (const item of material.querySelectorAll("ol > li")) {
          const letter = String.fromCharCode(65 + letters.length);
          letters.push(letter);
          statements.push({ index: statements.length, statement: textOf2(item) });
        }
      }
      const passage = cleanText(
        [...material?.querySelectorAll(".component-htmlview > p") ?? []].map((node) => textOf2(node)).join("\n")
      );
      return {
        number: 0,
        text: cleanText(
          `${passage}
${letters.map((letter, index) => `${letter}. ${statements[inputs.length + index]?.statement ?? ""}`).join("\n")}`
        ).slice(0, 12e3),
        q_type: "PARAGRAPH_MATCH" /* PARAGRAPH_MATCH */,
        element: container,
        inputs,
        blank_count: inputs.length,
        banked_blanks: statements.slice(0, inputs.length),
        banked_options: letters,
        directions: directionTextOf(container.ownerDocument)
      };
    }
    _parseVocabularyReadAloud(container) {
      const wrapper = matchesAny(container, ".vocabulary-wrapper") ? container : container.querySelector(".vocabulary-wrapper");
      if (!wrapper) return null;
      const cards = queryAllRaw(
        wrapper,
        ".swiper-slide-active, .swiper-vocabulary-slide, .swiper-slide"
      ).filter((card) => !card.classList.contains("swiper-slide-duplicate"));
      const ratioSpans = wrapper.querySelectorAll(".progressBar .ratio span");
      const vocabIndex = ratioSpans.length >= 2 ? Number.parseInt(textOf2(ratioSpans[0]), 10) || 0 : 0;
      const vocabTotal = ratioSpans.length >= 2 ? Number.parseInt(textOf2(ratioSpans[1]).replace(/[^0-9]/g, ""), 10) || 0 : 0;
      const slideCount = wrapper.querySelectorAll(
        ".swiper-slide:not(.swiper-slide-duplicate)"
      ).length;
      const items = cards.map((card) => ({
        text: cleanText(
          `${textOf2(card.querySelector(".vocWord .component-htmlview"))} ${textOf2(
            card.querySelector(".explanations")
          )}`
        ),
        url: audioUrlOf(card.querySelector(".soundWrap") ?? card),
        vocab: true,
        group_type: "vocabulary_group"
      }));
      if (!items.length) {
        items.push({ text: textOf2(wrapper), vocab: true, group_type: "vocabulary_group" });
      }
      items[0].vocab_index = vocabIndex;
      items[0].vocab_total = vocabTotal;
      items[0].slideCount = slideCount;
      return {
        number: 0,
        text: textOf2(wrapper).slice(0, 900) || "词汇跟读",
        q_type: "RECORD" /* RECORD */,
        element: container,
        group: wrapper,
        record_items: items,
        needs_speech_script: false,
        blank_count: 1
      };
    }
    _parseOralAloud(container) {
      const root = matchesAny(container, ".p-oral-aloud") ? container : container.querySelector(".p-oral-aloud");
      if (!root || !root.querySelector(".p-oral-aloud-button")) return null;
      const sentences = queryAllRaw(root, ".p-oral-aloud-sentence .component-htmlview").map((node) => textOf2(node)).filter((text) => text.length > 40);
      return {
        number: 0,
        text: cleanText(sentences.join(" ")).slice(0, 900) || textOf2(root).slice(0, 900),
        q_type: "ORAL_ALOUD" /* ORAL_ALOUD */,
        element: container,
        group: root,
        record_items: sentences.length ? sentences.map((text) => ({ text })) : [{ text: textOf2(root) }],
        needs_speech_script: false,
        blank_count: 1
      };
    }
    _parseVideoDub(container) {
      const root = matchesAny(container, ".question-video-dub-pc") ? container : container.querySelector(".question-video-dub-pc");
      if (!root) return null;
      const items = [...root.querySelectorAll(".question-common-abs-reply > .item")].map(
        (item, index) => ({
          text: textOf2(item.querySelector(".component-htmlview")) || textOf2(item),
          url: audioUrlOf(item),
          lines: linesOf(item).slice(0, 4),
          row_index: index
        })
      );
      return {
        number: 0,
        text: textOf2(root).slice(0, 900) || "视频配音",
        q_type: "RECORD" /* RECORD */,
        element: container,
        group: root,
        record_items: items.length ? items : [{ text: textOf2(root), row_index: 0 }],
        // B-4：只有「既无原声又无台词」才需要 AI 写稿
        needs_speech_script: (items.length ? items : [{ text: textOf2(root) }]).some(
          (item) => !String(item.url ?? "").trim() && !String(item.text ?? "").trim()
        ),
        blank_count: 1
      };
    }
    _parseVideo(container) {
      if (!container.querySelector("video, .video-js, .video-box, .question-video-player")) return null;
      if (hasAnswerWidgets(container, this.win)) return null;
      if (extractLetteredOptions(container, this.win).length >= 3) return null;
      const controls = [...container.querySelectorAll(VIDEO_CONTROL_SELECTOR)].filter(
        (element) => isInteractionVisible(element, this.win) && !element.closest(".popupBox, .questionReplyBox, .video-popup") && element.tagName !== "VIDEO"
      );
      if (controls.length) return null;
      return {
        number: 0,
        text: textOf2(container).slice(0, 900),
        q_type: "VIDEO" /* VIDEO */,
        element: container,
        blank_count: 0,
        directions: directionTextOf(container.ownerDocument)
      };
    }
    _parseAudio(container) {
      if (container.querySelector("video")) return null;
      if (container.querySelector(AUDIO_ONLY_ACK_SELECTOR)) return null;
      if (container.querySelector(RECORD_BUTTON_SELECTOR)) return null;
      const audio = container.querySelector(
        'audio[src]:not([src=""]), audio source[src], audio[data-src]'
      );
      if (!audio) return null;
      return {
        number: 0,
        text: textOf2(container).slice(0, 900),
        q_type: "AUDIO" /* AUDIO */,
        element: container,
        blank_count: 0,
        directions: directionTextOf(container.ownerDocument)
      };
    }
    _isDiscussionBoard(doc) {
      const markers = [
        ".discussion-course-page-sdk",
        ".discussion-title",
        ".ds-discussion-bottom-textArea-container",
        ".discussion-cloud-recordList"
      ];
      return markers.reduce((count, selector) => count + (doc.querySelector(selector) ? 1 : 0), 0) >= 2;
    }
    _parseDiscussionBoard(container) {
      if (!this._isDiscussionBoard(container.ownerDocument)) return null;
      return this._buildDiscussionBoard(container);
    }
    /** 页级讨论板：整页只产出 1 道题，避免多个 layout 容器重复发帖。 */
    _parseDiscussionBoardPage(doc) {
      if (!this._isDiscussionBoard(doc)) return null;
      const element = doc.querySelector(".discussion-course-page-sdk, .discussion-title")?.closest(
        ".layout-container, .layoutBody-container"
      ) ?? doc.body;
      return this._buildDiscussionBoard(element ?? doc.body, doc);
    }
    _buildDiscussionBoard(container, docArg) {
      const doc = docArg ?? container.ownerDocument;
      const textarea = first(doc, [
        ".ds-discussion-bottom textarea",
        'textarea[placeholder*="评论"]',
        ".ds-discussion-reply textarea"
      ]);
      const topics = [];
      const seen = /* @__PURE__ */ new Set();
      for (const node of queryAllRaw(
        doc,
        ".ds-discussion-title, .discussion-title, .layout-direction-container .component-htmlview, .layout-direction-container, .abs-direction, .component-htmlview, p, .question-common-abs-scoop"
      )) {
        if (node.closest(
          '.ds-discussion-bottom, [class*="recordList"], [class*="comment"], .layout-sidebar'
        )) {
          continue;
        }
        const text = textOf2(node);
        if (text.length < 8 || text.length > 400 || seen.has(text)) continue;
        seen.add(text);
        topics.push(text);
        if (topics.length >= 5) break;
      }
      return {
        number: 0,
        text: topics.join(" ").slice(0, 1200) || textOf2(doc.body ?? container).slice(0, 1200),
        q_type: "DISCUSSION_BOARD" /* DISCUSSION_BOARD */,
        element: container,
        inputs: textarea ? [textarea] : [],
        blank_count: 1
      };
    }
    _parseRecord(container) {
      const buttons = this._visible(container, RECORD_BUTTON_SELECTOR);
      if (!buttons.length) return null;
      const scope = isRecordControlText(elementText(container)) ? container.closest(
        ".p-oral-personal-state, .oral-personal-state-wrapper, .question-common-abs-reply, .layoutBody-container"
      ) ?? container : container;
      const vocabWrapper = matchesAny(scope, ".vocabulary-wrapper") ? scope : scope.querySelector(".vocabulary-wrapper");
      const items = [];
      const seenRows = /* @__PURE__ */ new Set();
      for (const [buttonIndex, button] of buttons.entries()) {
        const row = recordRowOf(button);
        if (seenRows.has(row)) continue;
        seenRows.add(row);
        const url = audioUrlOf(row);
        const openSpeaking = isOpenSpeakingRow(row);
        const expression = openSpeaking ? "" : expressionTextOf(row);
        const rowText = openSpeaking ? "" : recordRowTextOf(row);
        const score = readAloudScoreOf(row);
        items.push({
          text: expression || rowText,
          url,
          lines: linesOf(row).slice(0, 4),
          prompt: stripRecordControlText(
            textOf2(scope.querySelector(".component-htmlview") ?? scope)
          ).slice(0, 900),
          group_type: vocabWrapper ? "vocabulary_group" : void 0,
          scored: score !== null,
          score: score ?? void 0,
          // B-16：去重行后仍能用 row_index 找到正确的录音按钮
          row_index: buttonIndex
        });
      }
      if (!items.length) return null;
      return {
        number: 0,
        text: stripRecordControlText(textOf2(scope)).slice(0, 900) || "跟读录音",
        q_type: "RECORD" /* RECORD */,
        element: scope,
        record_items: items,
        // B-3/B-4：有台词无原声可以 TTS 直读，只有两者都空才需要 AI 写稿
        needs_speech_script: items.some(
          (item) => !String(item.url ?? "").trim() && !String(item.text ?? "").trim()
        ),
        blank_count: 1
      };
    }
    _parseChecklist(container) {
      const rows = queryAllRaw(container, "tbody tr.ant-table-row, tr.ant-table-row");
      const hasBorderIcon = container.querySelector('.anticon-border, [aria-label="border"]');
      const direction = directionTextOf(container.ownerDocument);
      const pageText = `${textOf2(container)} ${direction}`;
      if (!/got it/i.test(pageText) || !rows.length || !hasBorderIcon) return null;
      if (/check in the box|you've learned|you have learned|self-assessment|checklist/i.test(direction)) {
        return null;
      }
      return {
        number: 0,
        text: textOf2(container).slice(0, 900),
        q_type: "CHECKLIST" /* CHECKLIST */,
        element: container,
        blank_count: 1
      };
    }
    _parseSelfCheck(container) {
      const table = container.querySelector(".ticket-view table, .ant-table-tbody");
      const pageText = `${textOf2(container)} ${directionTextOf(container.ownerDocument)}`;
      if (!table || !/got it/i.test(pageText)) return null;
      if (!container.querySelector('.anticon-border, [aria-label="border"]')) return null;
      return {
        number: 0,
        text: textOf2(container).slice(0, 900),
        q_type: "SELF_CHECK" /* SELF_CHECK */,
        element: container,
        blank_count: 1
      };
    }
    _parseSorting(container) {
      const wrapper = container.querySelector(".sortable-list-wrapper, .sequence-view") ?? container;
      const optionEls = queryAllRaw(
        wrapper,
        ".sequence-reply-view-item-text, .sortable-list-option"
      );
      if (optionEls.length < 2) return null;
      const options = optionEls.map((element, index) => {
        const firstSpan = element.querySelector("span");
        let letter = textOf2(firstSpan).replace(/[.、)\]]/g, "").trim();
        if (!/^[A-Za-z]$/.test(letter)) {
          const match = /^([A-Za-z])[\s.、)\]]*/.exec(textOf2(element));
          letter = match ? match[1] : String.fromCharCode(65 + index);
        }
        const normalized = letter.toUpperCase();
        element.__letter = normalized;
        return {
          letter: normalized,
          text: stripLetter(textOf2(element)),
          element,
          is_selected: false
        };
      });
      const directions = directionTextOf(container.ownerDocument);
      const stem = "排序题：请根据材料出现顺序重新排列选项";
      return {
        number: 0,
        // Python 不在题干里重复每个选项（buildSorting 会逐个打印），也不设置 blank_count。
        text: directions ? `${directions}
${stem}` : stem,
        q_type: "SORTING" /* SORTING */,
        element: container,
        options,
        group: wrapper
      };
    }
    _parseVocabularyFlashcard(container) {
      const root = first(container, [
        ".vocContainer",
        ".vocabulary-flashcard",
        ".flashcard-container",
        ".vocActions",
        ".vocabulary-actions"
      ]);
      if (!root) return null;
      if (container.querySelector(".option-wrap, .question-common-abs-choice")) return null;
      return {
        number: 0,
        text: textOf2(root).slice(0, 900),
        q_type: "VOCABULARY_FLASHCARD" /* VOCABULARY_FLASHCARD */,
        element: container,
        group: root,
        blank_count: 0
      };
    }
    /**
     * 拖拽式选词填空（banked cloze）的硬特征。
     *
     * react-beautiful-dnd 的备选项同样使用 `.option`，若不在词汇题策略前排除，
     * 整页会被误判成「单选词汇题」：`_parseBankedCloze` 永远不可达，
     * 官方答案的 N 个子项也就无法与 N 个空位对齐，最终回落 AI。
     */
    _isDndBankedCloze(container) {
      if (container.querySelector(
        '.question-material-banked-cloze-reply, [data-rbd-droppable-id="options"], [data-rbd-draggable-id^="options-"]'
      )) {
        return true;
      }
      const scoopInputs = queryAllRaw(container, '.fe-scoop input:not([type="hidden"])');
      const bankOptions = queryAllRaw(
        container,
        ".option-wrapper .option, .banked-options .option"
      );
      return scoopInputs.length >= 2 && bankOptions.length >= 2;
    }
    _parseVocabularyTest(container, options) {
      if (options.length < 2) return null;
      if (this._isDndBankedCloze(container)) return null;
      if (isMultipleChoice(container, "", "")) return null;
      const title = cleanText(
        textOf2(container.querySelector(".ques-title") ?? container).replace(/^\d+[.、)\]]\s*/, "")
      );
      const englishStem = /^[a-zA-Z\-]+$/.test(title) && title.length > 1 && title.length <= 20;
      const chineseStem = hasCjk(title);
      const englishOptions = options.filter((option) => /[a-zA-Z]{3,}/.test(option.text));
      const chineseOptions = options.filter((option) => hasCjk(option.text));
      if (englishStem && chineseOptions.length > 0 || chineseStem && englishOptions.length > 0) {
        return this._choiceQuestion(container, options, "VOCABULARY_TEST" /* VOCABULARY_TEST */, title);
      }
      return null;
    }
    _parseDropdown(container) {
      const triggers = this._findDropdownTriggers(container);
      if (!triggers.length) return null;
      const blanks = triggers.map((trigger, index) => {
        const native = trigger;
        let choices = [];
        if (native.tagName === "SELECT") {
          choices = [...native.querySelectorAll("option")].map((option) => cleanText(option.textContent ?? "")).filter(Boolean);
        } else {
          const hidden = trigger.querySelectorAll('div[style*="visibility: hidden"] i');
          choices = [...hidden].map((node) => textOf2(node)).filter(Boolean);
          if (!choices.length) {
            choices = [...trigger.querySelectorAll("[data-value]")].map((node) => textOf2(node)).filter(Boolean);
          }
        }
        return {
          index,
          options: dedupeStrings(choices),
          context: this._dropdownBlankContext(trigger, container)
        };
      });
      for (const [index, trigger] of triggers.entries()) {
        if (blanks[index].options?.length) continue;
        if (trigger.tagName === "SELECT") continue;
        if (this._peekedDropdownTriggers.has(trigger)) continue;
        const peeked = peekDropdownOptions(trigger, this.win);
        if (peeked.length) {
          blanks[index].options = peeked;
          this._peekedDropdownTriggers.add(trigger);
        }
      }
      const bankedOptions = dedupeStrings(blanks.flatMap((blank) => blank.options ?? []));
      const material = clozeMaterial(container);
      const title = textOf2(container.querySelector(".ques-title"));
      const text = material ? cleanText(`${title ? `${title}
` : ""}【全文】${material}`) : containerText(container);
      return {
        number: 0,
        text,
        q_type: "DROPDOWN_SELECT" /* DROPDOWN_SELECT */,
        element: container,
        inputs: triggers,
        banked_blanks: blanks,
        banked_options: bankedOptions,
        blank_count: triggers.length
      };
    }
    /** 每个空的局部上下文：祖先 `li/p/tr/div`，trigger 文本换成 `____`。 */
    _dropdownBlankContext(trigger, container) {
      const ancestor = trigger.closest("li, p, tr") ?? trigger.closest("div") ?? container;
      const context = replaceTriggerWithBlank(ancestor ?? container, trigger);
      return context || textOf2(ancestor);
    }
    _findDropdownTriggers(container) {
      const out = [];
      const seen = /* @__PURE__ */ new Set();
      const selector = '.scoop-select-wrapper, .ant-select, .ant-select-selector, .ant-dropdown-trigger, [role="combobox"], select';
      for (const element of queryAll(container, selector, this.win)) {
        if (element.closest(".ant-select") !== element && element.closest(".ant-select")) continue;
        if (seen.has(element)) continue;
        seen.add(element);
        out.push(element);
      }
      if (out.length) return out;
      for (const node of queryAll(container, "span, div, p", this.win)) {
        if (!textOf2(node).includes(CLOZE_DROPDOWN_PLACEHOLDER)) continue;
        let current = node;
        let depth = 0;
        while (current && depth < 4) {
          if (matchesAny(current, '.scoop-select-wrapper, [role="combobox"], .ant-select') || current.tagName === "SELECT" || current.hasAttribute("tabindex")) {
            if (!seen.has(current)) {
              seen.add(current);
              out.push(current);
            }
            break;
          }
          current = current.parentElement;
          depth += 1;
        }
      }
      return out;
    }
    _parseBankedCloze(container) {
      const optionEls = queryAllRaw(
        container,
        '.option-wrapper .option-placeholder, .option-wrapper .option, .banked-options .option, [data-rbd-draggable-id^="options-"]'
      );
      if (!optionEls.length) return null;
      const scoopInputs = sortInputs(
        queryAll(container, '.fe-scoop input:not([type="hidden"])', this.win)
      );
      const inputs = scoopInputs.length ? scoopInputs : sortInputs(queryAll(container, FILL_INPUT_SELECTOR, this.win));
      if (!inputs.length) return null;
      const banked = dedupeStrings(optionEls.map((element) => textOf2(element)));
      if (!banked.length) return null;
      const blocks = [];
      for (const inp of inputs) {
        const block = inp.closest("p, li, td, div") ?? inp.parentElement;
        if (!block) continue;
        const clone = block.cloneNode(true);
        for (const node of clone.querySelectorAll("input, textarea")) node.replaceWith(" ____ ");
        blocks.push(textOf2(clone));
      }
      const material = cleanText(
        blocks.join("\n") || textOf2(container.querySelector(".layout-material-container") ?? container)
      );
      const directions = directionTextOf(container.ownerDocument);
      return {
        number: 0,
        text: `【全文】${material}
${cleanText(textOf2(container)).slice(0, 1800)}`,
        q_type: "BANKED_CLOZE" /* BANKED_CLOZE */,
        element: container,
        inputs,
        banked_options: banked,
        banked_blanks: inputs.map((inp, index) => {
          const context = blankContext(inp);
          const leading = extractLeadingText(inp, container);
          return {
            index,
            context: context.sentence,
            left_context: leading.leading,
            right_context: leading.trailing,
            hint: looksLikeGivenPrefix(leading.hint) ? leading.hint : ""
          };
        }),
        blank_count: inputs.length,
        directions
      };
    }
    _parseMatching(container, directions) {
      const inputs = sortInputs(queryAll(container, '.fe-scoop input:not([type="hidden"])', this.win));
      if (inputs.length < 2) return null;
      if (container.querySelector(".option-wrapper .option, .banked-options .option")) return null;
      const effectiveDirections = directions || extractDirectionsFromPage(container.ownerDocument);
      if (!/match the (?:people|persons?|speakers?|statements?|answers?)|fill(?:ing)? (?:in )?the blanks? with (?:the )?(?:letters )?[A-Z]-[A-Z]|choose the correct letter/i.test(
        effectiveDirections
      )) {
        return null;
      }
      const letterSet = /* @__PURE__ */ new Set();
      for (const node of queryAllRaw(container, "td, .caption")) {
        const text = textOf2(node);
        if (/^[A-H]$/.test(text)) letterSet.add(text);
      }
      if (letterSet.size < 2) {
        for (const match of textOf2(container.ownerDocument.body).matchAll(/\b([A-H])\b/g)) {
          letterSet.add(match[1]);
        }
      }
      const letters = [...letterSet].sort();
      const pool = letters.length >= 2 ? letters : "ABCDEFGH".slice(0, Math.min(8, Math.max(2, inputs.length))).split("");
      const statements = inputs.map((inp, index) => {
        const leading = extractLeadingText(inp, container);
        const ancestor = inp.closest("td, p, li, div") ?? inp.parentElement;
        const inputText = textOf2(inp);
        const localBefore = ancestor && inputText ? cleanText(textOf2(ancestor).split(inputText)[0] ?? "") : "";
        const context = blankContext(inp).sentence;
        const raw = leading.leading || localBefore || context;
        return {
          index,
          statement: cleanMatchingStatement(raw),
          hint: looksLikeGivenPrefix(leading.hint) ? leading.hint : ""
        };
      });
      return {
        number: 0,
        text: containerText(container),
        q_type: "MATCHING" /* MATCHING */,
        element: container,
        inputs,
        banked_blanks: statements,
        banked_options: pool,
        options: pool.map((letter) => ({ letter, text: "", element: null })),
        blank_count: inputs.length,
        directions: effectiveDirections
      };
    }
    _parseListeningFillIn(container, directions) {
      let inputs = sortInputs(
        queryAll(
          container,
          '.fe-scoop input:not([type="hidden"]), .comp-abs-input input:not([type="hidden"])',
          this.win
        )
      );
      if (!inputs.length) {
        inputs = sortInputs(
          queryAll(container, GENERIC_TEXT_INPUT_SELECTOR, this.win).filter(
            (element) => this._isAnswerInput(element)
          )
        );
      }
      if (!inputs.length) return null;
      if (container.querySelector(".option-wrapper .option, .banked-options .option")) return null;
      if (!includesAny(directions, LISTENING_FILL_KEYWORDS)) return null;
      if (!includesAny(directions, ["fill in", "complete", "blank", "blanks"])) return null;
      const answerRoot = container.querySelector(".question-common-abs-reply") ?? container;
      const blanks = inputs.map((inp, index) => {
        const context = blankContext(inp);
        const leading = extractLeadingText(inp, container);
        const left = context.left || leading.leading;
        const right = context.right || leading.trailing;
        return {
          index,
          sentence: context.sentence || `${left} ___ ${right}`.trim().slice(0, 200),
          label: rowLabel(inp),
          left_context: left,
          right_context: right,
          hint: looksLikeGivenPrefix(leading.hint) ? leading.hint : ""
        };
      });
      const clone = answerRoot.cloneNode(true);
      [...clone.querySelectorAll("input, textarea")].forEach((node, index) => {
        node.replaceWith(` 【空${index + 1}】 `);
      });
      const body = cleanText(textOf2(clone)).slice(0, 4e3);
      const parts = [
        directions ? `【Directions】${directions}` : "",
        body ? `【题目】${body}` : ""
      ].filter(Boolean);
      return {
        number: 0,
        text: parts.length ? cleanText(parts.join("\n")) : containerText(container),
        q_type: "LISTENING_FILL_IN" /* LISTENING_FILL_IN */,
        element: container,
        inputs,
        banked_blanks: blanks,
        blank_count: inputs.length,
        directions
      };
    }
    _choiceQuestion(container, options, qType, title, root) {
      return {
        number: 0,
        // P1-9：题干绝不截断（900 字符上限会让长阅读选择题丢题干）
        text: cleanText(title) || containerText(container),
        q_type: qType,
        element: root ?? container,
        options,
        blank_count: 1,
        directions: directionTextOf(container.ownerDocument)
      };
    }
    /**
     * P1-9 题干回退顺序：`.ques-title` → 选项子树之外的第一个 `.component-htmlview`
     * → `directions` → 容器全文。
     */
    _choiceStem(root, container, directions) {
      const titles = [...root.querySelectorAll(".ques-title")].map((node) => textOf2(node)).filter(Boolean);
      if (titles.length) return cleanText(titles.join(" "));
      const htmlview = [...root.querySelectorAll(".component-htmlview")].find(
        (node) => !node.closest(".option, .option-wrap, .answer_option, [data-option-value]")
      );
      const stem = textOf2(htmlview);
      if (stem) return stem;
      if (directions) return cleanText(directions);
      return containerText(container);
    }
    _parseStandardChoice(container, directions) {
      const roots = [...container.querySelectorAll(".question-common-abs-choice")].filter(
        (element) => isReallyVisible(element, this.win)
      );
      const chosenRoots = roots.length > 1 ? roots : [container];
      const questions = [];
      for (const root of chosenRoots) {
        let options = extractOptions(root, this.win);
        if (options.length < 2) {
          const lettered = extractLetteredOptions(root, this.win);
          if (lettered.length > options.length) options = lettered;
        }
        if (options.length < 2) {
          if (chosenRoots.length > 1) return null;
          continue;
        }
        const title = this._choiceStem(root, container, directions);
        const multiple = isMultipleChoice(root, directions, title);
        let qType = multiple ? "MULTIPLE_CHOICE" /* MULTIPLE_CHOICE */ : "SINGLE_CHOICE" /* SINGLE_CHOICE */;
        if (!multiple) {
          const vocab = this._parseVocabularyTest(root, options);
          if (vocab && !Array.isArray(vocab)) {
            questions.push(vocab);
            continue;
          }
          if (isVideoDirection(directions) && isChoiceDirection(directions)) {
            qType = "VIDEO_CHOICE" /* VIDEO_CHOICE */;
          } else if (isListeningDirection(directions) && isChoiceDirection(directions)) {
            qType = "LISTENING_CHOICE" /* LISTENING_CHOICE */;
          }
        }
        questions.push(this._choiceQuestion(container, options, qType, title, root));
      }
      if (!questions.length) return null;
      return questions;
    }
    _parseMyVoiceText(container) {
      const pageText = textOf2(container.ownerDocument.body).toLowerCase();
      const upload = container.querySelector(".question-multi-file-upload, .unipus-upload");
      const textarea = first(container, [
        ".question-multi-file-upload textarea.ant-input",
        ".question-multi-file-upload textarea",
        'textarea[placeholder*="输入文字作答"]'
      ]) ?? null;
      if (!textarea || !upload) return null;
      const signals = `${pageText} ${attr(textarea, "placeholder")} ${classOf(container)}`.toLowerCase();
      if (!/record|upload|introduction|my voice|输入文字作答/.test(signals)) return null;
      return {
        number: 0,
        text: containerText(container),
        q_type: "MY_VOICE_TEXT" /* MY_VOICE_TEXT */,
        element: container,
        inputs: [textarea],
        blank_count: 1,
        needs_upload: true,
        directions: directionTextOf(container.ownerDocument)
      };
    }
    _writingMode(container, directions, material) {
      const lower = `${material}
${directions}`.toLowerCase();
      if (["topic", "topic sentence", "outline", "things to do", "concluding sentence", "more topics"].some(
        (keyword) => lower.includes(keyword)
      )) {
        return true;
      }
      const hasScoop = Boolean(container.querySelector(".fe-scoop"));
      if (hasScoop && /\b(?:write|essay|composition|paragraph)\b/i.test(directions)) return true;
      if (/\bmodel\b|\bexample\b|示例|例句/i.test(material)) return true;
      const textarea = container.querySelector("textarea");
      if (hasScoop && textarea && Number(attr(textarea, "rows") || 0) >= 5) return true;
      return false;
    }
    /**
     * 写作判定：先看容器结构（Python `3418-3430`），结构无法区分时才回退材料关键词。
     *
     * `.question-inputbox` 只出现在阅读问答 / 翻译这类非写作题里，必须无条件判成
     * `writing = false`：阅读文章里出现 `example` / `model` / `topic` 之类的词
     * 绝不能把整页问答误判成写作（否则题干会被截成 500 字材料）。
     */
    _isWritingTextInput(container, directions, material) {
      const hasInputbox = Boolean(container.querySelector(".question-inputbox"));
      const hasScoop = Boolean(container.querySelector(".fe-scoop, .question-common-abs-scoop"));
      if (hasInputbox && !hasScoop) return false;
      if (hasScoop && !hasInputbox) return true;
      return this._writingMode(container, directions, material);
    }
    /** 单个 `.question-inputbox` 的干净题干（去掉题号、输入区与字数统计）。 */
    _inputboxStem(box) {
      const header = textOf2(box.querySelector(".question-inputbox-header"));
      if (header) return stripQuestionNumbering(header);
      const title = textOf2(box.querySelector(".ques-title"));
      if (title) return stripQuestionNumbering(title);
      const htmlview = [...box.querySelectorAll(".component-htmlview")].find(
        (element) => !element.closest(".question-inputbox-body") && !element.querySelector("textarea")
      );
      if (htmlview) {
        const text = textOf2(htmlview);
        if (text) return stripQuestionNumbering(text);
      }
      const clone = box.cloneNode(true);
      for (const node of [
        ...clone.querySelectorAll(
          "textarea, .question-inputbox-body, [data-count], .layout-material-container"
        )
      ]) {
        node.remove();
      }
      return stripQuestionNumbering(textOf2(clone).replace(WORD_COUNTER_PATTERN, " "));
    }
    _parseTextInput(container, directions) {
      const textareas = queryAll(container, FILL_TEXTAREA_SELECTOR, this.win).filter(
        (element) => element.tagName === "TEXTAREA"
      );
      if (!textareas.length) return null;
      const doc = container.ownerDocument;
      const localMaterial = container.querySelector(
        ".layout-material-container, .question-common-abs-scoop"
      );
      const pageMaterial = doc.querySelector(
        ".layout-material-container, .question-common-abs-scoop"
      );
      const material = cleanText(textOf2(localMaterial ?? pageMaterial ?? container));
      const writing = this._isWritingTextInput(container, directions, material);
      const title = textOf2(container.querySelector(".ques-title, .question-number")) || textOf2(container);
      const fallbackTitle = cleanText(title) || cleanText(directions);
      const materialSnippet = material.slice(0, 500);
      const questions = [];
      for (const textarea of textareas) {
        let stem;
        let element;
        if (writing) {
          const scoop = textarea.closest(".fe-scoop, .question-common-abs-scoop") ?? container;
          element = scoop;
          const number = textOf2(scoop.querySelector(".question-number"));
          const label = textOf2(scoop.querySelector(".question-inputbox-header, .ques-title")) || attr(textarea, "placeholder");
          stem = stripQuestionNumbering(
            number && label && !label.includes(number) ? `题${number}: ${label}` : label || number
          );
          if (!stem) stem = fallbackTitle;
        } else {
          const box = textarea.closest(".question-inputbox") ?? textarea.closest(".question-common-abs-reply") ?? container;
          element = box;
          stem = this._inputboxStem(box) || fallbackTitle;
        }
        const parts = [
          writing && materialSnippet ? `【写作提纲/材料】
${materialSnippet}` : "",
          stem ? writing ? `【问题】
${stem}` : stem : ""
        ].filter(Boolean);
        questions.push({
          number: 0,
          text: cleanText(parts.join("\n\n")),
          q_type: "TEXT" /* TEXT */,
          element,
          inputs: [textarea],
          blank_count: 1,
          directions: directions || title,
          banked_blanks: [{ index: questions.length, words: stem, question_text: stem, input: textarea }]
        });
      }
      return questions;
    }
    /**
     * 「材料 + 内联空位」改写练习（无词库）。
     *
     * 典型页面：`Directions: Replace do and make ... with alternative verbs`，
     * 左侧是参考表格（`.layout-material-container`），右侧日记正文里插着 8 个
     * `.fe-scoop` 空位。`_parseFillIn` 一看到材料容器就整体放弃，这类页原来只能
     * 报「未解析的可交互容器：input」，白等 60 秒后被跳过。
     *
     * 与选词填空的区别：没有任何 `.option` / `[data-rbd-draggable-id]` 词库，
     * 答案要从材料表格里自己挑，因此把材料原文一并塞进题干供模型对照。
     */
    _parseMaterialFillIn(container) {
      const doc = container.ownerDocument;
      const reply = matchesAny(container, ".question-common-abs-reply") ? container : container.querySelector(".question-common-abs-reply");
      if (!reply) return null;
      const material = container.querySelector(".layout-material-container") ?? doc.querySelector(".layout-material-container");
      if (!material || material.contains(reply) || reply.contains(material)) return null;
      if (this._hasNonScoopReplyWidgets(container)) return null;
      return this._buildScoopFillIn(container, reply, material);
    }
    /**
     * 兜底解析：只要容器里是一批 scooper 空位（`.fe-scoop input` /
     * `.comp-abs-input input`），且没有选项、词库、写作框，就按 FILL_IN 处理。
     *
     * 排在所有策略之后，真正的「写得动」页面早在前面命中了，不会走到这里；
     * 它存在只是为了不让「材料类名变了 / reply 多包了一层」这类结构漂移，
     * 把整页判成「未解析的可交互容器」然后白等 60 秒再跳过。
     */
    _parseScoopFallback(container) {
      if (this._hasNonScoopReplyWidgets(container)) return null;
      const reply = matchesAny(container, ".question-common-abs-reply") ? container : container.querySelector(".question-common-abs-reply") ?? container;
      const material = container.querySelector(".layout-material-container");
      const result = this._buildScoopFillIn(container, reply, material);
      if (result && !Array.isArray(result)) {
        this.log(`  按兜底填空解析（${result.inputs?.length ?? 0} 个空位，结构未完全匹配）`);
      }
      return result;
    }
    /** 普通文本框是否「作答用」：排除搜索框、只读框、弹窗里的输入。 */
    _isAnswerInput(element) {
      if (!isReallyVisible(element, this.win)) return false;
      if (element.closest(".popupBox, .questionReplyBox, .video-popup")) return false;
      const field = element;
      if (field.disabled || field.readOnly) return false;
      if (/搜索|search|关键词|keyword/i.test(attr(element, "placeholder"))) return false;
      return true;
    }
    /** 容器里是否还有「不是填空」的控件：写作框、选项、拖拽词库。 */
    _hasNonScoopReplyWidgets(container) {
      if (container.querySelector("textarea")) return true;
      return Boolean(
        container.querySelector(
          '.option-wrapper .option, .banked-options .option, [data-rbd-draggable-id], .question-common-abs-choice .option, [data-option-value], input[type="radio"], input[type="checkbox"], [role="radio"], [role="checkbox"]'
        )
      );
    }
    /** 由「作答区里的一批空位」拼出 FILL_IN 题目；材料可为空。 */
    _buildScoopFillIn(container, reply, material) {
      const doc = container.ownerDocument;
      const scoopSelector = '.fe-scoop input:not([type="hidden"]), .comp-abs-input input:not([type="hidden"]), .scoop-input-wrapper input:not([type="hidden"])';
      let inputs = sortInputs(queryAll(reply, scoopSelector, this.win));
      if (!inputs.length) inputs = sortInputs(queryAllRaw(reply, scoopSelector));
      if (!inputs.length) {
        inputs = sortInputs(
          queryAll(reply, GENERIC_TEXT_INPUT_SELECTOR, this.win).filter(
            (element) => this._isAnswerInput(element)
          )
        );
      }
      if (!inputs.length) return null;
      const clone = reply.cloneNode(true);
      [...clone.querySelectorAll("input, textarea")].forEach((node, index) => {
        node.replaceWith(` 【空${index + 1}】 `);
      });
      const body = cleanText(textOf2(clone)).slice(0, 4e3);
      const reference = material ? cleanText(textOf2(material)).slice(0, 2500) : "";
      if (!body) return null;
      const directions = directionTextOf(doc);
      const parts = [
        directions ? `【Directions】${directions}` : "",
        reference ? `【参考材料】（答案从这里选，注意句子语法要求的词形）
${reference}` : "",
        `【题目】${body}`
      ].filter(Boolean);
      return {
        number: 0,
        text: cleanText(parts.join("\n")),
        q_type: "FILL_IN" /* FILL_IN */,
        element: container,
        inputs,
        blank_count: inputs.length,
        directions,
        banked_blanks: inputs.map((inp, index) => {
          const leading = extractLeadingText(inp, container);
          return {
            index,
            context: `${leading.leading} ___ ${leading.trailing}`.trim().slice(0, 200),
            left_context: leading.leading,
            right_context: leading.trailing,
            hint: looksLikeGivenPrefix(leading.hint) ? leading.hint : ""
          };
        })
      };
    }
    _parseFillIn(container) {
      if (container.querySelector(".layout-material-container, textarea.question-textarea-content")) {
        return null;
      }
      let inputs = [];
      for (const selector of FILL_INPUT_FAMILIES) {
        const found = queryAll(container, selector, this.win);
        if (found.length) {
          inputs = found;
          break;
        }
      }
      inputs = sortInputs(inputs);
      if (!inputs.length) return null;
      if (container.querySelector(".option-wrapper .option, .banked-options .option")) return null;
      if (inputs.length === 1) {
        const placeholder = attr(inputs[0], "placeholder").toLowerCase();
        if (placeholder.includes("word") || placeholder.includes("不少于")) return null;
      }
      const directions = directionTextOf(container.ownerDocument);
      const firstLetters = /\b(?:first|initial)\s+letters?\b/i.test(directions);
      const blanks = inputs.map((inp, index) => {
        const leading = extractLeadingText(inp, container);
        let hint = looksLikeGivenPrefix(leading.hint) ? leading.hint : "";
        if (firstLetters) {
          const match = /\b([A-Za-z]{1,4})$/.exec(leading.leading);
          hint = match && looksLikeGivenPrefix(match[1]) ? match[1] : hint;
        }
        return {
          index,
          hint,
          left_context: leading.leading,
          right_context: leading.trailing
        };
      });
      const clone = container.cloneNode(true);
      [...clone.querySelectorAll("input, textarea")].forEach((inp, index) => {
        inp.replaceWith(` 【空${index + 1}】 `);
      });
      const text = cleanText(textOf2(clone)).slice(0, 6e3);
      return {
        number: 0,
        text,
        q_type: "FILL_IN" /* FILL_IN */,
        element: container,
        inputs,
        banked_blanks: blanks,
        blank_count: inputs.length,
        directions
      };
    }
    _parseGenericReply(container) {
      const doc = container.ownerDocument;
      const directions = directionTextOf(doc);
      const mediaPage = Boolean(doc.querySelector("video, audio")) || /summari|summarize|translat|总结|概括|翻译/i.test(directions);
      if (!mediaPage) return null;
      const textarea = first(container, ["textarea"]);
      if (textarea && isReallyVisible(textarea, this.win)) {
        return {
          number: 0,
          text: containerText(container),
          q_type: "TEXT" /* TEXT */,
          element: container,
          inputs: [textarea],
          blank_count: 1,
          directions
        };
      }
      const scoopInput = first(container, ['.fe-scoop input:not([type="hidden"])']);
      if (scoopInput && isReallyVisible(scoopInput, this.win)) {
        return {
          number: 0,
          text: containerText(container),
          q_type: "TEXT" /* TEXT */,
          element: container,
          inputs: [scoopInput],
          blank_count: 1,
          directions
        };
      }
      return null;
    }
    /** 对单个容器按 23 策略链顺序解析。 */
    parseContainer(container) {
      const doc = container.ownerDocument;
      const directions = directionTextOf(doc);
      const chain = [
        () => this._parseRolePlay(container),
        () => this._parseParagraphMatching(container),
        () => this._parseVocabularyReadAloud(container),
        () => this._parseOralAloud(container),
        () => this._parseVideoDub(container),
        () => this._parseVideo(container),
        () => this._parseAudio(container),
        () => this._parseDiscussionBoard(container),
        () => this._parseRecord(container),
        () => this._parseChecklist(container),
        () => this._parseSelfCheck(container),
        () => this._parseSorting(container),
        () => this._parseVocabularyFlashcard(container),
        () => this._parseVocabularyTest(container, extractOptions(container, this.win)),
        () => this._parseDropdown(container),
        () => this._parseBankedCloze(container),
        () => this._parseMatching(container, directions),
        () => this._parseListeningFillIn(container, directions),
        () => this._parseStandardChoice(container, directions),
        () => this._parseMyVoiceText(container),
        () => this._parseTextInput(container, directions),
        () => this._parseMaterialFillIn(container),
        () => this._parseFillIn(container),
        () => this._parseGenericReply(container),
        // 最后的安全网：结构漂移但确实是「一批内联空位」的页面，不要再判未解析。
        () => this._parseScoopFallback(container)
      ];
      for (const attempt of chain) {
        if (this.signal?.aborted) return [];
        let result;
        try {
          result = attempt();
        } catch (error) {
          this._markIncomplete(
            `解析容器时异常：${error instanceof Error ? error.message : String(error)}`
          );
          return [];
        }
        if (!result) continue;
        const questions = Array.isArray(result) ? result : [result];
        if (questions.length) return questions;
      }
      const interactive = [...container.querySelectorAll(INTERACTIVE_SELECTOR)].filter(
        (element) => isReallyVisible(element, this.win)
      );
      if (interactive.length) {
        this._markIncomplete(
          `未解析的可交互容器：${this._describeNode(interactive[0])}`
        );
      }
      return [];
    }
    /** 元素 + 最近 3 层祖先的标签与 class，用于诊断「为什么没解析出来」。 */
    _describeNode(element) {
      const describe = (node) => {
        const classes = classOf(node).trim().split(/\s+/).filter(Boolean).slice(0, 3).join(".");
        return `${node.tagName.toLowerCase()}${classes ? `.${classes}` : ""}`;
      };
      const chain = [describe(element)];
      let current = element.parentElement;
      let depth = 0;
      while (current && depth < 3) {
        chain.push(describe(current));
        current = current.parentElement;
        depth += 1;
      }
      return chain.join(" < ");
    }
    /** 解析整页；遇到策略未识别的交互容器时保持 `incomplete = true`。 */
    parseAll(doc) {
      this.incomplete = false;
      this.lastError = "";
      const target = this._doc(doc);
      if (!target) {
        this._markIncomplete("无法定位当前文档");
        return [];
      }
      const board = this._parseDiscussionBoardPage(target);
      if (board && !Array.isArray(board)) {
        board.number = 1;
        return [board];
      }
      const containers = this.findContainers(target);
      const questions = [];
      for (const container of containers) {
        if (this.signal?.aborted) break;
        const parsed = this.parseContainer(container);
        for (const question of parsed) {
          question.number = questions.length + 1;
          questions.push(question);
        }
      }
      return questions;
    }
    /**
     * `_page_needs_answer` 的 DOM 探针版：依次查找可见作答控件，
     * 没有控件时回退到「当前可见题目容器数量」供编排器判定 `skipped_no_answer`。
     */
    pageNeedsAnswer(doc) {
      const target = this._doc(doc);
      if (!target) return { needsAnswer: false, nonAnswerContainers: 0 };
      for (const selector of ANSWER_WIDGET_SELECTORS) {
        let elements = [];
        try {
          elements = [...target.querySelectorAll(selector)];
        } catch {
          continue;
        }
        for (const element of elements) {
          if (element.closest(".popupBox, .questionReplyBox, .video-popup")) continue;
          if (isReallyVisible(element, this.win)) {
            return { needsAnswer: true, nonAnswerContainers: 0 };
          }
        }
      }
      const containers = this.findContainers(target).filter(
        (element) => isReallyVisible(element, this.win)
      );
      if (containers.length > 0) {
        return { needsAnswer: false, nonAnswerContainers: containers.length };
      }
      if (queryAll(target, LOADING_INDICATOR_SELECTOR, this.win).length > 0) {
        return { needsAnswer: false, nonAnswerContainers: 0 };
      }
      const display = queryAll(target, DISPLAY_CONTAINER_SELECTOR, this.win).filter(
        (element) => textOf2(element).length >= 6 || [...element.querySelectorAll("img")].some(
          (img) => isReallyVisible(img, this.win)
        )
      );
      return { needsAnswer: false, nonAnswerContainers: display.length };
    }
    /** 纯音频页：所有可见 `.layoutBody-container` 都是 AUDIO，且无任何题型控件。 */
    isAudioOnlyPage(doc) {
      const target = this._doc(doc);
      if (!target) return false;
      const bodies = queryAll(target, ".layoutBody-container", this.win);
      if (!bodies.length) return false;
      if (target.querySelector(
        ".sequence-view, .sortable-list-wrapper, .question-common-abs-fill, .question-common-abs-choice, .question-common-abs-dropdown"
      )) {
        return false;
      }
      return bodies.every((body) => {
        const audio = body.querySelector('audio[src]:not([src=""]), audio source[src]');
        if (!audio) return false;
        return !body.querySelector(
          'video, textarea, input:not([type="hidden"]), .fe-scoop, .option, .ant-radio-wrapper, .ant-checkbox-wrapper, .oral-paragraph-container, .oral-study-sentence'
        );
      });
    }
  };

  // src/solvers/v3Parser.ts
  var GROUP_KINDS = {
    single_choice_group: "choice",
    multiple_choice_group: "choice",
    multi_choice_group: "choice",
    evaluation_group: "choice",
    true_false_group: "true_false",
    fill_blanks_group: "fill",
    fill_blanks_choice_group: "fill",
    fill_blanks_dropdown_group: "dropdown",
    short_answer_group: "text",
    translation_group: "text",
    writing_group: "text",
    multi_media_upload_group: "upload",
    ai_oral_practice_group: "ai_oral",
    rich_text_read_group: "skip",
    discussion_group: "skip",
    text_match_group: "link_match",
    oral_personal_state_group: "record",
    oral_sentence_scoop_group: "record",
    vocabulary_group: "record",
    sequence_group: "sorting"
  };
  var QUESTION_TYPE_KINDS = {
    single_choice: "choice",
    multiple_choice: "choice",
    multi_choice: "choice",
    evaluation: "choice",
    true_false: "true_false",
    fill_blanks: "fill",
    fill_blanks_choice: "fill",
    fill_blanks_dropdown: "dropdown",
    dropdown: "dropdown",
    short_answer: "text",
    translation: "text",
    writing: "text",
    text: "text",
    text_match: "link_match",
    link_match: "link_match",
    record: "record",
    oral: "record",
    sorting: "sorting",
    sequence: "sorting"
  };
  var TITLE_NOISE_WORDS = [
    "自动判题",
    "AI判题",
    "AI 判题",
    "计分",
    "已提交",
    "重新作答",
    "提交"
  ];
  var DROPDOWN_PLACEHOLDERS = [
    "请选择",
    "请选择...",
    "请作答",
    "点击选择",
    "please select",
    "select one",
    "choose",
    "--- choose ---",
    "...",
    "-",
    "--"
  ];
  var SUBMITTED_KEYWORDS2 = [
    "重新作答",
    "已提交",
    "查看答案",
    "已批改"
  ];
  var GROUP_SELECTOR2 = "[data-ipublish-question-group-type]";
  var QUESTION_NODE_SELECTOR = "[data-question-id]";
  var SAMPLE_AUDIO_SELECTOR = '[class*="answer_sample-audio-wrapper"] audio, [class*="q-oral-vocabulary-content_media"] audio';
  var BLOCK_TAGS = /^(?:P|DIV|H[1-6]|LI|TR|TABLE|UL|OL|BLOCKQUOTE)$/;
  var CELL_TAGS = /^(?:TD|TH)$/;
  function nodeText(node) {
    if (node.nodeType === 3) return node.textContent ?? "";
    if (node.nodeType !== 1) return "";
    const element = node;
    if (element.tagName === "BR") return "\n";
    const children = [...element.childNodes].map(nodeText).join("");
    if (CELL_TAGS.test(element.tagName)) return `${children.trim()} | `;
    if (BLOCK_TAGS.test(element.tagName)) return `
${children}
`;
    return children;
  }
  function attr2(element, name) {
    return String(element?.getAttribute(name) ?? "").trim();
  }
  function classOf2(element) {
    return element?.getAttribute("class") ?? "";
  }
  function textOf3(element) {
    return element ? cleanText(elementText(element) || element.textContent || "") : "";
  }
  function queryAll2(root, selector, win) {
    try {
      return [...root.querySelectorAll(selector)].filter(
        (element) => isReallyVisible(element, win)
      );
    } catch {
      return [];
    }
  }
  function queryAllRaw2(root, selector) {
    try {
      return [...root.querySelectorAll(selector)];
    } catch {
      return [];
    }
  }
  function first2(root, selectors, win) {
    if (!root) return null;
    for (const selector of selectors) {
      for (const element of queryAll2(root, selector, win)) return element;
    }
    return null;
  }
  function normalizeDropdownText(text) {
    return String(text ?? "").replace(/\s+/g, "").toLowerCase();
  }
  function isDropdownPlaceholder(text) {
    const normalized = normalizeDropdownText(text);
    if (!normalized) return true;
    const raw = String(text ?? "").trim().toLowerCase();
    if (raw.startsWith("请选择")) return true;
    if (raw.includes("please select") || raw.includes("select one")) return true;
    if (/^-+$/.test(normalized) || /^[.\-—]+$/.test(normalized)) return true;
    if (normalized.includes("choose") && normalized.replace(/[-_—\s]/g, "").includes("choose")) {
      return true;
    }
    return DROPDOWN_PLACEHOLDERS.some((placeholder) => {
      const p = normalizeDropdownText(placeholder);
      return p === normalized || p.length > 3 && normalized.includes(p);
    });
  }
  function isSelectedElement(element) {
    if (attr2(element, "aria-checked") === "true" || attr2(element, "aria-selected") === "true") {
      return true;
    }
    if (isSelectedCssClasses(classOf2(element))) return true;
    const descendant = element.querySelector(
      '[aria-checked="true"], [aria-selected="true"], input:checked'
    );
    if (descendant) return true;
    for (const child of element.querySelectorAll('[class*="selected"], [class*="checked"]')) {
      if (isSelectedCssClasses(classOf2(child))) return true;
    }
    return false;
  }
  function questionNodes(groupEl) {
    const nodes = [...groupEl.querySelectorAll(QUESTION_NODE_SELECTOR)].filter(
      (node) => !node.closest(`${QUESTION_NODE_SELECTOR} ${QUESTION_NODE_SELECTOR}`)
    );
    return nodes.length ? nodes : [groupEl];
  }
  function cleanPublishText(text) {
    const raw = String(text ?? "").replace(/\r\n?/g, "\n");
    const normalized = raw.split("\n").map((line) => line.replace(/[ \t]+/g, " ").trim()).join("\n");
    return normalized.replace(/\n{3,}/g, "\n\n").trim();
  }
  function cleanStemText(text) {
    let value = String(text ?? "");
    for (const word of TITLE_NOISE_WORDS) {
      value = value.split(word).join(" ");
    }
    value = value.replace(/得分[：:]\s*\d+(?:\s*分)?/g, " ").replace(/小题\s*\d+/g, " ").replace(/^\s*\d+\s*分\s*/g, " ");
    return cleanPublishText(value);
  }
  var PublishQuestionParser = class {
    win;
    log;
    doc;
    signal;
    _sleep;
    _now;
    constructor(options = {}) {
      this.win = options.win ?? null;
      this.doc = options.doc ?? null;
      this.signal = options.signal;
      this._sleep = options.sleepFn ?? ((ms) => ms > 0 ? sleep(ms, options.signal) : Promise.resolve());
      this._now = options.now ?? (() => Date.now());
      const logger = options.logger;
      if (options.log) this.log = options.log;
      else if (typeof logger === "function") this.log = logger;
      else if (logger && typeof logger.log === "function") {
        this.log = (message) => logger.log(message);
      } else this.log = () => void 0;
    }
    _kindFromQuestions(groupEl) {
      const type = attr2(groupEl.querySelector("[data-ipublish-question-type]"), "data-ipublish-question-type") || attr2(groupEl, "data-ipublish-question-type");
      if (type && QUESTION_TYPE_KINDS[type]) return QUESTION_TYPE_KINDS[type];
      if (/choice/i.test(type)) return "choice";
      if (/fill/i.test(type)) return "fill";
      if (/record|oral/i.test(type)) return "record";
      if (/sort|sequence/i.test(type)) return "sorting";
      if (/text|writing|translation|short_answer/i.test(type)) return "text";
      if (/true_false/i.test(type)) return "true_false";
      if (/link|match/i.test(type)) return "link_match";
      return null;
    }
    /** 按 DOM 顺序收集题组。 */
    collectGroups(doc) {
      const target = doc ?? this.doc ?? this.win?.document ?? null;
      if (!target) return [];
      return [...target.querySelectorAll(GROUP_SELECTOR2)].map((element) => {
        const type = attr2(element, "data-ipublish-question-group-type");
        const kind = GROUP_KINDS[type] ?? this._kindFromQuestions(element) ?? "unknown";
        return {
          element,
          type,
          kind,
          visible: isReallyVisible(element, this.win)
        };
      });
    }
    /** `type:id:questionIds`，无 id 时退化为文本前 120 字。 */
    groupKey(element, type) {
      const groupType = type ?? attr2(element, "data-ipublish-question-group-type");
      const id = element.id || attr2(element, "data-group-id");
      const questionIds = [...element.querySelectorAll(QUESTION_NODE_SELECTOR)].map((node) => attr2(node, "data-question-id")).filter(Boolean).join(",");
      if (!id && !questionIds) {
        return `${groupType}:${textOf3(element).slice(0, 120)}`;
      }
      return `${groupType}:${id}:${questionIds}`;
    }
    /** 组提交按钮或任意按钮文本命中已提交关键字。 */
    groupSubmitted(element) {
      const buttons = [
        ...element.querySelectorAll(
          '[data-ipublish-event-type="question-submit"], button, [role="button"]'
        )
      ];
      return buttons.some(
        (button) => SUBMITTED_KEYWORDS2.some((keyword) => textOf3(button).includes(keyword))
      );
    }
    /**
     * 阅读段落正文（仅 `rich_text_read_group`）：C-04/C-16 ——
     * 用 `domText(group)` 抽取组内全部正文（多段 `.editor-content` / 标题 / 表格），
     * 不再只取第一个 `.editor-content`；阈值对齐 Python `collect_passages`（>= 80）。
     */
    collectPassages(groups) {
      const out = [];
      for (const group of groups) {
        if (group.kind !== "skip" || group.type !== "rich_text_read_group") continue;
        const text = this.domText(group.element, { limit: 0 });
        if (text.length >= 80) out.push(text);
      }
      return out;
    }
    /**
     * 组方向：前置最多 12 个段落兄弟 + 首个标题 + 组内非小题正文。
     *
     * C-05/C-17：先定位 `[data-lexical-node-type="question-block"]`，按
     * `data-lexical-node-type` 识别前置块（兼容旧夹具的 class 命名），
     * 遇到第一个不匹配的兄弟/其它题组立即停止；总长上限 12000。
     */
    groupDirection(element) {
      const parts = [];
      const block = element.closest('[data-lexical-node-type="question-block"]') ?? element;
      for (let sibling = block.previousElementSibling; sibling && parts.length < 12; sibling = sibling.previousElementSibling) {
        if (sibling.matches(GROUP_SELECTOR2) || sibling.querySelector(GROUP_SELECTOR2)) break;
        const nodeType = attr2(sibling, "data-lexical-node-type");
        const matchesType = /^(?:base-paragraph|paragraph|highlight-block|table|list)$/i.test(
          nodeType
        );
        const matchesTag = /^(?:P|TABLE|UL|OL|BLOCKQUOTE)$/.test(sibling.tagName);
        const matchesClass = /(?:base-paragraph|paragraph|highlight-block|table|list)/i.test(
          classOf2(sibling)
        );
        if (!matchesType && !matchesTag && !matchesClass) break;
        const text = this.domText(sibling, { limit: 12e3 });
        if (text) parts.unshift(text);
      }
      for (const title of element.querySelectorAll(
        '[class*="title-content"], [class*="titleContent"]'
      )) {
        if (title.closest(QUESTION_NODE_SELECTOR)) continue;
        const text = textOf3(title);
        if (text) {
          parts.push(text);
          break;
        }
      }
      for (const content of element.querySelectorAll(".editor-content")) {
        if (content.closest(QUESTION_NODE_SELECTOR)) continue;
        if (content.closest(GROUP_SELECTOR2) !== element) continue;
        const text = this.domText(content, { limit: 12e3 });
        if (text) parts.push(text);
      }
      const merged = [...new Set(parts.filter(Boolean))].join("\n");
      return cleanPublishText(merged).slice(0, 12e3);
    }
    /** 已有作答检测（严格按 `test_publish_quiz.py` 契约）。 */
    hasExistingAnswer(groupEl, kind) {
      if (kind === "choice" || kind === "true_false") {
        const options = [
          ...groupEl.querySelectorAll(
            '[data-option-value], [class*="answer_option"], [role="radio"][aria-posinset], [role="checkbox"]'
          )
        ];
        return options.some((option) => isSelectedElement(option));
      }
      if (kind === "fill") {
        for (const input of groupEl.querySelectorAll("input, textarea")) {
          if (String(input.value ?? "").trim()) return true;
        }
        for (const blank of groupEl.querySelectorAll("[data-dig-empty-id]")) {
          const text = textOf3(blank);
          if (text && !isDropdownPlaceholder(text)) return true;
        }
        return false;
      }
      if (kind === "dropdown") {
        for (const trigger of this.dropdownTriggers(groupEl)) {
          if (trigger.tagName === "SELECT") {
            const select = trigger;
            const selected = select.options?.[select.selectedIndex]?.textContent ?? "";
            if (!isDropdownPlaceholder(selected)) return true;
            if (String(select.value ?? "").trim()) return true;
          } else {
            const value = textOf3(trigger);
            if (value && !isDropdownPlaceholder(value)) return true;
          }
        }
        return false;
      }
      if (kind === "text") {
        for (const field of groupEl.querySelectorAll('textarea, input:not([type="hidden"])')) {
          if (attr2(field, "placeholder") === "请输入") continue;
          if (String(field.value ?? "").trim()) return true;
        }
        return false;
      }
      if (kind === "link_match") {
        return groupEl.querySelectorAll(".react-flow__edge").length > 0;
      }
      if (kind === "record") {
        for (const audio of groupEl.querySelectorAll("audio[src]")) {
          if (audio.closest(SAMPLE_AUDIO_SELECTOR)) continue;
          const src = attr2(audio, "src");
          if (/^https?:\/\//i.test(src) && !src.includes("sample")) return true;
        }
        return false;
      }
      return false;
    }
    /** 下拉空位触发器（v3 选择器顺序）。 */
    dropdownTriggers(groupEl) {
      const blanks = [...groupEl.querySelectorAll("span[data-dig-empty-id]")];
      const triggers = [];
      const seen = /* @__PURE__ */ new Set();
      for (const blank of blanks) {
        const local = first2(blank, [
          '[class*="selectTrigger"]',
          '[class*="digEmptySelectView"]',
          '[role="combobox"]',
          '[class*="select"]',
          "select"
        ], this.win);
        const fallback = local ?? blank;
        if (!seen.has(fallback)) {
          seen.add(fallback);
          triggers.push(fallback);
        }
      }
      if (triggers.length) return triggers;
      for (const element of queryAll2(
        groupEl,
        '[class*="selectTrigger"], [class*="digEmptySelectView"], [role="combobox"], select',
        this.win
      )) {
        if (element.closest('[class*="select"]') !== element && element.closest(".ant-select")) continue;
        if (seen.has(element)) continue;
        seen.add(element);
        triggers.push(element);
      }
      return triggers;
    }
    /**
     * 题干：`.editor-content`（跳过答案解析、选项与题目噪声）。
     *
     * C-03：`limit = 0` 表示不截断（翻译/写作长题干）；默认上限提升到 4000。
     * `skipClass` 用子串匹配（`[class*="..."]`），与 Python `contains(@class, ...)` 一致。
     */
    stemText(node, skipClass = "", limit = 4e3) {
      const candidates = [...node.querySelectorAll(".editor-content")].filter(
        (content) => !content.closest('[class*="q-answer-and-analysis"]') && !content.closest('[class*="options"]') && !content.closest('[class*="answer_option"]') && !content.closest('[class*="strongListView"]') && !content.closest("[data-ipublish-event-type]") && (!skipClass || !content.closest(`[class*="${skipClass}"]`))
      );
      const parts = [];
      for (const content of candidates) {
        const text = this.domText(content, { limit: 0 });
        if (text && !parts.includes(text)) parts.push(text);
      }
      const raw = parts.length ? parts.join("\n\n") : this.domText(node, { limit: 0 });
      const cleaned = cleanStemText(raw);
      return limit > 0 ? cleaned.slice(0, limit) : cleaned;
    }
    /**
     * `_dom_text`：克隆清理 + 递归取文本（C-08）。
     *
     * 块级元素前后插入 `\n`，`TD/TH` 用 `' | '` 分隔，`BR` 换成换行；
     * 表格/段落结构不再被压平成一整行。
     */
    domText(node, numberedOrOptions = false) {
      const options = typeof numberedOrOptions === "boolean" ? { numbered: numberedOrOptions } : numberedOrOptions;
      const limit = options.limit ?? 4e3;
      const clone = node.cloneNode(true);
      for (const remove of clone.querySelectorAll(
        '[class*="options"], [class*="ListView"], [class*="shortAnswerWrap"], textarea, input, button, [data-ipublish-event-type], [class*="answerPreview"], [class*="upload"], [class*="title-content"], [data-option-value], [class*="answerContent"], audio, video, script, style, [aria-hidden="true"]'
      )) {
        remove.remove();
      }
      if (options.numbered) {
        let index = 0;
        for (const blank of clone.querySelectorAll("span[data-dig-empty-id]")) {
          index += 1;
          blank.textContent = `(${index})`;
        }
      }
      const cleaned = cleanPublishText(nodeText(clone));
      return limit > 0 ? cleaned.slice(0, limit) : cleaned;
    }
    _questionType(node) {
      return attr2(node.querySelector("[data-ipublish-question-type]"), "data-ipublish-question-type") || attr2(node, "data-ipublish-question-type");
    }
    _optionLetter(option, index) {
      const explicit = attr2(option, "data-option-value");
      if (/^[A-Za-z]$/.test(explicit)) return explicit.toUpperCase();
      const label = first2(option, [
        '[class*="option-label"]',
        '[class*="optionLabel"]',
        '[class*="index"]',
        ".caption"
      ], this.win);
      const raw = textOf3(label).replace(/[.、)\]]/g, "").trim();
      if (/^[A-Za-z]$/.test(raw)) return raw.toUpperCase();
      return String.fromCharCode(65 + index);
    }
    _optionText(option, letter) {
      const body = first2(option, [".editor-content", ".component-htmlview", "p"], this.win);
      const text = textOf3(body ?? option);
      return cleanText(text.replace(new RegExp(`^${letter}\\s*[.、)\\]:：]\\s*`, "i"), ""));
    }
    /**
     * C-06：先按 `[class*="strongListView"]` 行解析选项（Python `_choice_options`），
     * 字母取 `[class*="strongItem"]`，正文取首个 `.editor-content`。
     */
    _strongListOptions(node) {
      const rows = queryAll2(node, '[class*="strongListView"]', this.win);
      const options = [];
      rows.forEach((row, index) => {
        const letterElement = first2(row, ['[class*="strongItem"]'], this.win);
        if (!letterElement) return;
        const rawLetter = textOf3(letterElement).replace(/[.、):：\s]/g, "");
        const letter = /^[A-Za-z]$/.test(rawLetter) ? rawLetter.toUpperCase() : String.fromCharCode(65 + index);
        const content = first2(row, [".editor-content"], this.win);
        const text = content ? textOf3(content) : cleanText(
          textOf3(row).replace(
            new RegExp(`^${letter.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*[.、)\\]:：]\\s*`, "i"),
            ""
          )
        );
        const classes = `${classOf2(letterElement)} ${classOf2(row)}`;
        options.push({
          letter,
          text,
          element: letterElement,
          is_selected: isSelectedCssClasses(classes, { includeSeleToken: true })
        });
      });
      return options;
    }
    _parseChoiceQuestion(node, group) {
      const evaluation = group.type === "evaluation_group" || /evaluation/i.test(this._questionType(node)) || Boolean(node.querySelector('[role="radio"][aria-posinset]'));
      if (evaluation) {
        const radios = queryAll2(
          node.matches('[role="radio"][aria-posinset]') ? node : node.querySelectorAll('[role="radio"][aria-posinset]').length ? node : group.element,
          '[role="radio"][aria-posinset], [role="radio"]',
          this.win
        );
        const labels = queryAll2(group.element, '[class*="q-rates_title__"]', this.win).map(
          (label) => textOf3(label)
        );
        const options2 = radios.map((radio, index) => {
          const posinset = Number(attr2(radio, "aria-posinset") || index + 1);
          const text = textOf3(radio);
          const label = index === 0 ? labels[0] ?? "" : index === radios.length - 1 ? labels[labels.length - 1] ?? labels[0] ?? "" : "";
          return {
            letter: String.fromCharCode(64 + posinset),
            text: cleanText(`${index === 0 || index === radios.length - 1 ? `${text} (${label})` : text}`),
            element: radio,
            is_selected: attr2(radio, "aria-checked") === "true"
          };
        });
        return {
          number: 0,
          text: this.stemText(node),
          q_type: "SINGLE_CHOICE" /* SINGLE_CHOICE */,
          element: node,
          options: options2,
          blank_count: 1,
          is_evaluation: true,
          group_kind: group.kind,
          group_type: group.type,
          question_id: attr2(node, "data-question-id") || void 0
        };
      }
      let options = this._strongListOptions(node);
      if (!options.length) {
        const rawOptions = queryAll2(
          node,
          '[data-option-value], [class*="answer_option"]',
          this.win
        ).length ? queryAll2(node, '[data-option-value], [class*="answer_option"]', this.win) : queryAll2(group.element, '[data-option-value], [class*="answer_option"]', this.win);
        options = rawOptions.filter((option) => {
          const nested = rawOptions.filter(
            (other) => other !== option && option.contains(other)
          );
          if (!nested.length) return true;
          return !option.matches("[data-option-value]");
        }).map((option, index) => {
          const letter = this._optionLetter(option, index);
          return {
            letter,
            text: this._optionText(option, letter),
            element: option,
            is_selected: isSelectedElement(option)
          };
        });
      }
      const multiple = /multiple|multi_choice/i.test(group.type) || /multiple|multi_choice/i.test(this._questionType(node)) || Boolean(node.querySelector('input[type="checkbox"], [role="checkbox"]'));
      return {
        number: 0,
        text: this.stemText(node) || this.domText(node, { limit: 0 }) || this.stemText(group.element),
        q_type: multiple ? "MULTIPLE_CHOICE" /* MULTIPLE_CHOICE */ : "SINGLE_CHOICE" /* SINGLE_CHOICE */,
        element: node,
        options,
        blank_count: 1,
        group_kind: group.kind,
        group_type: group.type,
        question_id: attr2(node, "data-question-id") || void 0
      };
    }
    /**
     * C-22：判断题只保留能映射到 T/F 的行（且至少 2 行时严格过滤）；
     * 题干排除 `answer_shortAnswerWrap` 与 `answer_option`。
     */
    _parseTrueFalse(node, group) {
      const rawOptions = queryAll2(
        node,
        '[data-option-value], [class*="answer_option"]',
        this.win
      );
      const parsed = rawOptions.map((option, index) => {
        const letter = this._optionLetter(option, index);
        const text = this._optionText(option, letter);
        const upper = text.toUpperCase();
        let mapped = "";
        if (/^(TRUE|T|正确|对|是)$/.test(upper) || upper.startsWith("TRUE")) mapped = "T";
        else if (/^(FALSE|F|错误|错|否)$/.test(upper) || upper.startsWith("FALSE")) mapped = "F";
        return { letter, mapped, text, option };
      });
      const valid = parsed.filter((row) => row.mapped);
      const options = [];
      for (const row of valid.length >= 2 ? valid : parsed) {
        const letter = row.mapped || row.letter;
        if (options.some((option) => option.letter === letter)) continue;
        options.push({
          letter,
          text: row.text,
          element: row.option,
          is_selected: isSelectedElement(row.option)
        });
      }
      return {
        number: 0,
        text: this.stemText(node, "answer_shortAnswerWrap") || this.stemText(group.element),
        q_type: "TRUE_FALSE" /* TRUE_FALSE */,
        element: node,
        options,
        blank_count: 1,
        group_kind: group.kind,
        group_type: group.type,
        question_id: attr2(node, "data-question-id") || void 0
      };
    }
    /** C-07：词库芯片 `[data-option-value]`（去重保序）。 */
    _bankedOptions(node) {
      const out = [];
      for (const chip of queryAllRaw2(node, "[data-option-value]")) {
        const value = attr2(chip, "data-option-value");
        if (value && !out.includes(value)) out.push(value);
      }
      return out;
    }
    _parseFillGroup(group, dropdown) {
      const nodes = questionNodes(group.element);
      const perNode = nodes.length > 1;
      const groupBankedOptions = this._bankedOptions(group.element);
      const out = [];
      for (const node of nodes) {
        const localBanked = this._bankedOptions(node);
        const bankedOptions = localBanked.length ? localBanked : groupBankedOptions;
        const blanks = queryAll2(node, "span[data-dig-empty-id]", this.win);
        const fields = queryAll2(node, 'input:not([type="hidden"]), textarea', this.win).filter(
          (field) => attr2(field, "placeholder") !== "请输入"
        );
        const triggers = dropdown ? this.dropdownTriggers(perNode ? node : group.element) : [];
        const blankCount = dropdown ? triggers.length || blanks.length : blanks.length || fields.length;
        if (!blankCount) continue;
        const inputs = [];
        for (let index = 0; index < blankCount; index += 1) {
          if (dropdown) {
            inputs.push(triggers[index] ?? blanks[index] ?? group.element);
            continue;
          }
          const blank = blanks[index];
          const local = (blank ? first2(blank, ['input:not([type="hidden"])', "textarea"], this.win) : null) ?? fields[index];
          if (local) inputs.push(local);
          else if (blank) inputs.push(blank);
        }
        const bankedBlanks = inputs.map((input, index) => ({
          index,
          id: attr2(input, "data-dig-empty-id") || attr2(blanks[index], "data-dig-empty-id"),
          hint: ""
        }));
        out.push({
          number: 0,
          text: this.domText(node, true) || this.stemText(node),
          q_type: dropdown ? "DROPDOWN_SELECT" /* DROPDOWN_SELECT */ : "FILL_IN" /* FILL_IN */,
          element: node,
          inputs,
          banked_blanks: bankedBlanks,
          ...bankedOptions.length ? { banked_options: bankedOptions } : {},
          blank_count: blankCount,
          actual_inputs: fields.length,
          blank_ids: bankedBlanks.map((blank) => String(blank.id ?? "")),
          group_kind: group.kind,
          group_type: group.type,
          question_id: attr2(node, "data-question-id") || void 0
        });
      }
      if (!out.length) {
        const blanks = queryAll2(group.element, "span[data-dig-empty-id]", this.win);
        const fields = queryAll2(
          group.element,
          'input:not([type="hidden"]), textarea',
          this.win
        ).filter((field) => attr2(field, "placeholder") !== "请输入");
        const triggers = dropdown ? this.dropdownTriggers(group.element) : [];
        const count = dropdown ? triggers.length || blanks.length : blanks.length || fields.length;
        if (count) {
          const inputs = dropdown ? triggers : Array.from({ length: count }, (_, index) => blanks[index] ?? fields[index]).filter(
            (element) => Boolean(element)
          );
          out.push({
            number: 0,
            text: this.domText(group.element, true) || this.stemText(group.element),
            q_type: dropdown ? "DROPDOWN_SELECT" /* DROPDOWN_SELECT */ : "FILL_IN" /* FILL_IN */,
            element: group.element,
            inputs,
            banked_blanks: inputs.map((input, index) => ({
              index,
              id: attr2(input, "data-dig-empty-id") || attr2(blanks[index], "data-dig-empty-id")
            })),
            ...groupBankedOptions.length ? { banked_options: groupBankedOptions } : {},
            blank_count: count,
            actual_inputs: fields.length,
            blank_ids: blanks.map((blank) => attr2(blank, "data-dig-empty-id")),
            group_kind: group.kind,
            group_type: group.type
          });
        }
      }
      return out;
    }
    _parseText(group) {
      const nodes = questionNodes(group.element);
      const perNode = nodes.length > 1;
      const out = [];
      for (const node of nodes) {
        const fields = queryAll2(node, 'textarea, input:not([type="hidden"])', this.win).filter(
          (field) => attr2(field, "placeholder") !== "请输入"
        );
        if (!fields.length) continue;
        out.push({
          number: 0,
          // C-03：翻译/写作/简答题题干绝不截断（`limit = 0`）
          text: this.stemText(node, "", 0) || this.stemText(group.element, "", 0),
          q_type: "TEXT" /* TEXT */,
          element: node,
          inputs: fields,
          blank_count: fields.length,
          actual_inputs: fields.length,
          group_kind: group.kind,
          group_type: group.type,
          question_id: attr2(node, "data-question-id") || void 0
        });
        if (!perNode) break;
      }
      return out;
    }
    _linkLabel(text, numbered) {
      return cleanText(
        String(text ?? "").replace(
          numbered ? /^\s*\d{1,2}\s*[.、:：)）]\s+/ : /^\s*[A-Za-z]\s*[.、:：)）]\s+/,
          ""
        )
      );
    }
    /**
     * `LINK_MATCH`：等待所有 `.react-flow__node` 渲染出文本。
     *
     * 对齐 Python `_link_nodes`（`LINK_NODE_WAIT_SECONDS = 12`）：超时后仍返回当前节点，
     * 由调用方用 `_parseLinkMatch` 保留空文本占位，避免下标错位。
     */
    async waitLinkNodes(groupEl, timeoutMs = 12e3, pollMs = 300, signal) {
      const nodes = [...groupEl.querySelectorAll(".react-flow__node")];
      if (!nodes.length) return false;
      const ready = () => nodes.every((node) => cleanText(node.textContent ?? "") !== "");
      if (ready()) return true;
      const timeout = Math.max(0, timeoutMs);
      const interval = Math.max(1, Math.trunc(pollMs));
      const maxAttempts = Math.max(1, Math.ceil(timeout / interval) + 1);
      const start = this._now();
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        if ((signal ?? this.signal)?.aborted) return ready();
        if (this._now() - start >= timeout) break;
        try {
          await this._sleep(interval);
        } catch {
          break;
        }
        if (ready()) return true;
      }
      return ready();
    }
    _parseLinkMatch(group) {
      const nodes = queryAllRaw2(group.element, ".react-flow__node");
      if (nodes.length < 2) return [];
      const prompts = [];
      const options = [];
      nodes.forEach((node, index) => {
        const side = attr2(node.querySelector(".react-flow__handle"), "data-handlepos");
        const text = cleanText(node.textContent ?? "") || `#${index + 1}`;
        if (side === "right") prompts.push({ text, element: node });
        else if (side === "left") options.push({ text, element: node });
      });
      if (!prompts.length || !options.length) return [];
      const linkItems = [
        ...prompts.map((prompt, index) => ({
          id: attr2(prompt.element, "data-id") || `prompt-${index}`,
          side: "right",
          text: this._linkLabel(prompt.text, true)
        })),
        ...options.map((option, index) => ({
          id: attr2(option.element, "data-id") || `option-${index}`,
          side: "left",
          text: this._linkLabel(option.text, false)
        }))
      ];
      const optionItems = options.map((option, index) => ({
        letter: String.fromCharCode(65 + index),
        text: this._linkLabel(option.text, false),
        element: option.element
      }));
      return [
        {
          number: 0,
          text: this.stemText(group.element) || this.groupDirection(group.element),
          q_type: "LINK_MATCH" /* LINK_MATCH */,
          element: group.element,
          link_items: linkItems,
          options: optionItems,
          blank_count: prompts.length,
          node_count: nodes.length,
          group_kind: group.kind,
          group_type: group.type
        }
      ];
    }
    _parseRecord(group) {
      const nodes = questionNodes(group.element);
      const sampleAudios = queryAllRaw2(group.element, SAMPLE_AUDIO_SELECTOR).map((audio) => attr2(audio, "src")).filter(Boolean);
      const prepText = textOf3(
        group.element.querySelector('[class*="i-record-count-down_title-wrapper"]')
      );
      const prepMatch = /准备时长\s*(\d{2})\s*:\s*(\d{2})/.exec(prepText);
      const prepSeconds = prepMatch ? Number(prepMatch[1]) * 60 + Number(prepMatch[2]) : 0;
      const hideTextGroup = group.type === "oral_sentence_scoop_group" || group.type === "oral_personal_state_group";
      const out = [];
      for (const node of nodes) {
        const localAudios = queryAllRaw2(node, SAMPLE_AUDIO_SELECTOR).map((audio) => attr2(audio, "src")).filter(Boolean);
        const stem = this.stemText(node);
        const itemText2 = hideTextGroup && !localAudios.length ? "" : stem;
        const items = localAudios.length ? localAudios.map((url) => ({ url, text: itemText2, group_type: group.type })) : [{ url: "", text: itemText2, group_type: group.type }];
        out.push({
          number: 0,
          text: stem || this.stemText(group.element),
          q_type: "RECORD" /* RECORD */,
          element: node,
          record_items: items,
          blank_count: 1,
          sample_audio: localAudios,
          prep_seconds: prepSeconds,
          needs_speech_script: items.every(
            (item) => !String(item.url ?? "").trim() && !String(item.text ?? "").trim()
          ),
          group_kind: group.kind,
          group_type: group.type,
          question_id: attr2(node, "data-question-id") || void 0
        });
      }
      if (!out.length) {
        const stem = this.stemText(group.element);
        const itemText2 = hideTextGroup && !sampleAudios.length ? "" : stem;
        const items = sampleAudios.length ? sampleAudios.map((url) => ({ url, text: itemText2, group_type: group.type })) : [{ url: "", text: itemText2, group_type: group.type }];
        out.push({
          number: 0,
          text: stem,
          q_type: "RECORD" /* RECORD */,
          element: group.element,
          record_items: items,
          blank_count: 1,
          sample_audio: sampleAudios,
          prep_seconds: prepSeconds,
          needs_speech_script: items.every(
            (item) => !String(item.url ?? "").trim() && !String(item.text ?? "").trim()
          ),
          group_kind: group.kind,
          group_type: group.type
        });
      }
      return out;
    }
    /**
     * C-14：`sequence_group` 按 `[data-question-id]` 逐小题拆分（Python `_parse_sequence`），
     * 每个节点独立成一道 SORTING 题，选项字母按节点内 DOM 顺序编号。
     */
    _parseSorting(group) {
      const nodes = questionNodes(group.element);
      const out = [];
      for (const node of nodes) {
        const rows = queryAll2(node, "[data-optionid][data-index]", this.win).sort(
          (left, right) => Number(attr2(left, "data-index")) - Number(attr2(right, "data-index"))
        );
        if (!rows.length) continue;
        const options = rows.map((row, index) => ({
          letter: String.fromCharCode(65 + index),
          text: this.domText(row) || textOf3(row),
          element: row
        }));
        out.push({
          number: 0,
          text: this.stemText(group.element) || this.groupDirection(group.element),
          q_type: "SORTING" /* SORTING */,
          element: node,
          options,
          blank_count: rows.length,
          sort_rows: rows.map((row, index) => ({
            option_id: attr2(row, "data-optionid"),
            index: Number(attr2(row, "data-index")),
            element: row
          })),
          group_kind: group.kind,
          group_type: group.type,
          question_id: attr2(node, "data-question-id") || void 0
        });
      }
      return out;
    }
    /** 解析单个题组；不支持/空组返回 `[]`。小题号从 1 递增（Python `start_number=1`）。 */
    parseGroup(groupRef) {
      const parsed = this._parseGroup(groupRef);
      return parsed.map((question, index) => ({ ...question, number: index + 1 }));
    }
    _parseGroup(groupRef) {
      const group = groupRef;
      switch (group.kind) {
        case "choice": {
          const nodes = questionNodes(group.element);
          return nodes.map((node) => this._parseChoiceQuestion(node, group));
        }
        case "true_false": {
          const nodes = questionNodes(group.element);
          return nodes.map((node) => this._parseTrueFalse(node, group));
        }
        case "fill":
          return this._parseFillGroup(group, false);
        case "dropdown":
          return this._parseFillGroup(group, true);
        case "text":
          return this._parseText(group);
        case "link_match":
          return this._parseLinkMatch(group);
        case "record":
          return this._parseRecord(group);
        case "sorting":
          return this._parseSorting(group);
        default:
          return [];
      }
    }
  };

  // src/browser/domSnapshot.ts
  var PAGE_STRUCTURE_SNAPSHOT_VERSION = 1;
  var SNAPSHOT_RECENT_LOG_LIMIT = 50;
  var SNAPSHOT_HTML_LIMIT_BYTES = 160 * 1024;
  var TEXT_NODE_LIMIT = 800;
  var CORE_SELECTOR = [
    ".layout-container",
    ".layoutBody-container",
    ".question-common-course-page",
    '[class*="unitTabScrollContainer"]',
    "[data-ipublish-question-group-type]"
  ].join(", ");
  var DROP_SELECTOR = "#unipus-ai-helper-host, script, style, noscript";
  var DATA_URI_RE = /data:[^\s"'<>()]+/gi;
  var HAS_DATA_URI_RE = /data:/i;
  function safeDocument2(doc) {
    if (doc) return doc;
    return typeof document !== "undefined" ? document : null;
  }
  function windowOf2(doc) {
    try {
      return doc?.defaultView ?? null;
    } catch {
      return null;
    }
  }
  function currentHref2(win) {
    try {
      return String(win?.location?.href ?? "");
    } catch {
      return "";
    }
  }
  function textOf4(element) {
    if (!element) return "";
    return cleanText(elementText(element));
  }
  function queryAll3(root, selector) {
    if (!root) return [];
    try {
      return [...root.querySelectorAll(selector)];
    } catch {
      return [];
    }
  }
  function isV3Kind(pageKind) {
    return pageKind === "player_v3_shell" || pageKind === "player_v3_frame" || pageKind === "player_v3_quiz_frame";
  }
  function questionSummary(question) {
    const blanks = question.banked_blanks ?? [];
    return {
      number: Number(question.number) || 0,
      q_type: String(question.q_type ?? ""),
      textSnippet: cleanText(question.text ?? "").slice(0, 160),
      optionCount: (question.options ?? []).length,
      inputCount: Array.isArray(question.inputs) ? question.inputs.length : 0,
      blankCount: Number(question.blank_count) || blanks.length || 0,
      hasHint: blanks.some((blank) => Boolean(String(blank?.hint ?? "").trim()))
    };
  }
  function captureV2(doc, win) {
    const parser = new V2QuestionParser({ win });
    let questions = [];
    try {
      questions = parser.parseAll(doc);
    } catch {
      questions = [];
    }
    let containerCount = 0;
    try {
      containerCount = parser.findContainers(doc).length;
    } catch {
      containerCount = 0;
    }
    let needsAnswer = false;
    try {
      needsAnswer = parser.pageNeedsAnswer(doc).needsAnswer;
    } catch {
      needsAnswer = false;
    }
    const submit = findVisibleSubmitButton(doc);
    const next = findNextPageButton(doc);
    return {
      containerCount,
      incomplete: Boolean(parser.incomplete),
      pageNeedsAnswer: needsAnswer,
      directions: extractDirectionsFromPage(doc).slice(0, 400),
      submitButton: { found: Boolean(submit), text: textOf4(submit).slice(0, 60) },
      nextPageButton: { found: Boolean(next), text: textOf4(next).slice(0, 60) },
      questions: questions.map(questionSummary)
    };
  }
  function captureV3(doc, win, secrets) {
    const parser = new PublishQuestionParser({ win, doc });
    let groups = [];
    try {
      groups = parser.collectGroups(doc).map((group) => ({
        type: String(group.type ?? ""),
        kind: String(group.kind ?? ""),
        submitted: parser.groupSubmitted(group.element),
        questionCount: queryAll3(group.element, "[data-question-id]").length,
        key: parser.groupKey(group.element, group.type)
      }));
    } catch {
      groups = [];
    }
    let iframeSrc = "";
    try {
      const frame = findPublishIframe(doc);
      iframeSrc = redactErrorText(frame?.getAttribute("src") ?? "", [...secrets]);
    } catch {
      iframeSrc = "";
    }
    return { iframeSrc, groups };
  }
  function pickCoreElement(doc) {
    const candidates = queryAll3(doc, CORE_SELECTOR);
    if (!candidates.length) return doc.body ?? doc.documentElement ?? null;
    let best = candidates[0];
    let bestScore = -1;
    for (const candidate of candidates) {
      let score = 0;
      for (const other of candidates) {
        if (other === candidate) continue;
        if (candidate.contains(other)) score += 1;
      }
      if (score > bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
    if (bestScore <= 0 && candidates.length > 1) {
      let common = candidates[0].parentElement;
      while (common && !candidates.every((candidate) => common.contains(candidate))) {
        common = common.parentElement;
      }
      if (common) return common;
    }
    return best;
  }
  function shrinkSvg(svg) {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute("data-snapshot-omitted", "children");
  }
  function sanitizeClone(root) {
    for (const element of queryAll3(root, DROP_SELECTOR)) {
      element.remove();
    }
    for (const svg of queryAll3(root, "svg")) {
      shrinkSvg(svg);
    }
    const walkerWin = root.ownerDocument?.defaultView ?? null;
    const SHOW_TEXT = walkerWin?.NodeFilter?.SHOW_TEXT ?? 4;
    for (const element of [root, ...queryAll3(root, "*")]) {
      for (const attribute of [...element.attributes]) {
        const name = attribute.name.toLowerCase();
        if (name.startsWith("on")) {
          element.removeAttribute(attribute.name);
          continue;
        }
        if (HAS_DATA_URI_RE.test(attribute.value)) {
          element.setAttribute(attribute.name, attribute.value.replace(DATA_URI_RE, "<data-uri>"));
        }
      }
    }
    const doc = root.ownerDocument;
    if (doc && typeof doc.createTreeWalker === "function") {
      try {
        const walker = doc.createTreeWalker(root, SHOW_TEXT);
        let node = walker.nextNode();
        while (node) {
          let value = node.nodeValue ?? "";
          if (HAS_DATA_URI_RE.test(value)) {
            value = value.replace(DATA_URI_RE, "<data-uri>");
          }
          if (value.length > TEXT_NODE_LIMIT) {
            value = `${value.slice(0, TEXT_NODE_LIMIT)}…[truncated ${value.length - TEXT_NODE_LIMIT}]`;
          }
          if (value !== node.nodeValue) node.nodeValue = value;
          node = walker.nextNode();
        }
      } catch {
      }
    }
  }
  function byteLength(text) {
    try {
      return new TextEncoder().encode(text).length;
    } catch {
      return text.length;
    }
  }
  function captureSanitizedHtml(doc, limitBytes = SNAPSHOT_HTML_LIMIT_BYTES) {
    const core = pickCoreElement(doc);
    if (!core) return "";
    try {
      const clone = core.cloneNode(true);
      sanitizeClone(clone);
      const html = clone.outerHTML;
      if (byteLength(html) <= limitBytes) return html;
      const encoder = new TextEncoder();
      const truncated = encoder.encode(html).slice(0, limitBytes);
      let text = "";
      try {
        text = new TextDecoder("utf-8", { fatal: false }).decode(truncated);
      } catch {
        text = html.slice(0, limitBytes);
      }
      return `${text}
<!-- truncated: ${byteLength(html)} bytes > ${limitBytes} bytes -->`;
    } catch {
      return "";
    }
  }
  function recentLogs(logs) {
    if (!logs || !logs.length) return [];
    return logs.slice(-SNAPSHOT_RECENT_LOG_LIMIT).map((entry) => ({ ...entry }));
  }
  function capturePageStructureSnapshot(options = {}) {
    const doc = safeDocument2(options.doc);
    const win = options.win ?? windowOf2(doc);
    const secrets = (options.secrets ?? []).map((secret) => String(secret ?? "")).filter(Boolean);
    const url = redactErrorText(currentHref2(win), secrets);
    const pageKind = options.pageKind ?? (doc ? classifyPage(url, doc) : "other");
    const capturedAt = (options.now?.() ?? /* @__PURE__ */ new Date()).toISOString();
    let viewport = { width: 0, height: 0 };
    try {
      viewport = {
        width: Math.trunc(Number(win?.innerWidth) || 0),
        height: Math.trunc(Number(win?.innerHeight) || 0)
      };
    } catch {
      viewport = { width: 0, height: 0 };
    }
    return {
      version: PAGE_STRUCTURE_SNAPSHOT_VERSION,
      capturedAt,
      url,
      pageKind: String(pageKind),
      title: cleanText(doc?.title ?? "").slice(0, 200),
      viewport,
      v2: doc && !isV3Kind(String(pageKind)) ? captureV2(doc, win) : null,
      v3: doc && isV3Kind(String(pageKind)) ? captureV3(doc, win, secrets) : null,
      officialAnswer: options.officialAnswer ? { ...options.officialAnswer } : null,
      recentLogs: recentLogs(options.logs),
      sanitizedHtml: doc ? captureSanitizedHtml(doc, options.htmlLimitBytes) : ""
    };
  }

  // src/api/speechApi.ts
  var AUDIO_REFERER = "https://ucontent.unipus.cn/";
  function defaultSpeechTransport() {
    return async (request) => {
      const response = await gmRequestPromise({
        method: request.method,
        url: request.url,
        headers: request.headers,
        data: request.data,
        timeout: Math.max(1, Math.round((request.timeout ?? 60) * 1e3)),
        responseType: request.responseType ?? "text"
      });
      return {
        status: response.status,
        text: response.text,
        response: response.response,
        finalUrl: response.finalUrl
      };
    };
  }
  function toArrayBuffer(value) {
    if (ArrayBuffer.isView(value)) {
      return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength);
    }
    if (value && Object.prototype.toString.call(value) === "[object ArrayBuffer]") {
      return value;
    }
    return null;
  }
  function baseUrlOf(value) {
    return String(value ?? "").replace(/\/+$/, "");
  }
  function authHeaders(apiKey) {
    const key = String(apiKey ?? "").trim();
    return key ? { Authorization: `Bearer ${key}` } : {};
  }
  var AudioTranscriber = class {
    transcriptCache;
    enabled;
    _config;
    _transport;
    _log;
    constructor(config, deps = {}) {
      this._config = config;
      this._transport = deps.transport ?? defaultSpeechTransport();
      this._log = deps.log ?? (() => void 0);
      this.transcriptCache = deps.cache ?? /* @__PURE__ */ new Map();
      this.enabled = Boolean(
        config.stt_enabled && baseUrlOf(config.stt_base_url) && String(config.stt_api_key ?? "").trim() && String(config.stt_model ?? "").trim()
      );
    }
    clearCache() {
      this.transcriptCache.clear();
    }
    _cacheKey(audioUrl) {
      return String(audioUrl ?? "").split("#")[0];
    }
    async _download(url) {
      const response = await this._transport({
        url,
        method: "GET",
        headers: { Referer: AUDIO_REFERER },
        responseType: "arraybuffer",
        timeout: 30
      });
      if (response.status < 200 || response.status >= 300) return null;
      return toArrayBuffer(response.response);
    }
    _buildFormData(bytes, language) {
      if (typeof FormData === "undefined") {
        throw new Error("当前环境不支持 multipart/form-data");
      }
      const form = new FormData();
      form.append("model", String(this._config.stt_model ?? "whisper-1"));
      form.append("language", language || "en");
      const blob = typeof Blob !== "undefined" ? new Blob([bytes], { type: "audio/mpeg" }) : bytes;
      form.append("file", blob, "audio.mp3");
      return form;
    }
    /** 未启用/失败 → `''`（调用方据此阻断提交），成功 → 文本并写缓存。 */
    async transcribe(audioUrl, language = "en") {
      const key = this._cacheKey(audioUrl);
      if (key && this.transcriptCache.has(key)) {
        this._log("       使用缓存的识别结果");
        return this.transcriptCache.get(key) ?? "";
      }
      if (!this.enabled) {
        this._log("       未启用在线音频转写（stt_enabled / stt_base_url / stt_api_key 未配置）");
        return "";
      }
      try {
        const bytes = await this._download(key);
        if (!bytes) {
          this._log("       下载音频失败");
          return "";
        }
        const form = this._buildFormData(bytes, language);
        const response = await this._transport({
          url: `${baseUrlOf(this._config.stt_base_url)}/audio/transcriptions`,
          method: "POST",
          headers: authHeaders(this._config.stt_api_key),
          data: form,
          timeout: 120
        });
        if (response.status < 200 || response.status >= 300) {
          this._log(`       识别失败（HTTP ${response.status}）`);
          return "";
        }
        let text = "";
        try {
          const payload = JSON.parse(response.text);
          const raw = payload.text ?? payload.transcription;
          text = typeof raw === "string" ? raw.trim() : "";
        } catch {
          this._log("       识别失败（响应不是 JSON）");
          return "";
        }
        if (!text) {
          this._log("       音频转写为空");
          return "";
        }
        if (key) this.transcriptCache.set(key, text);
        this._log(`       识别成功 (${text.length} 字符)`);
        this._log(`       音频识别结果${text}`);
        return text;
      } catch (error) {
        this._log(`       识别失败：${error instanceof Error ? error.message : String(error)}`);
        return "";
      }
    }
  };
  var BAIDU_TTS_URL = "https://fanyi.baidu.com/gettts";
  var BAIDU_CHUNK_LIMIT = 300;
  var MIN_AUDIO_BYTES = 512;
  var YOUDAO_TTS_URL = "https://dict.youdao.com/dictvoice";
  var YOUDAO_FANYI_URL = "https://tts.youdao.com/fanyivoice";
  var YOUDAO_CHUNK_LIMIT = 170;
  function youdaoIsChinese(text) {
    const value = String(text ?? "");
    const cjk = (value.match(/[\u4e00-\u9fff]/g) ?? []).length;
    const latin = (value.match(/[A-Za-z]/g) ?? []).length;
    if (!cjk) return false;
    return cjk >= latin * 0.6;
  }
  function baiduUrl(text, chinese, speed = 3) {
    return `${BAIDU_TTS_URL}?lan=${chinese ? "zh" : "en"}&text=${encodeURIComponent(
      text
    )}&spd=${speed}&source=web`;
  }
  function youdaoUrl(text, british, chinese, endpoint = 0) {
    if (endpoint === 1) {
      return `${YOUDAO_FANYI_URL}?word=${encodeURIComponent(text)}&le=${chinese ? "zh" : "eng"}&keyfrom=speaker-target`;
    }
    const tail = chinese ? "&le=zh" : `&type=${british ? 1 : 2}`;
    return `${YOUDAO_TTS_URL}?audio=${encodeURIComponent(text)}${tail}`;
  }
  function youdaoChunks(text, limit = YOUDAO_CHUNK_LIMIT) {
    const value = String(text ?? "").trim();
    if (!value) return [];
    if (value.length <= limit) return [value];
    const sentences = value.split(/(?<=[.!?;:])\s+/);
    const chunks = [];
    let current = "";
    const push = (piece) => {
      const trimmed = piece.trim();
      if (trimmed) chunks.push(trimmed);
    };
    for (const sentence of sentences) {
      let rest = sentence;
      while (rest.length > limit) {
        if (current) {
          push(current);
          current = "";
        }
        let cut = rest.lastIndexOf(",", limit);
        if (cut < limit * 0.5) cut = rest.lastIndexOf(" ", limit);
        if (cut < limit * 0.5) cut = limit;
        push(rest.slice(0, cut));
        rest = rest.slice(cut).trim();
      }
      if (!rest) continue;
      if ((current ? `${current} ${rest}` : rest).length <= limit) {
        current = current ? `${current} ${rest}` : rest;
      } else {
        push(current);
        current = rest;
      }
    }
    push(current);
    return chunks;
  }
  function concatBuffers(buffers) {
    if (buffers.length === 1) return buffers[0];
    const total = buffers.reduce((sum, item) => sum + item.byteLength, 0);
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const buffer of buffers) {
      merged.set(new Uint8Array(buffer), offset);
      offset += buffer.byteLength;
    }
    return merged.buffer;
  }
  var SpeechSynthesizer = class _SpeechSynthesizer {
    static CACHE_LIMIT = 16;
    cache;
    _config;
    _transport;
    _log;
    _chunkGapMs;
    constructor(config, deps = {}) {
      this._config = config;
      this._transport = deps.transport ?? defaultSpeechTransport();
      this._log = deps.log ?? (() => void 0);
      this.cache = deps.cache ?? /* @__PURE__ */ new Map();
      this._chunkGapMs = Math.max(0, Number(deps.chunkGapMs ?? 350));
    }
    get size() {
      return this.cache.size;
    }
    clearCache() {
      this.cache.clear();
    }
    _cacheKey(text, voice, model) {
      return `${String(this._config.tts_engine ?? "off")}|${model}|${voice}|${text}`;
    }
    _remember(key, buffer) {
      if (!this.cache.has(key) && this.cache.size >= _SpeechSynthesizer.CACHE_LIMIT) {
        const oldest = this.cache.keys().next().value;
        if (oldest !== void 0) this.cache.delete(oldest);
      }
      this.cache.set(key, buffer);
    }
    /** 未配置/失败 → `null`。 */
    async synthesize(text, options = {}) {
      const value = String(text ?? "").trim();
      if (!value) return null;
      let engine = String(this._config.tts_engine ?? "off");
      if (engine === "off") {
        if (this._config.tts_auto_youdao !== true) {
          this._log("       TTS 已关闭，跳过合成");
          return null;
        }
        engine = "baidu";
        this._log("       TTS 未配置，自动改用百度免密钥发音");
      }
      const model = String(options.model ?? this._config.tts_model ?? "tts-1");
      const voice = String(options.voice ?? this._config.tts_voice ?? "alloy");
      const key = this._cacheKey(value, voice, model);
      const cached = this.cache.get(key);
      if (cached) return cached;
      if (engine === "baidu" || engine === "youdao") {
        let buffer = engine === "baidu" ? await this._baidu(value) : await this._youdao(value, voice);
        if (!buffer && this._config.tts_auto_youdao === true) {
          this._log(`       ${engine === "baidu" ? "有道" : "百度"}发音兜底重试`);
          buffer = engine === "baidu" ? await this._youdao(value, voice) : await this._baidu(value);
        }
        if (buffer) this._remember(key, buffer);
        return buffer;
      }
      let url = "";
      let body = null;
      if (engine === "custom") {
        url = String(this._config.tts_custom_url ?? "").trim();
        if (!url) {
          this._log("       自定义 TTS 地址为空，跳过合成");
          return null;
        }
        body = { text: value, voice, model };
      } else if (engine === "openai") {
        const base = baseUrlOf(this._config.tts_base_url);
        if (!base || !String(this._config.tts_api_key ?? "").trim()) {
          this._log("       OpenAI TTS 未配置 base_url / api_key，跳过合成");
          return null;
        }
        url = `${base}/audio/speech`;
        body = { model, input: value, voice, response_format: "mp3" };
      } else {
        this._log(`       未知 TTS 引擎：${engine}`);
        return null;
      }
      try {
        const headers = {
          "Content-Type": "application/json",
          ...authHeaders(this._config.tts_api_key)
        };
        const response = await this._transport({
          url,
          method: "POST",
          headers,
          data: JSON.stringify(body),
          responseType: "arraybuffer",
          timeout: 120
        });
        if (response.status < 200 || response.status >= 300) {
          this._log(`       TTS 合成失败（HTTP ${response.status}）`);
          return null;
        }
        const buffer = toArrayBuffer(response.response);
        if (!buffer || buffer.byteLength === 0) {
          this._log("       TTS 返回空音频");
          return null;
        }
        this._remember(key, buffer);
        return buffer;
      } catch (error) {
        this._log(`       TTS 合成失败：${error instanceof Error ? error.message : String(error)}`);
        return null;
      }
    }
    /**
     * 百度翻译发音：整句整段都念，免密钥。
     * 分片请求（≤300 字）并按 MP3 帧拼接；片间留 `chunkGapMs` 间隔，避免被限速回空音频。
     */
    async _baidu(text) {
      const chinese = youdaoIsChinese(text);
      const chunks = youdaoChunks(text, BAIDU_CHUNK_LIMIT);
      if (!chunks.length) return null;
      const buffers = [];
      for (const [index, chunk] of chunks.entries()) {
        if (index > 0) await this._sleep(this._chunkGapMs);
        const buffer = await this._baiduChunk(chunk, chinese);
        if (!buffer) {
          this._log(`       百度发音失败（第 ${index + 1}/${chunks.length} 段）`);
          return null;
        }
        buffers.push(buffer);
      }
      return concatBuffers(buffers);
    }
    /** 单片：空音频/5xx 时再试一次（百度限速时首个请求常常直接回 0 字节）。 */
    async _baiduChunk(chunk, chinese) {
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        if (attempt > 1) await this._sleep(Math.max(300, this._chunkGapMs));
        try {
          const response = await this._transport({
            url: baiduUrl(chunk, chinese),
            method: "GET",
            headers: {},
            responseType: "arraybuffer",
            timeout: 30
          });
          if (response.status >= 200 && response.status < 300) {
            const buffer = toArrayBuffer(response.response);
            if (buffer && buffer.byteLength >= MIN_AUDIO_BYTES) return buffer;
            this._log(`       百度发音返回空音频（第 ${attempt} 次，${chunk.length} 字）`);
          } else {
            this._log(`       百度发音失败（HTTP ${response.status}，第 ${attempt} 次）`);
          }
        } catch (error) {
          this._log(
            `       百度发音失败：${error instanceof Error ? error.message : String(error)}（第 ${attempt} 次）`
          );
        }
      }
      return null;
    }
    _sleep(ms) {
      if (ms <= 0) return Promise.resolve();
      return new Promise((resolve) => {
        setTimeout(resolve, ms);
      });
    }
    /**
     * 有道词典发音：`GET /dictvoice?audio=<text>&type=1|2|le=zh`，免密钥。
     * 只适合单词/短语（整句会 500），整句请走百度。
     */
    async _youdao(text, voice) {
      const british = /^(uk|gb|en-gb|british)$/i.test(voice.trim());
      const chinese = youdaoIsChinese(text);
      const chunks = youdaoChunks(text);
      if (!chunks.length) return null;
      const buffers = [];
      for (const chunk of chunks) {
        const buffer = await this._youdaoChunk(chunk, british, chinese);
        if (!buffer) return null;
        buffers.push(buffer);
      }
      return concatBuffers(buffers);
    }
    /** 单片请求：主接口 → 备用接口 → 主接口重试一次。 */
    async _youdaoChunk(chunk, british, chinese) {
      const plan = [0, 1, 0];
      for (const [attempt, endpoint] of plan.entries()) {
        const url = youdaoUrl(chunk, british, chinese, endpoint);
        const label = endpoint === 1 ? "备用接口" : "主接口";
        try {
          const response = await this._transport({
            url,
            method: "GET",
            headers: { Referer: "https://dict.youdao.com/" },
            responseType: "arraybuffer",
            timeout: 30
          });
          if (response.status >= 200 && response.status < 300) {
            const buffer = toArrayBuffer(response.response);
            if (buffer && buffer.byteLength >= 512) return buffer;
            this._log(`       有道发音返回空音频（${label}）`);
          } else {
            this._log(`       有道发音失败（HTTP ${response.status}，${label}）`);
          }
        } catch (error) {
          this._log(
            `       有道发音失败：${error instanceof Error ? error.message : String(error)}（${label}）`
          );
        }
        if (attempt + 1 < plan.length) {
          this._log(`       换${endpoint === 1 ? "主" : "备用"}接口重试`);
        }
      }
      return null;
    }
  };

  // src/core/reviewCheck.ts
  var REVIEW_MARKERS = [
    /review\s*(?:&|and)?\s*check/i,
    /review\s*answer/i,
    /check\s*answer/i,
    /核对答案/,
    /检查答案/,
    /查看解析/,
    /答案解析/,
    /正确答案/,
    /作答回顾/
  ];
  var SUBMIT_PENDING_RE = /未提交|未作答|未回答|not\s*submitted|unanswered|未完成/;
  var WRONG_RE = /错误|不正确|答错|wrong|incorrect/;
  var CORRECT_RE = /正确|答对|correct/;
  function visibleText(root) {
    try {
      const element = root instanceof Element ? root : root.body;
      return cleanText(element ? elementText(element) : "");
    } catch {
      return "";
    }
  }
  function queryAllSafe(root, selector) {
    try {
      return [...root.querySelectorAll(selector)];
    } catch {
      return [];
    }
  }
  function detectReviewStage(doc) {
    if (!doc?.body) return false;
    const body = visibleText(doc);
    if (REVIEW_MARKERS.some((re) => re.test(body))) return true;
    return queryAllSafe(
      doc,
      '.pc-menu-node-name[title*="Review"], [title*="review" i], .answerPreview, [class*="answer-detail"], [class*="correct-answer"]'
    ).length > 0;
  }
  function checkReviewItems(doc, expectedCount = 0, options = {}) {
    if (!doc?.body) {
      return { inReview: false, issues: [], questionCount: 0, wrongMarkers: 0 };
    }
    const inReview = detectReviewStage(doc);
    const nodes = queryAllSafe(
      doc,
      "[data-ipublish-question-group-type], .question-common-abs-reply, .question-wrap, .question-reply, .question-item, .quiz-question"
    );
    const questionCount = nodes.length;
    const issues = [];
    if (!inReview) {
      return { inReview, issues, questionCount, wrongMarkers: 0 };
    }
    const body = visibleText(doc);
    const wrongCount = (body.match(WRONG_RE) ?? []).length;
    const correctCount = (body.match(CORRECT_RE) ?? []).length;
    const pendingCount = (body.match(SUBMIT_PENDING_RE) ?? []).length;
    if (options.submitted) {
      return { inReview, issues, questionCount, wrongMarkers: wrongCount };
    }
    if (expectedCount > 0 && questionCount > 0 && questionCount < expectedCount) {
      issues.push({
        kind: "question",
        index: 0,
        detail: `页面题目节点 ${questionCount} 少于预期 ${expectedCount}`
      });
    }
    const inputs = queryAllSafe(doc, 'input[type="text"], textarea, [contenteditable="true"]');
    inputs.forEach((input, index) => {
      const value = String(
        input.value ?? input.textContent ?? ""
      ).trim();
      if (!value && !WRONG_RE.test(visibleText(input.parentElement ?? input))) {
        issues.push({ kind: "answer", index, detail: `第 ${index + 1} 个答案输入为空` });
      }
    });
    if (wrongCount > correctCount) {
      issues.push({ kind: "answer", index: 0, detail: `检测到 ${wrongCount} 处错误答案标记` });
    }
    if (queryAllSafe(doc, '[class*="correct-answer"], .answer-content, .analysis').length === 0 && !CORRECT_RE.test(body)) {
      if (pendingCount > 0) {
        issues.push({ kind: "answer", index: 0, detail: "页面提示存在未作答题目" });
      }
    }
    if (pendingCount > 0) {
      issues.push({ kind: "submit", index: 0, detail: `检测到 ${pendingCount} 处未提交提示` });
    }
    const submitButtons = queryAllSafe(doc, 'button, [role="button"], .btns-submit, .ant-btn');
    const stillSubmittable = submitButtons.some((button) => {
      const label = cleanText(elementText(button));
      return /^(提交|交卷|submit)$/i.test(label) && !button.hasAttribute("disabled") && !String(button.getAttribute("class") ?? "").includes("disabled");
    });
    if (stillSubmittable && expectedCount > 0) {
      issues.push({ kind: "submit", index: 0, detail: "Review 阶段仍存在可点击的提交按钮" });
    }
    return { inReview, issues, questionCount, wrongMarkers: wrongCount };
  }
  function issueToStep(issue) {
    if (issue.kind === "question") return "parse";
    if (issue.kind === "submit") return "submit";
    return "fill";
  }

  // src/core/restReminder.ts
  var REST_TEXT = /休息|疲劳|护眼|用眼|久坐|注意身体|休息一下|take a break|take a rest|rest for a while/i;
  var REST_ACK_TEXT = /我已知晓|已知晓|我知道了|知道了|好的|确定|继续学习|ok/i;
  var DIALOG_SELECTOR = [
    '[role="dialog"]',
    ".el-dialog",
    ".el-dialog__wrapper",
    ".el-message-box",
    ".ant-modal",
    ".ant-modal-wrap",
    ".layui-layer",
    '[class*="dialog"]',
    '[class*="modal"]',
    '[class*="popup"]',
    '[class*="mask"]'
  ].join(", ");
  var BUTTON_SELECTOR = 'button, a, [role="button"], [class*="btn"], [class*="button"]';
  var MAX_DIALOG_TEXT = 600;
  function ackButtonOf(root, win) {
    const candidates = Array.from(root.querySelectorAll(BUTTON_SELECTOR));
    const matched = candidates.filter((node) => {
      const text = cleanText(elementText(node));
      if (!text || text.length > 12) return false;
      return REST_ACK_TEXT.test(text);
    });
    for (const node of matched) {
      if (!win || isReallyVisible(node, win)) return node;
    }
    return matched[0] ?? null;
  }
  function detectRestReminder(scope, win) {
    if (!scope) return null;
    const isDocument = typeof scope.body !== "undefined" && !scope.tagName;
    const documentScope = isDocument ? scope : scope.ownerDocument ?? null;
    const containers = Array.from(scope.querySelectorAll(DIALOG_SELECTOR));
    if (documentScope && documentScope !== scope) {
      containers.push(...Array.from(documentScope.querySelectorAll(DIALOG_SELECTOR)));
    }
    for (const node of containers) {
      if (win && !isReallyVisible(node, win)) continue;
      const text = cleanText(elementText(node));
      if (!text || text.length > MAX_DIALOG_TEXT) continue;
      if (!REST_TEXT.test(text)) continue;
      const button = ackButtonOf(node, win);
      if (!button) continue;
      return { root: node, button, text, buttonText: cleanText(elementText(button)) };
    }
    return null;
  }
  function acknowledgeRestReminder(hit, win) {
    if (!hit) return false;
    return safeClick(hit.button, win) || safeClick(hit.button.parentElement, win);
  }

  // src/solvers/speakingSolvers.ts
  var AUDIO_REFERER2 = "https://ucontent.unipus.cn/";
  var AUDIO_CACHE_LIMIT = 64;
  var RECORD_LEAD_PAD = 0.8;
  var RECORD_RETRY_PAD = 1.3;
  var RECORD_MAX_SECONDS = 105;
  var audioCache = /* @__PURE__ */ new Map();
  function toArrayBuffer2(value) {
    if (ArrayBuffer.isView(value)) {
      return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength);
    }
    if (value && Object.prototype.toString.call(value) === "[object ArrayBuffer]") {
      return value;
    }
    return null;
  }
  function rememberAudio(key, buffer) {
    audioCache.delete(key);
    audioCache.set(key, buffer);
    while (audioCache.size > AUDIO_CACHE_LIMIT) {
      const oldest = audioCache.keys().next().value;
      if (oldest === void 0) break;
      audioCache.delete(oldest);
    }
  }
  async function fetchAudioBytes(url, deps = {}) {
    const source = String(url ?? "").trim();
    if (!source) return null;
    if (!/^https?:\/\//i.test(source) && !source.startsWith("data:")) return null;
    const key = source.split("#")[0];
    const cache = deps.cache ?? audioCache;
    const cached = cache.get(key);
    if (cached) {
      if (cache !== audioCache) {
        cache.delete(key);
        cache.set(key, cached);
      } else {
        rememberAudio(key, cached);
      }
      return cached;
    }
    if (source.startsWith("data:")) {
      const match = /^data:[^;]*;base64,(.*)$/i.exec(source);
      if (!match) return null;
      try {
        const binary = atob(match[1]);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
        const buffer = bytes.buffer;
        cache.set(key, buffer);
        return buffer;
      } catch {
        return null;
      }
    }
    try {
      let buffer = null;
      if (deps.fetcher) {
        buffer = await deps.fetcher(key, { Referer: AUDIO_REFERER2 });
      } else {
        const response = await gmRequestPromise({
          method: "GET",
          url: key,
          headers: { Referer: AUDIO_REFERER2 },
          responseType: "arraybuffer",
          timeout: 3e4
        });
        if (response.status >= 200 && response.status < 300) {
          buffer = toArrayBuffer2(response.response);
        }
      }
      if (!buffer || buffer.byteLength === 0) return null;
      if (cache !== audioCache) cache.set(key, buffer);
      else rememberAudio(key, buffer);
      return buffer;
    } catch {
      return null;
    }
  }
  function pageWindow2(win) {
    if (win) return win;
    const page = getPageWindow();
    if (page) return page;
    if (typeof window !== "undefined") return window;
    return null;
  }
  function virtualMicOf(win) {
    const page = pageWindow2(win);
    if (!page) return null;
    if (page.__ucRec) return page.__ucRec;
    return installVirtualMicHook(page);
  }
  async function loadAudioIntoVirtualMic(win, bytes, pad = 0.8, maxDur = 0) {
    const mic = virtualMicOf(win);
    if (!mic) return { ok: false, error: "虚拟麦克风不可用" };
    const result = await mic.loadAudioBytes(bytes, pad, maxDur);
    if (!result.ok) return { ok: false, error: result.error };
    mic.arm(true);
    return { ok: true, dur: result.dur, srcDur: result.srcDur };
  }
  function disarmVirtualMic(win) {
    try {
      virtualMicOf(win)?.arm(false);
    } catch {
    }
  }
  async function decodeBuffers(win, buffers) {
    const mic = virtualMicOf(win);
    const out = [];
    for (const buffer of buffers) {
      try {
        const ctx = mic?.ctxOf();
        if (!ctx || typeof ctx.decodeAudioData !== "function") continue;
        const decoded = await new Promise((resolve) => {
          let settled = false;
          const done = (value) => {
            if (settled) return;
            settled = true;
            resolve(value);
          };
          try {
            const maybe = ctx.decodeAudioData(
              buffer.slice(0),
              (value) => done(value),
              () => done(null)
            );
            if (maybe && typeof maybe.then === "function") {
              maybe.then(
                (value) => done(value),
                () => done(null)
              );
            }
          } catch {
            done(null);
          }
        });
        if (decoded) out.push(decoded);
      } catch {
      }
    }
    return out;
  }
  function loggerOf2(log, logger) {
    if (log) return log;
    if (typeof logger === "function") return logger;
    if (logger && typeof logger.log === "function") return (message) => logger.log(message);
    return () => void 0;
  }
  function resolveWin(deps) {
    if (deps.win) return deps.win;
    if (typeof window !== "undefined") return window;
    return null;
  }
  function textOf5(element) {
    return element ? cleanText(elementText(element) || element.textContent || "") : "";
  }
  function queryAll4(root, selector, win) {
    try {
      return [...root.querySelectorAll(selector)].filter(
        (element) => isReallyVisible(element, win)
      );
    } catch {
      return [];
    }
  }
  function first3(root, selectors, win) {
    if (!root) return null;
    for (const selector of selectors) {
      for (const element of queryAll4(root, selector, win)) return element;
    }
    return null;
  }
  var ORIGIN_HINT = '.question-audio, .soundWrap, [class*="audio-origin"], [class*="audioOrigin"]';
  var RECORDER_HINT = '.ucomp-recorder, .record-button-wrap, [class*="recorder"], [class*="Recorder"]';
  function audioSrc(root) {
    if (!root) return "";
    const seen = /* @__PURE__ */ new Set();
    const usable2 = [];
    for (const node of root.querySelectorAll("audio[src], audio[data-src], source[src]")) {
      if (seen.has(node)) continue;
      seen.add(node);
      if (node.closest(".audio-replay")) continue;
      if (node.closest(RECORDER_HINT) && !node.closest(ORIGIN_HINT)) continue;
      const src = String(node.getAttribute("src") ?? node.getAttribute("data-src") ?? "").trim();
      if (!/^(https?:|data:)/i.test(src)) continue;
      usable2.push({ element: node, src });
    }
    const origin = usable2.find((item) => Boolean(item.element.closest(".question-audio")));
    if (origin) return origin.src;
    if (usable2.length) return usable2[0].src;
    const originNode = root.querySelector(".question-audio.audio-origin[title]");
    const title = String(originNode?.getAttribute("title") ?? "").trim();
    if (/^(https?:|data:)/i.test(title)) return title;
    return "";
  }
  function scoreOf(root) {
    if (!root) return null;
    const own = root.matches('.score_layout, .score, [class*="score"]') ? textOf5(root) : "";
    const hit = (own || textOf5(root.querySelector('.score_layout, .score, [class*="score"]'))).match(
      /(\d{1,3}(?:\.\d+)?)/
    );
    if (!hit) return null;
    const value = Number(hit[1]);
    return Number.isFinite(value) ? value : null;
  }
  function rowScoreNear(row) {
    if (!row) return null;
    const direct = row.querySelector('.score, .score_layout, [class*="score"]');
    if (direct) {
      const value = scoreOf(direct);
      if (value !== null && value >= 0 && value <= 100) return value;
    }
    const own = readRecordScore(row);
    if (own !== null) return own;
    let node = row.parentElement;
    for (let depth = 0; node && depth < 2; depth += 1) {
      const candidates = Array.from(node.children).filter((child) => child !== row);
      if (candidates.length > 1) break;
      const value = readRecordScore(node);
      if (value !== null) return value;
      node = node.parentElement;
    }
    return null;
  }
  function sleepDeps(deps) {
    return deps.sleepFn ?? ((ms) => ms > 0 ? sleep(ms, deps.signal) : Promise.resolve());
  }
  function nowDeps(deps) {
    return deps.now ?? (() => Date.now());
  }
  async function waitFor(deps, check, timeoutMs, intervalMs = 250) {
    const now = nowDeps(deps);
    const sleepFn = sleepDeps(deps);
    const start = now();
    let attempts = 0;
    for (; ; ) {
      attempts += 1;
      if (deps.signal?.aborted) return false;
      if (check()) return true;
      if (attempts > 1e4 || now() - start >= timeoutMs) return false;
      try {
        await sleepFn(intervalMs);
      } catch {
        return false;
      }
    }
  }
  function recordItems(question) {
    return Array.isArray(question.record_items) ? question.record_items : [];
  }
  function itemText(item, question) {
    return cleanText(
      String(item.text ?? item.prompt ?? (item.lines ?? []).join(" ") ?? question.text ?? "")
    );
  }
  function isVocabularyItem(question) {
    if (question.element?.querySelector(".vocabulary-wrapper")) return true;
    return recordItems(question).some((item) => item.vocab === true);
  }
  function isRolePlayQuestion(question) {
    if (question.element?.querySelector(".role-play-wrapper")) return true;
    if (question.element && isRolePlayPage(question.element)) return true;
    return recordItems(question).some((item) => item.role_play === true);
  }
  function isOralAloudQuestion(question) {
    return questionTypeName(question) === "ORAL_ALOUD" || Boolean(question.element?.querySelector(".p-oral-aloud"));
  }
  var VOCAB_WRAPPER_SELECTOR = ".vocabulary-wrapper";
  var VOCAB_BUTTON_SELECTOR = ".ucomp-recorder .button-record, .button-record";
  var VOCAB_NEXT_SELECTORS = [
    ".swiper-button-next",
    ".action.next",
    '[class*="vocNext"]',
    '[class*="next-btn"]',
    '[class*="nextBtn"]'
  ];
  function vocabularyWrapperOf(root) {
    if (!root) return null;
    if (root.matches(VOCAB_WRAPPER_SELECTOR)) return root;
    return root.querySelector(VOCAB_WRAPPER_SELECTOR);
  }
  function vocabSlideOf(wrapper) {
    const active = wrapper.querySelector(".swiper-slide-active");
    if (active && !active.classList.contains("swiper-slide-duplicate")) return active;
    const vocabSlide = wrapper.querySelector(".swiper-vocabulary-slide");
    if (vocabSlide && !vocabSlide.classList.contains("swiper-slide-duplicate")) {
      return vocabSlide;
    }
    return wrapper.querySelector(".swiper-slide:not(.swiper-slide-duplicate)");
  }
  function vocabRecordButton(wrapper, slide) {
    const local = slide?.querySelector(VOCAB_BUTTON_SELECTOR) ?? null;
    if (local) return local;
    return wrapper.querySelector(VOCAB_BUTTON_SELECTOR);
  }
  function vocabSlideCount(wrapper) {
    const slides = wrapper.querySelectorAll(".swiper-slide:not(.swiper-slide-duplicate)");
    if (slides.length) return slides.length;
    return wrapper.querySelectorAll(".swiper-vocabulary-slide:not(.swiper-slide-duplicate)").length;
  }
  function readVocabCardInfo(wrapper) {
    const slide = vocabSlideOf(wrapper);
    const textIn = (root, selector) => root ? textOf5(root.querySelector(selector)) : "";
    const audioNode = slide?.querySelector(".soundWrap .question-audio audio, .soundWrap audio");
    const raw = String(
      audioNode?.getAttribute("src") ?? audioNode?.getAttribute("title") ?? ""
    ).trim();
    const durationMatch = /duration=([0-9.]+)/.exec(raw);
    const duration = durationMatch ? Number(durationMatch[1]) || 0 : 0;
    const nameMatch = /name=([^&]*)/.exec(raw);
    let name = "";
    if (nameMatch) {
      try {
        name = decodeURIComponent(nameMatch[1]);
      } catch {
        name = nameMatch[1];
      }
    }
    let index = 0;
    let total = 0;
    const spans = wrapper.querySelectorAll(".progressBar .ratio span");
    if (spans.length >= 2) {
      index = Number.parseInt(textOf5(spans[0]), 10) || 0;
      total = Number.parseInt(textOf5(spans[1]).replace(/[^0-9]/g, ""), 10) || 0;
    }
    const slideCount = vocabSlideCount(wrapper);
    if (index <= 0 && slideCount === 1) index = 1;
    const button = vocabRecordButton(wrapper, slide);
    const recordings = [];
    for (const scope of [slide, wrapper]) {
      if (!scope) continue;
      for (const audio of scope.querySelectorAll(".practice-recorder audio")) {
        const src = String(audio.getAttribute("src") ?? "");
        if (src && !recordings.includes(src)) recordings.push(src);
      }
    }
    return {
      word: textIn(slide, ".vocWord .component-htmlview"),
      definition: textIn(slide, ".explanations"),
      audio: raw,
      duration,
      name,
      index,
      total,
      slideCount,
      hasButton: Boolean(button),
      recording: Boolean(button?.querySelector('svg rect[fill="currentColor"]')),
      recordings
    };
  }
  function swiperInstance(wrapper) {
    try {
      const container = wrapper.querySelector(
        '.swiper-container, [class*="swiper-container"]'
      );
      if (container?.swiper) return container.swiper;
    } catch {
    }
    return null;
  }
  function windowSwiper(win, key) {
    const page = win;
    const value = page?.[key];
    return value && typeof value === "object" ? value : null;
  }
  function moveVocabSlide(wrapper, win, reset = false) {
    const move = (instance) => {
      if (!instance) return false;
      if (reset) {
        if (typeof instance.slideTo !== "function") return false;
        instance.slideTo(0, 0);
        return true;
      }
      if (typeof instance.slideNext !== "function") return false;
      instance.slideNext(0);
      return true;
    };
    if (move(swiperInstance(wrapper))) return "swiper";
    if (!reset) {
      for (const selector of VOCAB_NEXT_SELECTORS) {
        const button = wrapper.querySelector(selector);
        if (!button) continue;
        safeClick(button, win) || jsMouseClick(button, win);
        return "button";
      }
    }
    for (const key of ["vocSwiper", "swiper", "mySwiper"]) {
      if (move(windowSwiper(win, key))) return "window";
    }
    return "";
  }
  async function waitVocabCard(wrapper, targetIndex, deps, requireButton) {
    const now = nowDeps(deps);
    const sleepFn = sleepDeps(deps);
    const timeout = Math.max(250, deps.cardTimeoutMs ?? 6e3);
    const interval = Math.max(50, Math.round(timeout / 24));
    const start = now();
    for (let attempt = 0; attempt < 24; attempt += 1) {
      if (deps.signal?.aborted) return null;
      const info = readVocabCardInfo(wrapper);
      const indexReady = info.index === targetIndex || info.index <= 0 && info.slideCount <= 1;
      if (indexReady && info.word && (!requireButton || info.hasButton)) return info;
      if (now() - start >= timeout) break;
      try {
        await sleepFn(interval);
      } catch {
        return null;
      }
    }
    return null;
  }
  async function waitVocabUpload(wrapper, baseline, deps) {
    const previous = new Set(baseline.recordings);
    return waitFor(
      deps,
      () => {
        const info = readVocabCardInfo(wrapper);
        if (info.index !== baseline.index || info.word !== baseline.word) return false;
        const uploaded = info.recordings.some(
          (src) => /^https?:\/\//i.test(src) && !previous.has(src)
        );
        return uploaded && !info.recording;
      },
      deps.recordUploadTimeoutMs ?? 3e4,
      250
    );
  }
  async function stopVocabRecordingIfActive(wrapper, info, deps) {
    if (!info.recording) return info;
    const win = resolveWin(deps);
    const button = vocabRecordButton(wrapper, vocabSlideOf(wrapper));
    if (button) safeClick(button, win) || jsMouseClick(button, win);
    await waitFor(deps, () => !readVocabCardInfo(wrapper).recording, 3e3, 250);
    return readVocabCardInfo(wrapper);
  }
  async function recordVocabCard(wrapper, info, deps) {
    const log = loggerOf2(deps.log, deps.logger);
    const win = resolveWin(deps);
    const sleepFn = sleepDeps(deps);
    const word = info.word;
    const url = info.audio.split("#")[0].trim();
    const bytes = url ? await (deps.fetchAudio ?? ((value) => fetchAudioBytes(value)))(url) : await synthesizeBytes(word, deps);
    if (!bytes) {
      log(`   ${word}: ${url ? "原声下载失败" : "TTS 生成失败"}`);
      return false;
    }
    const baseline = readVocabCardInfo(wrapper);
    if (baseline.index !== info.index || baseline.word !== word) return false;
    const button = vocabRecordButton(wrapper, vocabSlideOf(wrapper));
    if (!button) {
      log(`   ${word}: 没找到录音按钮`);
      return false;
    }
    const pad = RECORD_LEAD_PAD;
    const loaded = await loadAudioIntoVirtualMic(win, bytes, pad, 0);
    if (!loaded.ok) {
      log(`   ${word}: 音频注入失败`);
      return false;
    }
    const clip = loaded.dur || info.duration + pad;
    try {
      safeClick(button, win);
      await sleepFn(Math.max(0, clip + 0.8) * 1e3);
      const stopButton = vocabRecordButton(wrapper, vocabSlideOf(wrapper));
      if (!stopButton || !(safeClick(stopButton, win) || jsMouseClick(stopButton, win))) {
        log(`   ${word}: 点击停止失败`);
        return false;
      }
      if (deps.signal?.aborted) return false;
      if (!await waitVocabUpload(wrapper, baseline, deps)) {
        log(`   ${word}: 未确认本次录音上传完成`);
        return false;
      }
      return true;
    } finally {
      disarmVirtualMic(win);
    }
  }
  async function solveVocabularyReadAloud(question, deps = {}) {
    const log = loggerOf2(deps.log, deps.logger);
    const win = resolveWin(deps);
    const wrapper = vocabularyWrapperOf(question.element ?? null);
    if (!wrapper) return false;
    const sleepFn = sleepDeps(deps);
    const recordEnabled = (deps.config ?? {}).vocab_record_enabled !== false;
    const firstItem = recordItems(question)[0] ?? {};
    const initial = readVocabCardInfo(wrapper);
    let total = Number(firstItem.vocab_total ?? 0) || 0;
    if (total <= 0) total = initial.total > 0 ? initial.total : initial.slideCount;
    if (total <= 0) {
      log("   未读到词汇卡片总数，停止以免遗漏卡片");
      return false;
    }
    log(
      `   词汇跟读：共 ${total} 张卡片，${recordEnabled ? "使用页面原声逐张跟读（不调用 AI）" : "已关闭词汇录音，仅遍历卡片"}`
    );
    try {
      if (initial.index !== 1) {
        if (!moveVocabSlide(wrapper, win, true)) {
          log("   无法返回第一张词汇卡片，停止");
          return false;
        }
      }
    } catch {
      return false;
    }
    let done = 0;
    try {
      for (let targetIndex = 1; targetIndex <= total; targetIndex += 1) {
        if (deps.signal?.aborted) return false;
        let info = await waitVocabCard(wrapper, targetIndex, deps, recordEnabled);
        if (!info) {
          log(`   第 ${targetIndex} 张卡片尚未就绪，停止`);
          break;
        }
        const word = info.word;
        if (!recordEnabled) {
          log(`   词汇学习 [${targetIndex}/${total}] ${word}（已关闭词汇录音，直接切换下一词）`);
          await sleepFn(400);
          done += 1;
        } else {
          let ok = await recordVocabCard(wrapper, info, deps);
          if (!ok && !deps.signal?.aborted) {
            log(`   词汇跟读 [${targetIndex}/${total}] ${word} 首次失败，重试一次...`);
            await sleepFn(500);
            let retryInfo = await waitVocabCard(wrapper, targetIndex, deps, true);
            if (retryInfo?.recording) {
              retryInfo = await stopVocabRecordingIfActive(wrapper, retryInfo, deps);
            }
            if (retryInfo && !retryInfo.recording) {
              ok = await recordVocabCard(wrapper, retryInfo, deps);
              info = retryInfo;
            }
          }
          log(`   词汇跟读 [${targetIndex}/${total}] ${word} -> ${ok ? "OK" : "失败"}`);
          if (!ok || deps.signal?.aborted) return false;
          done += 1;
        }
        if (targetIndex === total) {
          if (info.slideCount > total) {
            try {
              moveVocabSlide(wrapper, win, false);
            } catch {
            }
            await sleepFn(1500);
          }
          break;
        }
        const moved = moveVocabSlide(wrapper, win, false);
        if (!moved) {
          log("   找不到下一张卡片的切换方式，停止");
          break;
        }
      }
    } catch {
      return false;
    }
    log(`   词汇跟读完成 ${done}/${total} 张`);
    return done === total && !deps.signal?.aborted;
  }
  async function synthesizeBytes(text, deps) {
    const spoken = cleanSpeechScript(text);
    if (!spoken || !deps.synthesizer?.synthesize) return null;
    try {
      return await deps.synthesizer.synthesize(spoken);
    } catch {
      return null;
    }
  }
  async function solveOralAloud(question, deps = {}) {
    const log = loggerOf2(deps.log, deps.logger);
    const win = resolveWin(deps);
    const root = question.element?.querySelector(".p-oral-aloud") ?? question.element ?? null;
    if (!root) return false;
    if (scoreOf(root) !== null) {
      log("   段落朗读已有分数，跳过");
      return true;
    }
    const sentences = queryAll4(root, ".p-oral-aloud-sentence .component-htmlview", win).map((node) => textOf5(node)).filter((text2) => text2.length > 40);
    const text = cleanText(
      (sentences.length ? sentences.join(" ") : textOf5(root) || String(question.text ?? "")).slice(0, 900)
    );
    const bytes = await synthesizeBytes(text, deps);
    if (!bytes) {
      log("   段落朗读缺少 TTS 音频，跳过本题");
      return false;
    }
    const button = first3(root, [".p-oral-aloud-button .button-start", ".button-start"], win) ?? first3(root, [".button-start", "button"], win);
    if (!button) return false;
    const now = nowDeps(deps);
    const sleepFn = sleepDeps(deps);
    const start = now();
    let stopAfter = 0;
    let activeStart = null;
    try {
      const loaded = await loadAudioIntoVirtualMic(win, bytes, 0.8, 105);
      if (!loaded.ok) return false;
      stopAfter = (loaded.dur ?? 0) + 1;
      safeClick(button, win);
      const timeout = deps.oralTimeoutMs ?? 42e4;
      let stopped = false;
      for (; ; ) {
        if (deps.signal?.aborted) return false;
        if (scoreOf(root) !== null) return true;
        const countdown = textOf5(root.querySelector(".count-down-time"));
        const match = /(\d{1,2}):(\d{2})/.exec(countdown);
        const active = Boolean(match && (Number(match[1]) > 0 || Number(match[2]) > 0));
        if (active) {
          if (activeStart === null) activeStart = now();
          if (!stopped && stopAfter > 0 && now() - activeStart >= stopAfter * 1e3) {
            const stopButton = first3(
              root,
              [".record-icon.button-record", RECORD_BUTTON_SELECTOR],
              win
            );
            if (stopButton) safeClick(stopButton, win) || jsMouseClick(stopButton, win);
            stopped = true;
          }
        }
        if (now() - start >= timeout) {
          log("   段落朗读等待分数超时");
          return false;
        }
        try {
          await sleepFn(2e3);
        } catch {
          return false;
        }
      }
    } finally {
      disarmVirtualMic(win);
    }
  }
  function rolePlayAudioUrls(root, roleName, recordTimeMs) {
    const urls = [];
    for (const fiber of fiberWalk(root)) {
      const props = fiber.memoizedProps;
      const question = props?.question;
      const children = question?.children;
      if (!Array.isArray(children)) continue;
      const nodes = children;
      const target = roleName.trim().toLowerCase();
      const matching = nodes.filter((node) => {
        const label = String(node.role ?? node.name ?? node.roleName ?? "").trim().toLowerCase();
        if (!target || !label) return false;
        return label === target || label.startsWith(`${target} `) || label.includes(`role ${target}`);
      });
      const selected = matching.length ? matching : nodes;
      for (const node of selected) {
        const contents = node.contents ?? node.content ?? [];
        if (!Array.isArray(contents)) continue;
        for (const content of contents) {
          if (!content || typeof content !== "object") continue;
          const record = content;
          if (record.type !== 1) continue;
          const url = String(record.path ?? record.url ?? record.src ?? "").trim();
          if (/^https?:\/\//i.test(url)) urls.push(url);
        }
      }
      if (urls.length) break;
    }
    if (!urls.length) {
      for (const audio of root.querySelectorAll("audio[src]")) {
        const src = String(audio.getAttribute("src") ?? "");
        if (/^https?:\/\//i.test(src)) urls.push(src);
      }
    }
    const limit = recordTimeMs > 0 ? Math.ceil(recordTimeMs / 3e3) : urls.length;
    return urls.slice(0, Math.max(1, limit));
  }
  function* fiberWalk(element) {
    const record = element;
    let fiber = null;
    for (const key of Object.keys(record)) {
      if (key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$")) {
        fiber = record[key];
        break;
      }
    }
    let depth = 0;
    while (fiber && typeof fiber === "object" && depth < 12) {
      yield fiber;
      fiber = fiber.return;
      depth += 1;
    }
  }
  function rolePlayRecordTimeMs(root) {
    for (const fiber of fiberWalk(root)) {
      const props = fiber.memoizedProps;
      const children = props?.question?.children;
      if (!Array.isArray(children)) continue;
      let total = 0;
      for (const child of children) {
        if (!child || typeof child !== "object") continue;
        const config = child.config;
        const value = Number(config?.recordTime ?? 0);
        if (Number.isFinite(value) && value > 0) total += value;
      }
      if (total > 0) return total;
    }
    return 0;
  }
  async function solveRolePlay(question, deps = {}) {
    const log = loggerOf2(deps.log, deps.logger);
    const win = resolveWin(deps);
    const scope = question.element ?? null;
    const root = rolePlayRootOf(scope) ?? scope;
    if (!root) return false;
    const doc = root.ownerDocument ?? scope?.ownerDocument ?? null;
    const liveRoot = () => {
      if (root.isConnected) return rolePlayRootOf(root) ?? root;
      if (scope?.isConnected) return rolePlayRootOf(scope) ?? scope;
      return doc ? rolePlayRootOf(doc.body) : null;
    };
    const prefer = String(
      deps.config?.role_play_prefer_role ?? "A"
    );
    let roleName = "";
    if (!rolePlayRecordEntryOf(root, win) && needsRoleChoice(root, win)) {
      const picked = chooseRole(root, prefer, win);
      if (picked) {
        roleName = picked.role;
        log(`   角色扮演：选择角色 ${roleName}`);
      }
    }
    if (!roleName) roleName = selectedRoleOf(liveRoot() ?? root) ?? "";
    if (!roleName) roleName = prefer.trim().toUpperCase();
    const entry = await waitFor(
      deps,
      () => Boolean(rolePlayRecordEntryOf(liveRoot() ?? root, win)),
      deps.cardTimeoutMs ?? 12e3,
      250
    ) ? rolePlayRecordEntryOf(liveRoot() ?? root, win) : null;
    if (!entry) {
      log(
        `   角色扮演：未出现录音入口（当前角色 ${roleName || "未知"}，可选 ${roleChoicesOf(
          liveRoot() ?? root,
          win
        ).map((item) => item.role).join("/")}）`
      );
      return false;
    }
    const targets = rolePlayTargetsOf(liveRoot() ?? root, roleName, win);
    if (targets.length) {
      log(`   角色扮演：角色 ${roleName || "全部"}，本人台词 ${targets.length} 句`);
    }
    const recordTimeMs = rolePlayRecordTimeMs(root) || Number(deps.config?.recordTime ?? 0) || 0;
    const urls = rolePlayAudioUrls(root, roleName, recordTimeMs);
    const audioBuffers = [];
    for (const url of urls) {
      const bytes = await (deps.fetchAudio ?? ((value) => fetchAudioBytes(value)))(url);
      if (bytes) audioBuffers.push(bytes);
    }
    if (!audioBuffers.length && targets.length && deps.synthesizer?.synthesize) {
      for (const target of targets) {
        let bytes = null;
        try {
          bytes = await deps.synthesizer.synthesize(target.text);
        } catch {
          bytes = null;
        }
        if (bytes) audioBuffers.push(bytes);
      }
      if (audioBuffers.length) {
        log(`   角色扮演：原声缺失，改用 TTS 朗读 ${audioBuffers.length} 句`);
      }
    }
    if (!audioBuffers.length) {
      log("   角色扮演未找到原声台词，TTS 也不可用");
      return false;
    }
    const mic = virtualMicOf(win);
    if (!mic) return false;
    const decoded = await decodeBuffers(win, audioBuffers);
    if (!decoded.length) {
      log("   角色扮演音频解码失败");
      return false;
    }
    const now = nowDeps(deps);
    const start = now();
    const timeout = deps.rolePlayTimeoutMs ?? clamp(recordTimeMs * 2 + 12e4, 12e4, 6e5);
    let clicked = false;
    try {
      if (mic.pushRolePlayBuffers) mic.pushRolePlayBuffers(decoded);
      mic.arm(true);
      safeClick(entry, win) || jsMouseClick(entry, win);
      clicked = true;
      for (; ; ) {
        if (deps.signal?.aborted) return false;
        const live = liveRoot() ?? root;
        const rows = rolePlayTargetsOf(live, roleName, win);
        const numeric = rows.map((row) => rowScoreNear(row.element)).filter((value) => value !== null);
        if (rows.length && numeric.length >= rows.length) return true;
        if (!rows.length) {
          const scores = queryAll4(live, ".role-reply .score:not(.hide)", win).map((score) => scoreOf(score)).filter((value) => value !== null);
          if (scores.length >= decoded.length) return true;
        }
        const elapsed = now() - start;
        if (elapsed >= timeout) {
          log(`   角色扮演等待得分超时（${Math.round(elapsed / 1e3)}s）`);
          return false;
        }
        if (clicked && elapsed > 15e3 && numeric.length === 0) {
          log("   角色扮演 15s 无评分，补点一次录音入口");
          safeClick(entry, win) || jsMouseClick(entry, win);
          clicked = false;
        }
        try {
          await sleepDeps(deps)(500);
        } catch {
          return false;
        }
      }
    } finally {
      try {
        mic.clearRolePlayQueue?.();
      } catch {
      }
      disarmVirtualMic(win);
    }
  }
  function buildScriptPrompt(question, item, deps) {
    const builder = deps.promptBuilder ?? new PromptBuilder();
    const target = Number(deps.targetSeconds ?? 89);
    const base = builder.buildSpeakingScript(
      { ...question, text: itemText(item, question) || question.text },
      String(question.directions ?? ""),
      target
    );
    return base;
  }
  async function speakingScript(question, item, deps) {
    const ai = deps.aiClient;
    if (!ai || ai.enabled === false || typeof ai.ask !== "function") return null;
    const prompt = buildScriptPrompt(question, item, deps);
    let screenshot = null;
    const config = deps.config ?? {};
    const root = question.element;
    if (config.screenshot && root?.querySelector("img[src], img[data-src]")) {
      try {
        const extractor = deps.imageExtractor ?? ((elements) => extractImagesAsDataUrls(elements));
        const images = await extractor([root]);
        screenshot = images[0] ?? null;
      } catch {
        screenshot = null;
      }
    }
    try {
      const answer = await ai.ask(prompt, { screenshot });
      const script = cleanSpeechScript(answer ?? "");
      return script || null;
    } catch {
      return null;
    }
  }
  function audioSrcOf(audio) {
    return String(audio.getAttribute("src") ?? "").trim();
  }
  function rowState(row) {
    const blank = { score: null, stop: false, uploaded: 0, blob: 0 };
    if (!row) return blank;
    let scope = row;
    try {
      const outer = row.closest(".oral-paragraph-container, .p-oral-personal-state");
      if (outer && !row.querySelector(".score_layout") && outer.querySelectorAll(RECORD_BUTTON_SELECTOR).length === 1) {
        scope = outer;
      }
    } catch {
      scope = row;
    }
    const scoreNode = row.querySelector(".score_layout") ?? (row.matches(".item") ? row.querySelector(".score") : null) ?? scope.querySelector(".score_layout");
    const scoreText2 = scoreNode ? textOf5(scoreNode) : "";
    const scoreMatch = /(\d{1,3})/.exec(scoreText2);
    const icon = row.querySelector(RECORD_BUTTON_SELECTOR);
    const stop = Boolean(icon?.querySelector('svg rect[fill="currentColor"]'));
    const audios = [...scope.querySelectorAll("audio")].filter((audio) => {
      if (audio.closest(".paragraphPlayerContainer")) return false;
      if (audio.closest(".record-button-wrap") && !audio.closest(".audio-replay")) return false;
      return audioSrcOf(audio).length > 0;
    });
    const blob = audios.filter((audio) => /^(?:blob:|data:)/i.test(audioSrcOf(audio))).length;
    return {
      score: scoreMatch ? Number(scoreMatch[1]) : null,
      stop,
      uploaded: audios.length - blob,
      blob
    };
  }
  function rowScoreOf(row) {
    const state = rowState(row);
    if (state.score !== null) return state.score;
    return readRecordScore(row);
  }
  function speechReadyText(raw) {
    const text = stripRecordScoreLabels(String(raw ?? ""));
    if (!text) return "";
    if (!/[A-Za-z]{2}/.test(text)) return text;
    const cjk = (text.match(/[\u4e00-\u9fff]/g) ?? []).length;
    if (cjk === 0) return text;
    if (cjk / text.length >= 0.5) return text;
    return cleanText(text.replace(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+/g, " "));
  }
  async function solveRecordItems(question, deps = {}) {
    const log = loggerOf2(deps.log, deps.logger);
    const win = resolveWin(deps);
    const root = question.element;
    if (!root) return "failed";
    const buttons = queryAll4(root, RECORD_BUTTON_SELECTOR, win);
    if (!buttons.length) return "failed";
    const items = recordItems(question);
    const hasOwnText = (item) => {
      const text = cleanText(String(item.text ?? item.prompt ?? ""));
      return Boolean(text) && !isRecordControlText(text);
    };
    const needsScript = question.needs_speech_script === true || items.length > 0 && items.some((item) => !String(item.url ?? "").trim() && !hasOwnText(item));
    if (needsScript && (!deps.aiClient || deps.aiClient.enabled === false || typeof deps.aiClient.ask !== "function")) {
      log("   主观口语题需要 AI 写稿，但未配置 AI 接口，跳过该任务");
      return "skipped_no_ai";
    }
    const targets = [];
    if (items.length) {
      for (const [itemIndex, item] of items.entries()) {
        const rawIndex = Number(item.row_index);
        const button = Number.isInteger(rawIndex) && rawIndex >= 0 && rawIndex < buttons.length ? buttons[rawIndex] : buttons[itemIndex];
        if (button) targets.push({ button, item });
      }
    } else {
      for (const [index, button] of buttons.entries()) targets.push({ button, item: {} });
    }
    if (!targets.length) return "failed";
    if (items.length && targets.length !== items.length) {
      log("   录音条目与录音按钮数量不匹配，保留未完成");
      return "failed";
    }
    const sleepFn = sleepDeps(deps);
    const passScore = clamp(Number(deps.config?.record_pass_score ?? 80), 0, 100);
    const preScored = targets.filter((target) => {
      const score = rowScoreOf(recordRowOf(target.button, String(target.item.text ?? "")));
      return score !== null && score >= passScore;
    }).length;
    log(
      `   逐条录音：共 ${targets.length} 条${preScored ? `，其中 ${preScored} 条已有分数（跳过）` : ""}`
    );
    const recordRow = async (index) => {
      if (deps.signal?.aborted) return false;
      const target = targets[index];
      const button = target.button;
      const item = target.item;
      const row = recordRowOf(button, String(item.text ?? ""));
      const existingScore = rowScoreOf(row);
      if (existingScore !== null && existingScore >= passScore) {
        log(`   第 ${index + 1} 条已有分数 ${existingScore}（≥${passScore}），跳过`);
        return true;
      }
      if (existingScore !== null) {
        log(`   第 ${index + 1} 条仅 ${existingScore} 分（需 ≥${passScore}），重新录制`);
      }
      const mediaUrl = String(item.url ?? "") || audioSrc(row);
      const rawOwnText = mediaUrl ? "" : speechReadyText(String(item.text ?? item.prompt ?? ""));
      const ownText = isRecordControlText(rawOwnText) ? "" : rawOwnText;
      if (rawOwnText && !ownText) {
        log(`   第 ${index + 1} 条只有录音按钮提示（「${rawOwnText.slice(0, 30)}」），改由 AI 写稿`);
      }
      let bytes = null;
      if (mediaUrl) {
        bytes = await (deps.fetchAudio ?? ((url) => fetchAudioBytes(url)))(mediaUrl);
      } else if (ownText) {
        if (!deps.synthesizer?.synthesize) {
          log("   TTS 已关闭且未找到原声，跳过该题（设置 →「朗读题免密钥发音」打开即可用百度发音）");
          return false;
        }
        log(`   朗读「${ownText.slice(0, 60)}」`);
        try {
          bytes = await deps.synthesizer.synthesize(ownText);
        } catch {
          bytes = null;
        }
        if (!bytes) {
          log("   TTS 合成失败，跳过该题");
          return false;
        }
      } else {
        const cachedScript = targets.length === 1 ? cleanSpeechScript(String(question.speech_script ?? "")) : "";
        const script = cachedScript || await speakingScript(question, item, deps);
        if (needsScript && !script) {
          log(`   第 ${index + 1} 句口语稿生成失败，跳过该句`);
          return false;
        }
        if (script) {
          question.speech_script = script;
          if (!deps.synthesizer?.synthesize) {
            log("   TTS 已关闭，跳过该题");
            return false;
          }
          try {
            bytes = await deps.synthesizer.synthesize(script);
          } catch {
            bytes = null;
          }
          if (!bytes) {
            log("   TTS 合成失败，跳过该题");
            return false;
          }
        }
      }
      if (!bytes) {
        log(`   第 ${index + 1} 句缺少音频，跳过该句`);
        return false;
      }
      const baseline = rowState(row);
      const pads = mediaUrl ? [RECORD_LEAD_PAD, RECORD_RETRY_PAD] : [RECORD_LEAD_PAD];
      let ok = false;
      for (const pad of pads) {
        if (deps.signal?.aborted) return false;
        let clip = 0;
        try {
          const loaded = await loadAudioIntoVirtualMic(
            win,
            bytes,
            pad,
            mediaUrl ? 0 : RECORD_MAX_SECONDS
          );
          if (!loaded.ok) return false;
          clip = loaded.dur ?? 0;
          safeClick(button, win);
          await sleepFn(Math.max(0, clip + 1) * 1e3);
          if (rowState(row).stop) safeClick(button, win) || jsMouseClick(button, win);
          const timeout = deps.recordFinishTimeoutMs ?? clamp(clip * 1.2, 30, 120) * 1e3;
          const finished = await waitFor(
            deps,
            () => {
              const current = rowState(row);
              if (current.score !== null) return current.score >= 60;
              const textScore = readAloudScoreOf(row);
              if (textScore !== null) return textScore >= 60;
              return current.uploaded > baseline.uploaded || current.blob > baseline.blob;
            },
            timeout,
            500
          );
          const finalScore = rowScoreOf(row);
          ok = finished && (finalScore === null || finalScore >= 60);
        } catch {
          ok = false;
        } finally {
          disarmVirtualMic(win);
        }
        if (ok) break;
        log(`   第 ${index + 1} 句录音未通过（pad=${pad}s），${pad === RECORD_LEAD_PAD ? "换 1.3s 重试" : "放弃"}`);
      }
      return ok;
    };
    const results = new Array(targets.length).fill(false);
    try {
      for (let index = 0; index < targets.length; index += 1) {
        if (deps.signal?.aborted) return "failed";
        results[index] = await recordRow(index);
      }
      const missing = results.map((value, index) => value ? -1 : index).filter((index) => index >= 0);
      if (missing.length) {
        log(`   有 ${missing.length} 条没有录制结果，补录: ${missing.map((i) => i + 1).join(",")}`);
        for (const index of missing) {
          if (deps.signal?.aborted) return "failed";
          results[index] = await recordRow(index);
        }
      }
    } finally {
      disarmVirtualMic(win);
    }
    return results.every(Boolean) ? "done" : "failed";
  }
  async function solveRecordQuestion(question, deps = {}) {
    const config = deps.config ?? {};
    if (shouldSkipRecordQuestion(question, config.skip_record_mode ?? "off")) {
      (deps.log ?? (() => void 0))("   命中 skip_record_mode，跳过录音题");
      return "skipped_record";
    }
    if (isVocabularyItem(question)) {
      return await solveVocabularyReadAloud(question, deps) ? "done" : "failed";
    }
    if (isOralAloudQuestion(question)) {
      return await solveOralAloud(question, deps) ? "done" : "failed";
    }
    if (isRolePlayQuestion(question)) {
      return await solveRolePlay(question, deps) ? "done" : "failed";
    }
    return solveRecordItems(question, deps);
  }

  // src/solvers/v3Executor.ts
  var REJECTION_PATTERN = /正确率未达到|正确率不足|正确率未达|未达到\s*60\s*%|未达到60%/;
  var REJECTION_CANDIDATE_SELECTOR = '.ant-message-notice-content, .ant-message-notice, .ant-modal-confirm, [class*="toast"], [role="alert"]';
  var RECORD_BUTTON_SELECTORS = [
    '[class*="i-record_record-wave-wrapper"]',
    '[class*="result_re-record-wrapper"]',
    '[class*="i-oral-reply_oral-base-re-record-wrapper"]',
    ".record-icon.button-record",
    ".button-record"
  ];
  var SAMPLE_AUDIO_SELECTORS = [
    '[class*="answer_sample-audio-wrapper"] audio',
    '[class*="q-oral-vocabulary-content_media"] audio'
  ];
  var DROPDOWN_TRIGGER_SELECTORS = [
    '[class*="selectTrigger"]',
    '[class*="digEmptySelectView"]',
    '[role="combobox"]',
    '[class*="select"]',
    "select"
  ];
  var DROPDOWN_POPUP_SELECTORS = [
    '[class*="digEmptySelectView_dropdownContent"]',
    '[class*="digEmptySelectView_dropdown"]',
    '[role="listbox"]',
    '[class*="dropdown"]'
  ];
  var DROPDOWN_OPTION_SELECTORS = [
    '[class*="optionItem"]',
    '[role="option"]',
    '[class*="option"]',
    "li"
  ];
  function textOf6(element) {
    return element ? cleanText(elementText(element) || element.textContent || "") : "";
  }
  function attr3(element, name) {
    return String(element?.getAttribute(name) ?? "").trim();
  }
  function queryAll5(root, selector, win) {
    try {
      return [...root.querySelectorAll(selector)].filter(
        (element) => isReallyVisible(element, win)
      );
    } catch {
      return [];
    }
  }
  function first4(root, selectors, win) {
    if (!root) return null;
    for (const selector of selectors) {
      for (const element of queryAll5(root, selector, win)) return element;
    }
    return null;
  }
  function inputFields(root, win) {
    return queryAll5(root, 'input:not([type="hidden"]), textarea', win).filter(
      (element) => element.tagName === "INPUT" || element.tagName === "TEXTAREA"
    );
  }
  function isSelectedElement2(element) {
    if (attr3(element, "aria-checked") === "true" || attr3(element, "aria-selected") === "true") return true;
    const cls = `${element.getAttribute("class") ?? ""} ${element.firstElementChild?.getAttribute("class") ?? ""}`;
    return /\b(?:selected|checked|is-selected|is-checked)\b/i.test(cls) && !/unselected|deselected|not_selected|unchecked/i.test(cls);
  }
  function nativeInput(element) {
    if (element.tagName === "INPUT" || element.tagName === "TEXTAREA") {
      return element;
    }
    const inside = element.querySelector('input:not([type="hidden"]), textarea');
    if (inside) return inside;
    let sibling = element.nextElementSibling;
    for (let depth = 0; sibling && depth < 2; depth += 1) {
      if (sibling.tagName === "INPUT" || sibling.tagName === "TEXTAREA") {
        return sibling;
      }
      const nested = sibling.querySelector('input:not([type="hidden"]), textarea');
      if (nested) return nested;
      sibling = sibling.nextElementSibling;
    }
    return null;
  }
  function inlineDropdownInput(trigger) {
    if (trigger.tagName === "SELECT") return null;
    if (trigger.matches(
      '[class*="select"], [class*="combobox"], [class*="digEmptySelectView"], [role="combobox"]'
    )) {
      return null;
    }
    for (const candidate of [trigger, ...trigger.querySelectorAll("input, textarea")]) {
      if (candidate.tagName !== "INPUT" && candidate.tagName !== "TEXTAREA") continue;
      const input = candidate;
      if (String(input.type ?? "").toLowerCase() === "hidden") continue;
      if (input.disabled || input.readOnly) continue;
      if (candidate.closest(
        '[class*="selectTrigger"], [class*="digEmptySelectView"], [role="combobox"], [class*="select"]'
      )) {
        continue;
      }
      return input;
    }
    return null;
  }
  function preparePublishAnswers(questions, answer) {
    if (!questions.length) return [];
    const counts = questions.map((question) => Math.max(1, questionAnswerCount(question) || 1));
    const total = counts.reduce((sum, count) => sum + count, 0);
    if (questions.length === 1) {
      const only = questions[0];
      const name = questionTypeName(only);
      if (name === "TEXT") {
        return [[only, cleanDirectTextAnswer(answer)]];
      }
      if (name === "FILL_IN" || name === "BANKED_CLOZE" || name === "LISTENING_FILL_IN") {
        const count = counts[0];
        const values2 = parseBankedAnswer(answer, count).map((value) => String(value ?? "").trim());
        if (!values2.length || !values2.some(Boolean)) {
          return [[only, String(answer ?? "").trim()]];
        }
        const capitalized = capitalizeSentenceStartIfNeeded(only.text ?? "", values2);
        return [
          [
            only,
            capitalized.map((value, blankIndex) => value ? `${blankIndex + 1}.${value}` : "").filter(Boolean).join(" ")
          ]
        ];
      }
      return [[only, String(answer ?? "").trim()]];
    }
    const map = parseNumberedMap(answer);
    const complete = [];
    for (let index = 1; index <= total; index += 1) {
      complete.push(String(map.get(index) ?? "").trim());
    }
    let values = complete;
    if (values.some((value) => !value)) {
      values = parseBankedAnswer(answer, total).map((value) => String(value ?? "").trim());
    }
    if (values.some((value) => !value)) {
      const lines = String(answer ?? "").split(/\r?\n/).map((line) => cleanDirectTextAnswer(line)).filter(Boolean);
      if (lines.length >= total) values = lines.slice(0, total);
    }
    const out = [];
    let offset = 0;
    for (let index = 0; index < questions.length; index += 1) {
      const question = questions[index];
      const count = counts[index];
      const local = values.slice(offset, offset + count);
      offset += count;
      const capitalized = capitalizeSentenceStartIfNeeded(question.text, local);
      if (questionTypeName(question) === "TEXT") {
        out.push([question, cleanDirectTextAnswer(local.join(" "))]);
        continue;
      }
      out.push([
        question,
        capitalized.map((value, blankIndex) => `${blankIndex + 1}.${value}`).join(" ")
      ]);
    }
    return out;
  }
  function installPointerCaptureStub(win) {
    const page = win ?? (typeof window !== "undefined" ? window : null);
    const ElementCtor = page?.Element ?? (typeof Element !== "undefined" ? Element : null);
    const Proto = ElementCtor?.prototype;
    if (!Proto) return () => void 0;
    const record = Proto;
    const originals = {
      set: record.setPointerCapture,
      release: record.releasePointerCapture,
      has: record.hasPointerCapture
    };
    try {
      Object.defineProperty(Proto, "setPointerCapture", {
        configurable: true,
        value: () => void 0
      });
      Object.defineProperty(Proto, "releasePointerCapture", {
        configurable: true,
        value: () => void 0
      });
      Object.defineProperty(Proto, "hasPointerCapture", {
        configurable: true,
        value: () => true
      });
    } catch {
    }
    return () => {
      try {
        if (originals.set === void 0) delete record.setPointerCapture;
        else Object.defineProperty(Proto, "setPointerCapture", { configurable: true, value: originals.set });
        if (originals.release === void 0) delete record.releasePointerCapture;
        else
          Object.defineProperty(Proto, "releasePointerCapture", {
            configurable: true,
            value: originals.release
          });
        if (originals.has === void 0) delete record.hasPointerCapture;
        else Object.defineProperty(Proto, "hasPointerCapture", { configurable: true, value: originals.has });
      } catch {
      }
    };
  }
  function dispatchMouseAt(target, win, type, point, buttons) {
    const Ctor = win && typeof win.MouseEvent === "function" ? win.MouseEvent : typeof MouseEvent === "function" ? MouseEvent : null;
    if (!Ctor) return;
    try {
      target.dispatchEvent(
        new Ctor(type, {
          bubbles: true,
          cancelable: true,
          composed: true,
          view: win,
          clientX: point.x,
          clientY: point.y,
          button: 0,
          buttons
        })
      );
    } catch {
    }
  }
  function centerOf(element) {
    try {
      const rect = element.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    } catch {
      return { x: 0, y: 0 };
    }
  }
  function sleepDeps2(deps) {
    return deps.sleepFn ?? ((ms) => ms > 0 ? sleep(ms, deps.signal) : Promise.resolve());
  }
  var PublishAnswerExecutor = class {
    log;
    win;
    signal;
    last_rejection = "";
    _doc;
    _sleep;
    _now;
    _fetchAudio;
    _synthesizer;
    _dropdownTimeout;
    _submitTimeout;
    _recordTimeout;
    _samplePlaySeconds;
    _vocabRecordEnabled;
    constructor(options = {}) {
      const logger = options.logger;
      if (options.log) this.log = options.log;
      else if (typeof logger === "function") this.log = logger;
      else if (logger && typeof logger.log === "function") {
        this.log = (message) => logger.log(message);
      } else this.log = () => void 0;
      this.win = options.win ?? null;
      this.signal = options.signal;
      this._doc = resolveDocument(options.doc, options.win);
      this._sleep = sleepDeps2(options);
      this._now = options.now ?? (() => Date.now());
      this._fetchAudio = options.fetchAudio ?? ((url) => fetchAudioBytes(url));
      this._synthesizer = options.synthesizer ?? null;
      this._dropdownTimeout = Math.max(50, options.dropdownTimeoutMs ?? 5e3);
      this._submitTimeout = Math.max(100, options.submitTimeoutMs ?? 2e4);
      this._recordTimeout = Math.max(100, options.recordTimeoutMs ?? 12e4);
      this._samplePlaySeconds = Math.max(0, options.samplePlaySeconds ?? 3);
      this._vocabRecordEnabled = options.config?.vocab_record_enabled !== false;
    }
    async _waitUntil(check, timeoutMs, intervalMs = 100, signal) {
      const start = this._now();
      let attempts = 0;
      for (; ; ) {
        attempts += 1;
        if ((signal ?? this.signal)?.aborted) return false;
        if (check()) return true;
        if (attempts > 1e4 || this._now() - start >= timeoutMs) return false;
        try {
          await this._sleep(intervalMs);
        } catch {
          return false;
        }
      }
    }
    /** 展开组内/祖先所有隐藏的折叠内容。 */
    async revealGroup(groupEl) {
      const win = this.win ?? groupEl.ownerDocument.defaultView ?? null;
      const candidates = [];
      for (let node = groupEl; node; node = node.parentElement) {
        for (const content of node.querySelectorAll(
          '[data-lexical-node-type="collapsible-content"]'
        )) {
          candidates.push(content);
        }
        if (node.matches('[data-lexical-node-type="collapsible-content"]')) candidates.push(node);
      }
      let revealed = 0;
      for (const content of new Set(candidates)) {
        const hidden = content.hasAttribute("hidden") || /none|hidden/i.test(content.style?.display ?? "") || /hidden/i.test(content.style?.contentVisibility ?? "") || !isReallyVisible(content, win);
        if (!hidden) continue;
        const head = content.previousElementSibling?.querySelector(
          '[data-lexical-node-type="collapsible-head"], summary'
        ) ?? content.previousElementSibling ?? content.parentElement?.querySelector(
          '[data-lexical-node-type="collapsible-head"], summary'
        );
        if (!head) continue;
        safeClick(head, win);
        if (await this._waitUntil(() => isReallyVisible(content, win), 1200, 100)) {
          revealed += 1;
        }
      }
      return revealed;
    }
    // ----------------------------------------------------------------------- //
    // 下拉候选抓取
    // ----------------------------------------------------------------------- //
    _dropdownTriggers(groupEl) {
      const blanks = [...groupEl.querySelectorAll("span[data-dig-empty-id]")];
      const out = [];
      const seen = /* @__PURE__ */ new Set();
      for (const blank of blanks) {
        const local = first4(blank, DROPDOWN_TRIGGER_SELECTORS, this.win);
        const trigger = local ?? blank;
        if (!seen.has(trigger)) {
          seen.add(trigger);
          out.push(trigger);
        }
      }
      if (out.length) return out;
      for (const element of queryAll5(groupEl, DROPDOWN_TRIGGER_SELECTORS.join(", "), this.win)) {
        if (seen.has(element)) continue;
        seen.add(element);
        out.push(element);
      }
      return out;
    }
    _findPopup(trigger) {
      const doc = trigger.ownerDocument;
      for (const selector of DROPDOWN_POPUP_SELECTORS) {
        for (const popup of queryAll5(doc, selector, this.win)) {
          const options = queryAll5(popup, DROPDOWN_OPTION_SELECTORS.join(", "), this.win);
          if (options.length) return popup;
        }
      }
      const local = trigger.querySelector(DROPDOWN_POPUP_SELECTORS.join(", "));
      return local ?? null;
    }
    _popupOptions(popup) {
      const options = queryAll5(popup, DROPDOWN_OPTION_SELECTORS.join(", "), this.win);
      const texts = [];
      const seen = /* @__PURE__ */ new Set();
      for (const option of options) {
        if (options.some((other) => other !== option && option.contains(other))) continue;
        const text = textOf6(option);
        if (!text || isDropdownPlaceholder(text)) continue;
        const key = normalizeDropdownText(text);
        if (seen.has(key)) continue;
        seen.add(key);
        texts.push(text);
        if (texts.length >= 20) break;
      }
      return texts;
    }
    /** 逐个打开下拉空位抓候选（每空 ≤20），然后关闭。 */
    async peekDropdownOptions(groupEl) {
      const triggers = this._dropdownTriggers(groupEl);
      const result = [];
      for (const trigger of triggers) {
        if (this.signal?.aborted) break;
        if (trigger.tagName === "SELECT") {
          result.push(
            [...trigger.options].map((option) => cleanText(option.textContent ?? "")).filter((text) => text && !isDropdownPlaceholder(text)).slice(0, 20)
          );
          continue;
        }
        safeClick(trigger, this.win);
        const popup = await this._waitUntil(
          () => this._findPopup(trigger) !== null,
          this._dropdownTimeout,
          100
        ) ? this._findPopup(trigger) : null;
        result.push(popup ? this._popupOptions(popup) : []);
        try {
          const doc = trigger.ownerDocument;
          doc.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        } catch {
        }
        safeClick(trigger, this.win);
      }
      return result;
    }
    // ----------------------------------------------------------------------- //
    // 执行入口
    // ----------------------------------------------------------------------- //
    async executeGroup(groupRef, questions, answers, options = {}) {
      if (!questions.length) return true;
      await this.revealGroup(groupRef.element);
      let prepared;
      if (typeof answers === "string") {
        prepared = preparePublishAnswers(questions, answers);
      } else if (answers.length === questions.length) {
        prepared = questions.map((question, index) => [
          question,
          String(answers[index] ?? "")
        ]);
      } else if (answers.length === 1 && questions.length > 1) {
        prepared = preparePublishAnswers(questions, String(answers[0] ?? ""));
      } else {
        return false;
      }
      if (groupRef.kind === "record") {
        return this._executeRecordGroup(groupRef, prepared, options.signal);
      }
      for (const [question, answer] of prepared) {
        if (this.signal?.aborted || options.signal?.aborted) return false;
        const ok = await this._executeQuestion(groupRef, question, answer, options);
        if (!ok) {
          this.log(`  v3 题组作答失败：${question.text.slice(0, 80)}`);
          return false;
        }
      }
      return true;
    }
    async _executeQuestion(groupRef, question, answer, options) {
      switch (groupRef.kind) {
        case "choice":
          return this._answerChoice(question, answer, options.signal);
        case "true_false":
          return this._answerTrueFalse(question, answer, options.signal);
        case "fill":
          return this._answerFill(question, answer, options.signal);
        case "dropdown":
          return this._answerDropdown(question, answer, options.signal);
        case "text":
          return this._answerText(question, answer, options.signal);
        case "sorting":
          return this._answerSorting(question, answer, options.signal);
        case "link_match":
          return this.answerLinkMatch(question, answer, options.signal);
        default:
          return false;
      }
    }
    _optionLetters(question) {
      return (question.options ?? []).map(
        (option, index) => String(option.letter || String.fromCharCode(65 + index)).toUpperCase()
      );
    }
    async _answerChoice(question, answer, signal) {
      const options = question.options ?? [];
      if (!options.length) return false;
      const valid = this._optionLetters(question);
      let letters = parseChoiceLetters(answer, valid);
      if (!letters.length) {
        letters = lettersFromOptionText(answer, question);
      }
      if (!letters.length) {
        const exact = String(answer ?? "").trim().toUpperCase();
        if (/^\d+$/.test(exact)) {
          const index = Number(exact) - 1;
          if (index >= 0 && index < valid.length) letters = [valid[index]];
        } else {
          const hit = valid.find((letter) => exact === letter);
          if (hit) letters = [hit];
        }
      }
      if (!letters.length) return false;
      const multiple = questionTypeName(question) === "MULTIPLE_CHOICE";
      if (!multiple && letters.length !== 1) return false;
      if (question.is_evaluation || options.some((option) => attr3(option.element, "role") === "radio")) {
        const target = options.find((option) => option.letter === letters[0]);
        const targetElement = target?.element;
        if (!targetElement) return false;
        safeClick(targetElement, this.win) || jsMouseClick(targetElement, this.win);
        return this._waitUntil(
          () => attr3(targetElement, "aria-checked") === "true" || isSelectedElement2(targetElement),
          1500,
          50,
          signal
        );
      }
      if (!multiple) {
        const target = options.find((option) => option.letter === letters[0]);
        const targetElement = target?.element;
        if (!targetElement) return false;
        if (isSelectedElement2(targetElement)) return true;
        safeClick(targetElement, this.win);
        return true;
      }
      const desired = new Set(letters);
      let clicked = 0;
      for (const option of options) {
        if (signal?.aborted) return false;
        const should = desired.has(option.letter);
        const element = option.element;
        if (!element) continue;
        if (isSelectedElement2(element) === should) continue;
        if (safeClick(element, this.win)) clicked += 1;
      }
      return clicked > 0 || options.every(
        (option) => Boolean(option.element) && isSelectedElement2(option.element) === desired.has(option.letter)
      );
    }
    _answerTrueFalse(question, answer, signal) {
      const normalized = normalizeTrueFalse(answer);
      if (!normalized) return false;
      const options = question.options ?? [];
      let target = options.find((option) => option.letter === normalized) ?? options.find((option) => {
        const text = option.text.toUpperCase();
        return normalized === "T" ? /^(TRUE|T|正确|对)$/.test(text) : /^(FALSE|F|错误|错)$/.test(text);
      });
      if (!target?.element) {
        const root = question.element;
        if (!root) return false;
        const candidates = [...root.querySelectorAll('[data-option-value], [class*="answer_option"]')];
        const element = candidates.find((candidate) => {
          const text = textOf6(candidate).toUpperCase();
          return normalized === "T" ? /^(TRUE|T|正确|对)$/.test(text) || attr3(candidate, "data-option-value").toUpperCase() === "T" : /^(FALSE|F|错误|错)$/.test(text) || attr3(candidate, "data-option-value").toUpperCase() === "F";
        });
        if (!element) return false;
        safeClick(element, this.win);
        return true;
      }
      if (isSelectedElement2(target.element)) return true;
      safeClick(target.element, this.win) || jsMouseClick(target.element, this.win);
      return true;
    }
    _answerFill(question, answer, signal) {
      const blanks = question.banked_blanks ?? [];
      const count = Math.max(blanks.length, questionAnswerCount(question));
      if (!count) return false;
      const values = parseBankedAnswer(answer, count).map((value) => cleanText(value));
      if (values.length !== count || values.some((value) => !value)) return false;
      const fields = (question.inputs ?? []).map(
        (item) => item && typeof item === "object" && item.nodeType === 1 ? nativeInput(item) : null
      );
      if (fields.length !== count || fields.some((field) => !field)) return false;
      for (let index = 0; index < fields.length; index += 1) {
        if (signal?.aborted) return false;
        if (!fillTextInputVerified(fields[index], values[index], this.win)) return false;
      }
      return true;
    }
    /**
     * C-19：优先用 `question.inputs`（解析时已按小题定位），
     * 先按题号抽取答案，避免多题编号回复整段倒进一个文本框。
     */
    _answerText(question, answer, signal) {
      const declared = (question.inputs ?? []).filter(
        (item) => Boolean(item) && typeof item === "object" && item.nodeType === 1
      );
      const declaredFields = declared.map((element) => nativeInput(element)).filter(
        (field) => Boolean(field) && attr3(field, "placeholder") !== "请输入"
      );
      const fields = declaredFields.length ? declaredFields : inputFields(question.element, this.win).filter(
        (field) => attr3(field, "placeholder") !== "请输入"
      );
      if (!fields.length) return false;
      const count = fields.length;
      const numbered = extractAnswerByNumber(answer, question.number);
      let values;
      if (count === 1) {
        values = [numbered || cleanDirectTextAnswer(answer)];
      } else {
        const source = numbered || answer;
        values = parseBankedAnswer(source, count).map((value) => cleanDirectTextAnswer(value));
        if (values.some((value) => !value.trim())) {
          values = parseBankedAnswer(answer, count).map((value) => cleanDirectTextAnswer(value));
        }
      }
      if (values.length !== count || values.some((value) => !value.trim())) return false;
      for (let index = 0; index < fields.length; index += 1) {
        if (signal?.aborted) return false;
        if (!fillTextInputVerified(fields[index], values[index], this.win)) return false;
      }
      return true;
    }
    // ----------------------------------------------------------------------- //
    // 下拉
    // ----------------------------------------------------------------------- //
    _answeredTriggerText(trigger) {
      const selection = trigger.querySelector(
        '[class*="selection-item"], [class*="digEmptySelectView_content"], [class*="selectValue"], .user-answer-text'
      );
      if (selection) return textOf6(selection);
      if (trigger.tagName === "SELECT") {
        const select = trigger;
        return cleanText(select.options?.[select.selectedIndex]?.textContent ?? "");
      }
      return textOf6(trigger);
    }
    async _answerDropdown(question, answer, signal) {
      const triggers = this._dropdownTriggers(question.element);
      const count = questionAnswerCount(question) || triggers.length;
      const values = parseBankedAnswer(answer, count).map((value) => cleanText(value));
      if (!triggers.length || triggers.length !== count || values.length !== count || values.some((value) => !value)) {
        return false;
      }
      for (let index = 0; index < triggers.length; index += 1) {
        if (signal?.aborted) return false;
        const trigger = triggers[index];
        const candidates = (question.banked_blanks ?? [])[index]?.options ?? [];
        const choice = this._resolveChoice(values[index], candidates);
        if (!choice) return false;
        if (trigger.tagName === "SELECT") {
          if (!this._selectNative(trigger, choice)) return false;
          continue;
        }
        const before = this._answeredTriggerText(trigger);
        if (!isDropdownPlaceholder(before) && normalizeDropdownText(before) === normalizeDropdownText(choice)) {
          continue;
        }
        safeClick(trigger, this.win);
        const popupReady = await this._waitUntil(
          () => this._findPopup(trigger) !== null,
          this._dropdownTimeout,
          100,
          signal
        );
        const popup = popupReady ? this._findPopup(trigger) : null;
        if (popup) {
          const options = queryAll5(popup, DROPDOWN_OPTION_SELECTORS.join(", "), this.win);
          const target = options.find(
            (option) => normalizeDropdownText(textOf6(option)) === normalizeDropdownText(choice)
          ) ?? (/^[A-Z]$/.test(choice) ? options[choice.charCodeAt(0) - 65] ?? null : null) ?? options.find((option) => {
            const text = normalizeDropdownText(textOf6(option));
            const targetText = normalizeDropdownText(choice);
            return text.includes(targetText) || targetText.includes(text);
          });
          if (target) {
            safeClick(target, this.win);
            const selected = await this._waitUntil(
              () => normalizeDropdownText(this._answeredTriggerText(trigger)) === normalizeDropdownText(choice) || !isDropdownPlaceholder(this._answeredTriggerText(trigger)) && normalizeDropdownText(this._answeredTriggerText(trigger)).includes(
                normalizeDropdownText(choice)
              ),
              1200,
              50,
              signal
            );
            if (selected) continue;
          }
        }
        const inline = inlineDropdownInput(trigger);
        if (inline && fillTextInputVerified(inline, choice, this.win)) {
          this.log(`  下拉空 ${index + 1} 无弹层，直接写入输入框`);
          continue;
        }
        if (this._callReactOnChange(trigger, choice)) {
          const applied = await this._waitUntil(
            () => !isDropdownPlaceholder(this._answeredTriggerText(trigger)),
            Math.min(800, this._dropdownTimeout),
            50,
            signal
          );
          if (applied) {
            this.log(`  下拉空 ${index + 1} 通过 React onChange 同步`);
            continue;
          }
          this.log(`  下拉空 ${index + 1} React onChange 未改变占位文本`);
        }
        this.log(`  下拉空 ${index + 1} 未能确认选中`);
        return false;
      }
      return true;
    }
    _resolveChoice(value, candidates) {
      const target = String(value ?? "").trim();
      const list = candidates.map((candidate) => String(candidate));
      if (!list.length) return target;
      const exact = list.find((candidate) => candidate === target);
      if (exact) return exact;
      const normalized = normalizeDropdownText(target);
      const byText = list.find((candidate) => normalizeDropdownText(candidate) === normalized);
      if (byText) return byText;
      const letter = /^([A-Za-z])(?:[.、:：)）]\s*(.*))?$/.exec(target);
      if (letter) {
        const body = String(letter[2] ?? "").trim();
        if (body) {
          const bodyNormalized = normalizeDropdownText(body);
          const byBody = list.find(
            (candidate) => normalizeDropdownText(candidate) === bodyNormalized
          );
          if (byBody) return byBody;
        }
        const index = letter[1].toUpperCase().charCodeAt(0) - 65;
        if (index >= 0 && index < list.length) return list[index];
      }
      return target;
    }
    _selectNative(trigger, choice) {
      const select = trigger;
      const option = [...select.options ?? []].find(
        (candidate) => normalizeDropdownText(candidate.textContent ?? "") === normalizeDropdownText(choice)
      );
      if (!option) return false;
      select.value = option.value;
      trigger.dispatchEvent(new Event("input", { bubbles: true }));
      trigger.dispatchEvent(new Event("change", { bubbles: true }));
      return !isDropdownPlaceholder(this._answeredTriggerText(trigger));
    }
    _callReactOnChange(element, value) {
      const record = element;
      let fiber = null;
      for (const key of Object.keys(record)) {
        if (key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$")) {
          fiber = record[key];
          break;
        }
      }
      let depth = 0;
      while (fiber && depth < 12) {
        const props = fiber.memoizedProps;
        const onChange = props?.onChange;
        if (typeof onChange === "function") {
          try {
            onChange({ target: { value }, currentTarget: { value } });
            return true;
          } catch {
            try {
              onChange(value);
              return true;
            } catch {
              return false;
            }
          }
        }
        fiber = fiber.return ?? null;
        depth += 1;
      }
      return false;
    }
    // ----------------------------------------------------------------------- //
    // 排序 / 连线
    // ----------------------------------------------------------------------- //
    _sortRows(question) {
      const listed = question.sort_rows?.map((row) => row.element) ?? [];
      const rows = listed.length ? listed : queryAll5(question.element, "[data-optionid][data-index]", this.win);
      return [...rows].sort(
        (left, right) => Number(attr3(left, "data-index")) - Number(attr3(right, "data-index"))
      );
    }
    async _answerSorting(question, answer, signal) {
      const rows = this._sortRows(question);
      if (rows.length < 2) return false;
      const letters = (question.options ?? []).map(
        (option, index) => String(option.letter || String.fromCharCode(65 + index)).toUpperCase()
      );
      const targetLetters = parseSortingOrder(answer, letters);
      if (!targetLetters.length) return false;
      const idByLetter = /* @__PURE__ */ new Map();
      rows.forEach((row, index) => idByLetter.set(letters[index], attr3(row, "data-optionid")));
      const targetIds = targetLetters.map((letter) => idByLetter.get(letter) ?? "");
      if (targetIds.some((id) => !id)) return false;
      const doc = question.element.ownerDocument;
      const win = this.win ?? doc.defaultView ?? null;
      for (let position = 0; position < targetIds.length; position += 1) {
        if (signal?.aborted) return false;
        const current = this._sortRows(question);
        if (attr3(current[position], "data-optionid") === targetIds[position]) continue;
        const sourceIndex = current.findIndex(
          (row) => attr3(row, "data-optionid") === targetIds[position]
        );
        if (sourceIndex < 0) return false;
        const source = current[sourceIndex];
        const target = current[position];
        const handle = source.querySelector('[class*="q-drag_dragBox"]') ?? source.querySelector('[class*="drag"]') ?? source;
        const from = centerOf(handle);
        const to = centerOf(target);
        dispatchMouseAt(handle, win, "mousedown", from, 1);
        for (let step = 1; step <= 12; step += 1) {
          const ratio = step / 12;
          const point = {
            x: from.x + (to.x - from.x) * ratio,
            y: from.y + (to.y - from.y) * ratio
          };
          dispatchMouseAt(doc, win, "mousemove", point, 1);
          dispatchMouseAt(target, win, "mousemove", point, 1);
        }
        dispatchMouseAt(target, win, "mouseup", to, 0);
        const container = source.parentElement;
        if (container) {
          container.insertBefore(source, target);
        }
        source.setAttribute("data-index", String(position));
        target.setAttribute("data-index", String(sourceIndex));
        await this._sleep(20);
      }
      const finalRows = this._sortRows(question);
      const finalIds = finalRows.map((row) => attr3(row, "data-optionid"));
      const verified = finalIds.join("|") === targetIds.join("|");
      if (!verified) this.log("  v3 排序未能确认最终顺序");
      return verified;
    }
    _reactFlowNodes(root, side) {
      return queryAll5(root, ".react-flow__node", this.win).filter((node) => {
        const handle = node.querySelector(".react-flow__handle");
        return attr3(handle, "data-handlepos") === side;
      });
    }
    _edgeCount(root) {
      try {
        return root.querySelectorAll(".react-flow__edge").length;
      } catch {
        return 0;
      }
    }
    /** React Flow 连线作答（v2 / v3 共用；`question` 只需带 `element`）。 */
    async answerLinkMatch(question, answer, signal) {
      const root = question.element;
      if (!root) return false;
      const prompts = this._reactFlowNodes(root, "right");
      const options = this._reactFlowNodes(root, "left");
      if (!prompts.length || !options.length) return false;
      const pairs = parseLinkAnswer(answer, prompts.length, options.length);
      if (!pairs.length) return false;
      const doc = root.ownerDocument;
      const win = doc?.defaultView ?? this.win ?? null;
      const restore = installPointerCaptureStub(win);
      try {
        for (const [promptIndex, letter] of pairs) {
          if (signal?.aborted) return false;
          const source = prompts[promptIndex];
          const target = options[letter.charCodeAt(0) - 65];
          if (!source || !target) return false;
          const sourceHandle = source.querySelector('.react-flow__handle-right, .react-flow__handle[data-handlepos="right"]') ?? source.querySelector(".react-flow__handle") ?? source;
          const targetHandle = target.querySelector('.react-flow__handle-left, .react-flow__handle[data-handlepos="left"]') ?? target.querySelector(".react-flow__handle") ?? target;
          const from = centerOf(sourceHandle);
          const to = centerOf(targetHandle);
          const beforeEdges = this._edgeCount(root);
          dispatchMouseAt(sourceHandle, win, "mousedown", from, 1);
          for (let step = 1; step <= 12; step += 1) {
            const ratio = step / 12;
            const point = {
              x: from.x + (to.x - from.x) * ratio,
              y: from.y + (to.y - from.y) * ratio
            };
            dispatchMouseAt(sourceHandle, win, "mousemove", point, 1);
          }
          dispatchMouseAt(targetHandle, win, "mousemove", to, 1);
          dispatchMouseAt(targetHandle, win, "mouseup", to, 0);
          const added = await this._waitUntil(
            () => this._edgeCount(root) > beforeEdges,
            1500,
            50,
            signal
          );
          if (!added) {
            this.log("  v3 连线未产生新的 edge");
            return false;
          }
        }
        return this._edgeCount(root) >= prompts.length;
      } finally {
        restore();
      }
    }
    // ----------------------------------------------------------------------- //
    // 录音
    // ----------------------------------------------------------------------- //
    _sampleAudioUrls(groupEl) {
      const urls = [];
      for (const selector of SAMPLE_AUDIO_SELECTORS) {
        for (const audio of groupEl.querySelectorAll(selector)) {
          const src = attr3(audio, "src");
          if (src && !urls.includes(src)) urls.push(src);
        }
      }
      return urls;
    }
    _prepSeconds(groupEl, question) {
      if (typeof question.prep_seconds === "number" && question.prep_seconds > 0) {
        return question.prep_seconds;
      }
      const text = textOf6(groupEl.querySelector('[class*="i-record-count-down_title-wrapper"]'));
      const match = /准备时长\s*(\d{2})\s*:\s*(\d{2})/.exec(text);
      return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
    }
    _recordButton(root) {
      return first4(root, RECORD_BUTTON_SELECTORS, this.win) ?? first4(root, ["button"], this.win);
    }
    async _playSample(urls, signal) {
      if (!urls.length || this._samplePlaySeconds <= 0) return;
      const doc = this._doc ?? this.win?.document ?? null;
      if (!doc) return;
      const audio = doc.createElement("audio");
      audio.src = urls[0];
      try {
        audio.muted = true;
        audio.muted = true;
        const playing = audio.play();
        if (playing && typeof playing.then === "function") {
          await playing;
        }
      } catch {
        return;
      }
      const start = this._now();
      await this._waitUntil(
        () => {
          const current = Number(audio.currentTime ?? 0);
          const ended = audio.ended === true;
          return ended || current >= this._samplePlaySeconds;
        },
        Math.max(1e3, this._samplePlaySeconds * 2e3),
        100,
        signal
      );
      try {
        audio.pause();
      } catch {
      }
    }
    async _answerRecord(question, groupEl, signal, scriptAnswer) {
      const win = this.win ?? groupEl.ownerDocument.defaultView ?? null;
      const sampleUrls = this._sampleAudioUrls(groupEl);
      const itemUrls = (question.record_items ?? []).map((item) => String(item.url ?? "")).filter(Boolean);
      const audioUrls = itemUrls.length ? itemUrls : sampleUrls;
      await this._playSample(audioUrls, signal);
      const sampleBytes = audioUrls.length ? await this._fetchAudio(audioUrls[0]) : null;
      let bytes = sampleBytes;
      let synthesized = false;
      if (!bytes) {
        const script = String(scriptAnswer ?? "").trim() || String(question.text ?? "").trim();
        if (!this._synthesizer) {
          this.log("  v3 录音题缺少样音且未配置 TTS，无法注入虚拟麦克风");
          return false;
        }
        if (!script) {
          this.log("  v3 录音题缺少样音且没有可朗读文本，无法合成语音");
          return false;
        }
        try {
          bytes = await this._synthesizer.synthesize(script);
        } catch (error) {
          this.log(
            `  v3 口语稿语音合成失败：${error instanceof Error ? error.message : String(error)}`
          );
          bytes = null;
        }
        if (!bytes) {
          this.log("  v3 口语稿语音合成未返回音频，无法注入虚拟麦克风");
          return false;
        }
        synthesized = true;
      }
      const prep = this._prepSeconds(groupEl, question);
      const button = this._recordButton(question.element);
      if (!button) return false;
      const mic = virtualMicOf(win);
      if (!mic) return false;
      const beforeCalls = mic.calls;
      const beforeUploaded = new Set(
        [...groupEl.querySelectorAll("audio[src]")].map((audio) => attr3(audio, "src")).filter((src) => /^https?:\/\//i.test(src) && !sampleUrls.includes(src))
      );
      try {
        const loaded = await loadAudioIntoVirtualMic(win, bytes, prep + 0.8, synthesized ? 105 : 0);
        if (!loaded.ok) return false;
        const clip = loaded.dur ?? 0;
        safeClick(button, win) || jsMouseClick(button, win);
        const started = await this._waitUntil(
          () => mic.calls > beforeCalls,
          (prep + 15) * 1e3,
          100,
          signal
        );
        if (!started) return false;
        await this._sleep(Math.max(0, clip + 1) * 1e3);
        safeClick(button, win) || jsMouseClick(button, win);
        const timeout = clamp(clip, 30, 120) * 1e3;
        return this._waitUntil(
          () => [...groupEl.querySelectorAll("audio[src]")].some((audio) => {
            const src = attr3(audio, "src");
            return /^https?:\/\//i.test(src) && !src.startsWith("blob:") && !sampleUrls.includes(src) && !beforeUploaded.has(src);
          }),
          Math.min(timeout, this._recordTimeout),
          250,
          signal
        );
      } finally {
        disarmVirtualMic(win);
      }
    }
    /**
     * 1:1 移植 Python `_publish_select_record_question`：按 `data-question-id` 定位目标
     * 小题，根据当前唯一可见的节点决定点「下一个」还是「上一个」，每轮验证目标可见。
     */
    async _selectRecordQuestion(groupEl, question, signal) {
      const nodes = [...groupEl.querySelectorAll("[data-question-id]")];
      if (!nodes.length) return true;
      const targetId = String(
        question.question_id ?? attr3(question.element, "data-question-id")
      ).trim();
      if (!targetId) return false;
      for (let attempt = 0; attempt <= nodes.length; attempt += 1) {
        if ((signal ?? this.signal)?.aborted) return false;
        const desired = nodes.findIndex(
          (node) => attr3(node, "data-question-id") === targetId
        );
        if (desired < 0) return false;
        const visible2 = nodes.map((node, index) => ({ node, index })).filter(({ node }) => isReallyVisible(node, this.win)).map(({ index }) => index);
        if (visible2.includes(desired)) return true;
        if (visible2.length !== 1) return false;
        const label = visible2[0] < desired ? "下一个" : "上一个";
        const button = queryAll5(
          groupEl,
          '[class*="q-oral-header_handle-btn"]',
          this.win
        ).find(
          (handle) => textOf6(handle).includes(label) && !(handle.getAttribute("class") ?? "").toLowerCase().includes("disabled") && !handle.hasAttribute("disabled")
        );
        if (!button || !(safeClick(button, this.win) || jsMouseClick(button, this.win))) {
          return false;
        }
        await this._sleep(300);
        await this._waitUntil(
          () => isReallyVisible(nodes[desired], this.win),
          3e3,
          100,
          signal
        );
      }
      return false;
    }
    /** 本题节点是否已经上传过非样音的 http 录音（重做时避免重复消耗次数）。 */
    _isRecordNodeUploaded(node, sampleUrls) {
      if (!node) return false;
      for (const audio of node.querySelectorAll("audio[src]")) {
        if (audio.closest(
          '[class*="answer_sample-audio-wrapper"], [class*="sample-audio"], [class*="q-oral-vocabulary-content_media"], [data-lexical-node-type="insert-audio"]'
        )) {
          continue;
        }
        const src = attr3(audio, "src");
        if (/^https?:\/\//i.test(src) && !sampleUrls.includes(src)) return true;
      }
      return false;
    }
    async _executeRecordGroup(groupRef, prepared, signal) {
      const questions = prepared.map(([question]) => question);
      const sampleUrls = this._sampleAudioUrls(groupRef.element);
      const vocabularyNoRecord = groupRef.type === "vocabulary_group" && !this._vocabRecordEnabled;
      if (vocabularyNoRecord) {
        this.log("  词汇题已关闭录音：只逐个切换到每个单词，不点击录音按钮");
      }
      for (let index = 0; index < questions.length; index += 1) {
        if (signal?.aborted || this.signal?.aborted) return false;
        const question = questions[index];
        if (!await this._selectRecordQuestion(groupRef.element, question, signal)) {
          this.log("  无法切换到目标口语小题，不提交");
          return false;
        }
        if (this._isRecordNodeUploaded(question.element, sampleUrls)) {
          this.log("  本题已有上传录音，保留现有结果");
          continue;
        }
        if (vocabularyNoRecord) {
          await this._sleep(300);
          continue;
        }
        const ok = await this._answerRecord(question, groupRef.element, signal, prepared[index]?.[1]);
        if (!ok) return false;
      }
      return true;
    }
    // ----------------------------------------------------------------------- //
    // 提交
    // ----------------------------------------------------------------------- //
    findSubmitButton(groupEl) {
      return first4(groupEl, ['[data-ipublish-event-type="question-submit"]'], this.win) ?? queryAll5(groupEl, 'button, [role="button"]', this.win).find(
        (button) => /^(?:\s*提交|\s*submit)/i.test(textOf6(button))
      ) ?? null;
    }
    buttonIsSubmitted(btn) {
      if (!btn) return false;
      const text = textOf6(btn);
      return SUBMITTED_KEYWORDS2.some((keyword) => text.includes(keyword));
    }
    findRejectionMessage(doc, parentDocs = []) {
      const target = resolveDocument(doc ?? this._doc, this.win);
      const docs = [];
      const push = (candidate) => {
        if (!candidate || !candidate.body || docs.includes(candidate)) return;
        docs.push(candidate);
      };
      push(target);
      for (const candidate of parentDocs) push(candidate);
      if (target) {
        try {
          push(target.defaultView?.parent?.document ?? null);
        } catch {
        }
      }
      for (const current of docs) {
        const found = this._rejectionInDocument(current);
        if (found) return found;
      }
      return "";
    }
    /** 先查 toast/modal 候选（P2-7 限定集合），未命中再做轻量回退扫描。 */
    _rejectionInDocument(doc) {
      const win = doc.defaultView ?? this.win;
      try {
        for (const element of doc.querySelectorAll(REJECTION_CANDIDATE_SELECTOR)) {
          if (!isReallyVisible(element, win)) continue;
          const text = textOf6(element);
          if (!text || text.length > 120) continue;
          if (REJECTION_PATTERN.test(text)) return text;
        }
      } catch {
      }
      const body = doc.body;
      if (!body) return "";
      try {
        for (const element of body.querySelectorAll("*")) {
          if (element.children.length > 2) continue;
          if (!isReallyVisible(element, win)) continue;
          const text = textOf6(element);
          if (!text || text.length > 120) continue;
          if (REJECTION_PATTERN.test(text)) return text;
        }
      } catch {
      }
      return "";
    }
    async submitAndWaitGraded(groupEl, doc, options = {}) {
      const signal = options.signal ?? this.signal;
      const targetDoc = resolveDocument(doc ?? this._doc, this.win);
      const resolveGroup = () => {
        try {
          const current = options.resolver ? options.resolver() : groupEl;
          if (current && current.isConnected) return current;
          return groupEl.isConnected ? groupEl : null;
        } catch {
          return groupEl.isConnected ? groupEl : null;
        }
      };
      const initial = resolveGroup();
      if (!initial) return "failed";
      let button = this.findSubmitButton(initial);
      if (this.buttonIsSubmitted(button)) return "graded";
      if (!button) {
        this.log("  v3 未找到题组提交按钮");
        return "failed";
      }
      this.last_rejection = "";
      safeClick(button, this.win) || jsMouseClick(button, this.win);
      const timeout = Math.max(100, options.timeoutMs ?? this._submitTimeout);
      const start = this._now();
      let attempts = 0;
      for (; ; ) {
        attempts += 1;
        if (signal?.aborted) return "failed";
        const current = resolveGroup();
        if (!current) return "failed";
        button = this.findSubmitButton(current);
        if (this.buttonIsSubmitted(button) || current.querySelector('[class*="answerPreview"]')) {
          return "graded";
        }
        if (targetDoc) {
          const rejection = this.findRejectionMessage(targetDoc);
          if (rejection) {
            this.last_rejection = rejection;
            this.log(`  v3 题组被平台拒绝：${rejection}`);
            return "rejected";
          }
        }
        if (attempts > 1e4 || this._now() - start >= timeout) {
          this.log("  v3 提交等待评分超时");
          return "failed";
        }
        try {
          await this._sleep(500);
        } catch {
          return "failed";
        }
      }
    }
  };

  // src/solvers/v2Executor.ts
  var UPLOAD_MEDIA_LIST_SELECTOR = ".question-multi-file-upload .media-list, .unipus-upload .media-list";
  function loggerOf3(log, logger) {
    if (log) return log;
    if (typeof logger === "function") return logger;
    if (logger && typeof logger.log === "function") return (message) => logger.log(message);
    return () => void 0;
  }
  function isElement(value) {
    return Boolean(value) && typeof value === "object" && value.nodeType === 1;
  }
  function asElement(value) {
    return isElement(value) ? value : null;
  }
  function isTextInput(element) {
    return element.tagName === "INPUT" || element.tagName === "TEXTAREA";
  }
  function classOf3(element) {
    return element?.getAttribute("class") ?? "";
  }
  function textOf7(element) {
    return element ? cleanText(elementText(element) || element.textContent || "") : "";
  }
  function queryAll6(root, selector, win) {
    try {
      return [...root.querySelectorAll(selector)].filter((element) => isReallyVisible(element, win));
    } catch {
      return [];
    }
  }
  function attr4(element, name) {
    return String(element?.getAttribute(name) ?? "").trim();
  }
  function normalizeComparable(text) {
    return String(text ?? "").replace(/\s+/g, "").toLowerCase();
  }
  function reactFiberOf(element) {
    const record = element;
    for (const key of Object.keys(record)) {
      if (key.startsWith("__reactFiber$") || key.startsWith("__reactInternalInstance$")) {
        const fiber = record[key];
        if (fiber && typeof fiber === "object") return fiber;
      }
    }
    return null;
  }
  function* walkFibers(element, options = {}) {
    const maxDepth = options.maxDepth ?? 12;
    let fiber = reactFiberOf(element);
    let depth = 0;
    while (fiber && depth <= maxDepth) {
      yield fiber;
      fiber = fiber.return ?? null;
      depth += 1;
    }
    if (options.includeChildren) {
      for (const child of element.querySelectorAll("*")) {
        let childFiber = reactFiberOf(child);
        let childDepth = 0;
        while (childFiber && childDepth <= maxDepth) {
          yield childFiber;
          childFiber = childFiber.return ?? null;
          childDepth += 1;
        }
      }
    }
  }
  function functionProp(element, propName, options = {}) {
    for (const fiber of walkFibers(element, options)) {
      const props = fiber.memoizedProps;
      const candidate = props?.[propName];
      if (typeof candidate === "function") {
        return candidate;
      }
    }
    return null;
  }
  function triggerReactChange(element, value) {
    const handler = functionProp(element, "onChange", { includeChildren: true });
    if (!handler) return false;
    try {
      handler({
        target: { value },
        currentTarget: { value }
      });
      return true;
    } catch {
      try {
        handler(value);
        return true;
      } catch {
        return false;
      }
    }
  }
  var CHOICE_OPTION_SELECTOR2 = '.option.isNotReview, div.option, .option-wrap .option, .question-common-abs-choice .option, .answer_option, .MultipleChoice--checkbox-item-34A_-, ul[class*="single-choice"] li label, [data-option-value]';
  function optionElementsOf(question, win) {
    const listed = (question.options ?? []).map((option) => asElement(option.element)).filter((element) => Boolean(element));
    if (listed.length) return listed;
    const root = asElement(question.element);
    if (!root) return [];
    const raw = queryAll6(root, CHOICE_OPTION_SELECTOR2, win);
    return raw.filter(
      (element) => !raw.some((other) => other !== element && element.contains(other))
    );
  }
  function optionLetter(option, index) {
    const listed = String(
      option.__letter ?? ""
    ).trim();
    if (/^[A-Za-z]$/.test(listed)) return listed.toUpperCase();
    const label = option.querySelector(
      '.caption, .option-label, .choice-label, span[class*="index"], [class*="optionIndex"], .MultipleChoice--checkbox-opt-2F4xY, span'
    );
    const raw = textOf7(label).replace(/[.、)\]]/g, "").trim();
    if (/^[A-Za-z]$/.test(raw)) return raw.toUpperCase();
    const explicit = attr4(option, "data-option-value") || attr4(option, "data-letter");
    if (/^[A-Za-z]$/.test(explicit)) return explicit.toUpperCase();
    return String.fromCharCode(65 + index);
  }
  function optionText(option, letter) {
    const body = option.querySelector(
      ".component-htmlview.content, .html-view, .content, .option-content, .choice-text, p"
    );
    const text = textOf7(body ?? option);
    if (!text) return "";
    const prefix = body ? new RegExp(`^${letter}\\s*[.、)\\]:：]\\s*`, "i") : new RegExp(`^${letter}\\s*[.、)\\]:：]?\\s*`, "i");
    return cleanText(text.replace(prefix, ""));
  }
  function inputList(question, win) {
    const listed = (question.inputs ?? []).map((item) => asElement(item)).filter((element) => element !== null && isTextInput(element));
    if (listed.length) return listed;
    const root = asElement(question.element);
    if (!root) return [];
    return queryAll6(root, 'input:not([type="hidden"]), textarea', win).filter(
      (element) => isTextInput(element)
    );
  }
  function blankOf(question, index) {
    return (question.banked_blanks ?? [])[index] ?? {};
  }
  function answerValues(answer, count) {
    const expected = Math.max(0, Math.trunc(count));
    if (!expected) return [];
    const values = parseBankedAnswer(answer, expected);
    return values.slice(0, expected).map((value) => String(value ?? ""));
  }
  function uniqueElements2(elements) {
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const element of elements) {
      if (!isElement(element) || seen.has(element)) continue;
      seen.add(element);
      out.push(element);
    }
    return out;
  }
  function compareDocumentOrder(left, right) {
    if (left === right) return 0;
    const position = left.compareDocumentPosition(right);
    if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
    if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
    return 0;
  }
  var V2AnswerExecutor = class {
    log;
    win;
    signal;
    _doc;
    _sleep;
    _now;
    _dropdownTimeout;
    _uploadTimeout;
    _discussionTimeout;
    _flashcardMaxClicks;
    _flashcardStartDelayMs;
    _flashcardStepDelayMs;
    _pdfFilename;
    /** B-15：同一文档只发一次讨论区，防止重复题目 / 重试造成重复发帖。 */
    _postedDiscussionDocs = /* @__PURE__ */ new WeakSet();
    constructor(options = {}) {
      this.log = loggerOf3(options.log, options.logger);
      this.win = options.win ?? null;
      this.signal = options.signal;
      this._doc = resolveDocument(options.doc, options.win);
      this._sleep = options.sleepFn ?? ((ms) => ms > 0 ? sleep(ms) : Promise.resolve());
      this._now = options.now ?? (() => Date.now());
      this._dropdownTimeout = Math.max(1, options.dropdownTimeoutMs ?? 5e3);
      this._uploadTimeout = Math.max(1, options.uploadTimeoutMs ?? 2e4);
      this._discussionTimeout = Math.max(1, options.discussionTimeoutMs ?? 3e3);
      this._flashcardMaxClicks = Math.max(1, options.flashcardMaxClicks ?? 100);
      this._flashcardStartDelayMs = Math.max(0, options.flashcardStartDelayMs ?? 1500);
      this._flashcardStepDelayMs = Math.max(0, options.flashcardStepDelayMs ?? 450);
      this._pdfFilename = options.pdfFilename;
    }
    _sleepMs(ms, signal) {
      const active = signal ?? this.signal;
      if (active?.aborted) return Promise.reject(new Error("已停止"));
      return this._sleep(ms);
    }
    async _waitUntil(check, timeoutMs, intervalMs = 100, signal) {
      const start = this._now();
      let attempts = 0;
      for (; ; ) {
        attempts += 1;
        if ((signal ?? this.signal)?.aborted) return false;
        if (check()) return true;
        if (attempts > 1e4 || this._now() - start >= timeoutMs) return false;
        try {
          await this._sleepMs(intervalMs, signal);
        } catch {
          return false;
        }
      }
    }
    /** 统一分发器。 */
    async execute(question, answer, options = {}) {
      const signal = options.signal ?? this.signal;
      if (signal?.aborted) return false;
      const name = questionTypeName(question);
      const exact = Boolean(options.exactOfficialMode);
      switch (name) {
        case "SINGLE_CHOICE":
        case "LISTENING_CHOICE":
        case "VIDEO_CHOICE":
        case "VOCABULARY_TEST":
          return this._fillSingleChoice(question, answer, signal);
        case "MULTIPLE_CHOICE":
          return this._fillMultipleChoice(question, answer, signal);
        case "TRUE_FALSE":
          return this._fillTrueFalse(question, answer, signal);
        case "FILL_IN":
          return this._fillFillIn(question, answer, signal);
        case "BANKED_CLOZE":
          return await this._fillBankedCloze(question, answer, {
            exactOfficialMode: exact,
            signal
          });
        case "LISTENING_FILL_IN":
          return this._fillListeningFillIn(question, answer, signal, exact);
        case "DROPDOWN_SELECT":
          return this._fillDropdownSelect(question, answer, { exactOfficialMode: exact, signal });
        case "MATCHING":
          return this._fillMatching(question, answer, signal);
        case "PARAGRAPH_MATCH":
          return this._fillParagraphMatch(question, answer, signal);
        case "SORTING":
          return this._fillSorting(question, answer, signal);
        case "LINK_MATCH":
          return this._fillLinkMatch(question, answer, signal);
        case "TEXT":
          return this._fillText(question, answer, signal);
        case "MY_VOICE_TEXT":
          return this._fillMyVoiceText(question, answer, signal);
        case "DISCUSSION_BOARD":
          return this._fillDiscussionBoard(question, answer, signal);
        case "SELF_CHECK":
        case "CHECKLIST":
          return this._fillSelfCheckOrChecklist(question, signal);
        case "VOCABULARY_FLASHCARD":
          return this._fillVocabularyFlashcard(question, signal);
        default:
          this.log(`  暂不支持执行题型：${name}`);
          return false;
      }
    }
    // ----------------------------------------------------------------------- //
    // 选择题
    // ----------------------------------------------------------------------- //
    _fillSingleChoice(question, answer, signal) {
      const options = optionElementsOf(question, this.win);
      if (!options.length) return false;
      const letters = options.map((option, index2) => optionLetter(option, index2));
      let target = parseChoiceLetters(answer, letters);
      if (!target.length) {
        target = lettersFromOptionText(answer, {
          ...question,
          options: options.map((option, index2) => ({
            letter: letters[index2],
            text: optionText(option, letters[index2])
          }))
        });
      }
      if (!target.length) return false;
      const letter = target[0];
      let index = letters.indexOf(letter);
      if (index < 0) index = letter.charCodeAt(0) - 65;
      if (index < 0 || index >= options.length) return false;
      const targetElement = options[index];
      if (optionSelected(targetElement)) return true;
      if (safeClick(targetElement, this.win)) return true;
      return jsMouseClick(targetElement, this.win);
    }
    _fillMultipleChoice(question, answer, signal) {
      const options = optionElementsOf(question, this.win);
      if (!options.length) return false;
      const letters = options.map((option, index) => optionLetter(option, index));
      const selected = parseChoiceLetters(answer, letters);
      if (!selected.length) return false;
      const desired = new Set(selected);
      const matches = () => options.every((option, index) => optionSelected(option) === desired.has(letters[index]));
      if (matches()) return true;
      let clicked = 0;
      let needed = 0;
      let stateChanged = false;
      for (let index = 0; index < options.length; index += 1) {
        if (signal?.aborted) return false;
        const option = options[index];
        const letter = letters[index];
        const shouldSelect = desired.has(letter);
        if (optionSelected(option) === shouldSelect) continue;
        needed += 1;
        const before = options.map((item) => optionSelected(item));
        const ok = safeClick(option, this.win) || jsMouseClick(option, this.win);
        if (!ok) continue;
        clicked += 1;
        if (options.some((item, position) => optionSelected(item) !== before[position])) {
          stateChanged = true;
        }
      }
      if (matches()) return true;
      if (!stateChanged) return needed === 0 || clicked === needed;
      return false;
    }
    _fillTrueFalse(question, answer, signal) {
      const normalized = normalizeTrueFalse(answer);
      if (!normalized) return false;
      const root = asElement(question.element) ?? this._doc;
      if (!root) return false;
      for (const option of question.options ?? []) {
        const letter = String(option.letter ?? "").toUpperCase();
        if (letter !== normalized) continue;
        const element = asElement(option.element);
        if (!element) continue;
        return safeClick(element, this.win) || jsMouseClick(element, this.win);
      }
      const candidates = uniqueElements2([
        ...optionElementsOf(question, this.win),
        ...queryAll6(
          root,
          'div[class*="answer_option"], .option, .ant-radio-wrapper, input[type="radio"]',
          this.win
        )
      ]);
      const wantTrue = normalized === "T";
      const valueMatches = (value) => wantTrue ? /^(?:TRUE|T|YES|Y|正确|对|是|√)$/.test(value) : /^(?:FALSE|F|NO|N|错误|错|否|×)$/.test(value);
      for (const candidate of candidates) {
        const value = attr4(candidate, "data-option-value").toUpperCase();
        if (value && valueMatches(value)) {
          if (safeClick(candidate, this.win)) return true;
          return jsMouseClick(candidate, this.win);
        }
      }
      for (const candidate of candidates) {
        const label = textOf7(candidate).toUpperCase();
        const value = attr4(candidate, "data-option-value").toUpperCase();
        const combined = `${label} ${value}`;
        const isTrue = /\b(?:TRUE|T|YES|Y|正确|对)\b/.test(combined) || /^(?:TRUE|T|YES|Y|正确|对)$/.test(value);
        const isFalse = /\b(?:FALSE|F|NO|N|错误|错)\b/.test(combined) || /^(?:FALSE|F|NO|N|错误|错)$/.test(value);
        if (wantTrue ? isTrue : isFalse) {
          if (safeClick(candidate, this.win)) return true;
          return jsMouseClick(candidate, this.win);
        }
      }
      return false;
    }
    // ----------------------------------------------------------------------- //
    // 填空族
    // ----------------------------------------------------------------------- //
    _fillInputs(inputs, values, signal) {
      if (!inputs.length || values.length !== inputs.length) return false;
      let success = 0;
      for (let index = 0; index < inputs.length; index += 1) {
        if (signal?.aborted) return false;
        if (fillTextInputVerified(inputs[index], values[index], this.win)) success += 1;
      }
      if (success !== inputs.length) {
        this.log(`  填空写入成功 ${success}/${inputs.length}，保留未完成`);
        return false;
      }
      return true;
    }
    _fillFillIn(question, answer, signal) {
      const inputs = inputList(question, this.win);
      if (!inputs.length) return false;
      const expected = Math.max(inputs.length, questionAnswerCount(question));
      if (expected !== inputs.length) return false;
      const values = answerValues(answer, expected);
      if (values.length !== expected || values.some((value) => !value.trim())) return false;
      const stripped = values.map((value, index) => {
        const hint = String(blankOf(question, index).hint ?? "");
        return stripGivenPrefix(hint, value);
      });
      return this._fillInputs(inputs, stripped, signal);
    }
    /** 从拖拽落点向上找唯一属于该空位的输入框。 */
    _blankInputFor(target) {
      let node = target;
      for (let depth = 0; node && depth < 6; depth += 1) {
        const candidates = [...node.querySelectorAll("input, textarea")].filter(isTextInput);
        if (candidates.length === 1) return candidates[0];
        if (candidates.length > 1) return null;
        node = node.parentElement;
      }
      return null;
    }
    /**
     * react-beautiful-dnd 选词填空：普通 input 写入失败时的拖拽兜底。
     * 备选项与空位都带 `data-rbd-*-id`，用真实鼠标事件把选项拖到对应空位，
     * 并校验空位文本/输入框确实收到了答案。
     */
    async _fillDndBankedCloze(question, values, signal) {
      const root = asElement(question.element);
      if (!root || !values.length) return false;
      const options = [...root.querySelectorAll('[data-rbd-draggable-id^="options-"]')];
      const inputs = [...root.querySelectorAll("input, textarea")].filter(isTextInput);
      if (options.length < values.length || inputs.length < values.length) return false;
      const targets = [];
      for (let index = 0; index < values.length; index += 1) {
        const direct = root.querySelector(`[data-rbd-droppable-id="${index}"]`) ?? root.querySelector(`[data-scoop-index="${index}"]`);
        const scoop = queryAll6(root, ".fe-scoop, .comp-abs-input", this.win)[index] ?? null;
        const target = direct ?? scoop;
        if (!target) return false;
        targets.push(target);
      }
      const used = /* @__PURE__ */ new Set();
      for (let index = 0; index < values.length; index += 1) {
        const expected = cleanText(values[index]);
        const option = options.find(
          (candidate) => !used.has(candidate) && cleanText(elementText(candidate)) === expected
        ) ?? options.find(
          (candidate) => !used.has(candidate) && cleanText(elementText(candidate)).includes(expected)
        );
        if (!option) return false;
        used.add(option);
        if (!await simulateDrag(option, targets[index], { win: this.win, signal })) return false;
        const target = targets[index];
        const input = inputs[index] ?? this._blankInputFor(target);
        const landed = cleanText(input?.value ?? "") === expected || cleanText(target.textContent ?? "").includes(expected);
        if (!landed) return false;
      }
      return true;
    }
    async _fillBankedCloze(question, answer, options = {}) {
      const inputs = inputList(question, this.win);
      if (!inputs.length) return false;
      const expected = Math.max(inputs.length, questionAnswerCount(question));
      if (expected !== inputs.length) return false;
      const values = answerValues(answer, expected);
      if (values.length !== expected || values.some((value) => !value.trim())) return false;
      const banked = (question.banked_options ?? []).map((option) => String(option));
      const expression = isExpressionBankQuestion(question);
      const phrase = isPhraseMode(question);
      const rewritten = values.map((value, index) => {
        let next = value;
        if (!options.exactOfficialMode) {
          const matched = expression ? matchToOption(value, banked, phrase, false) : matchToOption(value, banked, phrase, true);
          if (matched) next = matched;
        }
        return stripGivenPrefix(String(blankOf(question, index).hint ?? ""), next);
      });
      if (this._fillInputs(inputs, rewritten, options.signal)) return true;
      return this._fillDndBankedCloze(question, rewritten, options.signal);
    }
    _fillListeningFillIn(question, answer, signal, exactOfficialMode = false) {
      const inputs = inputList(question, this.win);
      if (!inputs.length) return false;
      const expected = Math.max(inputs.length, questionAnswerCount(question));
      if (expected !== inputs.length) return false;
      const values = answerValues(answer, expected);
      if (values.length !== expected || values.some((value) => !value.trim())) return false;
      const rewritten = values.map((value, index) => {
        const blank = blankOf(question, index);
        const normalized = exactOfficialMode ? String(value ?? "").replace(/\s+/g, " ").trim() : normalizeListeningBlankAnswer(blank, value);
        return stripGivenPrefix(String(blank.hint ?? ""), normalized);
      });
      return this._fillInputs(inputs, rewritten, signal);
    }
    _fillLetterInputs(question, letters, signal) {
      const inputs = inputList(question, this.win);
      if (!inputs.length || letters.length !== inputs.length || letters.some((letter) => !String(letter ?? "").trim())) {
        return false;
      }
      return this._fillInputs(inputs, letters, signal);
    }
    _fillMatching(question, answer, signal) {
      const inputs = inputList(question, this.win);
      if (!inputs.length) return false;
      const expected = Math.max(inputs.length, questionAnswerCount(question));
      if (expected !== inputs.length) return false;
      const valid = question.banked_options?.length ? question.banked_options.map((letter) => String(letter).toUpperCase()) : "ABCDEFGH".split("");
      const letters = parseMatchingLetters(answer, expected, valid);
      if (!letters.length) return false;
      return this._fillLetterInputs(question, letters, signal);
    }
    _fillParagraphMatch(question, answer, signal) {
      const inputs = inputList(question, this.win);
      if (!inputs.length) return false;
      const expected = Math.max(inputs.length, questionAnswerCount(question));
      if (expected !== inputs.length) return false;
      const valid = question.banked_options?.length ? question.banked_options.map((letter) => String(letter).toUpperCase()) : "ABCDEFGHIJKLMNO".split("");
      const letters = parseParagraphLetters(answer, expected, valid);
      if (!letters.length) return false;
      return this._fillLetterInputs(question, letters, signal);
    }
    async _fillLinkMatch(question, answer, signal) {
      const prompts = (question.link_items ?? []).filter((item) => item.side === "right");
      const options = (question.link_items ?? []).filter((item) => item.side === "left");
      if (!prompts.length || !options.length) return false;
      const pairs = parseLinkAnswer(answer, prompts.length, options.length);
      if (!pairs.length) return false;
      const root = asElement(question.element);
      if (!root) return false;
      if (!root.querySelector(".react-flow__node")) {
        this.log("  v2 连线题没有 React Flow 节点，无法连线");
        return false;
      }
      const executor = new PublishAnswerExecutor({
        win: this.win,
        log: this.log,
        signal: signal ?? this.signal,
        sleepFn: (ms) => this._sleep(ms)
      });
      return executor.answerLinkMatch({ element: root }, answer, signal);
    }
    // ----------------------------------------------------------------------- //
    // 下拉
    // ----------------------------------------------------------------------- //
    _dropdownTriggers(question) {
      const listed = uniqueElements2(
        (question.inputs ?? []).map((item) => asElement(item)).filter((element) => Boolean(element))
      );
      if (listed.length) return listed;
      const root = asElement(question.element);
      if (!root) return [];
      return uniqueElements2(
        queryAll6(
          root,
          '.scoop-select-wrapper, .ant-select, .ant-select-selector, .ant-dropdown-trigger, [role="combobox"], select',
          this.win
        )
      ).filter((element) => element.closest(".ant-select") === element || !element.closest(".ant-select"));
    }
    _selectedText(trigger) {
      const selection = trigger.querySelector(".user-answer-text, .ant-select-selection-item");
      if (selection) return textOf7(selection);
      if (trigger.tagName === "SELECT") {
        const select = trigger;
        const option = select.options?.[select.selectedIndex] ?? null;
        return cleanText(option?.textContent ?? "");
      }
      return cleanText(trigger.textContent ?? "");
    }
    _isDropdownPlaceholder(text) {
      const normalized = normalizeComparable(text);
      return !normalized || /^(?:请选择|请作答|点击选择|pleaseselect|selectone|choose|---choose---|---|\.{3}|-+|--)$/.test(
        normalized
      );
    }
    _resolveDropdownChoice(question, blankIndex, value) {
      const target = String(value ?? "").trim();
      const choices = (blankOf(question, blankIndex).options ?? []).map((choice) => String(choice));
      if (!choices.length) return target;
      const exact = choices.find((choice) => choice === target);
      if (exact) return exact;
      const normalized = normalizeComparable(target);
      const byText = choices.find((choice) => normalizeComparable(choice) === normalized);
      if (byText) return byText;
      const letter = /^([A-Za-z])(?:[.、:：)）]\s*(.*))?$/.exec(target);
      if (letter) {
        const body = String(letter[2] ?? "").trim();
        if (body) {
          const bodyNormalized = normalizeComparable(body);
          const byBody = choices.find(
            (choice) => normalizeComparable(choice) === bodyNormalized
          );
          if (byBody) return byBody;
        }
        const index = letter[1].toUpperCase().charCodeAt(0) - 65;
        if (index >= 0 && index < choices.length) {
          return choices[index];
        }
      }
      return target;
    }
    _findDropdownPopup(trigger) {
      const doc = trigger.ownerDocument;
      const candidates = queryAll6(
        doc,
        '.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu, .ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item, [role="listbox"], [class*="dropdown"] li, [class*="dropdownContent"], [class*="dropdown"]',
        this.win
      );
      for (const candidate of candidates) {
        if (candidate.closest(".ant-select-dropdown, .ant-dropdown")) {
          const wrapper = candidate.closest(".ant-select-dropdown, .ant-dropdown") ?? candidate;
          if (isReallyVisible(wrapper, this.win)) {
            if (wrapper.querySelector('.ant-select-item-option, .ant-dropdown-menu-item, [role="option"], li')) {
              return wrapper;
            }
          }
          continue;
        }
        if (candidate.querySelector('.ant-select-item-option, .ant-dropdown-menu-item, [role="option"], li')) {
          return candidate;
        }
      }
      return null;
    }
    _dropdownOptionNodes(popup) {
      return queryAll6(
        popup,
        '.ant-select-item-option, .ant-dropdown-menu-item, [role="option"], li[class*="option"], li',
        this.win
      );
    }
    async _fillDropdownSelect(question, answer, options = {}) {
      const triggers = this._dropdownTriggers(question);
      if (!triggers.length) return false;
      const expected = questionAnswerCount(question) || triggers.length;
      if (expected !== triggers.length) return false;
      const values = answerValues(answer, expected);
      if (values.length !== expected || values.some((value) => !value.trim())) return false;
      return this._fillDropdownAsync(question, triggers, values, options.signal);
    }
    async _fillDropdownAsync(question, triggers, values, signal) {
      for (let index = 0; index < triggers.length; index += 1) {
        if (signal?.aborted) return false;
        const trigger = triggers[index];
        const choice = this._resolveDropdownChoice(question, index, values[index]);
        if (!choice) return false;
        const initial = this._selectedText(trigger);
        if (!this._isDropdownPlaceholder(initial) && normalizeComparable(initial) === normalizeComparable(choice)) {
          continue;
        }
        if (trigger.tagName === "SELECT") {
          if (this._selectNativeOption(trigger, choice)) continue;
          return false;
        }
        safeClick(trigger, this.win);
        const popup = await this._pollPopup(trigger, signal);
        if (popup) {
          let option = this._findDropdownOption(popup, choice);
          if (!option && /^[A-Z]$/.test(choice)) {
            option = this._dropdownOptionNodes(popup)[choice.charCodeAt(0) - 65] ?? null;
          }
          if (option) {
            safeClick(option, this.win);
            if (await this._pollSelected(trigger, choice, signal)) continue;
          }
        }
        if (triggerReactChange(trigger, choice)) {
          this.log(`  下拉空 ${index + 1} 通过 React onChange 同步`);
          continue;
        }
        this.log(`  下拉空 ${index + 1} 未能确认选中，保留未完成`);
        return false;
      }
      return true;
    }
    async _pollPopup(trigger, signal) {
      const start = this._now();
      let attempts = 0;
      for (; ; ) {
        attempts += 1;
        const popup = this._findDropdownPopup(trigger);
        if (popup) return popup;
        if (signal?.aborted) return null;
        if (attempts > 2e3 || this._now() - start >= this._dropdownTimeout) return null;
        try {
          await this._sleepMs(50, signal);
        } catch {
          return null;
        }
      }
    }
    async _pollSelected(trigger, choice, signal) {
      const start = this._now();
      let attempts = 0;
      for (; ; ) {
        attempts += 1;
        if (signal?.aborted) return false;
        const text = this._selectedText(trigger);
        if (text && normalizeComparable(text) === normalizeComparable(choice)) return true;
        if (text && !this._isDropdownPlaceholder(text) && normalizeComparable(text).includes(normalizeComparable(choice))) {
          return true;
        }
        if (attempts > 2e3 || this._now() - start >= 1e3) return false;
        try {
          await this._sleepMs(50, signal);
        } catch {
          return false;
        }
      }
    }
    _selectNativeOption(trigger, choice) {
      const select = trigger;
      const options = [...select.options];
      const target = options.find(
        (option) => normalizeComparable(option.textContent ?? "") === normalizeComparable(choice)
      );
      if (!target) return false;
      select.value = target.value;
      trigger.dispatchEvent(new Event("input", { bubbles: true }));
      trigger.dispatchEvent(new Event("change", { bubbles: true }));
      return !this._isDropdownPlaceholder(this._selectedText(trigger));
    }
    _findDropdownOption(popup, choice) {
      const nodes = this._dropdownOptionNodes(popup);
      const normalized = normalizeComparable(choice);
      for (const node of nodes) {
        if (normalizeComparable(textOf7(node)) === normalized) return node;
      }
      for (const node of nodes) {
        const text = normalizeComparable(textOf7(node));
        if (text && (text.includes(normalized) || normalized.includes(text))) return node;
      }
      return null;
    }
    // ----------------------------------------------------------------------- //
    // 排序
    // ----------------------------------------------------------------------- //
    _sortingWrapper(question) {
      const root = asElement(question.element);
      return asElement(question.group) ?? root?.querySelector(".sortable-list-wrapper, .sequence-view") ?? root ?? null;
    }
    _domSortingOrder(question, wrapper) {
      const options = optionElementsOf(question, this.win);
      const listed = question.options ?? [];
      const letterFor = (element, index) => {
        const option = listed.find((item) => asElement(item.element) === element);
        const explicit = String(option?.letter ?? "").trim();
        if (/^[A-Za-z]$/.test(explicit)) return explicit.toUpperCase();
        return optionLetter(element, index);
      };
      const byPosition = compareDocumentOrder;
      const target = options.length ? [...options].sort(byPosition).map((element, index) => letterFor(element, index)) : [...wrapper.querySelectorAll(".sequence-reply-view-item-text, .sortable-list-option")].sort(byPosition).map((element, index) => optionLetter(element, index));
      return target;
    }
    _sortingPairs(question, wrapper) {
      const options = optionElementsOf(question, this.win);
      const listed = question.options ?? [];
      const elements = options.length ? options : [...wrapper.querySelectorAll(".sequence-reply-view-item-text, .sortable-list-option")];
      return elements.map((element, index) => {
        const option = listed.find((item) => asElement(item.element) === element);
        const explicit = String(option?.letter ?? "").trim();
        const letter = /^[A-Za-z]$/.test(explicit) ? explicit.toUpperCase() : optionLetter(element, index);
        const previous = element.previousElementSibling;
        const number = previous && previous.classList.contains("sortable-list-question-no") ? previous : null;
        return { letter, item: element, number };
      });
    }
    _sortingTarget(question, answer) {
      const valid = (question.options ?? []).map(
        (option, index) => String(option.letter || String.fromCharCode(65 + index)).toUpperCase()
      );
      return parseSortingOrder(answer, valid);
    }
    _trySortingViaReact(question, target) {
      const wrapper = this._sortingWrapper(question);
      if (!wrapper) return false;
      for (const fiber of walkFibers(wrapper, { maxDepth: 12, includeChildren: true })) {
        const props = fiber.memoizedProps;
        const state = fiber.memoizedState;
        const onSortEnd = props?.onSortEnd;
        const options = state?.options;
        if (typeof onSortEnd !== "function" || !Array.isArray(options)) continue;
        const values = options.map(
          (item) => typeof item === "string" ? item : String(item?.value ?? "").toUpperCase()
        );
        if (!target.every((letter) => values.includes(letter))) continue;
        const current = [...values];
        try {
          for (let index = 0; index < target.length; index += 1) {
            if (current[index] === target[index]) continue;
            const from = current.indexOf(target[index]);
            if (from < 0) continue;
            onSortEnd({ oldIndex: from, newIndex: index });
            [current[index], current[from]] = [current[from], current[index]];
          }
        } catch {
          continue;
        }
        if (this._domSortingOrder(question, wrapper).join("") === target.join("")) return true;
      }
      return false;
    }
    async _fillSortingAsync(question, answer, signal) {
      const wrapper = this._sortingWrapper(question);
      if (!wrapper) return false;
      const target = this._sortingTarget(question, answer);
      if (!target.length) return false;
      if (this._domSortingOrder(question, wrapper).join("") === target.join("")) return true;
      if (this._trySortingViaReact(question, target)) return true;
      for (let index = 0; index < target.length; index += 1) {
        if (signal?.aborted) return false;
        const ordered = this._sortingPairs(question, wrapper).sort(
          (left, right) => compareDocumentOrder(left.item, right.item)
        );
        if (ordered.map((pair) => pair.letter).join("") === target.join("")) return true;
        const sourcePair = ordered.find((pair) => pair.letter === target[index]);
        const targetPair = ordered[index];
        if (!sourcePair || !targetPair) return false;
        try {
          await simulateDrag(sourcePair.item, targetPair.item, {
            win: this.win,
            steps: 8,
            usePointer: true
          });
        } catch {
        }
        if (this._domSortingOrder(question, wrapper).join("") === target.join("")) return true;
      }
      const pairs = this._sortingPairs(question, wrapper);
      const byLetter = new Map(pairs.map((pair) => [pair.letter, pair]));
      if (!target.every((letter) => byLetter.has(letter))) return false;
      target.forEach((letter, index) => {
        const pair = byLetter.get(letter);
        if (!pair) return;
        if (pair.number) {
          const strong = pair.number.querySelector("strong");
          if (strong) strong.textContent = String(index + 1);
          wrapper.appendChild(pair.number);
        }
        wrapper.appendChild(pair.item);
      });
      const order = target.join("");
      for (const option of pairs.map((pair) => pair.item)) {
        for (const type of ["input", "change", "mouseup", "drop", "dragend", "sortupdate"]) {
          try {
            option.dispatchEvent(new Event(type, { bubbles: true }));
          } catch {
          }
        }
      }
      try {
        wrapper.dispatchEvent(new Event("input", { bubbles: true }));
        wrapper.dispatchEvent(new Event("change", { bubbles: true }));
        wrapper.dispatchEvent(new Event("sortupdate", { bubbles: true }));
      } catch {
      }
      const onChange = functionProp(wrapper, "onChange", { includeChildren: true });
      if (onChange) {
        try {
          onChange(order);
        } catch {
          try {
            onChange(target);
          } catch {
          }
        }
      }
      const verified = this._domSortingOrder(question, wrapper).join("") === target.join("");
      if (!verified) this.log("  排序题未能确认最终顺序，保留未完成");
      return verified;
    }
    _fillSorting(question, answer, signal) {
      return this._fillSortingAsync(question, answer, signal);
    }
    // ----------------------------------------------------------------------- //
    // 文本
    // ----------------------------------------------------------------------- //
    _fillText(question, answer, signal) {
      const inputs = inputList(question, this.win);
      if (!inputs.length) return false;
      let values;
      if (inputs.length === 1) {
        const numbered = extractAnswerByNumber(answer, question.number);
        values = [cleanDirectTextAnswer(numbered || answer)];
      } else {
        values = answerValues(answer, inputs.length);
        if (values.every((value) => !value.trim())) {
          const numbered = extractSingleAnswer(answer, question.number);
          if (numbered) values = [cleanDirectTextAnswer(numbered)];
        }
      }
      if (values.length !== inputs.length || values.some((value) => !value.trim())) return false;
      return this._fillInputs(inputs, values, signal);
    }
    async _fillMyVoiceText(question, answer, signal) {
      const inputs = inputList(question, this.win);
      if (!inputs.length) return false;
      const value = limitTextAnswer(cleanDirectTextAnswer(answer), 500);
      if (!value.trim()) return false;
      if (!fillTextInputVerified(inputs[0], value, this.win)) return false;
      return this._waitMyVoiceUpload(question, value, signal);
    }
    async _waitMyVoiceUpload(question, answerText, signal) {
      const root = asElement(question.element);
      if (!root) return true;
      const uploadedMedia = () => Boolean(
        root.querySelector(UPLOAD_MEDIA_LIST_SELECTOR)?.children.length
      );
      if (uploadedMedia()) return true;
      const fileInput = root.querySelector('input[type="file"]');
      if (!fileInput) {
        if (question.needs_upload === true) {
          this.log("  My Voice 需要上传附件，但未找到 input[type=file]，保留未完成");
          return false;
        }
        return true;
      }
      if (!attachPdfToFileInput(fileInput, answerText, this._pdfFilename)) {
        this.log("  My Voice 附件写入失败，保留未完成");
        return false;
      }
      const start = this._now();
      let sawUploading = false;
      let attempts = 0;
      for (; ; ) {
        attempts += 1;
        if (signal?.aborted) return false;
        if (root.querySelector(".media-status-done")) return true;
        if (uploadedMedia()) return true;
        const notices = [...root.ownerDocument?.querySelectorAll(".ant-message-notice") ?? []].map(
          (node) => textOf7(node)
        );
        if (notices.some((notice) => /上传失败/.test(notice))) return false;
        if (notices.some((notice) => /上传成功/.test(notice))) return true;
        if (root.querySelector(
          '.media-status-uploading, .ant-progress, .ant-spin-spinning, [class*="progress"]'
        )) {
          sawUploading = true;
        }
        if (attempts > 1e4 || this._now() - start >= this._uploadTimeout) {
          this.log(
            `  My Voice 附件上传${sawUploading ? "超时" : "未开始"}（${Math.round(
              (this._now() - start) / 1e3
            )}s），保留未完成`
          );
          return false;
        }
        try {
          await this._sleepMs(100, signal);
        } catch {
          return false;
        }
      }
    }
    // ----------------------------------------------------------------------- //
    // 讨论区 / 自评 / 闪卡
    // ----------------------------------------------------------------------- //
    async _fillDiscussionBoard(question, answer, signal) {
      const root = asElement(question.element) ?? this._doc;
      if (!root) return false;
      const textarea = asElement(question.inputs?.[0]) ?? root.querySelector(
        '.ds-discussion-bottom textarea, textarea[placeholder*="评论"], .ds-discussion-reply textarea'
      );
      if (!textarea) return false;
      const text = cleanDirectTextAnswer(answer).slice(0, 900);
      if (!text.trim()) return false;
      const doc = textarea.ownerDocument;
      if (this._postedDiscussionDocs.has(doc)) {
        this.log("  讨论区本页已发布过，跳过重复发帖");
        return true;
      }
      const countRe = /全部评论[（(]\s*(\d+)\s*[）)]/g;
      const countBefore = this._commentCount(doc, countRe);
      if (!fillTextInputVerified(textarea, text, this.win)) return false;
      const candidateSelector = 'button, [role="button"], [class*="submit"], [class*="publish"], [class*="post"], [class*="send"], [class*="btn"], a';
      const buttons = queryAll6(doc, candidateSelector, this.win);
      const publishLabels = /发布|发表|提交|回复|发送|submit|post|reply|send|确定|确认/i;
      const noSpace = (value) => value.replace(/\s+/g, "");
      const leaves = buttons.filter(
        (button) => !buttons.some((other) => other !== button && button.contains(other))
      );
      const pick = (pool) => (
        // 文本恰好是「发布/发表/提交」等单一词的控件优先，其次才是包含式匹配。
        pool.find((button) => /^(发布|发表|提交|回复|发送|确定|确认|submit|post|send)$/i.test(noSpace(textOf7(button)))) ?? pool.find((button) => publishLabels.test(noSpace(textOf7(button)))) ?? pool.find((button) => {
          const aria = button.getAttribute("aria-label") ?? "";
          const title = button.getAttribute("title") ?? "";
          return publishLabels.test(noSpace(`${aria} ${title}`));
        }) ?? pool.find((button) => {
          const cls = classOf3(button).toLowerCase();
          return /(^|[-_\s])(publish|submit|post|send)([-_\s]|$)/.test(cls);
        })
      );
      const publish = pick(leaves) ?? pick(buttons);
      if (!publish) {
        const candidates = buttons.slice(0, 12).map((button) => `${button.tagName.toLowerCase()}[${classOf3(button)}]:${textOf7(button).slice(0, 12)}`);
        this.log(
          `  未找到讨论区发布按钮（候选 ${buttons.length} 个：${candidates.join(" | ")}），保留未完成`
        );
        return false;
      }
      this.log(`  讨论区发布按钮：${publish.tagName.toLowerCase()}[${classOf3(publish)}] ${textOf7(publish).slice(0, 20)}`);
      const publishLabelBefore = noSpace(textOf7(publish));
      const commentNodesBefore = this._discussionCommentNodes(doc).length;
      this._postedDiscussionDocs.add(doc);
      if (!safeClick(publish, this.win) && !jsMouseClick(publish, this.win)) {
        this._postedDiscussionDocs.delete(doc);
        return false;
      }
      const start = this._now();
      let attempts = 0;
      let lastAfter = null;
      let lastValue = String(textarea.value ?? "").trim();
      let lastNodes = commentNodesBefore;
      let lastLabel = publishLabelBefore;
      const waitMs = Math.max(this._discussionTimeout, 1e4);
      for (; ; ) {
        attempts += 1;
        if (signal?.aborted) return false;
        const countAfter = this._commentCount(doc, countRe);
        lastAfter = countAfter;
        lastValue = String(textarea.value ?? "").trim();
        lastNodes = this._discussionCommentNodes(doc).length;
        lastLabel = noSpace(textOf7(publish));
        if (countBefore !== null && countAfter !== null && countAfter > countBefore) return true;
        if (!lastValue) return true;
        if (this._discussionSuccessSignal(doc)) return true;
        if (publish.hasAttribute("disabled") || classOf3(publish).includes("disabled")) return true;
        if (lastValue !== text.trim()) return true;
        if (lastNodes > commentNodesBefore) return true;
        if (publishLabelBefore && lastLabel !== publishLabelBefore) return true;
        if (attempts > 1e4 || this._now() - start >= waitMs) break;
        try {
          await this._sleepMs(100, signal);
        } catch {
          return false;
        }
      }
      this.log(
        `  讨论区发布后未检测到成功信号（评论数 ${countBefore}→${lastAfter}，评论节点 ${commentNodesBefore}→${lastNodes}，输入框 ${lastValue.length} 字，按钮 class=${classOf3(publish)} 文本=${lastLabel}），保留未完成`
      );
      return false;
    }
    /** 评论区条目节点（用于检测新评论插入，比文案计数更可靠）。 */
    _discussionCommentNodes(doc) {
      const selectors = '[class*="comment-item"], [class*="commentItem"], [class*="comment-list"] > *, [class*="recordList"] > *, [class*="reply-item"], [class*="replyItem"]';
      try {
        return [...doc.querySelectorAll(selectors)];
      } catch {
        return [];
      }
    }
    /** 讨论区发布成功的页面提示（Ant Design message / toast / 通用成功文案）。 */
    _discussionSuccessSignal(doc) {
      const selectors = '.ant-message-notice, .ant-message-success, [class*="toast"], [class*="Toast"], [class*="success-tip"], [class*="successTip"], [role="alert"]';
      for (const node of doc.querySelectorAll(selectors)) {
        const label = textOf7(node);
        if (/成功|已发布|发表成功|success|posted|published/i.test(label)) return true;
      }
      return false;
    }
    _commentCount(doc, re) {
      const text = `${doc.body?.innerText ?? doc.body?.textContent ?? ""}`;
      re.lastIndex = 0;
      let match;
      let last = null;
      while ((match = re.exec(text)) !== null) {
        last = Number(match[1]);
      }
      return last;
    }
    _fillSelfCheckOrChecklist(question, signal) {
      const root = asElement(question.element) ?? this._doc;
      if (!root) return false;
      const rows = queryAll6(root, "tbody tr.ant-table-row, tr.ant-table-row", this.win).filter(
        (row) => !classOf3(row).includes("category-name")
      );
      if (!rows.length) return false;
      for (const row of rows) {
        if (signal?.aborted) return false;
        const border = row.querySelector('.anticon-border, [aria-label="border"]');
        if (border) {
          const clicked = safeClick(border, this.win) || jsMouseClick(border, this.win);
          if (!clicked) return false;
          continue;
        }
        if (row.querySelector('.anticon-check, [aria-label="check"]')) continue;
      }
      return true;
    }
    async _fillVocabularyFlashcard(question, signal) {
      const root = asElement(question.element) ?? this._doc?.body ?? null;
      if (!root) return false;
      let clicked = 0;
      if (this._flashcardStartDelayMs > 0) {
        try {
          await this._sleepMs(this._flashcardStartDelayMs, signal);
        } catch {
          return false;
        }
      }
      const readCardText = () => textOf7(
        root.querySelector(
          '#question-vocabulary-base-id, [id*="question-vocabulary"], .voc-card, .vocabulary-card, .vocCard'
        ) ?? root
      ).slice(0, 120);
      let previousText = readCardText();
      for (let attempt = 0; attempt < this._flashcardMaxClicks; attempt += 1) {
        if (signal?.aborted) return false;
        if (root.querySelector(".action.next.disabled")) return true;
        const next = queryAll6(
          root,
          '.vocActions .next, .action.next, .next-btn, .vocabulary-actions .next, button.next, .flashcard-next, [class*="next"]:not([class*="disabled"])',
          this.win
        ).find((element) => !classOf3(element).includes("disabled"));
        if (!next) {
          if (clicked > 0 || root.querySelector(".action.next.disabled")) return true;
          this.log("  单词闪卡只有一张（未找到 next 按钮），视为已完成");
          return true;
        }
        if (!safeClick(next, this.win)) return false;
        clicked += 1;
        try {
          await this._sleepMs(this._flashcardStepDelayMs, signal);
        } catch {
          return false;
        }
        const currentText = readCardText();
        if (currentText && previousText && currentText !== previousText) {
          this.log(`  单词闪卡第 ${clicked} 张：${currentText.slice(0, 40)}`);
        }
        previousText = currentText || previousText;
      }
      this.log(`  单词闪卡点击 ${clicked} 次后仍未结束`);
      return false;
    }
  };

  // src/solvers/mediaSolvers.ts
  var STALL_ABORT_SECONDS = 90;
  var AUDIO_STALL_SECONDS = 30;
  var POPUP_PAUSE_CAP_SECONDS = 300;
  function loggerOf4(log, logger) {
    if (log) return log;
    if (typeof logger === "function") return logger;
    if (logger && typeof logger.log === "function") return (message) => logger.log(message);
    return () => void 0;
  }
  var VIDEO_POPUP_SELECTORS = [
    ".video-box .popupBox .questionReplyBox",
    ".popupBox .question-common-abs-choice",
    ".questionReplyBox .question-common-abs-choice",
    ".video-popup .question-common-abs-choice",
    ".popupBox"
  ];
  var POPUP_OPTION_SELECTOR = '.option, .option-wrap .option, [class*="option"]';
  var POPUP_SUBMIT_SELECTOR = '.submit-btn, .confirm-btn, .ok-btn, button[type="submit"], .popup-submit, .questionReplyBox .submit, button';
  function textOf8(element) {
    return element ? cleanText(elementText(element) || element.textContent || "") : "";
  }
  function queryAll7(root, selector, win) {
    try {
      return [...root.querySelectorAll(selector)].filter(
        (element) => isReallyVisible(element, win)
      );
    } catch {
      return [];
    }
  }
  function optionText2(option) {
    const body = option.querySelector(
      ".content, .option-content, .text, .choice-text, .component-htmlview, p"
    );
    return textOf8(body ?? option);
  }
  function optionLetter2(option, index) {
    const label = option.querySelector(".caption, .index, .option-label, .choice-label");
    const raw = textOf8(label).replace(/[.、)\]]/g, "").trim();
    if (/^[A-Za-z]$/.test(raw)) return raw.toUpperCase();
    return String.fromCharCode(65 + index);
  }
  function optionSelected2(option) {
    const cls = `${option.getAttribute("class") ?? ""} ${option.firstElementChild?.getAttribute("class") ?? ""}`;
    return /\b(?:selected|checked|is-selected|is-checked)\b/i.test(cls) && !/unselected|deselected|not_selected|unchecked/i.test(cls);
  }
  function detectPopupQuestion(doc, win, seen) {
    const target = resolveDocument(doc, win);
    if (!target) return null;
    for (const selector of VIDEO_POPUP_SELECTORS) {
      for (const element of queryAll7(target, selector, win)) {
        const optionEls = queryAll7(element, POPUP_OPTION_SELECTOR, win).filter(
          (option) => option !== element && (option.matches(".option") || option.closest(".option-wrap, .popupBox, .questionReplyBox"))
        );
        if (optionEls.length < 2) continue;
        const options = dedupeOptions(optionEls);
        if (options.length < 2) continue;
        const text = textOf8(element).slice(0, 800);
        const key = md5Hex(text.slice(0, 200)).slice(0, 16);
        if (seen?.has(key)) continue;
        return { element, text, options, key };
      }
    }
    return null;
  }
  function dedupeOptions(elements) {
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const element of elements) {
      if (seen.has(element)) continue;
      if (elements.some((other) => other !== element && element.contains(other))) continue;
      seen.add(element);
      out.push({
        letter: optionLetter2(element, out.length),
        text: optionText2(element),
        element,
        is_selected: optionSelected2(element)
      });
    }
    return out;
  }
  function tokens(text) {
    return [...String(text ?? "").toLowerCase().matchAll(/[a-z']{4,}/g)].map((match) => match[0]);
  }
  function keywordMatchPopup(popup, transcript) {
    if (!popup.options.length) return "";
    const lowerTranscript = String(transcript ?? "").toLowerCase();
    const transcriptTokens = tokens(transcript);
    const frequencies = /* @__PURE__ */ new Map();
    for (const token of transcriptTokens) {
      frequencies.set(token, (frequencies.get(token) ?? 0) + 1);
    }
    const promptTokens = new Set(tokens(popup.text));
    let bestLetter = "";
    let bestScore = 0;
    for (const option of popup.options) {
      const optionTokens = tokens(option.text);
      let score = 0;
      for (const token of optionTokens) {
        score += (frequencies.get(token) ?? 0) * 2;
        if (token.length >= 7 && lowerTranscript.includes(token)) score += 1;
        if (promptTokens.has(token)) score += 3;
      }
      if (score > bestScore) {
        bestScore = score;
        bestLetter = option.letter;
      }
    }
    return bestScore > 0 ? bestLetter : popup.options[0]?.letter ?? "";
  }
  function parsePopupLetters(answer, valid) {
    const text = String(answer ?? "").trim().toUpperCase();
    const found = [];
    for (const char of text.match(/[A-Z]/g) ?? []) {
      if (valid.includes(char) && !found.includes(char)) found.push(char);
    }
    if (found.length) return found;
    const exact = text.replace(/^[\d\s.、):：\]]+/, "");
    if (valid.includes(exact)) return [exact];
    return [];
  }
  async function answerPopupQuestion(popup, deps = {}) {
    const log = loggerOf4(deps.log, deps.logger);
    const now = deps.now ?? (() => Date.now());
    const sleepFn = deps.sleepFn ?? ((ms) => sleep(ms, deps.signal));
    const valid = popup.options.map((option) => option.letter);
    let letter = "";
    const transcript = String(deps.transcript ?? "");
    const ai = deps.aiClient;
    if (ai && ai.enabled !== false && typeof ai.ask === "function" && transcript) {
      const prompt = [
        "【视频弹窗题】请根据视频转写选择最佳答案，只返回选项字母。",
        `【题目】${popup.text}`,
        ...popup.options.map((option) => `${option.letter}. ${option.text}`),
        "【视频转写】",
        transcript.slice(0, 12e3)
      ].join("\n");
      try {
        const answer = await ai.ask(prompt);
        const letters = parsePopupLetters(answer ?? "", valid);
        if (letters.length) letter = letters[0];
      } catch (error) {
        log(`   弹窗题 AI 作答失败：${error instanceof Error ? error.message : String(error)}`);
      }
    }
    if (!letter) {
      letter = keywordMatchPopup(popup, transcript);
      if (letter) log(`   弹窗题使用关键词匹配：${letter}`);
    }
    if (!letter) letter = popup.options[0]?.letter ?? "";
    const target = popup.options.find((option) => option.letter === letter) ?? popup.options[0];
    if (!target?.element) return false;
    safeClick(target.element, target.element.ownerDocument.defaultView ?? null);
    const submit = queryAll7(popup.element, POPUP_SUBMIT_SELECTOR).filter((element) => /submit|confirm|ok|提交|确定|继续/i.test(textOf8(element) || element.tagName)).at(-1);
    if (submit) {
      safeClick(submit, submit.ownerDocument.defaultView ?? null) || jsMouseClick(submit, submit.ownerDocument.defaultView ?? null);
    }
    const timeout = Math.max(100, deps.popupSubmitTimeoutMs ?? 3e3);
    const start = now();
    for (; ; ) {
      if (deps.signal?.aborted) return false;
      if (now() - start >= timeout) return true;
      const stillThere = detectPopupQuestion(popup.element.ownerDocument, null, /* @__PURE__ */ new Set()) !== null;
      if (!stillThere) return true;
      if (now() === start) {
        try {
          await sleepFn(100);
        } catch {
          return false;
        }
        continue;
      }
      try {
        await sleepFn(100);
      } catch {
        return false;
      }
      break;
    }
    return true;
  }
  function videoElementOf(question) {
    const root = question.element;
    const video = root?.querySelector?.("video") ?? root?.ownerDocument?.querySelector("video") ?? null;
    return video;
  }
  function setMediaProps(media, options) {
    try {
      if (options.loop !== void 0) media.loop = options.loop;
      if (options.muted !== void 0) media.muted = options.muted;
      if (options.playbackRate !== void 0) media.playbackRate = options.playbackRate;
      if (options.currentTime !== void 0) media.currentTime = options.currentTime;
    } catch {
    }
  }
  async function playMedia(media) {
    try {
      const result = media.play();
      if (result && typeof result.then === "function") {
        await result;
      }
      return true;
    } catch {
      return false;
    }
  }
  function mediaValue(media, name) {
    const value = media[name];
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  }
  function mediaEnded(media) {
    return media.ended === true;
  }
  var MEDIA_COMPLETED_SELECTOR = '.video-completed, .watched, .finished, [class*="completed"], [class*="finished"]';
  function hasCompletedMark(root) {
    if (!root) return false;
    try {
      return Boolean(root.querySelector?.(MEDIA_COMPLETED_SELECTOR));
    } catch {
      return false;
    }
  }
  async function solveVideoQuestion(question, deps = {}) {
    const log = loggerOf4(deps.log, deps.logger);
    const now = deps.now ?? (() => Date.now());
    const sleepFn = deps.sleepFn ?? ((ms) => sleep(ms, deps.signal));
    const video = videoElementOf(question);
    if (!video) {
      const root = question.element ?? null;
      if (hasCompletedMark(root) || hasCompletedMark(root?.ownerDocument ?? null)) {
        log("   视频已标记为完成，跳过");
        return true;
      }
      log("   未找到 <video>，视频任务失败");
      return false;
    }
    const videoRoot = video.closest('[class*="video"], .question-common-abs-reply') ?? video.parentElement ?? null;
    const questionRoot = question.element ?? null;
    if (mediaEnded(video) || hasCompletedMark(videoRoot) || hasCompletedMark(questionRoot)) {
      log("   视频已标记为完成，跳过");
      return true;
    }
    const doc = video.ownerDocument;
    const win = deps.win ?? doc.defaultView ?? null;
    const rate = 2;
    setMediaProps(video, { muted: true, playbackRate: rate });
    if (await playMedia(video)) {
      log("   开始播放视频（静音 2x）");
    } else {
      log("   视频首次播放被拒绝，进入停滞自愈重试");
    }
    const videoSrc = String(video.currentSrc ?? "") || String(video.getAttribute("src") ?? "") || String(video.querySelector("source[src]")?.getAttribute("src") ?? "");
    let videoTranscript = "";
    const enableStt = deps.enableStt !== false && Boolean(deps.transcriber) && deps.transcriber?.enabled !== false;
    if (enableStt && deps.transcriber && videoSrc) {
      try {
        const transcript = await deps.transcriber.transcribe(videoSrc, "en");
        if (transcript.trim()) {
          videoTranscript = transcript;
          deps.aiClient?.addVideoTranscriptIfNew?.(transcript);
          log(`   视频转写完成（${transcript.length} 字符）`);
        }
      } catch (error) {
        log(`   视频转写失败：${error instanceof Error ? error.message : String(error)}`);
      }
    }
    const configuredMax = deps.maxWaitSeconds ?? (mediaValue(video, "duration") > 0 ? mediaValue(video, "duration") / 2 + 30 : 60);
    const maxWaitMs = Math.max(1e3, configuredMax * 1e3);
    const stallAbortMs = Math.max(1e3, (deps.stallAbortSeconds ?? STALL_ABORT_SECONDS) * 1e3);
    const popupCapMs = POPUP_PAUSE_CAP_SECONDS * 1e3;
    const start = now();
    let popupTotal = 0;
    let popupActiveStart = null;
    let current = mediaValue(video, "currentTime");
    let lastChange = now();
    let lastPopupAttempt = 0;
    const seenPopups = /* @__PURE__ */ new Set();
    for (; ; ) {
      if (deps.signal?.aborted) return false;
      if (mediaEnded(video)) {
        log("   视频播放完成");
        return true;
      }
      const tick = now();
      const nextCurrent = mediaValue(video, "currentTime");
      if (Math.abs(nextCurrent - current) > 0.01) {
        current = nextCurrent;
        lastChange = tick;
      }
      const popup = detectPopupQuestion(doc, win, seenPopups);
      if (popup && tick - lastPopupAttempt >= 500) {
        lastPopupAttempt = tick;
        popupActiveStart = tick;
        seenPopups.add(popup.key);
        log(`   检测到视频弹窗题：${popup.text.slice(0, 60)}`);
        try {
          await answerPopupQuestion(popup, {
            aiClient: deps.aiClient,
            transcript: videoTranscript,
            log,
            now,
            sleepFn,
            signal: deps.signal,
            popupSubmitTimeoutMs: 1500
          });
        } finally {
          if (popupActiveStart !== null) popupTotal += now() - popupActiveStart;
          popupActiveStart = null;
        }
        setMediaProps(video, { muted: true, playbackRate: rate });
        await playMedia(video);
        lastChange = now();
      }
      if (popupActiveStart !== null && tick - popupActiveStart > popupCapMs) {
        log("   视频弹窗处理累计超过 300s，放弃当前任务");
        return false;
      }
      const stalledMs = tick - lastChange;
      if (stalledMs >= 3e3) {
        if (!popup) {
          log("   视频停滞 3s，重新尝试播放");
          setMediaProps(video, { muted: true, playbackRate: rate });
          await playMedia(video);
        }
        if (stalledMs >= stallAbortMs) {
          log(`   视频连续 ${Math.round(stallAbortMs / 1e3)}s 无进度，放弃当前任务`);
          return false;
        }
      }
      const effectiveElapsed = tick - start - popupTotal;
      if (effectiveElapsed >= maxWaitMs) {
        log("   等待视频播放完成超时");
        return false;
      }
      try {
        await sleepFn(500);
      } catch {
        return false;
      }
    }
  }
  function audioElementsOf(question) {
    const root = question.element;
    if (!root) return [];
    return [...root.querySelectorAll("audio[src], audio")].filter(
      (element) => element.tagName === "AUDIO"
    );
  }
  async function solveAudioQuestion(question, deps = {}) {
    const log = loggerOf4(deps.log, deps.logger);
    const now = deps.now ?? (() => Date.now());
    const sleepFn = deps.sleepFn ?? ((ms) => sleep(ms, deps.signal));
    const audios = audioElementsOf(question);
    if (!audios.length) {
      log("   未找到 <audio>，音频任务失败");
      return false;
    }
    const stallSeconds = Math.max(1, deps.audioStallSeconds ?? AUDIO_STALL_SECONDS);
    let completed = 0;
    for (const audio of audios) {
      if (deps.signal?.aborted) return false;
      setMediaProps(audio, { loop: false, playbackRate: 1, currentTime: 0 });
      if (!await playMedia(audio)) {
        log("   音频播放失败");
        return false;
      }
      const start = now();
      let lastTime = mediaValue(audio, "currentTime");
      let lastProgress = now();
      let lastReplay = 0;
      for (; ; ) {
        if (deps.signal?.aborted) return false;
        if (audio.error) {
          log("   音频播放出错");
          return false;
        }
        const tick = now();
        const current = mediaValue(audio, "currentTime");
        if (mediaEnded(audio) && current > 0) {
          completed += 1;
          break;
        }
        if (Math.abs(current - lastTime) > 0.01) {
          lastTime = current;
          lastProgress = tick;
        }
        const stalledFor = tick - lastProgress;
        if (stalledFor >= stallSeconds * 1e3) {
          log(`   音频 ${Math.round(stallSeconds)}s 无进度，任务失败`);
          return false;
        }
        if (stalledFor >= 3e3 && tick - lastReplay >= 3e3) {
          lastReplay = tick;
          log("   音频停滞 3s，重新尝试播放");
          await playMedia(audio);
        }
        if (deps.maxWaitSeconds && tick - start >= deps.maxWaitSeconds * 1e3) {
          log("   音频播放超时，任务失败");
          return false;
        }
        try {
          await sleepFn(250);
        } catch {
          return false;
        }
      }
    }
    return completed === audios.length && completed > 0;
  }
  function extractAudioUrls(doc) {
    const urls = [];
    for (const element of doc.querySelectorAll("audio, audio source")) {
      const src = String(element.getAttribute("src") ?? "").trim();
      if (!src) continue;
      const key = src.split("#")[0];
      if (key && !urls.includes(key)) urls.push(key);
    }
    return urls;
  }
  var RECORD_BUTTON_SELECTOR2 = [
    ".record-icon.button-record",
    ".button-record",
    ".oral-record-btn",
    ".record-btn",
    ".record-button",
    '[class*="record"][class*="btn"]'
  ].join(", ");
  function hasRecords(doc, win) {
    return queryAll7(doc, RECORD_BUTTON_SELECTOR2, win).length > 0;
  }
  function hasAudioOnPage(doc, win) {
    if (queryAll7(doc, "audio[src], audio", win).some(
      (audio) => audio.getAttribute("src") || audio.querySelector("source[src]")
    )) {
      return true;
    }
    if (doc.querySelector(".audio-material-wrapper, .question-audio")) return true;
    const direction = textOf8(doc.querySelector(".layout-direction-container, .abs-direction"));
    if (/\b(?:listen|audio|hear|talk|conversation)\b/i.test(direction)) {
      return audioElementsWithSrc(doc).length > 0;
    }
    return false;
  }
  function audioElementsWithSrc(doc) {
    return [...doc.querySelectorAll("audio, audio source")].filter(
      (element) => String(element.getAttribute("src") ?? "").trim()
    );
  }
  async function preprocessAudioTranscriptIfNeeded(options = {}) {
    const log = loggerOf4(options.log, options.logger);
    const doc = resolveDocument(options.doc, options.win);
    const stop = options.stopRequested;
    if (stop?.()) return false;
    if (!doc) {
      log("   无法定位当前文档，跳过音频转写");
      return false;
    }
    const parser = options.parser ?? new V2QuestionParser({ win: options.win, log });
    if (doc.querySelector("video")) return true;
    if (options.officialAnswerCovered) {
      log("   官方答案已覆盖本页，跳过音频转写");
      return true;
    }
    if (options.skipTranscription) {
      log("   该页不需要作答，跳过音频转写");
      return true;
    }
    if (hasRecords(doc, options.win) || parser.isAudioOnlyPage(doc)) return true;
    if (!hasAudioOnPage(doc, options.win)) return true;
    const urls = extractAudioUrls(doc);
    if (!urls.length) {
      log("   未找到有效音频URL，停止当前任务");
      return false;
    }
    const state = options.state ?? { processedTabs: /* @__PURE__ */ new Set(), processedContext: null };
    const contextIdentity = options.aiClient && "materialMessages" in options.aiClient ? options.aiClient.materialMessages : void 0;
    if (contextIdentity !== void 0 && state.processedContext !== contextIdentity) {
      state.processedTabs.clear();
      state.processedContext = contextIdentity;
    }
    const pending = urls.filter((url) => !state.processedTabs.has(url.split("#")[0]));
    if (!pending.length) return true;
    const transcriber = options.transcriber;
    if (!transcriber || transcriber.enabled === false) {
      log("   未启用在线音频转写，跳过转写并继续（不使用空转写答题）");
      return true;
    }
    for (let index = 0; index < pending.length; index += 1) {
      if (stop?.() || options.signal?.aborted) return false;
      const url = pending[index];
      log(`   音频转写 ${index + 1}/${pending.length}...`);
      let transcript = "";
      try {
        transcript = await transcriber.transcribe(url, "en");
      } catch (error) {
        log(`   音频转写异常：${error instanceof Error ? error.message : String(error)}`);
        return false;
      }
      if (stop?.() || options.signal?.aborted) return false;
      if (!String(transcript ?? "").trim()) {
        log("   音频转写为空");
        return false;
      }
      options.aiClient?.addAudioTranscriptIfNew(transcript);
      state.processedTabs.add(url.split("#")[0]);
      log(`   音频转写完成（${transcript.length}字符）`);
    }
    if (options.onTranscript) {
      try {
        options.onTranscript("audio");
      } catch (error) {
        log(`   预取答案启动失败: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return true;
  }

  // src/solvers/orchestrator.ts
  var ALLOWED_QUIZ_KINDS = /* @__PURE__ */ new Set([
    "choice",
    "true_false",
    "fill",
    "dropdown",
    "text",
    "sorting",
    "link_match"
  ]);
  var SKIP_ANSWER_API_TYPES = /* @__PURE__ */ new Set([
    "VIDEO",
    "AUDIO",
    "VOCABULARY_FLASHCARD",
    "SELF_CHECK",
    "DISCUSSION_BOARD"
  ]);
  var RECORD_TYPES = /* @__PURE__ */ new Set(["RECORD", "ORAL_ALOUD"]);
  var MEDIA_ELEMENT_SELECTOR = '[data-lexical-node-type="insert-video"] video, [data-lexical-node-type="insert-audio"] audio';
  function attrOf(element, name) {
    return String(element?.getAttribute(name) ?? "").trim();
  }
  function normalizeConfig(config) {
    return { ...DEFAULT_CONFIG, ...config ?? {} };
  }
  function maskUrlForLog(url) {
    const text = String(url ?? "").trim();
    if (!text) return "";
    try {
      const parsed = new URL(text);
      const hash = parsed.hash ? parsed.hash.slice(0, 96) : "";
      return `${parsed.origin}${parsed.pathname}${parsed.search ? "?…" : ""}${hash}`;
    } catch {
      return text.replace(/[?#].*$/, "").slice(0, 120);
    }
  }
  var TaskOrchestrator = class {
    config;
    logger;
    aiClient;
    vocabStore;
    transcriber;
    synthesizer;
    answerProvider;
    accuracy;
    v2Parser;
    v2Executor;
    v3Parser;
    v3Executor;
    promptBuilder;
    media;
    sleepFn;
    now;
    _doc;
    _win;
    _signal;
    _retryHint;
    _logHook;
    _solvesMedia;
    _providerPrepared = false;
    _processedGroups = /* @__PURE__ */ new Set();
    _processedVideos = /* @__PURE__ */ new Set();
    _playedMediaElements = /* @__PURE__ */ new Set();
    _transcribedMediaUrls = /* @__PURE__ */ new Set();
    _quizFrameHandled = false;
    lastQuizOutcome = null;
    constructor(options = {}) {
      this.config = normalizeConfig(options.config);
      this._doc = options.doc ?? null;
      this._win = options.win ?? null;
      this._signal = options.signal;
      this._retryHint = String(options.retryHint ?? "").trim();
      this._logHook = options.log;
      this.logger = options.logger ?? new Logger({ config: this.config });
      this.aiClient = options.aiClient !== void 0 ? options.aiClient : isAiConfigured(this.config) ? new OpenAICompatibleClient({
        config: this.config,
        log: (message) => this._log(message)
      }) : null;
      this.vocabStore = options.vocabStore ?? new VocabularyStore();
      if (!options.vocabStore) this.vocabStore.loadFromStorage();
      this.transcriber = options.transcriber !== void 0 ? options.transcriber : new AudioTranscriber(this.config, { log: (message) => this._log(message) });
      this.synthesizer = options.synthesizer !== void 0 ? options.synthesizer : new SpeechSynthesizer(this.config, { log: (message) => this._log(message) });
      this.answerProvider = options.answerProvider !== void 0 ? options.answerProvider : new OfficialAnswerProvider(this.config, {
        log: (message) => this._log(message),
        document: this._doc,
        win: this._win,
        openId: openIdFromToken(readLiveToken(this._win)) ?? ""
      });
      this.accuracy = options.accuracy ?? AccuracyController.fromConfigValue(this.config.target_accuracy);
      this.sleepFn = options.sleepFn ?? ((ms) => ms > 0 ? sleep(ms, options.signal) : Promise.resolve());
      this.now = options.now ?? (() => Date.now());
      this.promptBuilder = options.promptBuilder ?? new PromptBuilder(this.vocabStore);
      this.v2Parser = options.v2Parser ?? new V2QuestionParser({ win: this._win, log: this._log });
      this.v2Executor = options.v2Executor ?? new V2AnswerExecutor({
        win: this._win,
        log: this._log,
        sleepFn: this.sleepFn,
        now: this.now,
        signal: this._signal
      });
      this.v3Parser = options.v3Parser ?? new PublishQuestionParser({
        win: this._win,
        log: this._log,
        sleepFn: this.sleepFn,
        now: this.now
      });
      this.v3Executor = options.v3Executor ?? new PublishAnswerExecutor({
        win: this._win,
        log: this._log,
        sleepFn: this.sleepFn,
        now: this.now,
        signal: this._signal,
        config: this.config,
        synthesizer: this.synthesizer
      });
      this.media = {
        solveVideoQuestion: options.media?.solveVideoQuestion ?? solveVideoQuestion,
        solveAudioQuestion: options.media?.solveAudioQuestion ?? solveAudioQuestion,
        solveRecordQuestion: options.media?.solveRecordQuestion ?? solveRecordQuestion,
        preprocessAudioTranscriptIfNeeded: options.media?.preprocessAudioTranscriptIfNeeded ?? preprocessAudioTranscriptIfNeeded
      };
      this._solvesMedia = this.media;
    }
    get document() {
      return resolveDocument(this._doc, this._win);
    }
    _log = (message, level) => {
      try {
        this._logHook?.(message, level);
      } catch {
      }
      try {
        if (level) this.logger.log(message, level);
        else this.logger.info(message);
      } catch {
      }
    };
    _stop(signal) {
      return Boolean((signal ?? this._signal)?.aborted);
    }
    _sleepWith(signal) {
      if (!(signal ?? this._signal)) return this.sleepFn;
      return async (ms) => {
        if ((signal ?? this._signal)?.aborted) throw new Error("已停止");
        await this.sleepFn(ms);
      };
    }
    /**
     * `_wait_for_content_change`：翻页后轮询 `parseAll + generateQuestionsSignature`，
     * 直到签名变化且不为 `empty`（Python 默认 30s / 0.5s）。
     */
    async waitForContentChange(doc, prevSignature, timeoutMs = 3e4, pollMs = 500, signal) {
      const timeout = Math.max(0, timeoutMs);
      const interval = Math.max(1, Math.trunc(pollMs));
      const maxAttempts = Math.max(1, Math.ceil(timeout / interval) + 1);
      const start = this.now();
      for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
        if (this._stop(signal)) return false;
        const signature = generateQuestionsSignature(this.v2Parser.parseAll(doc));
        if (signature !== prevSignature && signature !== "empty") return true;
        if (this.now() - start >= timeout) return false;
        try {
          await this.sleepFn(interval);
        } catch {
          return false;
        }
      }
      return false;
    }
    _retryHintFor(options) {
      return String(options.retryHint ?? this._retryHint ?? "").trim();
    }
    /** 低分重做：把平台解析追加到 prompt，且不再复用预取材料。 */
    _withRetryHint(prompt, hint) {
      const clean = String(hint ?? "").trim();
      if (!clean) return prompt;
      return `${prompt}

【平台答案解析】
${clean.slice(0, 2e3)}`;
    }
    /** `_score_is_abnormal`：按题型选择录音阈值或目标正确率派生阈值。 */
    isScoreAbnormal(score, questionTypes = []) {
      if (score === null || score === void 0 || !Number.isFinite(Number(score))) return false;
      const [low, high] = parseTargetAccuracy(this.config.target_accuracy);
      const isRecordOrSubjective = questionTypes.some(
        (type) => type === "RECORD" || type === "ORAL_ALOUD" || type === "MY_VOICE_TEXT"
      );
      const threshold = effectiveScoreThreshold(
        Number(this.config.score_threshold),
        [low, high],
        {
          isRecordOrSubjective,
          recordScoreThreshold: Number(this.config.record_score_threshold)
        }
      );
      return Number(score) < threshold;
    }
    // ----------------------------------------------------------------------- //
    // v2
    // ----------------------------------------------------------------------- //
    async solveV2Task(options = {}) {
      const doc = resolveDocument(options.doc ?? this._doc, options.win ?? this._win);
      if (!doc) return { outcome: "error", reason: "无法定位当前文档" };
      const win = options.win ?? this._win ?? doc.defaultView;
      const signal = options.signal ?? this._signal;
      const retryHint = this._retryHintFor(options);
      const pageChangeTimeoutMs = Math.max(0, options.pageChangeTimeoutMs ?? 3e4);
      const pageChangePollMs = Math.max(1, Math.trunc(options.pageChangePollMs ?? 500));
      const maxPages = Math.max(1, Math.min(50, options.maxPages ?? 50));
      this._processedVideos.clear();
      const questionTypes = [];
      let pages = 0;
      let answered = 0;
      let lastSignature = String(options.pageSignature ?? "");
      let finalScore = null;
      let sawSkippedRecord = false;
      let submittedConfirmed = false;
      let selfSubmitted = false;
      const readyTimeoutMs = Math.max(
        0,
        options.readyTimeoutMs ?? (isLayoutAvailable(doc.defaultView) ? 6e3 : 0)
      );
      const noQuestionWaitMs = Math.max(
        0,
        options.noQuestionWaitMs ?? (isLayoutAvailable(doc.defaultView) ? this.config.no_question_wait_ms : 0)
      );
      for (let page = 0; page < maxPages; page += 1) {
        if (this._stop(signal)) return { outcome: "error", reason: "已停止" };
        await this._prepareRolePlayPage(doc, win, signal);
        await this._restIfNeeded(doc, win, signal);
        let questions = this.v2Parser.parseAll(doc);
        if (this.v2Parser.incomplete) {
          this._log("页面存在未解析的交互容器，安全中止且不提交", "error");
          return { outcome: "error", reason: "解析不完整" };
        }
        if (!questions.length && page === 0) {
          let probe = this.v2Parser.pageNeedsAnswer(doc);
          let incomplete = this.v2Parser.incomplete;
          if (!probe.needsAnswer && probe.nonAnswerContainers === 0 && readyTimeoutMs > 0) {
            const start = this.now();
            while (this.now() - start < readyTimeoutMs && !this._stop(signal)) {
              await this.sleepFn(250);
              questions = this.v2Parser.parseAll(doc);
              incomplete = this.v2Parser.incomplete;
              probe = this.v2Parser.pageNeedsAnswer(doc);
              if (questions.length || probe.needsAnswer || probe.nonAnswerContainers > 0) break;
            }
          }
          if (!questions.length) {
            if (noQuestionWaitMs > 0 && !this._stop(signal)) {
              const waitStart = this.now();
              let lastProbe = probe;
              this._log(
                `未检测到题目，保持当前界面等待 ${Math.round(noQuestionWaitMs / 1e3)}s 后重新检测`,
                "warning"
              );
              while (this.now() - waitStart < noQuestionWaitMs && !this._stop(signal)) {
                await this.sleepFn(Math.min(1e3, noQuestionWaitMs - (this.now() - waitStart)));
                questions = this.v2Parser.parseAll(doc);
                incomplete = this.v2Parser.incomplete;
                lastProbe = this.v2Parser.pageNeedsAnswer(doc);
                if (questions.length) break;
              }
              probe = lastProbe;
              if (questions.length) {
                this._log("等待期间检测到题目，开始作答");
              } else if (incomplete) {
                this._log("页面存在未解析的交互容器，安全中止且不提交", "error");
                return { outcome: "error", reason: "解析不完整", pages, question_types: questionTypes };
              }
            }
            if (!questions.length) {
              if (!incomplete && probe.nonAnswerContainers > 0 && !probe.needsAnswer) {
                this._log("该页无需作答（未检测到作答控件），跳过并继续");
                return { outcome: "skipped_no_answer", pages, question_types: questionTypes };
              }
              this._log("未确认有可处理内容，保留任务为未完成", "error");
              return {
                outcome: "error",
                reason: "未确认有可处理内容，保留任务为未完成",
                pages,
                question_types: questionTypes
              };
            }
          }
          if (incomplete) {
            this._log("页面存在未解析的交互容器，安全中止且不提交", "error");
            return { outcome: "error", reason: "解析不完整" };
          }
        }
        const signature = generateQuestionsSignature(questions);
        if (lastSignature && signature === lastSignature) {
          this._log("翻页后题目未变化，停止并保留未完成", "warning");
          return { outcome: "error", reason: "翻页未生效" };
        }
        lastSignature = signature;
        pages += 1;
        questionTypes.push(...questions.map((question) => questionTypeName(question)));
        this._populateVocabulary(doc);
        if (!questions.length) {
          break;
        }
        const answerable = questions.filter(
          (question) => !["VIDEO", "AUDIO"].includes(questionTypeName(question))
        );
        const recordQuestions = answerable.filter(
          (question) => RECORD_TYPES.has(questionTypeName(question))
        );
        const textQuestions = answerable.filter(
          (question) => !RECORD_TYPES.has(questionTypeName(question))
        );
        if (!answerable.length) {
          let mediaDone = true;
          for (const question of questions) {
            const outcome = questionTypeName(question) === "VIDEO" ? await this._solvesMedia.solveVideoQuestion(question, this._mediaDeps()) : await this._solvesMedia.solveAudioQuestion(question, this._mediaDeps());
            if (!outcome) mediaDone = false;
          }
          if (!mediaDone) return { outcome: "error", reason: "音视频播放失败" };
          await this._dwellQuestions(questions, signal, "音视频页");
          await this._restIfNeeded(doc, win, signal);
          if (page === maxPages - 1) break;
          const next2 = findNextPageButton(doc);
          if (!next2) break;
          safeClick(next2, win);
          const changed = await this.waitForContentChange(
            doc,
            generateQuestionsSignature(questions),
            pageChangeTimeoutMs,
            pageChangePollMs,
            signal
          );
          if (!changed) {
            this._log("存在下一页按钮但内容未变化，停止翻页", "warning");
            return { outcome: "error", reason: "翻页未生效", pages, question_types: questionTypes };
          }
          continue;
        }
        const hybridVideo = doc.querySelector("video");
        if (hybridVideo && answerable.length > 0) {
          const key = String(hybridVideo.getAttribute("src") ?? "") || String(hybridVideo.currentSrc ?? "") || "inline-video";
          if (!this._processedVideos.has(key)) {
            this._processedVideos.add(key);
            this._log("检测到混合页视频，先播放视频并处理弹窗，再作答文字题");
            const played = await this._solvesMedia.solveVideoQuestion(
              {
                number: 0,
                text: "",
                q_type: "VIDEO",
                element: hybridVideo.parentElement ?? doc.body
              },
              this._mediaDeps()
            );
            if (!played) {
              return {
                outcome: "error",
                reason: "视频播放失败",
                pages,
                question_types: questionTypes
              };
            }
            await this._dwellQuestions(
              [{ number: 0, text: "", q_type: "VIDEO", element: null }],
              signal,
              "混合页视频"
            );
            await this._restIfNeeded(doc, win, signal);
          }
        }
        await this._playPageAudio(doc, win, questions, signal);
        const discussion = answerable.find(
          (question) => questionTypeName(question) === "DISCUSSION_BOARD"
        );
        if (discussion && !this._aiEnabled()) {
          this._log("讨论区发帖需要 AI 作答，但未配置 AI 接口，跳过该任务", "warning");
          return { outcome: "skipped_no_ai", pages, question_types: questionTypes };
        }
        let answers = [];
        let exactOfficialMode = false;
        const textQuestionsToAnswer = textQuestions;
        const needsAiQuestions = textQuestionsToAnswer.filter(
          (question) => this._questionNeedsAi(question)
        );
        const providerNeeded = textQuestionsToAnswer.some(
          (question) => !["SELF_CHECK", "CHECKLIST", "VOCABULARY_FLASHCARD"].includes(
            questionTypeName(question)
          )
        );
        const official = providerNeeded ? await this._prepareProvider(doc, options.url, options.urlCandidates, options.openId) : null;
        const coverage = official ? this._officialCoverage(textQuestionsToAnswer) : null;
        if (official && coverage) {
          const aligned = answerApiAlign(official, textQuestionsToAnswer, null);
          if (aligned) {
            const [index, converted] = aligned;
            answers = converted;
            exactOfficialMode = true;
            official.consume?.(index);
            this._log(`官方答案命中本页（${converted.length} 题），跳过转写与 AI`);
          } else {
            official.markFallback?.();
            official.abandon?.("本页题目无可用官方答案（主观题或结构不匹配）");
            this._log("官方答案与本页结构不匹配，回落 AI", "warning");
          }
        } else if (official && coverage === false) {
          official.abandon?.("本页含接口未覆盖的题型");
          this._log("官方答案接口未覆盖本页题型，本任务后续改用 AI", "warning");
        }
        const buildAiAnswers = async () => {
          this._log(`回落 AI：${needsAiQuestions.length} 道题需要 AI 作答`, "warning");
          const preprocessed = await this._solvesMedia.preprocessAudioTranscriptIfNeeded({
            doc,
            win,
            aiClient: this.aiClient,
            transcriber: this.transcriber,
            skipTranscription: options.skipTranscription ?? (questions.every((question) => RECORD_TYPES.has(questionTypeName(question))) || questions.some((question) => questionTypeName(question) === "VIDEO")),
            stopRequested: () => this._stop(signal),
            // 低分重做时禁用预取（onTranscript 会启动预取答案）。
            onTranscript: retryHint ? void 0 : options.onTranscript,
            log: this._log,
            signal,
            parser: this.v2Parser
          });
          if (!preprocessed) return null;
          if (!retryHint) this._addPageContext(doc);
          const aiAnswers = await this._askV2Questions(needsAiQuestions, doc, options, signal);
          this._log(
            `AI 作答返回：${aiAnswers ? aiAnswers.filter((answer) => String(answer ?? "").trim()).length : 0}/${needsAiQuestions.length} 题有答案`
          );
          if (!aiAnswers) return null;
          const byQuestion = /* @__PURE__ */ new Map();
          needsAiQuestions.forEach((question, index) => byQuestion.set(question, aiAnswers[index] ?? ""));
          let result = textQuestionsToAnswer.map((question) => byQuestion.get(question) ?? "");
          if (this.accuracy.enabled && result.length) {
            const applied = this.accuracy.applyToItems(
              textQuestionsToAnswer.map((question, index) => [question, result[index]]),
              { enforceSubmitFloor: false }
            );
            result = applied[0];
          }
          return result;
        };
        if (!answers.length && !needsAiQuestions.length) {
          answers = textQuestionsToAnswer.map(() => "");
        } else if (!answers.length) {
          if (!this._aiEnabled() && needsAiQuestions.length) {
            this._log("未配置 AI 接口，跳过该任务", "warning");
            return { outcome: "skipped_no_ai", pages, question_types: questionTypes };
          }
          const aiAnswers = await buildAiAnswers();
          if (!aiAnswers) {
            this._log("音频转写或 AI 作答失败，安全中止且不答题", "error");
            return { outcome: "error", reason: "AI 未返回答案" };
          }
          answers = aiAnswers;
        } else if (this.accuracy.enabled) {
          const applied = this.accuracy.applyToItems(
            textQuestionsToAnswer.map((question, index) => [question, answers[index]]),
            { enforceSubmitFloor: false }
          );
          answers = applied[0];
        }
        const fillTextQuestions = async () => {
          for (let index = 0; index < textQuestionsToAnswer.length; index += 1) {
            if (this._stop(signal)) return null;
            const question = textQuestionsToAnswer[index];
            const ok = await this.v2Executor.execute(question, answers[index] ?? "", {
              exactOfficialMode,
              signal
            });
            if (!ok) {
              this._log(`题目 ${question.number} 作答失败`, "warning");
              return index;
            }
          }
          return textQuestionsToAnswer.length;
        };
        let filled = await fillTextQuestions();
        if (filled === null) return { outcome: "error", reason: "已停止" };
        if (filled < textQuestionsToAnswer.length && exactOfficialMode) {
          this._log(
            `官方答案写入未完全成功（${filled}/${textQuestionsToAnswer.length}），回落 AI 流程`,
            "warning"
          );
          official?.markFallback?.();
          answers = [];
          exactOfficialMode = false;
          if (!this._aiEnabled()) {
            this._log("官方答案未能完成本页且未配置 AI 接口，跳过该任务", "warning");
            return { outcome: "skipped_no_ai", pages, question_types: questionTypes };
          }
          const aiAnswers = await buildAiAnswers();
          if (!aiAnswers) {
            this._log("音频转写或 AI 作答失败，安全中止且不答题", "error");
            return { outcome: "error", reason: "AI 未返回答案" };
          }
          answers = aiAnswers;
          filled = await fillTextQuestions();
          if (filled === null) return { outcome: "error", reason: "已停止" };
        }
        if (filled < textQuestionsToAnswer.length) {
          const question = textQuestionsToAnswer[filled];
          this._log(`题目 ${question.number} 作答失败，保留未完成`, "error");
          return { outcome: "error", reason: `题目 ${question.number} 作答失败` };
        }
        if (this.config.random_answer_on_open && !exactOfficialMode && textQuestionsToAnswer.some(
          (question, index) => !String(answers[index] ?? "").trim() && this._isOpenQuestion(question)
        )) {
          let replaced = 0;
          for (let index = 0; index < textQuestionsToAnswer.length; index += 1) {
            const question = textQuestionsToAnswer[index];
            if (String(answers[index] ?? "").trim() || !this._isOpenQuestion(question)) continue;
            const picked = this._randomAvailableAnswer(question, official);
            if (!picked) continue;
            answers[index] = picked;
            replaced += 1;
          }
          if (replaced) {
            this._log(`开放题随机选取可用答案：${replaced} 题`, "warning");
            filled = await fillTextQuestions();
            if (filled === null) return { outcome: "error", reason: "已停止" };
            if (filled < textQuestionsToAnswer.length) {
              const question = textQuestionsToAnswer[filled];
              this._log(`题目 ${question.number} 随机答案写入失败，保留未完成`, "error");
              return { outcome: "error", reason: `题目 ${question.number} 作答失败` };
            }
          }
        }
        answered += textQuestionsToAnswer.length;
        for (const question of recordQuestions) {
          const outcome = await this._solveSpeaking(question, signal);
          if (outcome === "skipped_no_ai") {
            return { outcome: "skipped_no_ai", pages, question_types: questionTypes };
          }
          if (outcome === "skipped_record") {
            sawSkippedRecord = true;
            continue;
          }
          if (outcome !== "done") {
            this._log("录音题未完成，停止当前页", "error");
            return {
              outcome: "error",
              reason: "录音题未完成",
              pages,
              question_types: questionTypes
            };
          }
          answered += 1;
        }
        const autoSubmit = options.autoSubmit ?? this.config.auto_submit !== false;
        const needsSubmit = textQuestionsToAnswer.some(
          (question) => ![
            "SELF_CHECK",
            "CHECKLIST",
            "VOCABULARY_FLASHCARD",
            "DISCUSSION_BOARD"
          ].includes(questionTypeName(question))
        );
        const selfSubmittingOnly = this._isSelfSubmittingRecordPage(
          textQuestionsToAnswer,
          recordQuestions
        );
        const selfSubmittingPage = textQuestionsToAnswer.length > 0 && textQuestionsToAnswer.every(
          (question) => ["SELF_CHECK", "CHECKLIST", "VOCABULARY_FLASHCARD", "DISCUSSION_BOARD"].includes(
            questionTypeName(question)
          )
        );
        selfSubmitted = selfSubmittingOnly || selfSubmittingPage;
        if (selfSubmitted) {
          this._log("本页为自提交页（分数逐条入库，无页面总成绩），不轮询成绩", "info");
        }
        if (this._stop(signal)) return { outcome: "error", reason: "已停止" };
        const next = selfSubmittingPage ? null : findNextPageButton(doc);
        if (next) {
          safeClick(next, win);
          const changed = await this.waitForContentChange(
            doc,
            signature,
            pageChangeTimeoutMs,
            pageChangePollMs,
            signal
          );
          if (!changed) {
            this._log("存在下一页按钮但内容未变化，停止翻页", "warning");
            return {
              outcome: "error",
              reason: "翻页未生效",
              pages,
              question_types: questionTypes,
              answered
            };
          }
          continue;
        }
        if (this.config.record_score_gate !== false && !sawSkippedRecord) {
          const gate = await this._recordScoreGate(doc, recordQuestions, signal);
          if (!gate.ok) {
            return {
              outcome: "error",
              reason: gate.reason ?? "录音评分未达标",
              pages,
              question_types: questionTypes,
              answered
            };
          }
        }
        await this._dwellQuestions(textQuestionsToAnswer, signal);
        await this._restIfNeeded(doc, win, signal);
        if (autoSubmit && needsSubmit) {
          const button = findVisibleSubmitButton(doc);
          if (button) {
            safeClick(button, win);
            const completed = await waitForSubmitComplete({
              doc,
              win,
              signal,
              timeoutMs: options.submitTimeoutMs ?? 18e3,
              logger: (message) => this._log(message),
              submitFn: () => {
                const target = findVisibleSubmitButton(doc);
                if (!target) return false;
                return safeClick(target, win);
              },
              sleepFn: this._sleepWith(signal),
              nowFn: this.now,
              pollMs: 50
            });
            if (!completed) {
              this._log("提交未被确认，保留任务为未完成", "error");
              return {
                outcome: "error",
                reason: "提交未被确认",
                pages,
                question_types: questionTypes,
                answered
              };
            }
            finalScore = readPageScore(doc);
            submittedConfirmed = true;
          } else {
            this._log("未找到提交按钮，保留任务为未完成", "error");
            return { outcome: "error", reason: "未找到提交按钮", pages, question_types: questionTypes };
          }
        } else if (selfSubmittingOnly) {
          this._log("本页录音已逐条上传/评分，无需点击提交");
        }
        if (this.config.review_check_enabled && autoSubmit && needsSubmit && this._inReviewStage(doc)) {
          const reviewOk = await this._reviewAndCorrect(
            doc,
            win,
            textQuestionsToAnswer,
            answers,
            fillTextQuestions,
            options,
            submittedConfirmed,
            signal
          );
          if (!reviewOk) {
            this._log("Review & check 复核未通过，保留任务为未完成", "error");
            return {
              outcome: "error",
              reason: "Review & check 复核未通过",
              pages,
              question_types: questionTypes,
              answered
            };
          }
          finalScore = readPageScore(doc) ?? finalScore;
        }
        break;
      }
      if (answered === 0 && sawSkippedRecord) {
        return { outcome: "skipped_record", reason: "录音题已跳过", pages, question_types: questionTypes };
      }
      this._log(
        `v2 任务完成：${answered} 题${finalScore !== null ? `，得分 ${finalScore}` : ""}`,
        "success"
      );
      return {
        outcome: "done",
        score: finalScore,
        pages,
        question_types: questionTypes,
        answered,
        self_submitted: selfSubmitted
      };
    }
    _mediaDeps() {
      return {
        doc: this.document,
        win: this._win,
        config: this.config,
        aiClient: this.aiClient,
        synthesizer: this.synthesizer,
        log: this._log,
        now: this.now,
        sleepFn: this.sleepFn,
        signal: this._signal,
        transcriber: this.transcriber,
        parser: this.v2Parser
      };
    }
    /**
     * 「刷时长」停留：本页每道小题各停 `question_dwell_seconds`。
     *
     * 平台按页面真实停留时间记学习时长，脚本答一页只要几秒，时长远达不到要求；
     * 所以每道小题先老老实实停一会儿再提交，停留期间不做任何点击。
     * 音频题按 `<audio>` 条数算小题（一个容器里常挂好几条）。
     */
    _dwellSlots(questions) {
      let slots = 0;
      for (const question of questions) {
        if (questionTypeName(question) === "AUDIO") {
          const audios = question.element?.querySelectorAll?.("audio").length ?? 0;
          slots += Math.max(1, audios);
        } else {
          slots += 1;
        }
      }
      return slots;
    }
    async _dwellQuestions(questions, signal, label = "本页") {
      const per = Math.max(0, Math.trunc(this.config.question_dwell_seconds ?? 0));
      if (!per || !questions.length) return;
      const slots = this._dwellSlots(questions);
      if (slots <= 0) return;
      const total = slots * per * 1e3;
      this._log(
        `${label}停留 ${Math.round(total / 1e3)}s（${slots} 道小题 × ${per}s）以累计学习时长`,
        "info"
      );
      await this._idleFor(total, signal);
      this._log(`${label}停留结束`, "info");
    }
    /**
     * 听力页音频：把本页 `<audio>` 逐条正常播完。
     *
     * 之前只有 `q_type=AUDIO` 的题才会播放，听力选择题（`LISTENING_CHOICE`）的音频
     * 从来没人点：脚本停在页面上答题，音频一声不响，平台不算听力时长，人也听不到。
     * 这里按条播放，被自动播放策略拦截时退化为静音播放（仍能推进进度/触发 ended）。
     */
    async _playPageAudio(doc, win, questions, signal) {
      if (this.config.play_page_audio === false) return;
      const skip = questions.every((question) => {
        const type = questionTypeName(question);
        return type === "AUDIO" || type === "VIDEO" || RECORD_TYPES.has(type);
      });
      if (skip) return;
      const audios = [...doc.querySelectorAll("audio")].filter((audio) => {
        const src = String(audio.getAttribute("src") ?? "").trim();
        const current = String(audio.currentSrc ?? "").trim();
        if (!src && !current) return false;
        return audio.ended !== true;
      });
      if (!audios.length) return;
      this._log(`本页有 ${audios.length} 段音频，先按顺序播放`);
      for (let index = 0; index < audios.length; index += 1) {
        if (this._stop(signal)) return;
        const audio = audios[index];
        await this._playOneAudio(audio, win, index + 1, audios.length, signal);
      }
      this._log("本页音频已播放完毕");
    }
    /** 播单条音频：正常音量 → 被拦则静音兜底；轮询 `ended`，停滞 3s 重播。 */
    async _playOneAudio(audio, win, index, total, signal) {
      const label = `音频 ${index}/${total}`;
      const duration = Number(audio.duration);
      const budgetMs = Number.isFinite(duration) && duration > 0 ? duration * 1e3 + 6e4 : 3e5;
      audio.muted = false;
      audio.playbackRate = 1;
      let mutedFallback = false;
      const startPlay = async () => {
        try {
          const result = audio.play();
          if (result && typeof result.then === "function") {
            await result;
          }
          return true;
        } catch {
          return false;
        }
      };
      if (!await startPlay()) {
        mutedFallback = true;
        audio.muted = true;
        if (await startPlay()) {
          this._log(`${label}被浏览器自动播放策略拦截，已改静音播放`, "warning");
        } else {
          this._log(`${label}无法播放（自动播放被拒）`, "warning");
          return;
        }
      }
      const start = this.now();
      let lastPos = Number(audio.currentTime ?? 0);
      let lastChange = this.now();
      let lastRetry = 0;
      for (; ; ) {
        if (this._stop(signal)) return;
        if (audio.error) {
          this._log(`${label}播放出错`, "warning");
          return;
        }
        if (audio.ended === true) {
          this._log(`${label}播放完成${mutedFallback ? "（静音）" : ""}`, "info");
          return;
        }
        const tick = this.now();
        const pos = Number(audio.currentTime ?? 0);
        if (Math.abs(pos - lastPos) > 0.01) {
          lastPos = pos;
          lastChange = tick;
        }
        if (tick - lastChange >= 3e3 && tick - lastRetry >= 3e3) {
          lastRetry = tick;
          await startPlay();
        }
        if (tick - start >= budgetMs) {
          this._log(`${label}播放超时，跳过这一段`, "warning");
          return;
        }
        try {
          await this.sleepFn(500);
        } catch {
          return;
        }
      }
    }
    /**
     * 停手等待指定毫秒（不计拖动、不做任何点击）。
     *
     * 按累计 sleep 结算而不是 `now()` 差值：测试里注入立即返回的 `sleepFn` 时也不会空转。
     */
    async _idleFor(totalMs, signal) {
      const total = Math.max(0, Math.trunc(totalMs));
      if (total <= 0) return;
      let slept = 0;
      while (slept < total) {
        if (this._stop(signal)) return;
        const slice = Math.min(1e3, total - slept);
        try {
          await this.sleepFn(slice);
        } catch {
          return;
        }
        slept += slice;
      }
    }
    /**
     * 平台「请休息一会儿再学习」提醒：点掉「我已知晓」后停手 5 分钟。
     *
     * 这个弹窗会盖住页面、挡住提交，必须先确认掉；确认完继续点学习页会被判无效，
     * 所以按配置真实休息（默认 5 分钟），休息期间引擎什么都不做、学习时长照常累计。
     */
    async _restIfNeeded(doc, win, signal) {
      if (this.config.rest_reminder_enabled === false) return;
      if (this._stop(signal)) return;
      const hit = detectRestReminder(doc, win);
      if (!hit) return;
      if (!acknowledgeRestReminder(hit, win)) {
        this._log("检测到休息提醒，但「我已知晓」没能点到，稍后重试", "warning");
        return;
      }
      const minutes = Math.max(0, Math.trunc(this.config.rest_pause_minutes ?? 0));
      this._log(
        `检测到休息提醒（${hit.text.slice(0, 40)}），已点击「${hit.buttonText}」，休息 ${minutes} 分钟`,
        "warning"
      );
      await this._idleFor(minutes * 6e4, signal);
      if (this._stop(signal)) return;
      const again = detectRestReminder(doc, win);
      if (again && acknowledgeRestReminder(again, win)) {
        this._log("休息结束后仍有提醒弹窗，已再次点击「我已知晓」", "warning");
      }
      this._log("休息结束，继续任务", "info");
    }
    /**
     * 角色扮演 Step 1（Choose a role）：解析前先把角色点掉。
     *
     * 这一屏只有两个圆钮 A/B，既没有录音控件也没有可提交内容：
     * 不点 → 解析不到题（等 60s 后放弃），或把 A/B 当成单选题 → 永远做不完。
     * 点完等 Step 2 的录音入口出现（最多 12s）；失败也不阻塞后续解析。
     */
    async _prepareRolePlayPage(doc, win, signal) {
      const body = doc.body;
      if (!body) return;
      const root = rolePlayRootOf(body);
      if (!root) return;
      if (rolePlayRecordEntryOf(root, win)) return;
      if (!needsRoleChoice(root, win)) return;
      const prefer = String(this.config.role_play_prefer_role ?? "A");
      const picked = chooseRole(root, prefer, win);
      if (!picked) return;
      this._log(`角色扮演：已选择角色 ${picked.role}，等待进入 Step 2`, "info");
      const started = this.now();
      while (this.now() - started < 12e3) {
        if (this._stop(signal)) return;
        const live = rolePlayRootOf(doc.body) ?? root;
        if (rolePlayRecordEntryOf(live, win)) {
          this._log("角色扮演：已进入 Step 2", "info");
          return;
        }
        await this.sleepFn(300);
      }
      this._log("角色扮演：选角后 12s 内未进入 Step 2", "warning");
    }
    async _solveSpeaking(question, signal) {
      if (shouldSkipRecordQuestion(question, this.config.skip_record_mode)) {
        this._log("命中 skip_record_mode，跳过录音题", "warning");
        return "skipped_record";
      }
      const outcome = await this._solvesMedia.solveRecordQuestion(question, {
        ...this._mediaDeps(),
        signal
      });
      if (outcome !== "done") {
        this._log(`录音题未完成（${outcome}）`, outcome === "skipped_record" ? "warning" : "error");
      }
      return outcome;
    }
    /** 未达标条目落在哪些题里（只重录这些题，避免整页重做）。 */
    _recordQuestionsOfFailed(recordQuestions, failed) {
      const elements = failed.map((row) => row.element);
      const matched = recordQuestions.filter((question) => {
        const root = question.element ?? null;
        if (!root) return false;
        return elements.some(
          (element) => root === element || root.contains(element) || element.contains(root)
        );
      });
      if (matched.length) return matched;
      const synthetic = [];
      const seen = /* @__PURE__ */ new Set();
      for (const row of failed) {
        if (seen.has(row.element)) continue;
        seen.add(row.element);
        synthetic.push({
          number: 0,
          text: "",
          q_type: "RECORD",
          element: row.element,
          blank_count: 1,
          record_items: [{ text: row.label, row_index: 0 }]
        });
      }
      return synthetic;
    }
    /**
     * 录音评分门禁：提交前逐条读分 → 未达标自动重录 → 仍未达标提示人工并拦住提交。
     *
     * 只拦「读得到分数且低于通过线」的条目；完全读不到分数的条目（平台未评分 /
     * 结构不识别）只告警放行，否则平台一旦不展示分数就会把任务永久卡死。
     */
    async _recordScoreGate(doc, recordQuestions, signal) {
      const root = doc.body ?? doc.documentElement;
      if (!root) return { ok: true };
      const threshold = Math.min(100, Math.max(0, Number(this.config.record_pass_score ?? 80)));
      let report = recordGateReport(root, threshold, this._win);
      if (!report.rows.length) return { ok: true };
      this._log(
        `录音评分明细：${report.rows.map((row) => `第 ${row.index} 条 ${row.score ?? "未评分"}`).join("，")}（通过线 ${threshold} 分）`,
        "info"
      );
      if (report.allPassed) {
        clearRecordMarks(root);
        clearRecordGateNotice(doc);
        this._log(`录音评分检测通过：${report.summary}（通过线 ${threshold} 分）`, "success");
        return { ok: true };
      }
      const paint = () => {
        for (const row of report.failed) {
          markRecordRow(row.element, `${row.score ?? "未评分"} 分 · 需 ≥${threshold}`);
        }
      };
      paint();
      this._log(
        `录音评分未达标：${describeFailedRows(report.failed)}（通过线 ${threshold} 分）；${report.summary}`,
        "warning"
      );
      const rounds = Math.max(0, Math.min(10, Number(this.config.record_gate_rounds ?? 3)));
      for (let round = 1; round <= rounds; round += 1) {
        if (this._stop(signal)) return { ok: false, reason: "已停止" };
        showRecordGateNotice(doc, {
          threshold,
          failed: report.failed,
          phase: "retry",
          round,
          rounds
        });
        const targets = this._recordQuestionsOfFailed(recordQuestions, report.failed);
        if (!targets.length) {
          this._log("未定位到未达标条目所属的题目，转为等待人工重录", "warning");
          break;
        }
        this._log(
          `第 ${round}/${rounds} 轮重录：${describeFailedRows(report.failed)}（仅重录这些题）`,
          "warning"
        );
        for (const question of targets) {
          if (this._stop(signal)) return { ok: false, reason: "已停止" };
          const outcome = await this._solveSpeaking(question, signal);
          if (outcome === "skipped_record" || outcome === "skipped_no_ai") break;
        }
        report = recordGateReport(root, threshold, this._win);
        if (report.allPassed) break;
        paint();
        this._log(`重录后仍未达标：${describeFailedRows(report.failed)}`, "warning");
      }
      if (report.allPassed) {
        clearRecordMarks(root);
        clearRecordGateNotice(doc);
        this._log(`录音评分已全部达标（${report.summary}）`, "success");
        return { ok: true };
      }
      const waitMs = Math.max(5e3, Math.min(6e5, Number(this.config.record_gate_wait_ms ?? 9e4)));
      this._log(
        `自动重录未达标，请手动重录高亮条目；${Math.round(waitMs / 1e3)} 秒内持续复检，全部达标即放行`,
        "warning"
      );
      const deadline = this.now() + waitMs;
      const maxPolls = Math.max(1, Math.ceil(waitMs / 1500) + 1);
      for (let poll = 0; poll < maxPolls && this.now() < deadline; poll += 1) {
        if (this._stop(signal)) return { ok: false, reason: "已停止" };
        if (recordGateSkipped(doc)) break;
        showRecordGateNotice(doc, { threshold, failed: report.failed, phase: "manual" });
        await this._sleepWith(signal)(1500);
        report = recordGateReport(root, threshold, this._win);
        if (report.allPassed) break;
        paint();
      }
      if (report.allPassed) {
        resetRecordGateSkip(doc);
        clearRecordMarks(root);
        clearRecordGateNotice(doc);
        this._log(`录音评分复检通过（${report.summary}）`, "success");
        return { ok: true };
      }
      if (recordGateSkipped(doc)) {
        this._log("已按用户选择跳过本次录音评分检测，继续提交", "warning");
        clearRecordGateNotice(doc);
        return { ok: true };
      }
      showRecordGateNotice(doc, { threshold, failed: report.failed, phase: "blocked" });
      this._log(
        `录音评分仍未达标（${describeFailedRows(report.failed)}），已阻止提交；请重录后重新运行本任务`,
        "error"
      );
      return {
        ok: false,
        reason: `录音评分未达标：${describeFailedRows(report.failed)}（需 ≥${threshold} 分）`
      };
    }
    _questionNeedsAi(question) {
      const name = questionTypeName(question);
      if (name === "SELF_CHECK" || name === "CHECKLIST" || name === "VOCABULARY_FLASHCARD") {
        return false;
      }
      if (RECORD_TYPES.has(name)) return false;
      return true;
    }
    /** 当前页面是否处于 Review & check 阶段（延时读取避免循环依赖）。 */
    _inReviewStage(doc) {
      try {
        return detectReviewStage(doc);
      } catch {
        return false;
      }
    }
    /**
     * 自动化规则④：Review & check 逐项检查 → 按异常类型返回对应步骤修正 → 重新检查。
     * @returns 是否最终通过复核
     */
    async _reviewAndCorrect(doc, win, questions, answers, fillTextQuestions, options, submitted = false, signal) {
      if (submitted) {
        const report = checkReviewItems(doc, questions.length, { submitted: true });
        this._log(
          `Review & check：答卷已提交，跳过重填复核（页面错误标记 ${report.wrongMarkers} 处）${report.wrongMarkers > 0 ? "，如需提高得分可手动重做" : ""}`,
          report.wrongMarkers > 0 ? "warning" : "success"
        );
        return true;
      }
      const maxRounds = Math.min(10, Math.max(1, this.config.review_check_max_rounds || 1));
      let lastSignature = "";
      for (let round = 1; round <= maxRounds; round += 1) {
        if (this._stop(signal)) return false;
        const report = checkReviewItems(doc, questions.length);
        if (!report.inReview) {
          this._log("Review & check：当前页面已离开复核阶段，视为通过");
          return true;
        }
        if (!report.issues.length) {
          this._log(`Review & check 复核通过：${report.questionCount} 题`, "success");
          return true;
        }
        const steps = new Set(report.issues.map((issue) => issueToStep(issue)));
        const signature = report.issues.map((issue) => `${issue.kind}#${issue.index}`).sort().join("|");
        this._log(
          `Review & check 第 ${round}/${maxRounds} 轮发现 ${report.issues.length} 项异常：` + report.issues.map((issue) => `${issue.kind}#${issue.index} ${issue.detail}`).join("；"),
          "warning"
        );
        if (steps.has("parse")) {
          this._log("Review & check：题目结构异常，需返回解析步骤；保留未完成");
          return false;
        }
        if (signature === lastSignature) {
          this._log("Review & check：修正后异常项无变化，停止重试", "warning");
          return false;
        }
        lastSignature = signature;
        if (steps.has("fill")) {
          const filled = await fillTextQuestions();
          if (filled === null || filled < questions.length) {
            this._log("Review & check：重填答案失败", "error");
            return false;
          }
        }
        if (steps.has("submit")) {
          const button = findVisibleSubmitButton(doc);
          if (!button) {
            this._log("Review & check：重新提交未找到提交按钮", "error");
            return false;
          }
          safeClick(button, win);
          const completed = await waitForSubmitComplete({
            doc,
            win,
            signal,
            timeoutMs: options.submitTimeoutMs ?? 18e3,
            logger: (message) => this._log(message),
            submitFn: () => {
              const target = findVisibleSubmitButton(doc);
              if (!target) return false;
              return safeClick(target, win);
            },
            sleepFn: this._sleepWith(signal),
            nowFn: this.now,
            pollMs: 50
          });
          if (!completed) {
            this._log("Review & check：重新提交未被确认", "error");
            return false;
          }
        }
        await this.sleepFn(600);
      }
      this._log(`Review & check 复核超过 ${maxRounds} 轮仍未通过`, "error");
      return false;
    }
    /**
     * 自动化规则②：开放性试题（无唯一客观答案）判定。
     * 主观讨论、自由文本、简答/填空、口语文本属于开放题；选择题/判断/配对等不算。
     */
    _isOpenQuestion(question) {
      const name = questionTypeName(question);
      const openTypes = /* @__PURE__ */ new Set([
        "TEXT",
        "MY_VOICE_TEXT",
        "DISCUSSION_BOARD",
        "FILL_IN",
        "LISTENING_FILL_IN",
        "BANKED_CLOZE"
      ]);
      if (openTypes.has(name)) return true;
      return !question.options?.length && questionAnswerCount(question) > 0;
    }
    /**
     * 从「可用答案池」随机挑一个答案。池来源按顺序：
     * 1) 官方答案接口 flat 中的非空项；2) 题目选项文本；3) 当前页面已收集的词库文本。
     * 没有任何候选时返回空串，调用方保持原有「无答案」处理。
     */
    _randomAvailableAnswer(question, official) {
      const pool = [];
      if (official?.active && !official.abandoned && typeof official.peekAligned === "function") {
        const aligned = official.peekAligned(1, 64);
        for (const group of aligned?.[1] ?? []) {
          for (const item of group) {
            const text = String(item ?? "").trim();
            if (text) pool.push(text);
          }
        }
      }
      for (const option of question.options ?? []) {
        const text = String(option?.text ?? "").trim();
        if (text) pool.push(text);
      }
      for (const [english] of this.vocabStore.rows) {
        const text = String(english ?? "").trim();
        if (text) pool.push(text);
      }
      if (!pool.length) return "";
      const index = Math.floor(Math.random() * pool.length) % pool.length;
      return pool[index];
    }
    /** 纯自提交录音页：vocab / role_play / ORAL_ALOUD，逐条上传评分，无需点「提交」。 */
    _isSelfSubmittingRecordPage(textQuestions, recordQuestions) {
      if (textQuestions.length || !recordQuestions.length) return false;
      return recordQuestions.every((question) => {
        const name = questionTypeName(question);
        if (!RECORD_TYPES.has(name)) return false;
        if (name === "ORAL_ALOUD") return true;
        return (question.record_items ?? []).some(
          (item) => item.vocab === true || item.role_play === true
        );
      });
    }
    _populateVocabulary(doc) {
      let added = 0;
      for (const [english, chinese] of extractVocabPairsFromPage(doc)) {
        if (this.vocabStore.add(english, chinese)) added += 1;
      }
      if (added) this.vocabStore.saveToStorage();
    }
    _addPageContext(doc) {
      const passage = extractReadingPassages(doc);
      if (passage) this.aiClient?.addPassageIfNew?.(passage);
    }
    _aiEnabled() {
      if (this.aiClient) return this.aiClient.enabled !== false;
      return isAiConfigured(this.config);
    }
    async _prepareProvider(doc, url, extraCandidates, openId) {
      const provider = this.answerProvider;
      if (!provider || provider.enabled === false) return null;
      if (this._providerPrepared) return provider.active ? provider : null;
      this._providerPrepared = true;
      const current = String(url ?? "") || this._documentHref(doc);
      const candidates = this._answerCandidates(doc, current, extraCandidates);
      this._applyProviderOpenId(provider, openId);
      if (typeof provider.prepare !== "function") {
        return provider.active ? provider : null;
      }
      try {
        const ok = await provider.prepare(current, null, candidates);
        if (ok) {
          this._log(
            `官方答案接口已就绪：${provider.instance ?? ""}/${provider.node ?? ""}（${provider.itemCount ?? 0} 个大题）`,
            "success"
          );
        } else {
          const reason = String(provider.reason ?? "").trim() || "未知原因";
          this._log(`官方答案接口未命中：${reason}`, "warning");
          if (this.config.debug_mode) {
            this._log(
              `官方答案候选地址（已脱敏）：${candidates.map(maskUrlForLog).join(" | ") || "(空)"}`,
              "debug"
            );
          }
        }
      } catch (error) {
        this._log(`官方答案接口异常：${error instanceof Error ? error.message : String(error)}`, "warning");
        return null;
      }
      return provider.active ? provider : null;
    }
    _documentHref(doc) {
      try {
        return String(doc.defaultView?.location?.href ?? "");
      } catch {
        return "";
      }
    }
    /**
     * 官方答案候选地址（去重保序）：请求 URL → 外部候选 → 当前文档 → 内容 iframe src → referrer。
     */
    _answerCandidates(doc, current, extraCandidates) {
      const out = [];
      const push = (value) => {
        const text = typeof value === "string" ? value.trim() : "";
        if (text && !out.includes(text)) out.push(text);
      };
      push(current);
      for (const candidate of extraCandidates ?? []) push(candidate);
      push(this._documentHref(doc));
      try {
        push(findPublishIframe(doc)?.getAttribute("src") ?? "");
      } catch {
      }
      try {
        push(doc.referrer);
      } catch {
      }
      return out;
    }
    /** 把父端下发的 openId（否则当前 window 的 live token）传给 provider。 */
    _applyProviderOpenId(provider, openId) {
      let resolved = isValidOpenId(openId) ? String(openId).trim() : "";
      if (!resolved) {
        try {
          resolved = openIdFromToken(readLiveToken(this._win)) ?? "";
        } catch {
          resolved = "";
        }
      }
      if (!resolved) return "";
      if (typeof provider.setOpenId === "function") {
        provider.setOpenId(resolved);
      } else if (!isValidOpenId(provider.openId)) {
        provider.openId = resolved;
      }
      return resolved;
    }
    _officialCoverage(questions) {
      if (!questions.length) return false;
      for (const question of questions) {
        const name = questionTypeName(question);
        if (SKIP_ANSWER_API_TYPES.has(name)) return false;
        if (RECORD_TYPES.has(name)) return false;
        if (!ANSWER_API_ITEM_KINDS.has(name === "PARAGRAPH_MATCH" ? "matching" : name.toLowerCase())) {
          if (![
            "SINGLE_CHOICE",
            "MULTIPLE_CHOICE",
            "LISTENING_CHOICE",
            "VIDEO_CHOICE",
            "VOCABULARY_TEST",
            "TRUE_FALSE",
            "SORTING",
            "LINK_MATCH",
            "MATCHING",
            "PARAGRAPH_MATCH",
            "FILL_IN",
            "BANKED_CLOZE",
            "LISTENING_FILL_IN",
            "DROPDOWN_SELECT",
            "TEXT"
          ].includes(name)) {
            return false;
          }
        }
      }
      return true;
    }
    _questionAnswerCount(question) {
      return Math.max(1, questionAnswerCount(question) || 1);
    }
    /** C-29：本任务已积累的材料/音频转写份数（低分重做时禁用预取材料）。 */
    _materialCount(retryHint = "") {
      if (retryHint) return 0;
      const passages = this.aiClient?.accumulatedPassages?.size;
      if (typeof passages === "number" && Number.isFinite(passages)) return passages;
      return this.aiClient?.materialMessages?.length ?? 0;
    }
    _parseQuestionAnswer(question, answer) {
      const name = questionTypeName(question);
      if (["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "SORTING"].includes(name)) {
        return extractAnswerByNumber(answer, question.number) || extractSingleAnswer(answer, question.number) || String(answer ?? "").trim();
      }
      if (["MATCHING", "PARAGRAPH_MATCH", "LINK_MATCH"].includes(name)) {
        if (this._questionAnswerCount(question) <= 1) {
          return extractAnswerByNumber(answer, question.number) || extractSingleAnswer(answer, question.number) || String(answer ?? "").trim();
        }
        return String(answer ?? "").trim();
      }
      if (name === "TEXT" || name === "MY_VOICE_TEXT") {
        const numbered = extractAnswerByNumber(answer, question.number);
        if (numbered) return numbered;
        const single = extractSingleAnswer(answer, question.number);
        return single || String(answer ?? "").trim();
      }
      const count = this._questionAnswerCount(question);
      if (count <= 1) {
        return extractSingleAnswer(answer, question.number) || extractAnswerByNumber(answer, question.number) || String(answer ?? "").trim();
      }
      if (["FILL_IN", "BANKED_CLOZE", "LISTENING_FILL_IN", "DROPDOWN_SELECT"].includes(name)) {
        const direct = parseBankedAnswer(answer, count).map((value) => String(value ?? "").trim());
        if (direct.length === count && direct.every(Boolean)) return String(answer ?? "").trim();
      }
      return extractAnswerByNumber(answer, question.number) || String(answer ?? "").trim();
    }
    async _askV2Questions(questions, doc, options, signal) {
      if (!this._aiEnabled()) return null;
      const directions = extractDirectionsFromPage(doc);
      const retryHint = this._retryHintFor(options);
      const answers = questions.map(() => "");
      const chunked = questions.filter((question) => {
        const name = questionTypeName(question);
        return (name === "FILL_IN" || name === "BANKED_CLOZE" || name === "LISTENING_FILL_IN") && this._questionAnswerCount(question) > 8 && !isExpressionBankQuestion(question);
      });
      const batch = questions.filter((question) => !chunked.includes(question));
      if (batch.length) {
        if (this._stop(signal)) return null;
        const prompt = this._withRetryHint(
          this.promptBuilder.build(batch, directions, {
            // C-29：低分重做时禁用预取材料，避免旧答案污染重做；否则显示「共有 N 份材料」。
            materialCount: this._materialCount(retryHint)
          }),
          retryHint
        );
        const answer = await this.aiClient?.ask(prompt, {
          stopRequested: () => this._stop(signal)
        });
        if (!answer) return null;
        this._assignBatchAnswers(batch, answer, answers, questions);
      }
      for (const question of chunked) {
        if (this._stop(signal)) return null;
        const index = questions.indexOf(question);
        answers[index] = await this._chunkedFillAnswer(question, directions, retryHint) ?? "";
      }
      const failures = questions.map((question, index) => ({ question, index })).filter(({ index }) => !String(answers[index] ?? "").trim());
      if (failures.length && this._aiEnabled()) {
        const repaired = await this._repairQuestions(
          failures.map(({ question }) => question),
          answers,
          failures.map(({ index }) => index),
          directions,
          retryHint
        );
        for (const [index, answer] of repaired) {
          if (answer) answers[index] = answer;
        }
      }
      return answers;
    }
    _assignBatchAnswers(batch, answer, answers, allQuestions) {
      const fillLike = batch.filter(
        (question) => ["FILL_IN", "BANKED_CLOZE", "LISTENING_FILL_IN", "DROPDOWN_SELECT"].includes(
          questionTypeName(question)
        )
      );
      if (fillLike.length > 1) {
        const counts = fillLike.map((question) => this._questionAnswerCount(question));
        const total = counts.reduce((sum, count) => sum + count, 0);
        const map = parseNumberedMap(answer);
        const global = [];
        for (let index = 1; index <= total; index += 1) {
          global.push(String(map.get(index) ?? "").trim());
        }
        if (global.every(Boolean)) {
          let offset = 0;
          for (const question of fillLike) {
            const count = this._questionAnswerCount(question);
            const local = global.slice(offset, offset + count);
            offset += count;
            answers[allQuestions.indexOf(question)] = local.map((value, index) => `${index + 1}.${value}`).join(" ");
          }
          for (const question of batch) {
            if (fillLike.includes(question)) continue;
            answers[allQuestions.indexOf(question)] = this._parseQuestionAnswer(question, answer);
          }
          return;
        }
      }
      batch.forEach((question) => {
        answers[allQuestions.indexOf(question)] = this._parseQuestionAnswer(question, answer);
      });
    }
    async _repairQuestions(questions, previous, indices, directions, retryHint = "") {
      if (!questions.length || !this.aiClient) return [];
      const prompt = [
        "【修正要求】以下题目上一次作答为空或格式不正确，请重新作答。",
        "选项/匹配题只输出字母（如 1.B），填空题每空一个答案，文本题给完整段落。",
        directions ? `【题目指示】${directions}` : "",
        ...questions.map((question, position) => {
          const index = indices[position] ?? 0;
          return [
            `${question.number}. ${question.text}`,
            ...(question.options ?? []).map((option) => `${option.letter}. ${option.text}`),
            `上一次答案：${String(previous[index] ?? "").slice(0, 200)}`
          ].join("\n");
        })
      ].filter(Boolean).join("\n\n");
      const answer = await this.aiClient.ask(this._withRetryHint(prompt, retryHint), {
        retryCount: 2
      });
      if (!answer) return [];
      return questions.map((question, position) => {
        const index = indices[position] ?? 0;
        return [index, this._parseQuestionAnswer(question, answer)];
      });
    }
    /**
     * `_chunked_fill_answer`：按 8 空一批作答；`only once` 方向把已用答案传给下一批，
     * 无答案且跨度 > 2 时二分拆批重试，每批经 `applyToBlankList` 控分。
     */
    async _chunkedFillAnswer(question, directions, retryHint = "") {
      if (!this.aiClient) return null;
      const count = this._questionAnswerCount(question);
      if (!count) return null;
      const onlyOnce = /only\s+once|once\s+only/i.test(directions);
      const hints = (question.banked_blanks ?? []).map((blank) => String(blank.hint ?? ""));
      const bankedOptions = (question.banked_options ?? []).map((option) => String(option));
      const values = [];
      for (let start = 1; start <= count; start += 8) {
        const end = Math.min(count, start + 7);
        const chunk = await this._fillChunkRange(
          question,
          directions,
          start,
          end,
          onlyOnce ? values.filter(Boolean) : [],
          retryHint,
          onlyOnce
        );
        if (!chunk) return null;
        const [adjusted] = this.accuracy.applyToBlankList(chunk, {
          hints: hints.slice(start - 1, end),
          bankedOptions,
          enforceSubmitFloor: false
        });
        values.push(...adjusted);
      }
      return values.map((value, index) => `${index + 1}.${value}`).join(" ");
    }
    async _fillChunkRange(question, directions, start, end, usedAnswers, retryHint, shareUsed) {
      if (!this.aiClient) return null;
      const base = this.promptBuilder.build([question], directions);
      const lines = [
        base,
        `
【本批要求】本批只包含第 ${start}-${end} 空，请按整组空号作答，格式：${Array.from(
          { length: end - start + 1 },
          (_, index) => `${start + index}.答案`
        ).join(" ")}`
      ];
      if (usedAnswers.length) {
        lines.push(`【已使用答案】${usedAnswers.join(", ")}（这些答案只能使用一次，不要重复）`);
      }
      const answer = await this.aiClient.ask(this._withRetryHint(lines.join("\n"), retryHint), {
        retryCount: 1
      });
      if (!answer) return null;
      const map = parseNumberedMap(answer);
      const values = [];
      let missing = false;
      for (let index = start; index <= end; index += 1) {
        const value = String(map.get(index) ?? "").trim();
        if (!value) missing = true;
        values.push(value);
      }
      if (!missing) return values;
      const span = end - start + 1;
      if (span <= 2) return null;
      const middle = start + Math.floor(span / 2) - 1;
      this._log(`填空分批第 ${start}-${end} 空未完整返回，拆分为 ${start}-${middle} / ${middle + 1}-${end} 重试`, "warning");
      const left = await this._fillChunkRange(
        question,
        directions,
        start,
        middle,
        usedAnswers,
        retryHint,
        shareUsed
      );
      const right = await this._fillChunkRange(
        question,
        directions,
        middle + 1,
        end,
        shareUsed ? [...usedAnswers, ...left ?? []].filter(Boolean) : usedAnswers,
        retryHint,
        shareUsed
      );
      if (!left || !right) return null;
      return [...left, ...right];
    }
    // ----------------------------------------------------------------------- //
    // v3
    // ----------------------------------------------------------------------- //
    _scopeFor(doc, options) {
      if (options.scope) return options.scope;
      try {
        if (options.scopeAnchor) return PublishTaskScope.capture(doc, options.scopeAnchor);
        return PublishTaskScope.captureVisible(doc);
      } catch (error) {
        this._log(
          `无法捕获 v3 任务范围：${error instanceof Error ? error.message : String(error)}`,
          "error"
        );
        return null;
      }
    }
    async _revealGroup(element) {
      const reveal = this.v3Executor.revealGroup;
      if (typeof reveal !== "function") return;
      try {
        await reveal.call(this.v3Executor, element);
      } catch {
      }
    }
    /**
     * `_publish_play_task_media`：播放任务内 `insert-video` / `insert-audio` 媒体，
     * 跳过已提交题组，等到 `ended === true` 才算完成；任一媒体失败返回 `null`。
     */
    async _playTaskMedia(doc, scope, signal, options = {}) {
      const media = [...doc.querySelectorAll(MEDIA_ELEMENT_SELECTOR)];
      let played = 0;
      for (const element of media) {
        if (this._stop(signal)) return null;
        if (this._playedMediaElements.has(element)) continue;
        const group = element.closest("[data-ipublish-question-group-type]");
        if (group) {
          const key = this.v3Parser.groupKey(group);
          if (this._processedGroups.has(key) || this.v3Parser.groupSubmitted(group) || scope && (scope.select(doc, [{ element: group }]) ?? []).length === 0) {
            continue;
          }
        }
        if (!await this._playMediaElement(element, signal, options)) return null;
        this._playedMediaElements.add(element);
        played += 1;
      }
      return played;
    }
    /** 单个任务媒体元素：play → 轮询 ended → pause。 */
    async _playMediaElement(element, signal, options = {}) {
      const pollMs = Math.max(20, Math.trunc(options.mediaPollMs ?? 500));
      try {
        element.scrollIntoView?.({ block: "center" });
      } catch {
      }
      try {
        element.muted = true;
        element.playbackRate = Number(this.config.video_playback_rate) || 2;
        const playing = element.play();
        if (playing && typeof playing.then === "function") {
          playing.catch(() => {
            this._log("   任务媒体播放启动被拒，进入停滞重试", "warning");
          });
        }
      } catch {
        this._log("   任务媒体播放启动被拒，进入停滞重试", "warning");
      }
      const duration = Number(element.duration);
      const timeout = Math.max(
        1e3,
        options.mediaTimeoutMs ?? (Number.isFinite(duration) && duration > 0 ? duration * 1e3 + 6e4 : 6e4)
      );
      const start = this.now();
      let attempts = 0;
      let finished = false;
      for (; ; ) {
        attempts += 1;
        if (this._stop(signal)) return false;
        if (element.error) {
          this._log("   任务媒体播放出错，停止当前任务", "error");
          return false;
        }
        if (element.ended === true) {
          finished = true;
          break;
        }
        if (attempts > 1e5 || this.now() - start >= timeout || attempts * pollMs > timeout + pollMs) {
          break;
        }
        try {
          await this.sleepFn(pollMs);
        } catch {
          return false;
        }
      }
      try {
        element.pause();
      } catch {
      }
      if (!finished) {
        this._log("   任务音视频未播完，停止当前任务", "error");
        return false;
      }
      return true;
    }
    /** 题组内（含任务级）的 `insert-audio` / `insert-video` 包装元素。 */
    _groupMediaWrappers(groupEl) {
      const wrappers = [
        ...groupEl.querySelectorAll(
          '[data-lexical-node-type="insert-audio"], [data-lexical-node-type="insert-video"]'
        )
      ];
      const seen = new Set(wrappers);
      for (const wrapper of groupEl.ownerDocument.querySelectorAll(
        '[data-lexical-node-type="insert-audio"], [data-lexical-node-type="insert-video"]'
      )) {
        if (seen.has(wrapper)) continue;
        if (wrapper.closest("[data-ipublish-question-group-type]")) continue;
        wrappers.push(wrapper);
      }
      return wrappers;
    }
    /** 媒体地址（视频优先 `[data-video-url]`，音频优先 `audio[src]`）。 */
    _mediaSrc(wrapper, isVideo) {
      const explicitAttr = isVideo ? "data-video-url" : "data-audio-url";
      const explicit = attrOf(wrapper, explicitAttr) || attrOf(wrapper.querySelector(`[${explicitAttr}]`), explicitAttr);
      const media = wrapper.querySelector(isVideo ? "video" : "audio");
      const direct = attrOf(media, "src");
      const source = attrOf(media?.querySelector("source"), "src");
      const candidates = isVideo ? [explicit, direct, source] : [direct, source, explicit];
      return candidates.find((value) => Boolean(value)) ?? "";
    }
    /**
     * C-01：`_publish_prepare_media` 移植 —— 播放题组内的音视频并转写注入 AI 上下文。
     * 返回 `null` 表示成功，否则返回失败原因（调用方据此保留未完成）。
     */
    async _prepareGroupMedia(groupEl, options = {}) {
      const signal = options.signal;
      for (const wrapper of this._groupMediaWrappers(groupEl)) {
        if (this._stop(signal)) return "已停止";
        const isVideo = attrOf(wrapper, "data-lexical-node-type") === "insert-video";
        const media = wrapper.querySelector(
          isVideo ? "video" : "audio"
        );
        if (!media) {
          this._log("   音视频播放器未加载，不提交", "error");
          return "音视频播放器未加载";
        }
        if (!this._playedMediaElements.has(media)) {
          const played = await this._playMediaElement(media, signal, {
            mediaTimeoutMs: options.mediaTimeoutMs,
            mediaPollMs: options.mediaPollMs
          });
          if (!played) return "音视频播放失败";
          this._playedMediaElements.add(media);
        }
        if (options.skipTranscription) continue;
        const url = this._mediaSrc(wrapper, isVideo);
        if (!url) {
          this._log("   未找到可下载的音视频材料，不提交", "error");
          return "未找到可下载的音视频材料";
        }
        const cleanUrl = url.split("#")[0];
        if (!cleanUrl || this._transcribedMediaUrls.has(cleanUrl)) continue;
        const transcriber = this.transcriber;
        if (!transcriber || transcriber.enabled === false || typeof transcriber.transcribe !== "function") {
          this._log("   未配置音视频转写，跳过材料转写", "warning");
          continue;
        }
        const transcript = await transcriber.transcribe(cleanUrl, "en");
        if (!String(transcript ?? "").trim() || this._stop(signal)) {
          this._log("   音视频转写失败，不提交", "error");
          return "音视频转写失败";
        }
        this._transcribedMediaUrls.add(cleanUrl);
        const text = String(transcript).trim();
        if (isVideo) this.aiClient?.addVideoTranscriptIfNew?.(text);
        else this.aiClient?.addAudioTranscriptIfNew?.(text);
      }
      return null;
    }
    /**
     * C-09：下拉候选按空位全局偏移分配（一个小题有多个空时不会错位）。
     * 优先用小题自身范围的抓取结果，不足时回退到组级 `peeked[offset + i]`。
     */
    async _peekDropdownInto(questions, groupEl) {
      const peek = this.v3Executor.peekDropdownOptions;
      if (!peek) return;
      const peeked = await peek.call(this.v3Executor, groupEl);
      let offset = 0;
      for (const question of questions) {
        const blanks = question.banked_blanks ?? [];
        const count = Math.max(blanks.length, this._questionAnswerCount(question) || 1);
        const element = question.element;
        let scoped = [];
        if (element && element !== groupEl) {
          try {
            scoped = await peek.call(this.v3Executor, element);
          } catch {
            scoped = [];
          }
        }
        const collected = [];
        for (let index = 0; index < count; index += 1) {
          const options = scoped[index]?.length ? scoped[index] : peeked[offset + index] ?? [];
          if (blanks[index] && options.length) blanks[index].options = [...options];
          for (const option of options) {
            if (!collected.includes(option)) collected.push(option);
          }
        }
        offset += count;
        if (!question.banked_options?.length && collected.length) {
          question.banked_options = collected;
        }
      }
    }
    async solveV3InDocument(options = {}) {
      const doc = resolveDocument(options.doc ?? this._doc, options.win ?? this._win);
      if (!doc) return { outcome: "error", reason: "无法定位当前文档" };
      const signal = options.signal ?? this._signal;
      const retryHint = this._retryHintFor(options);
      this._populateVocabulary(doc);
      const quizLinks = [
        ...doc.querySelectorAll('[data-lexical-node-type="quiz-paper-link"]')
      ];
      const scope = this._scopeFor(doc, options);
      const scopedQuizLinks = scope ? scope.select(doc, quizLinks.map((element) => ({ element }))) ?? [] : [];
      if (options.publishQuiz || !scope && quizLinks.length || scopedQuizLinks.length) {
        const quiz = await this.solvePublishQuizInDocument({
          doc,
          win: options.win,
          scope,
          signal,
          publishQuiz: options.publishQuiz,
          retryHint,
          onCrossOriginQuizFrame: options.onCrossOriginQuizFrame,
          confirmInParent: options.confirmInParent
        });
        if (!quiz) {
          if (this.lastQuizOutcome === "skipped_no_ai") {
            return { outcome: "skipped_no_ai", reason: "单元测试需要 AI" };
          }
          return { outcome: "error", reason: "单元测试未完成" };
        }
        return { outcome: "done", groups: 0 };
      }
      if (!scope) return { outcome: "error", reason: "缺少任务范围" };
      this._processedGroups.clear();
      this._playedMediaElements.clear();
      this._transcribedMediaUrls.clear();
      const groupRenderTimeoutMs = Math.max(
        0,
        options.groupRenderTimeoutMs ?? (isLayoutAvailable(doc.defaultView) ? 3e3 : 0)
      );
      let mediaCompleted = false;
      if (options.playMedia) {
        await options.playMedia();
        mediaCompleted = true;
      } else {
        const played = await this._playTaskMedia(doc, scope, signal, {
          mediaTimeoutMs: options.mediaTimeoutMs,
          mediaPollMs: options.mediaPollMs
        });
        if (played === null) return { outcome: "error", reason: "任务音视频未播完" };
        mediaCompleted = played > 0;
      }
      let groups = this.v3Parser.collectGroups(doc);
      const scoped = scope.select(doc, groups);
      if (scoped === null) return { outcome: "error", reason: "任务范围越界" };
      groups = scoped;
      const passages = this.v3Parser.collectPassages(groups);
      for (const passage of passages) this.aiClient?.addPassageIfNew?.(passage);
      let groupsProcessed = 0;
      let sawRejected = false;
      let skippedGroups = 0;
      let recordSkippedGroups = 0;
      let unparsedGroups = 0;
      let idleReveals = 0;
      const maxGroups = Math.max(1, Math.min(80, options.maxGroups ?? 80));
      while (groupsProcessed < maxGroups && idleReveals < 25) {
        if (this._stop(signal)) return { outcome: "error", reason: "已停止" };
        const currentGroups = this.v3Parser.collectGroups(doc);
        const selected = scope.select(doc, currentGroups);
        if (selected === null) return { outcome: "error", reason: "任务范围越界" };
        let answerIndex = -1;
        let pending = 0;
        let madeProgress = false;
        for (const group of selected) {
          const declaredKind = GROUP_KINDS[group.type];
          if (declaredKind && ANSWER_API_ITEM_KINDS.has(declaredKind)) answerIndex += 1;
          if (group.kind === "skip") continue;
          const key = this.v3Parser.groupKey(group.element, group.type);
          if (this._processedGroups.has(key) || this.v3Parser.groupSubmitted(group.element)) {
            this._processedGroups.add(key);
            continue;
          }
          if (group.kind === "upload") {
            this._log(`需要手动上传附件的题目组：${group.type}`, "warning");
            skippedGroups += 1;
            this._processedGroups.add(key);
            continue;
          }
          if (group.kind === "ai_oral") {
            this._log("AI 口语对话需要在平台内完成", "warning");
            skippedGroups += 1;
            this._processedGroups.add(key);
            continue;
          }
          if (group.kind === "record" && shouldSkipPublishGroupFast(group.type, this.config.skip_record_mode) === true) {
            this._log("命中 skip_record_mode，跳过录音题组", "warning");
            recordSkippedGroups += 1;
            this._processedGroups.add(key);
            continue;
          }
          if (group.kind === "unknown") {
            this._log(`暂不支持自动作答的题型：${group.type}`, "warning");
            skippedGroups += 1;
            this._processedGroups.add(key);
            continue;
          }
          pending += 1;
          await this._revealGroup(group.element);
          let questions = this.v3Parser.parseGroup(group);
          if (!questions.length && !String(group.element.textContent ?? "").trim() && groupRenderTimeoutMs > 0) {
            const renderStart = this.now();
            while (!this._stop(signal) && this.now() - renderStart < groupRenderTimeoutMs) {
              await this.sleepFn(50);
              const relocated = this.v3Parser.collectGroups(doc).find(
                (candidate) => this.v3Parser.groupKey(candidate.element, candidate.type) === key
              );
              if (relocated) group.element = relocated.element;
              if (!String(group.element.textContent ?? "").trim()) continue;
              questions = this.v3Parser.parseGroup(group);
              if (questions.length) break;
            }
          }
          if (!questions.length) {
            this._log(`题组没有解析出题目：${group.type}`, "warning");
            unparsedGroups += 1;
            this._processedGroups.add(key);
            continue;
          }
          if (group.kind !== "link_match") {
            const nodes = group.element.querySelectorAll("[data-question-id]");
            if (nodes.length && questions.length !== nodes.length) {
              this._log(
                `小题数不符：${group.type}（${questions.length}/${nodes.length}），不提交`,
                "error"
              );
              return {
                outcome: "error",
                reason: "小题数不符",
                groups: groupsProcessed,
                rejected: sawRejected
              };
            }
          }
          if (group.kind === "record" && questions.every(
            (question) => shouldSkipRecordQuestion(question, this.config.skip_record_mode)
          )) {
            this._log("命中 skip_record_mode，跳过录音题组", "warning");
            recordSkippedGroups += 1;
            this._processedGroups.add(key);
            continue;
          }
          const direction = this.v3Parser.groupDirection(group.element);
          if (group.kind === "link_match") {
            const ready = await this.v3Parser.waitLinkNodes(
              group.element,
              options.linkNodeTimeoutMs ?? 12e3,
              options.linkNodePollMs ?? 300,
              signal
            );
            if (!ready) this._log("连线题节点文本未在超时内全部渲染，保留空节点占位继续", "warning");
          }
          if (group.kind === "dropdown") {
            await this._peekDropdownInto(questions, group.element);
          }
          let answers = [];
          let exactOfficialMode = false;
          const provider = group.kind === "record" ? null : await this._prepareProvider(doc, void 0, options.urlCandidates, options.openId);
          if (provider && !provider.abandoned) {
            const aligned = answerApiAlign(provider, questions, answerIndex);
            if (aligned) {
              const [index, converted] = aligned;
              answers = converted;
              exactOfficialMode = true;
              provider.consume?.(index);
            } else {
              provider.markFallback?.();
            }
          }
          if (!answers.length && group.kind === "record") {
            const mediaError = await this._prepareGroupMedia(group.element, {
              skipTranscription: false,
              signal,
              mediaTimeoutMs: options.mediaTimeoutMs,
              mediaPollMs: options.mediaPollMs
            });
            if (mediaError) {
              return { outcome: "error", reason: mediaError, rejected: sawRejected };
            }
            const vocabNoRecord = group.type === "vocabulary_group" && this.config.vocab_record_enabled === false;
            const needsScript = !vocabNoRecord && questions.some((question) => question.needs_speech_script === true);
            if (needsScript && !this._aiEnabled()) {
              this._log("主观口语题需要 AI 写稿，但未配置 AI 接口，跳过该任务", "warning");
              return { outcome: "skipped_no_ai", groups: groupsProcessed, rejected: sawRejected };
            }
            answers = [];
            for (const question of questions) {
              if (vocabNoRecord || question.needs_speech_script !== true) {
                answers.push("");
                continue;
              }
              if (this._stop(signal)) return { outcome: "error", reason: "已停止" };
              const prompt = group.type === "oral_sentence_scoop_group" ? this._buildOralScoopPrompt(question, direction) : this.promptBuilder.buildSpeakingScript(question, direction);
              const script = await this.aiClient?.ask(this._withRetryHint(prompt, retryHint), {
                stopRequested: () => this._stop(signal),
                screenshot: question.screenshot
              });
              if (!script || !String(script).trim()) {
                this._log("口语题 AI 未返回可朗读稿件，保留未完成", "error");
                return { outcome: "error", reason: "AI 未返回口语稿", rejected: sawRejected };
              }
              question.speech_script = String(script).trim();
              answers.push(question.speech_script);
            }
          } else if (!answers.length) {
            if (!this._aiEnabled()) {
              this._log("未配置 AI 接口，跳过该任务", "warning");
              return { outcome: "skipped_no_ai", groups: groupsProcessed, rejected: sawRejected };
            }
            const mediaError = await this._prepareGroupMedia(group.element, {
              skipTranscription: options.skipTranscription === true,
              signal,
              mediaTimeoutMs: options.mediaTimeoutMs,
              mediaPollMs: options.mediaPollMs
            });
            if (mediaError) {
              return { outcome: "error", reason: mediaError, rejected: sawRejected };
            }
            const prompt = this._withRetryHint(
              this.promptBuilder.buildGroupPrompt(
                questions,
                direction,
                group.type,
                group.kind,
                { materialCount: this._materialCount(retryHint) }
              ),
              retryHint
            );
            const answer = await this.aiClient?.ask(prompt, {
              stopRequested: () => this._stop(signal)
            });
            if (!answer) return { outcome: "error", reason: "AI 未返回答案", rejected: sawRejected };
            const prepared = preparePublishAnswers(questions, answer);
            answers = prepared.map(([, value]) => value);
          } else if (group.kind !== "record") {
            const mediaError = await this._prepareGroupMedia(group.element, {
              skipTranscription: true,
              signal,
              mediaTimeoutMs: options.mediaTimeoutMs,
              mediaPollMs: options.mediaPollMs
            });
            if (mediaError) {
              return { outcome: "error", reason: mediaError, rejected: sawRejected };
            }
          }
          if (this.accuracy.enabled && answers.length) {
            const applied = this.accuracy.applyToItems(
              questions.map((question, index) => [question, answers[index] ?? ""]),
              { enforceSubmitFloor: true }
            );
            answers = applied[0];
          }
          const ok = await this.v3Executor.executeGroup(group, questions, answers, {
            exactOfficialMode,
            signal
          });
          if (!ok) {
            return { outcome: "error", reason: "题组作答失败", rejected: sawRejected };
          }
          const autoSubmit = options.autoSubmit ?? this.config.auto_submit !== false;
          if (autoSubmit) {
            const dismissed = dismissKnownPopups(doc);
            if (dismissed) this._log("提交前已关闭已知弹窗");
            const relocated = this.v3Parser.collectGroups(doc).find(
              (candidate) => this.v3Parser.groupKey(candidate.element, candidate.type) === key
            );
            if (relocated) group.element = relocated.element;
            const findSubmit = this.v3Executor.findSubmitButton;
            const waitGraded = this.v3Executor.submitAndWaitGraded;
            const button = findSubmit ? findSubmit.call(this.v3Executor, group.element) : null;
            if (!button) {
              this._log("未找到题组提交按钮", "error");
              return {
                outcome: "error",
                reason: "未找到提交按钮",
                groups: groupsProcessed,
                rejected: sawRejected
              };
            }
            if (waitGraded) {
              const status = await waitGraded.call(
                this.v3Executor,
                group.element,
                doc,
                {
                  signal,
                  resolver: () => {
                    const refreshed = this.v3Parser.collectGroups(doc);
                    return refreshed.find(
                      (candidate) => this.v3Parser.groupKey(candidate.element, candidate.type) === key
                    )?.element ?? null;
                  }
                }
              );
              if (status === "rejected") {
                sawRejected = true;
                this._processedGroups.add(key);
                continue;
              }
              if (status === "failed") {
                return { outcome: "error", reason: "提交未被确认", rejected: sawRejected };
              }
            }
          }
          this._processedGroups.add(key);
          groupsProcessed += 1;
          madeProgress = true;
        }
        if (pending === 0) {
          const beforeCount = currentGroups.length;
          const last = [...selected].at(-1);
          try {
            last?.element.scrollIntoView({ block: "end" });
          } catch {
          }
          await this.sleepFn(1200);
          const afterGroups = this.v3Parser.collectGroups(doc);
          if (afterGroups.length <= beforeCount) break;
          idleReveals = 0;
          continue;
        }
        if (!madeProgress) break;
        if (groupsProcessed >= maxGroups) break;
      }
      const uncompleted = skippedGroups + unparsedGroups;
      if (sawRejected) {
        return {
          outcome: "rejected",
          groups: groupsProcessed,
          rejected: true,
          reason: uncompleted ? `另有 ${uncompleted} 个题目组未自动完成，保留未完成` : "部分题目组因正确率不足被平台拒绝提交"
        };
      }
      if (recordSkippedGroups > 0 && uncompleted === 0) {
        return {
          outcome: "skipped_record",
          groups: groupsProcessed,
          rejected: false,
          reason: "录音题组已跳过"
        };
      }
      if (groupsProcessed === 0) {
        if (mediaCompleted && uncompleted === 0) return { outcome: "done", groups: 0 };
        return {
          outcome: "error",
          groups: 0,
          reason: "当前任务未找到可处理的题目组" + (uncompleted ? `（另有 ${uncompleted} 个题目组未自动完成）` : "")
        };
      }
      if (uncompleted > 0) {
        return {
          outcome: "error",
          groups: groupsProcessed,
          rejected: false,
          reason: `另有 ${uncompleted} 个题目组未自动完成，保留未完成`
        };
      }
      return { outcome: "done", groups: groupsProcessed };
    }
    // ----------------------------------------------------------------------- //
    // 单元测试
    // ----------------------------------------------------------------------- //
    _quizIframe(doc) {
      return doc.querySelector('iframe[src*="/learner/testing/"]');
    }
    _quizBodyText(doc) {
      if (!doc?.body) return "";
      return String(doc.body.innerText ?? doc.body.textContent ?? "");
    }
    /** 三阶段打开单元测试 iframe：acknowledge → iframe → 题组渲染（15s / 15s / 20s）。 */
    async _openQuizDocument(doc, link, options) {
      if (options.quizDocument) return options.quizDocument;
      const signal = options.signal ?? this._signal;
      const pollMs = Math.max(20, Math.trunc(options.quizPollMs ?? 100));
      const ackTimeout = Math.max(0, options.ackTimeoutMs ?? 15e3);
      const iframeTimeout = Math.max(0, options.iframeTimeoutMs ?? 15e3);
      const groupsTimeout = Math.max(0, options.groupsTimeoutMs ?? 2e4);
      const cover = link.querySelector('[class*="coverContainer"]');
      if (cover) safeClick(cover, this._win);
      const ackStart = this.now();
      const ackAttempts = Math.max(1, Math.ceil(ackTimeout / pollMs) + 1);
      for (let attempt = 0; ; attempt += 1) {
        if (this._stop(signal)) return null;
        const acknowledge = doc.querySelector('[class*="acknowledge_btn__"]');
        const iframe2 = this._quizIframe(doc);
        if (!acknowledge || iframe2) break;
        safeClick(acknowledge, this._win);
        if (attempt >= ackAttempts || this.now() - ackStart >= ackTimeout) break;
        try {
          await this.sleepFn(pollMs);
        } catch {
          return null;
        }
      }
      const iframeStart = this.now();
      const iframeAttempts = Math.max(1, Math.ceil(iframeTimeout / pollMs) + 1);
      let iframe = null;
      for (let attempt = 0; ; attempt += 1) {
        if (this._stop(signal)) return null;
        iframe = this._quizIframe(doc);
        if (iframe) break;
        if (attempt >= iframeAttempts || this.now() - iframeStart >= iframeTimeout) break;
        try {
          await this.sleepFn(pollMs);
        } catch {
          return null;
        }
      }
      if (!iframe) {
        this._log("单元测试 iframe 未在预期时间内出现，保留未完成", "error");
        return null;
      }
      let frameDoc = null;
      try {
        frameDoc = iframe.contentDocument;
      } catch {
        frameDoc = null;
      }
      if (!frameDoc) {
        let frameWin = null;
        try {
          frameWin = iframe.contentWindow;
        } catch {
          frameWin = null;
        }
        if (frameWin && options.onCrossOriginQuizFrame) {
          this._log("单元测试 iframe 跨域，切换到 FrameBridge 通道");
          try {
            const ok = await options.onCrossOriginQuizFrame(frameWin);
            if (ok) {
              this._quizFrameHandled = true;
              return null;
            }
          } catch (error) {
            this._log(
              `跨域单元测试桥接失败：${error instanceof Error ? error.message : String(error)}`,
              "error"
            );
          }
          return null;
        }
        this._log("单元测试 iframe 跨域且未提供桥接通路，保留未完成", "error");
        return null;
      }
      const groupsStart = this.now();
      const groupAttempts = Math.max(1, Math.ceil(groupsTimeout / pollMs) + 1);
      for (let attempt = 0; ; attempt += 1) {
        if (this._stop(signal)) return frameDoc;
        if (frameDoc.querySelector("[data-ipublish-question-group-type]") || /最终得分|再次作答/.test(this._quizBodyText(frameDoc))) {
          return frameDoc;
        }
        if (attempt >= groupAttempts || this.now() - groupsStart >= groupsTimeout) {
          this._log("单元测试题组未在预期时间内渲染，继续按当前内容处理", "warning");
          return frameDoc;
        }
        try {
          await this.sleepFn(pollMs);
        } catch {
          return frameDoc;
        }
      }
    }
    _quizConfirmButton(doc) {
      if (!doc) return null;
      try {
        return [...doc.querySelectorAll('button, span, [role="button"]')].find(
          (element) => /^(?:确\s*定|确定)$/.test(cleanSubmitText(element))
        ) ?? null;
      } catch {
        return null;
      }
    }
    /** 提交后轮询确认弹窗：quizDoc → parent.document → 外壳文档 → 外部回调。 */
    async _confirmQuizSubmit(quizDoc, options) {
      const timeout = Math.max(0, options.confirmTimeoutMs ?? 1e4);
      const pollMs = Math.max(20, Math.trunc(options.quizPollMs ?? 100));
      const maxAttempts = Math.max(1, Math.ceil(timeout / pollMs) + 1);
      const start = this.now();
      let parentDoc = null;
      try {
        parentDoc = quizDoc.defaultView?.parent?.document ?? null;
      } catch {
        parentDoc = null;
      }
      for (let attempt = 0; ; attempt += 1) {
        if (/最终得分/.test(this._quizBodyText(quizDoc))) return true;
        for (const candidate of [quizDoc, parentDoc, this._doc]) {
          const button = this._quizConfirmButton(candidate);
          if (!button) continue;
          safeClick(button, this._win);
          try {
            await this.sleepFn(pollMs);
          } catch {
            return true;
          }
          return true;
        }
        if (options.confirmInParent) {
          try {
            if (await options.confirmInParent()) return true;
          } catch {
          }
        }
        if (attempt >= maxAttempts || this.now() - start >= timeout) return false;
        try {
          await this.sleepFn(pollMs);
        } catch {
          return false;
        }
      }
    }
    _quizGroups(doc, scope) {
      const groups = this.v3Parser.collectGroups(doc);
      if (!scope) return groups;
      return scope.select(doc, groups) ?? [];
    }
    /** 单元测试：预扫描 → 逐组作答 → `答题卡共计 N 题 N/N` 校验 → 提交。 */
    async solvePublishQuizInDocument(options = {}) {
      this.lastQuizOutcome = null;
      this._quizFrameHandled = false;
      this._playedMediaElements.clear();
      this._transcribedMediaUrls.clear();
      const retryHint = this._retryHintFor(options);
      const doc = resolveDocument(options.doc ?? this._doc, options.win ?? this._win);
      if (!doc) {
        this.lastQuizOutcome = "failed";
        return false;
      }
      const signal = options.signal ?? this._signal;
      const links = (() => {
        const all = [...doc.querySelectorAll('[data-lexical-node-type="quiz-paper-link"]')];
        if (!options.scope) return all;
        const scoped = options.scope.select(doc, all.map((element) => ({ element })));
        if (scoped === null) return [];
        return scoped.map((item) => item.element);
      })();
      if (!links.length && !options.publishQuiz) {
        this._log("当前任务没有单元测试链接");
        return false;
      }
      if (links.length > 1) {
        this._log("当前任务包含多个测试，请手动处理", "warning");
        return false;
      }
      if (!this._aiEnabled()) {
        this._log("单元测试需要 AI 作答，但未配置 AI 接口，跳过该任务", "warning");
        this.lastQuizOutcome = "skipped_no_ai";
        return false;
      }
      const directQuizDocument = Boolean(options.quizDocument) || options.publishQuiz && !links.length;
      const quizDoc = directQuizDocument ? options.quizDocument ?? doc : await this._openQuizDocument(doc, links[0], options);
      if (!quizDoc) {
        if (this._quizFrameHandled) {
          this._log("跨域单元测试已由子 iframe 完成", "success");
          this.lastQuizOutcome = "done";
          return true;
        }
        this._log("无法进入单元测试 iframe，保留未完成", "error");
        this.lastQuizOutcome = "failed";
        return false;
      }
      this._populateVocabulary(quizDoc);
      const bodyText = this._quizBodyText(quizDoc);
      if (/最终得分|再次作答/.test(bodyText)) {
        this._log("单元测试已有成绩，保留现状");
        return true;
      }
      const groups = directQuizDocument ? this.v3Parser.collectGroups(quizDoc) : this._quizGroups(quizDoc, options.scope);
      for (const group of groups) {
        if (group.kind === "skip") continue;
        if (!ALLOWED_QUIZ_KINDS.has(group.kind)) {
          this._log(`单元测试暂不支持题型：${group.type}`, "warning");
          return false;
        }
        const questions = this.v3Parser.parseGroup(group);
        if (group.kind !== "link_match") {
          const nodes = group.element.querySelectorAll("[data-question-id]").length;
          if (nodes && questions.length !== nodes) {
            this._log(`小题数不符：${group.type}（${questions.length}/${nodes}）`, "warning");
            return false;
          }
        }
        if (group.kind === "fill") {
          for (const question of questions) {
            const blanks = question.banked_blanks?.length ?? 0;
            const inputs = question.actual_inputs ?? 0;
            if (blanks && inputs && blanks !== inputs) {
              this._log(`空位数不符：${group.type}（${blanks}/${inputs}）`, "warning");
              return false;
            }
          }
        }
        if (this.v3Parser.hasExistingAnswer(group.element, group.kind)) {
          this._log(`单元测试题组已有作答，停止：${group.type}`, "warning");
          return false;
        }
      }
      let activePassages = [];
      const maxGroups = Math.max(1, Math.min(80, options.maxGroups ?? 80));
      let processed = 0;
      for (const group of groups) {
        if (this._stop(signal)) return false;
        if (group.kind === "skip") {
          if (group.type === "translation_group") {
            activePassages = [];
          } else {
            const collected = this.v3Parser.collectPassages([group]);
            if (collected.length) activePassages = collected;
          }
          continue;
        }
        if (!ALLOWED_QUIZ_KINDS.has(group.kind)) return false;
        if (group.type === "translation_group") activePassages = [];
        await this._revealGroup(group.element);
        if (group.kind === "link_match") {
          const ready = await this.v3Parser.waitLinkNodes(
            group.element,
            options.linkNodeTimeoutMs ?? 12e3,
            options.linkNodePollMs ?? 300,
            signal
          );
          if (!ready) this._log("连线题节点文本未在超时内全部渲染，保留空节点占位继续", "warning");
        }
        const questions = this.v3Parser.parseGroup(group);
        if (!questions.length) continue;
        if (processed >= maxGroups) break;
        this.aiClient?.forceReset?.("单元测试题组");
        for (const passage of activePassages) this.aiClient?.addPassageIfNew?.(passage);
        const direction = this.v3Parser.groupDirection(group.element);
        if (group.kind === "dropdown") {
          await this._peekDropdownInto(questions, group.element);
        }
        const mediaError = await this._prepareGroupMedia(group.element, {
          skipTranscription: false,
          signal
        });
        if (mediaError) {
          this._log(mediaError, "error");
          return false;
        }
        const prompt = this._withRetryHint(
          this.promptBuilder.buildGroupPrompt(questions, direction, group.type, group.kind, {
            materialCount: this._materialCount(retryHint)
          }),
          retryHint
        );
        const answer = await this.aiClient?.ask(prompt, {
          stopRequested: () => this._stop(signal)
        });
        if (!answer) return false;
        const prepared = preparePublishAnswers(questions, answer);
        let answers = prepared.map(([, value]) => value);
        if (this.accuracy.enabled) {
          const applied = this.accuracy.applyToItems(
            questions.map((question, index) => [question, answers[index] ?? ""]),
            { enforceSubmitFloor: true }
          );
          answers = applied[0];
        }
        const ok = await this.v3Executor.executeGroup(group, questions, answers, { signal });
        if (!ok) return false;
        processed += 1;
      }
      const cardText = String(quizDoc.body?.innerText ?? quizDoc.body?.textContent ?? "");
      const card = /答题卡共计\s*(\d+)\s*题\s*(\d+)\s*\/\s*(\d+)/.exec(cardText);
      if (!card) {
        this._log("无法确认答题卡完成情况，不提交", "error");
        this.lastQuizOutcome = "failed";
        return false;
      }
      const total = Number(card[1]);
      const done = Number(card[2]);
      const expected = Number(card[3]);
      if (!(total > 0 && total === done && done === expected)) {
        this._log(`答题卡未完成（${done}/${total}），不提交`, "error");
        return false;
      }
      const submitCandidates = [...quizDoc.querySelectorAll('span, button, [role="button"]')].filter(
        (element) => cleanSubmitText(element) === "提交"
      );
      const submit = submitCandidates.at(-1);
      if (!submit) {
        this._log("未找到单元测试提交按钮", "error");
        return false;
      }
      safeClick(submit, this._win);
      const confirmed = await this._confirmQuizSubmit(quizDoc, options);
      if (!confirmed && !/最终得分/.test(this._quizBodyText(quizDoc))) {
        this._log("单元测试提交后未找到确认按钮，保留未完成", "error");
        this.lastQuizOutcome = "failed";
        return false;
      }
      const timeout = Math.max(100, options.quizTimeoutMs ?? 3e4);
      const pollMs = Math.max(20, Math.trunc(options.quizPollMs ?? 100));
      const start = this.now();
      for (; ; ) {
        if (this._stop(signal)) return false;
        const text = this._quizBodyText(quizDoc);
        if (text.includes("最终得分")) {
          this._log("单元测试提交完成", "success");
          this.lastQuizOutcome = "done";
          return true;
        }
        if (this.now() - start >= timeout) {
          this._log("单元测试等待最终得分超时，保留未完成", "error");
          return false;
        }
        await this.sleepFn(pollMs);
      }
    }
    _buildOralScoopPrompt(question, direction = "") {
      const text = String(question.text ?? "").trim().slice(0, 900);
      return [
        "【口语逐句口述】请根据题目中的中文括注/要求，写出一句可以直接朗读的英文。",
        `【题目】${text}`,
        direction ? `【题目指示】${String(direction).trim().slice(0, 400)}` : "",
        "【输出要求】只输出英文句子，不要中文、不要引号、不要序号、不要 markdown。",
        "句子要短、口语化，句首大写，结尾带标点。"
      ].filter(Boolean).join("\n");
    }
  };
  function cleanSubmitText(element) {
    return String(element.textContent ?? "").replace(/\s+/g, "").trim();
  }

  // src/engine/sessionStore.ts
  var SESSION_STORAGE_KEY = "unipus.session.v1";
  var DEFAULT_SESSION_MAX_AGE_MS = 6 * 60 * 60 * 1e3;
  function defaultState() {
    return {
      tasks: [],
      selectedIds: [],
      excludeUngraded: false,
      running: false,
      mode: null,
      directoryUrl: "",
      activeTaskId: "",
      activeTaskRetries: 0,
      activeTaskRetryHint: "",
      completedCount: 0,
      totalCount: 0,
      updatedAt: 0,
      pendingScanUnitOnly: null,
      ownerTabId: "",
      ownerHeartbeat: 0,
      failedIds: []
    };
  }
  function asRecord2(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  }
  function asString2(value, fallback = "") {
    return typeof value === "string" ? value : fallback;
  }
  function asBoolean(value, fallback = false) {
    return typeof value === "boolean" ? value : fallback;
  }
  function asNumber2(value, fallback = 0) {
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
  }
  function normalizeTask(raw, index) {
    const record = asRecord2(raw);
    if (!record) return null;
    const task = { ...record };
    if (!task.id) task.id = `task-${index}`;
    if (!task.section) task.section = "";
    if (!task.status) task.status = "unknown";
    if (task._element === void 0) task._element = null;
    return task;
  }
  function normalizeState(raw) {
    const record = asRecord2(raw);
    if (!record) return defaultState();
    const rawTasks = Array.isArray(record.tasks) ? record.tasks : [];
    const tasks = rawTasks.map((task, index) => normalizeTask(task, index)).filter((task) => task !== null);
    const selectedIds = Array.isArray(record.selectedIds) ? [...new Set(record.selectedIds.filter((id) => typeof id === "string"))] : [];
    const mode = record.mode === "batch" || record.mode === "quick" ? record.mode : null;
    const pending = typeof record.pendingScanUnitOnly === "boolean" ? record.pendingScanUnitOnly : null;
    const failedIds = Array.isArray(record.failedIds) ? [
      ...new Set(
        record.failedIds.filter((id) => typeof id === "string")
      )
    ] : [];
    return {
      tasks,
      selectedIds,
      excludeUngraded: asBoolean(record.excludeUngraded),
      running: asBoolean(record.running),
      mode,
      directoryUrl: asString2(record.directoryUrl),
      activeTaskId: asString2(record.activeTaskId),
      activeTaskRetries: Math.max(0, Math.trunc(asNumber2(record.activeTaskRetries))),
      activeTaskRetryHint: asString2(record.activeTaskRetryHint),
      completedCount: Math.max(0, Math.trunc(asNumber2(record.completedCount))),
      totalCount: Math.max(0, Math.trunc(asNumber2(record.totalCount))),
      updatedAt: Math.max(0, asNumber2(record.updatedAt)),
      pendingScanUnitOnly: pending,
      ownerTabId: asString2(record.ownerTabId),
      ownerHeartbeat: Math.max(0, asNumber2(record.ownerHeartbeat)),
      failedIds
    };
  }
  var SessionStore = class {
    storageKey;
    nowFn;
    _state;
    constructor(options = {}) {
      this.storageKey = options.storageKey ?? SESSION_STORAGE_KEY;
      this.nowFn = options.now ?? (() => Date.now());
      this._state = defaultState();
      if (options.autoLoad !== false) this.load();
    }
    get state() {
      return this._state;
    }
    get snapshot() {
      return this._state;
    }
    get tasks() {
      return this._state.tasks;
    }
    get selectedIds() {
      return this._state.selectedIds;
    }
    get running() {
      return this._state.running;
    }
    get mode() {
      return this._state.mode;
    }
    /** 注入时钟的当前时间（ms）；接力看门狗用它判断 `updatedAt` 是否过期。 */
    get now() {
      return this.nowFn();
    }
    get stateValue() {
      return this._state;
    }
    /**
     * 从 GM 存储读取并做结构校验；损坏 / 缺失时回退到空状态。
     *
     * P0-1：多标签页共用同一份 GM 存储时，盘上数据是唯一真值。这里在重建状态的
     * 同时**复用调用方仍持有的 task 对象引用**（按 id 对齐后原位覆盖字段），既有
     * 调用方看到的仍是最新数据，也避免 `_element` 这类运行时引用被盘上 `null` 抹掉。
     */
    load() {
      const previous = /* @__PURE__ */ new Map();
      for (const task of this._state.tasks) previous.set(String(task.id), task);
      const raw = gmGetValue(this.storageKey, null);
      let parsed = raw;
      if (typeof raw === "string") {
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = null;
        }
      }
      const next = normalizeState(parsed);
      if (previous.size) {
        next.tasks = next.tasks.map((task) => {
          const existing = previous.get(String(task.id));
          if (!existing) return task;
          const element = existing._element ?? null;
          Object.assign(existing, task, { _element: element });
          return existing;
        });
      }
      this._state = next;
      return this._state;
    }
    /**
     * P0-1：所有写操作的唯一入口。
     *
     * 先 `load()` 以盘上数据为基线、再改自己负责的字段、最后整对象写回。没有
     * 这一步时，两个标签页各自持有内存副本会互相覆盖（进度回滚、done 被抹掉、
     * 同一任务被重复打开）。
     */
    _mutate(fn) {
      this.load();
      const result = fn(this._state);
      this.save();
      return result;
    }
    /** 写回 GM 存储；`_element` 是 DOM 引用，不参与序列化。 */
    save() {
      const updated = {
        ...this._state,
        tasks: this._state.tasks.map((task) => ({ ...task, _element: null })),
        updatedAt: this.nowFn()
      };
      this._state.updatedAt = updated.updatedAt;
      gmSetValue(this.storageKey, updated);
    }
    /**
     * 替换任务列表并执行默认勾选（§6.4）：
     * 未完成 + 必修 + `selectableTask`。
     */
    setTasks(tasks) {
      return this._mutate((state) => {
        state.failedIds = [];
        state.completedCount = 0;
        state.totalCount = 0;
        state.tasks = tasks.map((task, index) => {
          if (!task.id) task.id = `task-${index}`;
          return task;
        });
        state.selectedIds = state.tasks.filter(
          (task) => Boolean(task.is_compulsory) && task.status !== "done" && selectableTask(task, state.excludeUngraded)
        ).map((task) => String(task.id));
        return state;
      });
    }
    /** 勾选/取消勾选；勾选时只能选可作答项，取消勾选时任意 id 都接受。 */
    setSelection(ids, selected) {
      if (!Array.isArray(ids)) return this._state;
      return this._mutate((state) => {
        const scope = new Set(ids.map((id) => String(id)));
        const valid = new Set(
          state.tasks.filter((task) => !selected || selectableTask(task, state.excludeUngraded)).map((task) => String(task.id))
        );
        const current = new Set(state.selectedIds);
        for (const id of scope) {
          if (!valid.has(id)) continue;
          if (selected) current.add(id);
          else current.delete(id);
        }
        state.selectedIds = [...current];
        return state;
      });
    }
    /**
     * `select_tasks` 四种模式（§6.4）：
     * - `all`：范围内所有可作答项；
     * - `required`：范围内必修项；
     * - `pending`：范围内「必修且未完成」；
     * - `none`：只清空范围。
     */
    selectTasks(mode, ids) {
      if (mode !== "all" && mode !== "required" && mode !== "pending" && mode !== "none" || !Array.isArray(ids)) {
        return this._state;
      }
      return this._mutate((state) => {
        const scope = new Set(ids.map((id) => String(id)));
        const selected = new Set(state.selectedIds);
        for (const id of scope) selected.delete(id);
        if (mode !== "none") {
          for (const task of state.tasks) {
            const id = String(task.id);
            if (!scope.has(id)) continue;
            if (!selectableTask(task, state.excludeUngraded)) continue;
            if (mode !== "all" && !task.is_compulsory) continue;
            if (mode === "pending" && task.status === "done") continue;
            selected.add(id);
          }
        }
        state.selectedIds = [...selected];
        return state;
      });
    }
    setExcludeUngraded(enabled) {
      return this._mutate((state) => {
        state.excludeUngraded = Boolean(enabled);
        if (state.excludeUngraded) {
          const dropped = new Set(
            state.tasks.filter((task) => task.is_scored === false).map((task) => String(task.id))
          );
          state.selectedIds = state.selectedIds.filter((id) => !dropped.has(id));
        }
        return state;
      });
    }
    startBatch(directoryUrl) {
      return this._mutate((state) => {
        state.running = true;
        state.mode = "batch";
        state.directoryUrl = String(directoryUrl ?? "");
        state.activeTaskId = "";
        state.activeTaskRetries = 0;
        state.activeTaskRetryHint = "";
        state.completedCount = 0;
        state.totalCount = state.selectedIds.length;
        state.pendingScanUnitOnly = null;
        state.failedIds = [];
        return state;
      });
    }
    startQuick() {
      return this._mutate((state) => {
        state.running = true;
        state.mode = "quick";
        state.activeTaskId = "";
        state.activeTaskRetries = 0;
        state.activeTaskRetryHint = "";
        state.completedCount = 0;
        state.totalCount = 0;
        state.pendingScanUnitOnly = null;
        return state;
      });
    }
    /** 记录「跳转后需要重新扫描目录」，供新页面加载时消费。 */
    requestPendingScan(unitOnly) {
      return this._mutate((state) => {
        state.pendingScanUnitOnly = Boolean(unitOnly);
        return state;
      });
    }
    /** 记录课程目录地址（返回目录续跑 / 重做跳转用）。 */
    setDirectoryUrl(url) {
      return this._mutate((state) => {
        state.directoryUrl = String(url ?? "");
        return state;
      });
    }
    stop() {
      return this._mutate((state) => {
        state.running = false;
        state.mode = null;
        state.activeTaskId = "";
        state.activeTaskRetries = 0;
        state.activeTaskRetryHint = "";
        state.pendingScanUnitOnly = null;
        state.ownerTabId = "";
        state.ownerHeartbeat = 0;
        return state;
      });
    }
    /**
     * P0-4：把接力棒交给「即将跳转到的目录页」。
     *
     * 只清空执行权（`ownerTabId`），保留 `running` / `mode` / 勾选与进度，写回
     * `updatedAt` 供新页面判断会话新鲜度。播放器页在导航回目录前调用它，避免
     * 目录页 A 与跳回的 B 同时抢锁、各开一遍同一个任务。
     */
    handoff(tabId) {
      const id = String(tabId ?? "").trim();
      return this._mutate((state) => {
        if (id && state.ownerTabId && state.ownerTabId !== id) return state;
        state.ownerTabId = "";
        state.ownerHeartbeat = 0;
        return state;
      });
    }
    /**
     * 抢占批量执行权：无主 / 自己是主 / 原主心跳过期时成功。
     * 这是跨标签页的最好努力锁（GM 存储没有原子 CAS，但足以避免日常双开）。
     */
    claimOwnership(tabId, ttlMs = 15e3) {
      const id = String(tabId ?? "").trim();
      if (!id) return false;
      const ttl = Math.max(1e3, Math.trunc(ttlMs));
      return this._mutate((state) => {
        const now = this.nowFn();
        const owner = state.ownerTabId;
        const heartbeat = state.ownerHeartbeat;
        const stale = !owner || !heartbeat || now - heartbeat > ttl;
        if (owner && owner !== id && !stale) return false;
        state.ownerTabId = id;
        state.ownerHeartbeat = now;
        return true;
      });
    }
    /**
     * 刷新心跳；只有当前 owner 才能刷新（非 owner 不写盘，避免无意义地刷新 `updatedAt`）。
     */
    touchOwnership(tabId) {
      const id = String(tabId ?? "").trim();
      if (!id) return false;
      this.load();
      if (this._state.ownerTabId !== id) return false;
      this._state.ownerHeartbeat = this.nowFn();
      this.save();
      return true;
    }
    /** 主动释放执行权（只释放自己的锁）。 */
    releaseOwnership(tabId) {
      const id = String(tabId ?? "").trim();
      if (!id) return;
      this.load();
      if (this._state.ownerTabId !== id) return;
      this._state.ownerTabId = "";
      this._state.ownerHeartbeat = 0;
      this.save();
    }
    isOwnedBy(tabId, ttlMs = 15e3) {
      const id = String(tabId ?? "").trim();
      if (!id || this._state.ownerTabId !== id) return false;
      const heartbeat = this._state.ownerHeartbeat;
      return Boolean(heartbeat) && this.nowFn() - heartbeat <= Math.max(1e3, ttlMs);
    }
    setActiveTask(taskId, retries = 0, retryHint = "") {
      return this._mutate((state) => {
        state.activeTaskId = String(taskId ?? "");
        state.activeTaskRetries = Math.max(0, Math.trunc(retries));
        state.activeTaskRetryHint = String(retryHint ?? "");
        return state;
      });
    }
    /**
     * 完成：取消勾选、status='done'、completed++。
     *
     * P1-9：**幂等**。同一个任务被重复标记（另一个标签页 / 重复接力）时，只要它
     * 已经不在勾选列表且状态已是 done，就不再递增 `completedCount`，杜绝 `12/10`。
     */
    markTaskDone(taskId, score, abnormal) {
      const id = String(taskId ?? "");
      return this._mutate((state) => {
        const task = state.tasks.find((item) => String(item.id) === id);
        if (!task) return state;
        const stillSelected = state.selectedIds.includes(id);
        if (!stillSelected && task.status === "done") return state;
        state.selectedIds = state.selectedIds.filter((selected) => selected !== id);
        task.status = "done";
        if (score !== void 0) {
          task.session_score = score;
          task.score_abnormal = Boolean(abnormal);
        } else if (abnormal) {
          task.score_abnormal = true;
        }
        state.completedCount += 1;
        state.failedIds = state.failedIds.filter((item) => item !== id);
        if (state.activeTaskId === id) {
          state.activeTaskId = "";
          state.activeTaskRetries = 0;
          state.activeTaskRetryHint = "";
        }
        return state;
      });
    }
    /** 跳过：取消勾选、completed++，**不修改 status**（重复标记同样幂等）。 */
    markTaskSkipped(taskId, reason = "") {
      const id = String(taskId ?? "");
      return this._mutate((state) => {
        const task = state.tasks.find((item) => String(item.id) === id);
        if (!task) return state;
        const stillSelected = state.selectedIds.includes(id);
        if (!stillSelected && (task.status === "done" || Boolean(task.skip_reason))) {
          return state;
        }
        state.selectedIds = state.selectedIds.filter((selected) => selected !== id);
        task.skip_reason = String(reason ?? "");
        state.completedCount += 1;
        state.failedIds = state.failedIds.filter((item) => item !== id);
        if (state.activeTaskId === id) {
          state.activeTaskId = "";
          state.activeTaskRetries = 0;
          state.activeTaskRetryHint = "";
        }
        return state;
      });
    }
    /** 失败：**保留勾选**（断点续跑），不增加 completed；记入 failedIds 防止自动重开死循环。 */
    markTaskFailed(taskId) {
      const id = String(taskId ?? "");
      return this._mutate((state) => {
        if (!state.tasks.some((item) => String(item.id) === id)) return state;
        if (!state.failedIds.includes(id)) state.failedIds.push(id);
        return state;
      });
    }
    /** 手动重跑前清空失败记录（`startBatch` 会自动调用）。 */
    clearFailedIds() {
      return this._mutate((state) => {
        state.failedIds = [];
        return state;
      });
    }
    /** 消费「跳转后重新扫描」标记。 */
    clearPendingScan() {
      return this._mutate((state) => {
        state.pendingScanUnitOnly = null;
        return state;
      });
    }
    getNextSelectedTask() {
      const selected = new Set(this._state.selectedIds);
      return this._state.tasks.find((task) => selected.has(String(task.id))) ?? null;
    }
    get failedIds() {
      return this._state.failedIds;
    }
    isSessionFresh(maxAgeMs = DEFAULT_SESSION_MAX_AGE_MS) {
      if (!this._state.updatedAt) return false;
      const age = this.nowFn() - this._state.updatedAt;
      return age >= 0 && age <= Math.max(0, maxAgeMs);
    }
  };

  // src/core/studyTime.ts
  var STUDY_TIME_STORAGE_KEY = "unipus.studytime.v1";
  var STUDY_TIER_LABELS = {
    listen_speak: "视听说",
    read_write: "读写教程",
    default: "其他课程"
  };
  function detectStudyTier(text) {
    const value = String(text ?? "");
    if (!value) return "default";
    if (/读写|读与写|阅读写作|reading\s*(and|&|\/)?\s*writing/i.test(value)) return "read_write";
    if (/视听说|视与听|听说教程|listening\s*(and|&|\/)?\s*speaking/i.test(value)) {
      return "listen_speak";
    }
    return "default";
  }
  function formatDuration(ms) {
    const seconds = Math.max(0, Math.round(ms / 1e3));
    if (seconds < 60) return `${seconds} 秒`;
    const totalMinutes = Math.round(seconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours <= 0) return `${minutes} 分`;
    return minutes ? `${hours} 小时 ${minutes} 分` : `${hours} 小时`;
  }
  function localDateKey(now) {
    const date = new Date(now);
    const month = `${date.getMonth() + 1}`.padStart(2, "0");
    const day = `${date.getDate()}`.padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }
  var DEFAULT_MAX_TICK_GAP_MS = 6e4;
  var TICK_SLICE_MS = 5e3;
  var PANEL_ID = "uph-study-time-panel";
  function asNumber3(value, fallback) {
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
  }
  function clampMinutes(value, fallback) {
    const num = asNumber3(value, fallback);
    return Math.min(24 * 60, Math.max(0, Math.round(num)));
  }
  function resolveDoc(doc, win) {
    if (doc) return doc;
    return win?.document ?? null;
  }
  var StudyTimeKeeper = class {
    storageKey;
    _config;
    _doc;
    _win;
    _nowFn;
    _sleepFn;
    _logFn;
    _maxTickGapMs;
    _titleFn;
    _timer = null;
    _panel = null;
    _onStop = null;
    constructor(options) {
      this.storageKey = options.storageKey ?? STUDY_TIME_STORAGE_KEY;
      this._config = options.config ?? {};
      this._win = options.win ?? null;
      this._doc = resolveDoc(options.doc, options.win);
      this._nowFn = options.now ?? (() => Date.now());
      this._sleepFn = options.sleepFn ?? ((ms) => ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve());
      this._logFn = options.log ?? (() => void 0);
      this._maxTickGapMs = Math.max(
        5e3,
        Math.trunc(options.maxTickGapMs ?? DEFAULT_MAX_TICK_GAP_MS)
      );
      this._titleFn = options.title ?? (() => String(this._doc?.title ?? ""));
    }
    /** 配置热更新（工作台保存后立即生效，无需刷新页面）。 */
    setConfig(config) {
      this._config = config ?? {};
    }
    // ----------------------------------------------------------------------- //
    // 目标
    // ----------------------------------------------------------------------- //
    get enabled() {
      return this._config.study_time_enabled !== false;
    }
    get strategy() {
      return this._config.study_time_strategy === "tail" ? "tail" : "spread";
    }
    get tier() {
      return detectStudyTier(this._titleFn());
    }
    get tierLabel() {
      return STUDY_TIER_LABELS[this.tier];
    }
    get targetMinutes() {
      const config = this._config;
      if (this.tier === "listen_speak") {
        return clampMinutes(config.study_time_minutes_listen_speak ?? 120, 120);
      }
      if (this.tier === "read_write") {
        return clampMinutes(config.study_time_minutes_read_write ?? 480, 480);
      }
      return clampMinutes(config.study_time_minutes_default ?? 0, 0);
    }
    get targetMs() {
      return this.targetMinutes * 6e4;
    }
    /** 当日已累计毫秒（会先补一次记账，避免读到上一次心跳之前的旧值）。 */
    get usedMs() {
      return this._entry().usedMs;
    }
    get remainingMs() {
      if (!this.enabled) return 0;
      this.tick();
      return Math.max(0, this.targetMs - this.usedMs);
    }
    get reached() {
      return !this.enabled || this.targetMinutes <= 0 || this.remainingMs <= 0;
    }
    /** `视听说 今日 1 小时 3 分 / 2 小时`。 */
    describe() {
      const used = formatDuration(this.usedMs);
      if (this.targetMinutes <= 0) return `${this.tierLabel} 今日 ${used}（未设目标）`;
      return `${this.tierLabel} 今日 ${used} / ${formatDuration(this.targetMs)}`;
    }
    // ----------------------------------------------------------------------- //
    // 记账
    // ----------------------------------------------------------------------- //
    /**
     * 记一次账：把「距上次记账的真实经过时间」加到当日累计。
     * 页面不可见时只推进 `lastTick`，不加时间（后台挂着不算学习）。
     */
    tick() {
      const now = this._nowFn();
      const entry = this._entry();
      const last = Number.isFinite(entry.lastTick) && entry.lastTick > 0 ? entry.lastTick : now;
      entry.lastTick = now;
      if (!this.enabled) {
        this._writeEntry(entry);
        return 0;
      }
      let delta = now - last;
      if (delta <= 0) {
        this._writeEntry(entry);
        return 0;
      }
      if (delta > this._maxTickGapMs) delta = this._maxTickGapMs;
      if (this._doc?.visibilityState === "hidden") delta = 0;
      if (delta > 0) {
        entry.usedMs += delta;
        this._writeEntry(entry);
      }
      return delta;
    }
    /** 起一个心跳，把「页面开着」的时间持续记账（默认 10 秒一次）。 */
    startTicking(intervalMs = 1e4) {
      if (this._timer !== null) return;
      const timerFn = this._win?.setInterval ?? setInterval;
      this._timer = timerFn(() => {
        this.tick();
        this.updatePanel();
      }, Math.max(1e3, intervalMs));
    }
    stopTicking() {
      if (this._timer === null) return;
      const clearFn = this._win?.clearInterval ?? clearInterval;
      clearFn(this._timer);
      this._timer = null;
    }
    dispose() {
      this.stopTicking();
      this.destroyPanel();
    }
    // ----------------------------------------------------------------------- //
    // 摊时 / 补时
    // ----------------------------------------------------------------------- //
    /**
     * 这个任务开始前该停多久。
     * `spread`：剩余目标 ÷ 剩余任务数（含当前任务），上限 `study_time_max_pad_min`。
     * `tail`：不摊，全部留到任务做完后挂机。
     */
    planPadMs(remainingTasks) {
      if (!this.enabled || this.strategy !== "spread") return 0;
      const remaining = this.remainingMs;
      if (remaining <= 0) return 0;
      const tasks = Math.max(1, Math.trunc(remainingTasks) || 1);
      const share = Math.ceil(remaining / tasks);
      const cap = Math.max(0, asNumber3(this._config.study_time_max_pad_min, 15)) * 6e4;
      return Math.max(0, Math.min(share, cap, remaining));
    }
    /**
     * 停留指定时长并按片记账；`signal` 中断时立即返回已停留的毫秒数。
     * 每片都会刷新右下角面板，用户知道「在补学习时长」而不是卡住了。
     */
    async pad(ms, options = {}) {
      const total = Math.max(0, Math.trunc(ms));
      if (total <= 0) return 0;
      if (total >= 6e4) {
        this._logFn(
          `学习时长守护：本任务前停留 ${formatDuration(total)}（${this.describe()}）`
        );
      }
      const started = this._nowFn();
      this.mountPanel();
      let slept = 0;
      while (slept < total) {
        if (options.signal?.aborted) break;
        const slice = Math.min(TICK_SLICE_MS, Math.max(0, total - slept));
        if (slice <= 0) break;
        await this._sleepFn(slice);
        slept += slice;
        this.tick();
        this.updatePanel(options.phase ?? "补学习时长");
      }
      this.updatePanel();
      return Math.max(slept, this._nowFn() - started);
    }
    /**
     * 任务全部做完但仍不达标时挂机补时，直到达标 / 手动停止 / 被中断。
     * 返回是否真的补足了。
     */
    async keepAlive(signal) {
      if (!this.enabled) return true;
      if (this.remainingMs <= 0) {
        this.destroyPanel();
        return true;
      }
      this.mountPanel();
      this._logFn(
        `学习时长未达标：${this.describe()}，开始挂机补时（可在右下角随时结束）`
      );
      let lastLog = this._nowFn();
      let lastNudge = 0;
      let guard = 0;
      while (!signal?.aborted) {
        guard += 1;
        if (guard > 2e5) break;
        this.tick();
        this.updatePanel("挂机补时中");
        if (this.remainingMs <= 0) break;
        if (this._nowFn() - lastNudge >= 6e4) {
          lastNudge = this._nowFn();
          this._nudge();
        }
        if (this._nowFn() - lastLog >= 5 * 6e4) {
          lastLog = this._nowFn();
          this._logFn(`学习时长守护：还需 ${formatDuration(this.remainingMs)}（${this.describe()}）`);
        }
        await this._sleepFn(TICK_SLICE_MS);
      }
      const done = this.remainingMs <= 0;
      this.updatePanel(done ? "已达标" : "已暂停");
      if (done) {
        this._logFn(`学习时长已达标：${this.describe()}`);
        this.destroyPanel();
      }
      return done;
    }
    // ----------------------------------------------------------------------- //
    // 面板
    // ----------------------------------------------------------------------- //
    /** 右下角进度卡片：显示今天累计 / 目标 / 剩余，带「结束补时」。 */
    mountPanel(onStop) {
      if (onStop) this._onStop = onStop;
      const doc = this._doc;
      const body = doc?.body;
      if (!doc || !body || !this.enabled || this.targetMinutes <= 0) return;
      if (this._panel && body.contains(this._panel)) {
        this.updatePanel();
        return;
      }
      const panel = doc.createElement("div");
      panel.id = PANEL_ID;
      panel.setAttribute("data-role", "study-time-panel");
      Object.assign(panel.style, {
        position: "fixed",
        right: "16px",
        bottom: "16px",
        zIndex: "2147483000",
        minWidth: "212px",
        padding: "10px 12px",
        borderRadius: "10px",
        background: "rgba(17, 24, 39, 0.94)",
        color: "#f9fafb",
        font: '12px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif',
        boxShadow: "0 8px 24px rgba(0, 0, 0, 0.28)",
        pointerEvents: "auto"
      });
      const title = doc.createElement("div");
      title.dataset.role = "study-title";
      Object.assign(title.style, { fontWeight: "600", marginBottom: "2px" });
      const detail = doc.createElement("div");
      detail.dataset.role = "study-detail";
      Object.assign(detail.style, { opacity: "0.85" });
      const bar = doc.createElement("div");
      Object.assign(bar.style, {
        height: "4px",
        borderRadius: "2px",
        background: "rgba(255,255,255,0.18)",
        margin: "6px 0 0",
        overflow: "hidden"
      });
      const fill = doc.createElement("div");
      fill.dataset.role = "study-fill";
      Object.assign(fill.style, {
        height: "100%",
        width: "0%",
        background: "#34d399",
        transition: "width 0.4s ease"
      });
      bar.appendChild(fill);
      const stop = doc.createElement("button");
      stop.type = "button";
      stop.textContent = "结束补时";
      stop.dataset.role = "study-stop";
      Object.assign(stop.style, {
        marginTop: "8px",
        padding: "3px 10px",
        border: "1px solid rgba(255,255,255,0.28)",
        borderRadius: "6px",
        background: "transparent",
        color: "#f9fafb",
        font: "inherit",
        cursor: "pointer"
      });
      stop.addEventListener("click", () => {
        this._onStop?.();
        this.destroyPanel();
      });
      panel.append(title, detail, bar, stop);
      body.appendChild(panel);
      this._panel = panel;
      this.updatePanel();
    }
    updatePanel(phase = "") {
      const panel = this._panel;
      if (!panel) return;
      const title = panel.querySelector('[data-role="study-title"]');
      const detail = panel.querySelector('[data-role="study-detail"]');
      const fill = panel.querySelector('[data-role="study-fill"]');
      const target = this.targetMs;
      const used = this.usedMs;
      const percent = target > 0 ? Math.min(100, Math.round(used / target * 100)) : 100;
      if (title) title.textContent = `学习时长 · ${this.tierLabel}${phase ? ` · ${phase}` : ""}`;
      if (detail) {
        detail.textContent = target > 0 ? `今日 ${formatDuration(used)} / ${formatDuration(target)}，剩 ${formatDuration(Math.max(0, target - used))}` : `今日 ${formatDuration(used)}`;
      }
      if (fill) fill.style.width = `${percent}%`;
    }
    destroyPanel() {
      this._panel?.remove();
      this._panel = null;
    }
    // ----------------------------------------------------------------------- //
    // 内部
    // ----------------------------------------------------------------------- //
    /** 挂机时的无害活动：轻微移动 + 1px 滚动，规避「无操作」判定，不改动页面内容。 */
    _nudge() {
      const doc = this._doc;
      const win = this._win;
      if (!doc) return;
      try {
        doc.dispatchEvent(new Event("mousemove"));
        win?.dispatchEvent(new Event("mousemove"));
        const root = doc.documentElement;
        if (root) root.scrollTop = root.scrollTop === 0 ? 1 : 0;
      } catch {
      }
    }
    _readStore() {
      const raw = gmGetValue(this.storageKey, null);
      let parsed = raw;
      if (typeof raw === "string") {
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = null;
        }
      }
      const record = parsed && typeof parsed === "object" ? parsed : {};
      const entries = record.entries && typeof record.entries === "object" ? record.entries : {};
      return { version: 1, entries };
    }
    /** 取当日该课程类型的账目；跨天自动清零（不把昨天的时间算到今天）。 */
    _entry() {
      const store = this._readStore();
      const today = localDateKey(this._nowFn());
      const tier = this.tier;
      const existing = store.entries[tier];
      if (existing && existing.date === today && Number.isFinite(existing.usedMs)) {
        return {
          date: today,
          usedMs: Math.max(0, Math.trunc(existing.usedMs)),
          lastTick: Math.max(0, Math.trunc(existing.lastTick))
        };
      }
      return { date: today, usedMs: 0, lastTick: 0 };
    }
    _writeEntry(entry) {
      const store = this._readStore();
      store.entries[this.tier] = {
        date: entry.date,
        usedMs: Math.max(0, Math.trunc(entry.usedMs)),
        lastTick: Math.max(0, Math.trunc(entry.lastTick))
      };
      gmSetValue(this.storageKey, { version: 1, entries: store.entries });
    }
  };

  // src/engine/runner.ts
  var TAB_NAME_PREFIX = "__unipus_tab_id__:";
  var TAB_INSTANCE_KEY = "__unipusTabInstanceId";
  var DEFAULT_READY_DELAY_MS = 1200;
  var DEFAULT_HEARTBEAT_MS = 5e3;
  var DEFAULT_OWNERSHIP_TTL_MS = 15e3;
  var DEFAULT_RELAY_POLL_MS = 2e3;
  var DEFAULT_RELAY_WATCHDOG_MS = 9e4;
  var DEFAULT_IFRAME_WAIT_MS = 3e4;
  var DEFAULT_IFRAME_POLL_MS = 300;
  var DEFAULT_BRIDGE_READY_TIMEOUT_MS = 2e4;
  var DEFAULT_BRIDGE_PING_TIMEOUT_MS = 1200;
  var DEFAULT_BRIDGE_PING_POLL_MS = 400;
  var BRIDGE_SOLVE_TIMEOUT_MS = 30 * 60 * 1e3;
  var BRIDGE_DUMP_STRUCTURE_TIMEOUT_MS = 5e3;
  var PAGE_LABELS = {
    sso: "单点登录页",
    ucloud_home: "U 校园云平台",
    ucloud_directory: "课程目录",
    player_v2: "v2 播放器",
    player_v3_shell: "v3 播放器外壳",
    player_v3_frame: "v3 内容页",
    player_v3_quiz_frame: "v3 单元测试页",
    other: "其他页面"
  };
  var PLAYER_KINDS = /* @__PURE__ */ new Set([
    "player_v2",
    "player_v3_shell",
    "player_v3_frame",
    "player_v3_quiz_frame"
  ]);
  var UAI_ORIGIN = "https://uai.unipus.cn";
  var UCLOUD_ORIGIN = "https://ucloud.unipus.cn";
  function originOf(url) {
    const raw = String(url ?? "").trim();
    if (!raw) return "";
    try {
      return new URL(raw).origin;
    } catch {
      return "";
    }
  }
  function sourceCallbackUrl(url) {
    let current = String(url ?? "").trim();
    for (let depth = 0; depth < 4 && current; depth += 1) {
      let parsed;
      try {
        parsed = new URL(current, UCLOUD_ORIGIN);
      } catch {
        return "";
      }
      const callback = (parsed.searchParams.get("sourceCallBackUrl") ?? "").trim();
      if (!callback) return "";
      if (originOf(callback) === UAI_ORIGIN) return callback;
      current = callback;
    }
    return "";
  }
  function directoryUrlForResource(resource, ...candidates) {
    for (const candidate of candidates) {
      if (originOf(candidate) === UAI_ORIGIN) {
        return `${UAI_ORIGIN}/app/cmgt/resource-detail/${resource}`;
      }
    }
    return `${UCLOUD_ORIGIN}/app/cmgt/resource-detail/${resource}`;
  }
  function shouldRunPageReady(kind) {
    return kind === "ucloud_directory" || kind === "sso" || PLAYER_KINDS.has(kind);
  }
  function defaultVersion() {
    try {
      return true ? "0.1.15" : "0.1";
    } catch {
      return "0.1";
    }
  }
  function resolveWin2(win) {
    if (win) return win;
    return typeof window !== "undefined" ? window : null;
  }
  function resolveDoc2(doc, win) {
    if (doc) return doc;
    try {
      return win?.document ?? null;
    } catch {
      return null;
    }
  }
  function currentHref3(win) {
    try {
      return String(win?.location?.href ?? "");
    } catch {
      return "";
    }
  }
  function asRecord3(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  }
  function errorMessage2(error) {
    return error instanceof Error ? error.message : String(error);
  }
  function isLogEntry(value) {
    const record = asRecord3(value);
    return Boolean(
      record && typeof record.message === "string" && typeof record.level === "string" && typeof record.time === "string"
    );
  }
  function newTabId() {
    return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
  function resolveTabId(win, provided) {
    if (provided) return provided;
    let name = "";
    try {
      name = String(win?.name ?? "");
    } catch {
      name = "";
    }
    if (name.startsWith(TAB_NAME_PREFIX)) {
      const existing = name.slice(TAB_NAME_PREFIX.length).trim();
      if (existing) return existing;
    }
    const created = newTabId();
    if (!name.trim()) {
      try {
        if (win) win.name = `${TAB_NAME_PREFIX}${created}`;
      } catch {
      }
      return created;
    }
    return instanceTabId(win);
  }
  function instanceTabId(win) {
    const holder = win;
    if (holder) {
      const existing = holder[TAB_INSTANCE_KEY];
      if (typeof existing === "string" && existing) return existing;
    }
    let origin = "";
    try {
      const timeOrigin = Number(win?.performance?.timeOrigin ?? 0);
      if (Number.isFinite(timeOrigin) && timeOrigin > 0) {
        origin = Math.trunc(timeOrigin).toString(36);
      }
    } catch {
      origin = "";
    }
    const created = `tab-inst-${origin || Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    try {
      if (holder) holder[TAB_INSTANCE_KEY] = created;
    } catch {
    }
    return created;
  }
  function scopePayload(scope) {
    return {
      documentUrl: scope.documentUrl,
      startAnchor: scope.startAnchor,
      endAnchor: scope.endAnchor,
      title: scope.title,
      blockOnly: scope.blockOnly
    };
  }
  function scopeFromPayload(payload, doc, win) {
    const record = asRecord3(payload);
    if (!record) return null;
    const hasAnchor = typeof record.startAnchor === "string" && record.startAnchor.trim().length > 0;
    if (!hasAnchor) return null;
    return new PublishTaskScope({
      documentUrl: String(record.documentUrl ?? ""),
      startAnchor: String(record.startAnchor ?? ""),
      endAnchor: String(record.endAnchor ?? ""),
      title: String(record.title ?? ""),
      blockOnly: Boolean(record.blockOnly)
    });
  }
  var CONFIRM_DIALOG_SCOPES = '.ant-modal-footer, .ant-modal-confirm-btns, [role="dialog"]';
  var CONFIRM_BUTTON_SELECTOR = 'button, [role="button"], span';
  function confirmButtonText(element) {
    return String(element.textContent ?? "").replace(/\s+/g, "").trim();
  }
  function findVisibleConfirmButton(doc) {
    const win = doc.defaultView ?? null;
    const clickable = (element) => {
      if (!/^确定$/.test(confirmButtonText(element))) return false;
      if (!isReallyVisible(element, win)) return false;
      if (element.disabled) return false;
      return true;
    };
    try {
      for (const scope of doc.querySelectorAll(CONFIRM_DIALOG_SCOPES)) {
        if (!isReallyVisible(scope, win)) continue;
        const button = [...scope.querySelectorAll(CONFIRM_BUTTON_SELECTOR)].find(clickable);
        if (button) return button;
      }
      return [...doc.querySelectorAll(CONFIRM_BUTTON_SELECTOR)].find(clickable) ?? null;
    } catch {
      return null;
    }
  }
  var SCOPE_READY_TIMEOUT_MS = 1e4;
  var SCOPE_READY_POLL_MS = 250;
  function hashAnchorOf(url) {
    const text = String(url ?? "");
    const index = text.indexOf("#");
    if (index < 0) return "";
    const raw = text.slice(index + 1).split("?")[0];
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }
  function anchorOfFrame(frame) {
    const src = String(frame?.getAttribute?.("src") ?? "");
    return hashAnchorOf(src);
  }
  function normalizeTaskTitle(text) {
    return String(text ?? "").replace(/\s+/g, " ").trim().toLocaleLowerCase("en-US");
  }
  function captureVisibleTaskScope(doc, win) {
    const scope = PublishTaskScope.captureVisible(doc);
    const groups = new PublishQuestionParser({ win }).collectGroups(doc);
    const selected = scope.select(doc, groups);
    if (!selected || !selected.length) {
      throw new Error("当前可见题块尚未加载出题目组");
    }
    return scope;
  }
  function captureAnchorTaskScope(doc, plan) {
    const scope = PublishTaskScope.capture(doc, plan.anchor || void 0);
    if (plan.anchor && !scope.startAnchor) {
      throw new Error("新版任务没有明确的正文锚点");
    }
    if (plan.taskName && scope.title) {
      if (normalizeTaskTitle(plan.taskName) !== normalizeTaskTitle(scope.title)) {
        throw new Error(`打开的任务“${scope.title}”与勾选的“${plan.taskName}”不一致`);
      }
    }
    return scope;
  }
  function buildTaskScope(doc, win, plan) {
    if (plan.mode === "visible") return captureVisibleTaskScope(doc, win);
    return captureAnchorTaskScope(doc, plan);
  }
  function isRetryableScopeError(error) {
    const message = error instanceof Error ? error.message : String(error ?? "");
    if (message.includes("与勾选的")) return false;
    if (message.includes("没有明确的正文锚点")) return false;
    return true;
  }
  async function resolveTaskScope(doc, win, plan, options) {
    let lastError = null;
    try {
      return buildTaskScope(doc, win, plan);
    } catch (error) {
      lastError = error;
      if (!isRetryableScopeError(error)) throw error;
    }
    const now = options.now ?? Date.now;
    const timeoutMs = Math.max(0, options.timeoutMs ?? SCOPE_READY_TIMEOUT_MS);
    const start = now();
    while (now() - start < timeoutMs) {
      await options.sleepFn(SCOPE_READY_POLL_MS);
      try {
        return buildTaskScope(doc, win, plan);
      } catch (error) {
        lastError = error;
        if (!isRetryableScopeError(error)) throw error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError ?? "无法确认当前任务范围"));
  }
  function liveOpenId(win) {
    try {
      return openIdFromToken(readLiveToken(win)) ?? "";
    } catch {
      return "";
    }
  }
  function uniqueUrls(values) {
    const out = [];
    for (const value of values) {
      const text = typeof value === "string" ? value.trim() : "";
      if (text && !out.includes(text)) out.push(text);
    }
    return out;
  }
  function safeFrameHref(win) {
    try {
      return String(win?.location?.href ?? "");
    } catch {
      return "";
    }
  }
  function captureTaskScope(doc, win) {
    return PublishTaskScope.capture(doc);
  }
  function defaultOrchestrator(context) {
    return new TaskOrchestrator({
      config: context.config,
      logger: context.logger,
      doc: context.doc,
      win: context.win,
      signal: context.signal,
      aiClient: context.aiClient,
      answerProvider: context.answerProvider,
      accuracy: context.accuracy,
      vocabStore: context.vocabStore ?? void 0,
      retryHint: context.retryHint
    });
  }
  var AppRunner = class {
    version;
    tabId;
    _win;
    _doc;
    _sleepFn;
    _scanFn;
    _openTaskFn;
    _navigateFn;
    _orchestratorFactory;
    _aiClientFactory;
    _aiClientOverride;
    _playerReadyDelayMs;
    _heartbeatMs;
    _ownershipTtlMs;
    _relayPollMs;
    _relayWatchdogMs;
    _scorePollAttempts;
    _scorePollIntervalMs;
    _iframeWaitMs;
    _iframePollMs;
    _bridgeReadyTimeoutMs;
    _bridgePingTimeoutMs;
    _bridgePingPollMs;
    _bridgeHostOption;
    _session;
    _logger;
    _unsubscribeLogger;
    _listeners = /* @__PURE__ */ new Set();
    _config;
    _apiTesting = false;
    _apiStatus;
    _apiOk = false;
    _apiFail = false;
    _status = "就绪";
    _operation = null;
    _error = "";
    _pageKind;
    _disposed = false;
    _stopRequested = false;
    /** `refreshPageKind()` 重入保护：`snapshot()` 会反向调用它。 */
    _refreshingPageKind = false;
    /** `notify()` 重入保护：日志写入会递归触发 notify。 */
    _notifying = false;
    _abort = null;
    _heartbeatTimer = null;
    _relayTimer = null;
    _relayBusy = false;
    _retryNavigationPending = false;
    /** 学习时长目标每页只播报一次（页面刷新后重新播报）。 */
    _studyAnnounced = false;
    _aiClient;
    _answerCache;
    _answerProvider;
    _accuracy;
    _vocabStore;
    _study;
    _bridgeHost = null;
    _bridgeLogOff = null;
    _activeFrameWindow = null;
    constructor(options = {}) {
      this._win = resolveWin2(options.win);
      this._doc = resolveDoc2(options.doc, this._win);
      this._sleepFn = options.sleepFn ?? ((ms) => ms > 0 ? sleep(ms) : Promise.resolve());
      this._scanFn = options.scanFn ?? ((scanOptions) => scanTasks(scanOptions));
      this._openTaskFn = options.openTaskFn ?? ((task, context) => openCatalogTask(task, {
        doc: context.doc,
        win: context.win,
        signal: context.signal,
        logger: context.logger
      }));
      this._navigateFn = options.navigate ?? null;
      this._orchestratorFactory = options.orchestratorFactory ?? defaultOrchestrator;
      this._aiClientFactory = options.aiClientFactory ?? null;
      this._aiClientOverride = options.aiClient;
      this._playerReadyDelayMs = Math.max(0, Math.trunc(options.playerReadyDelayMs ?? DEFAULT_READY_DELAY_MS));
      this._heartbeatMs = Math.max(0, Math.trunc(options.heartbeatMs ?? DEFAULT_HEARTBEAT_MS));
      this._ownershipTtlMs = Math.max(1e3, Math.trunc(options.ownershipTtlMs ?? DEFAULT_OWNERSHIP_TTL_MS));
      this._relayPollMs = Math.max(0, Math.trunc(options.relayPollMs ?? DEFAULT_RELAY_POLL_MS));
      this._relayWatchdogMs = Math.max(
        0,
        Math.trunc(options.relayWatchdogMs ?? DEFAULT_RELAY_WATCHDOG_MS)
      );
      this._scorePollAttempts = Math.max(0, Math.trunc(options.scorePollAttempts ?? 15));
      this._scorePollIntervalMs = Math.max(0, Math.trunc(options.scorePollIntervalMs ?? 2e3));
      this._iframeWaitMs = Math.max(
        0,
        Math.trunc(options.iframeWaitMs ?? DEFAULT_IFRAME_WAIT_MS)
      );
      this._iframePollMs = Math.max(1, Math.trunc(options.iframePollMs ?? DEFAULT_IFRAME_POLL_MS));
      this._bridgeReadyTimeoutMs = Math.max(
        0,
        Math.trunc(options.bridgeReadyTimeoutMs ?? DEFAULT_BRIDGE_READY_TIMEOUT_MS)
      );
      this._bridgePingTimeoutMs = Math.max(
        1,
        Math.trunc(options.bridgePingTimeoutMs ?? DEFAULT_BRIDGE_PING_TIMEOUT_MS)
      );
      this._bridgePingPollMs = Math.max(
        1,
        Math.trunc(options.bridgePingPollMs ?? DEFAULT_BRIDGE_PING_POLL_MS)
      );
      this._bridgeHostOption = options.bridgeHost;
      this.version = options.version ?? defaultVersion();
      this._config = validateConfig(options.config ?? loadConfig());
      const sessionNow = options.now;
      this._session = options.session ?? new SessionStore({ now: sessionNow, autoLoad: true });
      if (!options.session) this._session.load();
      this._config.exclude_ungraded = this._session.state.excludeUngraded;
      this._logger = options.logger ?? new Logger({
        config: this._config,
        debugMode: this._config.debug_mode,
        persist: options.persistLogs !== false,
        secrets: [
          this._config.api_key,
          this._config.token_full,
          this._config.stt_api_key,
          this._config.tts_api_key,
          this._config.answer_api_secret
        ]
      });
      this._logger.setConfig(this._config);
      this._unsubscribeLogger = this._logger.subscribe(() => this.notify());
      this._study = new StudyTimeKeeper({
        config: this._config,
        win: this._win,
        doc: this._doc,
        now: sessionNow,
        sleepFn: this._sleepFn,
        log: (message) => this._logger.log(message),
        title: () => this._studyTitle()
      });
      if (this._study.enabled && this._study.targetMinutes > 0) this._study.startTicking();
      this._answerCache = options.answerCache ?? new AnswerCache({ enabled: this._config.answer_api_cache });
      this._answerProvider = new OfficialAnswerProvider(this._config, {
        cache: this._answerCache,
        log: (message) => this._logger.log(message),
        document: this._doc,
        win: this._win,
        openId: liveOpenId(this._win)
      });
      this._accuracy = AccuracyController.fromConfigValue(this._config.target_accuracy);
      this._vocabStore = new VocabularyStore();
      this._vocabStore.loadFromStorage();
      this._aiClient = this._aiClientOverride !== void 0 ? this._aiClientOverride : this._createAiClient(this._config);
      this._apiStatus = this._aiClient && isAiConfigured(this._config) ? "未检测" : "未配置 API";
      this.tabId = resolveTabId(this._win, options.tabId);
      this._pageKind = classifyPage(currentHref3(this._win), this._doc);
      if (this._pageKind === "player_v3_shell") this._ensureBridgeHost();
    }
    // ----------------------------------------------------------------------- //
    // 订阅 / 快照
    // ----------------------------------------------------------------------- //
    get logger() {
      return this._logger;
    }
    get session() {
      return this._session;
    }
    get config() {
      return { ...this._config };
    }
    get pageKind() {
      return this._pageKind;
    }
    /**
     * 导出当前页面结构快照（脱敏诊断对象）。
     *
     * v3 跨域外壳页：先采集外壳自身，再通过 `FrameBridgeHost` 调子 iframe 的
     * `dumpPageStructure` handler，合并子页面的 `v3` 结构与 `sanitizedHtml`；
     * 桥不可用（子页面未挂工作器 / 超时）时退回同源 `contentDocument`。
     */
    async exportPageStructure() {
      const secrets = this._snapshotSecrets();
      const snapshot = capturePageStructureSnapshot({
        doc: this._doc,
        win: this._win,
        pageKind: this._pageKind,
        logs: this._logger.snapshot(),
        officialAnswer: this._officialAnswerSnapshot(),
        secrets
      });
      if (this._pageKind !== "player_v3_shell") return snapshot;
      const frame = findPublishIframe(this._doc);
      if (!frame) return snapshot;
      let frameWin = null;
      try {
        frameWin = frame.contentWindow;
      } catch {
        frameWin = null;
      }
      const host = this._ensureBridgeHost();
      if (host && frameWin) {
        try {
          const child = await host.call(
            frameWin,
            "dumpPageStructure",
            null,
            { timeoutMs: BRIDGE_DUMP_STRUCTURE_TIMEOUT_MS }
          );
          if (child && typeof child === "object") {
            if (child.v3) snapshot.v3 = child.v3;
            if (child.sanitizedHtml) snapshot.sanitizedHtml = child.sanitizedHtml;
            if (!snapshot.v2 && child.v2) snapshot.v2 = child.v2;
            return snapshot;
          }
        } catch (error) {
          this._logger.warn(
            `子页面结构快照获取失败（可能跨域或未挂载），仅导出外壳：${errorMessage2(error)}`
          );
        }
      }
      try {
        const frameDoc = frame.contentDocument;
        if (frameDoc) {
          const child = capturePageStructureSnapshot({
            doc: frameDoc,
            win: frameWin,
            pageKind: "player_v3_frame",
            logs: [],
            secrets
          });
          if (child.v3) snapshot.v3 = child.v3;
          if (child.sanitizedHtml) snapshot.sanitizedHtml = child.sanitizedHtml;
          if (!snapshot.v2 && child.v2) snapshot.v2 = child.v2;
        }
      } catch {
      }
      return snapshot;
    }
    _snapshotSecrets() {
      return [
        this._config.api_key,
        this._config.token_full,
        this._config.stt_api_key,
        this._config.tts_api_key,
        this._config.answer_api_secret
      ].map((secret) => String(secret ?? "").trim()).filter(Boolean);
    }
    _officialAnswerSnapshot() {
      const provider = this._answerProvider;
      if (!provider || typeof provider.snapshot !== "function") return null;
      try {
        return provider.snapshot();
      } catch {
        return null;
      }
    }
    /**
     * 重新识别当前页面类型（React SPA 下 URL 变了但不会整页刷新）。
     *
     * - 切入 v3 外壳时立即建立 FrameBridge message 监听；
     * - 类型变化或登录态恢复时通知订阅者刷新 UI；
     * - 所有公开入口（`snapshot` / `scan` / `startBatch` / `quickSolve` /
     *   `onPageReady`）都会先调用它，避免用旧的 `pageKind` 做判断。
     */
    refreshPageKind() {
      if (this._disposed) return this._pageKind;
      if (this._refreshingPageKind) return this._pageKind;
      this._refreshingPageKind = true;
      try {
        const next = classifyPage(currentHref3(this._win), this._doc);
        const changed = next !== this._pageKind;
        this._pageKind = next;
        if (next === "player_v3_shell") this._ensureBridgeHost();
        const recovered = this._recoverFromWaitingLogin(false);
        if ((changed || recovered) && !this._notifying) this.notify();
      } catch {
      } finally {
        this._refreshingPageKind = false;
      }
      return this._pageKind;
    }
    /**
     * 「等待登录」涓点恢复：检测到实时登录态或用户主动操作时回到「就绪」。
     */
    _recoverFromWaitingLogin(userInitiated) {
      if (this._status !== "等待登录") return false;
      if (!userInitiated) {
        let token = "";
        try {
          token = readLiveToken(this._win);
        } catch {
          token = "";
        }
        if (!token) return false;
      }
      this._status = "就绪";
      this._error = "";
      this._logger.info("检测到登录态已就绪，已自动恢复工作台状态");
      return true;
    }
    snapshot() {
      this.refreshPageKind();
      const state = this._session.state;
      const activeTask = state.tasks.find(
        (task) => String(task.id) === state.activeTaskId
      );
      return {
        version: this.version,
        pageKind: this._pageKind,
        status: this._status,
        busy: this._operation !== null,
        operation: this._operation,
        error: this._error,
        tasks: state.tasks.map((task) => ({ ...task, _element: null })),
        selectedIds: [...state.selectedIds],
        excludeUngraded: state.excludeUngraded,
        progress: {
          completed: state.completedCount,
          total: state.totalCount
        },
        logs: this._logger.snapshot(),
        config: { ...this._config },
        apiConfigured: isAiConfigured(this._config),
        apiTesting: this._apiTesting,
        apiStatus: this._apiStatus,
        apiOk: this._apiOk,
        apiFail: this._apiFail,
        activeTaskId: state.activeTaskId,
        activeTaskTitle: activeTask ? String(activeTask.l1_title || activeTask.display || "") : ""
      };
    }
    subscribe(listener) {
      this._listeners.add(listener);
      try {
        listener(this.snapshot());
      } catch {
      }
      return () => {
        this._listeners.delete(listener);
      };
    }
    notify() {
      if (this._disposed) return;
      if (this._notifying) return;
      this._notifying = true;
      try {
        const snapshot = this.snapshot();
        for (const listener of [...this._listeners]) {
          try {
            listener(snapshot);
          } catch {
          }
        }
      } finally {
        this._notifying = false;
      }
    }
    setStatus(status, error = "") {
      this._status = status;
      this._error = String(error ?? "");
      this.notify();
    }
    // ----------------------------------------------------------------------- //
    // 页面生命周期
    // ----------------------------------------------------------------------- //
    /** 当前页面加载完成后由 `index.ts` 调用；负责跨页扫描 / 批量接力。 */
    async onPageReady() {
      if (this._disposed) return;
      this._session.load();
      this.refreshPageKind();
      const label = PAGE_LABELS[this._pageKind] ?? "页面";
      this._logger.info(`页面就绪：${label}`);
      if (this._pageKind === "sso") {
        this.setStatus("等待登录");
        return;
      }
      if (this._session.running && !this._session.isSessionFresh()) {
        this._logger.warn("上次批量会话已过期，已重置运行态");
        this._session.stop();
      }
      if (this._pageKind === "ucloud_directory") {
        const pending = this._session.state.pendingScanUnitOnly;
        if (pending !== null) {
          this._logger.info(`从播放器返回目录，自动执行${pending ? "本单元" : "全部"}扫描`);
          const result = await this.scan(Boolean(pending));
          if (result.ok || result.error === "已停止") {
            this._session.clearPendingScan();
          } else {
            this._session.requestPendingScan(Boolean(pending));
          }
        }
        if (this._session.running && this._session.mode === "batch") {
          if (this._ownedByOtherTab()) {
            this._logger.info("检测到其他标签页持有批量执行权，本页仅同步状态");
            this.notify();
            return;
          }
          await this._resumeFromDirectory();
        }
        return;
      }
      if (PLAYER_KINDS.has(this._pageKind)) {
        if (this._session.running && this._session.mode === "batch") {
          const state = this._session.state;
          if (state.activeTaskId) {
            await this._runActiveBatchTask();
            return;
          }
          const pending = this._nextBatchTask();
          const directoryUrl = state.directoryUrl;
          this._logger.warn(
            "批量会话正在运行，但当前任务标记（activeTaskId）为空" + (pending ? `；返回课程目录恢复并继续：${pending.l1_title || pending.display}` : "；且没有待处理任务，请返回目录重新扫描或检查已选任务")
          );
          if (pending && directoryUrl) {
            this._logger.info(`返回课程目录恢复批量任务：${directoryUrl}`);
            this._navigate(directoryUrl);
          }
        }
        return;
      }
    }
    // ----------------------------------------------------------------------- //
    // 扫描
    // ----------------------------------------------------------------------- //
    async scan(currentUnitOnly = false) {
      if (this._disposed) return { ok: false, error: "工作台已关闭" };
      this.refreshPageKind();
      this._session.load();
      this._recoverFromWaitingLogin(true);
      if (this._operation === "run" || this._ownedByOtherTab()) {
        this._logger.warn("批量处理进行中，请先停止后再重新扫描");
        return { ok: false, error: "批量处理进行中" };
      }
      if (this._session.running) {
        this._logger.warn("检测到上次批量会话残留的运行态（无活跃标签页持有执行权），已自动清理后继续扫描");
        this._session.stop();
      }
      const operation = currentUnitOnly ? "scan_unit" : "scan";
      if (!this._begin(operation)) {
        return { ok: false, error: "当前操作进行中" };
      }
      const signal = this._abort?.signal;
      try {
        if (this._pageKind === "sso") {
          throw new Error("当前页面需要先登录，请完成登录后再扫描课程目录");
        }
        if (PLAYER_KINDS.has(this._pageKind)) {
          const href = currentHref3(this._win);
          const [resource] = playerDirectoryTarget(href);
          if (resource) {
            this._session.requestPendingScan(currentUnitOnly);
            const url = directoryUrlForResource(
              resource,
              this._session.state.directoryUrl,
              sourceCallbackUrl(href)
            );
            this._logger.info(`即将返回课程目录并重新扫描：${url}`);
            this._navigate(url);
            this._status = "就绪";
            return { ok: true };
          }
        }
        const scanned = await this._scanFn({
          currentUnitOnly,
          doc: this._doc,
          win: this._win,
          signal,
          logger: this._logger
        });
        if (signal?.aborted) {
          this._logger.warn("扫描已停止");
          return { ok: false, error: "已停止" };
        }
        const filtered = excludeCompletedTasks(scanned, {
          enabled: this._config.exclude_completed,
          keepBelowScore: this._config.score_threshold
        });
        const tasks = filtered.tasks;
        if (filtered.dropped.length) {
          this._logger.info(
            `已剔除 ${filtered.dropped.length} 个已完成任务（可在设置中关闭「扫描排除已完成」）：` + filtered.dropped.slice(0, 8).map((task) => task.l1_title || task.display || "(未命名)").join("、") + (filtered.dropped.length > 8 ? " 等" : "")
          );
        }
        if (!tasks.length && filtered.dropped.length) {
          const message = `扫描到的 ${filtered.dropped.length} 项任务均已完成，无需处理`;
          this._session.setTasks([]);
          this._session.setDirectoryUrl(currentHref3(this._win));
          this._session.setActiveTask("");
          this._logger.success(message);
          this._status = "就绪";
          return { ok: true, tasks: [] };
        }
        if (!tasks.length) {
          const pageLabel = PAGE_LABELS[this._pageKind] ?? this._pageKind;
          const currentUrl = currentHref3(this._win) || "(空)";
          const message = `没有找到课程任务，请先确认课程目录已加载完成（当前页面：${currentUrl}，页面类型：${pageLabel}）`;
          this._error = message;
          this._status = "需要检查";
          this._logger.error(message);
          return { ok: false, error: message };
        }
        this._session.setTasks(tasks);
        this._session.setDirectoryUrl(currentHref3(this._win));
        this._session.setActiveTask("");
        this._logger.success(`扫描完成，共发现 ${tasks.length} 项任务`);
        this._status = "就绪";
        return { ok: true, tasks: tasks.map((task) => ({ ...task })) };
      } catch (error) {
        if (signal?.aborted) {
          this._status = "已停止";
          this._logger.warn("扫描已停止");
          return { ok: false, error: "已停止" };
        }
        const message = errorMessage2(error);
        this._error = message;
        this._status = "需要检查";
        this._logger.error("扫描课程任务失败", error);
        return { ok: false, error: message };
      } finally {
        this._finishOperation();
      }
    }
    // ----------------------------------------------------------------------- //
    // 单页处理
    // ----------------------------------------------------------------------- //
    async quickSolve() {
      if (this._disposed) return { ok: false, error: "工作台已关闭" };
      this.refreshPageKind();
      this._recoverFromWaitingLogin(true);
      if (!PLAYER_KINDS.has(this._pageKind)) {
        const message = "当前页面不支持「处理当前页」，请进入播放器 / 内容页后再试";
        this._logger.warn(message);
        return { ok: false, error: message };
      }
      if (this._session.running) {
        const message = "批量处理进行中，请先停止后再单独处理当前页";
        this._logger.warn(message);
        return { ok: false, error: message };
      }
      if (!this._begin("quick")) {
        return { ok: false, error: "当前操作进行中" };
      }
      this._beginStudyTime();
      const signal = this._abort?.signal;
      this._session.startQuick();
      setBackgroundGuardEventAllowance(this._win, false);
      this._logger.info("开始处理当前页面…");
      try {
        const result = await this._solveCurrentPage(signal);
        if (signal?.aborted) {
          this._status = "已停止";
          this._logger.warn("已停止当前页面处理");
          return { ok: false, error: "已停止" };
        }
        if (result.outcome === "done") {
          const suffix = typeof result.score === "number" ? `，得分 ${result.score}` : result.self_submitted ? "，本页无需计分" : "，本次未读到成绩";
          this._logger.success(`当前页面处理完成${suffix}`);
          this._status = "就绪";
          return { ok: true };
        }
        if (String(result.outcome).startsWith("skipped")) {
          this._logger.warn(`当前页面已跳过（${result.reason || result.outcome}）`);
          this._status = "就绪";
          return { ok: true, error: result.reason };
        }
        const message = result.reason || "当前页面未处理完成";
        this._error = message;
        this._status = "需要检查";
        this._logger.error(`当前页面处理失败：${message}`);
        return { ok: false, error: message };
      } catch (error) {
        if (signal?.aborted) {
          this._status = "已停止";
          return { ok: false, error: "已停止" };
        }
        const message = errorMessage2(error);
        this._error = message;
        this._status = "需要检查";
        this._logger.error("处理当前页面异常", error);
        return { ok: false, error: message };
      } finally {
        this._session.stop();
        setBackgroundGuardEventAllowance(this._win, true);
        this._finishOperation();
      }
    }
    // ----------------------------------------------------------------------- //
    // 批量处理
    // ----------------------------------------------------------------------- //
    async startBatch() {
      if (this._disposed) return { ok: false, error: "工作台已关闭" };
      this.refreshPageKind();
      this._recoverFromWaitingLogin(true);
      if (this._operation) return { ok: false, error: "当前操作进行中" };
      if (!this._session.selectedIds.length) {
        const message = "请先选择至少一项任务";
        this._logger.warn(message);
        return { ok: false, error: message };
      }
      if (!this._claimOwnership()) {
        const message = "另一个标签页正在执行批量任务，请等待其完成或关闭该标签页";
        this._logger.warn(message);
        return { ok: false, error: message };
      }
      const directoryUrl = this._directoryUrl();
      if (!directoryUrl) {
        this._session.releaseOwnership(this.tabId);
        const message = "无法定位课程目录地址，请先扫描任务或从目录页开始";
        this._logger.error(message);
        this._status = "需要检查";
        this._error = message;
        this.notify();
        return { ok: false, error: message };
      }
      this._session.startBatch(directoryUrl);
      this._ensureRunOperation();
      this._status = "正在处理";
      this._error = "";
      this._logger.info(`开始批量处理，已选 ${this._session.selectedIds.length} 项任务`);
      this._beginStudyTime();
      this.notify();
      if (this._pageKind === "ucloud_directory") {
        await this._resumeFromDirectory();
      } else {
        this._logger.info(`返回课程目录继续执行：${directoryUrl}`);
        this._navigate(directoryUrl);
      }
      return { ok: true };
    }
    stop() {
      if (this._disposed) return { ok: true };
      this._stopRequested = true;
      if (this._operation) {
        this._status = "正在停止";
        this.notify();
      }
      try {
        this._abort?.abort();
      } catch {
      }
      const frame = this._activeFrameWindow;
      if (this._bridgeHost && frame) {
        void this._bridgeHost.call(frame, "stop", null, 1200).catch(() => void 0);
      }
      this._session.stop();
      this._stopHeartbeat();
      this._stopRelay();
      setBackgroundGuardEventAllowance(this._win, true);
      this._operation = null;
      this._abort = null;
      this._status = "已停止";
      this._logger.warn("已请求停止当前操作");
      this.notify();
      return { ok: true };
    }
    // ----------------------------------------------------------------------- //
    // 学习时长守护
    // ----------------------------------------------------------------------- //
    /** 课程类型判定用的标题：`document.title`（U 校园标题带「视听说教程」「读写教程」）。 */
    _studyTitle() {
      return String(this._doc?.title ?? "");
    }
    /** 批量开始：起心跳记账、挂右下角进度卡片、把目标写进日志。 */
    _beginStudyTime() {
      if (this._studyAnnounced) {
        this._study.setConfig(this._config);
        this._study.mountPanel(() => this._stopStudyPace());
        return;
      }
      this._studyAnnounced = true;
      if (!this._study.enabled) {
        this._logger.info("学习时长守护已关闭，只按实际作答耗时记录");
        return;
      }
      this._study.setConfig(this._config);
      this._study.startTicking();
      this._study.mountPanel(() => this._stopStudyPace());
      this._logger.info(
        `学习时长目标：${this._study.describe()}（策略：${this._study.strategy === "spread" ? "摊到每个任务" : "任务后挂机补时"}）`
      );
    }
    /**
     * 每个任务开始前按「剩余目标 ÷ 剩余任务」停留。
     * 停留期间状态显示「补学习时长」，面板实时显示今日累计。
     */
    async _studyPad(signal) {
      if (!this._study.enabled || this._study.strategy !== "spread") return;
      const pending = this._session.selectedIds.length;
      const padMs = this._study.planPadMs(pending);
      if (padMs < 5e3) return;
      const previous = this._status;
      this._status = "补学习时长";
      this.notify();
      try {
        await this._study.pad(padMs, { signal, phase: "任务前停留" });
      } finally {
        if (!signal?.aborted) {
          this._status = previous;
          this.notify();
        }
      }
    }
    _studyShouldKeepAlive() {
      if (!this._study.enabled) return false;
      if (this._config.study_time_keepalive === false) return false;
      return this._study.remainingMs > 0;
    }
    /** 任务全部完成后仍不达标：停在当前页挂机补时，右下角卡片可随时结束。 */
    async _runStudyKeepAlive() {
      if (!this._abort) this._abort = new AbortController();
      const signal = this._abort.signal;
      this._operation = "run";
      this._status = "补学习时长";
      this.notify();
      this._study.mountPanel(() => this._stopStudyPace());
      const done = await this._study.keepAlive(signal);
      if (signal.aborted || this._stopRequested) {
        this._finishBatch(
          `已结束补时，今日学习时长还差 ${formatDuration(this._study.remainingMs)}`,
          "warning"
        );
        return;
      }
      if (done) {
        this._finishBatch("任务已全部完成，今日学习时长已达标");
        return;
      }
      this._finishBatch(
        `任务已全部完成，学习时长还差 ${formatDuration(this._study.remainingMs)}`,
        "warning"
      );
    }
    /** 面板上的「结束补时」/ 用户点停止时调用。 */
    _stopStudyPace() {
      this._stopRequested = true;
      try {
        this._abort?.abort();
      } catch {
      }
      this._study.destroyPanel();
    }
    _ensureRunOperation() {
      if (!this._operation) {
        this._operation = "run";
        this._abort = new AbortController();
      }
      this._startHeartbeat();
    }
    async _resumeFromDirectory() {
      if (this._disposed || !this._session.running) return;
      if (this._relayBusy) return;
      if (!this._claimOwnership()) {
        this._logger.warn("另一个标签页正在执行批量任务，本页暂不自动续跑");
        if (!this._operation) this._operation = "run";
        this._status = "正在处理";
        this._startRelay();
        this.notify();
        return;
      }
      this._ensureRunOperation();
      if (this._operation !== "run") this._operation = "run";
      this._status = "正在处理";
      this.notify();
      this._relayBusy = true;
      try {
        const signal = this._abort?.signal;
        let opened = false;
        while (!this._disposed && !signal?.aborted) {
          const task = this._nextBatchTask();
          if (!task) break;
          const taskId = String(task.id);
          const state = this._session.state;
          const keepRetry = state.activeTaskId === taskId && state.activeTaskRetries > 0;
          this._session.setActiveTask(
            taskId,
            keepRetry ? state.activeTaskRetries : 0,
            keepRetry ? state.activeTaskRetryHint : ""
          );
          this._logger.info(`准备处理：${task.l1_title || task.display}`);
          let result = "skipped";
          try {
            result = await this._openTaskFn(task, {
              config: this._config,
              logger: this._logger,
              doc: this._doc,
              win: this._win,
              signal
            });
          } catch (error) {
            this._logger.error(`打开任务异常：${task.l1_title || task.display}`, error);
          }
          if (this._disposed) return;
          if (result === "opened") {
            opened = true;
            this._logger.info(`已打开任务：${task.l1_title || task.display}`);
            break;
          }
          if (result === "not_ready") {
            this._session.setActiveTask("");
            const message = "课程目录未加载完成，已保留已选任务，请等待页面加载后重试";
            this._error = message;
            this._status = "需要检查";
            this._logger.error(message);
            this._stopHeartbeat();
            this._stopRelay();
            this._session.stop();
            this._operation = null;
            this._abort = null;
            this._stopRequested = false;
            this.notify();
            return;
          }
          if (signal?.aborted || this._stopRequested) {
            if (this._disposed) return;
            this._session.setActiveTask("");
            break;
          }
          this._session.setActiveTask("");
          if (result === "not_opened") {
            try {
              await sleep(1500, signal);
            } catch {
            }
            if (this._disposed) return;
            this._session.markTaskFailed(taskId);
            this._logger.warn(
              `点击后页面仍未打开任务，已记失败并继续下一个：${task.l1_title || task.display}`
            );
            continue;
          }
          this._session.markTaskSkipped(taskId, "open_failed");
          this._logger.warn(`打开任务失败，已跳过：${task.l1_title || task.display}`);
        }
        if (signal?.aborted || this._stopRequested) {
          this._operation = null;
          this._status = "已停止";
          this.notify();
          return;
        }
        if (!opened) {
          this._finishBatch("全部已选任务处理完成");
          return;
        }
        this._session.releaseOwnership(this.tabId);
        this._stopHeartbeat();
        this._startRelay();
        this.notify();
      } finally {
        this._relayBusy = false;
      }
    }
    _nextBatchTask() {
      const state = this._session.state;
      const selected = new Set(state.selectedIds);
      const failed = new Set(state.failedIds);
      return state.tasks.find((task) => {
        const id = String(task.id);
        return selected.has(id) && !failed.has(id);
      }) ?? null;
    }
    /** 当前锁是否被**其他**活跃标签页持有。 */
    _ownedByOtherTab() {
      const owner = this._session.state.ownerTabId;
      if (!owner || owner === this.tabId) return false;
      return this._session.isOwnedBy(owner, this._ownershipTtlMs);
    }
    _startRelay() {
      if (this._relayTimer !== null || this._relayPollMs <= 0) return;
      this._relayTimer = setInterval(() => {
        if (this._disposed) {
          this._stopRelay();
          return;
        }
        this._session.load();
        if (!this._session.running || this._session.mode !== "batch") {
          this._stopRelay();
          this._stopHeartbeat();
          if (this._status === "正在处理") {
            this._status = "就绪";
            this._error = "";
          }
          this.notify();
          return;
        }
        if (this._ownedByOtherTab()) {
          this._logger.info("执行权已交给其他标签页，本页停止接力");
          this._stopRelay();
          this._stopHeartbeat();
          this.notify();
          return;
        }
        if (this._relayBusy || this._operation !== "run") return;
        const state = this._session.state;
        if (state.activeTaskId) {
          const activeTask = state.tasks.find(
            (task) => String(task.id) === state.activeTaskId
          );
          const stillSelected = Boolean(activeTask) && state.selectedIds.includes(state.activeTaskId);
          if (stillSelected && !state.failedIds.includes(state.activeTaskId)) {
            const stale = this._relayWatchdogMs > 0 && this._session.now - state.updatedAt > this._relayWatchdogMs;
            if (!stale) {
              return;
            }
            this._logger.warn("当前任务长时间无进展，重新尝试打开");
            this._session.setActiveTask("");
          }
        }
        if (!this._claimOwnership()) return;
        void this._resumeFromDirectory();
      }, this._relayPollMs);
    }
    _stopRelay() {
      if (this._relayTimer !== null) {
        clearInterval(this._relayTimer);
        this._relayTimer = null;
      }
    }
    async _runActiveBatchTask() {
      const task = this._activeTask();
      if (!task) {
        this._logger.warn("批量会话中的当前任务已不存在，已清理运行态");
        this._session.setActiveTask("");
        this._session.stop();
        this.notify();
        return;
      }
      if (!this._session.selectedIds.includes(String(task.id))) {
        this._logger.warn("当前任务已完成或未勾选，跳过并继续下一项");
        this._session.setActiveTask("");
        this._ensureRunOperation();
        this._continueAfterTask();
        return;
      }
      let owned = this._claimOwnership();
      if (!owned) {
        for (let attempt = 0; attempt < 4 && !owned; attempt += 1) {
          await this._sleepFn(250);
          if (this._disposed) return;
          owned = this._claimOwnership();
        }
      }
      if (!owned) {
        for (let attempt = 0; attempt < 2 && !owned; attempt += 1) {
          await this._sleepFn(250);
          if (this._disposed) return;
          this._session.load();
          if (!this._session.running) {
            this._status = "就绪";
            this._stopHeartbeat();
            this._logger.info("批量会话已由其他标签页结束，本页同步为就绪");
            this.notify();
            return;
          }
          owned = this._claimOwnership();
        }
      }
      if (!owned) {
        const reason = this._ownedByOtherTab() ? `另一个标签页（${this._session.state.ownerTabId || "未知"}）正在执行该批量任务，本页不重复执行` : "未能取得批量执行权，本页不重复执行";
        this._logger.warn(`${reason}；若该标签页已关闭，请回到课程目录点击「开始处理」重新接力`);
        this._error = reason;
        this._status = "需要检查";
        this._stopHeartbeat();
        this.notify();
        return;
      }
      this._ensureRunOperation();
      this._beginStudyTime();
      this._status = "正在处理";
      this.notify();
      setBackgroundGuardEventAllowance(this._win, false);
      const signal = this._abort?.signal;
      try {
        if (this._playerReadyDelayMs > 0) {
          this._logger.info(`${this._playerReadyDelayMs} ms 后开始处理播放器任务…`);
          await this._sleepFn(this._playerReadyDelayMs);
        }
        await this._studyPad(signal);
        await this._executeAndRecord(task, signal);
      } catch (error) {
        if (!signal?.aborted) {
          this._logger.error(`处理任务异常：${task.l1_title || task.display}`, error);
          this._session.markTaskFailed(String(task.id));
          this._session.setActiveTask("");
        }
      } finally {
        if (signal?.aborted || this._stopRequested) {
          this._operation = null;
          this._status = "已停止";
          this._stopHeartbeat();
          this.notify();
          return;
        }
        if (this._retryNavigationPending) {
          this._retryNavigationPending = false;
          return;
        }
        this._continueAfterTask();
      }
    }
    async _executeAndRecord(task, signal) {
      const taskId = String(task.id);
      this._logger.info(`开始处理：${task.l1_title || task.display}`);
      while (!signal?.aborted && !this._disposed) {
        const result = await this._solveCurrentPage(signal);
        if (signal?.aborted || this._stopRequested) return;
        if (result.outcome === "done") {
          const types = result.question_types ?? [];
          let score = typeof result.score === "number" && Number.isFinite(result.score) ? result.score : readPageScore(this._analysisDoc());
          const recordFromTypes = types.some(
            (type) => ["RECORD", "ORAL_ALOUD", "MY_VOICE_TEXT"].includes(String(type).toUpperCase())
          );
          const recordFromPage = types.length === 0 && this._pageHasRecordQuestion(this._analysisDoc());
          if (score === null && (recordFromTypes || recordFromPage) && !result.self_submitted) {
            score = await this._pollRecordScore(signal);
          }
          const nonGradedTypes = /* @__PURE__ */ new Set([
            "VIDEO",
            "AUDIO",
            "VOCABULARY_FLASHCARD",
            "DISCUSSION_BOARD",
            "SELF_CHECK"
          ]);
          const skipScoreCheck = task.is_scored === false || task.is_scored !== true && types.length > 0 && types.every((type) => nonGradedTypes.has(type));
          const abnormal = skipScoreCheck ? false : this._isScoreAbnormal(score, types);
          const retries = this._session.state.activeTaskRetries;
          if (abnormal && retries < 3) {
            const hint = result.analysis || readAnswerAnalysis(this._analysisDoc());
            this._session.setActiveTask(taskId, retries + 1, hint);
            this._logger.warn(
              `得分 ${score ?? "未知"} 低于目标，读取答案解析后重做（第 ${retries + 1}/3 次）`
            );
            if (hint) this._logger.info(`重做参考：${hint.slice(0, 160)}`);
            const directoryUrl = this._session.state.directoryUrl || this._directoryUrl();
            if (!directoryUrl) {
              this._logger.warn("无法定位课程目录，无法返回重做；按当前成绩记录异常");
              this._session.markTaskDone(taskId, score, abnormal);
              this._logger.log(
                `已完成：${task.l1_title || task.display}，得分 ${score}（红标：得分异常）`,
                "warning"
              );
              this.notify();
              return;
            }
            this._logger.info(`返回课程目录重新进入该任务重做：${directoryUrl}`);
            this._operation = null;
            this._abort = null;
            this._retryNavigationPending = true;
            this._session.releaseOwnership(this.tabId);
            this._stopHeartbeat();
            this.notify();
            this._navigate(directoryUrl);
            return;
          }
          this._session.markTaskDone(taskId, score, abnormal);
          const scoreText2 = typeof score === "number" ? `，得分 ${score}` : result.self_submitted ? "，本页无需计分" : "，本次未读到成绩";
          this._logger.log(
            `已完成：${task.l1_title || task.display}${scoreText2}${abnormal ? "（红标：得分异常）" : ""}`,
            abnormal ? "warning" : "success"
          );
          this.notify();
          return;
        }
        if (String(result.outcome).startsWith("skipped")) {
          this._session.markTaskSkipped(taskId, String(result.outcome));
          this._logger.warn(
            `已跳过：${task.l1_title || task.display}（${result.reason || result.outcome}）`
          );
          this.notify();
          return;
        }
        this._session.markTaskFailed(taskId);
        this._session.setActiveTask("");
        const reason = String(result.reason ?? "未知原因");
        this._logger.error(
          `未确认完成，已保留勾选：${task.l1_title || task.display}（${reason}）`
        );
        this.notify();
        return;
      }
    }
    _continueAfterTask() {
      if (!this._session.running) {
        this._operation = null;
        this._status = "已停止";
        this._stopHeartbeat();
        this.notify();
        return;
      }
      const next = this._nextBatchTask();
      if (!next) {
        if (this._studyShouldKeepAlive()) {
          void this._runStudyKeepAlive();
          return;
        }
        this._finishBatch("全部已选任务处理完成");
        return;
      }
      const directoryUrl = this._session.state.directoryUrl || this._directoryUrl();
      if (!directoryUrl) {
        this._stopRequested = true;
        this._finishBatch("无法定位课程目录，批量处理已结束", "error");
        return;
      }
      this._logger.info(`返回课程目录继续下一项：${next.l1_title || next.display}`);
      this._operation = null;
      this._abort = null;
      this._session.handoff(this.tabId);
      this._stopHeartbeat();
      setBackgroundGuardEventAllowance(this._win, true);
      this.notify();
      this._navigate(directoryUrl);
    }
    _finishBatch(message, level = "success") {
      this._study.destroyPanel();
      this._stopHeartbeat();
      this._stopRelay();
      setBackgroundGuardEventAllowance(this._win, true);
      const failedCount = this._session.failedIds.length;
      this._session.stop();
      this._operation = null;
      this._abort = null;
      this._status = this._stopRequested ? "已停止" : "就绪";
      this._stopRequested = false;
      this._logger.log(message, level);
      if (failedCount) {
        this._logger.warn(
          `${failedCount} 项任务未确认完成，勾选已保留；再次点击「开始处理」即可续跑`
        );
      }
      this.notify();
    }
    // ----------------------------------------------------------------------- //
    // 任务选择
    // ----------------------------------------------------------------------- //
    setSelection(ids, selected) {
      if (this._operation) {
        return { ok: false, error: "请先停止当前操作，再调整任务" };
      }
      this._session.setSelection(ids, selected);
      this.notify();
      return { ok: true };
    }
    selectTasks(mode, ids) {
      if (this._operation) {
        return { ok: false, error: "请先停止当前操作，再调整任务" };
      }
      this._session.selectTasks(mode, ids);
      this.notify();
      return { ok: true };
    }
    setExcludeUngraded(enabled) {
      if (this._operation) {
        return { ok: false, error: "请先停止当前操作，再调整任务" };
      }
      this._session.setExcludeUngraded(enabled);
      this._config.exclude_ungraded = Boolean(enabled);
      try {
        saveConfig(this._config);
      } catch {
      }
      this.notify();
      return { ok: true };
    }
    // ----------------------------------------------------------------------- //
    // 配置 / 接口 / 缓存
    // ----------------------------------------------------------------------- //
    updateConfig(partial) {
      let next;
      try {
        next = validateConfig({ ...this._config, ...partial });
        if (next.answer_api_host) validateAnswerApiHost(next.answer_api_host);
      } catch (error) {
        const message = errorMessage2(error);
        this._logger.error("配置校验失败", error);
        this.notify();
        return { ok: false, error: message };
      }
      try {
        saveConfig(next);
      } catch (error) {
        const message = errorMessage2(error);
        this._logger.error("配置保存失败", error);
        this.notify();
        return { ok: false, error: message };
      }
      const cacheToggled = next.answer_api_cache !== this._config.answer_api_cache;
      this._config = next;
      this._logger.setConfig(next);
      this._study.setConfig(next);
      this._aiClient = this._aiClientOverride !== void 0 ? this._aiClientOverride : this._createAiClient(next);
      if (cacheToggled) {
        this._answerCache = new AnswerCache({ enabled: next.answer_api_cache });
      }
      this._answerProvider = new OfficialAnswerProvider(next, {
        cache: this._answerCache,
        log: (message) => this._logger.log(message),
        document: this._doc,
        win: this._win,
        openId: liveOpenId(this._win)
      });
      this._accuracy = AccuracyController.fromConfigValue(next.target_accuracy);
      if (this._session.state.excludeUngraded !== next.exclude_ungraded) {
        this._session.setExcludeUngraded(next.exclude_ungraded);
      }
      this._notifyIframeConfig(next);
      if (!isAiConfigured(next)) {
        this._apiStatus = "未配置 API";
        this._apiOk = false;
        this._apiFail = false;
      } else if (this._apiStatus === "未配置 API") {
        this._apiStatus = "未检测";
        this._apiOk = false;
        this._apiFail = false;
      }
      this._logger.success("配置已保存并即时生效");
      this.notify();
      return { ok: true };
    }
    async testApiConnection() {
      if (this._apiTesting) {
        return {
          ok: false,
          apiOk: this._apiOk,
          apiFail: this._apiFail,
          apiStatus: "检测中…",
          error: "正在检测接口，请稍候"
        };
      }
      const client = this._aiClient;
      if (!client || !isAiConfigured(this._config)) {
        this._apiStatus = "未配置 API";
        this._apiOk = false;
        this._apiFail = false;
        this._logger.info("模型接口检测：未配置 API，跳过检测");
        this.notify();
        return { ok: true, apiOk: false, apiFail: false, apiStatus: this._apiStatus };
      }
      this._apiTesting = true;
      this._apiStatus = "检测中…";
      this._apiOk = false;
      this._apiFail = false;
      this.notify();
      try {
        const result = await client.testConnection(15);
        this._apiStatus = result.apiStatus;
        this._apiOk = result.apiOk;
        this._apiFail = result.apiFail;
        this._logger.log(
          `模型接口检测：${result.apiStatus}`,
          result.apiOk ? "success" : result.apiFail ? "warning" : "info"
        );
        return result;
      } catch (error) {
        this._apiStatus = `接口连不上 · ${error instanceof Error ? error.name : "Error"}`;
        this._apiOk = false;
        this._apiFail = true;
        this._logger.error("模型接口检测异常", error);
        return {
          ok: false,
          apiOk: false,
          apiFail: true,
          apiStatus: this._apiStatus,
          error: errorMessage2(error)
        };
      } finally {
        this._apiTesting = false;
        this.notify();
      }
    }
    clearAnswerCache() {
      let cleared = this._answerCache.clear();
      if (!cleared) {
        const storageKey = this._answerCache.storageKey;
        cleared = new AnswerCache({ enabled: true, storageKey }).clear();
      }
      this._logger.log(
        cleared ? "已清除官方答案缓存" : "答案缓存为空或不可用",
        cleared ? "success" : "info"
      );
      this.notify();
      return cleared;
    }
    clearLogs() {
      this._logger.clear();
      this.notify();
    }
    dispose() {
      if (this._disposed) return;
      this._disposed = true;
      this._stopRequested = true;
      this._study.dispose();
      try {
        this._abort?.abort();
      } catch {
      }
      this._stopHeartbeat();
      this._stopRelay();
      setBackgroundGuardEventAllowance(this._win, true);
      if (this._session.mode === "quick") {
        this._session.stop();
      } else {
        this._session.releaseOwnership(this.tabId);
      }
      this._bridgeLogOff?.();
      this._bridgeLogOff = null;
      this._bridgeHost?.dispose();
      this._bridgeHost = null;
      this._unsubscribeLogger();
      this._listeners.clear();
      this._operation = null;
      this._abort = null;
    }
    // ----------------------------------------------------------------------- //
    // 内部执行
    // ----------------------------------------------------------------------- //
    _begin(operation) {
      if (this._disposed) return false;
      if (this._operation) {
        this._logger.warn("当前操作进行中，请先停止或等待完成");
        return false;
      }
      this._operation = operation;
      this._error = "";
      this._status = operation === "scan" || operation === "scan_unit" ? "正在扫描" : "正在处理";
      this._stopRequested = false;
      this._abort = new AbortController();
      this.notify();
      return true;
    }
    _finishOperation() {
      const stopped = this._stopRequested;
      this._operation = null;
      this._abort = null;
      this._stopRequested = false;
      if (this._status !== "需要检查") {
        this._status = stopped ? "已停止" : "就绪";
      }
      this.notify();
    }
    _activeTask() {
      const state = this._session.state;
      return state.tasks.find((task) => String(task.id) === state.activeTaskId) ?? null;
    }
    _directoryUrl() {
      const href = currentHref3(this._win);
      if (href && (DIRECTORY_ROUTE_RE.test(href) || hasDirectoryContainers(this._doc))) {
        return href;
      }
      const stored = this._session.state.directoryUrl;
      const [resource] = playerDirectoryTarget(href);
      if (resource) {
        return directoryUrlForResource(resource, stored, sourceCallbackUrl(href));
      }
      if (stored) return stored;
      const taskUrl = this._session.state.tasks.find((task) => task._directory_url)?._directory_url;
      return typeof taskUrl === "string" ? taskUrl : "";
    }
    _navigate(url) {
      const target = String(url ?? "").trim();
      if (!target) return;
      try {
        if (this._navigateFn) {
          this._navigateFn(target);
          return;
        }
        this._win?.location?.assign(target);
      } catch (error) {
        this._logger.error(`页面跳转失败：${target}`, error);
        this._error = errorMessage2(error);
        this._status = "需要检查";
      }
    }
    _claimOwnership() {
      return this._session.claimOwnership(this.tabId, this._ownershipTtlMs);
    }
    _startHeartbeat() {
      if (this._heartbeatMs <= 0 || this._heartbeatTimer !== null) return;
      this._heartbeatTimer = setInterval(() => {
        if (this._disposed) {
          this._stopHeartbeat();
          return;
        }
        if (!this._session.running && !this._operation) {
          this._stopHeartbeat();
          return;
        }
        if (!this._session.touchOwnership(this.tabId)) {
          this._logger.warn("批量执行权已转移到其他标签页，本页停止自动续跑");
          this._stopHeartbeat();
        }
      }, this._heartbeatMs);
    }
    _stopHeartbeat() {
      if (this._heartbeatTimer !== null) {
        clearInterval(this._heartbeatTimer);
        this._heartbeatTimer = null;
      }
    }
    async _solveCurrentPage(signal) {
      switch (this._pageKind) {
        case "player_v2":
          return this._solveV2(signal);
        case "player_v3_shell":
          return this._solveV3Shell(signal);
        case "player_v3_frame":
        case "player_v3_quiz_frame": {
          const doc = this._doc;
          if (!doc) return { outcome: "error", reason: "无法定位当前文档" };
          return this._solveV3Document(doc, this._win, signal);
        }
        default:
          return {
            outcome: "error",
            reason: `当前页面（${PAGE_LABELS[this._pageKind] ?? this._pageKind}）不支持作答`
          };
      }
    }
    async _solveV2(signal) {
      const doc = this._doc;
      if (!doc) return { outcome: "error", reason: "无法定位当前文档" };
      const orchestrator = this._createOrchestrator(doc, this._win, signal);
      const url = currentHref3(this._win);
      const result = await orchestrator.solveV2Task({
        doc,
        win: this._win,
        url,
        urlCandidates: uniqueUrls([url]),
        openId: liveOpenId(this._win),
        signal,
        autoSubmit: this._config.auto_submit,
        retryHint: this._session.state.activeTaskRetryHint
      });
      const score = result.outcome === "done" ? result.score ?? readPageScore(doc) : result.score ?? null;
      return {
        outcome: result.outcome,
        score,
        reason: result.reason,
        question_types: result.question_types ?? [],
        analysis: result.outcome === "done" ? readAnswerAnalysis(doc) : "",
        self_submitted: result.self_submitted === true
      };
    }
    /**
     * 任务范围计划：批处理走 iframe.src 锚点（fail closed），
     * 仅「快速处理当前页」允许用视口。
     */
    _scopePlanFor(frame) {
      if (this._session.mode !== "batch") {
        return { mode: "visible", anchor: "", taskName: "" };
      }
      const task = this._activeTask();
      const taskName = task ? String(task.l1_title || task.display || "") : "";
      return { mode: "anchor", anchor: anchorOfFrame(frame), taskName };
    }
    _v3UrlCandidates(frame, frameWin) {
      return uniqueUrls([
        currentHref3(this._win),
        String(frame?.getAttribute?.("src") ?? ""),
        safeFrameHref(frameWin ?? null)
      ]);
    }
    /** 新版任务在 `/course-v3:` 下必须有锚点，否则报错不执行。 */
    _assertAnchorPlan(plan, frameSrc = "") {
      const route = currentHref3(this._win);
      if (plan.mode !== "anchor") return "";
      if (plan.anchor) return "";
      if (/\/course-v3:/.test(route) || /\/course-v3:/.test(frameSrc)) {
        return "新版任务没有明确的正文锚点";
      }
      return "";
    }
    async _solveV3Shell(signal) {
      const doc = this._doc;
      if (!doc) return { outcome: "error", reason: "无法定位当前文档" };
      const frame = await this._waitPublishIframe(signal);
      if (!frame) {
        if (!this._shellHasGroups(doc)) {
          const reason = "v3 内容 iframe 未加载完成";
          this._logger.error(`无法确认当前任务范围：${reason}`);
          return { outcome: "error", reason };
        }
        return this._solveV3Document(doc, this._win, signal, {
          plan: this._scopePlanFor(null)
        });
      }
      const plan = this._scopePlanFor(frame);
      const planError = this._assertAnchorPlan(
        plan,
        String(frame.getAttribute("src") ?? "")
      );
      if (planError) {
        this._logger.error(`无法确认当前任务范围：${planError}`);
        return { outcome: "error", reason: planError };
      }
      let frameDoc = null;
      let frameWin = null;
      try {
        frameDoc = frame.contentDocument;
        frameWin = frame.contentWindow;
      } catch {
        frameDoc = null;
        frameWin = null;
      }
      const urlCandidates = this._v3UrlCandidates(frame, frameWin);
      const openId = liveOpenId(this._win);
      if (frameDoc && this._isFrameDocReady(frameDoc)) {
        return this._solveV3Document(frameDoc, frameWin, signal, {
          frame,
          plan,
          urlCandidates,
          openId
        });
      }
      if (frameWin) {
        return this._solveV3ThroughBridge(frameWin, signal, {
          plan,
          urlCandidates,
          openId
        });
      }
      this._logger.warn("无法读取 v3 内容 iframe，也未拿到可通信窗口");
      return { outcome: "error", reason: "v3 内容 iframe 未加载完成" };
    }
    /** 外壳 / 同源 iframe 文档是否已可读（`body` 已建立且不再是 `loading`）。 */
    _isFrameDocReady(doc) {
      return Boolean(doc.body) && doc.readyState !== "loading";
    }
    _shellHasGroups(doc) {
      try {
        return Boolean(doc.querySelector("[data-ipublish-question-group-type]"));
      } catch {
        return false;
      }
    }
    /**
     * P0-2：轮询等待 `findPublishIframe` 出现并完成初始加载。
     *
     * 同源可读 `contentDocument` 时额外要求 `body` 已建立且 `readyState !== 'loading'`；
     * 跳域（contentDocument 恒 `null`）交给 `_waitBridgeReady` 握手判断。
     */
    async _waitPublishIframe(signal, timeoutMs = this._iframeWaitMs) {
      const started = Date.now();
      for (; ; ) {
        const frame = findPublishIframe(this._doc);
        if (frame && this._frameDocLooksReady(frame)) return frame;
        if (this._disposed || signal?.aborted) return null;
        if (Date.now() - started >= timeoutMs) {
          if (frame) {
            this._logger.warn("v3 内容 iframe 已挂载但文档仍在加载，已放弃等待");
          } else {
            this._logger.warn(`等待 v3 内容 iframe 超时（${timeoutMs} ms）`);
          }
          return null;
        }
        await this._sleepFn(this._iframePollMs);
      }
    }
    _frameDocLooksReady(frame) {
      const src = String(frame.getAttribute("src") ?? "").trim().toLowerCase();
      if (!src || src === "about:blank") return false;
      let frameDoc = null;
      try {
        frameDoc = frame.contentDocument;
      } catch {
        frameDoc = null;
      }
      if (!frameDoc) return true;
      const readyState = String(frameDoc.readyState ?? "").toLowerCase();
      if (readyState === "loading" || readyState === "uninitialized" || !frameDoc.body) {
        return false;
      }
      if (String(frameDoc.URL ?? "").toLowerCase() === "about:blank") {
        return frameDoc.body.children.length > 0;
      }
      return true;
    }
    /**
     * P0-3：等子 iframe 的 `FrameBridgeChild` 真正注册完成。
     *
     * 子端在 `DOMContentLoaded` 才 `registerHandler`；父端若直接发第一条
     * `solvePublishTask`，消息会被静默丢弃 →host.call 卡到 30 分钟超时。
     */
    async _waitBridgeReady(frameWin, signal, timeoutMs = this._bridgeReadyTimeoutMs) {
      const host = this._ensureBridgeHost();
      if (!host) return false;
      const started = Date.now();
      for (; ; ) {
        if (this._disposed || signal?.aborted) return false;
        try {
          await host.call(frameWin, "ping", null, {
            timeoutMs: this._bridgePingTimeoutMs,
            signal
          });
          return true;
        } catch {
        }
        if (this._disposed || signal?.aborted) return false;
        if (Date.now() - started >= timeoutMs) return false;
        await this._sleepFn(this._bridgePingPollMs);
      }
    }
    async _solveV3ThroughBridge(frameWin, signal, extra = {}) {
      const host = this._ensureBridgeHost();
      if (!host) return { outcome: "error", reason: "无法建立 iframe 通信桥" };
      const plan = extra.plan ?? this._scopePlanFor(null);
      const urlCandidates = extra.urlCandidates ?? this._v3UrlCandidates(null, frameWin);
      this._activeFrameWindow = frameWin;
      try {
        const ready = await this._waitBridgeReady(frameWin, signal);
        if (!ready) {
          const reason = "内容 iframe 通信桥未就绪";
          this._logger.error(`无法与内容 iframe 通信：${reason}`);
          return { outcome: "error", reason };
        }
        this._logger.info("通过 FrameBridge 向内容 iframe 下发作答任务");
        const result = await host.call(
          frameWin,
          "solvePublishTask",
          {
            config: { ...this._config },
            autoSubmit: this._config.auto_submit,
            publishQuiz: false,
            scopeMode: plan.mode,
            scopeAnchor: plan.anchor,
            taskName: plan.taskName,
            urlCandidates,
            openId: extra.openId ?? liveOpenId(this._win),
            retryHint: this._session.state.activeTaskRetryHint
          },
          { timeoutMs: BRIDGE_SOLVE_TIMEOUT_MS, signal }
        );
        return {
          outcome: result.outcome ?? "error",
          score: result.score ?? null,
          reason: result.reason,
          question_types: result.question_types ?? [],
          analysis: result.analysis
        };
      } finally {
        this._activeFrameWindow = null;
      }
    }
    /** 跨域单元测试 iframe：复用已注册的 `solvePublishQuiz` bridge handler。 */
    async _solveQuizFrameThroughBridge(frameWin, signal) {
      const host = this._ensureBridgeHost();
      if (!host) return false;
      const plan = this._scopePlanFor(findPublishIframe(this._doc));
      try {
        const result = await host.call(
          frameWin,
          "solvePublishQuiz",
          {
            config: { ...this._config },
            scopeMode: plan.mode,
            scopeAnchor: plan.anchor,
            taskName: plan.taskName,
            urlCandidates: this._v3UrlCandidates(null, frameWin),
            openId: liveOpenId(this._win),
            retryHint: this._session.state.activeTaskRetryHint
          },
          { timeoutMs: BRIDGE_SOLVE_TIMEOUT_MS, signal }
        );
        return result?.ok === true || result?.outcome === "done";
      } catch (error) {
        this._logger.warn(`跨域单元测试子页面调用失败：${errorMessage2(error)}`);
        return false;
      }
    }
    /** 单元测试确认弹窗渲染在外壳 / 父文档时，在顶层点击「确 定」。 */
    async _confirmQuizInShell() {
      const docs = [];
      if (this._doc) docs.push(this._doc);
      const frame = findPublishIframe(this._doc);
      if (frame) {
        try {
          if (frame.contentDocument) docs.push(frame.contentDocument);
        } catch {
        }
      }
      for (const doc of docs) {
        try {
          const button = findVisibleConfirmButton(doc);
          if (button && safeClick(button, this._win)) return true;
        } catch {
        }
      }
      return false;
    }
    async _solveV3Document(doc, win, signal, extra = {}) {
      const plan = extra.plan ?? this._scopePlanFor(extra.frame ?? null);
      const planError = this._assertAnchorPlan(
        plan,
        String(extra.frame?.getAttribute?.("src") ?? "")
      );
      if (planError) {
        this._logger.error(`无法确认当前任务范围：${planError}`);
        return { outcome: "error", reason: planError };
      }
      let scope;
      try {
        scope = await resolveTaskScope(doc, win, plan, { sleepFn: this._sleepFn });
      } catch (error) {
        const message = errorMessage2(error);
        this._logger.error(`无法确认当前任务范围：${message}`);
        return { outcome: "error", reason: message };
      }
      const orchestrator = this._createOrchestrator(doc, win, signal);
      const result = await orchestrator.solveV3InDocument({
        doc,
        win,
        scope,
        signal,
        autoSubmit: this._config.auto_submit,
        retryHint: this._session.state.activeTaskRetryHint,
        onCrossOriginQuizFrame: (frameWin) => this._solveQuizFrameThroughBridge(frameWin, signal),
        confirmInParent: () => this._confirmQuizInShell(),
        urlCandidates: extra.urlCandidates && extra.urlCandidates.length ? extra.urlCandidates : this._v3UrlCandidates(extra.frame ?? null),
        openId: extra.openId ?? liveOpenId(this._win)
      });
      const score = result.outcome === "done" ? readPageScore(doc) : null;
      return {
        outcome: result.outcome,
        score,
        reason: result.reason,
        question_types: [],
        analysis: result.outcome === "done" ? readAnswerAnalysis(doc) : ""
      };
    }
    _createOrchestrator(doc, win, signal) {
      return this._orchestratorFactory({
        config: { ...this._config },
        logger: this._logger,
        doc,
        win,
        signal,
        aiClient: this._aiClient,
        answerProvider: this._answerProvider,
        accuracy: this._accuracy,
        vocabStore: this._vocabStore,
        retryHint: this._session.state.activeTaskRetryHint
      });
    }
    _createAiClient(config) {
      if (this._aiClientFactory) return this._aiClientFactory(config, this._logger);
      if (!isAiConfigured(config)) return null;
      return new OpenAICompatibleClient({
        config,
        log: (message) => this._logger.log(message)
      });
    }
    _isScoreAbnormal(score, types) {
      if (score === null || score === void 0 || !Number.isFinite(Number(score))) {
        return false;
      }
      const isRecordOrSubjective = types.some(
        (type) => type === "RECORD" || type === "ORAL_ALOUD" || type === "MY_VOICE_TEXT"
      );
      const threshold = effectiveScoreThreshold(
        Number(this._config.score_threshold),
        this._accuracy.targetRange,
        {
          isRecordOrSubjective,
          recordScoreThreshold: Number(this._config.record_score_threshold)
        }
      );
      return Number(score) < threshold;
    }
    /** v3 结果不带题型时，用页面特征兜底判断是否录音 / 朗读任务。 */
    _pageHasRecordQuestion(doc) {
      if (!doc) return false;
      try {
        return Boolean(
          doc.querySelector(
            '.p-oral-aloud, .oral-study-sentence, .vocabulary-wrapper, [data-ipublish-question-type="record"], [class*="i-record_record"], [class*="oral-personal-state"], [class*="oral-sentence-scoop"]'
          )
        );
      } catch {
        return false;
      }
    }
    /** 录音 / 朗读题分数延迟出现：最多 15 次 × 2s（可通过 options 注入短值时仍为异步）。 */
    async _pollRecordScore(signal) {
      for (let attempt = 0; attempt < this._scorePollAttempts; attempt += 1) {
        if (signal?.aborted || this._disposed) return null;
        if (this._scorePollIntervalMs > 0) {
          try {
            await this._sleepFn(this._scorePollIntervalMs);
          } catch {
            return null;
          }
        }
        const score = readPageScore(this._analysisDoc());
        if (score !== null) return score;
      }
      return null;
    }
    _analysisDoc() {
      if (this._pageKind === "player_v3_shell") {
        const frame = findPublishIframe(this._doc);
        if (frame) {
          try {
            const frameDoc = frame.contentDocument;
            if (frameDoc) return frameDoc;
          } catch {
          }
        }
      }
      return this._doc;
    }
    /** P2-8：配置变更后尝试推送给当前活跃 iframe（否则推给内容 iframe）。 */
    _notifyIframeConfig(next) {
      let host = this._bridgeHost;
      if (!host && this._pageKind === "player_v3_shell") host = this._ensureBridgeHost();
      if (!host) return;
      let target = this._activeFrameWindow;
      if (!target) {
        try {
          target = findPublishIframe(this._doc)?.contentWindow ?? null;
        } catch {
          target = null;
        }
      }
      if (!target) return;
      void host.call(target, "configChanged", { config: { ...next } }, 1500).catch(() => void 0);
    }
    _ensureBridgeHost() {
      if (this._bridgeHost) return this._bridgeHost;
      if (this._bridgeHostOption) {
        this._bridgeHost = this._bridgeHostOption;
      } else if (this._win) {
        this._bridgeHost = new FrameBridgeHost({ win: this._win });
      } else {
        return null;
      }
      this._bridgeLogOff = this._bridgeHost.onNotification("logEvent", (payload) => {
        if (!isLogEntry(payload)) return;
        const level = payload.level;
        this._logger.log(`[子页面] ${payload.message}`, level);
      });
      return this._bridgeHost;
    }
  };
  var workerHandles = /* @__PURE__ */ new WeakMap();
  function attachIframeWorker(win, doc, options = {}) {
    const pageWin = resolveWin2(win);
    const pageDoc = resolveDoc2(doc, pageWin);
    if (pageWin) {
      const existing = workerHandles.get(pageWin);
      if (existing) {
        if (options.config) existing.updateConfig(options.config);
        return existing;
      }
    }
    const config = validateConfig(options.config ?? loadConfig());
    let workerConfig = config;
    const logger = options.logger ?? new Logger({
      config,
      debugMode: config.debug_mode,
      secrets: [
        config.api_key,
        config.token_full,
        config.stt_api_key,
        config.tts_api_key,
        config.answer_api_secret
      ]
    });
    logger.setConfig(config);
    const bridge = new FrameBridgeChild({
      win: pageWin,
      parent: options.parent ?? pageWin?.parent ?? null
    });
    const orchestratorFactory = options.orchestratorFactory ?? defaultOrchestrator;
    const workerVocabStore = new VocabularyStore();
    workerVocabStore.loadFromStorage();
    let controller = new AbortController();
    let nestedHost = null;
    const unsubscribeLog = logger.subscribe((entry) => {
      bridge.notifyParent("logEvent", entry);
    });
    const pageKind = classifyPage(currentHref3(pageWin), pageDoc);
    const workerSleep = options.sleepFn ?? ((ms) => sleep(ms));
    const handle = {
      bridge,
      logger,
      pageKind,
      updateConfig(nextConfig) {
        try {
          const incoming = validateConfig(nextConfig);
          workerConfig = incoming;
          logger.setConfig(incoming);
          handle.pageKind = classifyPage(currentHref3(pageWin), pageDoc);
        } catch (error) {
          logger.warn(`子页面配置刷新失败：${errorMessage2(error)}`);
        }
      },
      dispose() {
        try {
          controller.abort();
        } catch {
        }
        unsubscribeLog();
        bridge.dispose();
        nestedHost?.dispose();
        nestedHost = null;
        if (pageWin) workerHandles.delete(pageWin);
      }
    };
    const buildConfig = (payload) => {
      const record = asRecord3(payload);
      if (record && record.config !== void 0) {
        try {
          const incoming = validateConfig(record.config);
          workerConfig = incoming;
          logger.setConfig(incoming);
          return incoming;
        } catch (error) {
          throw new Error(`子页面收到的配置不合法：${errorMessage2(error)}`);
        }
      }
      return workerConfig;
    };
    const resolveScope = async (payload) => {
      if (!pageDoc) return null;
      const record = asRecord3(payload);
      const provided = scopeFromPayload(record?.scope, pageDoc, pageWin);
      if (provided) return provided;
      const mode = String(record?.scopeMode ?? "").trim();
      const anchor = String(record?.scopeAnchor ?? "").trim();
      const taskName = String(record?.taskName ?? "").trim();
      if (mode === "visible") {
        return resolveTaskScope(
          pageDoc,
          pageWin,
          { mode: "visible", anchor: "", taskName },
          { sleepFn: workerSleep }
        );
      }
      if (anchor) {
        return resolveTaskScope(
          pageDoc,
          pageWin,
          { mode: "anchor", anchor, taskName },
          { sleepFn: workerSleep }
        );
      }
      if (mode === "anchor" && /\/course-v3:/.test(currentHref3(pageWin))) {
        throw new Error("新版任务没有明确的正文锚点");
      }
      return captureTaskScope(pageDoc, pageWin);
    };
    const runSolve = async (payload, quiz) => {
      if (!pageDoc) throw new Error("子页面无法定位当前文档");
      const useConfig = buildConfig(payload);
      const record = asRecord3(payload);
      const scope = quiz ? null : await resolveScope(payload);
      if (!quiz && !scope) throw new Error("无法捕获当前任务范围");
      const urlCandidates = (() => {
        const raw = record?.urlCandidates;
        if (!Array.isArray(raw)) return [];
        return uniqueUrls(raw.map((value) => typeof value === "string" ? value : ""));
      })();
      const openId = typeof record?.openId === "string" ? record.openId.trim() : "";
      controller.abort();
      controller = new AbortController();
      const signal = controller.signal;
      const ensureNestedHost = () => {
        if (nestedHost) return nestedHost;
        if (!pageWin) return null;
        nestedHost = new FrameBridgeHost({ win: pageWin });
        return nestedHost;
      };
      const onCrossOriginQuizFrame = async (frameWin) => {
        const host = ensureNestedHost();
        if (!host) return false;
        try {
          const result = await host.call(
            frameWin,
            "solvePublishQuiz",
            {
              config: { ...useConfig },
              scopeMode: "visible",
              scopeAnchor: "",
              taskName: "",
              urlCandidates,
              openId,
              retryHint: typeof record?.retryHint === "string" ? record.retryHint : ""
            },
            { timeoutMs: BRIDGE_SOLVE_TIMEOUT_MS, signal }
          );
          return result?.ok === true || result?.outcome === "done";
        } catch (error) {
          logger.warn(`跨域单元测试子页面调用失败：${errorMessage2(error)}`);
          return false;
        }
      };
      const confirmInParent = async () => {
        const docs = [];
        if (pageDoc) docs.push(pageDoc);
        try {
          const parentDoc = pageWin?.parent?.document;
          if (parentDoc) docs.push(parentDoc);
        } catch {
        }
        for (const doc2 of docs) {
          try {
            const button = findVisibleConfirmButton(doc2);
            if (button && safeClick(button, pageWin)) return true;
          } catch {
          }
        }
        return false;
      };
      try {
        const orchestrator = orchestratorFactory({
          config: useConfig,
          logger,
          doc: pageDoc,
          win: pageWin,
          signal,
          vocabStore: workerVocabStore,
          retryHint: typeof record?.retryHint === "string" ? record.retryHint : ""
        });
        if (quiz) {
          const ok = await orchestrator.solvePublishQuizInDocument({
            doc: pageDoc,
            win: pageWin,
            scope: scope ?? void 0,
            quizDocument: pageDoc,
            publishQuiz: true,
            signal,
            onCrossOriginQuizFrame,
            confirmInParent,
            retryHint: typeof record?.retryHint === "string" ? record.retryHint : ""
          });
          return {
            ok,
            outcome: ok ? "done" : "error",
            score: readPageScore(pageDoc),
            analysis: ok ? readAnswerAnalysis(pageDoc) : ""
          };
        }
        const autoSubmit = typeof record?.autoSubmit === "boolean" ? record.autoSubmit : useConfig.auto_submit;
        const result = await orchestrator.solveV3InDocument({
          doc: pageDoc,
          win: pageWin,
          scope,
          signal,
          autoSubmit,
          publishQuiz: Boolean(record?.publishQuiz),
          retryHint: typeof record?.retryHint === "string" ? record.retryHint : "",
          onCrossOriginQuizFrame,
          confirmInParent,
          urlCandidates: urlCandidates.length ? urlCandidates : uniqueUrls([currentHref3(pageWin)]),
          openId
        });
        return {
          outcome: result.outcome,
          reason: result.reason,
          score: result.outcome === "done" ? readPageScore(pageDoc) : null,
          analysis: result.outcome === "done" ? readAnswerAnalysis(pageDoc) : ""
        };
      } catch (error) {
        logger.error("子页面作答异常", error);
        throw error;
      }
    };
    bridge.registerHandler("ping", () => {
      handle.pageKind = classifyPage(currentHref3(pageWin), pageDoc);
      return {
        pong: true,
        url: currentHref3(pageWin),
        pageKind: handle.pageKind,
        ready: true
      };
    });
    bridge.registerHandler("captureScope", () => {
      if (!pageDoc) throw new Error("无法定位当前文档");
      return scopePayload(captureTaskScope(pageDoc, pageWin));
    });
    bridge.registerHandler(
      "dumpPageStructure",
      () => capturePageStructureSnapshot({
        doc: pageDoc,
        win: pageWin,
        pageKind: classifyPage(currentHref3(pageWin), pageDoc),
        logs: logger.snapshot(),
        secrets: [
          workerConfig.api_key,
          workerConfig.token_full,
          workerConfig.stt_api_key,
          workerConfig.tts_api_key,
          workerConfig.answer_api_secret
        ].filter(Boolean)
      })
    );
    bridge.registerHandler("configChanged", (payload) => {
      const record = asRecord3(payload);
      if (record?.config !== void 0) {
        handle.updateConfig(record.config);
      }
      return { ok: true };
    });
    bridge.registerHandler("solvePublishTask", (payload) => runSolve(payload, false));
    bridge.registerHandler("solvePublishQuiz", (payload) => runSolve(payload, true));
    bridge.registerHandler("stop", () => {
      try {
        controller.abort();
      } catch {
      }
      controller = new AbortController();
      logger.warn("收到顶层停止指令");
      return { ok: true };
    });
    bridge.registerHandler("loadMicAudio", async (payload) => {
      const record = asRecord3(payload);
      const url = typeof record?.url === "string" ? record.url.trim() : "";
      if (!url) throw new Error("loadMicAudio 缺少音频地址");
      const controllerHook = installVirtualMicHook(pageWin);
      if (!controllerHook) throw new Error("当前页面不支持虚拟麦克风");
      const data = await gmRequestArrayBuffer(url, {
        timeout: typeof record?.timeout === "number" ? record.timeout : void 0
      });
      const pad = typeof record?.pad === "number" ? record.pad : void 0;
      const maxDur = typeof record?.maxDur === "number" ? record.maxDur : void 0;
      return controllerHook.loadAudioBytes(data, pad, maxDur);
    });
    if (pageWin) workerHandles.set(pageWin, handle);
    return handle;
  }

  // src/engine/routeWatcher.ts
  var ROUTE_RECHECK_INTERVAL_MS = 500;
  var ROUTE_RECHECK_ATTEMPTS = 12;
  function patchHistoryMethod(history, name, onChange) {
    const record = history;
    const original = record[name];
    if (typeof original !== "function") return () => void 0;
    const originalFn = original;
    if (originalFn.__unipusRouted) {
      return () => void 0;
    }
    const wrapper = function routeHook(...args) {
      const result = originalFn.apply(this, args);
      try {
        onChange();
      } catch {
      }
      return result;
    };
    wrapper.__unipusRouted = true;
    try {
      record[name] = wrapper;
    } catch {
      return () => void 0;
    }
    return () => {
      try {
        record[name] = originalFn;
      } catch {
      }
    };
  }
  function installRouteWatcher(win, runner, options = {}) {
    const cleanups = [];
    const intervalMs = Math.max(50, Math.trunc(options.recheckIntervalMs ?? ROUTE_RECHECK_INTERVAL_MS));
    const attempts = Math.max(0, Math.trunc(options.recheckAttempts ?? ROUTE_RECHECK_ATTEMPTS));
    let handling = false;
    let recheckTimer = null;
    let recheckLeft = 0;
    let handledKind = runner.pageKind;
    const stopRecheck = () => {
      if (recheckTimer !== null) {
        clearInterval(recheckTimer);
        recheckTimer = null;
      }
      recheckLeft = 0;
    };
    const runPageReady = (kind) => {
      handledKind = kind;
      void runner.onPageReady();
    };
    const recheckTick = () => {
      try {
        const kind = runner.refreshPageKind();
        if (kind !== handledKind && shouldRunPageReady(kind)) {
          runPageReady(kind);
          stopRecheck();
          return;
        }
      } catch {
      }
      recheckLeft -= 1;
      if (recheckLeft <= 0) stopRecheck();
    };
    const startRecheck = () => {
      if (attempts <= 0) return;
      if (recheckTimer !== null) {
        recheckLeft = attempts;
        return;
      }
      recheckLeft = attempts;
      try {
        recheckTimer = setInterval(recheckTick, intervalMs);
      } catch {
        recheckTimer = null;
      }
    };
    const check = () => {
      if (handling) return;
      handling = true;
      try {
        const before = runner.pageKind;
        const after = runner.refreshPageKind();
        if (after !== before && shouldRunPageReady(after)) {
          runPageReady(after);
        }
      } catch {
      } finally {
        handling = false;
      }
      startRecheck();
    };
    for (const event of ["popstate", "hashchange"]) {
      try {
        win.addEventListener(event, check);
        cleanups.push(() => {
          try {
            win.removeEventListener(event, check);
          } catch {
          }
        });
      } catch {
      }
    }
    try {
      const history = win.history;
      if (history) {
        cleanups.push(patchHistoryMethod(history, "pushState", check));
        cleanups.push(patchHistoryMethod(history, "replaceState", check));
      }
    } catch {
    }
    return {
      check,
      dispose() {
        stopRecheck();
        for (const cleanup of cleanups) {
          try {
            cleanup();
          } catch {
          }
        }
        cleanups.length = 0;
      }
    };
  }

  // src/ui/styles.ts
  var WORKBENCH_STYLES = String.raw`
:host {
  all: initial;
  position: fixed;
  z-index: 2147483640;
  top: 72px;
  left: 16px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC",
    "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", sans-serif;
  font-size: 12.5px;
  line-height: 1.4;
  color: #1d1d1f;
  text-align: left;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  contain: layout style;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

[hidden] {
  display: none !important;
}

/* -------------------------------------------------------------------- shell */

.uph-panel {
  display: flex;
  flex-direction: column;
  width: 410px;
  max-width: calc(100vw - 16px);
  max-height: min(84vh, 720px);
  overflow: hidden;
  border-radius: 18px;
  background: rgba(246, 246, 248, 0.90);
  backdrop-filter: blur(28px) saturate(1.85);
  -webkit-backdrop-filter: blur(28px) saturate(1.85);
  box-shadow:
    0 24px 60px -12px rgba(0, 0, 0, 0.18),
    0 6px 20px -6px rgba(0, 0, 0, 0.08),
    0 0 0 0.5px rgba(0, 0, 0, 0.12),
    0 1px 0 0 rgba(255, 255, 255, 0.92) inset;
  color: #1d1d1f;
  font-size: 12.5px;
  user-select: none;
  transition: border-radius 0.22s cubic-bezier(0.25, 0.8, 0.25, 1);
}

/* 折叠态：白色磨砂胶囊 */
.uph-panel.is-collapsed {
  width: auto;
  min-width: 224px;
  max-width: min(320px, calc(100vw - 16px));
  border-radius: 999px;
  background: rgba(252, 252, 253, 0.86);
  backdrop-filter: blur(24px) saturate(1.8);
  -webkit-backdrop-filter: blur(24px) saturate(1.8);
  box-shadow:
    0 14px 36px -12px rgba(0, 0, 0, 0.22),
    0 0 0 0.5px rgba(0, 0, 0, 0.1),
    0 1px 0 0 rgba(255, 255, 255, 0.95) inset;
}

.uph-panel.is-collapsed .uph-body,
.uph-panel.is-collapsed .uph-settings-footer {
  display: none !important;
}

/* ------------------------------------------------------------------- header */

.uph-header {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
  min-height: 40px;
  padding: 8px 10px 8px 12px;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.76),
    rgba(246, 246, 248, 0.24)
  );
  border-bottom: 0.5px solid rgba(60, 60, 67, 0.11);
  cursor: grab;
  touch-action: none;
}

.uph-header:active {
  cursor: grabbing;
}

.uph-panel.is-collapsed .uph-header {
  padding: 8px 10px 8px 12px;
  border-bottom: 0;
  background: transparent;
}

/* 单行品牌行：标题 + GitHub 徽标 + 状态/页面类型/进度横向排布 */
.uph-brand {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: nowrap;
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
}

.uph-brand-title {
  flex: 0 0 auto;
  white-space: nowrap;
  font-size: 12.5px;
  font-weight: 650;
  letter-spacing: -0.015em;
  color: #1d1d1f;
}

.uph-panel.is-collapsed .uph-brand-title {
  font-size: 12px;
}

/* 版本微标签：贴在标题旁的低调小胶囊，不占整行高度 */
.uph-version-badge {
  flex: 0 0 auto;
  font-size: 10px;
  font-weight: 550;
  font-variant-numeric: tabular-nums;
  color: rgba(60, 60, 67, 0.56);
  background: rgba(118, 118, 128, 0.10);
  padding: 1px 5px;
  border-radius: 5px;
  line-height: 1.4;
  white-space: nowrap;
}

.uph-panel.is-collapsed .uph-version-badge {
  display: none;
}

/* GitHub 徽标：图标 + 文案的细胶囊（Apple HIG 小控件） */
.uph-github-link {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: 0 0 auto;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(118, 118, 128, 0.10);
  color: rgba(60, 60, 67, 0.78);
  font-size: 10.5px;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
  transition: background 0.15s ease, color 0.15s ease;
}

.uph-github-link:hover,
.uph-github-link:focus-visible {
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
  outline: none;
}

.uph-github-link svg {
  display: block;
  width: 12px;
  height: 12px;
}

.uph-github-text {
  white-space: nowrap;
}

.uph-panel.is-collapsed .uph-github-link {
  display: none;
}

.uph-status-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 10.5px;
  color: rgba(60, 60, 67, 0.62);
}

.uph-brand-sep {
  flex: 0 0 auto;
  color: rgba(60, 60, 67, 0.28);
}

.uph-panel.is-collapsed .uph-brand-sep,
.uph-panel.is-collapsed .uph-page-kind,
.uph-panel.is-collapsed .uph-status-text {
  display: none;
}

.uph-status-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: #34c759;
  box-shadow: 0 0 0 3px rgba(52, 199, 89, 0.16);
}

.uph-status-dot.is-busy {
  background: #007aff;
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.18);
  animation: uph-pulse 1.4s ease-in-out infinite;
}

.uph-status-dot.is-warning {
  background: #ff9500;
  box-shadow: 0 0 0 3px rgba(255, 149, 0, 0.16);
}

.uph-status-dot.is-error {
  background: #ff3b30;
  box-shadow: 0 0 0 3px rgba(255, 59, 48, 0.18);
}

.uph-status-dot.is-idle {
  background: #8e8e93;
  box-shadow: 0 0 0 3px rgba(142, 142, 147, 0.16);
}

@keyframes uph-pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0.55; transform: scale(0.84); }
}

/* 页面类型：单行内嵌的紧凑胶囊 */
.uph-page-kind {
  flex: 0 1 auto;
  height: 19px;
  padding: 0 6px;
  border: 0;
  border-radius: 999px;
  background: rgba(118, 118, 128, 0.09);
  color: rgba(60, 60, 67, 0.68);
  font-size: 10.5px;
  font-weight: 500;
  line-height: 19px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.uph-page-kind.is-player {
  color: #007aff;
  font-weight: 550;
}

.uph-progress-text {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  padding: 0 6px;
  border-radius: 999px;
  border: 0;
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
  font-size: 10px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  line-height: 1.5;
}

.uph-header-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
}

.uph-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: rgba(118, 118, 128, 0.10);
  color: rgba(60, 60, 67, 0.72);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.uph-icon-btn:hover {
  background: rgba(118, 118, 128, 0.20);
  color: #1d1d1f;
}

.uph-panel.is-collapsed .uph-icon-btn.is-collapse {
  background: rgba(0, 122, 255, 0.14);
  color: #007aff;
  font-weight: 600;
}

.uph-icon-btn:focus-visible,
.uph-btn:focus-visible,
.uph-tab:focus-visible,
.uph-input:focus-visible,
.uph-select:focus-visible,
.uph-textarea:focus-visible,
.uph-check input:focus-visible,
.uph-switch input:focus-visible,
.uph-group-summary:focus-visible {
  outline: 2px solid rgba(0, 122, 255, 0.55);
  outline-offset: 1px;
}

/* -------------------------------------------------------------------- body */

.uph-body {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1 1 auto;
  background: transparent;
}

/* 原生分段控件（Segmented Control） */
.uph-tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2px;
  flex: 0 0 auto;
  margin: 10px 12px 0;
  padding: 2px;
  border-radius: 9px;
  border: 0;
  background: rgba(118, 118, 128, 0.12);
}

.uph-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 5px 8px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: rgba(60, 60, 67, 0.78);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}

.uph-tab:hover {
  color: #1d1d1f;
}

.uph-tab.is-active {
  background: #ffffff;
  color: #1d1d1f;
  font-weight: 600;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.11),
    0 0.5px 1px rgba(0, 0, 0, 0.05);
}

.uph-tab-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 15px;
  height: 15px;
  padding: 0 5px;
  border-radius: 999px;
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
  font-size: 10px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.uph-tab.is-active .uph-tab-count {
  background: rgba(0, 122, 255, 0.14);
  color: #007aff;
}

.uph-tab-panel {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  padding: 10px 12px 12px;
  gap: 10px;
}

/* ------------------------------------------------------------------ buttons */

.uph-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 28px;
  padding: 4px 10px;
  border: 0;
  border-radius: 8px;
  background: rgba(118, 118, 128, 0.10);
  color: #1d1d1f;
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 550;
  line-height: 1.2;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease, color 0.15s ease, transform 0.08s ease,
    filter 0.15s ease;
}

.uph-btn:hover:not(:disabled) {
  background: rgba(118, 118, 128, 0.17);
  color: #1d1d1f;
}

.uph-btn:active:not(:disabled) {
  transform: scale(0.99);
}

.uph-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.uph-btn.is-primary {
  background: #007aff;
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.25);
}

.uph-btn.is-primary:hover:not(:disabled) {
  background: #007aff;
  filter: brightness(0.95);
  color: #ffffff;
}

.uph-btn.is-danger {
  background: rgba(255, 59, 48, 0.12);
  color: #d70015;
}

.uph-btn.is-danger:hover:not(:disabled) {
  background: rgba(255, 59, 48, 0.18);
  color: #d70015;
}

.uph-btn.is-ghost {
  background: transparent;
  color: #007aff;
}

.uph-btn.is-ghost:hover:not(:disabled) {
  background: rgba(0, 122, 255, 0.10);
  color: #007aff;
}

.uph-btn.is-small {
  min-height: 24px;
  padding: 2px 9px;
  font-size: 11px;
  border-radius: 7px;
}

.uph-btn.is-compact {
  min-height: 30px;
  padding: 4px 8px;
  font-size: 11.5px;
}

.uph-btn.is-wide {
  width: 100%;
}

/* ------------------------------------------------------------ hero & actions */

.uph-hero-card {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  overflow: hidden;
  border: 0;
  border-radius: 12px;
  background: #ffffff;
  box-shadow:
    0 1px 2px rgba(0, 0, 0, 0.04),
    0 0 0 0.5px rgba(60, 60, 67, 0.10);
}

.uph-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  flex: 0 0 auto;
  padding: 10px;
}

.uph-actions .uph-btn {
  height: 30px;
  min-height: 30px;
  padding: 0 6px;
  border: 0;
  border-radius: 8px;
  background: rgba(118, 118, 128, 0.10);
  color: #1d1d1f;
  font-size: 11.5px;
  font-weight: 550;
  box-shadow: none;
}

.uph-actions .uph-btn:hover:not(:disabled) {
  background: rgba(118, 118, 128, 0.17);
  color: #1d1d1f;
}

/* 蓝色染色的「陪伴动作」 */
.uph-actions .uph-btn.is-tinted {
  background: rgba(0, 122, 255, 0.10);
  color: #007aff;
}

.uph-actions .uph-btn.is-tinted:hover:not(:disabled) {
  background: rgba(0, 122, 255, 0.17);
  color: #007aff;
}

/* 英雄按钮：整行占满、蓝色（或忙碌红色）实心 */
.uph-actions .uph-btn.is-hero {
  grid-column: 1 / -1;
  order: -1;
  height: 36px;
  min-height: 36px;
  padding: 0 12px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
  background: rgba(118, 118, 128, 0.10);
  color: #1d1d1f;
  box-shadow: none;
}

.uph-actions .uph-btn.is-primary.is-hero {
  background: #007aff;
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.25);
}

.uph-actions .uph-btn.is-primary.is-hero:hover:not(:disabled) {
  background: #007aff;
  filter: brightness(0.95);
  color: #ffffff;
}

.uph-actions .uph-btn.is-danger.is-hero {
  background: #ff3b30;
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(255, 59, 48, 0.25);
}

.uph-actions .uph-btn.is-danger.is-hero:hover:not(:disabled) {
  background: #ff3b30;
  filter: brightness(0.95);
  color: #ffffff;
}

/* ------------------------------------------------- 三指标条（细线分隔） */

.uph-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0;
  flex: 0 0 auto;
  border-top: 0.5px solid rgba(60, 60, 67, 0.10);
  background: rgba(249, 249, 251, 0.78);
}

.uph-stat {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  padding: 7px 8px;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.uph-stat + .uph-stat::before {
  content: "";
  position: absolute;
  left: 0;
  top: 18%;
  bottom: 18%;
  width: 0.5px;
  background: rgba(60, 60, 67, 0.12);
}

.uph-stat-value {
  font-size: 14px;
  font-weight: 650;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  color: #1d1d1f;
}

.uph-stat-label {
  font-size: 10px;
  font-weight: 500;
  color: rgba(60, 60, 67, 0.58);
}

.uph-stat.is-selected .uph-stat-value {
  color: #007aff;
}

.uph-stat.is-pending .uph-stat-value {
  color: #ff9500;
}

.uph-stat.is-done .uph-stat-value {
  color: #248a3d;
}

.uph-stat.is-empty .uph-stat-value {
  color: #1d1d1f;
}

.uph-stat.is-empty .uph-stat-label {
  color: rgba(60, 60, 67, 0.45);
}

/* ----------------------------------------------------------------- activity */

.uph-activity {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 0 0 auto;
  padding: 9px 11px;
  border: 0;
  border-radius: 12px;
  background: rgba(0, 122, 255, 0.08);
  box-shadow: none;
}

.uph-activity-title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: #0066d6;
  font-size: 11.5px;
  font-weight: 550;
}

.uph-activity-title span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.uph-activity-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: #007aff;
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.16);
  animation: uph-pulse 1.4s ease-in-out infinite;
}

.uph-progress {
  position: relative;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(0, 122, 255, 0.16);
}

.uph-progress-bar {
  height: 100%;
  width: 0;
  border-radius: inherit;
  background: #007aff;
  transition: width 0.28s ease;
}

.uph-progress.is-indeterminate .uph-progress-bar {
  animation: uph-indeterminate 1.4s ease-in-out infinite;
}

@keyframes uph-indeterminate {
  0% { transform: translateX(-110%); }
  100% { transform: translateX(290%); }
}

/* ------------------------------------------------------ 筛选 / 快捷选择 */

.uph-filter-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 0 0 auto;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.uph-filters {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}

.uph-input,
.uph-select {
  width: 100%;
  min-width: 0;
  height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: 9px;
  background: rgba(118, 118, 128, 0.12);
  color: #1d1d1f;
  font-family: inherit;
  font-size: 12px;
  line-height: 1.35;
  user-select: text;
  transition: background 0.16s ease, box-shadow 0.16s ease, color 0.16s ease;
}

.uph-textarea {
  width: 100%;
  min-width: 0;
  padding: 7px 9px;
  border: 0;
  border-radius: 9px;
  background: rgba(118, 118, 128, 0.12);
  color: #1d1d1f;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  line-height: 1.5;
  min-height: 84px;
  resize: vertical;
  user-select: text;
  transition: background 0.16s ease, box-shadow 0.16s ease;
}

.uph-input::placeholder,
.uph-textarea::placeholder {
  color: rgba(60, 60, 67, 0.42);
}

.uph-input:focus,
.uph-select:focus,
.uph-textarea:focus {
  outline: none;
  background: #ffffff;
  box-shadow: 0 0 0 2.5px rgba(0, 122, 255, 0.28);
}

.uph-select {
  cursor: pointer;
}

.uph-filters .uph-input {
  flex: 1 1 auto;
}

.uph-filters .uph-select {
  width: auto;
  flex: 0 0 auto;
  max-width: 44%;
}

.uph-check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 4px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: rgba(60, 60, 67, 0.70);
  font-size: 11px;
  white-space: nowrap;
  cursor: pointer;
}

.uph-check input {
  width: 13px;
  height: 13px;
  margin: 0;
  accent-color: #007aff;
  cursor: pointer;
}

/* ------------------------------------------------------------ quick select */

.uph-quick-select {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  flex: 0 0 auto;
}

.uph-quick-select .uph-btn {
  min-height: 0;
  height: 22px;
  padding: 3px 7px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #007aff;
  font-size: 11px;
  font-weight: 500;
}

.uph-quick-select .uph-btn:hover:not(:disabled) {
  background: rgba(0, 122, 255, 0.10);
  color: #007aff;
}

.uph-count {
  margin-left: auto;
  color: rgba(60, 60, 67, 0.52);
  font-size: 10px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* --------------------------------------------- 分组任务列表（Inset Grouped） */

.uph-task-list {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  max-height: min(42vh, 340px);
  overflow-y: auto;
  border-radius: 12px;
  background: #ffffff;
  box-shadow:
    0 1px 2px rgba(0, 0, 0, 0.04),
    0 0 0 0.5px rgba(60, 60, 67, 0.10);
  user-select: text;
}

/* 按单元分组时：列表本身只是透明的 flex 容器，每个单元各自是一张白卡 */
.uph-task-list.is-grouped {
  gap: 8px;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

/* --------------------------------------------- 单元分组卡片（Inset Grouped） */

.uph-unit-group {
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  overflow: hidden;
  border-radius: 12px;
  background: #ffffff;
  box-shadow:
    0 1px 2px rgba(0, 0, 0, 0.04),
    0 0 0 0.5px rgba(60, 60, 67, 0.10);
}

.uph-unit-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  background: rgba(249, 249, 251, 0.92);
}

/* 仅展开时显示底部细分割线 */
.uph-unit-group:not(.is-collapsed) .uph-unit-header {
  border-bottom: 0.5px solid rgba(60, 60, 67, 0.10);
}

/* 单元级全选：与任务行一致的 Apple 圆形勾选框（半选显示白色横杠） */
.uph-unit-header input[type="checkbox"].uph-unit-check {
  appearance: none;
  -webkit-appearance: none;
  position: relative;
  width: 18px;
  height: 18px;
  margin: 0;
  flex: 0 0 auto;
  border: 1.5px solid rgba(60, 60, 67, 0.28);
  border-radius: 50%;
  background: #ffffff;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.uph-unit-header input[type="checkbox"].uph-unit-check:checked,
.uph-unit-header input[type="checkbox"].uph-unit-check:indeterminate {
  border-color: #007aff;
  background: #007aff;
}

.uph-unit-header input[type="checkbox"].uph-unit-check:checked::after {
  content: "";
  position: absolute;
  left: 5px;
  top: 2px;
  width: 4.5px;
  height: 8.5px;
  border: solid #ffffff;
  border-width: 0 1.8px 1.8px 0;
  transform: rotate(45deg);
}

.uph-unit-header input[type="checkbox"].uph-unit-check:indeterminate::after {
  content: "";
  position: absolute;
  left: 4px;
  top: 7.5px;
  width: 7px;
  height: 1.8px;
  border-radius: 1px;
  background: #ffffff;
}

.uph-unit-header input[type="checkbox"].uph-unit-check:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.uph-unit-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: opacity 0.12s ease;
}

.uph-unit-toggle:hover {
  opacity: 0.75;
}

.uph-unit-chevron {
  flex: 0 0 auto;
  display: inline-block;
  width: 10px;
  color: rgba(60, 60, 67, 0.45);
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  transform: rotate(0deg);
  transform-origin: 50% 50%;
  transition: transform 0.18s ease;
}

.uph-unit-group:not(.is-collapsed) .uph-unit-chevron {
  transform: rotate(90deg);
}

.uph-unit-title {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 600;
  color: #1d1d1f;
  letter-spacing: -0.005em;
}

.uph-unit-subtitle {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 10.5px;
  font-weight: 400;
  color: rgba(60, 60, 67, 0.52);
}

.uph-unit-meta {
  flex: 0 0 auto;
  font-size: 10px;
  font-weight: 550;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.uph-unit-meta.is-selected {
  color: #007aff;
}

.uph-unit-meta.is-done {
  color: #248a3d;
}

.uph-unit-meta.is-muted {
  color: rgba(60, 60, 67, 0.45);
}

.uph-unit-items {
  display: flex;
  flex-direction: column;
}

.uph-unit-items[hidden] {
  display: none;
}

.uph-task {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
  cursor: pointer;
  transition: background 0.12s ease;
}

/* 内缩 0.5px 细线分隔（左侧留出勾选框宽度） */
.uph-task + .uph-task::before {
  content: "";
  position: absolute;
  top: 0;
  left: 40px;
  right: 0;
  height: 0.5px;
  background: rgba(60, 60, 67, 0.12);
}

.uph-task:hover {
  background: rgba(118, 118, 128, 0.06);
}

.uph-task.is-selected {
  background: rgba(0, 122, 255, 0.06);
}

.uph-task.is-active {
  background: rgba(0, 122, 255, 0.11);
}

.uph-task.is-active::after {
  content: "";
  position: absolute;
  left: 0;
  top: 6px;
  bottom: 6px;
  width: 2.5px;
  border-radius: 0 2px 2px 0;
  background: #007aff;
}

/* 圆形 Apple 勾选框 */
.uph-task input[type="checkbox"] {
  appearance: none;
  -webkit-appearance: none;
  position: relative;
  width: 18px;
  height: 18px;
  margin: 0;
  flex: 0 0 auto;
  border: 1.5px solid rgba(60, 60, 67, 0.28);
  border-radius: 50%;
  background: #ffffff;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}

.uph-task input[type="checkbox"]:checked {
  border-color: #007aff;
  background: #007aff;
}

.uph-task input[type="checkbox"]:checked::after {
  content: "";
  position: absolute;
  left: 5px;
  top: 2px;
  width: 4.5px;
  height: 8.5px;
  border: solid #ffffff;
  border-width: 0 1.8px 1.8px 0;
  transform: rotate(45deg);
}

.uph-task input[type="checkbox"]:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.uph-task-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1 1 auto;
}

/* 轴线 1：必修 / 选修 微徽标 + 标题（同一 flex 行） */
.uph-task-head {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.uph-req-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  height: 16px;
  padding: 0 5px;
  border-radius: 5px;
  font-size: 9.5px;
  line-height: 1;
  letter-spacing: 0.01em;
  white-space: nowrap;
}

.uph-req-badge.is-required {
  background: #007aff;
  color: #ffffff;
  font-weight: 600;
}

.uph-req-badge.is-elective {
  background: transparent;
  color: rgba(60, 60, 67, 0.56);
  border: 1px solid rgba(60, 60, 67, 0.22);
  font-weight: 500;
}

.uph-task-title {
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  font-weight: 600;
  color: #1d1d1f;
  letter-spacing: -0.005em;
}

/* 选修 + 不计分：整行降权，必修 / 计分任务视觉上先被看到 */
.uph-task.is-low-priority .uph-task-title {
  color: rgba(29, 29, 31, 0.62);
}

/* 轴线 2：计分胶囊 + 副标题（同一 flex 行） */
.uph-task-meta-row {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.uph-task-sub {
  min-width: 0;
  flex: 0 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: rgba(60, 60, 67, 0.58);
  font-size: 10.5px;
}

.uph-task-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  flex: 0 0 auto;
}

/* 轴线 3：右列只放执行进度 / 得分（中性石板色，永不与金色计分胶囊撞色） */
.uph-task-status {
  display: inline-flex;
  align-items: center;
  height: 16px;
  padding: 0 5px;
  border-radius: 5px;
  font-size: 9.5px;
  font-weight: 550;
  line-height: 1;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  background: rgba(118, 118, 128, 0.09);
  color: #48484a;
}

/* 已完成 / 正常得分：Apple 绿 */
.uph-task-status.is-done,
.uph-task-status.is-score {
  background: rgba(52, 199, 89, 0.14);
  color: #248a3d;
}

.uph-task-status.is-done {
  font-weight: 600;
}

.uph-task-status.is-score {
  font-weight: 650;
}

/* 低分异常：实心 Apple 红 */
.uph-task-status.is-abnormal {
  background: #ff3b30;
  color: #ffffff;
  font-weight: 650;
}

.uph-task-status.is-doing {
  background: rgba(0, 122, 255, 0.13);
  color: #0066d6;
  font-weight: 600;
}

/* 未完成 / 未开始：中性石板色描边圈（刻意不用橙色，避免像「计分」） */
.uph-task-status.is-todo {
  background: rgba(118, 118, 128, 0.09);
  color: #48484a;
  border: 0.5px solid rgba(60, 60, 67, 0.18);
}

.uph-task-status.is-unknown {
  background: rgba(118, 118, 128, 0.08);
  color: rgba(60, 60, 67, 0.52);
  font-weight: 500;
}

/* 计分 / 不计分 / 计分未知 胶囊 */
.uph-task-scoring {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  height: 16px;
  padding: 0 5px;
  border-radius: 5px;
  font-size: 9.5px;
  line-height: 1;
  white-space: nowrap;
}

/* 计分：暖金（“影响成绩”） */
.uph-task-scoring.is-scored {
  background: rgba(255, 159, 10, 0.14);
  color: #b25000;
  border: 0.5px solid rgba(255, 159, 10, 0.34);
  font-weight: 600;
}

/* 不计分：安静灰虚线框 */
.uph-task-scoring.is-ungraded {
  background: rgba(118, 118, 128, 0.07);
  color: rgba(60, 60, 67, 0.5);
  border: 0.5px dashed rgba(60, 60, 67, 0.22);
}

/* 计分未知：极简弱化文字 */
.uph-task-scoring.is-unknown {
  padding: 0;
  color: rgba(60, 60, 67, 0.42);
}

.uph-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 28px 16px;
  border: 0;
  border-radius: 0;
  background: transparent;
  text-align: center;
}

.uph-empty-title {
  font-size: 13px;
  font-weight: 600;
  color: #1d1d1f;
}

.uph-empty-hint {
  max-width: 260px;
  color: rgba(60, 60, 67, 0.58);
  font-size: 11.5px;
  line-height: 1.55;
}

/* ----------------------------------------------------- 日志（macOS Console） */

.uph-log-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  flex-wrap: wrap;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.uph-log-toolbar .uph-select {
  width: auto;
  flex: 0 0 auto;
  height: 26px;
  font-size: 11px;
  color: rgba(60, 60, 67, 0.85);
}

.uph-log-toolbar .uph-btn {
  height: 26px;
  min-height: 26px;
  padding: 0 9px;
  font-size: 11px;
}

.uph-spacer {
  flex: 1 1 auto;
}

.uph-log-view {
  display: flex;
  flex-direction: column;
  gap: 0;
  flex: 1 1 auto;
  height: min(50vh, 330px);
  min-height: 160px;
  max-height: min(50vh, 420px);
  overflow-y: auto;
  padding: 10px 11px;
  border-radius: 12px;
  border: 0;
  background: #1c1c1e;
  color: #e5e5ea;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
  font-size: 11px;
  line-height: 1.55;
  box-shadow:
    0 6px 18px -14px rgba(0, 0, 0, 0.7),
    0 0 0 0.5px rgba(60, 60, 67, 0.20);
  user-select: text;
}

.uph-log-view .uph-empty {
  border: 0;
  background: transparent;
  padding: 12px 4px;
  color: #8e8e93;
  font-family: inherit;
  align-items: flex-start;
  text-align: left;
}

.uph-log-line {
  display: flex;
  gap: 8px;
  padding: 1.5px 0;
  border-radius: 4px;
  word-break: break-word;
}

.uph-log-line:hover {
  background: rgba(255, 255, 255, 0.05);
}

.uph-log-time {
  flex: 0 0 auto;
  color: #8e8e93;
  font-variant-numeric: tabular-nums;
}

.uph-log-msg {
  min-width: 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.uph-log-line[data-level="success"] .uph-log-msg { color: #30d158; }
.uph-log-line[data-level="warning"] .uph-log-msg { color: #ffd60a; }
.uph-log-line[data-level="error"] .uph-log-msg { color: #ff453a; }
.uph-log-line[data-level="debug"] .uph-log-msg { color: #64d2ff; }
.uph-log-line[data-level="info"] .uph-log-msg { color: #e5e5ea; }

/* ------------------------------------------------ 设置（iOS Inset Grouped） */

.uph-settings {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1 1 auto;
  min-height: 0;
  max-height: min(54vh, 470px);
  overflow-y: auto;
  padding-right: 2px;
  padding-bottom: 6px;
  user-select: text;
}

/* 卡片不参与 flex 收缩，否则会裁掉行内容 */
.uph-settings > * {
  flex: 0 0 auto;
}

.uph-section-cap {
  font-size: 11px;
  font-weight: 600;
  color: rgba(60, 60, 67, 0.56);
  padding: 0 6px;
  margin: 2px 0 -3px;
}

.uph-group {
  display: block;
  padding: 0;
  overflow: hidden;
  border: 0;
  border-radius: 12px;
  background: #ffffff;
  box-shadow:
    0 1px 2px rgba(0, 0, 0, 0.04),
    0 0 0 0.5px rgba(60, 60, 67, 0.10);
}

/* 进阶选项：4 个披露行共用一张白卡 */
.uph-group-stack > .uph-group.is-collapsible {
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}

.uph-group-stack > .uph-group.is-collapsible + .uph-group.is-collapsible {
  border-top: 0.5px solid rgba(60, 60, 67, 0.11);
}

/* 披露行（Disclosure Row） */
.uph-group-summary {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 12px;
  cursor: pointer;
  list-style: none;
  user-select: none;
  transition: background 0.15s ease;
}

.uph-group-summary::-webkit-details-marker {
  display: none;
}

.uph-group-summary::marker {
  content: "";
}

.uph-group-summary:hover {
  background: rgba(118, 118, 128, 0.05);
}

.uph-group-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  min-width: 0;
  color: #1d1d1f;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.uph-group-badge {
  flex: 0 0 auto;
  margin-left: auto;
  padding: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: rgba(60, 60, 67, 0.52);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.5;
  white-space: nowrap;
}

.uph-group-badge.is-on {
  border: 0;
  background: transparent;
  color: #007aff;
}

.uph-chevron {
  flex: 0 0 auto;
  color: rgba(60, 60, 67, 0.35);
  font-size: 13px;
  line-height: 1;
  transition: transform 0.18s ease;
}

.uph-group[open] > .uph-group-summary .uph-chevron {
  transform: rotate(90deg);
}

.uph-group-body {
  display: block;
  padding: 0 0 2px;
  border-top: 0.5px solid rgba(60, 60, 67, 0.09);
  background: rgba(249, 249, 251, 0.88);
}

/* api-more：大模型 API 白卡内部的披露行 */
.uph-sub-collapse {
  display: block;
  border-top: 0.5px solid rgba(60, 60, 67, 0.11);
  background: transparent;
}

.uph-sub-collapse > .uph-group-body {
  border-top: 0.5px solid rgba(60, 60, 67, 0.09);
}

.uph-sub-collapse[open] > .uph-group-summary .uph-chevron {
  transform: rotate(90deg);
}

/* 设置行：左标签 + 右输入（内缩细线分隔） */
.uph-field {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
}

.uph-field + .uph-field::before {
  content: "";
  position: absolute;
  top: 0;
  left: 12px;
  right: 0;
  height: 0.5px;
  background: rgba(60, 60, 67, 0.11);
}

.uph-field.is-stacked {
  align-items: stretch;
  flex-direction: column;
  gap: 4px;
}

.uph-field-label {
  flex: 0 0 auto;
  max-width: 52%;
  color: #1d1d1f;
  font-size: 12px;
  font-weight: 400;
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.uph-field-hint {
  flex: 1 0 100%;
  margin-top: -1px;
  color: rgba(60, 60, 67, 0.45);
  font-size: 10px;
  line-height: 1.35;
}

.uph-field-control {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  flex: 1 1 auto;
  min-width: 0;
}

.uph-field-control .uph-input {
  flex: 1 1 auto;
  width: auto;
  height: 24px;
  padding: 0 2px;
  text-align: right;
  background: transparent;
  color: rgba(60, 60, 67, 0.85);
  font-size: 12px;
  box-shadow: none;
}

.uph-field-control .uph-input:focus {
  padding: 0 6px;
  border-radius: 6px;
  background: rgba(118, 118, 128, 0.10);
  color: #007aff;
  box-shadow: 0 0 0 2px rgba(0, 122, 255, 0.24);
}

.uph-field-control .uph-select {
  flex: 0 0 auto;
  width: auto;
  height: 24px;
  padding: 0 6px;
  border-radius: 6px;
  background: rgba(118, 118, 128, 0.10);
  color: #1d1d1f;
  font-size: 11.5px;
}

.uph-field-control .uph-btn.is-small {
  height: 24px;
  min-height: 24px;
  font-size: 11px;
  flex: 0 0 auto;
}

/* 密钥行：输入框 + 显示 / 隐藏按钮共用一行 */
.uph-secret-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1 1 auto;
  min-width: 0;
}

.uph-secret-row .uph-input {
  flex: 1 1 auto;
}

/* Apple 绿色开关 */
.uph-switch {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: 0 0 auto;
  color: rgba(60, 60, 67, 0.70);
  font-size: 11px;
  cursor: pointer;
}

.uph-switch > span {
  display: none;
}

.uph-switch input[type="checkbox"] {
  appearance: none;
  -webkit-appearance: none;
  position: relative;
  width: 36px;
  height: 21px;
  flex: 0 0 auto;
  margin: 0;
  border: 0;
  border-radius: 999px;
  background: rgba(120, 120, 128, 0.24);
  cursor: pointer;
  transition: background 0.2s ease;
}

.uph-switch input[type="checkbox"]::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22);
  transition: transform 0.2s cubic-bezier(0.32, 0.72, 0, 1);
}

.uph-switch input[type="checkbox"]:checked {
  background: #34c759;
}

.uph-switch input[type="checkbox"]:checked::after {
  transform: translateX(15px);
}

.uph-form-error {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 8px 10px;
  border: 0;
  border-radius: 10px;
  background: rgba(255, 59, 48, 0.10);
  color: #d70015;
  font-size: 11px;
  line-height: 1.45;
  white-space: pre-wrap;
}

.uph-form-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 8px 10px;
  border: 0;
  border-radius: 10px;
  background: rgba(52, 199, 89, 0.12);
  color: #248a3d;
  font-size: 11px;
  line-height: 1.45;
}

.uph-api-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(142, 142, 147, 0.14);
  color: rgba(60, 60, 67, 0.72);
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}

.uph-api-status.is-ok {
  background: rgba(52, 199, 89, 0.14);
  color: #248a3d;
}

.uph-api-status.is-fail {
  background: rgba(255, 59, 48, 0.12);
  color: #d70015;
}

.uph-api-status.is-testing {
  background: rgba(0, 122, 255, 0.12);
  color: #0066d6;
}

.uph-group-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px 12px;
}

.uph-group-body > .uph-group-actions:first-child {
  padding-top: 8px;
}

.uph-import-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0 8px 8px;
  padding: 8px;
  border: 0;
  border-radius: 10px;
  background: rgba(0, 122, 255, 0.06);
}

/* 粘性底部保存栏（磨砂） */
.uph-settings-footer {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  flex: 0 0 auto;
  margin: 2px -12px -12px;
  padding: 8px 12px 10px;
  border-top: 0.5px solid rgba(60, 60, 67, 0.11);
  background: rgba(249, 249, 251, 0.92);
  backdrop-filter: blur(18px) saturate(1.6);
  -webkit-backdrop-filter: blur(18px) saturate(1.6);
  box-shadow: 0 -6px 16px -14px rgba(0, 0, 0, 0.45);
}

.uph-footer-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 0;
}

.uph-btn.is-save {
  width: 100%;
  height: 34px;
  min-height: 34px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.uph-dirty-hint {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: #c96a00;
  font-size: 11px;
  font-weight: 550;
  white-space: nowrap;
}

.uph-dirty-hint::before {
  content: "";
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #ff9500;
}

/* ------------------------------------------------------------------- toast */

.uph-toast {
  position: absolute;
  left: 50%;
  bottom: 12px;
  z-index: 2;
  max-width: calc(100% - 24px);
  padding: 7px 12px;
  border-radius: 10px;
  background: rgba(28, 28, 30, 0.90);
  backdrop-filter: blur(14px) saturate(1.6);
  -webkit-backdrop-filter: blur(14px) saturate(1.6);
  color: #f2f2f7;
  font-size: 11px;
  line-height: 1.35;
  box-shadow:
    0 10px 24px -10px rgba(0, 0, 0, 0.55),
    0 0 0 0.5px rgba(255, 255, 255, 0.10) inset;
  opacity: 0;
  transform: translate(-50%, 6px);
  pointer-events: none;
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.uph-toast.is-visible {
  opacity: 1;
  transform: translate(-50%, 0);
}

.uph-toast.is-error {
  background: rgba(215, 0, 21, 0.94);
}

.uph-toast.is-success {
  background: rgba(36, 138, 61, 0.94);
}

/* --------------------------------------------------------------- scrollbar */

.uph-task-list::-webkit-scrollbar,
.uph-settings::-webkit-scrollbar,
.uph-log-view::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.uph-task-list::-webkit-scrollbar-thumb,
.uph-settings::-webkit-scrollbar-thumb {
  border: 2px solid transparent;
  border-radius: 999px;
  background: rgba(142, 142, 147, 0.45);
  background-clip: content-box;
}

.uph-log-view::-webkit-scrollbar-thumb {
  border: 2px solid transparent;
  border-radius: 999px;
  background: rgba(235, 235, 245, 0.28);
  background-clip: content-box;
}

.uph-task-list::-webkit-scrollbar-track,
.uph-settings::-webkit-scrollbar-track,
.uph-log-view::-webkit-scrollbar-track {
  background: transparent;
}

/* ------------------------------------------------------------- small screen */

@media (max-width: 460px) {
  .uph-panel {
    width: calc(100vw - 16px);
  }

  .uph-field {
    align-items: stretch;
    flex-direction: column;
    gap: 4px;
  }

  .uph-field-label {
    max-width: 100%;
  }

  .uph-field-control {
    justify-content: flex-start;
  }

  .uph-field-control .uph-input {
    text-align: left;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
`;

  // src/ui/workbench.ts
  var PANEL_STORAGE_KEY = "unipus.panel.v1";
  var PANEL_HOST_ID = "unipus-ai-helper-host";
  var REPO_URL = "https://github.com/YSJohnson/UnipusAI-Helper";
  var SVG_NS = "http://www.w3.org/2000/svg";
  var GITHUB_ICON_PATH = "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.012 8.012 0 0 0 16 8c0-4.42-3.58-8-8-8Z";
  var PANEL_EXPANDED_WIDTH = 410;
  var PANEL_EXPANDED_HEIGHT = 320;
  var PANEL_COLLAPSED_WIDTH = 180;
  var PANEL_COLLAPSED_HEIGHT = 40;
  var TAB_LABELS = {
    tasks: "任务",
    logs: "日志",
    settings: "设置"
  };
  var PAGE_KIND_LABELS = {
    sso: "登录页",
    ucloud_home: "U 校园",
    ucloud_directory: "课程目录",
    player_v2: "v2 播放器",
    player_v3_shell: "v3 播放器",
    player_v3_frame: "v3 播放器",
    player_v3_quiz_frame: "v3 测验",
    other: "U 校园"
  };
  var PLAYER_PAGE_KINDS = /* @__PURE__ */ new Set([
    "player_v2",
    "player_v3_shell",
    "player_v3_frame",
    "player_v3_quiz_frame"
  ]);
  function resolveWin3(win) {
    if (win) return win;
    return typeof window !== "undefined" ? window : null;
  }
  function resolveDoc3(doc, win) {
    if (doc) return doc;
    try {
      return win?.document ?? null;
    } catch {
      return null;
    }
  }
  function isRecord(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }
  function statusLabel(status) {
    switch (status) {
      case "doing":
        return "进行中";
      case "todo":
        return "未完成";
      case "done":
        return "已完成";
      default:
        return "未知";
    }
  }
  function scoringLabel(task) {
    if (task.is_scored === true) return { text: "● 计分", className: "is-scored" };
    if (task.is_scored === false) return { text: "不计分", className: "is-ungraded" };
    return { text: "计分未知", className: "is-unknown" };
  }
  var STATUS_GLYPHS = {
    done: "✓",
    doing: "◐",
    todo: "○",
    unknown: "?"
  };
  function statusPillText(task, status) {
    const glyph = STATUS_GLYPHS[status] ?? "?";
    const base = String(task.status_text || statusLabel(String(task.status ?? "unknown"))).trim();
    return base.startsWith(glyph) ? base : `${glyph} ${base}`;
  }
  function taskTitle(task) {
    return String(task.l1_title || task.display || "未命名任务");
  }
  function taskSubtitle(task, includeUnit = true) {
    const parts = [
      includeUnit ? task.unit_label || task.unit_name || "" : "",
      task.section || task.l2_title || ""
    ].map((part) => String(part ?? "").trim()).filter(Boolean);
    return parts.join(" · ");
  }
  function unitKeyOf(task) {
    return String(
      task._unit_id || task.unit_label || task.unit_name || "__ungrouped__"
    ).trim();
  }
  function hasUnitInfo(task) {
    return [task._unit_id, task.unit_label, task.unit_name].some(
      (value) => String(value ?? "").trim() !== ""
    );
  }
  function normalizeUnitText(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
  }
  function errorText(error) {
    return error instanceof Error ? error.message : String(error);
  }
  function validateFormConfig(config) {
    try {
      parseTargetAccuracy(config.target_accuracy);
    } catch (error) {
      return errorText(error);
    }
    if (!Number.isFinite(config.max_tokens) || config.max_tokens <= 0) {
      return "max_tokens 必须是大于 0 的整数";
    }
    if (!Number.isFinite(config.temperature) || config.temperature < 0 || config.temperature > 2) {
      return "temperature 必须在 0–2 之间";
    }
    if (!Number.isFinite(config.score_threshold) || config.score_threshold < 0 || config.score_threshold > 100) {
      return "目标分数阈值必须在 0–100 之间";
    }
    if (!Number.isFinite(config.record_score_threshold) || config.record_score_threshold < 0 || config.record_score_threshold > 100) {
      return "录音/口语阈值必须在 0–100 之间";
    }
    if (!Number.isFinite(config.answer_api_timeout) || config.answer_api_timeout < 5 || config.answer_api_timeout > 120) {
      return "答案接口超时必须在 5–120 秒之间";
    }
    if (!Number.isFinite(config.video_playback_rate) || config.video_playback_rate < 0.25 || config.video_playback_rate > 4) {
      return "视频倍速必须在 0.25–4 之间";
    }
    const host = String(config.answer_api_host ?? "").trim();
    if (host) {
      try {
        validateAnswerApiHost(host);
      } catch (error) {
        return `官方答案接口地址无效：${errorText(error)}`;
      }
    }
    for (const [key, label] of [
      ["base_url", "大模型 base_url"],
      ["stt_base_url", "STT base_url"],
      ["tts_base_url", "TTS base_url"],
      ["tts_custom_url", "自定义 TTS 地址"]
    ]) {
      const value = String(config[key] ?? "").trim();
      if (!value) continue;
      if (!/^https?:\/\//i.test(value)) {
        return `${label} 必须以 http:// 或 https:// 开头`;
      }
      try {
        void new URL(value);
      } catch {
        return `${label} 不是合法 URL`;
      }
    }
    try {
      validateConfig(config);
    } catch (error) {
      return errorText(error);
    }
    return "";
  }
  var WorkbenchUI = class {
    _runner;
    _win;
    _doc;
    _storageKey;
    _host = null;
    _shadow = null;
    _panel = null;
    _layout;
    _snapshot = null;
    _unsubscribe = null;
    _mounted = false;
    _menuRegistered = false;
    _settingsDirty = false;
    _settingsPopulated = false;
    _autoScroll = true;
    _logSignature = "";
    _taskSignature = "";
    _toastTimer = null;
    _dragCleanup = null;
    /** 上一帧是否处于任务执行态（`run` / `quick`），用于自动切换 Tab。 */
    _wasExecutingTask = false;
    /** 本次是否由自动跳转切到日志页（用户手动切 Tab 后立即失效）。 */
    _autoSwitchedToLogs = false;
    _query = "";
    _statusFilter = "all";
    /** 折叠的单元分组 key（跨重渲染保留）。 */
    _collapsedUnits = /* @__PURE__ */ new Set();
    _logFilter = "all";
    _fields = /* @__PURE__ */ new Map();
    _statusDot = null;
    _statusText = null;
    /** 状态与页面类型之间的 `·` 分隔符（空闲时随状态一起隐藏）。 */
    _statusSep = null;
    _progressText = null;
    _pageKindPill = null;
    _brandTitle = null;
    /** 标题旁的版本微标签（`v0.1`），收起时隐藏以保持胶囊紧凑。 */
    _versionBadge = null;
    _tabTaskCount = null;
    _stats = /* @__PURE__ */ new Map();
    _dirtyHint = null;
    _speechBadge = null;
    _thresholdBadge = null;
    _advancedDetails = null;
    _collapseBtn = null;
    _hideBtn = null;
    _batchBtn = null;
    _stopRunningBtn = null;
    _activity = null;
    _activityTitle = null;
    _progressBar = null;
    _taskList = null;
    _countLabel = null;
    _logView = null;
    _apiStatus = null;
    _formError = null;
    _formNote = null;
    _importBox = null;
    _importArea = null;
    _toast = null;
    _tabButtons = /* @__PURE__ */ new Map();
    _tabPanels = /* @__PURE__ */ new Map();
    constructor(options) {
      this._runner = options.runner;
      this._win = resolveWin3(options.win);
      this._doc = resolveDoc3(options.doc, this._win);
      this._storageKey = options.storageKey ?? PANEL_STORAGE_KEY;
      this._layout = this._loadLayout();
      const win = this._win;
      if (!win || !this._doc) return;
      try {
        if (win.top !== win.self) return;
      } catch {
        return;
      }
      this._build();
      this._mounted = true;
      this._applyVisibility();
      this._applyPosition();
      this._collapseVisual();
      this._setTab(this._layout.activeTab, false);
      this._render(this._runner.snapshot());
      this._unsubscribe = this._runner.subscribe((snapshot) => this._render(snapshot));
      win.addEventListener("resize", this._onResize);
      this._clampPosition();
    }
    get mounted() {
      return this._mounted;
    }
    get host() {
      return this._host;
    }
    get shadowRoot() {
      return this._shadow;
    }
    get layout() {
      return { ...this._layout };
    }
    // ----------------------------------------------------------------------- //
    // 公开动作
    // ----------------------------------------------------------------------- //
    toggleVisible() {
      if (!this._mounted) return false;
      this._layout.hidden = !this._layout.hidden;
      this._applyVisibility();
      this._saveLayout();
      return !this._layout.hidden;
    }
    resetPosition() {
      if (!this._mounted) return;
      const fallback = this._defaultPosition();
      this._layout.x = fallback.x;
      this._layout.y = fallback.y;
      this._clampPosition();
      this._applyPosition();
      this._saveLayout();
      this._toastMessage("面板位置已重置", "success");
    }
    setCollapsed(collapsed) {
      if (!this._mounted) return;
      this._layout.collapsed = Boolean(collapsed);
      this._collapseVisual();
      this._clampPosition();
      this._saveLayout();
    }
    /** 注册油猴 / 脚本猫菜单命令（幂等；共 6 项高价值入口）。 */
    registerMenuCommands() {
      if (this._menuRegistered) return;
      this._menuRegistered = true;
      gmRegisterMenuCommand("显示 / 隐藏 U校园 AI 工作台", () => {
        this.toggleVisible();
      });
      gmRegisterMenuCommand("折叠 / 展开 U校园 AI 工作台", () => {
        this.setCollapsed(!this._layout.collapsed);
      });
      gmRegisterMenuCommand("重置工作台位置", () => {
        this.resetPosition();
      });
      gmRegisterMenuCommand("快速处理当前页", () => {
        void this._runner.quickSolve();
      });
      gmRegisterMenuCommand("清除官方答案缓存", () => {
        const cleared = this._runner.clearAnswerCache();
        this._toastMessage(cleared ? "官方答案缓存已清除" : "缓存清除失败", cleared ? "success" : "error");
      });
      gmRegisterMenuCommand("导出当前页面结构快照", () => {
        void this._exportStructure();
      });
    }
    exportConfigJson() {
      if (!this._mounted) return "";
      const config = this._collectSettings();
      const error = validateFormConfig(config);
      if (error) {
        this._showFormError(error);
        this._toastMessage(error, "error");
        return "";
      }
      const normalized = validateConfig(config);
      const json = JSON.stringify(normalized, null, 2);
      if (this._importBox && this._importArea) {
        this._openAdvancedGroup();
        this._importBox.hidden = false;
        this._importArea.value = json;
        this._importArea.focus();
        try {
          this._importArea.select();
        } catch {
        }
      }
      this._downloadJson(json);
      this._toastMessage("已生成配置 JSON", "success");
      return json;
    }
    importConfigFromJson(json) {
      if (!this._mounted) return false;
      let imported;
      try {
        const parsed = JSON.parse(String(json ?? ""));
        imported = validateConfig(parsed);
      } catch (error) {
        const message2 = `配置 JSON 无效：${errorText(error)}`;
        this._showFormError(message2);
        this._toastMessage(message2, "error");
        return false;
      }
      const message = validateFormConfig(imported);
      if (message) {
        this._showFormError(message);
        this._toastMessage(message, "error");
        return false;
      }
      const result = this._runner.updateConfig(imported);
      if (!result.ok) {
        const error = result.error ?? "导入配置失败";
        this._showFormError(error);
        this._toastMessage(error, "error");
        return false;
      }
      this._settingsDirty = false;
      this._syncDirtyHint();
      this._populateSettings(this._runner.snapshot().config);
      this._showFormError("");
      this._showFormNote("配置已导入并保存");
      if (this._importBox) this._importBox.hidden = true;
      this._toastMessage("配置已导入", "success");
      return true;
    }
    destroy() {
      if (this._dragCleanup) {
        this._dragCleanup();
        this._dragCleanup = null;
      }
      this._win?.removeEventListener("resize", this._onResize);
      if (this._toastTimer !== null) {
        clearTimeout(this._toastTimer);
        this._toastTimer = null;
      }
      this._unsubscribe?.();
      this._unsubscribe = null;
      this._host?.remove();
      this._host = null;
      this._shadow = null;
      this._panel = null;
      this._mounted = false;
    }
    // ----------------------------------------------------------------------- //
    // 构建 DOM
    // ----------------------------------------------------------------------- //
    _el(tag, className, text) {
      const element = this._doc.createElement(tag);
      if (className) element.className = className;
      if (text !== void 0) element.textContent = text;
      return element;
    }
    _button(text, action, className = "uph-btn") {
      const button = this._el("button", className, text);
      button.type = "button";
      button.dataset.action = action;
      return button;
    }
    _build() {
      const doc = this._doc;
      const existing = doc.getElementById(PANEL_HOST_ID);
      if (existing) existing.remove();
      const host = doc.createElement("div");
      host.id = PANEL_HOST_ID;
      const shadow = host.attachShadow({ mode: "open" });
      const style = doc.createElement("style");
      style.textContent = WORKBENCH_STYLES;
      shadow.appendChild(style);
      const panel = this._el("section", "uph-panel");
      panel.setAttribute("role", "region");
      panel.setAttribute("aria-label", "UnipusAI-Helper 工作台");
      panel.appendChild(this._buildHeader());
      panel.appendChild(this._buildBody());
      const toast = this._el("div", "uph-toast");
      toast.dataset.role = "toast";
      panel.appendChild(toast);
      shadow.appendChild(panel);
      doc.documentElement.appendChild(host);
      this._host = host;
      this._shadow = shadow;
      this._panel = panel;
      this._toast = toast;
      panel.addEventListener("click", (event) => this._onClick(event));
      panel.addEventListener("input", (event) => {
        const target = event.target;
        if (target && target.closest('[data-panel="settings"]')) {
          this._settingsDirty = true;
          this._syncDirtyHint();
        }
        this._onPanelsChange(event);
      });
      panel.addEventListener("change", (event) => {
        const target = event.target;
        if (target && target.closest('[data-panel="settings"]')) {
          this._settingsDirty = true;
          this._syncDirtyHint();
        }
        this._onPanelsChange(event);
      });
      this._attachDrag();
    }
    _buildHeader() {
      const header = this._el("header", "uph-header");
      header.dataset.role = "drag-handle";
      const brand = this._el("div", "uph-brand");
      this._brandTitle = this._el("span", "uph-brand-title", "UnipusAI-Helper");
      brand.appendChild(this._brandTitle);
      this._versionBadge = this._el("span", "uph-version-badge", "");
      this._versionBadge.dataset.role = "version-badge";
      this._versionBadge.hidden = true;
      brand.appendChild(this._versionBadge);
      brand.appendChild(this._repoLink());
      this._statusDot = this._el("span", "uph-status-dot");
      this._statusDot.hidden = true;
      this._statusText = this._el("span", "uph-status-text", "");
      this._statusText.hidden = true;
      this._statusSep = this._el("span", "uph-brand-sep", "·");
      this._statusSep.hidden = true;
      this._pageKindPill = this._el("span", "uph-page-kind", "U 校园");
      this._pageKindPill.dataset.role = "page-kind";
      this._progressText = this._el("span", "uph-progress-text", "");
      this._progressText.hidden = true;
      brand.append(
        this._statusDot,
        this._statusText,
        this._statusSep,
        this._pageKindPill,
        this._progressText
      );
      header.appendChild(brand);
      const meta = this._el("div", "uph-header-meta");
      const collapseBtn = this._button("−", "collapse", "uph-icon-btn is-collapse");
      collapseBtn.title = "折叠";
      collapseBtn.setAttribute("aria-label", "折叠工作台");
      this._collapseBtn = collapseBtn;
      const hideBtn = this._button("×", "hide", "uph-icon-btn is-hide");
      hideBtn.title = "隐藏工作台";
      hideBtn.setAttribute("aria-label", "隐藏工作台");
      this._hideBtn = hideBtn;
      meta.append(collapseBtn, hideBtn);
      header.appendChild(meta);
      return header;
    }
    /** 标题旁的 GitHub 徽标链接：图标 + 「Github仓库」（零 `innerHTML`）。 */
    _repoLink() {
      const link = this._el("a", "uph-github-link");
      link.href = REPO_URL;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.title = "访问 GitHub 仓库";
      link.setAttribute("aria-label", "GitHub 仓库");
      link.dataset.role = "repo-link";
      link.appendChild(this._githubIcon());
      link.appendChild(this._el("span", "uph-github-text", "Github仓库"));
      return link;
    }
    _githubIcon() {
      const doc = this._doc;
      const svg = doc.createElementNS(SVG_NS, "svg");
      svg.setAttribute("viewBox", "0 0 16 16");
      svg.setAttribute("width", "12");
      svg.setAttribute("height", "12");
      svg.setAttribute("fill", "currentColor");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      const path = doc.createElementNS(SVG_NS, "path");
      path.setAttribute("d", GITHUB_ICON_PATH);
      path.setAttribute("fill", "currentColor");
      svg.appendChild(path);
      return svg;
    }
    _buildBody() {
      const body = this._el("div", "uph-body");
      const tabs = this._el("nav", "uph-tabs");
      tabs.setAttribute("role", "tablist");
      for (const tab of ["tasks", "logs", "settings"]) {
        const button = this._el("button", "uph-tab");
        button.type = "button";
        button.dataset.tab = tab;
        button.setAttribute("role", "tab");
        button.appendChild(this._el("span", "uph-tab-label", TAB_LABELS[tab]));
        if (tab === "tasks") {
          const count = this._el("span", "uph-tab-count", "");
          count.dataset.role = "tab-tasks-count";
          count.hidden = true;
          this._tabTaskCount = count;
          button.appendChild(count);
        }
        this._tabButtons.set(tab, button);
        tabs.appendChild(button);
      }
      body.appendChild(tabs);
      const tasksPanel = this._buildTasksPanel();
      const logsPanel = this._buildLogsPanel();
      const settingsPanel = this._buildSettingsPanel();
      this._tabPanels.set("tasks", tasksPanel);
      this._tabPanels.set("logs", logsPanel);
      this._tabPanels.set("settings", settingsPanel);
      body.append(tasksPanel, logsPanel, settingsPanel);
      return body;
    }
    _buildTasksPanel() {
      const panel = this._el("div", "uph-tab-panel");
      panel.dataset.panel = "tasks";
      const hero = this._el("div", "uph-hero-card");
      const actions = this._el("div", "uph-actions");
      const batch = this._button("批量处理勾选", "batch", "uph-btn");
      this._batchBtn = batch;
      actions.append(
        batch,
        this._button("处理当前页", "quick", "uph-btn"),
        this._button("扫描全部", "scan", "uph-btn"),
        this._button("扫描本单元", "scan-unit", "uph-btn")
      );
      hero.append(actions, this._buildStatsStrip());
      panel.appendChild(hero);
      const activity = this._el("div", "uph-activity");
      activity.hidden = true;
      const title = this._el("div", "uph-activity-title");
      title.appendChild(this._el("span", "uph-activity-dot"));
      this._activityTitle = this._el("span", "uph-activity-text", "");
      title.appendChild(this._activityTitle);
      const progress = this._el("div", "uph-progress");
      this._progressBar = this._el("div", "uph-progress-bar");
      progress.appendChild(this._progressBar);
      activity.append(title, progress);
      this._activity = activity;
      panel.appendChild(activity);
      const filterCard = this._el("div", "uph-filter-card");
      const filters = this._el("div", "uph-filters");
      const search = this._el("input", "uph-input");
      search.type = "search";
      search.placeholder = "搜索任务 / 单元 / 章节";
      search.dataset.role = "task-search";
      search.value = this._query;
      const statusSelect = this._el("select", "uph-select");
      statusSelect.dataset.role = "task-status-filter";
      for (const [value, label] of [
        ["all", "全部状态"],
        ["pending", "未完成"],
        ["doing", "进行中"],
        ["done", "已完成"],
        ["unknown", "未知"]
      ]) {
        const option = this._el("option", void 0, label);
        option.value = value;
        statusSelect.appendChild(option);
      }
      statusSelect.value = this._statusFilter;
      filters.append(search, statusSelect);
      filterCard.appendChild(filters);
      const quick = this._el("div", "uph-quick-select");
      for (const [mode, label] of [
        ["pending", "未完成必修"],
        ["required", "全部必修"],
        ["all", "全选"],
        ["none", "清空"]
      ]) {
        const button = this._button(label, "select", "uph-btn is-ghost is-small");
        button.dataset.select = mode;
        quick.appendChild(button);
      }
      const excludeLabel = this._el("label", "uph-check");
      const exclude = this._el("input");
      exclude.type = "checkbox";
      exclude.dataset.role = "exclude-ungraded";
      excludeLabel.append(exclude, this._el("span", void 0, "排除不计分"));
      quick.appendChild(excludeLabel);
      this._countLabel = this._el("span", "uph-count", "已选 0 / 共 0");
      quick.appendChild(this._countLabel);
      filterCard.appendChild(quick);
      panel.appendChild(filterCard);
      this._taskList = this._el("div", "uph-task-list");
      panel.appendChild(this._taskList);
      return panel;
    }
    /** 3 个 KPI 指标（已选 / 待完成 / 已完成）。 */
    _buildStatsStrip() {
      const stats = this._el("div", "uph-stats");
      stats.dataset.role = "task-stats";
      for (const [role, label] of [
        ["selected", "已选"],
        ["pending", "待完成"],
        ["done", "已完成"]
      ]) {
        const tile = this._el("div", `uph-stat is-${role}`);
        tile.dataset.role = `stat-${role}`;
        const value = this._el("span", "uph-stat-value", "0");
        const name = this._el("span", "uph-stat-label", label);
        tile.append(value, name);
        this._stats.set(role, { tile, value });
        stats.appendChild(tile);
      }
      return stats;
    }
    _buildLogsPanel() {
      const panel = this._el("div", "uph-tab-panel");
      panel.dataset.panel = "logs";
      panel.hidden = true;
      const toolbar = this._el("div", "uph-log-toolbar");
      const select = this._el("select", "uph-select");
      select.dataset.role = "log-filter";
      for (const [value, label] of [
        ["all", "全部级别"],
        ["success", "成功"],
        ["warning", "警告"],
        ["error", "错误"]
      ]) {
        const option = this._el("option", void 0, label);
        option.value = value;
        select.appendChild(option);
      }
      select.value = "all";
      const stopRunning = this._button(
        "停止处理",
        "stop-running",
        "uph-btn is-small is-danger"
      );
      stopRunning.hidden = true;
      this._stopRunningBtn = stopRunning;
      toolbar.append(
        select,
        stopRunning,
        this._el("span", "uph-spacer"),
        this._button("复制", "copy-logs", "uph-btn is-small"),
        this._button("导出", "export-logs", "uph-btn is-small"),
        this._button("导出结构", "export-structure", "uph-btn is-small"),
        this._button("清空", "clear-logs", "uph-btn is-small is-ghost")
      );
      panel.appendChild(toolbar);
      this._logView = this._el("div", "uph-log-view");
      this._logView.dataset.role = "log-view";
      this._logView.addEventListener("scroll", () => {
        const view = this._logView;
        if (!view) return;
        this._autoScroll = view.scrollHeight - view.scrollTop - view.clientHeight < 24;
      });
      panel.appendChild(this._logView);
      return panel;
    }
    _buildSettingsPanel() {
      const panel = this._el("div", "uph-tab-panel");
      panel.dataset.panel = "settings";
      panel.hidden = true;
      const scroll = this._el("div", "uph-settings");
      this._formError = this._el("div", "uph-form-error");
      this._formError.dataset.role = "form-error";
      this._formError.hidden = true;
      this._formNote = this._el("div", "uph-form-note");
      this._formNote.dataset.role = "form-note";
      this._formNote.hidden = true;
      scroll.append(this._formError, this._formNote);
      scroll.appendChild(this._sectionCap("大模型 API"));
      scroll.appendChild(this._buildApiGroup());
      scroll.appendChild(this._sectionCap("常用作答策略"));
      scroll.appendChild(this._buildCommonGroup());
      scroll.appendChild(this._sectionCap("学习时长"));
      scroll.appendChild(this._buildStudyTimeGroup());
      scroll.appendChild(this._sectionCap("进阶选项"));
      const advanced = this._el("div", "uph-group uph-group-stack");
      advanced.append(
        this._buildAnswerApiAdvancedGroup(),
        this._buildThresholdsVideoGroup(),
        this._buildSpeechGroup(),
        this._buildAdvancedGroup()
      );
      scroll.appendChild(advanced);
      panel.appendChild(scroll);
      const footer = this._el("div", "uph-settings-footer");
      this._dirtyHint = this._el("span", "uph-dirty-hint", "有未保存更改");
      this._dirtyHint.dataset.role = "dirty-hint";
      this._dirtyHint.hidden = true;
      const footerRow = this._el("div", "uph-footer-row");
      footerRow.appendChild(this._dirtyHint);
      footer.append(
        footerRow,
        this._button("保存配置", "save-config", "uph-btn is-primary is-save")
      );
      panel.appendChild(footer);
      return panel;
    }
    /** iOS 分组设置里的小节标题（大模型 API / 常用作答策略 / 进阶选项）。 */
    _sectionCap(text) {
      return this._el("div", "uph-section-cap", text);
    }
    _group(group) {
      const container = this._el("div", "uph-group");
      container.dataset.group = group;
      return container;
    }
    /** 原生 `<details>` 折叠卡（默认折叠，带标题 / 右侧徽标 / 旋转折角）。 */
    _foldGroup(title, group, badgeText = "", className = "uph-group is-collapsible") {
      const details = this._el("details", className);
      details.dataset.group = group;
      const summary = this._el("summary", "uph-group-summary");
      summary.appendChild(this._el("span", "uph-group-title", title));
      const badge = this._el("span", "uph-group-badge", badgeText);
      badge.hidden = !badgeText;
      summary.append(badge, this._el("span", "uph-chevron", "›"));
      details.appendChild(summary);
      const body = this._el("div", "uph-group-body");
      details.appendChild(body);
      return { details, body, badge };
    }
    _field(group, label, field, control, options = {}) {
      const row = this._el("div", `uph-field${options.stacked ? " is-stacked" : ""}`);
      const labelEl = this._el("label", "uph-field-label", label);
      labelEl.setAttribute("for", `uph-${field}`);
      const wrapper = this._el("div", "uph-field-control");
      wrapper.appendChild(control);
      row.append(labelEl, wrapper);
      if (options.hint) {
        row.appendChild(this._el("div", "uph-field-hint", options.hint));
      }
      group.appendChild(row);
    }
    _textInput(field, type = "text") {
      const input = this._el("input", "uph-input");
      input.id = `uph-${field}`;
      input.type = type;
      input.dataset.field = field;
      if (type === "number") input.step = "any";
      this._fields.set(field, input);
      return input;
    }
    _checkboxInput(field) {
      const input = this._el("input");
      input.id = `uph-${field}`;
      input.type = "checkbox";
      input.dataset.field = field;
      this._fields.set(field, input);
      return input;
    }
    _selectInput(field, options) {
      const select = this._el("select", "uph-select");
      select.id = `uph-${field}`;
      select.dataset.field = field;
      for (const [value, label] of options) {
        const option = this._el("option", void 0, label);
        option.value = value;
        select.appendChild(option);
      }
      this._fields.set(field, select);
      return select;
    }
    _secretRow(group, label, field, hint) {
      const input = this._textInput(field, "password");
      const toggle = this._button("显示", "toggle-secret", "uph-btn is-small is-ghost");
      toggle.dataset.target = field;
      const wrapper = this._el("div", "uph-secret-row");
      wrapper.append(input, toggle);
      this._field(group, label, field, wrapper, hint ? { hint } : {});
    }
    _textWithPlaceholder(field, placeholder, type = "text") {
      const input = this._textInput(field, type);
      input.placeholder = placeholder;
      return input;
    }
    _switchRow(group, label, field, switchText, hint) {
      const input = this._checkboxInput(field);
      const wrapper = this._el("label", "uph-switch");
      wrapper.append(input, this._el("span", void 0, switchText));
      this._field(group, label, field, wrapper, hint ? { hint } : {});
    }
    // ----------------------------------------------------------------------- //
    // Tier 1：常驻展开的核心配置
    // ----------------------------------------------------------------------- //
    _buildApiGroup() {
      const group = this._group("api");
      this._field(
        group,
        "接口地址",
        "base_url",
        this._textWithPlaceholder("base_url", "https://api.openai.com/v1")
      );
      this._secretRow(group, "API Key", "api_key");
      this._field(
        group,
        "模型名称",
        "model",
        this._textWithPlaceholder("model", "gpt-4o-mini / deepseek-chat")
      );
      const statusRow = this._el("div", "uph-field");
      statusRow.appendChild(this._el("label", "uph-field-label", "接口状态"));
      const controls = this._el("div", "uph-field-control");
      this._apiStatus = this._el("span", "uph-api-status", "未检测");
      this._apiStatus.dataset.role = "api-status";
      controls.append(
        this._apiStatus,
        this._button("测试接口", "test-api", "uph-btn is-small")
      );
      statusRow.appendChild(controls);
      group.appendChild(statusRow);
      const more = this._foldGroup(
        "更多模型参数",
        "api-more",
        "Token · 温度 · 截图",
        "uph-sub-collapse"
      );
      this._field(
        more.body,
        "最大 Token",
        "max_tokens",
        this._textInput("max_tokens", "number")
      );
      this._field(
        more.body,
        "采样温度",
        "temperature",
        this._textInput("temperature", "number"),
        { hint: "0–2，越高越发散" }
      );
      this._switchRow(more.body, "题目截图答题", "screenshot", "截图辅助作答");
      group.appendChild(more.details);
      return group;
    }
    _buildCommonGroup() {
      const group = this._group("common");
      this._switchRow(
        group,
        "官方答案接口",
        "answer_api_enabled",
        "启用官方答案接口"
      );
      this._switchRow(
        group,
        "自动提交",
        "auto_submit",
        "作答完成后自动提交"
      );
      this._switchRow(
        group,
        "排除不计分",
        "exclude_ungraded",
        "扫描 / 批量时排除不计分任务"
      );
      this._switchRow(
        group,
        "扫描排除已完成",
        "exclude_completed",
        "剔除已完成任务",
        "开启后扫描结果不含已完成任务；分数低于目标正确率的仍保留以便重做"
      );
      this._switchRow(
        group,
        "词汇题录音",
        "vocab_record_enabled",
        "逐词跟读录音",
        "开启时逐词跟读录音；关闭时直接翻到最后一词（不录音）"
      );
      this._field(
        group,
        "跳过录音模式",
        "skip_record_mode",
        this._selectInput("skip_record_mode", [
          ["off", "关闭"],
          ["follow_aloud", "仅跟读"],
          ["all", "全部录音"]
        ])
      );
      this._field(
        group,
        "目标正确率",
        "target_accuracy",
        this._textWithPlaceholder("target_accuracy", "100 或 80-90"),
        { hint: "0–100：低于目标的题会重做" }
      );
      this._switchRow(
        group,
        "录音评分门槛",
        "record_score_gate",
        "提交前自检",
        "提交前逐条检查录音评分，未达标的重录；仍未达标则拦住提交"
      );
      this._field(
        group,
        "录音通过线",
        "record_pass_score",
        this._textWithPlaceholder("record_pass_score", "80"),
        { hint: "0–100：低于该分数的录音条目必须重录（默认 80）" }
      );
      this._field(
        group,
        "角色扮演角色",
        "role_play_prefer_role",
        this._selectInput("role_play_prefer_role", [
          ["A", "A 角色"],
          ["B", "B 角色"]
        ]),
        { hint: "只念该角色的台词，不再朗读对方内容" }
      );
      this._field(
        group,
        "自动重录轮数",
        "record_gate_rounds",
        this._textWithPlaceholder("record_gate_rounds", "3"),
        { hint: "每轮只重录未达标的条目" }
      );
      this._field(
        group,
        "等待人工重录（秒）",
        "record_gate_wait_ms",
        this._textWithPlaceholder("record_gate_wait_ms", "90000"),
        { hint: "自动重录仍不达标时，等待手动重录的时长（毫秒，默认 90000）" }
      );
      return group;
    }
    // ----------------------------------------------------------------------- //
    // Tier 2：默认折叠的进阶配置
    // ----------------------------------------------------------------------- //
    _buildAnswerApiAdvancedGroup() {
      const folded = this._foldGroup(
        "官方答案进阶",
        "answer-api-advanced",
        "默认官方地址"
      );
      const body = folded.body;
      this._switchRow(body, "答案缓存", "answer_api_cache", "启用答案缓存");
      this._field(
        body,
        "接口 Host",
        "answer_api_host",
        this._textWithPlaceholder("answer_api_host", "留空默认 https://ucontent.unipus.cn")
      );
      this._secretRow(body, "签名 Secret", "answer_api_secret");
      this._field(
        body,
        "自定义 open_id",
        "answer_api_open_id",
        this._textWithPlaceholder("answer_api_open_id", "留空自动读取登录态")
      );
      this._field(
        body,
        "请求超时 (秒)",
        "answer_api_timeout",
        this._textInput("answer_api_timeout", "number")
      );
      const actions = this._el("div", "uph-group-actions");
      actions.appendChild(
        this._button("清除答案缓存", "clear-cache", "uph-btn is-small is-danger")
      );
      body.appendChild(actions);
      return folded.details;
    }
    /** 学习时长守护：按课程类型设每日目标，摊到任务里或任务后挂机补足。 */
    _buildStudyTimeGroup() {
      const group = this._group("study-time");
      this._switchRow(
        group,
        "学习时长守护",
        "study_time_enabled",
        "按目标补足在线时长",
        "视听说默认 2 小时、读写教程默认 8 小时；页面按真实时间累计，不伪造上报"
      );
      this._field(
        group,
        "视听说目标（分钟）",
        "study_time_minutes_listen_speak",
        this._textWithPlaceholder("study_time_minutes_listen_speak", "120"),
        { hint: "标题含「视听说」的课程生效，默认 120 = 2 小时" }
      );
      this._field(
        group,
        "读写教程目标（分钟）",
        "study_time_minutes_read_write",
        this._textWithPlaceholder("study_time_minutes_read_write", "480"),
        { hint: "标题含「读写」的课程生效，默认 480 = 8 小时" }
      );
      this._field(
        group,
        "其他课程目标（分钟）",
        "study_time_minutes_default",
        this._textWithPlaceholder("study_time_minutes_default", "0"),
        { hint: "识别不出课程类型时使用，0 = 不设目标" }
      );
      this._field(
        group,
        "补时策略",
        "study_time_strategy",
        this._selectInput("study_time_strategy", [
          ["spread", "摊到每个任务前停留"],
          ["tail", "任务做完后挂机补时"]
        ]),
        { hint: "任务多建议摊时；任务少建议挂机" }
      );
      this._field(
        group,
        "单任务最多停留（分钟）",
        "study_time_max_pad_min",
        this._textWithPlaceholder("study_time_max_pad_min", "15"),
        { hint: "防止任务很少时一次等几小时（0 = 不限）" }
      );
      this._switchRow(
        group,
        "任务后继续补时",
        "study_time_keepalive",
        "未达标时挂机倒计时",
        "任务全部做完仍不达标时停在当前页计时，右下角可随时结束"
      );
      this._field(
        group,
        "每题停留（秒）",
        "question_dwell_seconds",
        this._textWithPlaceholder("question_dwell_seconds", "30"),
        { hint: "每道小题提交前停留这么久（默认 30s/题），用于累计平台学习时长" }
      );
      this._switchRow(
        group,
        "播放听力音频",
        "play_page_audio",
        "听力题先播完音频",
        "听力页先把本页音频正常播完再作答；被浏览器拦截时改静音播放"
      );
      this._switchRow(
        group,
        "休息提醒",
        "rest_reminder_enabled",
        "点「我已知晓」后停 5 分钟",
        "平台弹「请休息一会儿再学习」时自动确认并停手，休息期间学习时长照常累计"
      );
      this._field(
        group,
        "休息时长（分钟）",
        "rest_pause_minutes",
        this._textWithPlaceholder("rest_pause_minutes", "5"),
        { hint: "点掉提醒后停手的分钟数（默认 5，0 = 不休息）" }
      );
      return group;
    }
    _buildThresholdsVideoGroup() {
      const folded = this._foldGroup(
        "重做阈值与视频倍速",
        "thresholds-video",
        ""
      );
      this._thresholdBadge = folded.badge;
      this._field(
        folded.body,
        "目标分数阈值",
        "score_threshold",
        this._textInput("score_threshold", "number"),
        { hint: "低于该分数会重做（0–100）" }
      );
      this._field(
        folded.body,
        "录音分数阈值",
        "record_score_threshold",
        this._textInput("record_score_threshold", "number")
      );
      this._field(
        folded.body,
        "视频播放倍速",
        "video_playback_rate",
        this._textInput("video_playback_rate", "number"),
        { hint: "0.25–4 倍速" }
      );
      return folded.details;
    }
    _buildSpeechGroup() {
      const folded = this._foldGroup("语音识别与合成 (STT / TTS)", "speech");
      this._speechBadge = folded.badge;
      const body = folded.body;
      this._switchRow(body, "启用 STT", "stt_enabled", "语音转写（STT）");
      this._field(
        body,
        "STT 地址",
        "stt_base_url",
        this._textWithPlaceholder("stt_base_url", "https://api.example.com/v1")
      );
      this._secretRow(body, "STT Key", "stt_api_key");
      this._field(
        body,
        "STT 模型",
        "stt_model",
        this._textWithPlaceholder("stt_model", "whisper-1")
      );
      this._field(
        body,
        "TTS 引擎",
        "tts_engine",
        this._selectInput("tts_engine", [
          ["off", "关闭（自动免密钥）"],
          ["baidu", "百度发音（免密钥）"],
          ["youdao", "有道词典发音（单词）"],
          ["openai", "OpenAI 兼容"],
          ["custom", "自定义 HTTP"]
        ])
      );
      this._field(
        body,
        "TTS 地址",
        "tts_base_url",
        this._textWithPlaceholder("tts_base_url", "https://api.example.com/v1")
      );
      this._secretRow(body, "TTS Key", "tts_api_key");
      this._field(
        body,
        "TTS 模型",
        "tts_model",
        this._textWithPlaceholder("tts_model", "tts-1")
      );
      this._field(
        body,
        "TTS 音色",
        "tts_voice",
        this._textWithPlaceholder("tts_voice", "alloy")
      );
      this._field(
        body,
        "自定义 TTS 地址",
        "tts_custom_url",
        this._textWithPlaceholder("tts_custom_url", "https://api.example.com/tts")
      );
      this._switchRow(
        body,
        "朗读题免密钥发音",
        "tts_auto_youdao",
        "TTS 关闭时自动用百度发音念整句（失败退回有道单词），无需 Key"
      );
      return folded.details;
    }
    _buildAdvancedGroup() {
      const folded = this._foldGroup(
        "调试与配置导入导出",
        "advanced",
        "调试 · 导入导出"
      );
      this._advancedDetails = folded.details;
      const body = folded.body;
      this._switchRow(body, "调试日志", "debug_mode", "显示调试日志");
      const actions = this._el("div", "uph-group-actions");
      actions.append(
        this._button("导出 JSON", "export-config", "uph-btn is-small"),
        this._button("导入 JSON", "import-config", "uph-btn is-small"),
        this._button("恢复默认", "reset-config", "uph-btn is-small is-danger")
      );
      body.appendChild(actions);
      const importBox = this._el("div", "uph-import-box");
      importBox.dataset.role = "import-box";
      importBox.hidden = true;
      const area = this._el("textarea", "uph-textarea");
      area.dataset.role = "import-json";
      area.placeholder = "粘贴配置 JSON 后点击「应用导入」";
      this._importArea = area;
      const importActions = this._el("div", "uph-group-actions");
      importActions.append(
        this._button("应用导入", "apply-import", "uph-btn is-primary is-small"),
        this._button("取消", "cancel-import", "uph-btn is-small is-ghost")
      );
      importBox.append(area, importActions);
      this._importBox = importBox;
      body.appendChild(importBox);
      return folded.details;
    }
    // ----------------------------------------------------------------------- //
    // 渲染
    // ----------------------------------------------------------------------- //
    /** 只有真正执行任务（run / quick）才自动跳日志；扫描要留在任务页看结果。 */
    _isExecutingTask(snapshot) {
      return Boolean(
        snapshot.busy && (snapshot.operation === "run" || snapshot.operation === "quick")
      );
    }
    /**
     * 任务开始 → 自动跳到日志页；任务结束 → 自动回到任务页。
     * 两处跳转都不持久化，避免刷新 / 回课程目录后卡在日志页。
     */
    _syncAutoTab(snapshot) {
      const executing = this._isExecutingTask(snapshot);
      if (!this._wasExecutingTask && executing) {
        if (this._layout.activeTab !== "logs") {
          this._setTab("logs", false);
          this._autoSwitchedToLogs = true;
        }
      } else if (this._wasExecutingTask && !executing) {
        if (this._autoSwitchedToLogs && this._layout.activeTab === "logs") {
          this._setTab("tasks", false);
        }
        this._autoSwitchedToLogs = false;
      }
      this._wasExecutingTask = executing;
    }
    _render(snapshot) {
      if (!this._mounted) return;
      this._snapshot = snapshot;
      this._syncAutoTab(snapshot);
      this._renderHeader(snapshot);
      this._renderActions(snapshot);
      this._renderTasks(snapshot);
      this._renderLogs(snapshot);
      if (!this._settingsPopulated) {
        this._populateSettings(snapshot.config);
        this._settingsPopulated = true;
      } else if (!this._settingsDirty) {
        this._populateSettings(snapshot.config);
      }
      this._renderApiStatus(snapshot);
    }
    _renderHeader(snapshot) {
      const text = snapshot.error ? `${snapshot.status} · ${snapshot.error}` : snapshot.status;
      const showStatus = Boolean(snapshot.error) || Boolean(snapshot.status) && snapshot.status !== "就绪";
      if (this._statusText) {
        this._statusText.textContent = showStatus ? text : "";
        this._statusText.title = showStatus ? text : "";
        this._statusText.hidden = !showStatus;
      }
      if (this._statusSep) {
        this._statusSep.hidden = !showStatus;
      }
      if (this._statusDot) {
        this._statusDot.className = "uph-status-dot";
        this._statusDot.hidden = !showStatus;
        if (snapshot.status === "需要检查") {
          this._statusDot.classList.add("is-error");
        } else if (snapshot.status === "等待登录") {
          this._statusDot.classList.add("is-warning");
        } else if (snapshot.status === "已停止") {
          this._statusDot.classList.add("is-idle");
        } else if (snapshot.busy || snapshot.status.startsWith("正在")) {
          this._statusDot.classList.add("is-busy");
        }
      }
      if (this._progressText) {
        const { completed, total } = snapshot.progress;
        const text2 = total > 0 ? `${completed}/${total}` : snapshot.busy ? "处理中" : "";
        this._progressText.textContent = text2;
        this._progressText.hidden = !text2;
      }
      if (this._brandTitle) {
        const version = String(snapshot.version ?? "").trim().replace(/^v/i, "");
        if (this._versionBadge) {
          this._versionBadge.textContent = version ? "v" + version : "";
          this._versionBadge.hidden = !version;
        }
        this._brandTitle.title = version ? `UnipusAI-Helper v${version}` : "UnipusAI-Helper";
      }
      if (this._pageKindPill) {
        const kind = String(snapshot.pageKind ?? "");
        this._pageKindPill.textContent = PAGE_KIND_LABELS[kind] ?? "U 校园";
        this._pageKindPill.classList.toggle("is-player", PLAYER_PAGE_KINDS.has(kind));
      }
    }
    _renderActions(snapshot) {
      const panel = this._panel;
      if (!panel) return;
      const scanAll = panel.querySelector('[data-action="scan"]');
      const scanUnit = panel.querySelector('[data-action="scan-unit"]');
      const quick = panel.querySelector('[data-action="quick"]');
      for (const button of [scanAll, scanUnit, quick]) {
        if (button) button.disabled = snapshot.busy;
      }
      let primaryAction = null;
      if (!snapshot.busy) {
        if (PLAYER_PAGE_KINDS.has(String(snapshot.pageKind ?? ""))) {
          primaryAction = "quick";
        } else if (snapshot.tasks.length === 0) {
          primaryAction = "scan";
        } else {
          primaryAction = "batch";
        }
      }
      const emphasize = (action, button) => {
        if (!button) return;
        const hero = action === primaryAction;
        button.classList.toggle("is-primary", hero);
        button.classList.toggle("is-hero", hero);
      };
      emphasize("scan", scanAll);
      emphasize("scan-unit", scanUnit);
      emphasize("quick", quick);
      if (this._batchBtn) {
        const stoppable = snapshot.busy;
        this._batchBtn.textContent = stoppable ? "停止处理" : "批量处理勾选";
        this._batchBtn.classList.toggle("is-danger", stoppable);
        this._batchBtn.classList.toggle("is-primary", !stoppable && primaryAction === "batch");
        this._batchBtn.classList.toggle("is-hero", stoppable || primaryAction === "batch");
        this._batchBtn.disabled = false;
      }
      const tintedAction = snapshot.busy ? null : primaryAction === "quick" ? "batch" : "quick";
      for (const [action, button] of [
        ["batch", this._batchBtn],
        ["quick", quick],
        ["scan", scanAll],
        ["scan-unit", scanUnit]
      ]) {
        if (button) button.classList.toggle("is-tinted", action === tintedAction);
      }
      if (this._stopRunningBtn) this._stopRunningBtn.hidden = !snapshot.busy;
      panel.querySelectorAll("[data-select]").forEach((button) => {
        button.disabled = snapshot.busy;
      });
    }
    _visibleTasks(snapshot) {
      const query = this._query.trim().toLowerCase();
      return snapshot.tasks.filter((task) => {
        if (snapshot.excludeUngraded && task.is_scored === false) return false;
        const status = String(task.status ?? "unknown");
        if (this._statusFilter === "pending" && status !== "todo") return false;
        if (this._statusFilter === "doing" && status !== "doing") return false;
        if (this._statusFilter === "done" && status !== "done") return false;
        if (this._statusFilter === "unknown" && status !== "unknown") return false;
        if (!query) return true;
        const haystack = [
          task.l1_title,
          task.l2_title,
          task.display,
          task.unit_label,
          task.unit_name,
          task.section
        ].map((part) => String(part ?? "").toLowerCase()).join(" ");
        return haystack.includes(query);
      });
    }
    _renderTasks(snapshot) {
      if (!this._taskList) return;
      if (this._countLabel) {
        this._countLabel.textContent = `已选 ${snapshot.selectedIds.length} / 共 ${snapshot.tasks.length}`;
      }
      if (this._tabTaskCount) {
        const total = snapshot.tasks.length;
        this._tabTaskCount.textContent = total > 0 ? String(total) : "";
        this._tabTaskCount.hidden = total <= 0;
      }
      this._renderStats(snapshot);
      const excludeInput = this._panel?.querySelector(
        '[data-role="exclude-ungraded"]'
      );
      if (excludeInput) excludeInput.checked = snapshot.excludeUngraded;
      if (this._activity && this._activityTitle && this._progressBar) {
        const active = Boolean(snapshot.activeTaskTitle) || snapshot.busy;
        this._activity.hidden = !active;
        if (active) {
          const text = snapshot.activeTaskTitle ? `正在处理：${snapshot.activeTaskTitle}` : `${snapshot.status}…`;
          this._activityTitle.textContent = text;
          this._activityTitle.title = text;
          const { completed, total } = snapshot.progress;
          const indeterminate = total <= 0 && snapshot.busy;
          this._progressBar.parentElement?.classList.toggle(
            "is-indeterminate",
            indeterminate
          );
          const percent = total > 0 ? Math.min(100, completed / total * 100) : 0;
          this._progressBar.style.width = indeterminate ? "35%" : `${percent}%`;
        }
      }
      const visible2 = this._visibleTasks(snapshot);
      const selected = new Set(snapshot.selectedIds);
      const sig = JSON.stringify({
        ids: visible2.map((task) => String(task.id)),
        selected: [...snapshot.selectedIds],
        statuses: visible2.map((task) => task.status),
        scores: visible2.map((task) => `${task.session_score ?? task.score ?? ""}:${task.score_abnormal ?? false}`),
        active: snapshot.activeTaskId,
        exclude: snapshot.excludeUngraded,
        busy: snapshot.busy,
        q: this._query,
        f: this._statusFilter,
        units: visible2.map(
          (task) => [task._unit_id, task.unit_label, task.unit_name].map((value) => String(value ?? "").trim()).join("|")
        ),
        collapsed: [...this._collapsedUnits].sort()
      });
      if (sig === this._taskSignature) return;
      this._taskSignature = sig;
      const groups = this._groupByUnit(visible2);
      const scrollTop = this._taskList.scrollTop;
      const list = this._taskList;
      list.textContent = "";
      list.classList.toggle("is-grouped", Boolean(groups));
      if (!visible2.length) {
        list.appendChild(this._emptyState(snapshot.tasks.length > 0));
        return;
      }
      const frag = this._doc.createDocumentFragment();
      if (!groups) {
        for (const task of visible2) {
          frag.appendChild(this._buildTaskRow(task, snapshot, selected, false));
        }
      } else {
        for (const group of groups) {
          frag.appendChild(this._buildUnitGroup(group, snapshot, selected));
        }
      }
      list.appendChild(frag);
      list.scrollTop = scrollTop;
    }
    /**
     * 按单元分组（保留扫描顺序）。
     * 全部可见任务都没有单元信息时返回 `null`，保持原有的扁平列表。
     */
    _groupByUnit(visible2) {
      if (!visible2.some(hasUnitInfo)) return null;
      const groups = /* @__PURE__ */ new Map();
      for (const task of visible2) {
        const key = unitKeyOf(task);
        const label = normalizeUnitText(task.unit_label);
        const name = normalizeUnitText(task.unit_name);
        const subtitle = label && name && label !== name ? name : "";
        const group = groups.get(key);
        if (group) {
          if (!group.subtitle && subtitle) group.subtitle = subtitle;
          group.tasks.push(task);
          continue;
        }
        groups.set(key, {
          key,
          title: label || name || "未分组",
          subtitle,
          tasks: [task]
        });
      }
      return [...groups.values()];
    }
    /** 单元内可勾选任务（`excludeUngraded` 生效时剔除不计分任务）。 */
    _unitSelectable(group, snapshot) {
      return group.tasks.filter(
        (task) => !(snapshot.excludeUngraded && task.is_scored === false)
      );
    }
    /** 单个单元折叠卡片：全选勾选框 + 折叠按钮 + 进度摘要 + 任务行。 */
    _buildUnitGroup(group, snapshot, selected) {
      const wrapper = this._el("div", "uph-unit-group");
      wrapper.dataset.unitGroup = group.key;
      const selectable = this._unitSelectable(group, snapshot);
      const selectedCount = selectable.filter(
        (task) => selected.has(String(task.id))
      ).length;
      const header = this._el("div", "uph-unit-header");
      const checkbox = this._el("input", "uph-unit-check");
      checkbox.type = "checkbox";
      checkbox.dataset.unitCheck = group.key;
      checkbox.checked = selectable.length > 0 && selectedCount === selectable.length;
      checkbox.indeterminate = selectedCount > 0 && selectedCount < selectable.length;
      checkbox.disabled = snapshot.busy || selectable.length === 0;
      checkbox.setAttribute("aria-label", `${group.title} 全选`);
      checkbox.addEventListener("click", (event) => event.stopPropagation());
      header.appendChild(checkbox);
      const toggle = this._el("button", "uph-unit-toggle");
      toggle.type = "button";
      toggle.dataset.action = "toggle-unit";
      toggle.dataset.unitKey = group.key;
      const chevron = this._el("span", "uph-unit-chevron", "›");
      chevron.setAttribute("aria-hidden", "true");
      const titleEl = this._el("span", "uph-unit-title", group.title);
      titleEl.title = group.title;
      toggle.append(chevron, titleEl);
      if (group.subtitle) {
        const subEl = this._el("span", "uph-unit-subtitle", group.subtitle);
        subEl.title = group.subtitle;
        toggle.appendChild(subEl);
      }
      header.appendChild(toggle);
      const meta = this._el("span", "uph-unit-meta");
      const total = group.tasks.length;
      const doneCount = group.tasks.filter(
        (task) => String(task.status ?? "") === "done"
      ).length;
      if (selectedCount > 0) {
        meta.textContent = `已选 ${selectedCount}/${total}`;
        meta.classList.add("is-selected");
      } else {
        meta.textContent = `${doneCount}/${total}`;
        meta.classList.add(doneCount === total ? "is-done" : "is-muted");
      }
      header.appendChild(meta);
      wrapper.appendChild(header);
      const activeId = snapshot.operation === "run" ? String(snapshot.activeTaskId ?? "") : "";
      const autoExpand = this._query.trim() !== "" || activeId !== "" && group.tasks.some((task) => String(task.id) === activeId);
      const collapsed = this._collapsedUnits.has(group.key) && !autoExpand;
      toggle.setAttribute("aria-expanded", String(!collapsed));
      wrapper.classList.toggle("is-collapsed", collapsed);
      const items = this._el("div", "uph-unit-items");
      items.hidden = collapsed;
      const frag = this._doc.createDocumentFragment();
      for (const task of group.tasks) {
        frag.appendChild(this._buildTaskRow(task, snapshot, selected, true));
      }
      items.appendChild(frag);
      wrapper.appendChild(items);
      return wrapper;
    }
    /** 单条任务行（`inUnit` 时省略重复的单元名）。 */
    _buildTaskRow(task, snapshot, selected, inUnit) {
      const id = String(task.id);
      const isSelected = selected.has(id);
      const isActive = snapshot.operation === "run" && id === snapshot.activeTaskId;
      const rawStatus = String(task.status ?? "unknown");
      const status = rawStatus === "todo" || rawStatus === "doing" || rawStatus === "done" ? rawStatus : "unknown";
      const row = this._el("label", `uph-task is-${status}`);
      row.dataset.taskId = id;
      if (isSelected) row.classList.add("is-selected");
      if (isActive) row.classList.add("is-active");
      if (!task.is_compulsory && task.is_scored === false) {
        row.classList.add("is-low-priority");
      }
      const checkbox = this._el("input");
      checkbox.type = "checkbox";
      checkbox.checked = isSelected;
      checkbox.dataset.taskCheck = id;
      checkbox.disabled = snapshot.busy || snapshot.excludeUngraded && task.is_scored === false;
      row.appendChild(checkbox);
      const main = this._el("div", "uph-task-main");
      const head = this._el("div", "uph-task-head");
      head.appendChild(
        this._el(
          "span",
          `uph-req-badge ${task.is_compulsory ? "is-required" : "is-elective"}`,
          task.is_compulsory ? "必修" : "选修"
        )
      );
      const titleText = taskTitle(task);
      const title = this._el("div", "uph-task-title", titleText);
      title.title = titleText;
      head.appendChild(title);
      main.appendChild(head);
      const metaRow = this._el("div", "uph-task-meta-row");
      const scoring = scoringLabel(task);
      metaRow.appendChild(
        this._el("span", `uph-task-scoring ${scoring.className}`, scoring.text)
      );
      const subText = taskSubtitle(task, !inUnit);
      if (subText) {
        const subEl = this._el("div", "uph-task-sub", subText);
        subEl.title = subText;
        metaRow.appendChild(subEl);
      }
      main.appendChild(metaRow);
      row.appendChild(main);
      row.appendChild(this._buildTaskSide(task, status));
      return row;
    }
    /** 右列执行状态胶囊（得分优先，其次进度；字形前缀 + 专属色系）。 */
    _buildTaskSide(task, status) {
      const side = this._el("div", "uph-task-side");
      const score = task.session_score ?? task.score;
      if (typeof score === "number" && Number.isFinite(score)) {
        const abnormal = Boolean(task.score_abnormal);
        const scoreEl = this._el(
          "span",
          `uph-task-status ${abnormal ? "is-abnormal" : "is-score"}`,
          `${abnormal ? "⚠" : "✓"} ${score} 分`
        );
        scoreEl.title = abnormal ? "得分异常（低于目标正确率）" : "得分";
        side.appendChild(scoreEl);
        return side;
      }
      side.appendChild(
        this._el(
          "span",
          `uph-task-status is-${status}`,
          statusPillText(task, status)
        )
      );
      return side;
    }
    /** 3 个 KPI 指标的实时计数（全部任务，不受筛选影响）。 */
    _renderStats(snapshot) {
      let pending = 0;
      let done = 0;
      for (const task of snapshot.tasks) {
        const status = String(task.status ?? "unknown");
        if (status === "done") done += 1;
        else if (status === "todo" || status === "doing") pending += 1;
      }
      const counts = {
        selected: snapshot.selectedIds.length,
        pending,
        done
      };
      for (const [role, count] of Object.entries(counts)) {
        const entry = this._stats.get(role);
        if (!entry) continue;
        entry.value.textContent = String(count);
        entry.tile.classList.toggle("is-empty", count <= 0);
      }
    }
    /** 空状态：居中标题 + 一句话操作提示（就在纯白卡内部）。 */
    _emptyState(filtered) {
      const empty = this._el("div", "uph-empty");
      empty.appendChild(
        this._el("div", "uph-empty-title", filtered ? "没有符合条件的任务" : "暂无任务")
      );
      empty.appendChild(
        this._el(
          "div",
          "uph-empty-hint",
          "点击上方「扫描全部」获取课程目录，或在题目页直接点「处理当前页」"
        )
      );
      return empty;
    }
    _renderLogs(snapshot) {
      if (!this._logView) return;
      const logs = snapshot.logs.filter(
        (entry) => this._logFilter === "all" || entry.level === this._logFilter
      );
      const first5 = logs.length ? logs[0].id : 0;
      const last = logs.length ? logs[logs.length - 1].id : 0;
      const sig = `${this._logFilter}:${snapshot.logs.length}:${first5}:${last}`;
      if (sig === this._logSignature) return;
      this._logSignature = sig;
      const wasAuto = this._autoScroll;
      const view = this._logView;
      const previousTop = view.scrollTop;
      view.textContent = "";
      if (!logs.length) {
        const empty = this._el("div", "uph-empty", "暂无日志");
        view.appendChild(empty);
        return;
      }
      const frag = this._doc.createDocumentFragment();
      for (const entry of logs) {
        frag.appendChild(this._logLine(entry));
      }
      view.appendChild(frag);
      if (wasAuto) {
        view.scrollTop = view.scrollHeight;
      } else {
        view.scrollTop = previousTop;
      }
    }
    _logLine(entry) {
      const line = this._el("div", "uph-log-line");
      line.dataset.level = entry.level;
      line.appendChild(this._el("span", "uph-log-time", entry.time || ""));
      const message = this._el("span", "uph-log-msg", entry.message);
      line.appendChild(message);
      return line;
    }
    _renderApiStatus(snapshot) {
      if (!this._apiStatus) return;
      this._apiStatus.textContent = snapshot.apiStatus || "未检测";
      this._apiStatus.className = "uph-api-status";
      if (snapshot.apiTesting) this._apiStatus.classList.add("is-testing");
      else if (snapshot.apiOk) this._apiStatus.classList.add("is-ok");
      else if (snapshot.apiFail) this._apiStatus.classList.add("is-fail");
      const testBtn = this._panel?.querySelector('[data-action="test-api"]');
      if (testBtn) testBtn.disabled = snapshot.apiTesting;
    }
    // ----------------------------------------------------------------------- //
    // 设置表单
    // ----------------------------------------------------------------------- //
    _fieldValue(field) {
      const input = this._fields.get(field);
      return input ? String(input.value ?? "") : "";
    }
    _populateSettings(config) {
      for (const [field, input] of this._fields) {
        const raw = config[field];
        const tag = input.tagName.toLowerCase();
        if (tag === "input") {
          const element = input;
          if (element.type === "checkbox") {
            element.checked = Boolean(raw);
          } else {
            element.value = raw === null || raw === void 0 ? "" : String(raw);
          }
        } else if (tag === "select") {
          const element = input;
          element.value = raw === null || raw === void 0 ? "" : String(raw);
        } else {
          input.value = raw === null || raw === void 0 ? "" : String(raw);
        }
      }
      this._renderGroupBadges(config);
    }
    /** 披露行右侧的实时摘要文案（闭合状态也能一眼看出当前配置）。 */
    _renderGroupBadges(config) {
      if (this._thresholdBadge) {
        const score = Number(config.score_threshold);
        const rate = Number(config.video_playback_rate);
        const parts = [
          Number.isFinite(score) ? `${score} 分` : "",
          Number.isFinite(rate) ? `${rate}×` : ""
        ].filter(Boolean);
        this._thresholdBadge.textContent = parts.join(" · ");
        this._thresholdBadge.hidden = !parts.length;
      }
      if (!this._speechBadge) return;
      const stt = Boolean(config.stt_enabled);
      const tts = String(config.tts_engine ?? "off") !== "off";
      let text = "STT 关 · TTS 关";
      if (stt && tts) text = "已启用";
      else if (stt) text = "仅 STT";
      else if (tts) text = "仅 TTS";
      this._speechBadge.textContent = text;
      this._speechBadge.hidden = false;
      this._speechBadge.classList.toggle("is-on", stt || tts);
    }
    /** 未保存更改提示（粘性底部操作栏）。 */
    _syncDirtyHint() {
      if (!this._dirtyHint) return;
      this._dirtyHint.hidden = !this._settingsDirty;
      this._dirtyHint.classList.toggle("is-dirty", this._settingsDirty);
    }
    /** 展开进阶折叠卡（导出 / 导入配置时自动调用）。 */
    _openAdvancedGroup() {
      if (this._advancedDetails) this._advancedDetails.open = true;
    }
    _collectSettings() {
      const base = this._snapshot?.config ?? DEFAULT_CONFIG;
      const config = { ...base };
      for (const [field, input] of this._fields) {
        const tag = input.tagName.toLowerCase();
        const current = config[field];
        if (tag === "input") {
          const element = input;
          if (element.type === "checkbox") {
            config[field] = element.checked;
            continue;
          }
          const value = element.value.trim();
          if (element.type === "number") {
            config[field] = value === "" ? current : Number(value);
          } else {
            config[field] = value;
          }
          continue;
        }
        config[field] = input.value;
      }
      return config;
    }
    _saveSettings() {
      const config = this._collectSettings();
      const error = validateFormConfig(config);
      if (error) {
        this._showFormError(error);
        this._toastMessage(error, "error");
        return;
      }
      const result = this._runner.updateConfig(config);
      if (!result.ok) {
        const message = result.error ?? "保存配置失败";
        this._showFormError(message);
        this._toastMessage(message, "error");
        return;
      }
      this._settingsDirty = false;
      this._syncDirtyHint();
      this._showFormError("");
      this._showFormNote("配置已保存并即时生效");
      this._populateSettings(this._runner.snapshot().config);
      this._toastMessage("配置已保存", "success");
    }
    _resetSettings() {
      const result = this._runner.updateConfig({ ...DEFAULT_CONFIG });
      if (!result.ok) {
        this._showFormError(result.error ?? "恢复默认配置失败");
        this._toastMessage(result.error ?? "恢复默认配置失败", "error");
        return;
      }
      this._settingsDirty = false;
      this._syncDirtyHint();
      this._populateSettings(this._runner.snapshot().config);
      this._showFormError("");
      this._showFormNote("已恢复默认配置");
      this._toastMessage("已恢复默认配置", "success");
    }
    _showFormError(message) {
      if (!this._formError) return;
      this._formError.textContent = String(message ?? "");
      this._formError.hidden = !message;
      if (message && this._formNote) this._formNote.hidden = true;
    }
    _showFormNote(message) {
      if (!this._formNote) return;
      this._formNote.textContent = String(message ?? "");
      this._formNote.hidden = !message;
      if (message && this._formError) this._formError.hidden = true;
    }
    // ----------------------------------------------------------------------- //
    // 事件
    // ----------------------------------------------------------------------- //
    _onClick(event) {
      const target = event.target;
      if (!target) return;
      const tabButton = target.closest("[data-tab]");
      if (tabButton) {
        const tab = tabButton.dataset.tab;
        if (tab === "tasks" || tab === "logs" || tab === "settings") {
          this._autoSwitchedToLogs = false;
          this._setTab(tab);
        }
        return;
      }
      const selectButton = target.closest("[data-select]");
      if (selectButton && this._snapshot) {
        const mode = selectButton.dataset.select;
        if (mode === "all" || mode === "required" || mode === "pending" || mode === "none") {
          const ids = this._visibleTasks(this._snapshot).map((task) => String(task.id));
          this._runSync(() => this._runner.selectTasks(mode, ids));
        }
        return;
      }
      const actionEl = target.closest("[data-action]");
      if (!actionEl) return;
      const action = actionEl.dataset.action;
      switch (action) {
        case "collapse":
          this.setCollapsed(!this._layout.collapsed);
          break;
        case "hide":
          this.toggleVisible();
          break;
        case "scan":
          void this._runAsync(() => this._runner.scan(false));
          break;
        case "scan-unit":
          void this._runAsync(() => this._runner.scan(true));
          break;
        case "toggle-unit": {
          const key = actionEl.dataset.unitKey ?? "";
          if (!key || !this._snapshot) break;
          if (this._collapsedUnits.has(key)) this._collapsedUnits.delete(key);
          else this._collapsedUnits.add(key);
          this._renderTasks(this._snapshot);
          break;
        }
        case "quick":
          void this._runAsync(() => this._runner.quickSolve());
          break;
        case "batch":
          if (this._snapshot?.busy) {
            this._runSync(() => this._runner.stop());
          } else {
            void this._runAsync(() => this._runner.startBatch());
          }
          break;
        case "stop-running":
          this._runSync(() => this._runner.stop());
          break;
        case "copy-logs":
          void this._copyLogs();
          break;
        case "export-logs":
          this._exportLogs();
          break;
        case "export-structure":
          void this._exportStructure();
          break;
        case "clear-logs":
          this._runner.clearLogs();
          this._render(this._runner.snapshot());
          this._toastMessage("日志已清空", "success");
          break;
        case "save-config":
          this._saveSettings();
          break;
        case "export-config":
          this.exportConfigJson();
          break;
        case "import-config":
          if (this._importBox) {
            this._importBox.hidden = !this._importBox.hidden;
            if (!this._importBox.hidden) {
              this._openAdvancedGroup();
              this._importArea?.focus();
            }
          }
          break;
        case "apply-import":
          if (this._importArea) this.importConfigFromJson(this._importArea.value);
          break;
        case "cancel-import":
          if (this._importBox) this._importBox.hidden = true;
          break;
        case "reset-config":
          this._resetSettings();
          break;
        case "test-api":
          void this._testApi();
          break;
        case "clear-cache": {
          const cleared = this._runner.clearAnswerCache();
          this._toastMessage(
            cleared ? "答案缓存已清除" : "答案缓存未启用",
            cleared ? "success" : "error"
          );
          break;
        }
        case "toggle-secret": {
          const field = actionEl.dataset.target;
          const input = field ? this._fields.get(field) : null;
          if (input && input.tagName.toLowerCase() === "input") {
            const element = input;
            element.type = element.type === "password" ? "text" : "password";
            actionEl.textContent = element.type === "password" ? "显示" : "隐藏";
          }
          break;
        }
        default:
          break;
      }
    }
    _onPanelsChange(event) {
      const target = event.target;
      if (!target || !this._snapshot) return;
      const taskCheck = target.dataset.taskCheck;
      if (taskCheck) {
        const checked = Boolean(target.checked);
        this._runSync(() => this._runner.setSelection([taskCheck], checked));
        return;
      }
      const unitCheck = target.dataset.unitCheck;
      if (unitCheck) {
        const checked = Boolean(target.checked);
        const ids = this._visibleTasks(this._snapshot).filter((task) => unitKeyOf(task) === unitCheck).filter(
          (task) => !(this._snapshot.excludeUngraded && task.is_scored === false)
        ).map((task) => String(task.id));
        if (ids.length) {
          this._runSync(() => this._runner.setSelection(ids, checked));
        }
        return;
      }
      const role = target.dataset.role;
      if (role === "task-search") {
        this._query = target.value;
        this._renderTasks(this._snapshot);
        return;
      }
      if (role === "task-status-filter") {
        this._statusFilter = target.value;
        this._renderTasks(this._snapshot);
        return;
      }
      if (role === "exclude-ungraded") {
        const checked = Boolean(target.checked);
        this._runSync(() => this._runner.setExcludeUngraded(checked));
        return;
      }
      if (role === "log-filter") {
        this._logFilter = target.value ?? "all";
        this._autoScroll = true;
        this._logSignature = "";
        this._renderLogs(this._snapshot);
      }
    }
    _setTab(tab, persist = true) {
      this._layout.activeTab = tab;
      for (const [key, button] of this._tabButtons) {
        const active = key === tab;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-selected", String(active));
      }
      for (const [key, panel] of this._tabPanels) {
        panel.hidden = key !== tab;
      }
      if (tab === "settings" && !this._settingsDirty && this._snapshot) {
        this._populateSettings(this._snapshot.config);
      }
      if (persist) this._saveLayout();
    }
    async _runAsync(action) {
      try {
        const result = await action();
        if (result && !result.ok && result.error) {
          this._toastMessage(result.error, "error");
        }
      } catch (error) {
        this._toastMessage(errorText(error), "error");
      }
      this._render(this._runner.snapshot());
    }
    _runSync(action) {
      try {
        const result = action();
        if (result && !result.ok && result.error) {
          this._toastMessage(result.error, "error");
        }
      } catch (error) {
        this._toastMessage(errorText(error), "error");
      }
      this._render(this._runner.snapshot());
    }
    async _testApi() {
      if (this._apiStatus) {
        this._apiStatus.textContent = "检测中…";
        this._apiStatus.className = "uph-api-status is-testing";
      }
      const button = this._panel?.querySelector('[data-action="test-api"]');
      if (button) button.disabled = true;
      try {
        const result = await this._runner.testApiConnection();
        this._renderApiStatus(this._runner.snapshot());
        if (result.apiOk) this._toastMessage(result.apiStatus || "接口正常", "success");
        else if (result.apiFail) this._toastMessage(result.apiStatus || "接口异常", "error");
        else this._toastMessage(result.apiStatus || "未配置 API", "error");
      } catch (error) {
        this._toastMessage(errorText(error), "error");
      } finally {
        if (button) button.disabled = false;
        this._renderApiStatus(this._runner.snapshot());
      }
    }
    async _copyLogs() {
      if (!this._snapshot) return;
      const logs = this._snapshot.logs.filter(
        (entry) => this._logFilter === "all" || entry.level === this._logFilter
      );
      const text = logs.map((entry) => `${entry.time} ${entry.message}`).join("\n");
      try {
        const clipboard = this._win?.navigator?.clipboard;
        if (!clipboard || typeof clipboard.writeText !== "function") {
          throw new Error("当前环境不支持剪贴板");
        }
        await clipboard.writeText(text);
        this._toastMessage(`已复制 ${logs.length} 条日志`, "success");
      } catch {
        this._toastMessage("复制失败，请手动选择日志文本", "error");
      }
    }
    /** 导出当前保留的全部脱敏日志（UTF-8 文本）。 */
    _exportLogs() {
      if (!this._snapshot) return;
      const logs = this._snapshot.logs;
      if (!logs.length) {
        this._toastMessage("暂无可导出的日志", "error");
        return;
      }
      const fallbackDate = this._stampDate();
      const text = logs.map(
        (entry) => `[${entry.date || fallbackDate} ${entry.time}] [${String(entry.level).toUpperCase()}] ${entry.message}`
      ).join("\n");
      const ok = this._downloadFile(
        `${text}
`,
        `unipus-logs-${this._stampCompact()}.txt`,
        "text/plain;charset=utf-8"
      );
      if (!ok) {
        this._toastMessage("导出失败，请手动选择日志文本", "error");
        return;
      }
      this._toastMessage(`已导出 ${logs.length} 条日志`, "success");
    }
    /** 导出当前页面结构快照（诊断 JSON）。 */
    async _exportStructure() {
      const exporter = this._runner.exportPageStructure;
      if (typeof exporter !== "function") {
        this._toastMessage("当前运行器不支持导出页面结构", "error");
        return;
      }
      try {
        const snapshot = await exporter.call(this._runner);
        if (!snapshot) {
          this._toastMessage("页面结构快照为空", "error");
          return;
        }
        const json = JSON.stringify(snapshot, null, 2);
        const ok = this._downloadFile(
          json,
          `unipus-page-structure-${this._stampCompact()}.json`,
          "application/json;charset=utf-8"
        );
        if (!ok) {
          this._toastMessage("导出失败：当前环境不支持文件下载", "error");
          return;
        }
        this._toastMessage("已导出页面结构快照", "success");
      } catch (error) {
        this._toastMessage(`导出页面结构失败：${errorText(error)}`, "error");
      }
    }
    _stampDate(now = /* @__PURE__ */ new Date()) {
      const pad = (value) => String(value).padStart(2, "0");
      return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    }
    /** `YYYYMMDD-HHMMSS`（用于文件名）。 */
    _stampCompact(now = /* @__PURE__ */ new Date()) {
      const pad = (value) => String(value).padStart(2, "0");
      const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
      const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
      return `${date}-${time}`;
    }
    _downloadFile(text, filename, mime) {
      try {
        const urlApi = this._win?.URL ?? (typeof URL !== "undefined" ? URL : null);
        const BlobCtor = this._win?.Blob ?? (typeof Blob !== "undefined" ? Blob : null);
        if (!urlApi || typeof urlApi.createObjectURL !== "function" || !BlobCtor) {
          return false;
        }
        const doc = this._doc;
        if (!doc) return false;
        const blob = new BlobCtor([text], { type: mime });
        const url = urlApi.createObjectURL(blob);
        const anchor = doc.createElement("a");
        anchor.href = url;
        anchor.download = filename;
        doc.body?.appendChild(anchor);
        anchor.click();
        anchor.remove();
        urlApi.revokeObjectURL(url);
        return true;
      } catch {
        return false;
      }
    }
    // ----------------------------------------------------------------------- //
    // 拖拽 / 布局持久化
    // ----------------------------------------------------------------------- //
    _loadLayout() {
      const fallback = this._defaultPosition();
      const raw = gmGetValue(this._storageKey, null);
      let record = null;
      if (isRecord(raw)) record = raw;
      else if (typeof raw === "string") {
        try {
          const parsed = JSON.parse(raw);
          record = isRecord(parsed) ? parsed : null;
        } catch {
          record = null;
        }
      }
      const number = (value, fallbackValue) => typeof value === "number" && Number.isFinite(value) ? value : fallbackValue;
      const tab = record?.activeTab;
      const activeTab = tab === "logs" || tab === "settings" || tab === "tasks" ? tab : "tasks";
      return {
        x: number(record?.x, fallback.x),
        y: number(record?.y, fallback.y),
        collapsed: record?.collapsed === true,
        hidden: record?.hidden === true,
        activeTab
      };
    }
    _saveLayout() {
      gmSetValue(this._storageKey, {
        x: Math.round(this._layout.x),
        y: Math.round(this._layout.y),
        collapsed: this._layout.collapsed,
        hidden: this._layout.hidden,
        activeTab: this._layout.activeTab
      });
    }
    _defaultPosition() {
      const viewportWidth = this._win?.innerWidth || 1024;
      const viewportHeight = this._win?.innerHeight || 768;
      const panelWidth = Math.max(PANEL_EXPANDED_WIDTH, PANEL_COLLAPSED_WIDTH);
      const panelHeight = PANEL_EXPANDED_HEIGHT;
      return {
        x: Math.max(8, viewportWidth - panelWidth - 12),
        y: Math.max(8, Math.min(72, viewportHeight - panelHeight - 12))
      };
    }
    _applyVisibility() {
      if (!this._host) return;
      this._host.style.display = this._layout.hidden ? "none" : "";
    }
    _applyPosition() {
      if (!this._host) return;
      this._host.style.left = `${Math.round(this._layout.x)}px`;
      this._host.style.top = `${Math.round(this._layout.y)}px`;
    }
    _collapseVisual() {
      if (!this._panel) return;
      this._panel.classList.toggle("is-collapsed", this._layout.collapsed);
      if (this._collapseBtn) {
        this._collapseBtn.textContent = this._layout.collapsed ? "+" : "−";
        this._collapseBtn.title = this._layout.collapsed ? "展开" : "折叠";
        this._collapseBtn.setAttribute(
          "aria-label",
          this._layout.collapsed ? "展开工作台" : "折叠工作台"
        );
      }
      if (this._hideBtn) {
        this._hideBtn.hidden = this._layout.collapsed;
      }
      this._clampPosition();
      this._applyPosition();
    }
    _measure() {
      const collapsed = Boolean(this._layout?.collapsed);
      const rect = this._host?.getBoundingClientRect();
      const width = Math.max(
        Number(rect?.width) || 0,
        collapsed ? PANEL_COLLAPSED_WIDTH : PANEL_EXPANDED_WIDTH
      );
      const height = Math.max(
        Number(rect?.height) || 0,
        collapsed ? PANEL_COLLAPSED_HEIGHT : PANEL_EXPANDED_HEIGHT
      );
      return {
        width: Math.max(1, Math.round(width)),
        height: Math.max(1, Math.round(height))
      };
    }
    _clampPosition() {
      const { width, height } = this._measure();
      const viewportWidth = this._win?.innerWidth || this._doc?.documentElement?.clientWidth || 1024;
      const viewportHeight = this._win?.innerHeight || this._doc?.documentElement?.clientHeight || 768;
      const maxX = Math.max(8, viewportWidth - width - 12);
      const maxY = Math.max(8, viewportHeight - height - 12);
      this._layout.x = Math.min(Math.max(8, this._layout.x), maxX);
      this._layout.y = Math.min(Math.max(8, this._layout.y), maxY);
      this._applyPosition();
    }
    _onResize = () => {
      this._clampPosition();
      this._saveLayout();
    };
    async _attachDrag() {
      const panel = this._panel;
      const header = panel?.querySelector('[data-role="drag-handle"]');
      const win = this._win;
      if (!panel || !header || !win) return;
      const onPointerDown = (event) => {
        const target = event.target;
        if (target?.closest("button, input, select, textarea, a")) return;
        const pointer = event;
        const startX = Number(pointer.clientX) || 0;
        const startY = Number(pointer.clientY) || 0;
        const originX = this._layout.x;
        const originY = this._layout.y;
        let moved = false;
        const onMove = (moveEvent) => {
          const move = moveEvent;
          const dx = (Number(move.clientX) || 0) - startX;
          const dy = (Number(move.clientY) || 0) - startY;
          if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
          moved = true;
          this._layout.x = originX + dx;
          this._layout.y = originY + dy;
          this._clampPosition();
          move.preventDefault?.();
        };
        const cleanup = () => {
          win.removeEventListener("pointermove", onMove);
          win.removeEventListener("pointerup", onUp);
          this._dragCleanup = null;
          if (moved) this._saveLayout();
        };
        const onUp = () => {
          cleanup();
        };
        win.addEventListener("pointermove", onMove);
        win.addEventListener("pointerup", onUp);
        this._dragCleanup = cleanup;
        pointer.preventDefault?.();
      };
      header.addEventListener("pointerdown", onPointerDown);
    }
    // ----------------------------------------------------------------------- //
    // 面板内表单 / 日志筛选的即时联动
    // ----------------------------------------------------------------------- //
    _toastMessage(message, variant = "success") {
      if (!this._toast) return;
      this._toast.textContent = String(message ?? "");
      this._toast.className = `uph-toast is-visible${variant === "error" ? " is-error" : " is-success"}`;
      if (this._toastTimer !== null) clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => {
        if (this._toast) this._toast.className = "uph-toast";
        this._toastTimer = null;
      }, 2400);
    }
    _downloadJson(json) {
      this._downloadFile(json, "unipus-ai-helper-config.json", "application/json;charset=utf-8");
    }
    /** 供调试 / 单测直接触发内部渲染（不改变状态）。 */
    refresh() {
      if (this._mounted) this._render(this._runner.snapshot());
    }
  };

  // src/index.ts
  var VERSION = (() => {
    try {
      return true ? "0.1.15" : "0.1";
    } catch {
      return "0.1";
    }
  })();
  var BUILD_TAG = "20261205-audio";
  bootstrapDocumentStart(getPageWindow());
  function resolveDocument2(win) {
    try {
      return win?.document ?? (typeof document !== "undefined" ? document : null);
    } catch {
      return null;
    }
  }
  function installDebugHandle(win, handle) {
    const frozen = Object.freeze(handle);
    try {
      Object.defineProperty(win, "__unipusHelper", {
        configurable: true,
        enumerable: false,
        get: () => frozen
      });
    } catch {
      win.__unipusHelper = frozen;
    }
  }
  function init() {
    const win = getPageWindow();
    const doc = resolveDocument2(win);
    if (!win || !doc) return;
    if (win.__unipusHelperInitialized) return;
    win.__unipusHelperInitialized = true;
    const config = loadConfig();
    let auth = null;
    try {
      auth = syncAuthState(win, config.token_full);
    } catch {
      auth = null;
    }
    let isTop = true;
    try {
      isTop = win.self === win.top;
    } catch {
      isTop = false;
    }
    if (!isTop) {
      const worker = attachIframeWorker(win, doc, { config });
      worker.logger.info(
        `UnipusAI-Helper v${VERSION} (${BUILD_TAG}) 子页面执行器已就绪（${worker.pageKind}）`
      );
      installDebugHandle(win, {
        version: VERSION,
        mode: "iframe",
        worker,
        logs: () => worker.logger.entries
      });
      win.addEventListener(
        "pagehide",
        () => {
          worker.dispose();
        },
        { once: true }
      );
      return;
    }
    const runner = new AppRunner({ win, doc, config, version: VERSION });
    const ui = new WorkbenchUI({ runner, win, doc });
    ui.registerMenuCommands();
    const routeWatcher = installRouteWatcher(win, runner);
    if (!auth?.jwt) runner.setStatus("等待登录");
    runner.logger.info(`UnipusAI-Helper v${VERSION} (${BUILD_TAG}) 工作台已就绪`);
    void runner.onPageReady();
    installDebugHandle(win, {
      version: VERSION,
      mode: "top",
      runner,
      ui,
      snapshot: () => runner.snapshot(),
      logs: () => runner.logger.entries
    });
    win.addEventListener(
      "pagehide",
      () => {
        routeWatcher.dispose();
        ui.destroy();
        runner.dispose();
      },
      { once: true }
    );
  }
  function scheduleBoot() {
    const win = getPageWindow();
    const doc = resolveDocument2(win);
    if (!doc) return;
    if (doc.readyState === "loading") {
      doc.addEventListener("DOMContentLoaded", () => init(), { once: true });
    } else {
      init();
    }
  }
  scheduleBoot();
})();

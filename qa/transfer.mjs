// lib/box.ts
var magic = "LU01";
var enc = new TextEncoder();
async function derive(password, salt) {
  const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", iterations: 6e5, salt }, base, 256);
}
async function cipher(raw) {
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function seal(key, label2, plain) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(magic + label2) }, key, plain);
  const out = new Uint8Array(12 + data.byteLength);
  out.set(iv);
  out.set(new Uint8Array(data), 12);
  return out.buffer;
}
async function unseal(key, label2, bytes) {
  return crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12), additionalData: enc.encode(magic + label2) }, key, bytes.slice(12));
}

// lib/transfer.ts
var broken = "\u6587\u4EF6\u4E0D\u5B8C\u6574\u6216\u683C\u5F0F\u4E0D\u5BF9\u3002\u8BF7\u9009\u62E9\u539F\u59CB .later \u642C\u5BB6\u5305\u3002";
async function request(action, body, extra = {}) {
  const r = await fetch("/move?action=" + action, { method: "POST", headers: { "Content-Type": "application/octet-stream", "x-later-box": "1", ...extra }, body, redirect: "error" });
  if (r.status === 409) throw Error("\u7AD9\u70B9\u5185\u5BB9\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9884\u89C8\u3002\u5DF2\u52A0\u5165\u7684\u6536\u85CF\u4F1A\u81EA\u52A8\u8DF3\u8FC7\u3002");
  if (r.status === 400) throw Error("\u5BC6\u7801\u4E0D\u6B63\u786E\u3001\u6587\u4EF6\u53D7\u635F\u6216\u7248\u672C\u4E0D\u517C\u5BB9\uFF0C\u8BF7\u91CD\u65B0\u68C0\u67E5\u3002");
  if (!r.ok) throw Error("\u6682\u65F6\u65E0\u6CD5\u5B8C\u6210\uFF0C\u8BF7\u68C0\u67E5\u8FDE\u63A5\u540E\u91CD\u8BD5\u3002");
  return r;
}
var preview = async (body) => await (await request("preview", body)).json();
function frame(data) {
  const size = new ArrayBuffer(4);
  new DataView(size).setUint32(0, data.byteLength);
  return new Blob([size, data]);
}
var label = (b, i) => b.id + "/" + i;
async function pack(password, progress) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const raw = await derive(password, salt), key = await cipher(raw);
  const manifest = await (await request("export", new Blob([raw]))).arrayBuffer();
  const plan = await preview(new Blob([raw, manifest]));
  const parts = [magic, salt, frame(manifest)];
  for (const [k, b] of plan.books.entries()) {
    progress("\u6B63\u5728\u6253\u5305\u6536\u85CF " + (k + 1) + " / " + plan.books.length);
    for (const [i, type] of b.data.types.entries()) {
      const r = await fetch("/shelf?file=" + b.id + "&n=" + i, { redirect: "error" });
      if (!r.ok || r.headers.get("content-type")?.split(";")[0] !== type) throw Error("\u6709\u9644\u4EF6\u672A\u80FD\u8BFB\u53D6\uFF0C\u5DF2\u505C\u6B62\u6253\u5305\u3002\u8BF7\u68C0\u67E5\u4E66\u67B6\u540E\u91CD\u8BD5\u3002");
      parts.push(frame(await seal(key, label(b, i), await r.arrayBuffer())));
    }
  }
  return { file: new Blob(parts, { type: "application/octet-stream" }), plan };
}
async function inspect(file, password, progress) {
  if (await file.slice(0, 4).text() !== magic || file.size < 52) throw Error(broken);
  const raw = await derive(password, new Uint8Array(await file.slice(4, 20).arrayBuffer())), key = await cipher(raw);
  let offset = 20;
  async function next() {
    if (offset + 4 > file.size) throw Error(broken);
    const size = new DataView(await file.slice(offset, offset + 4).arrayBuffer()).getUint32(0);
    offset += 4;
    if (size < 28 || offset + size > file.size) throw Error(broken);
    const part = file.slice(offset, offset + size);
    offset += size;
    return part;
  }
  const body = new Blob([raw, await next()]);
  const plan = await preview(body);
  const start = offset;
  async function walk(write) {
    offset = start;
    for (const [k, b] of plan.books.entries()) {
      progress((write ? "\u6B63\u5728\u8FC1\u5165" : "\u6B63\u5728\u6821\u9A8C") + "\u6536\u85CF " + (k + 1) + " / " + plan.books.length);
      const skip = plan.existing.includes(b.id);
      const f = new FormData();
      for (const [i, type] of b.data.types.entries()) {
        const block = await next();
        if (write && skip) continue;
        const plain = await unseal(key, label(b, i), await block.arrayBuffer()).catch(() => {
          throw Error("\u9644\u4EF6\u6821\u9A8C\u5931\u8D25\uFF0C\u8BF7\u4F7F\u7528\u672A\u88AB\u4FEE\u6539\u7684\u539F\u59CB\u642C\u5BB6\u5305\u3002");
        });
        if (write) f.append("files", new Blob([plain], { type }), "file");
      }
      if (!write || skip) continue;
      for (const [k2, v] of Object.entries({ restore: b.id, at: b.at, archived: b.archived, title: b.data.title, actor: b.data.actor, note: b.data.note })) f.set(k2, String(v));
      const r = await fetch("/shelf", { method: "POST", headers: { "x-shelf": "1" }, body: f, redirect: "error" });
      if (!r.ok) throw Error("\u6536\u85CF\u8FC1\u5165\u4E2D\u65AD\u3002\u5DF2\u8FC1\u5165\u7684\u4F1A\u4FDD\u7559\uFF0C\u8BF7\u91CD\u65B0\u9884\u89C8\u540E\u7EE7\u7EED\u3002");
    }
    if (offset !== file.size) throw Error(broken);
  }
  await walk(false);
  return { plan, commit: async (decor) => {
    await walk(true);
    progress("\u6B63\u5728\u5B89\u653E\u613F\u671B\u4E0E\u7EB8\u6761\u2026");
    const r = await request("commit", body, { "x-stamp": plan.stamp, "x-decor": decor ? "yes" : "no" });
    const { saved, planned } = await r.json();
    if (saved !== planned) throw Error("\u90E8\u5206\u8BB0\u5F55\u521A\u6709\u53D8\u5316\uFF0C\u5DF2\u4FDD\u7559\u5F53\u524D\u7248\u672C\u3002\u8BF7\u91CD\u65B0\u9884\u89C8\u3002");
  } };
}
export {
  inspect,
  pack
};

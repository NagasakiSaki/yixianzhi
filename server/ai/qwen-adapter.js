/* 内置千问 adapter：在后端进程内承接 INSPECT / CUTOUT / TRYON，
   内部调用 DashScope（千问百炼）的视觉模型和图生图模型。
   请求信封与响应格式遵循 documents/contracts/local-ai.md，不需要另起服务。
   由 LOCAL_AI_URL=qwen://dashscope 或 LOCAL_AI_MODE=qwen 启用。 */

const sharp = require("sharp");
const control = require("../ai-control");
const { DASHSCOPE_API_KEY, DASHSCOPE_API_BASE, MODELS } = require("./config");
const { chat, imageMessage, parseJson } = require("./dashscope");

const VERSION = 1;
const MODELS_BY_KIND = { INSPECT: MODELS.vision, CUTOUT: MODELS.flatImage, TRYON: MODELS.tryon };
const IMG_API = `${DASHSCOPE_API_BASE}/api/v1/services/aigc/multimodal-generation/generation`;

/* 图生图走 DashScope 原生多模态接口（qwen-image 系列不支持 OpenAI 兼容模式）；
   原生接口的内容项是 {image:dataURL} / {text}，返回 content[].image 为 24 小时签名 URL。 */
function nativeContent(images, text) {
  return [...images.map((image) => ({ image })), { text }];
}

async function generateImage(model, prompt, images) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 150000);
  try {
    const resp = await fetch(IMG_API, {
      method: "POST",
      headers: { Authorization: `Bearer ${DASHSCOPE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        input: { messages: [{ role: "user", content: nativeContent(images, prompt) }] },
        parameters: { n: 1, watermark: false, prompt_extend: false },
      }),
      signal: ctrl.signal,
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || data.code) throw control.fail(`AI 服务调用失败：${data.message || data.code || resp.status}`, 502, "ADAPTER_REJECTED");
    const content = data.output?.choices?.[0]?.message?.content;
    const hit = Array.isArray(content) ? content.find((c) => c && c.image) : null;
    if (!hit) throw control.fail("AI 服务未返回有效图片", 502, "ADAPTER_REJECTED");
    return hit.image;
  } catch (e) {
    if (e.control) throw e;
    if (e.name === "AbortError" || e.name === "TimeoutError") throw control.fail("AI 服务超时", 502, "ADAPTER_REJECTED");
    throw control.fail("AI 服务调用失败", 502, "ADAPTER_REJECTED");
  } finally {
    clearTimeout(timer);
  }
}

const INSPECT_PROMPT = (purpose, target) => `你是图片准入检查模型。请只根据输入图片判断它是否能作为衣先知里"${purpose === "person" ? "个人模特全身照" : `衣物「${target}」的照片`}"使用。

判断规则：
- 必须能清楚看到${purpose === "person" ? "一个完整的人（全身可见）" : `单件「${target}」`}。
- 多人、多件同类衣物、画面主体不是目标、模糊、严重遮挡、光线过暗或过曝、动漫/游戏/拼图/截图，都不能通过。
- 通过时输出 status=passed；图片里有多个人或多件衣物时输出 status=needs_selection；其他不合格情况输出 status=rejected。
- reason 用中文，不超过 40 个字，面向用户说明原因。
- suggestions 可选，只允许 category（上衣/下装/鞋子/连体裙）、color、warmth（light/normal/warm）三个字段。
只输出纯 JSON，不要解释、不要代码块：
{"status":"passed|rejected|needs_selection","reason":"","suggestions":{"category":"","color":"","warmth":""}}`;

const CUTOUT_PROMPT = (target) => `请把这张图片里的${target}单独抠出来，去掉背景和人物，生成一张与原图等宽等高的透明背景 PNG。
要求：只保留这件${target}，不改变款式、图案、颜色和形状，不要添加文字或水印。`;

const TRYON_PROMPT = (labels) => `第1张是模特全身照，${labels.map((l, i) => `第${i + 2}张是${l}`).join("，")}。
请生成一张这位模特同时穿着${labels.join("、")}的完整全身照。
要求：完整保留第1张模特本人的样貌、脸、发型、身材、姿势、站位和光线；单品的颜色、版型、材质细节要忠实还原商品图；衣物自然贴合身体，鞋子穿在脚上；输出干净完整的全身图片。`;

function decodeDataUrl(v) {
  const m = /^data:([^;,]+);base64,(.*)$/s.exec(typeof v === "string" ? v : "");
  if (!m) throw control.fail("图片格式无效", 422, "INVALID_IMAGE");
  return { mime: m[1], buffer: Buffer.from(m[2], "base64") };
}

function toDataUrl(buffer, mime) {
  return `data:${mime};base64,${buffer.toString("base64")}`;
}

const fetchImage = async (url) => {
  const resp = await control.boundedResponse(await fetch(url, { signal: AbortSignal.timeout(60000) }));
  if (!resp.ok) throw control.fail("AI 服务返回的图片下载失败", 502, "ADAPTER_REJECTED");
  return { mime: resp.headers.get("content-type") || "image/png", buffer: Buffer.from(await resp.arrayBuffer()) };
};

/* DashScope 图生图可能返回 URL 或 dataURL；统一成 dataURL，再把结果规整为指定尺寸的透明 PNG。
   生成图可能大于原图（如 2x 尺寸、4MB），必须先按原图尺寸重新编码，再交给 3MB 的本地图片解码校验。 */
async function loadImage(image) {
  if (typeof image === "string" && image.startsWith("data:")) return decodeDataUrl(image).buffer;
  if (typeof image === "string" && /^https?:\/\//.test(image)) return (await fetchImage(image)).buffer;
  throw control.fail("AI 服务未返回有效图片", 502, "ADAPTER_REJECTED");
}

async function imageResult(image, size) {
  const buffer = await loadImage(image);
  const png = await sharp(buffer)
    .ensureAlpha()
    .resize(size.width, size.height, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
  return toDataUrl(png, "image/png");
}

async function inspect(input) {
  const text = await chat(MODELS.vision, imageMessage(INSPECT_PROMPT(input.purpose, input.target), input.image), { timeoutMs: 60000 });
  let r;
  try { r = parseJson(text); } catch { r = {}; }
  const status = ["passed", "rejected", "needs_selection"].includes(r.status) ? r.status : "rejected";
  const reason = typeof r.reason === "string" ? r.reason.slice(0, 200) : (status === "passed" ? "照片符合要求" : "照片不符合要求");
  const suggestions = {};
  for (const k of ["category", "color", "warmth"]) {
    const v = r.suggestions && r.suggestions[k];
    if (typeof v === "string" && v.length <= 40 && !/[<>]/.test(v)) suggestions[k] = v;
  }
  return { status, reason, suggestions };
}

/* 去背景按原图输入宽高等比规整：模型可能返回 2 倍尺寸的大图（>3MB），不能把它当目标尺寸。 */
async function cutout(input) {
  const img = await generateImage(MODELS.flatImage, CUTOUT_PROMPT(input.target), [input.image]);
  const source = await sharp(decodeDataUrl(input.image).buffer).metadata();
  return { image: await imageResult(img, { width: source.width, height: source.height }) };
}

async function tryon(input) {
  const labels = (input.items || []).map((i) => i.category || "衣物");
  const images = [input.modelImage, ...(input.items || []).map((i) => i.image)];
  const img = await generateImage(MODELS.tryon, TRYON_PROMPT(labels), images);
  const meta = await sharp(decodeDataUrl(input.modelImage).buffer).metadata();
  return { image: await imageResult(img, { width: meta.width, height: meta.height }) };
}

async function run(kind, input, operationId, adapterVersion) {
  if (!DASHSCOPE_API_KEY) throw control.fail("千问密钥尚未配置", 503, "AI_UNAVAILABLE");
  let result;
  if (kind === "INSPECT") result = await inspect(input);
  else if (kind === "CUTOUT") result = await cutout(input);
  else if (kind === "TRYON") result = await tryon(input);
  else throw control.fail("不支持的图片处理能力", 422, "ADAPTER_REJECTED");
  return { protocol: VERSION, kind, operationId, adapterVersion, model: MODELS_BY_KIND[kind] || MODELS.vision, ...result };
}

module.exports = { run, VERSION };

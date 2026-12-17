/* DashScope（千问百炼）OpenAI 兼容接口，负责对话、视觉和图像生成。
   原先交给 OpenRouter 的调用（识别、标签、质检、推荐、试穿）现在全部改走这里。 */

const control = require("../ai-control");
const { DASHSCOPE_API_KEY, DASHSCOPE_API_BASE } = require("./config");

const chatUrl = `${DASHSCOPE_API_BASE}/compatible-mode/v1/chat/completions`;

function imageMessage(text, imageDataUrl) {
  return [{
    role: "user",
    content: [
      { type: "image_url", image_url: { url: imageDataUrl } },
      { type: "text", text },
    ],
  }];
}

function imagesMessage(text, imageDataUrls) {
  return [{
    role: "user",
    content: [
      ...imageDataUrls.map((url) => ({ type: "image_url", image_url: { url } })),
      { type: "text", text },
    ],
  }];
}

async function callChat(model, body, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await control.providerFetch("dashscope", chatUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${DASHSCOPE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const data = await resp.json();
    if (!resp.ok || data.error) {
      throw new Error(`DashScope ${model}: ${data.error?.message || data.message || resp.status}`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

/* 视觉/文本对话，返回文本 */
async function chat(model, messages, { timeoutMs = 60000 } = {}) {
  const data = await callChat(model, { model, messages, max_tokens: 2048 }, timeoutMs);
  return data.choices?.[0]?.message?.content || "";
}

function firstImage(data, model) {
  const msg = data.choices?.[0]?.message || {};
  const img = msg.images?.[0]?.image_url?.url || msg.images?.[0]?.url || null;
  if (!img) throw new Error(`DashScope ${model}: 未返回图片`);
  return img; // data:image/...;base64,...
}

/* 图像生成（参考图 + 提示词 → 一张图的 dataURL） */
async function generateImage(model, prompt, refImageDataUrl, { timeoutMs = 120000 } = {}) {
  const data = await callChat(model, {
    model,
    modalities: ["image", "text"],
    max_tokens: 2048,
    messages: imageMessage(prompt, refImageDataUrl),
  }, timeoutMs);
  return firstImage(data, model);
}

/* 图像生成（只根据文字提示词 → 一张图的 dataURL） */
async function generateImageFromText(model, prompt, { timeoutMs = 120000 } = {}) {
  const data = await callChat(model, {
    model,
    modalities: ["image", "text"],
    max_tokens: 2048,
    messages: [{ role: "user", content: prompt }],
  }, timeoutMs);
  return firstImage(data, model);
}

/* 图像生成（多张参考图 + 提示词 → 一张图的 dataURL） */
async function generateImageFromImages(model, prompt, imageDataUrls, { timeoutMs = 180000 } = {}) {
  const data = await callChat(model, {
    model,
    modalities: ["image", "text"],
    max_tokens: 2048,
    messages: imagesMessage(prompt, imageDataUrls),
  }, timeoutMs);
  return firstImage(data, model);
}

/* 模型输出 → JSON（剥掉```围栏、替换中文弯引号后解析） */
function parseJson(text) {
  let t = String(text || "").trim();
  t = t.replace(/^```(json)?/i, "").replace(/```$/, "").trim();
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start >= 0 && end > start) t = t.slice(start, end + 1);
  t = t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  return JSON.parse(t);
}

module.exports = { chat, generateImage, generateImageFromText, generateImageFromImages, imageMessage, imagesMessage, parseJson };

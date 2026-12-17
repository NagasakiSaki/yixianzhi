const { providerFetch } = require('../ai-control');
/* ============================================================
   AI 能力 ②：虚拟试穿（tryon）
   ------------------------------------------------------------
   输入 req：{ modelImage: "data:...;base64," | null,   模特照片（必须是真实图 dataURL）
               items: [ { id, category, image } ] }     要穿上身的衣服（含鞋子）
   输出    ：{ image: "data:...;base64," | null }       生成的上身效果照
             image=null 时前端自动用叠图兜底。

   当前模型：DashScope（千问百炼）· qwen-image-2.1-pro，见 config.js MODELS.tryon
   做法：把 模特图 + 上衣/连体裙/下装/鞋子 作为参考图交给图生图模型，一步生成整套上身图。
   替换模型：改 config.js 的 MODELS.tryon；密钥用 server/.env 的 DASHSCOPE_API_KEY
   ============================================================ */

const { DASHSCOPE_API_KEY, DASHSCOPE_API_BASE, MODELS } = require("./config");

const IMG_API = `${DASHSCOPE_API_BASE}/api/v1/services/aigc/multimodal-generation/generation`;

/* 兼容两种返回：同步接口返回图片 URL（内容数组里带 image 字段），
   兼容模式接口返回 message.images[].image_url.url。URL 需下载转为 dataURL 持久化。 */
async function imageFromResponse(data) {
  const content = data.output?.choices?.[0]?.message?.content;
  if (Array.isArray(content)) {
    const hit = content.find((c) => c && c.image);
    if (hit) return hit.image;
  }
  const compat = data.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  if (compat) return compat;
  throw new Error("试穿模型未返回图片");
}

/* DashScope 返回的图片地址是 24 小时有效的签名 URL，下载时不能带鉴权头 */
async function fetchImage(url) {
  const resp = await require('../ai-control').boundedResponse(await fetch(url, { signal: AbortSignal.timeout(60000) }));
  if (!resp.ok) throw new Error(`试穿图片下载失败: HTTP ${resp.status}`);
  const arr = Buffer.from(await resp.arrayBuffer());
  const mime = resp.headers.get("content-type") || "image/png";
  return `data:${mime};base64,${arr.toString("base64")}`;
}

module.exports = async function tryon(req) {
  if (!req || !Array.isArray(req.items)) throw new Error("缺少 items 参数");

  const isReal = (img) => typeof img === "string" && img.startsWith("data:");

  /* 生成前提：有密钥 + 模特是真实照片。缺任一 → 预期降级（mock），前端走叠图演示模式；
     区别于下面 API 调用失败返回的 {image:null}——那是真失败，前端保持原画面并提示重试 */
  if (!DASHSCOPE_API_KEY || !isReal(req.modelImage)) return { image: null, mock: true };

  /* 收集真实衣服图，按 上衣/连体裙 → 下装 → 鞋子 的顺序（与提示词里的序号对应） */
  const top = req.items.find((i) => isReal(i.image) && (i.category === "上衣" || i.category === "连体裙"));
  const bottom = req.items.find((i) => isReal(i.image) && i.category === "下装");
  const shoes = req.items.find((i) => isReal(i.image) && i.category === "鞋子");

  const garments = [];
  if (top) garments.push({ label: top.category === "连体裙" ? "连体裙" : "上衣", img: top.image });
  if (bottom && !(top && top.category === "连体裙")) garments.push({ label: "下装", img: bottom.image });
  if (shoes) garments.push({ label: "鞋子", img: shoes.image });
  if (!garments.length) return { image: null, mock: true };   // 没有任何真实衣服图＝预期降级（重试也不会成功），不算真失败

  const listDesc = garments.map((g, i) => `第${i + 2}张是${g.label}`).join("，");
  const wearDesc = garments.map((g) => `这${g.label === "鞋子" ? "双" : "件"}${g.label}`).join("、");
  const prompt =
    `第1张是模特全身照。${listDesc}。` +
    `请生成一张这位模特同时穿着${wearDesc}的完整全身照。` +
    `要求：完整保留第1张模特本人的样貌、脸、发型、身材、姿势、站位、纯色背景和光线不变；` +
    `每件单品的颜色、版型、材质细节要忠实还原对应商品图；衣物自然贴合身体、透视和阴影正确，鞋子正确穿在脚上并与地面接触；` +
    `模特原有的衣服或任何被遮挡冲突的部位请自动合理补全，输出干净完整、照片级真实感的全身图片。`;

  const content = [req.modelImage, ...garments.map((g) => g.img), { type: "text", text: prompt }]
    .map((c) => (typeof c === "string" ? { image: c } : c));

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 120000);
    let data;
    try {
      const resp = await providerFetch('dashscope', IMG_API, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${DASHSCOPE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: MODELS.tryon,
          input: { messages: [{ role: "user", content }] },
          parameters: { n: 1, watermark: false, prompt_extend: false },
        }),
        signal: ctrl.signal,
      });
      data = await resp.json();
      if (!resp.ok || data.code) throw new Error(data.message || data.code || `HTTP ${resp.status}`);
    } finally {
      clearTimeout(timer);
    }
    const img = await imageFromResponse(data);
    if (img.startsWith("data:")) return { image: img };
    return { image: await fetchImage(img) };
  } catch (e) {
    if (e.control) throw e;
    console.warn("试穿生成失败，回退叠图:", e.message);
    return { image: null };
  }
};

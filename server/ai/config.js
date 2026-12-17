/* 读取 server/.env 里的密钥（.env 不进 git）。
   格式：每行 KEY=VALUE。系统环境变量优先。 */

const fs = require("fs");
const path = require("path");

(function loadEnv() {
  if (process.env.NODE_ENV === 'test') return;
  try {
    const txt = fs.readFileSync(path.join(__dirname, "..", ".env"), "utf8");
    txt.split("\n").forEach((line) => {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
    });
  } catch { /* 没有 .env 时静默，走占位实现 */ }
})();

module.exports = {
  DASHSCOPE_API_KEY: process.env.DASHSCOPE_API_KEY || "",
  /* DashScope 调用域名：默认公共域名；用百炼「业务空间」的 sk-ws- 密钥时，
     必须在 .env 配 DASHSCOPE_API_BASE 为该空间的专属域名（ws-xxx.区域.maas.aliyuncs.com），
     打公共域名会报 InvalidApiKey */
  DASHSCOPE_API_BASE: (process.env.DASHSCOPE_API_BASE || "https://dashscope.aliyuncs.com").replace(/\/+$/, ""),

  /* 模型名集中在这里，替换模型只改这一处（DashScope 官方模型名，不带 qwen/ 前缀） */
  MODELS: {
    qc: "qwen-flash",            // 模型1 照片质检（没有视觉输入，按文字提示词调 DashScope 兼容接口）
    vision: "qwen3-vl-plus",     // 模型2第1步 穿着识别 + 模型3 打标签（主力）；qwen-vl-plus 在新账号上不可用
    visionBackup: "qwen3-vl-plus",// 模型3 备用
    flatImage: "qwen-image-2.1-pro",// 模型2第2步 平铺图生成；也是新界面去背景和试穿的默认模型
    tryon: "qwen-image-2.1-pro", // 模型4 试穿：图生图一步生成（含鞋子），走 DashScope
    recommend: "qwen-plus",      // 模型5 搭配推荐（读标签做选择）
  },
};

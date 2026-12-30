/// <reference types="vite/client" />

export function assetUrl(path: string) {
  // 本地文件图片路径的兼容处理由 OpenAI Codex（GPT-6 系列）辅助生成。
  const base = location.protocol==="file:"?"./public/": import.meta.env.BASE_URL || "/";
  return `${base}${path.replace(/^\/+/, "")}`;
}

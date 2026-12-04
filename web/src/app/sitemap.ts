import type { MetadataRoute } from "next";

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://senos-delta.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/senosdeath-iii", "/senoscraft-i", "/senoscraft-ii", "/servidor", "/legal/aviso-legal", "/legal/privacidad", "/legal/cookies"].map((path) => ({
    url: BASE + path,
    changeFrequency: path.startsWith("/legal") ? "yearly" : "hourly",
    priority: path === "" ? 1 : path === "/senosdeath-iii" ? 0.9 : 0.4,
  }));
}

export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin/", "/report-issue/"],
      },
      {
        userAgent: [
          "GPTBot",
          "OAI-SearchBot",
          "ChatGPT-User",
          "ClaudeBot",
          "Claude-Web",
          "Google-Extended",
          "PerplexityBot",
          "Perplexity-User",
          "Applebot-Extended",
          "Meta-ExternalAgent",
          "DuckAssistBot",
          "Amazonbot",
          "cohere-ai",
          "facebookexternalhit",
        ],
        allow: [
          "/",
          "/llms.txt",
          "/llms-full.txt",
          "/.well-known/ai-plugin.json",
          "/openapi.json",
          "/sitemap.xml",
          "/feed.xml",
        ],
        disallow: ["/api/", "/admin/", "/report-issue/"],
      },
      {
        userAgent: ["Googlebot", "Bingbot"],
        allow: "/",
        disallow: ["/api/", "/admin/", "/report-issue/"],
      },
    ],
    sitemap: "https://question.maarula.in/sitemap.xml",
    host: "https://question.maarula.in",
  };
}

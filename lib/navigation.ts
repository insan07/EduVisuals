export function safeReturnPath(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f]/.test(value)) return fallback;
  try {
    const url = new URL(value, "https://www.learnpik.com");
    return url.origin === "https://www.learnpik.com" ? `${url.pathname}${url.search}${url.hash}` : fallback;
  } catch { return fallback; }
}

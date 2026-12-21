const fallbackPath = "/account";
const internalOrigin = "https://cyclego.invalid";

export function safeReturnPath(value: string | null) {
  if (!value?.startsWith("/") || value.startsWith("//")) return fallbackPath;

  try {
    const rawPath = decodeURIComponent(value.split(/[?#]/, 1)[0]);
    if (rawPath.startsWith("//") || rawPath.includes("\\")) return fallbackPath;

    const target = new URL(value, internalOrigin);
    const pathname = decodeURIComponent(target.pathname);
    if (
      target.origin !== internalOrigin ||
      pathname.startsWith("//") ||
      pathname.includes("\\") ||
      /^\/(?:sign-(?:in|up)|admin\/sign-in)\/?$/i.test(pathname)
    ) {
      return fallbackPath;
    }

    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return fallbackPath;
  }
}

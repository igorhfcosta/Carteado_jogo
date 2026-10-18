export function publicAsset(path: string) {
  const baseUrl = import.meta.env.BASE_URL || "./";
  const normalizedBaseUrl = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const normalizedPath = path.replace(/^\/+/, "");

  return `${normalizedBaseUrl}${normalizedPath}`;
}

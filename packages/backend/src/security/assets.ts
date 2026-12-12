const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const maxPngBytes = 700 * 1024;

export function isAllowedMutationOrigin(origin: string | undefined, allowedOrigins: readonly string[]): boolean {
  return Boolean(origin && allowedOrigins.includes(origin));
}

/** Accept only HTTPS, same-site root-relative paths, or bounded PNG data URLs. */
export function isSafeImageAsset(value: string): boolean {
  if (value.startsWith("https://")) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && Boolean(url.hostname);
    } catch {
      return false;
    }
  }

  if (value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") && !value.includes("\\")) return true;

  const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return false;
  const bytes = Buffer.from(match[1], "base64");
  return bytes.byteLength <= maxPngBytes && bytes.byteLength >= pngSignature.length && bytes.subarray(0, 8).equals(pngSignature);
}

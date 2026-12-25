export const MAX_CODE_FILE_BYTES = 1_000_000;
export const MAX_CODE_FILES = 100;
export const MAX_DELIVERABLE_BYTES = 20_000_000;

const SECRET_NAMES = [/^\.env(\..+)?$/i, /\.(pem|key|p12|pfx|keystore|jks)$/i, /^id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/i, /^credentials.*\.json$/i, /^service[-_]?account.*\.json$/i, /^\.npmrc$/i, /^\.netrc$/i, /secret/i];

/** Reason a path may not go to a repository, or null when it is allowed. */
export function blockedReason(path: string, size: number): string | null {
  const clean = path.replace(/\\/g, "/");
  if (!clean || clean.startsWith("/") || /^[a-z]:/i.test(clean)) return "Paths must be relative to the repository";
  const parts = clean.split("/");
  if (parts.some((p) => p === ".." || p === "." || p === "")) return "Unsafe path";
  if (parts.includes(".git")) return "Files inside .git cannot be uploaded";
  if (parts.includes("node_modules")) return "node_modules is not uploaded";
  const name = parts[parts.length - 1] ?? "";
  if (SECRET_NAMES.some((r) => r.test(name))) return "Looks like a secret or credential file";
  if (size > MAX_CODE_FILE_BYTES) return "Larger than 1 MB — keep it in project files instead";
  return null;
}

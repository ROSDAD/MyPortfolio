const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * URL for a file in public/. Next.js does not add basePath to plain <img src>
 * or CSS url(), so every public asset must go through this helper.
 */
export function asset(path: string): string {
  return `${basePath}${encodeURI(path)}`;
}

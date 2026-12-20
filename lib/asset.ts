/**
 * 静态资源路径：GitHub Pages 部署在 /<repo>/ 子路径下，
 * 构建时通过 NEXT_PUBLIC_BASE_PATH 注入，这里统一拼接前缀。
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function asset(path: string): string {
  return `${BASE_PATH}${path}`;
}

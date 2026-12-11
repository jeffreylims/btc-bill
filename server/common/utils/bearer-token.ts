export function readBearerToken(
  header: string | undefined,
): string | undefined {
  if (!header) {
    return undefined;
  }
  const match = /^Bearer\s+(\S+)$/iu.exec(header.trim());
  const token = match?.[1]?.trim();
  return token ? token : undefined;
}

export function readHeaderValue(
  header: string | string[] | undefined,
): string | undefined {
  const value = Array.isArray(header) ? header[0] : header;
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * 平台预览网关会占用 / 复写 Authorization，因此额外接受一个专用头。
 * 优先 Authorization: Bearer，取不到再读备用头。
 */
export function readRequestToken(
  authorization: string | undefined,
  fallbackHeader?: string | string[] | undefined,
): string | undefined {
  return (
    readBearerToken(authorization) ?? readHeaderValue(fallbackHeader)
  );
}

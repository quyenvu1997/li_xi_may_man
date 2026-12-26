export class ApiError extends Error {
  constructor(message: string, public code?: string, public status = 0) { super(message); }
}

export async function api<T = unknown>(method: string, url: string, data?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method, cache: 'no-store',
      headers: data === undefined ? undefined : { 'content-type': 'application/json' },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  } catch {
    throw new ApiError('Mất kết nối mạng. Bạn kiểm tra mạng rồi thử lại nhé.', 'network');
  }
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) throw new ApiError(json?.error ?? 'Hệ thống đang bận. Bạn thử lại sau ít phút nhé.', json?.code, res.status);
  return json;
}
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Có lỗi xảy ra. Bạn thử lại nhé.');

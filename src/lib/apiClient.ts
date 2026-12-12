export async function apiFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (!headers.has('X-Requested-With')) {
    headers.set('X-Requested-With', 'XMLHttpRequest');
  }

  return fetch(input, {
    ...init,
    credentials: 'include',
    headers,
  });
}

export async function safeReadJson<T = Record<string, unknown>>(res: Response): Promise<T> {
  const rawText = await res.text();
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();

  if (!trimmed) {
    if (res.ok) {
      return {} as T;
    }
    throw new Error(`تعذر الاتصال بالخادم (HTTP ${res.status})`);
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    throw new Error(
      `استجابة غير صالحة من الخادم (HTTP ${res.status}): يرجى التأكد من تفعيل مسارات API وقاعدة البيانات`
    );
  }
}

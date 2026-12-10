export interface ApiClient {
  request<T>(path: string, init?: RequestInit, attempts?: number): Promise<T>;
  get<T>(path: string, attempts?: number): Promise<T>;
  post<T>(path: string, body?: unknown, attempts?: number): Promise<T>;
}

export function createApiClient(
  options: {
    baseUrl?: string;
    getPlayerId?: () => string;
  } = {},
): ApiClient {
  const baseUrl = options.baseUrl ?? import.meta.env.VITE_API_URL ?? "";

  function withPlayerParam(path: string) {
    const hashIndex = path.indexOf("#");
    const hash = hashIndex >= 0 ? path.slice(hashIndex) : "";
    const base = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
    const queryIndex = base.indexOf("?");
    const pathname = queryIndex >= 0 ? base.slice(0, queryIndex) : base;
    const search = queryIndex >= 0 ? base.slice(queryIndex + 1) : "";
    const params = new URLSearchParams(search);
    const playerId = options.getPlayerId?.();
    if (playerId && !params.has("player")) params.set("player", playerId);
    const query = params.toString();
    return `${pathname}${query ? `?${query}` : ""}${hash}`;
  }

  async function request<T>(path: string, init?: RequestInit, attempts = 1) {
    let lastError: unknown;
    for (let i = 0; i < attempts; i++) {
      try {
        const response = await fetch(
          `${baseUrl}${withPlayerParam(path)}`,
          init,
        );
        if (!response.ok) {
          let message = `API request failed: ${response.status}`;
          try {
            const body = await response.json();
            message = body?.message ?? body?.error ?? message;
          } catch {}
          throw new Error(message);
        }
        return (await response.json()) as T;
      } catch (error) {
        lastError = error;
        if (i < attempts - 1)
          await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
    throw lastError;
  }

  return {
    request,
    get: (path, attempts = 1) => request(path, undefined, attempts),
    post: (path, body, attempts = 1) =>
      request(
        path,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
        },
        attempts,
      ),
  };
}

export class Problem extends Error {
  /** status 0 means no answer came back, so we can't know whether the change was saved. */
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Talks to our own endpoints. Throws a Problem whose message is ready to show. */
export async function call<T = unknown>(path: string, options: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; timeout?: number } = {}): Promise<T> {
  let response: Response;
  let data: unknown;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: AbortSignal.timeout(options.timeout ?? 20_000),
      cache: "no-store",
    });
    data = await response.json();
  } catch {
    throw new Problem(0, "We couldn't reach the server. Check your internet connection, then try again.");
  }
  if (!response.ok) throw new Problem(response.status, (data as { error?: string })?.error ?? "Something went wrong. Please try again.");
  return data as T;
}

export const messageOf = (error: unknown) => (error instanceof Problem ? error.message : "Something went wrong. Please try again.");

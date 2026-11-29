export class ApiError extends Error {
  readonly status: number
  /** Machine readable reason sent by the API, e.g. CONFLICT. */
  readonly code: string | null

  constructor(status: number, message: string, code: string | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

const readCode = (body: unknown): string | null => {
  const code = (body as { error?: unknown } | null)?.error
  return typeof code === 'string' ? code : null
}

const NETWORK_ERROR = 'We could not reach the server. Check your connection and try again.'

const readMessage = (body: unknown): string | null => {
  if (typeof body !== 'object' || body === null) return null
  const { message, error } = body as { message?: unknown; error?: { reason?: unknown } }
  if (Array.isArray(message)) return message.join('. ')
  if (typeof message === 'string') return message
  return typeof error?.reason === 'string' ? error.reason : null
}

/** JSON request that always fails with an ApiError carrying a readable message. */
export const requestJson = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init.headers },
    })
  } catch {
    throw new ApiError(0, NETWORK_ERROR)
  }

  const body: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(
      response.status,
      readMessage(body) ?? 'Something went wrong. Please try again.',
      readCode(body),
    )
  }
  return body as T
}

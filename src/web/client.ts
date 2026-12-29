export const IS_DEMO = import.meta.env.MODE === 'demo'

export class ApiError extends Error {
  code: string
  fields: Record<string, string>
  /** The same error without one field, for when that field was corrected. */
  without(field: string) { const { [field]: _gone, ...rest } = this.fields; return new ApiError(this.code, rest) }
  constructor(code: string, fields: Record<string, string> = {}) { super(code); this.code = code; this.fields = fields }
}

export async function call<T>(method: string, path: string, body?: unknown, query?: Record<string, string>): Promise<T> {
  let status: number, data: unknown
  if (IS_DEMO) {
    const { demoCall } = await import('./demo/backend')
    ;({ status, body: data } = await demoCall({ method, path, body, ...(query ? { query } : {}) }))
  } else {
    const response = await fetch(`/api${path}${query ? `?${new URLSearchParams(query)}` : ''}`, { method, ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }).catch(() => { throw new ApiError('other') })
    status = response.status
    data = await response.json().catch(() => ({ error: 'other' }))
  }
  if (status >= 400) { const e = data as { error: string; fields?: Record<string, string> }; throw new ApiError(e.error, e.fields) }
  return data as T
}

// WebCrypto works the same in Node and in the browser demo.
const text = new TextEncoder()
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('')
const bytes = (h: string) => new Uint8Array(h.match(/../g)!.map((x) => parseInt(x, 16)))

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, rounds: number) {
  const key = await crypto.subtle.importKey('raw', text.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, key, 256))
}

export async function hashPassword(password: string, rounds = 600_000) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return `pbkdf2$${rounds}$${hex(salt)}$${await derive(password, salt, rounds)}`
}

export async function checkPassword(password: string, stored: string) {
  const [, rounds, salt, expected] = stored.split('$') as [string, string, string, string]
  const actual = await derive(password, bytes(salt), Number(rounds))
  // Compare every character, so the time taken says nothing about the password.
  let difference = actual.length ^ expected.length
  for (let i = 0; i < actual.length; i++) difference |= actual.charCodeAt(i) ^ expected.charCodeAt(i)
  return difference === 0
}

export const newToken = () => hex(crypto.getRandomValues(new Uint8Array(32)))
export const hashToken = async (token: string) => hex(await crypto.subtle.digest('SHA-256', text.encode(token)))

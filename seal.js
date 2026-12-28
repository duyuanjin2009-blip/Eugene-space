const enc = new TextEncoder()
export async function protect(env, value, read = false) {
  const key = await crypto.subtle.importKey(
    'raw',
    await crypto.subtle.digest('SHA-256', enc.encode('ai-v2|' + env.PEPPER)),
    'AES-GCM',
    false,
    ['encrypt', 'decrypt'],
  )
  const iv = read
    ? Uint8Array.from(atob(value.iv), (c) => c.charCodeAt(0))
    : crypto.getRandomValues(new Uint8Array(12))
  const op = { name: 'AES-GCM', iv }
  if (read)
    return new TextDecoder().decode(
      await crypto.subtle.decrypt(
        op,
        key,
        Uint8Array.from(atob(value.box), (c) => c.charCodeAt(0)),
      ),
    )
  const box = await crypto.subtle.encrypt(op, key, enc.encode(value))
  return {
    iv: btoa(String.fromCharCode(...iv)),
    box: btoa(String.fromCharCode(...new Uint8Array(box))),
  }
}

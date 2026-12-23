export function apiGet(baseUrl: string, path: string, token: string) {
  return fetch(`${baseUrl}${path}`, {
    headers: { Authorization: `Bearer ${token}` }
  })
}

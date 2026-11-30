// Saves the backend's OpenAPI spec to openapi/homehelp-api.json.
// Usage: npm run api:spec  (needs the API running; VITE_API_URL or http://localhost:8080)
// Then run `npm run api:types` to regenerate src/api/schema.d.ts.
import { writeFile } from 'node:fs/promises'

const apiUrl = (process.env.VITE_API_URL ?? 'http://localhost:8080').replace(/\/+$/, '')
const response = await fetch(`${apiUrl}/v3/api-docs`)
if (!response.ok) {
  console.error(`Could not fetch ${apiUrl}/v3/api-docs: HTTP ${response.status}`)
  process.exit(1)
}
const spec = await response.json()
// The server URL depends on how the API was started; the client sets its own base URL.
delete spec.servers
await writeFile('openapi/homehelp-api.json', JSON.stringify(spec, null, 2) + '\n')
console.log(`Saved ${Object.keys(spec.paths).length} paths to openapi/homehelp-api.json`)

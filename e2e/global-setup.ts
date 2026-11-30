/** Fails fast, with instructions, when the backend or its demo data is missing. */
export default async function globalSetup() {
  const api = process.env.VITE_API_URL ?? 'http://localhost:8080'
  let response: Response
  try {
    response = await fetch(`${api}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'demo.customer@homehelp.dev', password: 'demo-password' }),
    })
  } catch {
    throw new Error(
      `The HomeHelp API isn't reachable at ${api}. In the homehelp repo run:\n` +
        '  docker compose up -d && HOMEHELP_DEMO_DATA=true ./mvnw spring-boot:run',
    )
  }
  if (!response.ok) {
    throw new Error(
      `Logging in as demo.customer@homehelp.dev failed (HTTP ${response.status}). ` +
        'Start the API with HOMEHELP_DEMO_DATA=true to create the demo accounts.',
    )
  }
}

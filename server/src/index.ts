import { createApp } from './app.ts'

const port = Number(process.env.PORT ?? 3001)

const app = createApp({
  hostPassword: process.env.HOST_PASSWORD,
  origins: (process.env.CLIENT_ORIGIN ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean),
})

app.http.listen(port, '0.0.0.0', () => {
  console.log(`kahluht server listening on :${port}`)
})

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    void app.close().finally(() => process.exit(0))
  })
}

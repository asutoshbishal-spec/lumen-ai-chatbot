import { config, assertServerConfig } from './config.js'

assertServerConfig()

const { createApp } = await import('./app.js')
const app = createApp()

const server = app.listen(config.port, () => {
  console.log(`Server running on port ${config.port}`)
})

const shutdown = (signal) => {
  console.log(`${signal} received. Shutting down server.`)
  server.close(() => process.exit(0))
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

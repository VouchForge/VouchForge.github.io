import { execFileSync } from 'node:child_process'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  oxc: { jsx: { runtime: 'automatic' } },
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    rolldownOptions: { output: { codeSplitting: false } },
  },
  plugins: [
    {
      name: 'pactlaunch-release',
      apply: 'build',
      enforce: 'post',
      writeBundle() {
        execFileSync(process.execPath, ['scripts/verify-site.mjs', '--seal'], { stdio: 'inherit' })
      },
    },
    {
      name: 'local-wallet-policy',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use('/signing-policy.txt', (_req, res) => {
          res.setHeader('Content-Type', 'text/plain')
          res.setHeader('Cache-Control', 'no-store')
          const mode = process.env.PACT_DEVNET_SIGNING ?? 'enabled'
          res.end(mode === 'enabled' ? 'PactLaunch devnet enabled local-preview\n' : 'paused\n')
        })
      },
    },
  ],
})

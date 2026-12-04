import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { injectPortfolioHtml } from './server/htmlInjector'
import type { PortfolioState } from './src/types/cms'

const apiTarget = process.env.VITE_API_TARGET || 'http://127.0.0.1:3001'

function cmsHtmlBootstrapPlugin(): Plugin {
  return {
    name: 'cms-html-bootstrap',
    transformIndexHtml: {
      order: 'pre',
      async handler(html, ctx) {
        if (!ctx.server) return html
        try {
          const controller = new AbortController()
          const timer = setTimeout(() => controller.abort(), 800)
          const res = await fetch(`${apiTarget}/api/portfolio`, {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          })
          clearTimeout(timer)
          if (!res.ok) return html
          const data = (await res.json()) as {
            ok?: boolean
            state?: PortfolioState
          }
          if (!data.ok || !data.state) return html
          const reqPath = (ctx.originalUrl || ctx.path || '/').split('?')[0]
          return injectPortfolioHtml(html, data.state, reqPath)
        } catch {
          return html
        }
      },
    },
  }
}

export default defineConfig({
  plugins: [cmsHtmlBootstrapPlugin(), react(), tailwindcss()],
  server: {
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
      '/uploads': {
        target: apiTarget,
        changeOrigin: true,
      },
      '/favicon.ico': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
})

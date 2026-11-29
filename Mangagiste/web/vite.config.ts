import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

const src = (p: string) => fileURLToPath(new URL(`./src/${p}`, import.meta.url))

// Mode "playstore" : version locale, sans serveur ni compte.
// Les accès aux données et à la connexion sont remplacés par leurs
// équivalents locaux (src/repositories/local, AuthContextLocal).
export default defineConfig(({ mode }) => {
  const isLocal = mode === 'playstore'
  return {
  plugins: [react()],
  define: { __LOCAL__: JSON.stringify(isLocal) },
  resolve: {
    alias: isLocal
      ? [
          {
            find: /^(?:\.\.?\/)+repositories\/(mangaRepository|collectibleRepository|portfolioRepository)$/,
            replacement: src('repositories/local/$1'),
          },
          { find: /^(?:\.\.?\/)+contexts\/AuthContext$/, replacement: src('contexts/AuthContextLocal') },
        ]
      : [],
  },
  server: {
    port: 3001,
    // Aladin refuse les appels directs depuis un navigateur : on passe par ce proxy
    proxy: {
      '/aladin-api': {
        target: 'https://www.aladin.co.kr',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/aladin-api/, ''),
      },
      '/aladin-img': {
        target: 'https://image.aladin.co.kr',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/aladin-img/, ''),
      },
    },
  },
}
})

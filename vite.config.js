import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // COOP must not be 'same-origin-allow-popups' for signInWithRedirect.
    // Redirect auth relies on the browsing context being preserved across the
    // Google → app redirect; this header breaks that.
    headers: {
      'Cross-Origin-Opener-Policy': 'unsafe-none',
    },
  },
})

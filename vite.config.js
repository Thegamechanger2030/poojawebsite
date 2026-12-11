import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  build: {
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-supabase',
              test: /@supabase/
            },
            {
              name: 'vendor-astronomy',
              test: /astronomy-engine/
            }
          ]
        }
      }
    }
  },
  plugins: [
    tailwindcss(),
    react()
  ],
})

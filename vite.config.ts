import { existsSync, readdirSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const travelPhotos = new URL('./public/travel/photos/', import.meta.url)
const travelMedia = existsSync(travelPhotos)
  ? readdirSync(travelPhotos).filter((file) => file.endsWith('.jpg')).map((file) => `photos/${file}`)
  : []
if (existsSync(new URL('./public/travel/terrain.jpg', import.meta.url))) travelMedia.push('terrain.jpg')

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __TRAVEL_MEDIA__: JSON.stringify(travelMedia) },
})

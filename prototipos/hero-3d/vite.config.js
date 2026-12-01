import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Un solo index.html con todo adentro, para publicarlo o abrirlo sin servidor.
export default defineConfig({ plugins: [viteSingleFile()], build: { assetsInlineLimit: 100000000 } })

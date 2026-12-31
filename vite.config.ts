import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { galleryData } from './scripts/machines'

export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: 'computer-gallery',
      handleHotUpdate({ file, server }) {
        if (file.replaceAll('\\', '/').includes('/machines/')) {
          server.ws.send({ type: 'full-reload' })
          return []
        }
      },
      transformIndexHtml() {
        return [{ tag: 'script', attrs: { type: 'application/json', id: 'machines' }, children: galleryData() }]
      },
    },
    {
      name: 'include-license-text',
      enforce: 'post',
      transformIndexHtml(html) {
        const licenses = [
          readFileSync('LICENSE', 'utf8'),
          readFileSync('src/sounds/CREDITS.md', 'utf8'),
          ...[
            'three',
            'lucide',
            '@fontsource-variable/inter',
            '@fontsource/ibm-plex-mono',
            '@fontsource/roboto-slab',
          ].map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8')),
        ].join('\n\n')
        return html.replace(
          '</body>',
          () => '<script type="text/plain" id="licenses">' + licenses + '</script></body>',
        )
      },
    },
  ],
  base: './',
  build: { target: 'es2022', modulePreload: false },
})

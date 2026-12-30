import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig({
  plugins: [
    viteSingleFile(),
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

import { defineConfig } from 'vite';
import { writeFile, rename, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { validateContent } from './src/content.js';

export default defineConfig(({ command, isPreview }) => ({
  base: './',
  build: {
    rolldownOptions: {
      input: ['index.html', 'admin/index.html'].map((file) =>
        fileURLToPath(new URL(file, import.meta.url)),
      ),
    },
  },
  define: { __LOCAL_EDITOR__: command === 'serve' && !isPreview },
  server: { watch: { ignored: ['**/public/content.json*', '**/.portfolio-test-*/**'] } },
  plugins: [
    {
      name: 'local-portfolio-editor',
      configureServer(server) {
        server.middlewares.use('/__portfolio/content', async (req, res) => {
          res.setHeader('Content-Type', 'application/json');
          if (req.method !== 'PUT') {
            res.statusCode = 405;
            res.end('{"error":"Method not allowed"}');
            return;
          }
          const origin = req.headers.origin;
          const hostname = req.headers.host;
          if (
            !origin ||
            origin !== `http://${hostname}` ||
            !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(hostname || '')
          ) {
            res.statusCode = 403;
            res.end('{"error":"Local editor only"}');
            return;
          }
          let body = '';
          try {
            req.setEncoding('utf8');
            for await (const chunk of req) {
              body += chunk;
              if (Buffer.byteLength(body) > 750_000) {
                res.statusCode = 413;
                res.end('{"error":"Content is too large"}');
                return;
              }
            }
            const content = validateContent(JSON.parse(body));
            const path = fileURLToPath(new URL('./public/content.json', import.meta.url));
            const temp = path + '.tmp';
            try {
              await writeFile(temp, JSON.stringify(content, null, 2) + '\n', 'utf8');
              await rename(temp, path);
            } catch (error) {
              await unlink(temp).catch(() => {});
              throw error;
            }
            res.end('{"saved":true}');
          } catch (error) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: error.message || 'Unable to save content.' }));
          }
        });
      },
    },
  ],
}));

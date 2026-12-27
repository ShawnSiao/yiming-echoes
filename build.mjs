import { build } from 'esbuild';
import { mkdir, cp, copyFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';

await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });
await copyFile('node_modules/three/LICENSE', 'dist/THREE-LICENSE.txt');
await copyFile(
  'node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2',
  'dist/cormorant.woff2',
);
await copyFile('node_modules/@fontsource/cormorant-garamond/LICENSE', 'dist/Cormorant-OFL.txt');
await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  target: 'es2020',
  outfile: 'dist/game.js',
  legalComments: 'eof',
});
if (process.argv.includes('--serve')) {
  const mime = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.woff2': 'font/woff2',
    '.svg': 'image/svg+xml',
    '.jpg': 'image/jpeg',
    '.webp': 'image/webp',
  };
  createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://127.0.0.1');
    const file = resolve('dist', '.' + (pathname === '/' ? '/index.html' : pathname));
    try {
      if (!file.startsWith(resolve('dist') + sep)) throw new Error();
      const data = await readFile(file);
      res
        .writeHead(200, {
          'Content-Type': mime[extname(file)] || 'text/plain',
          'Cache-Control': 'no-store',
        })
        .end(data);
    } catch {
      res.writeHead(404).end();
    }
  }).listen(4276, '127.0.0.1', () => console.log('http://127.0.0.1:4276/'));
}

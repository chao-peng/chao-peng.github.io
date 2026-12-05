import { createReadStream, statSync, watch } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { build, root } from './build.mjs';

build();
const site = path.join(root, 'dist');
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
const server = createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(
      new URL(request.url, 'http://localhost').pathname,
    );
  } catch {
    response.writeHead(400).end();
    return;
  }
  const file = path.resolve(
    site,
    '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''),
  );
  const found = file.startsWith(site + path.sep) &&
    statSync(file, { throwIfNoEntry: false })?.isFile();
  const servedFile = found ? file : path.join(site, '404.html');
  response.writeHead(found ? 200 : 404, {
    'content-type': types[path.extname(servedFile)] || 'application/octet-stream',
    'cache-control': 'no-cache',
  });
  if (request.method === 'HEAD') response.end();
  else
    createReadStream(servedFile)
      .on('error', () => response.destroy())
      .pipe(response);
});
const port = Number(process.env.PORT || 4173);
server.listen(port, '127.0.0.1', () =>
  console.log('Local preview: http://127.0.0.1:' + server.address().port + '/'),
);
let timer;
for (const directory of ['data', 'static', 'articles']) {
  watch(path.join(root, directory), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        build();
      } catch (error) {
        console.error(error.message);
      }
    }, 120);
  });
}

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
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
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
  const stat = file.startsWith(site + path.sep) && statSync(file, { throwIfNoEntry: false });
  const found = stat && stat.isFile();
  const servedFile = found ? file : path.join(site, '404.html');
  let status = found ? 200 : 404;
  let range;
  const headers = {
    'content-type': types[path.extname(servedFile)] || 'application/octet-stream',
    'cache-control': 'no-cache',
  };
  if (found && path.extname(file) === '.mp4') {
    headers['accept-ranges'] = 'bytes';
    headers['content-length'] = stat.size;
    const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '');
    if (match && (match[1] || match[2])) {
      const start = match[1] ? Number(match[1]) : Math.max(0, stat.size - Number(match[2]));
      const end = match[1] && match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
      if (start > end) {
        response.writeHead(416, { 'content-range': `bytes */${stat.size}` }).end();
        return;
      }
      status = 206;
      range = { start, end };
      headers['content-range'] = `bytes ${start}-${end}/${stat.size}`;
      headers['content-length'] = end - start + 1;
    }
  }
  response.writeHead(status, headers);
  if (request.method === 'HEAD') response.end();
  else {
    const stream = createReadStream(servedFile, range);
    response.on('close', () => stream.destroy());
    stream.on('error', () => response.destroy()).pipe(response);
  }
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

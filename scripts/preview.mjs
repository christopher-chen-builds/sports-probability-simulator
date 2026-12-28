import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'
const types = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
}
export async function serve() {
  const server = createServer(async (req, res) => {
    const part = req.url.split('?')[0].replace(/^\/simulator\//, '/'),
      file = part === '/' ? '/index.html' : part
    try {
      if (!/^\/[\w.-]+$/.test(file) || !types[extname(file)]) throw Error()
      const data = await readFile('dist' + file)
      res.writeHead(200, {
        'Content-Type': types[extname(file)],
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      })
      res.end(data)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return { server, url: 'http://127.0.0.1:' + server.address().port + '/simulator/' }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log((await serve()).url)

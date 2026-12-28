import {createServer} from 'node:http'
import {constants, createReadStream} from 'node:fs'
import {mkdir, writeFile, copyFile, stat, readFile, readdir} from 'node:fs/promises'
import {pipeline} from 'node:stream/promises'
import {dirname, extname, join, resolve} from 'node:path'
import {catalog} from './lib/config.mjs'

export {prepareBanners} from './lib/config.mjs'
const ui = join(import.meta.dirname, 'ui')
const mime = {
  html:'text/html; charset=utf-8', css:'text/css; charset=utf-8', txt:'text/plain; charset=utf-8',
  js:'text/javascript; charset=utf-8', mjs:'text/javascript; charset=utf-8',
  json:'application/json', webmanifest:'application/manifest+json', svg:'image/svg+xml',
  webp:'image/webp', avif:'image/avif', png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg',
  ico:'image/x-icon', gif:'image/gif', woff:'font/woff', woff2:'font/woff2', ttf:'font/ttf',
  mp4:'video/mp4', webm:'video/webm', mov:'video/quicktime', ogg:'audio/ogg', wav:'audio/wav',
  mp3:'audio/mpeg', m4a:'audio/mp4', vtt:'text/vtt', wasm:'application/wasm', glb:'model/gltf-binary'
}

export async function compile(configFile) {
  const result = await catalog(configFile)
  const {files, site} = result
  for (const name of await readdir(ui)) {
    if (name !== 'index.html') files.set('ui/' + name, {file:join(ui, name)})
  }
  const template = await readFile(join(ui, 'index.html'), 'utf8')
  const html = template.replace('/*SITE*/', () => JSON.stringify(site).replaceAll('<', '\\u003c'))
  files.set('index.html', {body:Buffer.from(html)})
  return result
}

// 不清空调用者的目录，也不跟随已有输出中的符号链接。
export async function build(compiled, destination) {
  const dir = resolve(destination)
  await mkdir(dir, {recursive:true})
  if ((await readdir(dir)).length) throw Error('导出目录非空，请指定新目录 ' + dir)
  for (const [route, {body, file}] of compiled.files) {
    const path = join(dir, route)
    await mkdir(dirname(path), {recursive:true})
    if (body) await writeFile(path, body, {flag:'wx'})
    else await copyFile(file, path, constants.COPYFILE_EXCL)
  }
  return dir
}

// 本地视频拖动需要单区间读取，非法区间应返回 416，不能误发整部影片。
function rangeOf(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header)
  if (!match || (!match[1] && !match[2])) return
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
  if (start <= end && start < size) return {start, end}
}

export function handler({files, site}) {
  return async (req, res) => {
    try {
      if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405, {Allow:'GET, HEAD'}).end()
      let route
      try {
        route = decodeURIComponent(req.url.split('?')[0].slice(1)) || 'index.html'
      } catch { return res.writeHead(400).end() }
      if (route === 'favicon.ico' && site) return res.writeHead(302, {Location:encodeURI(site.icon)}).end()
      if (route.endsWith('/')) route += 'index.html'
      const entry = files.get(route)
      if (!entry) return res.writeHead(404).end('Not found')
      const {body, file} = entry
      const size = body?.length ?? (await stat(file)).size
      const extension = extname(route).slice(1).toLowerCase()
      const headers = {
        'Content-Type':mime[extension] ?? 'application/octet-stream',
        'X-Content-Type-Options':'nosniff', 'Cache-Control':'no-cache', 'Accept-Ranges':'bytes'
      }
      const range = req.headers.range && rangeOf(req.headers.range, size)
      if (req.headers.range && !range) return res.writeHead(416, {'Content-Range':'bytes */' + size}).end()
      if (range) headers['Content-Range'] = 'bytes ' + range.start + '-' + range.end + '/' + size
      headers['Content-Length'] = range ? range.end - range.start + 1 : size
      res.writeHead(range ? 206 : 200, headers)
      if (req.method === 'HEAD') return res.end()
      if (body) return res.end(range ? body.subarray(range.start, range.end + 1) : body)
      await pipeline(createReadStream(file, range), res)
    } catch (error) {
      if (!res.headersSent) res.writeHead(error.code === 'ENOENT' ? 404 : 500).end()
      else res.destroy()
    }
  }
}

export function serve(compiled, port = compiled.port ?? 0) {
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw Error('无效端口')
  const server = createServer(handler(compiled))
  return new Promise((ok, fail) => {
    server.once('error', fail)
    server.listen(port, '127.0.0.1', () => {
      server.off('error', fail)
      ok(server)
    })
  })
}

import {readFile, writeFile, mkdir} from 'node:fs/promises'
import {execFile} from 'node:child_process'
import {dirname} from 'node:path'
import {promisify} from 'node:util'

export const width = 1280
export const height = 720

// 对照 RIFF 分块长度，同时检查扩展画布和实际图像。拒收动画和截断文件。
export function checkBanner(data) {
  const tag = offset => data.toString('latin1', offset, offset + 4)
  const invalid = () => { throw Error('需要完整的静态 WebP') }
  if (data.length < 20 || tag(0) !== 'RIFF' || tag(8) !== 'WEBP' ||
      data.readUInt32LE(4) + 8 !== data.length) invalid()
  let image = false
  function size(w, h) {
    if (w !== width || h !== height) throw Error('Banner 应为 ' + width + '×' + height + '，实际为 ' + w + '×' + h)
  }
  for (let offset = 12; offset < data.length;) {
    if (offset + 8 > data.length) invalid()
    const name = tag(offset)
    const length = data.readUInt32LE(offset + 4)
    const start = offset + 8
    offset = start + length + (length & 1)
    if (offset > data.length || name === 'ANIM' || name === 'ANMF') invalid()
    if (name === 'VP8X') {
      if (start !== 20 || length !== 10 || data[start] & 2) invalid()
      size(data.readUIntLE(start + 4, 3) + 1, data.readUIntLE(start + 7, 3) + 1)
    } else if (name === 'VP8 ') {
      if (image || length <= 10 || data.readUIntLE(start + 3, 3) !== 0x2a019d) invalid()
      size(data.readUInt16LE(start + 6) & 16383, data.readUInt16LE(start + 8) & 16383)
      image = true
    } else if (name === 'VP8L') {
      if (image || length <= 5 || data[start] !== 0x2f) invalid()
      const bits = data.readUInt32LE(start + 1)
      size((bits & 16383) + 1, ((bits >>> 14) & 16383) + 1)
      image = true
    }
  }
  if (!image) invalid()
}

// 制作环节可选。日常浏览、校验和静态导出只读取成品，不需要 FFmpeg。
export async function makeBanner(source, destination, options = {}) {
  const filters = []
  if (options.half === 'left') filters.push('crop=iw/2:ih:0:0')
  if (options.half === 'right') filters.push('crop=iw/2:ih:iw/2:0')
  const y = options.y ?? 0.5
  if (!Number.isFinite(y) || y < 0 || y > 1) throw Error('裁切位置 y 应为 0 至 1')
  filters.push('scale=1280:720:force_original_aspect_ratio=increase:flags=lanczos',
    'crop=1280:720:(iw-ow)/2:(ih-oh)*' + y)
  const {stdout} = await promisify(execFile)('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-nostdin', '-i', source,
    '-frames:v', '1', '-vf', filters.join(','), '-c:v', 'libwebp', '-q:v', '90',
    '-threads', '2', '-f', 'image2pipe', 'pipe:1'
  ], {encoding:'buffer', windowsHide:true, maxBuffer:8 * 1024 * 1024})
  checkBanner(stdout)
  await mkdir(dirname(destination), {recursive:true})
  await writeFile(destination, stdout, {flag:'wx'})
}

export async function validateBanner(file) {
  checkBanner(await readFile(file))
}

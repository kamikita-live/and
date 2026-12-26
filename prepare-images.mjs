// Run with Node.js and FFmpeg after replacing any original JPEG.
import { execFileSync } from 'node:child_process'
import { mkdirSync, statSync } from 'node:fs'

mkdirSync('images/optimized', { recursive: true })
for (const [id, width, name] of [
  [1, 640, 'logo-sm'], [1, 900, 'logo-lg'],
  [2, 768, 'group-sm'], [2, 1280, 'group-lg'],
  [3, 192, 'poster-3'], [4, 192, 'poster-4']
]) {
  const out = 'images/optimized/' + name
  const common = ['-nostdin', '-v', 'error', '-y', '-i', 'images/' + id + '.jpg',
    '-vf', 'scale=' + width + ':-2:flags=lanczos', '-frames:v', '1']
  execFileSync('ffmpeg', [...common, '-c:v', 'libwebp', '-compression_level', '5', '-quality', '85', out + '.webp'])
  console.log(name, statSync(out + '.webp').size, 'bytes')
  if (id > 2) {
    execFileSync('ffmpeg', [...common, '-q:v', '4', out + '.jpg'])
  }
}

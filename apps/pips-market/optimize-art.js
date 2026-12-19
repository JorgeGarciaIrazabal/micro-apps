import { mkdir, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

// Keep the source illustrations untouched. Vite serves and copies these variants
// under the same URLs in development and in the static Pages build.
export async function optimizeArt(publicDir) {
  const source = join(publicDir, 'art')
  const output = join(publicDir, 'optimized')
  const scenes = new Set(['village', 'wood', 'picnic', 'market', 'kitchen', 'booth'])
  for (const folder of ['icons', 'mobile', 'large']) {
    await mkdir(join(output, folder), {recursive:true})
  }

  await Promise.all((await readdir(source)).filter(file => file.endsWith('.webp')).map(async file => {
    const scene = scenes.has(file.slice(0,-5))
    const image = sharp(join(source, file))
    function variant(folder, width, quality) {
      return image.clone().resize({width, withoutEnlargement:true})
        .webp({quality, alphaQuality:88}).toFile(join(output, folder, file))
    }
    if (scene) {
      await variant('mobile', 960, 76)
      await variant('large', 1680, 82)
    } else {
      await variant('icons', 112, 82)
      await variant('large', 440, 85)
    }
  }))
}

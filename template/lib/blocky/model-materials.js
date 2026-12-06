import { T } from './core.js'

/** Keep imported PBR materials only when the model metadata opts in; matte remains the default. */
export function prepareModelMaterials(root, { materialMode } = {}) {
  const preserve = materialMode === 'preserve'
  if (preserve) root.userData.noBatch = true // batching cannot represent every imported PBR property
  root.traverse((o) => {
    if (!o.isMesh) return
    if (!preserve) {
      const vertexColors = !!o.geometry.attributes.color
      const matte = (m) => new T.MeshStandardMaterial({ color: vertexColors ? '#ffffff' : m.color, vertexColors, map: m.map ?? null, roughness: 0.82, metalness: 0, flatShading: true, transparent: m.transparent, opacity: m.opacity, side: m.side })
      o.material = Array.isArray(o.material) ? o.material.map(matte) : matte(o.material)
    }
    o.castShadow = o.receiveShadow = true; o.userData.tex = 'none'
  })
}

function hex(value) {
  if (typeof value !== 'string' || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) throw new TypeError('model recolor: use #rgb or #rrggbb source and target colors')
  const s = value.slice(1)
  return parseInt(s.length === 3 ? [...s].map((c) => c + c).join('') : s, 16)
}

function regionTint(color) {
  const r = (color >> 16) & 255, g = (color >> 8) & 255, b = color & 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min
  let hue = delta === 0 ? 0 : max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4
  hue = (hue + 6) % 6
  const x = 1 - Math.abs(hue % 2 - 1)
  return {
    saturation: delta === 0 ? 0 : delta / (255 - Math.abs(max + min - 255)),
    hue: hue < 1 ? [1, x, 0] : hue < 2 ? [x, 1, 0] : hue < 3 ? [0, 1, x] : hue < 4 ? [0, x, 1] : hue < 5 ? [x, 0, 1] : [1, 0, x],
  }
}

function recolorOptions(recolor) {
  if (typeof recolor !== 'object' || Array.isArray(recolor)) throw new TypeError('model recolor: expected a hex-map or { colors, regions } object')
  const structured = Object.hasOwn(recolor, 'colors') || Object.hasOwn(recolor, 'regions')
  if (structured && Object.keys(recolor).some((key) => key !== 'colors' && key !== 'regions')) throw new TypeError('model recolor: put hex swatches inside colors when using regions')
  const palette = structured ? (recolor.colors === undefined ? {} : recolor.colors) : recolor
  if (!palette || typeof palette !== 'object' || Array.isArray(palette)) throw new TypeError('model recolor: colors must be a hex-map object')
  const colors = new Map(Object.entries(palette).map(([source, target]) => [hex(source), hex(target)]))
  for (const [source, target] of colors) if (source === target) colors.delete(source)
  const input = structured && recolor.regions !== undefined ? recolor.regions : []
  if (!Array.isArray(input)) throw new TypeError('model recolor: regions must be an array')
  const regions = input.map((region) => {
    const rect = region?.rect
    if (!Array.isArray(rect) || rect.length !== 4 || !Array.from(rect).every(Number.isFinite)) throw new TypeError('model recolor: region rect must contain four finite normalized image coordinates')
    if (rect.some((v) => v < 0 || v > 1) || rect[0] >= rect[2] || rect[1] >= rect[3]) throw new RangeError('model recolor: region rect must satisfy 0 <= u0 < u1 <= 1 and 0 <= v0 < v1 <= 1')
    return { rect: rect.slice(), ...regionTint(hex(region.color)) }
  })
  return { colors, regions }
}

/** Accept a hex-map or { colors: hexMap, regions: [{ rect: [u0, v0, u1, v1], color: '#rrggbb' }] }.
 * Rects use normalized IMAGE pixel edges, top-left origin, before UV transforms/flipY; starts floor and ends ceil.
 * Explicit regions transfer target sRGB HSL hue/saturation and keep each source pixel's HSL lightness and alpha.
 * Regions override exact colors; later overlapping regions win, always reading the original pixels.
 * No fuzzy matches, vertex-color replacement or changes to auxiliary PBR maps.
 * Textured/vertex-colored materials keep their color multiplier, so mapping white trim never tints unrelated windows.
 * Materials/maps are cloned lazily, once per source within this call; no ownership flags live in userData.
 */
export function recolorModelMaterials(root, recolor) {
  if (recolor == null) return
  const { colors, regions } = recolorOptions(recolor)
  if (!colors.size && !regions.length) return

  const materials = new Map(), maps = new Map()
  const material = (source) => {
    if (!source) return source
    if (materials.has(source)) return materials.get(source)
    let map = source.map
    if (map) {
      if (!maps.has(map)) maps.set(map, recolorAtlas(map, colors, regions))
      map = maps.get(map)
    }
    const color = !source.map && !source.vertexColors && source.color ? colors.get(source.color.getHex(T.SRGBColorSpace)) : undefined
    let result = source
    if (color !== undefined || map !== source.map) {
      result = source.clone()
      if (color !== undefined) result.color.setHex(color, T.SRGBColorSpace)
      if (map !== source.map) result.map = map
    }
    materials.set(source, result)
    return result
  }
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return
    if (Array.isArray(o.material)) {
      const next = o.material.map(material)
      if (next.some((m, i) => m !== o.material[i])) o.material = next
    } else o.material = material(o.material)
  })
}

function recolorAtlas(map, colors, regions) {
  const image = map.image, width = image?.naturalWidth || image?.width, height = image?.naturalHeight || image?.height
  if (!width || !height || map.isCompressedTexture || map.isDataTexture || map.isVideoTexture) throw new Error('model recolor: atlases require a decoded, readable image')
  let canvas
  if (globalThis.document?.createElement) canvas = globalThis.document.createElement('canvas')
  else if (typeof globalThis.OffscreenCanvas === 'function') canvas = new globalThis.OffscreenCanvas(width, height)
  else throw new Error('model recolor: atlases require a 2D canvas')
  canvas.width = width; canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('model recolor: atlases require a readable 2D canvas')
  let pixels
  try {
    context.drawImage(image, 0, 0)
    pixels = context.getImageData(0, 0, width, height)
  } catch (cause) {
    throw new Error('model recolor: atlas image must allow canvas pixel reads (same origin or CORS enabled)', { cause })
  }
  const data = pixels.data, original = regions.length ? new Uint8ClampedArray(data) : null
  let changed = false
  for (let i = 0; i < data.length; i += 4) {
    const source = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2], target = colors.get(source)
    if (target === undefined) continue
    data[i] = (target >> 16) & 255; data[i + 1] = (target >> 8) & 255; data[i + 2] = target & 255
    changed = true // alpha is preserved, and replacements never cascade into another palette entry
  }
  for (const { rect: [u0, v0, u1, v1], saturation, hue } of regions) {
    const x0 = Math.floor(u0 * width), x1 = Math.ceil(u1 * width), y0 = Math.floor(v0 * height), y1 = Math.ceil(v1 * height)
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * width + x) * 4
      const lightness = (Math.max(original[i], original[i + 1], original[i + 2]) + Math.min(original[i], original[i + 1], original[i + 2])) / 510
      const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation, base = 255 * (lightness - chroma / 2)
      const r = Math.round(base + 255 * chroma * hue[0]), g = Math.round(base + 255 * chroma * hue[1]), b = Math.round(base + 255 * chroma * hue[2])
      if (r !== data[i] || g !== data[i + 1] || b !== data[i + 2]) changed = true
      data[i] = r; data[i + 1] = g; data[i + 2] = b
    }
  }
  if (!changed) return map
  context.putImageData(pixels, 0, 0)
  // Texture.clone/copy shares Source and marks it dirty. Stage the replacement before calling map.clone,
  // so even the original source's update counter stays unchanged (setting result.image is unsafe).
  const local = Object.create(map, { source: { value: new (T.TextureSource ?? T.Source)(canvas) } })
  const result = map.clone.call(local) // retain colorSpace, filters, wrapping, transforms, channel and flipY
  result.needsUpdate = true
  return result
}

// Offline model-material regressions: real Three.js, stubbed loader/fetch/canvas, no renderer or downloads.
// node --test tests/model-materials.test.mjs; set FK_BASE to an installed workspace when needed.
import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { registerHooks } from 'node:module'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
if (process.env.FK_BASE && path.resolve(process.env.FK_BASE) !== ROOT) {
  const dependencyBase = pathToFileURL(path.join(path.resolve(process.env.FK_BASE), 'package.json')).href
  registerHooks({ resolve(specifier, context, next) {
    if (specifier === 'three' || specifier.startsWith('three/')) return next(specifier, { ...context, parentURL: dependencyBase })
    return next(specifier, context)
  } })
}
const THREE = await import('three')
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
const { setThree } = await import('../lib/blocky/core.js')
const { STUDS_PER_M, loadModels, model, modelInfo, hasModel } = await import('../lib/blocky/models.js')
const { recolorModelMaterials } = await import('../lib/blocky/model-materials.js')
const { batchScene } = await import('../lib/blocky/batch.js')
setThree(THREE)

const physical = (overrides = {}) => new THREE.MeshPhysicalMaterial({
  color: '#aabbcc', roughness: 0.23, metalness: 0.61, flatShading: false,
  transparent: true, opacity: 0.67, alphaTest: 0.17, depthWrite: false, side: THREE.DoubleSide,
  emissive: '#123456', emissiveIntensity: 1.4, clearcoat: 0.73, clearcoatRoughness: 0.12,
  transmission: 0.37, thickness: 0.24, ior: 1.4, ...overrides,
})
function mesh(name, material, vertexColors = false) {
  const geometry = new THREE.BoxGeometry(1, 1, 1)
  if (Array.isArray(material)) {
    geometry.clearGroups()
    geometry.addGroup(0, 18, 0); geometry.addGroup(18, 18, 1)
  }
  if (vertexColors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 3).fill(0.5), 3))
  const result = new THREE.Mesh(geometry, material); result.name = name
  return result
}
function group(...objects) { const result = new THREE.Group(); result.add(...objects); return result }
const hex = (material) => material.color.getHexString(THREE.SRGBColorSpace)
const pixels = (map) => Array.from(map.image.pixels)
const lightness = (rgba) => (Math.max(...rgba.slice(0, 3)) + Math.min(...rgba.slice(0, 3))) / 510
const near = (actual, expected, tolerance = 1e-9) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`)
const size = (object) => new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3())
function fakeCanvas() {
  const canvas = { width: 0, height: 0, pixels: null }
  const context = {
    drawImage(image) { canvas.pixels = new Uint8ClampedArray(image.pixels) },
    getImageData() { return { data: new Uint8ClampedArray(canvas.pixels), width: canvas.width, height: canvas.height } },
    putImageData(image) { canvas.pixels = new Uint8ClampedArray(image.data) },
  }
  canvas.getContext = (kind) => { assert.equal(kind, '2d'); return context }
  return canvas
}
function keepGlobal(t, key, value) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, key)
  t.after(() => { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key] })
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
}
function samePBR(actual, expected) {
  assert.equal(actual.type, 'MeshPhysicalMaterial')
  for (const key of ['roughness', 'metalness', 'flatShading', 'transparent', 'opacity', 'alphaTest', 'depthWrite', 'side', 'emissiveIntensity', 'clearcoat', 'clearcoatRoughness', 'transmission', 'thickness', 'ior', 'vertexColors']) assert.equal(actual[key], expected[key], key)
  assert.ok(actual.emissive.equals(expected.emissive))
  for (const key of ['normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'emissiveMap']) assert.equal(actual[key], expected[key], key)
}

test('model material modes and selective per-instance palettes', async (t) => {
  keepGlobal(t, 'FK_MODELS', undefined); keepGlobal(t, 'FK_BATCH', true); keepGlobal(t, '__fkNear', undefined)
  keepGlobal(t, 'document', { createElement: (name) => { assert.equal(name, 'canvas'); return fakeCanvas() } })
  const atlasPixels = [
    170, 187, 204, 255, // paint
    170, 187, 205, 255, // adjacent shade must not match
    17, 34, 51, 255,    // window
    255, 255, 255, 255, // white trim
    170, 187, 204, 128, // same paint, alpha retained
    51, 85, 119, 255,   // target color, used to check non-cascading replacement
  ]
  const atlas = new THREE.Texture({ width: 6, height: 1, pixels: new Uint8ClampedArray(atlasPixels) })
  Object.assign(atlas, { colorSpace: THREE.SRGBColorSpace, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, flipY: false, channel: 1, anisotropy: 4,
    rotation: 0.24, matrixAutoUpdate: false, generateMipmaps: false, premultiplyAlpha: true, unpackAlignment: 1 })
  atlas.repeat.set(2, 3); atlas.offset.set(0.1, 0.2); atlas.center.set(0.4, 0.6); atlas.updateMatrix()
  atlas.userData.label = 'shared palette'
  const detail = new THREE.Texture()
  const paint = physical({ normalMap: detail, roughnessMap: detail, metalnessMap: detail, alphaMap: detail, emissiveMap: detail })
  paint.userData.label = 'paint'
  const windowMaterial = physical({ color: '#112233' }), trim = physical({ color: '#ffffff' })
  const textured = physical({ color: '#ffffff', map: atlas, normalMap: detail }), texturedOther = physical({ color: '#ffffff', map: atlas })
  const legacySource = physical({ map: atlas }), legacyArraySource = [physical(), physical({ color: '#112233' })]
  const preservedSource = physical({ map: atlas, normalMap: detail, roughnessMap: detail, metalnessMap: detail, alphaMap: detail, emissiveMap: detail })
  const preservedArraySource = [physical({ map: atlas }), physical({ color: '#112233' })]
  const legacy = group(mesh('legacy', legacySource)), legacyArray = group(mesh('legacy-array', legacyArraySource, true))
  const preserved = group(mesh('preserved', preservedSource, true)), preservedArray = group(mesh('preserved-array', preservedArraySource))
  const palette = group(mesh('wall-left', paint), mesh('wall-right', paint), mesh('parts', [paint, windowMaterial, trim, textured, paint]), mesh('atlas-a', textured), mesh('atlas-b', texturedOther))
  const gradientPixels = Array.from({ length: 16 }, () => [128, 64, 0, 255]).flat()
  gradientPixels.splice(0, 4, 17, 34, 51, 255); gradientPixels.splice(12, 4, 255, 255, 255, 255)
  for (const [i, rgba] of [[1, [64, 32, 0, 255]], [2, [128, 64, 0, 255]], [5, [192, 96, 0, 128]], [6, [240, 120, 0, 255]]]) gradientPixels.splice(i * 4, 4, ...rgba)
  gradientPixels.splice(28, 4, 255, 223, 191, 255) // a bright highlight tests the upper half of HSL lightness
  const gradientAtlas = new THREE.Texture({ width: 4, height: 4, pixels: new Uint8ClampedArray(gradientPixels) })
  gradientAtlas.colorSpace = THREE.SRGBColorSpace; gradientAtlas.flipY = true
  gradientAtlas.repeat.set(3, 2); gradientAtlas.offset.set(0.4, 0.2)
  const gradientMaterial = physical({ color: '#ffffff', map: gradientAtlas, normalMap: detail }), gradientOther = physical({ color: '#ffffff', map: gradientAtlas })
  const gradient = group(mesh('gradient-a', gradientMaterial), mesh('gradient-copy', gradientMaterial), mesh('gradient-b', gradientOther), mesh('solid', paint))
  const cityRawHeight = 0.833541, citySourceScale = 20 / STUDS_PER_M
  const city = group(mesh('city-house', physical())); city.children[0].geometry.scale(1, cityRawHeight, 1)
  const cityBounds = city.clone(true), road = group(mesh('city-road', physical()))
  const building = group(mesh('building-wall', physical())); building.children[0].geometry.scale(1, 2.4, 1)
  const scenes = { 'materials-legacy': legacy, 'materials-legacy-array': legacyArray, 'materials-preserved': preserved, 'materials-preserved-array': preservedArray, 'materials-palette': palette,
    'materials-gradient': gradient, 'materials-city': city, 'materials-city-bounds': cityBounds, 'materials-city-road': road, 'materials-building': building }
  const index = Object.fromEntries(Object.keys(scenes).map((id) => [id, { file: `/fixtures/${id}.glb`, units: 'studs', ...(id.includes('preserved') || id.endsWith('palette') || id.endsWith('gradient') ? { materialMode: 'preserve' } : {}) }]))
  for (const id of ['materials-city', 'materials-city-bounds', 'materials-city-road', 'materials-building']) delete index[id].units
  Object.assign(index['materials-city'], { sourceScale: citySourceScale, size_m: { x: citySourceScale, y: cityRawHeight * citySourceScale, z: citySourceScale } })
  index['materials-city-bounds'].sourceScale = citySourceScale
  Object.assign(index['materials-city-road'], { sourceScale: citySourceScale, size_m: { x: citySourceScale, y: citySourceScale, z: citySourceScale } })
  Object.assign(index['materials-building'], { sourceScale: 1, size_m: { x: 1, y: 2.4, z: 1 } })
  const requests = []
  keepGlobal(t, 'fetch', async (url) => {
    requests.push(url)
    assert.ok(url === '/kits/index.json' || url === '/fixtures/index.json', `unexpected fetch: ${url}`)
    return { json: async () => url === '/kits/index.json' ? {} : index }
  })
  const loader = t.mock.method(GLTFLoader.prototype, 'loadAsync', async function (url) {
    const id = url.match(/^\/fixtures\/(.+)\.glb$/)?.[1]
    assert.ok(scenes[id], `unexpected model request: ${url}`)
    return { scene: scenes[id] }
  })
  await loadModels(Object.keys(scenes), '/fixtures/')

  await t.test('legacy single and array materials keep the existing matte conversion', () => {
    const material = legacy.children[0].material
    assert.equal(material.type, 'MeshStandardMaterial'); assert.notEqual(material, legacySource)
    assert.equal(hex(material), hex(legacySource)); assert.equal(material.map, atlas)
    assert.equal(material.roughness, 0.82); assert.equal(material.metalness, 0); assert.equal(material.flatShading, true)
    for (const key of ['transparent', 'opacity', 'side']) assert.equal(material[key], legacySource[key], key)
    assert.equal(material.vertexColors, false)
    assert.ok(Array.isArray(legacyArray.children[0].material))
    for (const m of legacyArray.children[0].material) {
      assert.equal(m.type, 'MeshStandardMaterial'); assert.equal(hex(m), 'ffffff')
      assert.equal(m.vertexColors, true); assert.equal(m.roughness, 0.82); assert.equal(m.metalness, 0); assert.equal(m.flatShading, true)
    }
    assert.equal(legacyArraySource[0].type, 'MeshPhysicalMaterial'); assert.equal(legacyArraySource[0].roughness, 0.23)
    assert.equal(legacy.userData.noBatch, undefined); assert.equal(model('materials-legacy').userData.noBatch, undefined)
    for (const scene of Object.values(scenes)) scene.traverse((o) => { if (o.isMesh) { assert.equal(o.castShadow, true); assert.equal(o.receiveShadow, true); assert.equal(o.userData.tex, 'none') } })
  })

  await t.test('preserve metadata retains actual PBR materials, arrays and sharing without recolor', () => {
    assert.equal(preserved.children[0].material, preservedSource)
    assert.equal(preservedArray.children[0].material, preservedArraySource)
    assert.equal(preservedSource.vertexColors, false, 'geometry colors must not overwrite imported material settings')
    samePBR(model('materials-preserved').getObjectByName('preserved').material, preservedSource)
    const instance = model('materials-preserved-array')
    assert.deepEqual(instance.getObjectByName('preserved-array').material, preservedArraySource)
    assert.equal(preserved.userData.noBatch, true); assert.equal(preservedArray.userData.noBatch, true)
    assert.equal(instance.userData.noBatch, true); assert.equal(instance.children[0].userData.noBatch, true)
    assert.equal(model('materials-palette', { recolor: {} }).getObjectByName('wall-left').material, paint)
    assert.equal(modelInfo('materials-preserved').materialMode, 'preserve'); assert.equal(hasModel('materials-preserved'), true)
  })

  await t.test('sourceScale normalizes native author units and retains legacy studs scaling', () => {
    const house = model('materials-city'), tile = model('materials-city-road'), wall = model('materials-building')
    near(house.children[0].scale.x, 20); near(size(house).y, cityRawHeight * 20, 1e-6)
    near(tile.children[0].scale.x, 20); near(size(tile).x, 20); near(size(tile).z, 20)
    near(modelInfo('materials-city-road').size_m.x * STUDS_PER_M, size(tile).x)
    near(model('materials-city', { scale: 1.5 }).children[0].scale.x, 30)
    near(wall.children[0].scale.x, STUDS_PER_M); near(size(wall).y, 2.4 * STUDS_PER_M, 1e-6)
    near(model('materials-legacy').children[0].scale.x, 1)
    near(model('materials-legacy', { scale: 2 }).children[0].scale.x, 2)
    near(model('materials-legacy', { height: 7 }).children[0].scale.x, 7)
  })

  await t.test('height overrides use normalized metadata or normalized raw bounds exactly once', () => {
    const fromMetadata = model('materials-city', { height: 25, scale: 3 })
    near(fromMetadata.children[0].scale.x, 25 / modelInfo('materials-city').size_m.y * citySourceScale)
    near(size(fromMetadata).y, 25, 1e-5)
    const rawHeight = size(cityBounds).y, fromBounds = model('materials-city-bounds', { height: 25 })
    near(fromBounds.children[0].scale.x, 25 / rawHeight); near(size(fromBounds).y, 25)
    near(model('materials-building', { height: 12 }).children[0].scale.x, 12 / 2.4)
    assert.equal(city.scale.x, 1); assert.equal(cityBounds.scale.x, 1)
  })

  await t.test('preserved model roots block batching while legacy background meshes still batch', () => {
    const scene = (id) => { const result = new THREE.Scene(), background = new THREE.Group(); background.userData.backdrop = true; result.add(background); for (let i = 0; i < 41; i++) background.add(model(id)); return result }
    const before = scene('materials-preserved'), original = before.getObjectByName('preserved')
    assert.equal(batchScene(before), 0); assert.equal(before.getObjectByName('preserved'), original)
    assert.equal(original.material, preservedSource)
    assert.equal(batchScene(scene('materials-legacy')), 41, 'negative control must actually reach the batch path')
  })

  await t.test('solid palettes clone changed materials once per source per instance, including arrays', (t) => {
    const cloned = t.mock.method(paint, 'clone', function () { return THREE.Material.prototype.clone.call(this) })
    const first = model('materials-palette', { recolor: { '#AABBCC': '#335577' } })
    const material = first.getObjectByName('wall-left').material, parts = first.getObjectByName('parts').material
    assert.notEqual(material, paint); assert.equal(hex(material), '335577'); samePBR(material, paint)
    assert.equal(first.getObjectByName('wall-right').material, material)
    assert.equal(parts[0], material); assert.equal(parts[4], material); assert.equal(cloned.mock.callCount(), 1)
    assert.equal(parts[1], windowMaterial); assert.equal(parts[2], trim)
    assert.deepEqual(material.userData, { label: 'paint' }); assert.deepEqual(paint.userData, { label: 'paint' })
    const second = model('materials-palette', { recolor: { '#abc': '#884422' } })
    assert.equal(cloned.mock.callCount(), 2); assert.notEqual(second.getObjectByName('wall-left').material, material)
    assert.equal(hex(second.getObjectByName('wall-left').material), '884422'); assert.equal(hex(material), '335577')
    assert.equal(hex(paint), 'aabbcc'); assert.equal(model('materials-palette').getObjectByName('wall-left').material, paint)
    assert.deepEqual(Object.keys(first.children[0].userData), ['noBatch'])
  })

  await t.test('atlas pixels use private texture sources and retain texture/PBR settings', (t) => {
    const cloned = t.mock.method(atlas, 'clone', function () { return THREE.Texture.prototype.clone.call(this) })
    const image = atlas.image, source = atlas.source, version = atlas.version, sourceVersion = source.version
    const first = model('materials-palette', { recolor: { '#aabbcc': '#335577', '#335577': '#000000' } })
    const material = first.getObjectByName('atlas-a').material, map = material.map
    assert.notEqual(material, textured); samePBR(material, textured); assert.equal(hex(material), 'ffffff')
    assert.notEqual(map, atlas); assert.notEqual(map.source, source); assert.notEqual(map.image, image)
    assert.equal(first.getObjectByName('atlas-b').material.map, map)
    assert.equal(first.getObjectByName('parts').material[3], material); assert.equal(cloned.mock.callCount(), 1)
    for (const key of ['colorSpace', 'minFilter', 'magFilter', 'wrapS', 'wrapT', 'flipY', 'channel', 'anisotropy', 'rotation', 'matrixAutoUpdate', 'generateMipmaps', 'premultiplyAlpha', 'unpackAlignment', 'mapping']) assert.equal(map[key], atlas[key], key)
    for (const key of ['repeat', 'offset', 'center', 'matrix']) { assert.notEqual(map[key], atlas[key]); assert.deepEqual(map[key].toArray(), atlas[key].toArray(), key) }
    assert.deepEqual(pixels(map), [51, 85, 119, 255, 170, 187, 205, 255, 17, 34, 51, 255, 255, 255, 255, 255, 51, 85, 119, 128, 0, 0, 0, 255])
    assert.equal(atlas.image, image); assert.equal(atlas.source, source); assert.deepEqual(pixels(atlas), atlasPixels)
    assert.equal(atlas.version, version); assert.equal(source.version, sourceVersion, 'cloning must not mark the shared source dirty')
    assert.equal(textured.map, atlas); assert.equal(texturedOther.map, atlas); assert.deepEqual(map.userData, { label: 'shared palette' })
    const second = model('materials-palette', { recolor: { '#aabbcc': '#884422' } }).getObjectByName('atlas-a').material.map
    assert.equal(cloned.mock.callCount(), 2); assert.notEqual(second, map); assert.notEqual(second.source, map.source); assert.notEqual(second.image, map.image)
    assert.deepEqual(pixels(second).slice(0, 4), [136, 68, 34, 255]); assert.deepEqual(pixels(map).slice(0, 4), [51, 85, 119, 255])
    second.image.pixels[0] = 1
    assert.equal(map.image.pixels[0], 51); assert.deepEqual(pixels(atlas), atlasPixels)
    assert.equal(atlas.version, version); assert.equal(source.version, sourceVersion)
  })

  await t.test('only explicitly mapped swatches affect trim/windows, and white never tints the whole atlas', () => {
    const first = model('materials-palette', { recolor: { '#ffffff': '#ddccbb' } }), parts = first.getObjectByName('parts').material
    assert.equal(parts[0], paint); assert.equal(parts[1], windowMaterial); assert.notEqual(parts[2], trim); assert.equal(hex(parts[2]), 'ddccbb')
    const material = first.getObjectByName('atlas-a').material
    assert.equal(hex(material), 'ffffff', 'atlas multiplier stays white even when the trim swatch is replaced')
    const expected = [...atlasPixels]; expected.splice(12, 3, 221, 204, 187)
    assert.deepEqual(pixels(material.map), expected)
    const explicit = model('materials-palette', { recolor: { '#112233': '#000000' } })
    assert.equal(hex(explicit.getObjectByName('parts').material[1]), '000000')
    assert.deepEqual(pixels(explicit.getObjectByName('atlas-a').material.map).slice(8, 12), [0, 0, 0, 255])
    assert.equal(hex(windowMaterial), '112233'); assert.equal(hex(trim), 'ffffff'); assert.deepEqual(pixels(atlas), atlasPixels)
  })

  await t.test('vertex-color multipliers stay shared instead of tinting every vertex swatch', () => {
    const instance = model('materials-legacy-array', { recolor: { '#fff': '#000' } })
    const materials = instance.getObjectByName('legacy-array').material
    materials.forEach((material, i) => {
      assert.equal(material, legacyArray.children[0].material[i])
      assert.equal(hex(material), 'ffffff'); assert.equal(material.vertexColors, true)
    })
  })

  await t.test('explicit atlas regions preserve gradients and alpha within top-left image bounds', (t) => {
    const mapClones = t.mock.method(gradientAtlas, 'clone', function () { return THREE.Texture.prototype.clone.call(this) })
    const materialClones = t.mock.method(gradientMaterial, 'clone', function () { return THREE.Material.prototype.clone.call(this) })
    const image = gradientAtlas.image, source = gradientAtlas.source, sourceVersion = source.version, version = gradientAtlas.version
    const rect = Object.freeze([0.25, 0, 0.75, 0.5])
    const recolor = Object.freeze({ regions: Object.freeze([Object.freeze({ rect, color: '#0000ff' })]) })
    const first = model('materials-gradient', { recolor }), material = first.getObjectByName('gradient-a').material, map = material.map
    const result = pixels(map), selected = new Set([1, 2, 5, 6])
    for (let i = 0; i < 16; i++) {
      const rgba = result.slice(i * 4, i * 4 + 4), original = gradientPixels.slice(i * 4, i * 4 + 4)
      if (selected.has(i)) {
        assert.deepEqual(rgba, [0, 0, original[0], original[3]])
        near(lightness(rgba), lightness(original))
      } else assert.deepEqual(rgba, original, `pixel ${i} outside the rectangle`)
    }
    assert.deepEqual([1, 2, 5, 6].map((i) => result[i * 4 + 2]), [64, 128, 192, 240], 'the gradient must not collapse to a flat target color')
    assert.equal(first.getObjectByName('gradient-copy').material, material)
    assert.equal(first.getObjectByName('gradient-b').material.map, map)
    assert.equal(first.getObjectByName('solid').material, paint)
    assert.equal(materialClones.mock.callCount(), 1); assert.equal(mapClones.mock.callCount(), 1)
    samePBR(material, gradientMaterial); assert.equal(hex(material), 'ffffff')
    assert.equal(map.flipY, true); assert.equal(map.colorSpace, gradientAtlas.colorSpace)
    assert.deepEqual(map.repeat.toArray(), gradientAtlas.repeat.toArray()); assert.deepEqual(map.offset.toArray(), gradientAtlas.offset.toArray())
    assert.notEqual(map.source, source); assert.notEqual(map.image, image)
    const second = model('materials-gradient', { recolor: { regions: [{ rect, color: '#00ff00' }] } }).getObjectByName('gradient-a').material.map
    assert.equal(materialClones.mock.callCount(), 2); assert.equal(mapClones.mock.callCount(), 2)
    assert.notEqual(second.source, map.source); assert.notEqual(second.image, map.image)
    assert.deepEqual(pixels(second).slice(4, 8), [0, 64, 0, 255]); assert.deepEqual(pixels(map).slice(4, 8), [0, 0, 64, 255])
    second.image.pixels[5] = 1
    assert.deepEqual(pixels(map), result); assert.deepEqual(pixels(gradientAtlas), gradientPixels)
    assert.equal(gradientAtlas.image, image); assert.equal(gradientAtlas.source, source)
    assert.equal(gradientAtlas.version, version); assert.equal(source.version, sourceVersion)
    assert.equal(gradientMaterial.map, gradientAtlas); assert.equal(gradientOther.map, gradientAtlas)
  })

  await t.test('structured colors retain the hex-map API and regions override from original pixels', () => {
    const simple = model('materials-palette', { recolor: { '#aabbcc': '#335577' } })
    const structured = model('materials-palette', { recolor: { colors: { '#aabbcc': '#335577' }, regions: [] } })
    assert.equal(hex(structured.getObjectByName('wall-left').material), hex(simple.getObjectByName('wall-left').material))
    assert.deepEqual(pixels(structured.getObjectByName('atlas-a').material.map), pixels(simple.getObjectByName('atlas-a').material.map))
    const mixed = model('materials-gradient', { recolor: {
      colors: { '#aabbcc': '#335577', '#804000': '#ffffff' },
      regions: [{ rect: [0.25, 0, 0.75, 0.5], color: '#0000ff' }],
    } })
    const result = pixels(mixed.getObjectByName('gradient-a').material.map)
    assert.equal(hex(mixed.getObjectByName('solid').material), '335577')
    assert.deepEqual(result.slice(8, 12), [0, 0, 128, 255], 'region lightness comes from the original pixel, not its white color replacement')
    assert.deepEqual(result.slice(16, 20), [255, 255, 255, 255], 'exact colors still apply outside regions')
    const overlap = model('materials-gradient', { recolor: { regions: [
      { rect: [0.25, 0, 0.75, 0.5], color: '#0000ff' },
      { rect: [0.5, 0, 1, 0.25], color: '#00ff00' },
    ] } })
    const overlapping = pixels(overlap.getObjectByName('gradient-a').material.map)
    assert.deepEqual(overlapping.slice(4, 8), [0, 0, 64, 255])
    assert.deepEqual(overlapping.slice(8, 12), [0, 128, 0, 255], 'later regions win overlaps')
    assert.deepEqual(overlapping.slice(24, 28), [0, 0, 240, 255])
    assert.deepEqual(pixels(gradientAtlas), gradientPixels); assert.equal(hex(paint), 'aabbcc')
  })

  await t.test('region edge coordinates cover floor/ceil pixel bounds, including zero and one', () => {
    const narrow = model('materials-gradient', { recolor: { regions: [{ rect: [0.49, 0, 0.51, 0.25], color: '#0000ff' }] } })
    const result = pixels(narrow.getObjectByName('gradient-a').material.map)
    for (let i = 0; i < 16; i++) {
      const expected = i === 1 || i === 2 ? [0, 0, gradientPixels[i * 4], gradientPixels[i * 4 + 3]] : gradientPixels.slice(i * 4, i * 4 + 4)
      assert.deepEqual(result.slice(i * 4, i * 4 + 4), expected)
    }
    const full = model('materials-gradient', { recolor: { regions: [{ rect: [0, 0, 1, 1], color: '#0000ff' }] } })
    const all = pixels(full.getObjectByName('gradient-a').material.map)
    assert.deepEqual(all.slice(0, 4), [0, 0, 68, 255]); assert.deepEqual(all.slice(-4), [0, 0, 128, 255])
    const gray = model('materials-gradient', { recolor: { regions: [{ rect: [0.25, 0, 0.75, 0.5], color: '#808080' }] } })
    assert.deepEqual(pixels(gray.getObjectByName('gradient-a').material.map).slice(4, 8), [32, 32, 32, 255], 'achromatic targets retain the source lightness gradient')
    const highlight = model('materials-gradient', { recolor: { regions: [{ rect: [0.75, 0.25, 1, 0.5], color: '#0000ff' }] } })
    assert.deepEqual(pixels(highlight.getObjectByName('gradient-a').material.map).slice(28, 32), [191, 191, 255, 255], 'highlights retain their high lightness')
    const muted = model('materials-gradient', { recolor: { regions: [{ rect: [0.25, 0, 0.5, 0.25], color: '#6699cc' }] } })
    assert.deepEqual(pixels(muted.getObjectByName('gradient-a').material.map).slice(4, 8), [16, 32, 48, 255], 'target saturation is retained instead of forcing a saturated hue')
  })

  await t.test('invalid regions fail before canvas reads and cannot change shared sources', (t) => {
    keepGlobal(t, 'document', { createElement() { assert.fail('invalid regions must be validated before reading an atlas') } })
    for (const rect of [[-0.1, 0, 1, 1], [0, 0, 1.1, 1], [0, -0.1, 1, 1], [0, 0, 1, 1.1], [0.5, 0, 0.25, 1], [0, 0.5, 1, 0.25], [0, 0, 0, 1], [0, 0, 1, 0]]) {
      assert.throws(() => model('materials-gradient', { recolor: { regions: [{ rect, color: '#0000ff' }] } }), RangeError)
    }
    for (const rect of [undefined, null, [0, 0, 1], [0, 0, 1, 1, 1], [0, 0, NaN, 1], [0, 0, Infinity, 1], [0, 0, '1', 1], [0, , 1, 1]]) {
      assert.throws(() => model('materials-gradient', { recolor: { regions: [{ rect, color: '#0000ff' }] } }), /four finite normalized image coordinates/)
    }
    assert.throws(() => model('materials-gradient', { recolor: { regions: [null] } }), /region rect/)
    assert.throws(() => model('materials-gradient', { recolor: { regions: {} } }), /regions must be an array/)
    assert.throws(() => model('materials-gradient', { recolor: { colors: null } }), /colors must be a hex-map/)
    assert.throws(() => model('materials-gradient', { recolor: { regions: [{ rect: [0, 0, 1, 1], color: 'blue' }] } }), /source and target colors/)
    assert.throws(() => model('materials-gradient', { recolor: { '#fff': '#000', regions: [] } }), /put hex swatches inside colors/)
    assert.deepEqual(pixels(gradientAtlas), gradientPixels); assert.equal(gradientMaterial.map, gradientAtlas)
  })

  await t.test('a cloned recolored instance can recolor again without inherited ownership state', () => {
    const first = model('materials-palette', { recolor: { '#aabbcc': '#335577' } }), copy = first.clone(true)
    recolorModelMaterials(copy, { '#335577': '#884422' })
    const material = copy.getObjectByName('wall-left').material
    assert.equal(hex(material), '884422'); assert.equal(copy.getObjectByName('wall-right').material, material)
    assert.equal(hex(first.getObjectByName('wall-left').material), '335577')
    assert.notEqual(copy.getObjectByName('atlas-a').material.map.source, first.getObjectByName('atlas-a').material.map.source)
    assert.deepEqual(pixels(first.getObjectByName('atlas-a').material.map).slice(0, 4), [51, 85, 119, 255])
    assert.deepEqual(material.userData, { label: 'paint' }); assert.deepEqual(Object.keys(copy.children[0].userData), ['noBatch'])
  })

  await t.test('absent, identity and unmatched palettes keep shared materials and textures', (t) => {
    const cloned = t.mock.method(atlas, 'clone', function () { return THREE.Texture.prototype.clone.call(this) })
    for (const recolor of [undefined, {}, { '#aabbcc': '#aabbcc' }, { '#010203': '#040506' }, { colors: {}, regions: [] }, { colors: { '#aabbcc': '#aabbcc' } }, { regions: [] }]) {
      const result = model('materials-palette', { recolor })
      assert.equal(result.getObjectByName('wall-left').material, paint)
      assert.deepEqual(result.getObjectByName('parts').material, palette.getObjectByName('parts').material)
      assert.equal(result.getObjectByName('atlas-a').material, textured); assert.equal(result.getObjectByName('atlas-a').material.map, atlas)
    }
    assert.equal(cloned.mock.callCount(), 0)
    assert.throws(() => model('materials-palette', { recolor: { '#aabbcc': 'red' } }), /source and target colors/)
    assert.throws(() => model('materials-palette', { recolor: [] }), /expected a/)
  })

  await t.test('unreadable atlas failures leave the cached source unchanged', (t) => {
    const pixelsBefore = pixels(atlas)
    keepGlobal(t, 'document', { createElement: () => ({ getContext: () => ({ drawImage() { throw new Error('tainted') } }) }) })
    assert.throws(() => model('materials-palette', { recolor: { '#aabbcc': '#335577' } }), /same origin or CORS/)
    assert.deepEqual(pixels(atlas), pixelsBefore); assert.equal(textured.map, atlas); assert.equal(hex(paint), 'aabbcc')
  })

  await loadModels(Object.keys(scenes), '/fixtures/')
  assert.equal(loader.mock.callCount(), Object.keys(scenes).length, 'already cached models are not loaded again')
  assert.deepEqual(requests, ['/kits/index.json', '/fixtures/index.json'])
})

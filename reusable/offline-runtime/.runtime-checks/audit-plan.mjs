// Read-only asset completeness audit; never edits a generated scene or fabricates assets.
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const read = file => {
  const bytes = fs.readFileSync(file)
  return bytes[0] === 255 && bytes[1] === 254 ? bytes.subarray(2).toString('utf16le') : bytes.toString('utf8').replace(/^\uFEFF/, '')
}
const source = read(path.join(ROOT, 'scenes/story.js'))
const match = source.match(/export default director\((\{.*\})\)\s*$/s)
if (!match) throw new Error('Unexpected generated plan format.')
const plan = JSON.parse(match[1])
const kits = JSON.parse(read(path.join(ROOT, 'kits/index.json')))
const models = JSON.parse(read(path.join(ROOT, 'models/index.json')))
const errors = [], checkedFiles = new Set()
const checkFile = file => {
  if (checkedFiles.has(file)) return
  checkedFiles.add(file)
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { errors.push(`Missing local file: ${path.relative(ROOT, file)}`); return }
  if (!/\.gltf$/i.test(file)) return
  const gltf = JSON.parse(read(file))
  for (const entry of [...(gltf.buffers ?? []), ...(gltf.images ?? [])]) {
    if (!entry.uri || entry.uri.startsWith('data:')) continue
    if (/^[a-z]+:/i.test(entry.uri) || entry.uri.startsWith('//')) { errors.push(`Nonlocal glTF resource: ${entry.uri}`); continue }
    checkFile(path.resolve(path.dirname(file), decodeURIComponent(entry.uri)))
  }
}
const ids = [...new Set([...(plan.roomModels ?? []), ...(plan.thingModels ?? [])])]
for (const id of ids) {
  const entry = kits[id] ?? models[id]
  if (!entry) { errors.push(`Unresolved model: ${id}`); continue }
  const file = typeof entry === 'string' ? entry : entry.file ?? entry.path ?? `/models/${id}.glb`
  if (/^[a-z]+:/i.test(file) || file.startsWith('//')) { errors.push(`Nonlocal model path: ${id}`); continue }
  checkFile(path.join(ROOT, file.replace(/^[/\\]+/, '')))
}
for (const name of plan.custom ?? []) checkFile(path.join(ROOT, 'custom', `${name}.js`))
if (/https?:\/\//i.test(match[1])) errors.push('Nonlocal URL in generated plan.')
const logFile = path.join(ROOT, 'out/planner.log')
if (fs.existsSync(logFile) && /\bNEED:/.test(read(logFile))) errors.push('Planner emitted unresolved NEED diagnostics.')
const report = { root: ROOT, passed: errors.length === 0, indexedModels: ids.length, checkedFiles: checkedFiles.size, custom: plan.custom, errors, scope: 'local model files plus glTF external buffers/images; custom procedural implementation and visual/motion checks are separate', plannerExitOverride: false }
console.log(JSON.stringify(report, null, 2))
if (errors.length) process.exitCode = 1

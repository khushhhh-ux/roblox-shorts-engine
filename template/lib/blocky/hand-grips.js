import { T } from './core.js'

/** Attach a prop's explicit local grip point to the real hand, retaining its local scale and grip rotation.
 * The prop follows later pose smoothing/collision corrections through native parenting.
 * point is in the prop's own coordinates, before its scale/rotation; rotation is optional radians.
 * The selected side remains fixed until explicitly reattached. Use parent.attach(prop) to put it down.
 */
export function attachToGrip(character, prop, { side = 'R', point = [0, 0, 0], rotation } = {}) {
  const socket = character?.grips?.[side]
  if (!socket || !['L', 'R'].includes(side)) throw new Error('attachToGrip: character must provide the requested L/R hand socket')
  if (!prop?.isObject3D || prop === socket || prop === character.root) throw new TypeError('attachToGrip: expected a separate prop Object3D')
  if (!prop.matrixAutoUpdate || !prop.matrixWorldAutoUpdate) throw new TypeError('attachToGrip: prop must use automatic local and world transforms')
  if (!Array.isArray(point) || point.length !== 3 || !point.every(Number.isFinite)) throw new TypeError('attachToGrip: point must contain three finite local coordinates')
  if (rotation !== undefined && (!Array.isArray(rotation) || rotation.length !== 3 || !rotation.every(Number.isFinite))) throw new TypeError('attachToGrip: rotation must contain three finite radians')
  for (let parent = socket; parent; parent = parent.parent) if (parent === prop) throw new Error('attachToGrip: prop cannot be an ancestor of the hand')
  if (rotation) prop.rotation.set(...rotation)
  const offset = new T.Vector3(...point).multiply(prop.scale).applyQuaternion(prop.quaternion)
  socket.add(prop)
  prop.position.copy(offset).negate()
  prop.userData.carried = true
  return prop
}

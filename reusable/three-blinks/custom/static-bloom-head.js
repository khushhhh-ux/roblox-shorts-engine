// A head study made from the creature's own geometry and articulation.
import creature from './static-bloom.js';

export default {
  kind: 'thing',
  build(options) { return creature.build({ ...options, detail: 'head' }); },
  update(object, options) { return creature.update?.(object, { ...options, detail: 'head' }); },
};

// Genuine cart variant: same native Milo factory/identity; no founder, signs or leaves.
import stage from './stone-stage.js';
export default {
  kind: 'thing',
  build(options) { return stage.build({ ...options, variant: 'delivery' }); },
  update(group, options) { return stage.update(group, options); },
};

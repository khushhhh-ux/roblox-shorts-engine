// A supported screen component grades the engine's already-rendered picture.
// It does not generate or replace scene imagery. List only during the memory.
export default {
  kind: 'screen',
  draw(ctx, { W, H }) {
    ctx.save()
    try {
      // A neutral source contributes zero saturation while retaining the
      // existing destination luminance. Captions are drawn afterward.
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'saturation'
      ctx.fillStyle = '#808080'
      ctx.fillRect(0, 0, W, H)
    } finally { ctx.restore() }
  }
}

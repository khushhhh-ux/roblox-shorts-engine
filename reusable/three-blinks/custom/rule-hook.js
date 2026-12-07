// A brief opening caption. The underlying inhabited town remains visible.
export default {
  kind: 'screen',
  draw(ctx, { W, H, t }) {
    if (t > 2.8) return;
    const font = Math.round(W * 0.074);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `900 ${font}px Montserrat,Arial,sans-serif`;
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(5, W * 0.013);
    ctx.strokeStyle = '#070c1a';
    const lines = [['LIGHTS BLINK', '#ffffff'], ['THREE TIMES', '#ffd568']];
    lines.forEach(([line, color], i) => {
      const y = H * (0.115 + i * 0.048);
      ctx.strokeText(line, W / 2, y); ctx.fillStyle = color; ctx.fillText(line, W / 2, y);
    });
  },
};

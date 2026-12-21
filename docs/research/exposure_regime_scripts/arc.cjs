const sharp = require('sharp');
const [,, file, cx, cy, r0, r1, step] = process.argv;
(async () => {
  const { data, info } = await sharp(file).greyscale().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const px = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const g = (a, b) => data[b * W + a];
    return (1-fx)*(1-fy)*g(xi,yi)+fx*(1-fy)*g(xi+1,yi)+(1-fx)*fy*g(xi,yi+1)+fx*fy*g(xi+1,yi+1); };
  for (let r = +r0; r <= +r1; r += +step) {
    const row = [];
    for (let a = 0; a < 360; a += 3) {
      const t = a * Math.PI / 180;
      row.push(Math.round(px(+cx + r * Math.cos(t), +cy + r * Math.sin(t))));
    }
    console.log('r=' + r, row.join(' '));
  }
})();

const sharp = require('sharp');
const [,, file, cx, cy, mode, a, b, c, d, s] = process.argv;
(async () => {
  const { data, info } = await sharp(file).greyscale().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const px = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const g = (p, q) => data[q * W + p];
    return (1-fx)*(1-fy)*g(xi,yi)+fx*(1-fy)*g(xi+1,yi)+(1-fx)*fy*g(xi,yi+1)+fx*fy*g(xi+1,yi+1); };
  const out = [];
  if (mode === 'radial') { // angle a, r from b to c step d
    const t = +a * Math.PI / 180;
    for (let r = +b; r <= +c; r += +d) out.push(r + ':' + Math.round(px(+cx + r*Math.cos(t), +cy + r*Math.sin(t))));
  } else { // tangential: radius a, angle b..c step d
    for (let an = +b; an <= +c; an += +d) { const t = an*Math.PI/180; out.push(an.toFixed(1)+'('+(+a*t).toFixed(0)+'):'+Math.round(px(+cx + +a*Math.cos(t), +cy + +a*Math.sin(t)))); }
  }
  console.log(out.join(' '));
})();

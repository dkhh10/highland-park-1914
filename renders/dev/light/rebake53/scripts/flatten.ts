import sharp from "sharp";
const R = process.argv[2];
const lin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const a = await sharp(`${R}/assets/tex/mat.env.wood_plank.albedo.webp`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const o = await sharp(`${R}/assets/tex/mat.env.wood_plank.orm.webp`).removeAlpha().resize(a.info.width, a.info.height).raw().toBuffer({ resolveWithObject: true });
const s = [0, 0, 0]; const n = a.info.width * a.info.height; let y = 0;
for (let i = 0; i < n; i++) { const w = 0.5 * (o.data[3 * i] / 255) + 0.5; for (let c = 0; c < 3; c++) s[c] += lin(a.data[3 * i + c]) * w; y += 0.2126 * lin(a.data[3 * i]) + 0.7152 * lin(a.data[3 * i + 1]) + 0.0722 * lin(a.data[3 * i + 2]); }
console.log(JSON.stringify({ size: [a.info.width, a.info.height], flatten: s.map((v) => +(v / n).toFixed(5)), albedoMeanY: +(y / n).toFixed(5) }));

import sharp from "sharp";
// node lmdiff.mjs a.webp b.webp X0 X1 Y0 Y1 (ft) with atlas X_ft 252-756, Y_ft 10-906; row 0 = ? (try both)
const [a,b,x0,x1,y0,y1]=process.argv.slice(2);
const A=await sharp(a).ensureAlpha().raw().toBuffer({resolveWithObject:true}), B=await sharp(b).ensureAlpha().raw().toBuffer();
const {width:W,height:H}=A.info; const s=504/W;
for (const flip of [false,true]){
 const m=[0,0,0,0], d=[0,0,0,0]; let n=0;
 for(let Y=+y0;Y<+y1;Y+=s)for(let X=+x0;X<+x1;X+=s){const x=Math.floor((X-252)/s); let y=Math.floor((Y-10)/s); if(flip) y=H-1-y; const i=(y*W+x)*4; n++; for(let c=0;c<4;c++){m[c]+=A.data[i+c]; d[c]+=B[i+c]-A.data[i+c];}}
 console.log(a.split('/').pop(), W+'x'+H, 'flip',flip,'mean main',m.map(v=>(v/n).toFixed(1)).join(','),'mean delta',d.map(v=>(v/n).toFixed(2)).join(','));
}

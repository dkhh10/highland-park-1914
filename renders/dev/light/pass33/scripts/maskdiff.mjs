import sharp from "sharp";
const [a,b]=process.argv.slice(2);
const A=await sharp(a).raw().toBuffer({resolveWithObject:true}), B=await sharp(b).raw().toBuffer();
const {width:W,height:H,channels:C}=A.info; let x0=W,x1=0,y0=H,y1=0; const ch=[0,0,0]; let n=0;
for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(let c=0;c<C;c++){const i=(y*W+x)*C+c; if(Math.abs(A.data[i]-B[i])>8){ch[c]++;n++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}
console.log('values >8', n, 'per channel', ch, 'bbox px', x0,x1,y0,y1, 'of', W,H);

import sharp from "sharp";
const [a,b,out]=process.argv.slice(2);
const A=await sharp(a).removeAlpha().raw().toBuffer({resolveWithObject:true}), B=await sharp(b).removeAlpha().raw().toBuffer();
const {width:W,height:H}=A.info; const o=Buffer.alloc(W*H*3);
for(let i=0;i<W*H;i++){const la=(A.data[3*i]+A.data[3*i+1]+A.data[3*i+2])/3, lb=(B[3*i]+B[3*i+1]+B[3*i+2])/3; const d=lb-la; o[3*i]=Math.min(255,Math.max(0,128+d*8)); o[3*i+1]=Math.min(255,Math.max(0,128+d*8)); o[3*i+2]=Math.min(255,Math.max(0,128+d*8));}
await sharp(o,{raw:{width:W,height:H,channels:3}}).png().toFile(out);

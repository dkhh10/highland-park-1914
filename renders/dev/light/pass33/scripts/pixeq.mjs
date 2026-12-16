import sharp from "sharp";
const [a,b]=process.argv.slice(2);
const A=await sharp(a).raw().toBuffer({resolveWithObject:true}), B=await sharp(b).raw().toBuffer({resolveWithObject:true});
let n=0,mx=0; for(let i=0;i<A.data.length;i++){const d=Math.abs(A.data[i]-B.data[i]); if(d){n++; if(d>mx)mx=d;}}
console.log(a.split('/').pop(), A.info.width+'x'+A.info.height+'x'+A.info.channels, B.info.width+'x'+B.info.height+'x'+B.info.channels, 'diff values', n, 'max', mx);

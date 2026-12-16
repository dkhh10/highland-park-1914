import sharp from "sharp";
const [a,b]=process.argv.slice(2);
const A=await sharp(a).raw().toBuffer({resolveWithObject:true}), B=await sharp(b).raw().toBuffer();
const {width:W,height:H,channels:C}=A.info; const cnt={};
for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(let c=0;c<C;c++){const i=(y*W+x)*C+c; const d=Math.abs(A.data[i]-B[i]); if(d>0){const k=`c${c} gt${d>8?8:d>2?2:0} by${Math.floor(y/256)}`; cnt[k]=(cnt[k]||0)+1;}}
console.log(JSON.stringify(cnt));

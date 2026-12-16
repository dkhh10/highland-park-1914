import sharp from "sharp";
const [x,y,w,h,...files]=process.argv.slice(2);
for(const f of files){const {data,info}=await sharp(f).removeAlpha().raw().toBuffer({resolveWithObject:true});
 const X0=Math.floor(x*info.width),Y0=Math.floor(y*info.height),X1=X0+Math.floor(w*info.width),Y1=Y0+Math.floor(h*info.height); let s=0,s2=0,n=0;
 for(let j=Y0;j<Y1;j++)for(let i=X0;i<X1;i++){const k=(j*info.width+i)*3; const l=(0.2126*data[k]+0.7152*data[k+1]+0.0722*data[k+2])/255; s+=l;s2+=l*l;n++;}
 const m=s/n; console.log(f.split('/').slice(-4).join('/'),'mean',m.toFixed(4),'std',Math.sqrt(s2/n-m*m).toFixed(4),'cv',(Math.sqrt(s2/n-m*m)/m).toFixed(3));}

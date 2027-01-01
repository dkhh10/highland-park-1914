import fs from "fs"
const D="/Users/dk/Projects/First Ford Factory 3D/build/clips/";
const T=JSON.parse(fs.readFileSync(D+"story_7d9537a1/story.sound.json"));
const f=T.filter(q=>q.told?.scene==="floor"&&q.told.s>=1.0); 
const J=+process.argv[2]; const i0=T.findIndex(q=>q.told?.scene==="floor"&&q.told.s>=J), t0=T[i0].t; console.log("jolt",t0,T[i0].told, T.length, T[1].t);
const L=10/9; let k=1, n=0;
for(const q of T){ if(q.t<t0||!q.out)continue; q.out.sounds=q.out.sounds.filter(s=>s.shot!=="link"&&s.shot!=="linkdrop");
  const g=t0+k*L; if(q.t>=g-1/120){ const s={delay:0,shot:"link",level:92,x:245,y:0.8,z:-118,who:0.1,soft:false}; q.out.sounds.push(s); if(q.t>=g+1/120){k++;n++} } }
fs.mkdirSync(D+"stage-music/grid",{recursive:true}); fs.writeFileSync(D+"stage-music/grid/grid.sound.json",JSON.stringify(T)); console.log("links",n);

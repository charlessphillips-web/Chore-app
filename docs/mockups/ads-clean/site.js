const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const out=process.argv[2];fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out);
const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
await p.goto('http://localhost:8765/');await p.waitForTimeout(1500);
const st=await p.evaluate(()=>{const s=document.getElementById('street');return {top:s.offsetTop,h:s.offsetHeight,vh:innerHeight};});
const end=st.top+st.h-st.vh; const N=330;
for(let i=0;i<N;i++){const k=i/(N-1);const e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;
 await p.evaluate(y=>window.scrollTo(0,y),Math.round(e*end));await p.waitForTimeout(90);
 await p.screenshot({path:out+'/'+String(i).padStart(4,'0')+'.jpg',quality:88});}
await b.close();})();

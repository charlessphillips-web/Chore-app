// usage: node rec.js <page.html or url> <seconds> <outdir>
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
(async()=>{const [src,T,out]=process.argv.slice(2);fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:540,height:960},deviceScaleFactor:2});
await p.goto(src.startsWith('http')?src:'file://'+path.resolve(src));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);await p.evaluate(()=>Promise.all([...Array(330).keys()].map(i=>new Promise(r=>{const m=new Image();m.onload=m.onerror=r;m.src=location.href.includes("laptop")?"site/"+String(i).padStart(4,"0")+".jpg":"A.png";}))));
const fps=30;for(let i=0;i<fps*+T;i++){await p.evaluate(async t=>{render(t);const m=document.getElementById("im");if(m&&!m.complete)await new Promise(r=>m.onload=r);},i/fps);
await p.screenshot({path:path.join(out,String(i).padStart(4,'0')+'.png'),clip:{x:0,y:0,width:540,height:960}});}
await b.close();})();

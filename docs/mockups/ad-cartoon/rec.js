const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
(async()=>{const d=__dirname;const out=path.join(d,'frames');fs.mkdirSync(out,{recursive:true});
const b=await chromium.launch();const p=await b.newPage({viewport:{width:540,height:960},deviceScaleFactor:2});
await p.goto('file://'+path.join(d,'ad.html'));await p.evaluate(()=>document.fonts.ready);
const fps=30,T=18.5;for(let i=0;i<fps*T;i++){await p.evaluate(t=>render(t),i/fps);
await p.screenshot({path:path.join(out,String(i).padStart(4,'0')+'.png'),clip:{x:0,y:0,width:540,height:960}});}
await b.close();})();

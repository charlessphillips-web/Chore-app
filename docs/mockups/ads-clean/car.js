const {chromium}=require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:540,height:675},deviceScaleFactor:2});
await p.goto('file://'+path.resolve('carousel.html'));await p.evaluate(()=>document.fonts.ready);
const els=await p.$$('.sl');for(let i=0;i<els.length;i++)await els[i].screenshot({path:`car_${i+1}.png`});await b.close();})();

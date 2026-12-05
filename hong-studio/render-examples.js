const {chromium}=require('playwright');const fs=require('fs');
const F='/tmp/claude-0/fonts/node_modules/@fontsource/';
const css=`
@font-face{font-family:'Instrument Serif';font-style:normal;src:url(file://${F}instrument-serif/files/instrument-serif-latin-400-normal.woff2)}
@font-face{font-family:'Instrument Serif';font-style:italic;src:url(file://${F}instrument-serif/files/instrument-serif-latin-400-italic.woff2)}
@font-face{font-family:Lato;font-weight:300;src:url(file://${F}lato/files/lato-latin-300-normal.woff2)}
@font-face{font-family:Lato;font-weight:400;src:url(file://${F}lato/files/lato-latin-400-normal.woff2)}
@font-face{font-family:Belleza;src:url(file://${F}belleza/files/belleza-latin-400-normal.woff2)}
@font-face{font-family:'Playfair Display';font-style:italic;src:url(file://${F}playfair-display/files/playfair-display-latin-400-italic.woff2)}
@font-face{font-family:Jost;font-weight:500;src:url(file://${F}jost/files/jost-latin-500-normal.woff2)}
@font-face{font-family:'Courier Prime';font-weight:400;src:url(file://${F}courier-prime/files/courier-prime-latin-400-normal.woff2)}
@font-face{font-family:'Courier Prime';font-weight:700;src:url(file://${F}courier-prime/files/courier-prime-latin-700-normal.woff2)}`;
const PD='/home/user/elitedesign/hong-studio/photos/';
const ph={chair:'hong-chair',ivory:'model-ivory',brush:'eye-brush',brush2:'eye-brush-2',lash:'lash-closeup',eye:'eye-closeup',smile:'hong-smile',found:'foundation'};

/* ---------- page-side drawing library ---------- */
const lib = `
const W=1080,H=1350,OX='#5B0612',LINEN='#F6F3ED',INK='#141010',CHAR='#4A4444',BLUSH='#F4B6C2',CHAMP='#F9F2E5',MOCHA='#A68979';
const SER="'Instrument Serif',Georgia,serif",SANS="Lato,Arial,sans-serif",LAB="Jost,Arial,sans-serif",BEL="Belleza,Optima,sans-serif",ITAL="'Playfair Display',Georgia,serif",MONO="'Courier Prime',monospace";
function runs(s){const o=[];const re=/\\*([^*]+)\\*/g;let l=0,m;while((m=re.exec(s))){if(m.index>l)o.push([s.slice(l,m.index),0]);o.push([m[1],1]);l=re.lastIndex}if(l<s.length)o.push([s.slice(l),0]);return o}
function wrapRuns(ctx,text,size,maxW,fam,ls,efam,wt){ // returns lines of words with em flags
  const words=[];let cur=null;runs(text).forEach(([t,em])=>t.split(/(\\s+)/).forEach(p=>{if(!p)return;if(/^\\s+$/.test(p)){cur=null;return}if(!cur){cur={segs:[],w:0};words.push(cur)}cur.segs.push([p,em])}));
  const f=em=>em?'italic 400 '+size+'px '+(efam||fam):(wt||400)+' '+size+'px '+fam;
  ctx.letterSpacing=ls+'px';ctx.font=f(0);const sw=ctx.measureText(' ').width;
  words.forEach(w=>{w.w=w.segs.reduce((a,[t,em])=>{ctx.font=f(em);return a+ctx.measureText(t).width},0)});
  const lines=[];let ln={words:[],w:0};words.forEach(w=>{const add=(ln.words.length?sw:0)+w.w;if(ln.words.length&&ln.w+add>maxW){lines.push(ln);ln={words:[w],w:w.w}}else{ln.words.push(w);ln.w+=add}});if(ln.words.length)lines.push(ln);
  ctx.letterSpacing='0px';return {lines,sw,f,size};
}
function fitText(ctx,text,max,min,maxW,maxLines,fam,ls,efam,wt){let s=max,L;for(;s>=min;s-=2){L=wrapRuns(ctx,text,s,maxW,fam,ls,efam,wt);if(L.lines.length<=maxLines)break}return L}
function drawBlock(ctx,L,x,y,lh,col,em,align,maxW,ls){ // returns height
  ctx.letterSpacing=(ls||0)+'px';
  L.lines.forEach((ln,i)=>{let cx=align==='center'?x+(maxW-ln.w)/2:x;const b=y+i*L.size*lh+L.size*0.86;ln.words.forEach(w=>{w.segs.forEach(([t,e])=>{ctx.font=L.f(e);ctx.fillStyle=e?em:col;ctx.fillText(t,cx,b);cx+=ctx.measureText(t).width});cx+=L.sw})});
  ctx.letterSpacing='0px';return L.lines.length*L.size*lh;
}
function coverImg(ctx,img,fy,zoom,fx){const iw=img.naturalWidth,ih=img.naturalHeight,k=Math.max(W/iw,H/ih)*(zoom||1),dw=iw*k,dh=ih*k;ctx.drawImage(img,(W-dw)*(fx==null?.5:fx),(H-dh)*(fy==null?.3:fy),dw,dh)}
function foot(ctx,i,n,col,handle){ctx.font='500 22px '+LAB;ctx.letterSpacing='3px';ctx.fillStyle=col;ctx.fillText((handle||'@HONGLEMAKEUPARTIST'),96,1288);const r=i===0?'SWIPE  →':String(i+1).padStart(2,'0')+' / '+String(n).padStart(2,'0');ctx.fillText(r,W-96-ctx.measureText(r).width,1288);ctx.letterSpacing='0px'}
function pill(ctx,x,y,text,bg,fg,size){ctx.font='500 '+(size||30)+'px '+LAB;ctx.letterSpacing='3px';const t=text.toUpperCase(),w=ctx.measureText(t).width+88;ctx.fillStyle=bg;ctx.beginPath();ctx.roundRect(x,y,w,78,39);ctx.fill();ctx.fillStyle=fg;ctx.fillText(t,x+44,y+50);ctx.letterSpacing='0px';return w}

/* Style A: editorial caption, bright photo, text block bottom-left with a vertical rule */
function styleA(ctx,img,s,i,n,o){
  coverImg(ctx,img,s.fy,s.zoom,s.fx);
  const g=ctx.createLinearGradient(0,H*.42,0,H);g.addColorStop(0,'rgba(20,12,12,0)');g.addColorStop(1,'rgba(20,12,12,.78)');ctx.fillStyle=g;ctx.fillRect(0,H*.42,W,H*.58);
  ctx.fillStyle='rgba(20,12,12,.08)';ctx.fillRect(0,0,W,H);
  const x=140,mw=800,cover=i===0;
  const T=fitText(ctx,s.title,cover?112:88,56,mw,5,SER,0,ITAL);
  const B=s.body?fitText(ctx,s.body,38,30,mw-20,6,SANS,0.2,SANS,300):null;
  const th=T.lines.length*T.size*1.08,bh=B?B.lines.length*B.size*1.5:0;
  const total=(s.label?64:0)+th+(B?30+bh:0);
  let y=1160-total;
  ctx.fillStyle='rgba(255,255,255,.85)';ctx.fillRect(96,y,3,total);
  if(s.label){ctx.font='500 24px '+LAB;ctx.letterSpacing='6px';ctx.fillStyle=BLUSH;ctx.fillText(s.label.toUpperCase(),x,y+24);ctx.letterSpacing='0px';y+=64}
  drawBlock(ctx,T,x,y,1.08,'#fff','#F4B6C2','left',mw,0);y+=th;
  if(B){y+=30;drawBlock(ctx,B,x,y,1.5,'#F3EBE6','#F4B6C2','left',mw,0.2)}
  foot(ctx,i,n,'rgba(255,255,255,.8)');
}
/* Style B: sticky note card over a bright photo, with tape */
function styleB(ctx,img,s,i,n,o){
  coverImg(ctx,img,s.fy,s.zoom,s.fx);ctx.fillStyle='rgba(30,18,16,.16)';ctx.fillRect(0,0,W,H);
  const cw=800,pad=64;
  const T=fitText(ctx,s.title,s.big?96:74,48,cw-pad*2,5,SER,0,ITAL);
  const B=s.body?fitText(ctx,s.body,38,30,cw-pad*2,7,SANS,0.1,SANS,300):null;
  const th=T.lines.length*T.size*1.1,bh=B?B.lines.length*B.size*1.5:0;
  const ch=pad*2+(s.label?54:0)+th+(B?28+bh:0)+(s.sign?70:0);
  const cx=(W-cw)/2,cy=s.cardY!=null?s.cardY:Math.max(150,1150-ch);
  ctx.save();ctx.translate(W/2,cy+ch/2);ctx.rotate((s.tilt||0)*Math.PI/180);ctx.translate(-W/2,-(cy+ch/2));
  ctx.shadowColor='rgba(0,0,0,.35)';ctx.shadowBlur=36;ctx.shadowOffsetY=14;ctx.fillStyle='rgba(249,242,229,.96)';ctx.fillRect(cx,cy,cw,ch);ctx.shadowColor='transparent';
  ctx.fillStyle='rgba(166,137,121,.55)';ctx.save();ctx.translate(W/2,cy);ctx.rotate(-2*Math.PI/180);ctx.fillRect(-90,-22,180,44);ctx.restore();
  let y=cy+pad;
  if(s.label){ctx.font='500 22px '+LAB;ctx.letterSpacing='5px';ctx.fillStyle='#8A6E5F';ctx.fillText(s.label.toUpperCase(),cx+pad,y+18);ctx.letterSpacing='0px';y+=54}
  drawBlock(ctx,T,cx+pad,y,1.1,INK,OX,'left',cw-pad*2,0);y+=th;
  if(B){y+=28;drawBlock(ctx,B,cx+pad,y,1.5,CHAR,OX,'left',cw-pad*2,0.1);y+=bh}
  if(s.sign){ctx.font='italic 400 40px '+ITAL;ctx.fillStyle=OX;ctx.fillText(s.sign,cx+pad,y+56)}
  ctx.restore();
  foot(ctx,i,n,'rgba(255,255,255,.85)');
}
/* Style C: poster, giant stacked uppercase lines, maroon wash */
function styleC(ctx,img,s,i,n,o){
  if(img){coverImg(ctx,img,s.fy,s.zoom,s.fx)}else{ctx.fillStyle=OX;ctx.fillRect(0,0,W,H)}
  ctx.fillStyle='rgba(61,13,13,'+(s.wash==null?.55:s.wash)+')';ctx.fillRect(0,0,W,H);
  const lines=s.lines,x=96,mw=W-192;let size=s.size||170;
  ctx.font='400 '+size+'px '+BEL;ctx.letterSpacing='2px';
  while(size>56&&lines.some(l=>{ctx.font='400 '+size+'px '+BEL;return ctx.measureText(l.t.toUpperCase()).width>mw}))size-=4;
  const lh=size*1.02,total=lines.length*lh+(s.label?70:0)+(s.sub?40+110:0);
  let y=s.top?200:Math.max(160,(1236-total)/2+30);
  if(s.label){ctx.font='500 26px '+LAB;ctx.letterSpacing='7px';ctx.fillStyle=BLUSH;ctx.fillText(s.label.toUpperCase(),x,y+20);y+=70}
  lines.forEach(l=>{ctx.font=(l.i?'italic ':'')+'400 '+size+'px '+(l.i?ITAL:BEL);ctx.letterSpacing=l.i?'0px':'2px';ctx.fillStyle=l.c||'#F6F3ED';ctx.fillText(l.i?l.t:l.t.toUpperCase(),x,y+size*0.86);y+=lh});
  ctx.letterSpacing='0px';
  if(s.sub){y+=40;const B=fitText(ctx,s.sub,40,32,mw-80,4,SANS,0.2,SANS,300);y+=drawBlock(ctx,B,x,y,1.5,'#F1E6DF',BLUSH,'left',mw,0.2)}
  if(s.btn){y+=40;pill(ctx,x,y,s.btn,'#F9F2E5',OX)}
  foot(ctx,i,n,'rgba(246,243,237,.8)');
}

/* ---------- concept 1: lid-space map (line-art eyes) ---------- */
function eyePath(ctx,cx,cy,w){const h=w/2;ctx.beginPath();ctx.moveTo(cx-h,cy);ctx.quadraticCurveTo(cx,cy-w*.36,cx+h,cy+w*.02);ctx.quadraticCurveTo(cx,cy+w*.26,cx-h,cy);ctx.closePath()}
function drawEye(ctx,cx,cy,w,o){
  const h=w/2,d=o.d*w; // d = visible lid space height as fraction of w
  // lid space fill (between lashline and crease)
  const lash=(t)=>{const x=cx-h+t*w;const y=(1-t)*(1-t)*cy+2*(1-t)*t*(cy-w*.36)+t*t*(cy+w*.02);return [x,y]};
  const crease=(t)=>{const [x,y]=lash(t);const bell=Math.sin(Math.PI*Math.min(1,Math.max(0,t)))**0.8;let dd=d*(0.25+0.75*bell);if(o.fold&&t>0.55)dd=dd*(1-(t-0.55)/0.45*1.15);return [x,y-dd]};
  ctx.save();
  ctx.beginPath();for(let k=0;k<=40;k++){const [x,y]=crease(k/40);k?ctx.lineTo(x,y):ctx.moveTo(x,y)}for(let k=40;k>=0;k--){const [x,y]=lash(k/40);ctx.lineTo(x,y)}ctx.closePath();ctx.fillStyle=o.fill||CHAMP;ctx.fill();
  // crease line
  ctx.strokeStyle=o.ink||INK;ctx.lineWidth=o.lw||5;ctx.lineCap='round';ctx.beginPath();for(let k=0;k<=40;k++){const [x,y]=crease(k/40);k?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();
  // eye shape + iris
  ctx.save();eyePath(ctx,cx,cy,w);ctx.fillStyle='#fff';ctx.fill();ctx.clip();ctx.fillStyle=o.iris||'#3a2a24';ctx.beginPath();ctx.arc(cx+w*.02,cy-w*.01,w*.135,0,7);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(cx+w*.06,cy-w*.05,w*.025,0,7);ctx.fill();ctx.restore();
  ctx.lineWidth=(o.lw||5)+2;ctx.strokeStyle=o.ink||INK;eyePath(ctx,cx,cy,w);ctx.stroke();
  // lashes hint
  ctx.lineWidth=4;for(let k=1;k<=6;k++){const [x,y]=lash(.12+k*.13);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-w*.015*(k-3.5)/2-3,y-w*.05);ctx.stroke()}
  // wing: from outer corner up and out; part hidden when fold
  if(o.wing){const [x0,y0]=lash(1);const x1=x0+w*.2,y1=y0-w*.14;ctx.strokeStyle=OX;ctx.lineWidth=(o.lw||5)+3;ctx.setLineDash([]);
    if(o.fold){const mx=x0+(x1-x0)*.5,my=y0+(y1-y0)*.5;ctx.globalAlpha=.55;ctx.setLineDash([12,12]);ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(mx,my);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;ctx.beginPath();ctx.moveTo(mx,my);ctx.lineTo(x1,y1);ctx.stroke()}
    else{ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke()}}
  ctx.restore();return {lash,crease};
}
function label(ctx,t,x,y,col,size,align,font){ctx.font=(font||('500 '+(size||24)+'px '+LAB));ctx.letterSpacing='4px';ctx.fillStyle=col||OX;const w=ctx.measureText(t.toUpperCase()).width;ctx.fillText(t.toUpperCase(),align==='center'?x-w/2:align==='right'?x-w:x,y);ctx.letterSpacing='0px'}
function arrow(ctx,x0,y0,x1,y1,col,lw){ctx.save();ctx.strokeStyle=col||OX;ctx.fillStyle=col||OX;ctx.lineWidth=lw||4;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();const a=Math.atan2(y1-y0,x1-x0);ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x1-18*Math.cos(a-.4),y1-18*Math.sin(a-.4));ctx.lineTo(x1-18*Math.cos(a+.4),y1-18*Math.sin(a+.4));ctx.closePath();ctx.fill();ctx.restore()}
function bg(ctx,c){ctx.fillStyle=c;ctx.fillRect(0,0,W,H)}
function head(ctx,title,body,y,col,em,bodyCol,size){const T=fitText(ctx,title,size||96,60,W-192,3,SER,0,ITAL);const h=drawBlock(ctx,T,96,y,1.08,col,em,'left',W-192,0);if(body){const B=fitText(ctx,body,38,30,W-192,4,SANS,0.2,SANS,300);drawBlock(ctx,B,96,y+h+22,1.5,bodyCol,em,'left',W-192,0.2)}}
function concept1(ctx,i,n){
  if(i===0){bg(ctx,LINEN);label(ctx,'A map for hooded eyes',96,130,'#8A6E5F',26);head(ctx,'Every eye has a *map*.','Here is how to read yours.',210,INK,OX,CHAR,124);
    drawEye(ctx,W/2-50,900,700,{d:.2,wing:1});label(ctx,'lashline',W/2-320,1050,'#8A6E5F',20);foot(ctx,i,n,'#8A6E5F')}
  if(i===1){bg(ctx,LINEN);label(ctx,'Step one',96,130,'#8A6E5F',26);head(ctx,'Find your *lid space*.',null,190,INK,OX,CHAR,104);
    const e=drawEye(ctx,W/2+30,720,720,{d:.135,fold:1});
    const [lx,ly]=e.lash(.35),[cx2,cy2]=e.crease(.35);arrow(ctx,170,ly,170,cy2+4,OX);arrow(ctx,170,cy2,170,ly-4,OX);ctx.strokeStyle=OX;ctx.lineWidth=3;ctx.setLineDash([8,8]);ctx.beginPath();ctx.moveTo(170,ly);ctx.lineTo(lx,ly);ctx.moveTo(170,cy2);ctx.lineTo(cx2,cy2);ctx.stroke();ctx.setLineDash([]);
    label(ctx,'visible lid space',96,ly+(cy2-ly)/2-70,OX,22);
    const B=fitText(ctx,'The skin you can see between the lashline and the fold, when your eyes are open.',40,32,W-192,4,SANS,.2,SANS,300);drawBlock(ctx,B,96,1000,1.5,CHAR,OX,'left',W-192,.2);foot(ctx,i,n,'#8A6E5F')}
  if(i===2){bg(ctx,LINEN);label(ctx,'Step two',96,130,'#8A6E5F',26);head(ctx,'Same line. *Different* eye.',null,190,INK,OX,CHAR,100);
    drawEye(ctx,W/2-40,610,560,{d:.26,wing:1});label(ctx,'More lid space: the wing stays visible',96,820,'#8A6E5F',21);
    ctx.strokeStyle='rgba(20,16,16,.18)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(96,860);ctx.lineTo(W-96,860);ctx.stroke();
    drawEye(ctx,W/2-40,1030,560,{d:.12,fold:1,wing:1});label(ctx,'Less lid space: part of it hides under the fold',96,1180,OX,21);foot(ctx,i,n,'#8A6E5F')}
  if(i===3){bg(ctx,LINEN);label(ctx,'Step three',96,130,'#8A6E5F',26);head(ctx,'Map it with your eyes *open*.',null,190,INK,OX,CHAR,100);
    const e=drawEye(ctx,W/2,700,780,{d:.12,fold:1});
    ctx.strokeStyle=OX;ctx.lineWidth=5;ctx.setLineDash([2,14]);ctx.lineCap='round';ctx.beginPath();for(let k=0;k<=30;k++){const [x,y]=e.lash(.08+k/30*.9);k?ctx.lineTo(x,y-14):ctx.moveTo(x,y-14)}ctx.stroke();ctx.setLineDash([]);
    arrow(ctx,W/2+240,520,W/2+90,590,OX);label(ctx,'place it here',W/2+250,505,OX,22,'left');
    const B=fitText(ctx,'Sit square to the mirror, relax your face, and place the line where it shows when you look straight ahead.',40,32,W-192,5,SANS,.2,SANS,300);drawBlock(ctx,B,96,1000,1.5,CHAR,OX,'left',W-192,.2);foot(ctx,i,n,'#8A6E5F')}
  if(i===4){bg(ctx,OX);label(ctx,'Hi, I am Hong',96,130,'#D9B8AD',26);head(ctx,'Placement is *geometry*, not talent.','Follow for maps made for your features.',300,'#F6F3ED','#F0D9C8','#EBDCD6',112);pill(ctx,96,860,'Comment HOODED',CHAMP,OX);
    ctx.globalAlpha=.35;drawEye(ctx,W/2+100,1080,520,{d:.14,fold:1,ink:'#F6F3ED',fill:'rgba(246,243,237,.15)',iris:'#F6F3ED'});ctx.globalAlpha=1;foot(ctx,i,n,'#D9B8AD')}
}
/* ---------- concept 2: receipt ---------- */
function paper(ctx,x,y,w,h,zig){ctx.save();ctx.shadowColor='rgba(60,30,20,.25)';ctx.shadowBlur=30;ctx.shadowOffsetY=12;ctx.fillStyle='#FFFFFF';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+w,y);let yy=y+h;if(zig){const n=Math.floor(w/28);ctx.lineTo(x+w,yy);for(let k=0;k<n;k++){ctx.lineTo(x+w-(k+.5)*28,yy+16);ctx.lineTo(x+w-(k+1)*28,yy)}}else{ctx.lineTo(x+w,yy)}ctx.lineTo(x,yy);ctx.closePath();ctx.fill();ctx.restore()}
function mono(ctx,t,x,y,size,col,wt,align,w){ctx.font=(wt||400)+' '+size+'px '+MONO;ctx.fillStyle=col||INK;const tw=ctx.measureText(t).width;ctx.fillText(t,align==='center'?x+(w-tw)/2:align==='right'?x+w-tw:x,y)}
function dash(ctx,x,y,w){ctx.strokeStyle='rgba(20,16,16,.45)';ctx.lineWidth=2;ctx.setLineDash([10,8]);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+w,y);ctx.stroke();ctx.setLineDash([])}
function row(ctx,l,r,x,y,w,size){mono(ctx,l,x,y,size||30);mono(ctx,r,x,y,size||30,INK,700,'right',w)}
function concept2(ctx,i,n){
  bg(ctx,'#EFE7DC');const px=130,pw=W-260,ix=px+56,iw=pw-112;
  if(i===0){label(ctx,'Tutorial receipt, 1 of 5',96,130,'#8A6E5F',24);head(ctx,'Your receipt for the *“easy”* tutorial.',null,190,INK,OX,CHAR,100);
    paper(ctx,px,640,pw,800,false);mono(ctx,'* * * * * * * * * * *',ix,720,30,INK,400,'center',iw);mono(ctx,'THE "EASY" EYELINER',ix,780,34,INK,700,'center',iw);mono(ctx,'TUTORIAL',ix,826,34,INK,700,'center',iw);dash(ctx,ix,870,iw);
    row(ctx,'CUSTOMER','YOU',ix,930,iw);row(ctx,'PROMISED','2 MIN',ix,990,iw);row(ctx,'ACTUAL','20 MIN',ix,1050,iw);dash(ctx,ix,1090,iw);mono(ctx,'swipe for your items  →',ix,1160,28,'#8A6E5F',400,'center',iw)}
  if(i===1){paper(ctx,px,110,pw,1130,true);mono(ctx,'ITEMS',ix,200,30,'#8A6E5F',700);dash(ctx,ix,225,iw);
    const it=[['1 x wing drawn','3 TIMES'],['1 x wing wiped off','1 TIME'],['1 x look in the mirror','“IS IT ME?”'],['20 minutes','GONE'],['1 x “maybe makeup','']];
    let y=300;[['1 x wing drawn','3 TIMES'],['1 x wing wiped off','1 TIME'],['1 x look in the mirror','"IS IT ME?"'],['20 minutes','GONE']].forEach(r=>{row(ctx,r[0],r[1],ix,y,iw,31);y+=96});
    dash(ctx,ix,y-30,iw);mono(ctx,'NOTE:',ix,y+40,30,OX,700);const B=['The tutorial did not say','whose lid it was made for.'];B.forEach((t,k)=>mono(ctx,t,ix,y+92+k*46,30,CHAR));
    mono(ctx,'2 / 5',ix,1190,24,'#8A6E5F',400,'right',iw)}
  if(i===2){paper(ctx,px,110,pw,1130,true);mono(ctx,'MORE ITEMS',ix,200,30,'#8A6E5F',700);dash(ctx,ix,225,iw);
    let y=300;[['Shadow','VANISHED'],['Liner','FOLDED'],['Lashes','TOUCHING HOOD']].forEach(r=>{row(ctx,r[0],r[1],ix,y,iw,31);y+=96});
    dash(ctx,ix,y-30,iw);row(ctx,'SUBTOTAL','1 LONG SIGH',ix,y+50,iw,32);y+=170;
    mono(ctx,'Who is to blame?',ix,y,34,INK,700);mono(ctx,'(please select one)',ix,y+48,28,'#8A6E5F');
    mono(ctx,'[ ] you',ix,y+120,32);mono(ctx,'[x] a tutorial for a',ix,y+176,32,OX,700);mono(ctx,'    different lid',ix,y+222,32,OX,700);mono(ctx,'3 / 5',ix,1190,24,'#8A6E5F',400,'right',iw)}
  if(i===3){paper(ctx,px,110,pw,1130,true);mono(ctx,'TOTAL DUE',ix,230,34,INK,700,'center',iw);dash(ctx,ix,262,iw);
    mono(ctx,'$0.00',ix,470,150,INK,700,'center',iw);mono(ctx,'REASON',ix,590,28,'#8A6E5F',700,'center',iw);
    ['It was never your fault.','The tutorial was made','for a different','lid space.'].forEach((t,k)=>mono(ctx,t,ix,660+k*58,38,INK,k===0?700:400,'center',iw));
    ctx.save();ctx.translate(W/2,1040);ctx.rotate(-8*Math.PI/180);ctx.strokeStyle=OX;ctx.lineWidth=7;ctx.strokeRect(-250,-70,500,140);ctx.lineWidth=3;ctx.strokeRect(-240,-60,480,120);ctx.font='700 56px '+MONO;ctx.fillStyle=OX;const t='PAID IN FULL';ctx.fillText(t,-ctx.measureText(t).width/2,20);ctx.restore();mono(ctx,'4 / 5',ix,1190,24,'#8A6E5F',400,'right',iw)}
  if(i===4){paper(ctx,px,110,pw,960,true);mono(ctx,'THANK YOU',ix,230,44,INK,700,'center',iw);dash(ctx,ix,268,iw);
    ['Get the version made','for your features.'].forEach((t,k)=>mono(ctx,t,ix,380+k*60,40,INK,400,'center',iw));
    for(let k=0;k<46;k++){const bw=[3,6,2,5,4][k%5];ctx.fillStyle=INK;ctx.fillRect(ix+40+k*(iw-80)/46,560,bw,170)}mono(ctx,'HOODED-EYES-0001',ix,775,26,'#8A6E5F',400,'center',iw);
    mono(ctx,'Free training:',ix,880,34,INK,700,'center',iw);mono(ctx,'comment HOODED',ix,930,34,OX,700,'center',iw);mono(ctx,'@honglemakeupartist',ix,1010,28,'#8A6E5F',400,'center',iw);
    pill(ctx,W/2-175,1130,'Follow for more',OX,'#F6F3ED',28);mono(ctx,'',ix,1190,24)}
}
`;
const sets={
 'concept-1-lid-space-map':{n:5,fn:'concept1'},
 'concept-2-tutorial-receipt':{n:5,fn:'concept2'},
 'photo-a-three-questions':{style:'styleA',slides:[
  {photo:'brush',fy:.2,label:'Before you copy it',title:'Ask three questions before the next *tutorial*.'},
  {photo:'ivory',label:'Question 01',title:'Does she have your *lid space*?',body:'If her eyelid shows more than yours, her placement will not travel.'},
  {photo:'eye',label:'Question 02',title:'Are her eyes *open* when she places it?',body:'Hooded and monolid eyes change shape when they open. Map yours open and relaxed.'},
  {photo:'lash',label:'Question 03',title:'Where does it land when you look *straight ahead*?',body:'That is the view everyone else sees.'},
  {photo:'chair',fy:.15,label:'Not sure?',title:'Start with your eyes open. Then *follow* for placement made for you.'}]},
 'photo-b-notes-to-her':{style:'styleB',slides:[
  {photo:'smile',fy:.2,cardY:800,big:1,label:'A note for you',title:'You are not bad at *makeup*.',tilt:-1.5},
  {photo:'ivory',label:'Note 01',title:'The tutorial was built for a *different* lid.',body:'That is why it looked so good on her and so wrong on you.',tilt:1},
  {photo:'found',fy:.15,label:'Note 02',title:'Placement is something you *learn*.',body:'It is not a gift some people are born with.',tilt:-1},
  {photo:'eye',label:'Note 03',title:'Tape, tight lining, lash mapping: all *choices*.',body:'Tools for balance and precision. Never a correction.',tilt:1.2},
  {photo:'chair',fy:.15,label:'From me',title:'There was never anything wrong with your *eyes*.',sign:'Hong x',tilt:-1}]},
 'photo-c-poster':{style:'styleC',slides:[
  {photo:'chair',fy:.15,wash:.5,label:'For makeup artists',size:150,lines:[{t:'Know'},{t:'the eye.'},{t:'Then pick',c:'#F4B6C2'},{t:'the brush.',c:'#F4B6C2'}]},
  {photo:'brush2',wash:.58,size:140,lines:[{t:'Less lid'},{t:'space.'},{t:'More',c:'#F4B6C2'},{t:'precision.',c:'#F4B6C2'}],sub:'Every placement matters on hooded and monolid eyes.'},
  {photo:'eye',wash:.62,label:'The Ultimate Asian Makeup Course',size:120,lines:[{t:'85 lessons'},{t:'20+ hours',c:'#F4B6C2'},{t:'Lifetime access'}]},
  {photo:'ivory',wash:.58,size:112,label:'Who it is not for',lines:[{t:'Already'},{t:'confident on'},{t:'hooded eyes?',c:'#F4B6C2'}],sub:'Then you may not need it. If you are not sure, keep going.'},
  {photo:'smile',fy:.2,wash:.5,size:132,lines:[{t:'Comment'},{t:'ULTIMATE',c:'#F4B6C2'},{t:'for the link.'}],btn:'Comment ULTIMATE'}]}
};
(async()=>{const b=await chromium.launch();const p=await b.newPage();
fs.writeFileSync('/tmp/claude-0/r.html',`<style>${css}</style><canvas id=c width=1080 height=1350></canvas>`);await p.goto('file:///tmp/claude-0/r.html');
const imgs={};for(const k in ph)imgs[k]='data:image/jpeg;base64,'+fs.readFileSync(PD+ph[k]+'.jpg').toString('base64');
await p.evaluate(async([imgs,lib])=>{
 await Promise.all(["400 40px 'Instrument Serif'","italic 400 40px 'Instrument Serif'","300 40px Lato","400 40px Lato","400 40px Belleza","italic 400 40px 'Playfair Display'","500 40px Jost","400 40px 'Courier Prime'","700 40px 'Courier Prime'"].map(f=>document.fonts.load(f)));
 window.I={};await Promise.all(Object.entries(imgs).map(([k,u])=>new Promise(r=>{const i=new Image();i.onload=r;i.src=u;window.I[k]=i})));
 (0,eval)(lib+';window.L={styleA,styleB,styleC,concept1,concept2}');},[imgs,lib]);
const out='/home/user/elitedesign/hong-studio/examples/';
for(const d of fs.readdirSync(out))if(fs.statSync(out+d).isDirectory())fs.rmSync(out+d,{recursive:true});
for(const f of fs.readdirSync(out))fs.rmSync(out+f);
for(const [name,s] of Object.entries(sets)){fs.mkdirSync(out+name,{recursive:true});const n=s.n||s.slides.length;
 for(let i=0;i<n;i++){
  const d=await p.evaluate(([s,i,n])=>{const c=document.getElementById('c');const x=c.getContext('2d');x.clearRect(0,0,1080,1350);x.textBaseline='alphabetic';
   if(s.fn)L[s.fn](x,i,n);else{const sl=s.slides[i];L[s.style](x,I[sl.photo],sl,i,n,{})}
   return c.toDataURL('image/png').split(',')[1]},[s,i,n]);
  fs.writeFileSync(`${out}${name}/slide-${String(i+1).padStart(2,'0')}.png`,Buffer.from(d,'base64'));}}
await b.close()})();

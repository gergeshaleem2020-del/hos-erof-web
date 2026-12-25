// Source-derived, responsive glyph flow; vector glyphs are from the reviewed pronunciation key.
const NS='http://www.w3.org/2000/svg';
const svgEl=(tag,attrs={})=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e};
function svgGlyph(g,scale=1){
 const svg=svgEl('svg',{viewBox:`0 0 ${g.w} ${g.h}`,class:'hz-glyph','aria-hidden':'true'});
 svg.style.width=`${g.w/78*.9*scale}em`;svg.style.height=`${g.h/78*.9*scale}em`;
 svg.append(svgEl('path',{d:g.d,'fill-rule':'evenodd',fill:'currentColor'}));return svg;
}
function fallbackSvg(geo){
 const [x,y,X,Y]=geo.bounds;const w=Math.max(1,X-x),h=Math.max(1,Y-y);
 const s=svgEl('svg',{viewBox:`${x-2} ${y-2} ${w+4} ${h+4}`,class:'hz-glyph source-glyph','aria-hidden':'true'});
 s.style.width=`${(w+4)/32*.9}em`;s.style.height=`${(h+4)/32*.9}em`;
 for(const o of geo.ops){
  let q;
  if(o.kind==='line'||o.kind==='polygon')q=svgEl(o.kind==='polygon'?'polygon':'polyline',{points:o.points.map(p=>p.join(',')).join(' '),fill:o.kind==='polygon'?'currentColor':'none',stroke:o.kind==='line'||o.outline?'currentColor':'none','stroke-width':o.width||1,'stroke-linejoin':'round'});
  else if(o.kind==='arc'){const [a,b,A,B]=o.bbox,rx=(A-a)/2,ry=(B-b)/2,cx=(a+A)/2,cy=(b+B)/2,rad=t=>t*Math.PI/180,st=rad(o.start),en=rad(o.end),delta=(en-st+Math.PI*2)%(Math.PI*2);q=svgEl('path',{d:`M${cx+rx*Math.cos(st)},${cy+ry*Math.sin(st)} A${rx},${ry} 0 ${delta>Math.PI?1:0} 1 ${cx+rx*Math.cos(en)},${cy+ry*Math.sin(en)}`,fill:'none',stroke:'currentColor','stroke-width':o.width||1});}
  else if(o.kind==='ellipse'){const [a,b,A,B]=o.bbox;q=svgEl('ellipse',{cx:(a+A)/2,cy:(b+B)/2,rx:(A-a)/2,ry:(B-b)/2,fill:'currentColor'});}
  else if(o.kind==='rectangle'){const [a,b,A,B]=o.bbox;q=svgEl('rect',{x:a,y:b,width:A-a,height:B-b,fill:'currentColor'});}
  if(q)s.append(q);
 }
 return s;
}
// The printed isolated vowel is a damma, not the letters waw or meem-waw.
const addLabel=(parent,label,cls='')=>{
 if(!label)return;const e=document.createElement('span');e.className='hz-label '+cls;
 const raw=String(label);const marks=raw.split(/\s+/);e.textContent=marks.map(m=>m==='مو'||m==='و'?'\u00a0\u064f':m).join(' ');
 if(marks.every(m=>m==='مو'||m==='و'))e.classList.add('hz-damma');
 parent.append(e);
};
function splitForFlow(source){
 const items=[], texts=new Map();
 for(const t of source.items){
  if(t.type==='hazzat'){items.push(t);continue;}
  const words=String(t.text||'').split(/\s+/).filter(Boolean),parts=words.map((word,i)=>({...t,key:t.key+'-w'+i,text:word}));
  if(!parts.length)continue;texts.set(t.key,{old:t,parts});items.push(...parts);
 }
 function mapAnchor(a,r,side){
  const id=typeof a==='string'?a:a?.text_token_id;if(!id||!texts.has(id))return a;
  const {old,parts}=texts.get(id);let frag=typeof a==='object'?(a.anchor_text||a.anchor_text_fragment):null;
  if(!frag&&typeof r.scope==='string'){
   const candidates=(r.scope.match(/[\p{Script=Arabic}\p{M}]+(?:\s+[\p{Script=Arabic}\p{M}]+)*/gu)||[]).filter(x=>old.text.includes(x)&&old.text.indexOf(x)===old.text.lastIndexOf(x));
   if(candidates.length===1)frag=candidates[0];
  }
  let matching=frag?parts.filter(p=>p.text.includes(frag)||frag.includes(p.text)):[];
  let word=matching.length?(side==='start'?matching.at(-1):matching[0]):(side==='start'?parts.at(-1):parts[0]);
  return {...(typeof a==='object'?a:{}),text_token_id:word.key,anchor_text:frag&&word.text.includes(frag)?frag:word.text,display_source_token_id:id};
 }
 return {...source,items,relations:source.relations.map(r=>({...r,start:mapAnchor(r.start,r,'start'),end:mapAnchor(r.end,r,'end')}))};
}
export function mountFlow(holder, data, glyphs){
 data=splitForFlow(data);
 if(holder._flowCleanup)holder._flowCleanup();
 const root=document.createElement('div');root.className='hazzat-flow';root.dataset.markCount=data.markCount;
 const flow=document.createElement('div');flow.className='flow-content';flow.dir='rtl';
 const overlay=svgEl('svg',{class:'hz-relations','aria-hidden':'true'});root.append(flow,overlay);holder.append(root);
 const ids=new Map(), indices=new Map(), itemEls=[];
 function reg(k,el,i){if(k){ids.set(k,el);indices.set(k,i);}}
 data.items.forEach((t,i)=>{
  const el=document.createElement('span');el.className='flow-token '+(t.type==='hazzat'?'hz-group':'hz-text');el.dataset.flowKey=t.key;
  reg(t.key,el,i);
  if(t.type!=='hazzat'){el.textContent=String(t.text||'');}
  else{
   reg(t.group,el,i);reg(t.altGroup,el,i);
   let labels=Array.isArray(t.labels)?t.labels:(t.label?String(t.label).trim().split(/\s+/):[]);
   if(!labels.length&&t.uncertainLabel&&t.sourceLabelGlyphs?.length)labels=t.sourceLabelGlyphs;
   const splitLabels=labels.length===t.ids.length;
   if(t.sourceGeometry){
    const visual=document.createElement('span');visual.className='hz-fallback';visual.append(fallbackSvg(t.sourceGeometry));el.append(visual);
    const [x,y,X,Y]=t.sourceGeometry.bounds;
    const primary=t.sourceGeometry.ops.filter(o=>o.kind==='line'&&o.points?.length>=3&&o.bbox[3]-o.bbox[1]>=20).sort((a,b)=>b.bbox[0]-a.bbox[0]);
    t.ids.forEach((code,j)=>{
     const a=document.createElement('span');a.className='hz-fallback-anchor';a.style.right=primary.length===t.ids.length?`${100*(X-primary[j].bbox[2])/(X-x)}%`:`${100*j/t.ids.length}%`;
     a.style.width=primary.length===t.ids.length?`${100*Math.max(2,primary[j].bbox[2]-primary[j].bbox[0])/(X-x)}%`:`${100/t.ids.length}%`;visual.append(a);reg(t.bodyIds[j],a,i);
     if(splitLabels)addLabel(a,labels[j]);
    });
    if(labels.length&&!splitLabels)addLabel(visual,t.label||labels.join(' '),'group-label');
   }else{
    let offset=0;const cuts=new Set();for(const sg of t.subgroups||[]){offset+=sg.length;cuts.add(offset);}
    t.ids.forEach((code,j)=>{
     const b=document.createElement('span');b.className='hz-body';b.dataset.code=code;reg(t.bodyIds[j],b,i);
     if(j&&cuts.has(j))b.classList.add('subgroup-start');
     const g=glyphs[code];if(g)b.append(svgGlyph(g));else{const u=document.createElement('span');u.className='hz-unknown';u.textContent='';u.title='شكل غير محسوم في المصدر';b.append(u);}
     if(splitLabels)addLabel(b,labels[j]);el.append(b);
    });
    if(labels.length&&!splitLabels)addLabel(el,t.label||labels.join(' '),'group-label');
   }
  }
  itemEls.push(el);
 });
 // Keep short linked spans on one row; long spans may wrap naturally on narrow screens.
 function adKey(a,r){
  if(typeof a==='string')return ids.has(a)?a:null;
  if(!a||typeof a!=='object')return null;
  const direct=[a.body_id,a.text_token_id,a.group_id].find(k=>ids.has(k));if(direct)return direct;
  if(a.group!=null){const stem=r.key.rsplit?r.key.rsplit('-t')[0]:r.key.replace(/-t\d+$/,'');const g=stem+'-g'+String(a.group).replace(/^g/,'');if(ids.has(g))return g;}
  return null;
 }
 // Straight arrows have their own small gap between the source-linked tokens,
 // not a stretched underline through the preceding word.
 for(const r of data.relations){
  if(r.code!=='H013')continue;
  const a=adKey(r.start,r),b=adKey(r.end,r);
  if(!a||!b)continue;
  const ai=indices.get(a),bi=indices.get(b);
  if(ai!==bi&&Math.abs(ai-bi)===1)itemEls[Math.min(ai,bi)].classList.add('hz-arrow-gap');
 }
 const ranges=[];
 for(const r of data.relations){
  const a=adKey(r.start,r),b=adKey(r.end,r);if(!a||!b)continue;
  let l=Math.min(indices.get(a),indices.get(b)),h=Math.max(indices.get(a),indices.get(b));
  if(h>l&&h-l<=12&&data.items.slice(l,h+1).reduce((n,t)=>n+(t.text?.length||0),0)<65)ranges.push([l,h]);
 }
 ranges.sort((a,b)=>a[0]-b[0]);const union=[];
 for(const x of ranges){const last=union.at(-1);if(last&&x[0]<=last[1])last[1]=Math.max(last[1],x[1]);else if(!last||x[0]>last[1])union.push(x);}
 const starts=new Map(union.map(x=>[x[0],x[1]])), linkedChunks=[];
 for(let i=0;i<itemEls.length;i++){
  const t=data.items[i];
  if(i&&String(t.text||'').trimStart().startsWith('❖')){const br=document.createElement('span');br.className='flow-break';flow.append(br);}
  if(starts.has(i)){const c=document.createElement('span');c.className='flow-linked';const end=starts.get(i);while(i<=end)c.append(itemEls[i++]);i--;const slot=document.createComment('linked source range');flow.append(slot,c);linkedChunks.push({slot,original:c,members:[...c.children],parts:[]});}else flow.append(itemEls[i]);
 }
 function anchor(a,r){
  const k=adKey(a,r);if(!k)return null;const el=ids.get(k);let rect=el.getBoundingClientRect();
  if(el.classList.contains('hz-body')||el.classList.contains('hz-fallback-anchor')){
   const g=el.querySelector('svg');if(g)rect=g.getBoundingClientRect();
  }else if(el.classList.contains('hz-text')){
   let frag=typeof a==='object'?(a.anchor_text||a.anchor_text_fragment):null;
   if(!frag&&typeof r.scope==='string'){const pieces=r.scope.match(/[\p{Script=Arabic}\p{M}]+(?:\s+[\p{Script=Arabic}\p{M}]+)*/gu)||[];const matches=pieces.filter(x=>el.textContent.includes(x)&&el.textContent.indexOf(x)===el.textContent.lastIndexOf(x));if(matches.length===1)frag=matches[0];}
   if(typeof frag==='string'&&frag&&el.firstChild?.nodeType===3){
    const raw=el.firstChild.textContent;const at=raw.indexOf(frag);if(at>=0){const r=document.createRange();r.setStart(el.firstChild,at);r.setEnd(el.firstChild,at+frag.length);const rr=r.getClientRects();if(rr.length)rect=rr[0];}
   }
  }
  const f=parseFloat(getComputedStyle(root).fontSize)||25,text=el.classList.contains('hz-text');
  return {x:(rect.left+rect.right)/2,y:(rect.top+rect.bottom)/2,top:rect.top+(text?.24*f:0),bottom:rect.bottom-(text?.13*f:0),left:rect.left,right:rect.right,el};
 }
 // Layout only: every relation stays attached to its two source anchors.
 // Pack symbols in independent lanes OUTSIDE the visible text, labels and strokes.
 let frame=0;
 const children=()=>[...flow.children].filter(c=>!c.classList.contains('flow-break'));
 function rowLayout(f){
   const rows=[];
   const bounds=el=>{const r=el.getBoundingClientRect(), y=(r.top+r.bottom)/2;return {el,r,y}};
   for(const {el,r,y} of children().map(bounds)){
     let row=rows.at(-1);if(!row||Math.abs(row.y-y)>f*.7){row={y,members:[],top:r.top,bottom:r.bottom,inkTop:Infinity,inkBottom:-Infinity,lanes:{above:[],below:[]}};rows.push(row);}
     row.members.push(el);row.top=Math.min(row.top,r.top);row.bottom=Math.max(row.bottom,r.bottom);
     const nodes=el.matches('.hz-text')?[el]:[...el.querySelectorAll('.hz-glyph,.hz-label,.hz-text,.hz-unknown')];
     for(const n of nodes){let q=n.getBoundingClientRect();if(n.matches('.hz-text')&&n.firstChild){const rg=document.createRange();rg.selectNodeContents(n);const rr=rg.getBoundingClientRect();if(rr.width>0&&rr.height>0)q=rr;}
       if(q.width>0&&q.height>0){row.inkTop=Math.min(row.inkTop,q.top);row.inkBottom=Math.max(row.inkBottom,q.bottom);}}
   }
   for(const row of rows){if(!Number.isFinite(row.inkTop)){row.inkTop=row.top;row.inkBottom=row.bottom;}}
   return rows;
 }
 function rowFor(rows,a){let el=a.el;while(el&&el.parentElement!==flow)el=el.parentElement;let i=rows.findIndex(r=>r.members.includes(el));return i>=0?i:rows.reduce((best,r,i)=>Math.abs(r.y-a.y)<Math.abs(rows[best].y-a.y)?i:best,0);}
 function draw(){
  cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
   if(!root.isConnected)return;
   const f=parseFloat(getComputedStyle(root).fontSize)||25;
   // Restore source-linked ranges before recalculating zoom. Only if a range
   // cannot fit even at the safe minimum size, split it at token boundaries.
   for(const link of linkedChunks){for(const part of link.parts)part.remove();link.parts=[];for(const m of link.members)link.original.append(m);link.slot.after(link.original);link.original.style.fontSize='';}
   for(const el of children()){el.style.marginBlockStart='';el.style.marginBlockEnd='';}
   const childWidth=c=>{const st=getComputedStyle(c);return c.getBoundingClientRect().width+(parseFloat(st.marginInlineStart)||0)+(parseFloat(st.marginInlineEnd)||0)};
   const available=flow.clientWidth-7;
   for(const link of linkedChunks){const chunk=link.original;const gap=parseFloat(getComputedStyle(chunk).columnGap||'0'),widths=link.members.map(childWidth);const w=widths.reduce((n,v)=>n+v,0)+Math.max(0,widths.length-1)*gap;
    if(w<=available)continue;const target=f*available/w;
    if(target>=12){chunk.style.fontSize=target+'px';continue;}
    let part=null,total=0,last=link.slot;
    for(let i=0;i<link.members.length;i++){const el=link.members[i],width=widths[i];if(!part||total+gap+width>available){part=document.createElement('span');part.className='flow-linked';last.after(part);last=part;link.parts.push(part);total=0;}
     part.append(el);total+=width+(part.children.length>1?gap:0);if(width>available&&part.children.length===1)part.style.fontSize=Math.max(12,f*available/width)+'px';}
    chunk.remove();
   }
   const initial=root.getBoundingClientRect();let rows=rowLayout(f),held=0,crossRow=0,placements=[];
   // All x coordinates are measured from actual anchored tokens; only y lanes move.
   for(const r of data.relations){
     const aa=anchor(r.start,r),bb=anchor(r.end,r),g=glyphs[r.code];if((!aa&&!bb)||!g){held++;continue;}
     if((!aa||!bb)&&r.code!=='H013'){held++;continue;}
     const a=aa||bb,b=bb||aa,ri=rowFor(rows,a),rj=rowFor(rows,b),one=!aa||!bb,wrapped=!one&&ri!==rj;
     if(wrapped)crossRow++;
     const desc=((r.position||'')+' '+(r.path||'')).toLowerCase();
     const side=['H015','H017','H018'].includes(r.code)||(r.code==='H013'&&/above/.test(desc)&&!/below/.test(desc))?'above':'below';
     const flip=!!(aa&&bb&&b.x>a.x);let x,w,h,angle=0,tag='span';
     if(one){w=f*.88;h=f*.28;angle=-34;x=a.left-initial.left-f*.22-w/2;tag='source-end';}
     else if(wrapped){w=f*.42;h=f*.28;x=a.x-initial.left-w/2;tag='wrap-endpoint';}
     else if(r.code==='H013'){
       w=f*.88;h=f*.28;const left=flip?a:b,right=flip?b:a,gap=right.left-left.right;
       const cx=gap>=0?(right.left+left.right)/2:(a.x+b.x)/2;
       x=cx-initial.left-w/2;angle=/diagonal|down-left|below-left|slanting down/.test(desc)?(flip?34:-34):0;tag='between';
     }else{
       x=Math.min(a.x,b.x)-initial.left;w=Math.abs(a.x-b.x);
       if(r.code==='H015'){h=Math.min(f*.34,Math.max(f*.18,w*.34));w=Math.max(w,f*.25);}
       else if(r.code==='H017'||r.code==='H018'){h=f*.39;w=Math.max(w,f*.44);if(r.code==='H018')w=Math.min(w,f*.8);}
       else {h=f*.37;w=Math.max(w,f*.35);}
     }
     // Rotated arrow bounds, including vertical rise, are reserved precisely.
     const rad=angle*Math.PI/180,bw=Math.abs(w*Math.cos(rad))+Math.abs(h*Math.sin(rad)),bh=Math.abs(w*Math.sin(rad))+Math.abs(h*Math.cos(rad));
     if(angle){let cx=x+w/2;cx=Math.max(bw/2,Math.min(initial.width-bw/2,cx));x=cx-w/2;}
     else{x=Math.max(0,Math.min(initial.width-w,x));}
     const cx=x+w/2,l=cx-bw/2,rr=cx+bw/2;
     placements.push({r,g,ri,side,flip,x,w,h,angle,bh,l,rr,tag,lane:0});
   }
   // Shorter relations are kept nearest to their strokes; spans that overlap
   // use the next free lane, instead of covering each other's labels/arrows.
   placements.sort((a,b)=>a.ri-b.ri||a.side.localeCompare(b.side)||(a.rr-a.l)-(b.rr-b.l)||a.l-b.l);
   for(const p of placements){const ls=rows[p.ri].lanes[p.side];let i=0;
     while(ls[i]?.items.some(q=>p.l<q.rr+f*.075&&p.rr>q.l-f*.075))i++;
     if(!ls[i])ls[i]={items:[],height:0};ls[i].items.push(p);ls[i].height=Math.max(ls[i].height,p.bh);p.lane=i;
   }
   const edge=f*.12,separation=f*.10;
   const extent=ls=>ls.length?edge+ls.reduce((n,l)=>n+l.height,0)+separation*(ls.length-1):0;
   for(const row of rows){const top=Math.max(0,extent(row.lanes.above)-(row.inkTop-row.top)+f*.10),bottom=Math.max(0,extent(row.lanes.below)-(row.bottom-row.inkBottom)+f*.10);for(const el of row.members){el.style.marginBlockStart=top+'px';el.style.marginBlockEnd=bottom+'px';}}
   const newRows=rowLayout(f),box=root.getBoundingClientRect();
   overlay.setAttribute('viewBox',`0 0 ${box.width} ${box.height}`);overlay.replaceChildren();
   let rendered=0;
   for(const p of placements){
     const old=rows[p.ri],nr=newRows[p.ri]||old,ls=old.lanes[p.side];
     const offset=edge+ls.slice(0,p.lane).reduce((n,l)=>n+l.height+separation,0);
     const center=p.side==='above'?nr.inkTop-box.top-offset-p.bh/2:nr.inkBottom-box.top+offset+p.bh/2;
     const {r,g,x,w,h,angle,flip}=p;
     let tr;if(angle){tr=`translate(${x+w/2},${center}) rotate(${angle}) translate(${flip?w/2:-w/2},${-h/2}) scale(${(flip?-1:1)*w/g.w},${h/g.h})`;}
     else {const mirror=flip&&(r.code==='H013'||r.code==='H014')&&p.tag==='span'||flip&&p.tag==='between';tr=`translate(${mirror?x+w:x},${center-h/2}) scale(${(mirror?-1:1)*w/g.w},${h/g.h})`;}
     const attrs={d:g.d,fill:'currentColor','fill-rule':'evenodd',transform:tr,'data-relation-key':r.key,'data-relation-code':r.code,'data-lane':p.lane,'data-lane-side':p.side,'data-row':p.ri};
     if(p.tag==='between'||p.tag==='source-end')attrs['data-arrow']=p.tag;if(p.tag==='wrap-endpoint')attrs['data-wrap-endpoint']=adKey(r.end,r)||'';
     overlay.append(svgEl('path',attrs));rendered++;
   }
   root.dataset.renderedRelations=rendered;root.dataset.heldRelations=held;root.dataset.crossRow=crossRow;root.dataset.laneRows=rows.length;
  });
 }
 const ro=new ResizeObserver(draw);ro.observe(root);ro.observe(flow);document.fonts.ready.then(draw);draw();
 holder._flowCleanup=()=>{ro.disconnect();cancelAnimationFrame(frame);};
}

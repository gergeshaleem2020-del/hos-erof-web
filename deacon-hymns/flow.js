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
 const starts=new Map(union.map(x=>[x[0],x[1]]));
 for(let i=0;i<itemEls.length;i++){
  const t=data.items[i];
  if(i&&String(t.text||'').trimStart().startsWith('❖')){const br=document.createElement('span');br.className='flow-break';flow.append(br);}
  if(starts.has(i)){const c=document.createElement('span');c.className='flow-linked';const end=starts.get(i);while(i<=end)c.append(itemEls[i++]);i--;flow.append(c);}else flow.append(itemEls[i]);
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
 let frame=0;
 function draw(){
  cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
   if(!root.isConnected)return;
   for(const chunk of flow.querySelectorAll('.flow-linked')){
    chunk.style.fontSize='';let w=[...chunk.children].reduce((n,c)=>{const st=getComputedStyle(c);return n+c.getBoundingClientRect().width+(parseFloat(st.marginInlineStart)||0)+(parseFloat(st.marginInlineEnd)||0)},0)+Math.max(0,chunk.children.length-1)*parseFloat(getComputedStyle(chunk).columnGap||'0');
    if(w>flow.clientWidth-5)chunk.style.fontSize=Math.max(12,parseFloat(getComputedStyle(root).fontSize)*(flow.clientWidth-7)/w)+'px';
   }
   const box=root.getBoundingClientRect(),f=parseFloat(getComputedStyle(root).fontSize)||25;
   overlay.setAttribute('viewBox',`0 0 ${box.width} ${box.height}`);overlay.replaceChildren();
   const toLocal=p=>({x:p.x-box.left,y:p.y-box.top,top:p.top-box.top,bottom:p.bottom-box.top});
   let rendered=0,held=0,crossRow=0;
   for(const r of data.relations){
    const aa=anchor(r.start,r),bb=anchor(r.end,r);if(!aa&&!bb){held++;continue;}
    const g=glyphs[r.code];if(!g){held++;continue;}
    // Documented one-sided arrows are rendered only at their verified origin, with no fabricated target.
    if(!aa||!bb){
      if(r.code!=='H013'){held++;continue;}
      const a=toLocal(aa||bb),w=f*.88,h=f*.28;
      const x=Math.max(w/2,a.left-f*.22),y=a.y+f*.20;
      overlay.append(svgEl('path',{d:g.d,fill:'currentColor','fill-rule':'evenodd',transform:`translate(${x},${y}) rotate(-34) translate(${-w/2},${-h/2}) scale(${w/g.w},${h/g.h})`,'data-arrow':'source-end'}));rendered++;continue;
    }
    let a=toLocal(aa),b=toLocal(bb),same=Math.abs(a.y-b.y)<f*1.1;
    if(!same){
      crossRow++;
      // Preserve the source relation, but keep it on its actual endpoint instead of drawing a giant margin bracket.
      const top=r.code==='H015'||r.code==='H017'||r.code==='H018';const w=f*.42,h=f*.28;
      const y=top?a.top-h-f*.06:a.bottom-f*.08;
      overlay.append(svgEl('path',{d:g.d,fill:'currentColor','fill-rule':'evenodd',transform:`translate(${Math.max(0,a.x-w/2)},${y}) scale(${w/g.w},${h/g.h})`,'data-wrap-endpoint':adKey(r.end,r)||''}));rendered++;continue;
    }
    let x=Math.min(a.x,b.x),w=Math.abs(a.x-b.x),height;
    if(r.code==='H015'){height=Math.min(f*.34,Math.max(f*.18,w*.34));w=Math.max(w,f*.25);const y=Math.min(a.top,b.top)-height-f*.06;overlay.append(svgEl('path',{d:g.d,fill:'currentColor','fill-rule':'evenodd',transform:`translate(${x},${y}) scale(${w/g.w},${height/g.h})`}));}
    else if(r.code==='H017'||r.code==='H018'){height=f*.39;w=Math.max(w,f*.44);if(r.code==='H018')w=Math.min(w,f*.8);const y=Math.min(a.top,b.top)-height-f*.07;overlay.append(svgEl('path',{d:g.d,fill:'currentColor','fill-rule':'evenodd',transform:`translate(${x},${y}) scale(${w/g.w},${height/g.h})`}));}
    else if(r.code==='H013'){
      const flip=b.x>a.x,desc=(r.position||'')+' '+(r.path||'');
      const diagonal=/diagonal|down-left|below-left|slanting down/.test(desc);
      const left=flip?a:b,right=flip?b:a;
      const gap=right.left-left.right;
      const aw=f*.88,ah=f*.28;
      const cx=gap>=0?(right.left+left.right)/2:(a.x+b.x)/2;
      const cy=/above/.test(desc)?Math.min(a.top,b.top)+f*.17:(a.y+b.y)/2+f*.18;
      const angle=diagonal?(flip?34:-34):0;
      overlay.append(svgEl('path',{d:g.d,fill:'currentColor','fill-rule':'evenodd',transform:`translate(${cx},${cy}) rotate(${angle}) translate(${flip?aw/2:-aw/2},${-ah/2}) scale(${(flip?-1:1)*aw/g.w},${ah/g.h})`,'data-arrow':'between','data-relation-key':r.key}));
    }
    else{height=f*.37;w=Math.max(w,f*.35);const y=Math.max(a.bottom,b.bottom)-f*.15;const flip=b.x>a.x;const tr=`translate(${flip?x+w:x},${y}) scale(${(flip?-1:1)*w/g.w},${height/g.h})`;overlay.append(svgEl('path',{d:g.d,fill:'currentColor','fill-rule':'evenodd',transform:tr}));}
    rendered++;
   }
   root.dataset.renderedRelations=rendered;root.dataset.heldRelations=held;root.dataset.crossRow=crossRow;
  });
 }
 const ro=new ResizeObserver(draw);ro.observe(root);ro.observe(flow);document.fonts.ready.then(draw);draw();
 holder._flowCleanup=()=>{ro.disconnect();cancelAnimationFrame(frame);};
}

import {mountFlow} from './flow.js';
const $=s=>document.querySelector(s), main=$('#main'), back=$('#back'), ix=$('#indexBtn'), dialog=$('#indexDialog');
async function zippedJson(path){const r=await fetch(path);if(!r.ok)throw Error('HTTP '+r.status);const bytes=new Uint8Array(await r.arrayBuffer());if(bytes[0]===31&&bytes[1]===139){if(!('DecompressionStream' in window))throw Error('يتطلب متصفحًا حديثًا');return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()}return JSON.parse(new TextDecoder().decode(bytes))}
const catalog=await zippedJson('data/catalog.json.gz');
const flowData=await zippedJson('data/flow.json.gz');
const b10Catalog=await zippedJson('data/b10-catalog.json.gz');
const b10Flow=await zippedJson('data/b10-flow.json.gz');
if(b10Flow.source!==b10Catalog.source_sha256)throw Error('B10 source mismatch');
if(flowData.source!==catalog.source_sha256)throw Error('source mismatch');
const metrics=await fetch('fonts/B00-font-metrics-3648-mova1.json').then(r=>r.json());
const family={'NotoNaskhArabic-Regular.ttf':'Naskh','DejaVuSans.ttf':'Deja','NotoSansCoptic-Regular.ttf':'Coptic'};
await Promise.all(Object.values(family).map(f=>document.fonts.load('22px '+f)));
const entries=[...catalog.hymnEntries.map(e=>({...e,sourceGroup:e.sourceGroup||(e.id==='b00-extra-after-22'?'رفع بخور عشية أحد الشعانين':e.id==='b00-extra-after-37'?'رفع بخور باكر أحد الشعانين':'ختام الكتاب')})),...b10Catalog.hymnEntries.map(e=>({...e,sourceGroup:e.sourceGroup||'ألحان البصخة المقدسة'}))], bookName='ألحان وقراءات سبت لعازر وأحد الشعانين', cache=new Map();
const b10BookName='ألحان البصخة المقدسة (مكتوبة بالهزات)';
const allFlows={...flowData.hymns,...b10Flow.hymns};
const markedEntries=entries.filter(e=>e.variants.marked);
const embedded=new URLSearchParams(location.search).get('embed')==='1';
if(embedded){document.body.classList.add('embedded');if(new URLSearchParams(location.search).get('theme')==='light')document.body.classList.add('light-embed');}
// Flutter's RTL platform-view slot can displace an iframe on wide layouts.
// Center just this same-origin frame in its already constrained application column.
if(embedded&&window.frameElement){const frame=window.frameElement;const centerFrame=()=>{if(!frame)return;frame.style.transform='';const r=frame.getBoundingClientRect();const offset=(parent.innerWidth-r.width)/2-r.left;if(Math.abs(offset)>0.5)frame.style.transform='translateX('+offset+'px)';};requestAnimationFrame(centerFrame);setTimeout(centerFrame,150);parent.addEventListener('resize',centerFrame);new ResizeObserver(centerFrame).observe(frame);}

let screen='home',cur=null,mode='plain',pg=1,readingSize=25,run=0,search='';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s).normalize('NFKC').replace(/[\u064B-\u065F\u0670ـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase();
const heading=(k,t,d='')=>'<div class="eyebrow">'+esc(k)+'</div><h1>'+esc(t)+'</h1>'+(d?'<p class="muted">'+esc(d)+'</p>':'');
function route(s,e=null,m='plain',p=1){screen=s;cur=e;mode=m;pg=p;window.scrollTo(0,0);render();}
function setHash(s){history.replaceState(null,'','#'+s)}
function btn(t,fn,cls=''){const b=document.createElement('button');b.className=cls;b.textContent=t;b.onclick=fn;return b}
function render(){document.body.dataset.screen=screen;let ticket=++run;back.hidden=screen==='home';ix.hidden=screen!=='book'&&screen!=='book10';const old=document.querySelector('#content');if(old?._flowCleanup)old._flowCleanup();main.replaceChildren();setHash(screen==='hymn'?'hymn/'+cur.id:screen==='book'?'book/'+pg:screen==='book10'?'book10/'+pg:screen);
 if(screen==='home'){
 main.innerHTML='<section class="hero">'+heading('هوس إيروف','خدمة الشماس','ألحان وقراءات الكنيسة القبطية الأرثوذكسية')+'</section><div class="cards" id="cards"></div>';
 const cards=$('#cards');const a=btn('',()=>route('list'),'card');a.innerHTML='<strong>ألحان بالهزات</strong><small>'+markedEntries.length+' لحنًا بالهزات • القبطي المعرّب</small>';cards.append(a);
 const b=btn('',()=>route('book',null,'marked',1),'card');b.innerHTML='<strong>كتب خدمة الشماس</strong><small>'+esc(bookName)+' • 164 صفحة</small>';cards.append(b);
 const c=btn('',()=>route('book10',null,'marked',13),'card');c.innerHTML='<strong>ألحان البصخة المقدسة</strong><small>93 صفحة</small>';cards.append(c);
 return}
 if(screen==='list'){main.innerHTML=heading('خدمة الشماس','ألحان بالهزات')+'<input class="search" type="search" placeholder="ابحث عن لحن…" aria-label="البحث عن لحن"><p class="muted" id="count"></p><div id="groups"></div>';let inp=$('.search');inp.value=search;inp.oninput=()=>{search=inp.value;drawList()};drawList();return}
 if(screen==='hymn'){
 main.innerHTML=heading((cur.variants.marked?'ألحان بالهزات':'الألحان')+' • '+cur.sourceGroup,cur.title)+'<div id="toolbar" class="toolbar"></div><div id="content"></div>';
 const bar=$('#toolbar'),content=$('#content');
 const hasPlain=!!cur.variants.arabized,hasArabic=cur.plainBlocks.some(x=>x.language==='arabic');
 const plain=btn('قبطي معرّب',()=>{mode='plain';render()},mode==='plain'&&hasPlain?'active':'');
 plain.disabled=!hasPlain;
 const marks=btn('بالهزات',()=>{mode='marked';render()},mode==='marked'?'active':'');marks.disabled=!cur.variants.marked;
 if(marks.disabled)marks.title='الهزات غير مطبوعة لهذا اللحن في المصدر';
 const translation=btn('العربي',()=>{mode='translation';render()},(mode==='translation'||(mode==='plain'&&!hasPlain))?'active':'');
 translation.disabled=!hasArabic; if(!hasArabic)translation.title='العربي غير متاح في المصدر';
 bar.append(plain,marks,translation);sizeControls(bar);
 if(mode==='marked')mountFlow(content,allFlows[cur.id],flowData.glyphs);
 else plainContent(content,cur,mode==='translation');
 const navigation=cur.variants.marked?markedEntries:entries;const pos=navigation.indexOf(cur),nav=document.createElement('div');nav.className='paging';const prev=btn('السابق',()=>route('hymn',navigation[pos-1],cur.variants.marked?'marked':'plain'));prev.disabled=pos===0;const next=btn('التالي',()=>route('hymn',navigation[pos+1],cur.variants.marked?'marked':'plain'));next.disabled=pos===navigation.length-1;nav.append(prev,next);if(!embedded)main.append(nav);return}
 if(screen==='book10'){
 main.innerHTML=heading('كتب خدمة الشماس',b10BookName)+'<div id="toolbar" class="toolbar"></div><div class="paging" id="paging"></div><div id="content"></div>';
 sizeControls($('#toolbar'));const p=$('#paging'),o=document.createElement('output'),prev=btn('السابقة',()=>route('book10',null,'marked',pg-1)),next=btn('التالية',()=>route('book10',null,'marked',pg+1));prev.disabled=pg===1;next.disabled=pg===93;o.textContent=pg+' / 93';p.append(prev,o,next);if(embedded)p.append(btn('الفهرس',()=>ix.click()));
 const inp=document.createElement('input');inp.type='number';inp.min=1;inp.max=93;inp.value=pg;inp.setAttribute('aria-label','انتقل إلى صفحة');inp.onchange=()=>route('book10',null,'marked',Math.max(1,Math.min(93,Number(inp.value)||1)));p.append(inp);
 const d=b10Flow.pages?.[pg],holder=$('#content');if(d?.items?.length)mountFlow(holder,d,flowData.glyphs);else{const msg=document.createElement('p');msg.className='muted';msg.textContent=d?.heading||'لا يوجد نص معتمد للعرض في هذه الصفحة';holder.append(msg)}return;
 }
 if(screen==='book'){
 main.innerHTML=heading('كتب خدمة الشماس',bookName)+'<div class="paging" id="paging"></div><div id="content"></div>';
 const p=$('#paging'),prev=btn('السابقة',()=>route('book',null,'marked',pg-1)),next=btn('التالية',()=>route('book',null,'marked',pg+1)),o=document.createElement('output');prev.disabled=pg===1;next.disabled=pg===164;o.textContent=pg+' / 164';p.append(prev,o,next);if(embedded)p.append(btn('الفهرس',()=>ix.click()));
 let inp=document.createElement('input');inp.type='number';inp.min=1;inp.max=164;inp.value=pg;inp.setAttribute('aria-label','انتقل إلى صفحة');inp.style.cssText='width:70px;padding:8px;background:#230a15;color:inherit;border:1px solid #593344;border-radius:10px';inp.onchange=()=>route('book',null,'marked',Math.max(1,Math.min(164,Number(inp.value)||1)));p.append(inp);
 const holder=$('#content');
 page(pg).then(d=>{if(ticket!==run)return;const w=widthNow();const layout=d.layouts[w];paint(holder,layout,layout.primitives.filter(x=>x.source!==null&&!(x.kind==='line'&&x.fill==='#999999')),0,layout.height,pg)}).catch(err=>{if(ticket===run)holder.textContent='تعذر فتح الصفحة. حاول مرة أخرى.'});return}
}
function drawList(){const value=norm(search),matches=markedEntries.filter(e=>!value||norm(e.title+' '+e.sourceGroup).includes(value)), groups=new Map();$('#count').textContent=matches.length+' لحن';const g=$('#groups');g.replaceChildren();for(const e of matches){if(!groups.has(e.sourceGroup))groups.set(e.sourceGroup,[]);groups.get(e.sourceGroup).push(e)}for(const [name,es]of groups){let box=document.createElement('section');box.className='group';let title=document.createElement('h2');title.textContent=name;box.append(title);for(const e of es){const b=btn('',()=>route('hymn',e,'marked'),'row');b.innerHTML='<span>'+esc(e.title)+'</span><span class="badge">'+(e.variants.marked?'هزات ومعرّب':e.variants.arabized?'معرّب':'عربي')+'</span>';box.append(b)}g.append(box)}}
function setReadingSize(next,where=null){
 const holder=document.querySelector('#content'),anchor=where!==null?document.elementFromPoint(innerWidth*.5,where)?.closest('.flow-token,.plain-flow p'):null;
 const before=anchor?.getBoundingClientRect().top;
 readingSize=Math.min(48,Math.max(16,next));main.style.setProperty('--reading-size',readingSize+'px');
 if(anchor&&before!=null)requestAnimationFrame(()=>{if(anchor.isConnected)window.scrollBy(0,anchor.getBoundingClientRect().top-before)});
}
function sizeControls(bar){const a=btn('A−',()=>setReadingSize(readingSize-2,innerHeight*.5));a.setAttribute('aria-label','تصغير النص');const b=btn('A+',()=>setReadingSize(readingSize+2,innerHeight*.5));b.setAttribute('aria-label','تكبير النص');bar.append(a,b)}
let pinch=null;
function dist(t){return Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)}
document.addEventListener('touchstart',e=>{if(e.touches.length===2&&e.target.closest('#content')){e.preventDefault();pinch={dist:dist(e.touches),size:readingSize};}},{passive:false,capture:true});
document.addEventListener('touchmove',e=>{if(pinch&&e.touches.length===2&&pinch.dist){e.preventDefault();setReadingSize(pinch.size*dist(e.touches)/pinch.dist,(e.touches[0].clientY+e.touches[1].clientY)/2)}},{passive:false,capture:true});
main.addEventListener('touchend',()=>{pinch=null},{passive:true});main.addEventListener('touchcancel',()=>{pinch=null},{passive:true});
main.addEventListener('wheel',e=>{if((e.ctrlKey||e.metaKey)&&e.target.closest('#content')){e.preventDefault();setReadingSize(readingSize*Math.exp(-e.deltaY*.012),e.clientY)}},{passive:false});
main.addEventListener('gesturestart',e=>{if(e.target.closest('#content')){e.preventDefault();pinch={size:readingSize}}},{passive:false});
main.addEventListener('gesturechange',e=>{if(pinch?.size){e.preventDefault();setReadingSize(pinch.size*e.scale,innerHeight*.5)}},{passive:false});
main.addEventListener('gestureend',()=>{pinch=null});
let parentPinchSize=null;
// Touches intercepted by Flutter's platform-view host are forwarded from the same origin only.
window.addEventListener('message',e=>{
 if(!embedded||e.origin!==location.origin||e.source!==parent||typeof e.data!=='string'||!e.data.startsWith('hos-hazzat-pinch:'))return;
 let msg;try{msg=JSON.parse(e.data.slice('hos-hazzat-pinch:'.length))}catch{return}
 if(msg.phase==='start'){parentPinchSize=readingSize;return;}
 if(msg.phase==='end'){parentPinchSize=null;return;}
 if(msg.phase==='move'&&parentPinchSize!=null&&Number.isFinite(msg.scale))setReadingSize(parentPinchSize*msg.scale,Number.isFinite(msg.y)?msg.y:innerHeight*.5);
 if(msg.phase==='wheel'&&Number.isFinite(msg.scale))setReadingSize(readingSize*msg.scale,Number.isFinite(msg.y)?msg.y:innerHeight*.5);
});

function plainContent(holder,e,translation){
 const area=document.createElement('section');area.className='plain-flow';area.dir='rtl';
 const parts=e.plainBlocks.filter(b=>translation?b.language==='arabic':!(e.variants.arabized&&b.language==='arabic'&&b.source.role==='translation'));
 let text=parts.flatMap(b=>b.lines).join(' ').replace(/\s+/g,' ').trim();
 for(const part of text.split(/(?=❖)/).filter(x=>x.trim())){const paragraph=document.createElement('p');paragraph.textContent=part.trim();area.append(paragraph)}
 holder.append(area);
 if(e.refrain?.id){const ref=entries.find(x=>x.id===e.refrain.id);if(ref)holder.append(btn('المرد المشترك',()=>route('hymn',ref)))}
}
function page(p){const first=1+Math.floor((p-1)/10)*10;if(!cache.has(first))cache.set(first,zippedJson('data/pages-'+String(first).padStart(3,'0')+'.json.gz'));return cache.get(first).then(g=>{if(!g[p])throw Error('page '+p);return g[p]})}
function widthNow(){return innerWidth>=1100?'1280':'390'}
async function renderMarked(holder,e,ticket){const w=widthNow(),sels=(catalog.renderSelectionsStaging[e.id]||[]).filter(s=>String(s.width)===w);try{for(const s of sels){const d=await page(s.pdf_page);if(ticket!==run)return;const l=d.layouts[w];paint(holder,l,s.primitive_indices.map(i=>l.primitives[i]),Math.max(0,s.min_y-14),Math.min(l.height,s.max_y+16),s.pdf_page)}}catch(err){if(ticket===run)holder.append(document.createTextNode('تعذر تحميل جزء من العرض.'))}}
const color=c=>c==='black'||!c?'#f4e8d3':c==='white'?'#fff':/^#(?:[0-9a-f]{6})$/i.test(c)&&parseInt(c.slice(1),16)<0x999999?'#c2aaa1':c;
function paint(holder,l,ops,y0,y1,p){const wrap=document.createElement('div');wrap.className='canvas-wrap';const can=document.createElement('canvas');can.setAttribute('role','img');can.setAttribute('aria-label','عرض نص وهزات صفحة المصدر '+p);const dpr=Math.min(devicePixelRatio||1,2),h=Math.max(1,y1-y0);can.width=Math.ceil(l.width*dpr);can.height=Math.ceil(h*dpr);can.style.aspectRatio=l.width+'/'+h;wrap.append(can);holder.append(wrap);const c=can.getContext('2d');c.scale(dpr,dpr);c.translate(0,-y0);for(const o of ops){c.strokeStyle=color(o.outline||o.fill);c.fillStyle=color(o.fill);c.lineWidth=o.width||1;c.lineJoin=o.joint==='curve'?'round':'miter';c.lineCap='butt';if(o.kind==='text'){let f=family[o.font],m=metrics.fonts[o.font]?.pil_metrics_by_size[o.font_size];if(!f||!m)throw Error('unverified font');c.font=o.font_size+'px '+f;c.textAlign='left';c.textBaseline='alphabetic';c.direction=o.direction==='rtl'?'rtl':'ltr';c.fillText(o.text,o.xy[0],o.xy[1]+m.ascent_px);continue}c.beginPath();if(o.kind==='line'||o.kind==='polygon'){let pts=o.points;if(!pts.length)continue;c.moveTo(...pts[0]);for(let p of pts.slice(1))c.lineTo(...p);if(o.kind==='polygon'){c.closePath();if(o.fill)c.fill();if(o.outline)c.stroke()}else c.stroke();continue}let [x,y,X,Y]=o.bbox;if(o.kind==='arc'){let start=o.start*Math.PI/180,end=o.end*Math.PI/180;if(end<start)end+=2*Math.PI;c.ellipse((x+X)/2,(y+Y)/2,(X-x)/2,(Y-y)/2,0,start,end);c.stroke()}else if(o.kind==='ellipse'||o.kind==='rectangle'){if(o.kind==='ellipse')c.ellipse((x+X)/2,(y+Y)/2,(X-x)/2,(Y-y)/2,0,0,Math.PI*2);else c.rect(x,y,X-x,Y-y);if(o.fill)c.fill();if(o.outline)c.stroke()}}}
back.onclick=()=>route(screen==='hymn'?'list':'home');$('#homeBtn').onclick=()=>route('home');$('#closeIndex').onclick=()=>dialog.close();
ix.onclick=()=>{const box=$('#indexList');box.replaceChildren();const is10=screen==='book10';for(const i of (is10?b10Catalog.index:catalog.index)){const p=i.pdf_page||i.segments?.[0]?.pdf_page||Math.max(1,i.printedPage+1);const b=btn('',()=>{dialog.close();route(is10?'book10':'book',null,'marked',p)},'row');b.innerHTML='<span>'+esc(i.title)+'</span><span class="badge">'+i.printedPage+'</span>';box.append(b)}dialog.showModal()};
function readHash(){const hash=location.hash.slice(1);if(embedded&&hash==="book10/1"&&screen==="home"){route("book10",null,"marked",13);return;}if(hash.startsWith('hymn/')){const e=entries.find(x=>x.id===hash.split('/')[1]);if(e)route('hymn',e,e.variants.marked?'marked':'plain');else route('list')}else if(hash.startsWith('book10/'))route('book10',null,'marked',Math.max(1,Math.min(93,Number(hash.split('/')[1])||1)));else if(hash.startsWith('book/'))route('book',null,'marked',Math.max(1,Math.min(164,Number(hash.split('/')[1])||1)));else if(hash==='list')route('list');else route('home')}
addEventListener('hashchange',readHash);readHash();

(() => {
  if (window.top !== window.self || !('serviceWorker' in navigator)) return;
  const b=document.createElement('button'); b.id='offline-status'; b.textContent='حفظ للأوفلاين'; b.type='button';
  b.title='تنزيل الصلوات والقراءات للعمل بدون الإنترنت'; document.body.appendChild(b);
  let reg=null, pending=null, switchRequested=false;
  const hadController=!!navigator.serviceWorker.controller, opened=Date.now();
  let reloading=false, reloadReady=false;
  const showWaiting=()=>setTimeout(()=>{if(reg?.waiting){pending=reg.waiting;b.textContent='تحديث جاهز — افتحه دلوقتي';b.disabled=false;}},500);
  navigator.serviceWorker.addEventListener('message',({data:d})=>{
    if(!d||d.source!=='hos-erof-offline'||pending||reloadReady)return;
    if(d.status==='progress'){b.textContent='جاري الحفظ '+d.done+' / '+d.total;b.disabled=true;}
    if(d.status==='complete'){b.textContent='جاهز أوفلاين ✓';b.disabled=false;}
    if(d.status==='missing'){b.textContent='حفظ للأوفلاين';b.disabled=false;}
    if(d.status==='error'){b.textContent='تعذّر الحفظ — حاول تاني';b.disabled=false;}
  });
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(reloading)return;
    pending=null;
    if(switchRequested||(hadController&&Date.now()-opened<60000)){reloading=true;location.reload();}
    else if(hadController){reloadReady=true;b.textContent='تحديث جاهز — افتحه دلوقتي';b.disabled=false;}
    else {navigator.serviceWorker.ready.then(r=>r.active?.postMessage({type:'CHECK'}));}
  });
  const ready=navigator.serviceWorker.register('sw.js',{scope:'./',updateViaCache:'none'}).then(async r=>{
    reg=r;showWaiting();
    r.addEventListener('updatefound',()=>r.installing?.addEventListener('statechange',showWaiting));
    const current=await navigator.serviceWorker.ready;
    if(!pending)current.active?.postMessage({type:'CHECK'});
    r.update().catch(()=>{});return current;
  }).catch(()=>{b.textContent='الأوفلاين غير متاح';b.disabled=true;});
  b.addEventListener('click',async()=>{
    if(reloadReady){location.reload();return;}
    if(pending){switchRequested=true;pending.postMessage({type:'ACTIVATE'});return;}
    const r=await ready;if(!r)return;b.disabled=true;b.textContent='جاري الحفظ…';r.active.postMessage({type:'CACHE_ALL'});
  });
})();
(() => {
  if (window.top !== window.self || !('serviceWorker' in navigator)) return;
  const b=document.createElement('button'); b.id='offline-status'; b.textContent='حفظ للأوفلاين'; b.type='button';
  b.title='تنزيل الصلوات والقراءات للعمل بدون الإنترنت';
  document.body.appendChild(b);
  let ready;
  navigator.serviceWorker.addEventListener('message',({data:d})=>{
    if(!d || d.source!=='hos-erof-offline') return;
    if(d.status==='progress'){b.textContent='جاري الحفظ '+d.done+' / '+d.total; b.disabled=true;}
    if(d.status==='complete'){b.textContent='جاهز أوفلاين ✓';b.disabled=false;}
    if(d.status==='missing'){b.textContent='حفظ للأوفلاين';b.disabled=false;}
    if(d.status==='error'){b.textContent='تعذّر الحفظ — حاول تاني';b.disabled=false;}
  });
  ready=navigator.serviceWorker.register('sw.js',{scope:'./'}).then(()=>navigator.serviceWorker.ready).then(r=>{r.active.postMessage({type:'CHECK'});return r;}).catch(()=>{b.textContent='الأوفلاين غير متاح';b.disabled=true;});
  b.addEventListener('click',async()=>{const r=await ready;if(!r)return;b.disabled=true;b.textContent='جاري الحفظ…';r.active.postMessage({type:'CACHE_ALL'});});
})();
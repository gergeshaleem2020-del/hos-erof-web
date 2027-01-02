(() => {
  if (window.top !== window.self || !('serviceWorker' in navigator)) {
    // Google Sites embeds cannot register the offline service worker.
    // Fetch the official version probe and refresh the embedded app itself.
    window.hosCheckContent=async()=>{
      const release=new URL('updates/web-release.json',document.baseURI);
      release.searchParams.set('check',Date.now().toString());
      const response=await fetch(release,{cache:'no-store'});
      if(!response.ok)throw Error('release unavailable');
      const data=await response.json();
      if(!/^[0-9a-f]{24}$/.test(data.version))throw Error('invalid release');
      if(data.version===window.__hosWebVersion)return 'الداتا محدثة';
      const next=new URL(location.href);next.searchParams.set('hosrev',data.version);
      setTimeout(()=>location.replace(next.href),600);
      return 'جاري فتح النسخة المحدثة';
    };
    return;
  }
  const b=document.createElement('button'); b.id='offline-status'; b.textContent='حفظ للأوفلاين'; b.type='button';
  b.title='تنزيل الصلوات والقراءات للعمل بدون الإنترنت'; document.body.appendChild(b);
  let reg=null, pending=null, switchRequested=false;
  const hadController=!!navigator.serviceWorker.controller;
  let reloading=false;
  const showWaiting=()=>{
    const waiting=reg?.waiting;
    if(!waiting || waiting===pending)return;
    pending=waiting;
    b.textContent='تحديث جاهز — افتحه دلوقتي';
    b.disabled=false;
  };
  // Browser updatefound can be delivered to a different tab. Checking the
  // local registration state does not request the network.
  setInterval(showWaiting,2000);
  window.addEventListener('focus',showWaiting);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)showWaiting();});
  navigator.serviceWorker.addEventListener('message',({data:d})=>{
    if(!d||d.source!=='hos-erof-offline')return;
    if(d.status==='blocked'){switchRequested=false;b.textContent='اقفل تبويبات التطبيق التانية وجرب التحديث';b.disabled=false;return;}
    if(pending)return;
    if(d.status==='progress'){b.textContent='جاري الحفظ '+d.done+' / '+d.total;b.disabled=true;}
    if(d.status==='complete'){b.textContent='جاهز أوفلاين ✓';b.disabled=false;}
    if(d.status==='missing'){b.textContent='حفظ للأوفلاين';b.disabled=false;}
    if(d.status==='error'){b.textContent='تعذّر الحفظ — حاول تاني';b.disabled=false;}
  });
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(reloading)return;
    pending=null;
    if(switchRequested||hadController){reloading=true;location.reload();}
    else {navigator.serviceWorker.ready.then(r=>r.active?.postMessage({type:'CHECK'}));}
  });
  const ready=navigator.serviceWorker.register('sw.js',{scope:'./',updateViaCache:'none'}).then(async r=>{
    reg=r;showWaiting();
    r.addEventListener('updatefound',()=>r.installing?.addEventListener('statechange',()=>setTimeout(showWaiting,200)));
    const current=await navigator.serviceWorker.ready;
    if(!pending)current.active?.postMessage({type:'CHECK'});
    r.update().catch(()=>{});return current;
  }).catch(()=>{b.textContent='الأوفلاين غير متاح';b.disabled=true;});
  window.hosCheckContent=async()=>{
    const r=await ready;
    if(!r)throw Error('worker unavailable');
    await r.update();
    showWaiting();
    if(pending)return 'تحديث جاهز. افتحه من زر التحديث بعد إنهاء القراءة';
    if(r.installing)return 'جاري تجهيز التحديث. سيظهر زر التحديث عند اكتماله';
    return 'لم يتم العثور على تحديث جديد';
  };
  b.addEventListener('click',async()=>{
    showWaiting();
    if(pending){switchRequested=true;b.disabled=true;pending.postMessage({type:'ACTIVATE'});return;}
    const r=await ready;if(!r)return;b.disabled=true;b.textContent='جاري الحفظ…';r.active.postMessage({type:'CACHE_ALL'});
  });
})();
// Regulations page: shows the Kazakh document for KZ, the Russian one for RU/EN (no official English version)
(function(){
  const UI={"ru": {"back": "На главную", "sub": "Официальный документ на сезон 2026–2027. Согласовано с центром «Астана дарыны», утверждено AZ GROUP LLC.", "dl_ru": "Скачать PDF · русский", "dl_kk": "Скачать PDF · казахский", "page": "Страница", "note": "", "title": "Положение об олимпиаде"}, "kk": {"back": "Басты бетке", "sub": "2026–2027 маусымына арналған ресми құжат. «Астана дарыны» орталығымен келісілген, AZ GROUP LLC бекіткен.", "dl_ru": "PDF жүктеу · орыс тілі", "dl_kk": "PDF жүктеу · қазақ тілі", "page": "Бет", "note": "", "title": "Олимпиада туралы ереже"}, "en": {"back": "Back to home", "sub": "Official document for the 2026–2027 season, agreed with the “Astana Daryny” centre and approved by AZ GROUP LLC.", "dl_ru": "Download PDF · Russian", "dl_kk": "Download PDF · Kazakh", "page": "Page", "note": "The official document is published in Kazakh and Russian. The Russian version is shown below.", "title": "Olympiad regulations"}};
  const NAV={"ru":{"n_about":"Об олимпиаде","n_doc":"Положение","n_res":"Результаты","n_stages":"Этапы","n_format":"Формат","n_prizes":"Призы","n_faq":"Вопросы"},"kk":{"n_about":"Олимпиада туралы","n_doc":"Ереже","n_res":"Нәтижелер","n_stages":"Кезеңдер","n_format":"Формат","n_prizes":"Жүлделер","n_faq":"Сұрақтар"},"en":{"n_about":"About","n_doc":"Regulations","n_res":"Results","n_stages":"Stages","n_format":"Format","n_prizes":"Prizes","n_faq":"FAQ"}};
  for(const k in NAV)Object.assign(UI[k],NAV[k]);
  const root=document.documentElement,key=root.dataset.store;
  function set(l){
    if(!UI[l])l='ru';
    const doc=l==='kk'?'kk':'ru';
    document.querySelectorAll('[data-doc]').forEach(e=>e.hidden=e.dataset.doc!==doc);
    document.querySelectorAll('[data-ui]').forEach(e=>{const v=UI[l][e.dataset.ui];e.textContent=v;if(e.dataset.ui==='note')e.hidden=!v});
    document.querySelectorAll('[data-dl]').forEach(a=>a.classList.toggle('main',a.dataset.dl===doc));
    document.querySelectorAll('.lang button').forEach(b=>b.classList.toggle('on',b.dataset.lang===l));
    root.lang=l;document.title=UI[l].title+' — '+document.title.split(' — ').slice(1).join(' — ');
    try{localStorage.setItem(key,l)}catch(e){}
  }
  document.querySelectorAll('.lang button').forEach(b=>b.addEventListener('click',()=>set(b.dataset.lang)));
  let l=new URLSearchParams(location.search).get('lang');
  if(!l){try{l=localStorage.getItem(key)}catch(e){}}
  set(l||'ru');

  // A page image that failed to load (dropped connection, server restart during a deploy, a browser that
  // can't decode AVIF) used to stay broken until a manual reload. Retry it twice: drop the AVIF <source>
  // so the WebP candidates are used, and add ?r=N so a cached failed response is not reused.
  function retry(img){
    const n=+(img.dataset.retry||0);
    if(n>=2)return;
    img.dataset.retry=n+1;
    setTimeout(()=>{
      const pic=img.parentElement;
      if(pic&&pic.tagName==='PICTURE')pic.querySelectorAll('source').forEach(s=>s.remove());
      const bust=u=>{u=u.replace(/[?&]r=\d+$/,'');return u+(u.includes('?')?'&':'?')+'r='+(n+1)};
      if(img.srcset)img.srcset=img.srcset.split(',').map(c=>{const [u,w]=c.trim().split(/\s+/);return bust(u)+(w?' '+w:'')}).join(', ');
      img.src=bust(img.getAttribute('src'));
    },1000*(n+1));
  }
  document.querySelectorAll('.pages img').forEach(img=>{
    img.addEventListener('error',()=>retry(img));
    if(img.complete&&img.currentSrc&&!img.naturalWidth)retry(img); // failed before this script ran
  });
})();

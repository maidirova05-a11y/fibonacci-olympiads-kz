// Регистрация на олимпиаду: этап → анкета → оферта → «Завершить» → оплата → загрузка чека.
// Один и тот же файл в atlantia-olympiads-kz и fibonacci-olympiads-kz; всё, что отличается (направления, поля анкеты,
// оферты, ссылки на оплату), — в assets/reg-config.js. Анкеты и чеки уходят в API сайта AZ Group (общая база, РК)
// и проверяются в админке www.azgroup.kz/admin → «Олимпиады». Секрет для загрузки чека хранится только в этом браузере.
(function(){
  'use strict';
  const C=window.REG_CONFIG;
  const app=document.getElementById('reg');
  if(!C||!app)return;
  const root=document.documentElement,store=root.dataset.store||'reg-lang';
  const SAVED=store.replace(/-lang$/,'')+'-regs';
  const MAX_BYTES=900*1024;
  const PHONE_RE=/^[\d\s()+-]{10,20}$/,EMAIL_RE=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const UI={
    ru:{title:'Регистрация',back:'На главную',steps:['Этап','Анкета','Оферта','Оплата и чек'],track:'Направление',stage:'Этап олимпиады',next:'Далее',change:'Изменить',
      form:'Анкета участника',req:'обязательно',offer:'Публичная оферта',offerRead:'Перед завершением регистрации прочитайте условия оферты.',offerOpen:'Открыть текст оферты',
      offerPending:'Текст оферты для этого этапа скоро будет опубликован здесь. До этого регистрация принимается, условия уточнит менеджер.',
      accept:'Я прочитал(а) оферту и принимаю её условия. Как законный представитель участника согласен(на) на обработку его персональных данных для участия в олимпиаде.',
      finish:'Завершить регистрацию',sending:'Отправляем…',
      e_req:'Заполните поле',e_phone:'Проверьте номер телефона',e_email:'Проверьте e-mail',e_checks:'Выберите хотя бы один вариант',e_offer:'Примите условия оферты',e_check:'Проверьте отмеченные поля',
      e_many:'Слишком много регистраций с этого устройства, попробуйте позже.',e_fail:'Не удалось отправить. Проверьте интернет и попробуйте ещё раз или напишите нам в WhatsApp.',
      done:n=>'Регистрация №'+n+' принята',payKaspi:n=>'Оплатите участие через Kaspi. В комментарии к платежу укажите ФИО участника и номер регистрации '+n+'.',
      payPartner:'Оплата этого этапа — на сайте организатора. Нажмите кнопку, оплатите участие и вернитесь на эту страницу, чтобы загрузить чек.',
      payPending:'Ссылку на оплату пришлёт менеджер в WhatsApp. После оплаты загрузите чек здесь.',
      btnKaspi:'Оплатить через Kaspi',btnPartner:'Перейти к оплате',
      rDone:'Чек получен. Если ошиблись файлом — загрузите другой.',rAgain:'Загрузить другой файл',rTitle:'После оплаты загрузите чек',rHint:'Скриншот или PDF чека об оплате. Менеджер проверит его и подтвердит участие.',rChoose:'Файл чека',rSend:'Отправить чек',
      rType:'Нужна фотография (JPG, PNG) или PDF',rSize:'Файл слишком большой: сделайте скриншот чека или сохраните PDF до 900 КБ',rFail:'Не удалось загрузить чек. Попробуйте ещё раз или отправьте его в WhatsApp.',
      rBad:'Ссылка для загрузки чека устарела. Напишите нам в WhatsApp — менеджер поможет.',
      st:{new:'Ждём оплату и чек',receipt:'Чек получен и ждёт проверки',confirmed:'Оплата подтверждена — участие подтверждено',rejected:'Чек отклонён',cancelled:'Регистрация отменена',spam:'Регистрация отменена'},
      rejected:r=>'Менеджер отклонил чек'+(r?': '+r:'')+'. Загрузите другой файл.',
      link:'Сохраните ссылку — по ней можно вернуться и загрузить чек позже (с этого или другого устройства):',copy:'Скопировать',copied:'Скопировано',
      another:'Зарегистрировать ещё одного участника',mine:'Ваши регистрации на этом устройстве',open:'Открыть',wa:'Вопросы? Напишите в WhatsApp'},
    kk:{title:'Тіркелу',back:'Басты бетке',steps:['Кезең','Сауалнама','Ұсыныс','Төлем және түбіртек'],track:'Бағыт',stage:'Олимпиада кезеңі',next:'Әрі қарай',change:'Өзгерту',
      form:'Қатысушы сауалнамасы',req:'міндетті',offer:'Қоғамдық ұсыныс',offerRead:'Тіркеуді аяқтамас бұрын ұсыныс шарттарымен танысыңыз.',offerOpen:'Ұсыныс мәтінін ашу',
      offerPending:'Осы кезеңге арналған ұсыныс мәтіні жақын арада осында жарияланады. Оған дейін тіркеу қабылданады, шарттарды менеджер нақтылайды.',
      accept:'Ұсыныспен таныстым және оның шарттарын қабылдаймын. Қатысушының заңды өкілі ретінде олимпиадаға қатысу үшін оның дербес деректерін өңдеуге келісемін.',
      finish:'Тіркеуді аяқтау',sending:'Жіберілуде…',
      e_req:'Өрісті толтырыңыз',e_phone:'Телефон нөмірін тексеріңіз',e_email:'E-mail мекенжайын тексеріңіз',e_checks:'Кемінде бір нұсқаны таңдаңыз',e_offer:'Ұсыныс шарттарын қабылдаңыз',e_check:'Белгіленген өрістерді тексеріңіз',
      e_many:'Осы құрылғыдан тым көп тіркеу, кейінірек қайталаңыз.',e_fail:'Жіберу мүмкін болмады. Интернетті тексеріп, қайталаңыз немесе WhatsApp-қа жазыңыз.',
      done:n=>'№'+n+' тіркеу қабылданды',payKaspi:n=>'Қатысуды Kaspi арқылы төлеңіз. Төлемге пікірде қатысушының аты-жөні мен '+n+' тіркеу нөмірін көрсетіңіз.',
      payPartner:'Бұл кезеңнің төлемі — ұйымдастырушының сайтында. Батырманы басып, төлеп, түбіртекті жүктеу үшін осы бетке оралыңыз.',
      payPending:'Төлем сілтемесін менеджер WhatsApp арқылы жібереді. Төлегеннен кейін түбіртекті осында жүктеңіз.',
      btnKaspi:'Kaspi арқылы төлеу',btnPartner:'Төлемге өту',
      rDone:'Түбіртек алынды. Файлды қате жіберсеңіз — басқасын жүктеңіз.',rAgain:'Басқа файлды жүктеу',rTitle:'Төлегеннен кейін түбіртекті жүктеңіз',rHint:'Төлем түбіртегінің скриншоты немесе PDF. Менеджер тексеріп, қатысуды растайды.',rChoose:'Түбіртек файлы',rSend:'Түбіртекті жіберу',
      rType:'Фотосурет (JPG, PNG) немесе PDF қажет',rSize:'Файл тым үлкен: түбіртектің скриншотын жасаңыз немесе 900 КБ-тан аспайтын PDF сақтаңыз',rFail:'Түбіртекті жүктеу мүмкін болмады. Қайталаңыз немесе WhatsApp арқылы жіберіңіз.',
      rBad:'Түбіртек жүктеу сілтемесі ескірген. WhatsApp-қа жазыңыз — менеджер көмектеседі.',
      st:{new:'Төлем мен түбіртекті күтеміз',receipt:'Түбіртек алынды, тексерілуде',confirmed:'Төлем расталды — қатысу расталды',rejected:'Түбіртек қабылданбады',cancelled:'Тіркеу жойылды',spam:'Тіркеу жойылды'},
      rejected:r=>'Менеджер түбіртекті қабылдамады'+(r?': '+r:'')+'. Басқа файл жүктеңіз.',
      link:'Сілтемені сақтаңыз — ол арқылы кейін оралып, түбіртекті жүктеуге болады (осы немесе басқа құрылғыдан):',copy:'Көшіру',copied:'Көшірілді',
      another:'Тағы бір қатысушыны тіркеу',mine:'Осы құрылғыдағы тіркеулеріңіз',open:'Ашу',wa:'Сұрақтар бар ма? WhatsApp-қа жазыңыз'},
    en:{title:'Registration',back:'Back to home',steps:['Stage','Form','Offer','Payment & receipt'],track:'Track',stage:'Olympiad stage',next:'Next',change:'Change',
      form:'Participant form',req:'required',offer:'Public offer',offerRead:'Please read the terms of the offer before completing your registration.',offerOpen:'Open the offer',
      offerPending:'The offer for this stage will be published here soon. Registrations are accepted in the meantime; a manager will confirm the terms.',
      accept:'I have read the offer and accept its terms. As the participant’s legal representative, I consent to the processing of their personal data for the olympiad.',
      finish:'Complete registration',sending:'Sending…',
      e_req:'Please fill in this field',e_phone:'Please check the phone number',e_email:'Please check the e-mail',e_checks:'Choose at least one option',e_offer:'Please accept the offer',e_check:'Please check the highlighted fields',
      e_many:'Too many registrations from this device, please try again later.',e_fail:'Could not send. Check your connection and try again, or message us on WhatsApp.',
      done:n=>'Registration No. '+n+' received',payKaspi:n=>'Pay for participation via Kaspi. In the payment comment, include the participant’s name and registration number '+n+'.',
      payPartner:'Payment for this stage is made on the organiser’s website. Click the button, pay and come back to this page to upload the receipt.',
      payPending:'A manager will send you the payment link on WhatsApp. After paying, upload the receipt here.',
      btnKaspi:'Pay via Kaspi',btnPartner:'Go to payment',
      rDone:'Receipt received. If you sent the wrong file, upload another one.',rAgain:'Upload another file',rTitle:'After paying, upload the receipt',rHint:'A screenshot or PDF of the payment receipt. A manager will check it and confirm your place.',rChoose:'Receipt file',rSend:'Send receipt',
      rType:'Please upload a photo (JPG, PNG) or a PDF',rSize:'The file is too large: take a screenshot of the receipt or save a PDF under 900 KB',rFail:'Could not upload the receipt. Please try again or send it via WhatsApp.',
      rBad:'This upload link has expired. Message us on WhatsApp and a manager will help.',
      st:{new:'Waiting for payment and receipt',receipt:'Receipt received, being checked',confirmed:'Payment confirmed — your place is confirmed',rejected:'Receipt rejected',cancelled:'Registration cancelled',spam:'Registration cancelled'},
      rejected:r=>'The manager rejected the receipt'+(r?': '+r:'')+'. Please upload another file.',
      link:'Save this link — you can come back and upload the receipt later (from this or another device):',copy:'Copy',copied:'Copied',
      another:'Register another participant',mine:'Your registrations on this device',open:'Open',wa:'Questions? Message us on WhatsApp'}
  };
  let lang='ru';
  const T=()=>UI[lang];
  const L=o=>o==null?'':typeof o==='string'?o:(o[lang]||o.ru||'');

  /* ── DOM ─────────────────────────────────────────────────────────── */
  function h(tag,attrs,...kids){
    const e=document.createElement(tag);
    for(const k in attrs||{}){
      const v=attrs[k];
      if(v==null||v===false)continue;
      if(k==='class')e.className=v;
      else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);
      else if(k==='text')e.textContent=v;
      else e.setAttribute(k,v===true?'':v);
    }
    for(const c of kids.flat()){if(c==null||c===false)continue;e.append(c instanceof Node?c:document.createTextNode(String(c)))}
    return e;
  }
  const safeUrl=u=>typeof u==='string'&&/^(https:\/\/|\/(?!\/))/.test(u)?u:'';

  /* ── сохранённые регистрации (этот браузер) ──────────────────────── */
  const readSaved=()=>{try{const a=JSON.parse(localStorage.getItem(SAVED)||'[]');return Array.isArray(a)?a.filter(x=>x&&x.id&&x.token):[]}catch(e){return[]}};
  const writeSaved=a=>{try{localStorage.setItem(SAVED,JSON.stringify(a.slice(0,10)))}catch(e){}};
  function remember(r){writeSaved([r,...readSaved().filter(x=>x.id!==r.id)])}
  const returnLink=r=>location.origin+location.pathname+'#r='+r.id+'.'+r.token+'.'+r.track+'.'+r.stage;

  /* ── API ─────────────────────────────────────────────────────────── */
  async function api(path,body){
    const isForm=body instanceof FormData;
    const res=await fetch(C.api+path,{method:'POST',headers:isForm?{Accept:'application/json'}:{'Content-Type':'application/json',Accept:'application/json'},body:isForm?body:JSON.stringify(body)});
    let data=null;try{data=await res.json()}catch(e){}
    return {ok:res.ok,status:res.status,data};
  }
  function visit(){
    const out={lang,referrer:document.referrer||undefined};
    try{
      const q=new URLSearchParams(location.search),u={};
      for(const k of ['source','medium','campaign','term','content'])if(q.get('utm_'+k))u[k]=q.get('utm_'+k).slice(0,200);
      if(Object.keys(u).length)out.utm=u;
    }catch(e){}
    return out;
  }

  /* ── состояние ───────────────────────────────────────────────────── */
  const tracks=C.tracks,stages=C.stages;
  const q=new URLSearchParams(location.search);
  const S={view:'choose',track:tracks.some(t=>t.id===q.get('track'))?q.get('track'):tracks[0].id,stage:stages.some(s=>s.id===q.get('stage'))?q.get('stage'):'',
    values:{},errors:{},accepted:false,sending:false,error:'',current:null};
  const flow=()=>C.flows[S.track+':'+S.stage]||C.flows['*:'+S.stage];

  function stepper(active){
    return h('ol',{class:'r-steps'},T().steps.map((s,i)=>h('li',{class:i<active?'done':i===active?'on':'','aria-current':i===active?'step':null},h('b',null,i+1),h('span',null,s))));
  }

  /* ── шаг 1: этап ─────────────────────────────────────────────────── */
  function viewChoose(){
    const saved=readSaved();
    const kids=[stepper(0)];
    if(saved.length){
      kids.push(h('section',{class:'r-card r-mine'},h('h2',null,T().mine),
        h('ul',null,saved.map(r=>h('li',null,
          h('span',null,h('b',null,'№'+r.id+' · '+(r.name||'')),h('small',null,[L(tracks.find(t=>t.id===r.track)?.name),L(stages.find(s=>s.id===r.stage)?.name)].filter(Boolean).join(' · '))),
          h('button',{class:'btn',type:'button',onclick:()=>openSaved(r)},T().open))))));
    }
    if(tracks.length>1){
      kids.push(h('fieldset',{class:'r-card'},h('legend',null,T().track),h('div',{class:'r-options'},tracks.map(t=>option('track',t)))));
    }
    kids.push(h('fieldset',{class:'r-card'},h('legend',null,T().stage),h('div',{class:'r-options'},stages.map(s=>option('stage',s)))));
    kids.push(h('div',{class:'r-actions'},h('button',{class:'btn btn-pri',type:'button',disabled:!S.stage,onclick:()=>{S.view='form';S.errors={};S.error='';render(true)}},T().next,' →')));
    return kids;
  }
  function option(kind,o){
    const id='r-'+kind+'-'+o.id;
    return h('label',{class:'r-option',for:id},
      h('input',{type:'radio',name:kind,id,value:o.id,checked:S[kind]===o.id,onchange:()=>{S[kind]=o.id;render()}}),
      h('span',null,h('b',null,L(o.name)),o.desc&&h('small',null,L(o.desc))));
  }

  /* ── шаг 2–3: анкета и оферта ────────────────────────────────────── */
  function field(f){
    const id='f-'+f.key,err=S.errors[f.key],v=S.values[f.key];
    const lab=h('span',{class:'r-label'},L(f.label),f.required?h('i',{'aria-hidden':'true'},' *'):h('em',null,''));
    const common={id,name:f.key,'aria-invalid':err?'true':null,'aria-describedby':err?id+'-err':(f.hint?id+'-hint':null),required:f.required||null};
    const set=e=>{S.values[f.key]=e.target.value;if(S.errors[f.key]){delete S.errors[f.key];e.target.removeAttribute('aria-invalid');const m=document.getElementById(id+'-err');if(m)m.remove()}};
    let ctl;
    if(f.type==='select'){
      ctl=h('select',{...common,onchange:set},h('option',{value:''},'—'),f.options.map(o=>h('option',{value:o.ru,selected:v===o.ru},L(o))));
    }else if(f.type==='checks'){
      const cur=new Set(Array.isArray(v)?v:[]);
      const toggle=(o,on)=>{
        const set2=new Set(Array.isArray(S.values[f.key])?S.values[f.key]:[]);
        if(on)set2.add(o.ru);else set2.delete(o.ru);
        S.values[f.key]=[...set2];
        if(S.errors[f.key]){delete S.errors[f.key];render()}
      };
      const boxes=f.options.map(o=>h('label',null,h('input',{type:'checkbox',value:o.ru,checked:cur.has(o.ru),onchange:e=>toggle(o,e.target.checked)}),' ',L(o)));
      return h('fieldset',{class:'r-field r-checks'+(err?' bad':''),id},h('legend',null,lab),h('div',null,boxes),
        f.hint&&h('small',{class:'r-hint',id:id+'-hint'},L(f.hint)),err&&h('small',{class:'r-err',id:id+'-err'},err));
    }else if(f.type==='textarea'){
      ctl=h('textarea',{...common,rows:3,maxlength:f.max||1000,oninput:set});ctl.value=v||'';
    }else{
      ctl=h('input',{...common,type:f.type==='tel'?'tel':f.type==='email'?'email':f.type==='date'?'date':'text',maxlength:f.max||(f.type==='tel'?20:200),
        inputmode:f.type==='tel'?'tel':null,autocomplete:f.auto||null,placeholder:f.placeholder?L(f.placeholder):null,value:v||'',oninput:set});
    }
    return h('label',{class:'r-field'+(f.wide||f.type==='textarea'?' wide':'')+(err?' bad':''),for:id},lab,ctl,
      f.hint&&h('small',{class:'r-hint',id:id+'-hint'},L(f.hint)),err&&h('small',{class:'r-err',id:id+'-err'},err));
  }
  function viewForm(){
    const F=flow();
    const offer=F.offer||{},offerUrl=safeUrl(offer.url);
    const head=h('div',{class:'r-card r-picked'},
      h('span',null,h('small',null,T().stage),h('b',null,[tracks.length>1?L(tracks.find(t=>t.id===S.track).name):'',L(stages.find(s=>s.id===S.stage).name)].filter(Boolean).join(' · '))),
      h('button',{class:'btn',type:'button',onclick:()=>{S.view='choose';render(true)}},T().change));
    const form=h('form',{class:'r-form',novalidate:true,onsubmit:submit},
      h('section',{class:'r-card'},h('h2',null,T().form),h('div',{class:'r-grid'},F.fields.map(field))),
      h('section',{class:'r-card r-offer'},h('h2',null,T().offer),
        h('p',null,offerUrl?T().offerRead:T().offerPending),
        offerUrl&&h('p',null,h('a',{href:offerUrl,target:'_blank',rel:'noopener'},T().offerOpen,' ↗')),
        h('label',{class:'r-accept'+(S.errors._offer?' bad':''),for:'f-offer'},
          h('input',{type:'checkbox',id:'f-offer',checked:S.accepted,onchange:e=>{S.accepted=e.target.checked;document.getElementById('r-finish').disabled=!S.accepted||S.sending;if(S.errors._offer){delete S.errors._offer;render()}}}),
          h('span',null,T().accept)),
        S.errors._offer&&h('small',{class:'r-err'},S.errors._offer)),
      h('input',{class:'hp',name:'website',tabindex:'-1',autocomplete:'off','aria-hidden':'true',id:'f-website'}),
      S.error&&h('p',{class:'r-alert',role:'alert'},S.error),
      h('div',{class:'r-actions'},h('button',{class:'btn btn-pri',type:'submit',id:'r-finish',disabled:!S.accepted||S.sending},S.sending?T().sending:T().finish)));
    return [stepper(S.accepted?2:1),head,form];
  }
  function validate(F){
    const e={};
    for(const f of F.fields){
      const v=S.values[f.key];
      if(f.type==='checks'){if(f.required&&!(Array.isArray(v)&&v.length))e[f.key]=T().e_checks;continue}
      const s=(v||'').trim();
      if(f.required&&!s){e[f.key]=T().e_req;continue}
      if(s&&f.type==='tel'&&(!PHONE_RE.test(s)||s.replace(/\D/g,'').length<10))e[f.key]=T().e_phone;
      if(s&&f.type==='email'&&!EMAIL_RE.test(s))e[f.key]=T().e_email;
    }
    if(!S.accepted)e._offer=T().e_offer;
    return e;
  }
  async function submit(ev){
    ev.preventDefault();
    if(S.sending)return;
    const F=flow();
    const e=validate(F);
    S.errors=e;
    if(Object.keys(e).length){S.error=T().e_check;render();const k=Object.keys(e)[0];const el=document.getElementById(k==='_offer'?'f-offer':'f-'+k);el&&el.focus&&el.focus();return}
    const core={},answers=[];
    for(const f of F.fields){
      const raw=S.values[f.key],v=Array.isArray(raw)?raw.join(', '):(raw||'').trim();
      if(f.core)core[f.core]=v;else answers.push({key:f.key,label:f.label.ru,value:v});
    }
    S.sending=true;S.error='';render();
    let r;
    try{
      r=await api('/registrations',{site:C.site,track:S.track,stage:S.stage,...core,answers,offer:(F.offer&&F.offer.id)||C.site+'-'+S.stage,consent:true,
        website:(document.getElementById('f-website')||{}).value||'',...visit()});
    }catch(err){r={ok:false,status:0}}
    S.sending=false;
    if(r.ok&&r.data&&r.data.id){
      const saved={id:r.data.id,token:r.data.token,track:S.track,stage:S.stage,name:core.participantName||'',at:Date.now()};
      remember(saved);
      S.current={...saved,status:'new',receipts:0,rejectReason:''};
      S.values={};S.accepted=false;S.errors={};S.view='done';
      try{window.ym&&C.ym&&window.ym(C.ym,'reachGoal','registration')}catch(x){}
      render(true);return;
    }
    if(r.status===422&&r.data&&r.data.error&&r.data.error.fields){
      for(const k of Object.keys(r.data.error.fields)){const f=F.fields.find(x=>x.core===k||x.key===k);if(f)S.errors[f.key]=T().e_check}
    }
    S.error=r.status===429?T().e_many:r.status===422?T().e_check:T().e_fail;
    render();
  }

  /* ── шаг 4: оплата и чек ─────────────────────────────────────────── */
  async function openSaved(r){
    S.current={...r,status:null,receipts:0,rejectReason:''};S.view='done';render(true);
    const res=await api('/registrations/'+r.id+'/status',{token:r.token}).catch(()=>({ok:false,status:0}));
    if(res.ok&&res.data){Object.assign(S.current,res.data);remember({...r,track:res.data.track,stage:res.data.stage})}
    else if(res.status===403){S.current.bad=true}
    render();
  }
  async function shrink(file){
    if(file.size<=MAX_BYTES&&/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.type))return file;
    if(!/^image\//.test(file.type))return file;
    let bmp=null;try{bmp=await createImageBitmap(file)}catch(e){return file}
    for(const [side,qual] of [[1600,.82],[1280,.75],[1024,.7]]){
      const k=Math.min(1,side/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');
      c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
      const b=await new Promise(res=>c.toBlob(res,'image/jpeg',qual));
      if(b&&b.size<=MAX_BYTES)return new File([b],(file.name||'receipt').replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'});
    }
    return file;
  }
  async function upload(ev){
    ev.preventDefault();
    const cur=S.current,input=document.getElementById('r-file'),file=input&&input.files&&input.files[0];
    if(!file||cur.uploading)return;
    cur.upErr='';cur.uploading=true;render();
    try{
      const f=await shrink(file);
      if(!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.type))cur.upErr=T().rType;
      else if(f.size>MAX_BYTES)cur.upErr=T().rSize;
      else{
        const fd=new FormData();fd.set('token',cur.token);fd.set('file',f,f.name);
        const r=await api('/registrations/'+cur.id+'/receipt',fd);
        if(r.ok&&r.data)Object.assign(cur,r.data);
        else cur.upErr=r.status===413?T().rSize:r.status===422?T().rType:r.status===403?T().rBad:r.status===409&&r.data&&r.data.error?r.data.error.message:T().rFail;
      }
    }catch(e){cur.upErr=T().rFail}
    cur.uploading=false;render();
  }
  function viewDone(){
    const cur=S.current;
    S.track=cur.track;S.stage=cur.stage;
    const F=flow()||{},pay=F.pay||{},payUrl=safeUrl(pay.url),wa=safeUrl(C.wa);
    const kids=[stepper(3),h('section',{class:'r-card r-done'},
      h('div',{class:'r-ok','aria-hidden':'true'},'✓'),
      h('h2',{tabindex:'-1',id:'r-done-h'},T().done(cur.id)),
      h('p',null,h('b',null,cur.name||''),h('br'),[tracks.length>1?L(tracks.find(t=>t.id===cur.track)?.name):'',L(stages.find(s=>s.id===cur.stage)?.name)].filter(Boolean).join(' · ')),
      cur.status&&h('p',{class:'r-status r-st-'+cur.status},T().st[cur.status]||''),
      cur.status==='rejected'&&h('p',{class:'r-alert'},T().rejected(cur.rejectReason)),
      cur.bad&&h('p',{class:'r-alert'},T().rBad))];
    if(cur.status!=='confirmed'&&cur.status!=='cancelled'&&cur.status!=='spam'&&!cur.bad){
      kids.push(h('section',{class:'r-card'},
        h('p',null,payUrl?(pay.kaspi?T().payKaspi(cur.id):T().payPartner):T().payPending),
        payUrl&&h('p',null,h('a',{class:'btn btn-pri'+(pay.kaspi?' btn-kaspi':''),href:payUrl,target:'_blank',rel:'noopener noreferrer'},pay.kaspi?T().btnKaspi:T().btnPartner,' ↗'))));
      kids.push(h('form',{class:'r-card r-upload',novalidate:true,onsubmit:upload},
        h('h2',null,cur.status==='receipt'?T().rAgain:T().rTitle),h('p',{class:'r-hint'},cur.status==='receipt'?T().rDone:T().rHint),
        h('label',{for:'r-file',class:'r-label'},T().rChoose),
        h('input',{type:'file',id:'r-file',accept:'image/*,application/pdf',onchange:()=>{cur.upErr='';const b=document.getElementById('r-send');if(b)b.disabled=false}}),
        cur.upErr&&h('p',{class:'r-alert',role:'alert'},cur.upErr),
        h('div',{class:'r-actions'},h('button',{class:'btn btn-pri',type:'submit',id:'r-send',disabled:true},cur.uploading?T().sending:T().rSend))));
    }
    if(!cur.bad){
      const link=returnLink(cur);
      kids.push(h('section',{class:'r-card r-link'},h('p',{class:'r-hint'},T().link),
        h('div',{class:'r-copy'},h('input',{readonly:true,value:link,'aria-label':T().link,onfocus:e=>e.target.select()}),
          h('button',{class:'btn',type:'button',onclick:async e=>{try{await navigator.clipboard.writeText(link);e.target.textContent=T().copied}catch(x){}}},T().copy))));
    }
    kids.push(h('div',{class:'r-actions'},
      h('button',{class:'btn',type:'button',onclick:()=>{S.current=null;S.view='choose';history.replaceState(null,'',location.pathname+location.search);render(true)}},T().another),
      wa&&h('a',{class:'btn',href:wa,target:'_blank',rel:'noopener noreferrer'},T().wa)));
    return kids;
  }

  /* ── отрисовка и язык ────────────────────────────────────────────── */
  function render(scroll){
    const kids=S.view==='done'&&S.current?viewDone():S.view==='form'&&S.stage&&flow()?viewForm():viewChoose();
    app.replaceChildren(h('h1',{class:'r-title'},T().title),...kids);
    if(scroll){window.scrollTo({top:0});const d=document.getElementById('r-done-h');d&&d.focus()}
  }
  function setLang(l){
    lang=UI[l]?l:'ru';
    root.lang=lang;
    document.querySelectorAll('.lang button').forEach(b=>b.classList.toggle('on',b.dataset.lang===lang));
    const N=(C.nav&&C.nav[lang])||{};
    document.querySelectorAll('[data-ui]').forEach(e=>{const k=e.dataset.ui;if(k==='back')e.textContent=T().back;else if(N[k])e.textContent=N[k]});
    document.title=T().title+' — '+(C.siteName||document.title.split(' — ').slice(1).join(' — '));
    try{localStorage.setItem(store,lang)}catch(e){}
    render();
  }
  document.querySelectorAll('.lang button').forEach(b=>b.addEventListener('click',()=>setLang(b.dataset.lang)));

  // Ссылка возврата: #r=<номер>.<секрет>.<направление>.<этап> — открывает загрузку чека (секрет не уходит на сервер сайта).
  const m=/^#r=(\d+)\.([\w-]{16,100})\.([a-z]+)\.([a-z]+)$/.exec(location.hash);
  let l=q.get('lang');if(!l){try{l=localStorage.getItem(store)}catch(e){}}
  setLang(l||'ru');
  if(m){
    const r={id:Number(m[1]),token:m[2],track:tracks.some(t=>t.id===m[3])?m[3]:tracks[0].id,stage:stages.some(s=>s.id===m[4])?m[4]:stages[0].id,name:''};
    const known=readSaved().find(x=>x.id===r.id);
    openSaved(known&&known.token===r.token?known:r);
  }
})();

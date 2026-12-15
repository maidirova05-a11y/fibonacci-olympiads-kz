// Настройки регистрации Fibonacci (страница /register, логика — assets/register.js, общий с atlantia-olympiads-kz).
// ⚠ Поля анкеты — ЧЕРНОВИК: окончательный список пришлёт мс Кристи; тексты оферт — мс Айжан.
// Как поменять: поля — массивы REPUBLIC / INTERNATIONAL ниже (key — латиницей, label — ru/kk/en;
// type: text | tel | email | date | select | checks | textarea; core: participantName | phone | email — обязательные
// поля, которые админка показывает отдельно). Оферта: offer.url (страница с текстом) и offer.id (версия, сохраняется в заявке).
// Оплата: pay.url (kaspi: true — оплата AZ GROUP через Kaspi; иначе — сайт партнёра; пусто — ссылку пришлёт менеджер).
// После правки: node scripts/version-assets.mjs
(function(){
  const t=(ru,kk,en)=>({ru,kk:kk||ru,en:en||ru});
  const LANGS=[t('Русский','Орыс тілі','Russian'),t('Казахский','Қазақ тілі','Kazakh'),t('Английский','Ағылшын тілі','English')];

  const name={key:'participant_name',core:'participantName',type:'text',required:true,max:160,auto:'off',label:t('ФИО участника','Қатысушының аты-жөні','Participant’s full name')};
  const nameLatin={key:'participant_name',core:'participantName',type:'text',required:true,max:160,auto:'off',label:t('ФИО участника латиницей (как в паспорте)','Қатысушының аты-жөні латынша (төлқұжаттағыдай)','Participant’s full name (as in the passport)')};
  const birth={key:'birth_date',type:'date',required:true,label:t('Дата рождения участника','Қатысушының туған күні','Participant’s date of birth')};
  // Категория вместо класса: участник выбирает свою возрастную категорию.
  const CATEGORIES_BY_GRADE=[['1','3–4'],['2','5–6'],['3','7–8'],['4','9–10'],['5','11–12']].map(([n,g])=>t('Категория '+n+' ('+g+' классы)',n+'-санат ('+g+' сыныптар)','Category '+n+' (grades '+g+')'));
  const grade={key:'category',type:'select',required:true,options:CATEGORIES_BY_GRADE,label:t('Категория','Санат','Category')};
  const school={key:'school',type:'text',required:true,max:200,label:t('Школа','Мектеп','School')};
  const city={key:'city',type:'text',required:true,max:80,label:t('Город','Қала','City')};
  const lang={key:'olympiad_lang',type:'select',required:true,options:LANGS,label:t('Язык выполнения заданий','Тапсырмаларды орындау тілі','Language of the tasks')};
  const parent={key:'parent_name',type:'text',required:true,max:160,label:t('ФИО родителя / законного представителя','Ата-ананың / заңды өкілдің аты-жөні','Parent’s / legal guardian’s full name')};
  const phone={key:'phone',core:'phone',type:'tel',required:true,auto:'tel',placeholder:t('+7 (___) ___-__-__'),label:t('Телефон родителя (WhatsApp)','Ата-ананың телефоны (WhatsApp)','Parent’s phone (WhatsApp)')};
  const email={key:'email',core:'email',type:'email',required:true,max:200,auto:'email',label:t('E-mail для результатов и сертификата','Нәтижелер мен сертификатқа арналған e-mail','E-mail for results and the certificate')};
  const comment={key:'comment',type:'textarea',max:1000,label:t('Комментарий (необязательно)','Пікір (міндетті емес)','Comment (optional)')};
  const finalCountry={key:'final_country',type:'select',required:true,options:[t('Турция, Анталья (17–21 апреля 2027)','Түркия, Анталья (2027 ж. 17–21 сәуір)','Turkey, Antalya (17–21 April 2027)'),t('Италия, Рим (1–5 декабря 2027)','Италия, Рим (2027 ж. 1–5 желтоқсан)','Italy, Rome (1–5 December 2027)')],label:t('Страна мирового финала','Әлемдік финал елі','World final country')};
  const code={key:'participant_code',type:'text',max:40,label:t('Код участника республиканского этапа (если есть)','Республикалық кезеңдегі қатысушы коды (болса)','National round participant code (if any)')};

  const REPUBLIC=[name,birth,grade,school,city,lang,parent,phone,email,comment];
  const INTERNATIONAL=[nameLatin,birth,grade,school,city,finalCountry,code,parent,phone,email,comment];

  const KASPI={url:'https://kaspi.kz/pay/CoursesUniversal?subservice_id=22083&region_id=19&started_from=share',kaspi:true};
  const PARTNER={url:''}; // ссылка на оплату на сайте организатора в Европе — вставить, когда пришлют

  window.REG_CONFIG={
    site:'fibonacci',
    siteName:'Fibonacci Maths & Robot Olympiad',
    api:'https://www.azgroup.kz/api/olympiad',
    wa:'https://wa.me/77717001401',
    ym:113420424,
    tracks:[{id:'math',name:t('Математика','Математика','Mathematics')}],
    stages:[
      {id:'republic',name:t('Республиканский этап','Республикалық кезең','National round'),desc:t('Очно в городах Казахстана. Оплата — AZ GROUP через Kaspi','Қазақстан қалаларында күндізгі. Төлем — AZ GROUP, Kaspi арқылы','In person in Kazakhstan. Payment to AZ GROUP via Kaspi')},
      // Международный этап убран из регистрации (решение владельца, 14.12.2026): только республиканский.
      // Вернуть — этап {id:'international',…} и flows['math:international'] (поля INTERNATIONAL, оплата PARTNER).
    ],
    flows:{
      'math:republic':{fields:REPUBLIC,pay:KASPI,offer:{id:'fibonacci-republic-2026',url:'/oferta',
        title:t('Оферта и Положение','Ұсыныс және Ереже','Offer and Regulations'),
        regulation:{url:'/polozhenie',
          open:t('Открыть Положение об олимпиаде','Олимпиада ережесін ашу','Open the Olympiad Regulations'),
          accept:t('Я прочитал(а) Положение об олимпиаде и принимаю его условия.','Олимпиада ережесімен таныстым және оның шарттарын қабылдаймын.','I have read the Olympiad Regulations and accept their terms.'),
          error:t('Примите условия Положения','Ереже шарттарын қабылдаңыз','Please accept the Regulations')}}},
    },
    nav:{
      ru:{n_about:'Об олимпиаде',n_doc:'Положение',n_res:'Результаты',n_stages:'Этапы',n_format:'Формат',n_prizes:'Призы',n_faq:'Вопросы'},
      kk:{n_about:'Олимпиада туралы',n_doc:'Ереже',n_res:'Нәтижелер',n_stages:'Кезеңдер',n_format:'Формат',n_prizes:'Жүлделер',n_faq:'Сұрақтар'},
      en:{n_about:'About',n_doc:'Regulations',n_res:'Results',n_stages:'Stages',n_format:'Format',n_prizes:'Prizes',n_faq:'FAQ'},
    },
  };
})();

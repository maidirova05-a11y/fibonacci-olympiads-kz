// Регистрация на олимпиаду: этап → анкета → оферта → «Завершить» → оплата → загрузка чека.
// Один и тот же файл в atlantia-olympiads-kz и fibonacci-olympiads-kz; всё, что отличается (направления, поля анкеты,
// оферты, ссылки на оплату), — в assets/reg-config.js. Анкеты и чеки уходят в API сайта AZ Group (общая база, РК)
// и проверяются в админке www.azgroup.kz/admin → «Олимпиады». Секрет для загрузки чека хранится только в этом браузере.
// Если у этапа в reg-config.js стоит certs:true (робототехника Atlantia), в анкете есть раздел «Сертификаты об участии
// в соревнованиях»: 1–5 фото или сканов (JPG, PNG, PDF), файлы уходят на сервер сразу (черновик), без них анкета не отправляется.
(function(){
  'use strict';
  const C=window.REG_CONFIG;
  const app=document.getElementById('reg');
  if(!C||!app)return;
  const root=document.documentElement,store=root.dataset.store||'reg-lang';
  const SAVED=store.replace(/-lang$/,'')+'-regs';
  const MAX_BYTES=900*1024,CERT_MIN=1,CERT_MAX=5;
  const CERT_TYPES=/^(image\/(jpeg|png)|application\/pdf)$/;
  const PHONE_RE=/^[\d\s()+-]{10,20}$/,EMAIL_RE=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  const UI={
    ru:{title:'Регистрация',back:'На главную',steps:['Этап','Анкета','Оферта','Оплата и чек'],track:'Направление',stage:'Этап олимпиады',next:'Далее',change:'Изменить',
      form:'Анкета участника',req:'обязательно',offer:'Публичная оферта',offerRead:'Перед завершением регистрации прочитайте условия оферты.',offerOpen:'Открыть текст оферты',
      offerPending:'Текст оферты для этого этапа скоро будет опубликован здесь. До этого регистрация принимается, условия уточнит менеджер.',
      accept:'Я прочитал(а) оферту и принимаю её условия.',pd:'Персональные данные',pdFirst:'Сначала отметьте согласие на обработку персональных данных — оно в начале анкеты.',pdA:'Я даю ',pdLink:'согласие на сбор и обработку персональных данных',pdB:' участника и своих — как законный представитель (родитель, опекун) или участник старше 18 лет, либо подтверждаю, что получил(а) такое согласие от законного представителя. Согласен(на) с публикацией ФИО, школы, класса и результатов участника в таблицах результатов. Ознакомлен(а) с ',pdPol:'политикой конфиденциальности',pdC:'; знаю, что могу отозвать согласие.',cb:'Даю согласие на передачу данных участника и моих контактов иностранному организатору международного этапа, в том числе за пределы Республики Казахстан (ст. 16 Закона РК «О персональных данных и их защите»).',e_pd:'Нужно согласие на обработку персональных данных',e_cb:'Для международного этапа нужно согласие на передачу данных организатору',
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
      another:'Зарегистрировать ещё одного участника',mine:'Ваши регистрации на этом устройстве',open:'Открыть',wa:'Вопросы? Напишите в WhatsApp',
      cTitle:'Сертификаты об участии в соревнованиях',
      cRules:['От 1 до 5 сертификатов об участии команды в соревнованиях по робототехнике за последние 2 года.','Если команда распалась или изменился её состав, можно загрузить сертификаты тренера.','Только фото или скан бумажного оригинала: JPG, PNG или PDF. Электронные сертификаты, скриншоты и отредактированные файлы не принимаются.','На сертификате должны быть чётко видны название соревнования, дата и название команды или ФИО тренера.'],
      cAdd:'Добавить сертификат',cAddMore:'Добавить ещё',cCount:(n,m)=>'Загружено '+n+' из '+m,cReplace:'Заменить',cRemove:'Удалить',cUploading:'Загружается…',
      cType:'Формат не подходит: нужен JPG, PNG или PDF',cSize:'Файл слишком большой: нужен файл до 900 КБ (фото уменьшится само, PDF сохраните меньшего размера)',cDup:'Этот файл уже загружен',
      cMax:'Можно загрузить не больше 5 сертификатов',cFail:'Не удалось загрузить файл. Попробуйте ещё раз.',cNeed:'Загрузите хотя бы один сертификат',cWait:'Дождитесь окончания загрузки файлов',
      cAfter:'Сертификаты команды',cSt:{pending:'на проверке',approved:'принят',rejected:'отклонён'},cRejected:r=>'Отклонён'+(r?': '+r:''),
      cReplaceTitle:'Загрузите другой сертификат',cReplaceHint:'Один или несколько сертификатов отклонены. Загрузите вместо них другие — менеджер проверит их заново.',cSend:'Отправить сертификат',cSent:'Сертификат отправлен на проверку'},
    kk:{title:'Тіркелу',back:'Басты бетке',steps:['Кезең','Сауалнама','Ұсыныс','Төлем және түбіртек'],track:'Бағыт',stage:'Олимпиада кезеңі',next:'Әрі қарай',change:'Өзгерту',
      form:'Қатысушы сауалнамасы',req:'міндетті',offer:'Қоғамдық ұсыныс',offerRead:'Тіркеуді аяқтамас бұрын ұсыныс шарттарымен танысыңыз.',offerOpen:'Ұсыныс мәтінін ашу',
      offerPending:'Осы кезеңге арналған ұсыныс мәтіні жақын арада осында жарияланады. Оған дейін тіркеу қабылданады, шарттарды менеджер нақтылайды.',
      accept:'Ұсыныспен таныстым және оның шарттарын қабылдаймын.',pd:'Дербес деректер',pdFirst:'Алдымен дербес деректерді өңдеуге келісімді белгілеңіз — ол сауалнаманың басында.',pdA:'Мен қатысушының және өзімнің ',pdLink:'дербес деректерді жинауға және өңдеуге келісім',pdB:' беремін — заңды өкіл (ата-ана, қорғаншы) немесе 18 жастан асқан қатысушы ретінде, не заңды өкілден осындай келісім алғанымды растаймын. Қатысушының аты-жөні, мектебі, сыныбы және нәтижелері нәтижелер кестесінде жариялануына келісемін. ',pdPol:'Құпиялылық саясатымен',pdC:' таныстым; келісімді кері қайтара алатынымды білемін.',cb:'Қатысушының деректері мен менің байланыс деректерімді халықаралық кезеңнің шетелдік ұйымдастырушысына, оның ішінде Қазақстан Республикасының шегінен тыс жерге беруге келісім беремін (ҚР «Дербес деректер және оларды қорғау туралы» Заңының 16-бабы).',e_pd:'Дербес деректерді өңдеуге келісім қажет',e_cb:'Халықаралық кезең үшін деректерді ұйымдастырушыға беруге келісім қажет',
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
      another:'Тағы бір қатысушыны тіркеу',mine:'Осы құрылғыдағы тіркеулеріңіз',open:'Ашу',wa:'Сұрақтар бар ма? WhatsApp-қа жазыңыз',
      cTitle:'Жарыстарға қатысу сертификаттары',
      cRules:['Соңғы 2 жылдағы робототехника жарыстарына команданың қатысқаны туралы 1-ден 5-ке дейін сертификат.','Команда тарап кетсе немесе құрамы өзгерсе, жаттықтырушының сертификаттарын жүктеуге болады.','Тек қағаз түпнұсқаның фотосы немесе сканы: JPG, PNG немесе PDF. Электрондық сертификаттар, скриншоттар және өңделген файлдар қабылданбайды.','Сертификатта жарыстың атауы, күні және команданың атауы немесе жаттықтырушының аты-жөні анық көрінуі керек.'],
      cAdd:'Сертификат қосу',cAddMore:'Тағы қосу',cCount:(n,m)=>m+' ішінен '+n+' жүктелді',cReplace:'Ауыстыру',cRemove:'Жою',cUploading:'Жүктелуде…',
      cType:'Формат сәйкес емес: JPG, PNG немесе PDF қажет',cSize:'Файл тым үлкен: 900 КБ-тан аспайтын файл қажет (фото өзі кішірейеді, PDF-ті кішірек өлшемде сақтаңыз)',cDup:'Бұл файл бұрын жүктелген',
      cMax:'5 сертификаттан артық жүктеуге болмайды',cFail:'Файлды жүктеу мүмкін болмады. Қайталап көріңіз.',cNeed:'Кемінде бір сертификат жүктеңіз',cWait:'Файлдардың жүктелуін күтіңіз',
      cAfter:'Команда сертификаттары',cSt:{pending:'тексерілуде',approved:'қабылданды',rejected:'қабылданбады'},cRejected:r=>'Қабылданбады'+(r?': '+r:''),
      cReplaceTitle:'Басқа сертификат жүктеңіз',cReplaceHint:'Бір немесе бірнеше сертификат қабылданбады. Олардың орнына басқасын жүктеңіз — менеджер қайта тексереді.',cSend:'Сертификатты жіберу',cSent:'Сертификат тексеруге жіберілді'},
    en:{title:'Registration',back:'Back to home',steps:['Stage','Form','Offer','Payment & receipt'],track:'Track',stage:'Olympiad stage',next:'Next',change:'Change',
      form:'Participant form',req:'required',offer:'Public offer',offerRead:'Please read the terms of the offer before completing your registration.',offerOpen:'Open the offer',
      offerPending:'The offer for this stage will be published here soon. Registrations are accepted in the meantime; a manager will confirm the terms.',
      accept:'I have read the offer and accept its terms.',pd:'Personal data',pdFirst:'Please tick the personal data consent first — it is at the top of the form.',pdA:'I give my ',pdLink:'consent to the collection and processing of personal data',pdB:' of the participant and myself — as the legal representative (parent, guardian) or a participant aged 18 or over — or confirm that I have obtained such consent from the legal representative. I agree that the participant’s name, school, grade and results may be published in the results tables. I have read the ',pdPol:'privacy policy',pdC:' and know that I can withdraw my consent.',cb:'I consent to the transfer of the participant’s data and my contact details to the foreign organiser of the international stage, including outside the Republic of Kazakhstan (Article 16 of the Law of the Republic of Kazakhstan “On Personal Data and Their Protection”).',e_pd:'Consent to personal data processing is required',e_cb:'For the international stage, consent to the transfer of data to the organiser is required',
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
      another:'Register another participant',mine:'Your registrations on this device',open:'Open',wa:'Questions? Message us on WhatsApp',
      cTitle:'Competition participation certificates',
      cRules:['From 1 to 5 certificates of the team’s participation in robotics competitions over the last 2 years.','If the team has broken up or its members have changed, you may upload the coach’s certificates.','Only a photo or scan of the paper original: JPG, PNG or PDF. Electronic certificates, screenshots and edited files are not accepted.','The competition name, the date and the team name or the coach’s full name must be clearly visible.'],
      cAdd:'Add a certificate',cAddMore:'Add another',cCount:(n,m)=>n+' of '+m+' uploaded',cReplace:'Replace',cRemove:'Remove',cUploading:'Uploading…',
      cType:'Wrong format: please use JPG, PNG or PDF',cSize:'The file is too large: up to 900 KB (photos are reduced automatically; save the PDF at a smaller size)',cDup:'This file has already been uploaded',
      cMax:'You can upload no more than 5 certificates',cFail:'Could not upload the file. Please try again.',cNeed:'Please upload at least one certificate',cWait:'Please wait until the files finish uploading',
      cAfter:'Team certificates',cSt:{pending:'being checked',approved:'accepted',rejected:'rejected'},cRejected:r=>'Rejected'+(r?': '+r:''),
      cReplaceTitle:'Upload another certificate',cReplaceHint:'One or more certificates were rejected. Upload others instead — a manager will check them again.',cSend:'Send certificate',cSent:'The certificate has been sent for checking'}
  };
  // Строки для анкет-команд (робототехника Atlantia: разделы, участники, призовые места, чек в анкете, срок приёма).
  const UI2={
    ru:{ext:'Перейти к регистрации',closed:'Приём анкет на этот этап завершён.',notYet:d=>'Приём анкет на этот этап начнётся '+d+'.',open:d=>'Приём анкет — до '+d+' включительно.',
      gRemove:'Удалить',gCount:(n,a,b)=>'Участников: '+n+' (для выбранной категории — от '+a+' до '+b+')',
      e_size:(a,b)=>'Для выбранной категории в команде должно быть от '+a+' до '+b+' участников',e_num:'Проверьте число',
      e_old:y=>'Дата должна быть не раньше чем за '+y+' года до подачи анкеты',e_future:'Дата не может быть позже сегодняшнего дня',
      doc:'Сертификат / диплом / грамота',docAdd:'Прикрепить файл',docNeed:'Прикрепите сертификат или диплом для этого призового места',
      rcPick:'Выбрать файл чека',rcChosen:'Файл чека: ',rcNeed:'Прикрепите чек об оплате',rcAuto:'Анкета принята, но чек загрузить не удалось. Загрузите его ещё раз ниже.',
      e_truth:'Подтвердите достоверность сведений',
      pdTeamA:'Я даю ',pdTeam:' руководителя команды (мои). Подтверждаю, что получил(а) согласие участников, а для несовершеннолетних — их законных представителей (родителей, опекунов), на обработку их данных для Отбора. Согласен(на) с публикацией названия команды, организации, ФИО участников и результатов Отбора в списке допущенных команд. Ознакомлен(а) с '},
    kk:{ext:'Тіркелуге өту',closed:'Бұл кезеңге сауалнама қабылдау аяқталды.',notYet:d=>'Бұл кезеңге сауалнама қабылдау '+d+' басталады.',open:d=>'Сауалнама қабылдау — '+d+' қоса алғанда.',
      gRemove:'Жою',gCount:(n,a,b)=>'Қатысушылар: '+n+' (таңдалған санат үшін — '+a+'-ден '+b+'-ке дейін)',
      e_size:(a,b)=>'Таңдалған санатта командада '+a+'-ден '+b+'-ке дейін қатысушы болуы керек',e_num:'Санды тексеріңіз',
      e_old:y=>'Күн сауалнама берілген күннен '+y+' жылдан ерте болмауы керек',e_future:'Күн бүгінгі күннен кеш болмауы керек',
      doc:'Сертификат / диплом / мақтау қағазы',docAdd:'Файл тіркеу',docNeed:'Осы жүлделі орынға сертификат немесе диплом тіркеңіз',
      rcPick:'Түбіртек файлын таңдау',rcChosen:'Түбіртек файлы: ',rcNeed:'Төлем түбіртегін тіркеңіз',rcAuto:'Сауалнама қабылданды, бірақ түбіртек жүктелмеді. Оны төменде қайта жүктеңіз.',
      e_truth:'Мәліметтердің дұрыстығын растаңыз',
      pdTeamA:'Мен команда жетекшісі ретінде өз ',pdTeam:' беремін. Қатысушылардың, ал кәмелетке толмағандар үшін — олардың заңды өкілдерінің (ата-аналарының, қорғаншыларының) деректерін Іріктеу үшін өңдеуге келісімін алғанымды растаймын. Команда атауы, ұйым, қатысушылардың аты-жөні және Іріктеу нәтижелері жіберілген командалар тізімінде жариялануына келісемін. '},
    en:{ext:'Go to registration',closed:'Applications for this stage are closed.',notYet:d=>'Applications for this stage open on '+d+'.',open:d=>'Applications are accepted until '+d+' inclusive.',
      gRemove:'Remove',gCount:(n,a,b)=>'Participants: '+n+' (for the selected category — from '+a+' to '+b+')',
      e_size:(a,b)=>'For the selected category, the team must have from '+a+' to '+b+' participants',e_num:'Please check the number',
      e_old:y=>'The date must be no earlier than '+y+' years before the application',e_future:'The date cannot be later than today',
      doc:'Certificate / diploma',docAdd:'Attach a file',docNeed:'Please attach a certificate or diploma for this prize place',
      rcPick:'Choose the receipt file',rcChosen:'Receipt file: ',rcNeed:'Please attach the payment receipt',rcAuto:'The form has been received, but the receipt could not be uploaded. Please upload it again below.',
      e_truth:'Please confirm that the information is accurate',
      pdTeamA:'As the team leader, I give my ',pdTeam:' concerning myself. I confirm that I have obtained the consent of the participants and, for minors, of their legal representatives (parents, guardians) to the processing of their data for the Selection. I agree that the team name, organisation, participants’ names and the Selection results may be published in the list of admitted teams. I have read the '}
  };
  for(const k in UI2)Object.assign(UI[k],UI2[k]);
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
  function newDraft(){const a=new Uint8Array(24);crypto.getRandomValues(a);return Array.from(a,b=>b.toString(16).padStart(2,'0')).join('')}
  const tracks=C.tracks,stages=C.stages;
  const q=new URLSearchParams(location.search);
  const S={view:'choose',track:tracks.some(t=>t.id===q.get('track'))?q.get('track'):tracks[0].id,stage:stages.some(s=>s.id===q.get('stage'))?q.get('stage'):stages.length===1?stages[0].id:'',
    values:{},errors:{},accepted:false,regl:false,truth:false,pd:false,cb:false,sending:false,error:'',current:null,draft:newDraft(),certs:[],certErr:'',receipt:null,receiptErr:''};
  const flow=()=>C.flows[S.track+':'+S.stage]||C.flows['*:'+S.stage];
  // Название и описание этапа; у направления могут быть свои (stages[].byTrack в reg-config.js).
  const stg=(s,track)=>s?{...s,...((s.byTrack||{})[track||S.track]||{})}:null;
  // Срок приёма анкет (from / until в reg-config.js, время Астаны): 'early' | 'closed' | ''.
  const fmtDay=iso=>{const d=new Date(iso);return d.toLocaleDateString(lang==='en'?'en-GB':lang==='kk'?'kk-KZ':'ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Almaty'})};
  const closedState=F=>!F?'':F.from&&Date.now()<Date.parse(F.from)?'early':F.until&&Date.now()>=Date.parse(F.until)?'closed':'';
  // Последний день приёма: until — это начало следующего дня.
  const lastDay=F=>fmtDay(Date.parse(F.until)-12*3600e3);

  // Шаги наверху; у анкеты могут быть свои (steps в reg-config.js — например, когда чек прикладывается в самой анкете).
  function stepper(active){
    const F=S.stage&&flow(),labels=F&&F.steps?F.steps.map(L):T().steps;
    return h('ol',{class:'r-steps'},labels.map((s,i)=>h('li',{class:i<active?'done':i===active?'on':'','aria-current':i===active?'step':null},h('b',null,i+1),h('span',null,s))));
  }

  /* ── шаг 1: этап ─────────────────────────────────────────────────── */
  function viewChoose(){
    const saved=readSaved();
    const kids=[stepper(0)];
    if(saved.length){
      kids.push(h('section',{class:'r-card r-mine'},h('h2',null,T().mine),
        h('ul',null,saved.map(r=>h('li',null,
          h('span',null,h('b',null,'№'+r.id+' · '+(r.name||'')),h('small',null,[L(tracks.find(t=>t.id===r.track)?.name),L(stg(stages.find(s=>s.id===r.stage),r.track)?.name)].filter(Boolean).join(' · '))),
          h('button',{class:'btn',type:'button',onclick:()=>openSaved(r)},T().open))))));
    }
    if(tracks.length>1){
      kids.push(h('fieldset',{class:'r-card'},h('legend',null,T().track),h('div',{class:'r-options'},tracks.map(t=>option('track',t)))));
    }
    kids.push(h('fieldset',{class:'r-card'},h('legend',null,T().stage),h('div',{class:'r-options'},stages.map(s=>option('stage',stg(s))))));
    // Этап с url (reg-config.js) регистрируется на чужом сайте: вместо анкеты — пояснение и ссылка.
    const ext=stg(stages.find(s=>s.id===S.stage)),extUrl=ext&&safeUrl(ext.url);
    if(extUrl){
      if(ext.note)kids.push(h('p',{class:'r-hint'},L(ext.note)));
      kids.push(h('div',{class:'r-actions'},h('a',{class:'btn btn-pri',href:extUrl,target:'_blank',rel:'noopener noreferrer'},T().ext,' ↗')));
      return kids;
    }
    const F=S.stage&&flow(),cl=closedState(F);
    if(cl)kids.push(h('p',{class:'r-alert',role:'status'},cl==='early'?T().notYet(fmtDay(F.from)):T().closed));
    else if(F&&F.until)kids.push(h('p',{class:'r-hint'},T().open(lastDay(F))));
    kids.push(h('div',{class:'r-actions'},h('button',{class:'btn btn-pri',type:'button',disabled:!S.stage||!!cl,onclick:()=>{S.view='form';S.errors={};S.error='';render(true)}},T().next,' →')));
    return kids;
  }
  function option(kind,o){
    const id='r-'+kind+'-'+o.id;
    return h('label',{class:'r-option',for:id},
      h('input',{type:'radio',name:kind,id,value:o.id,checked:S[kind]===o.id,onchange:()=>{S[kind]=o.id;render()}}),
      h('span',null,h('b',null,L(o.name)),o.desc&&h('small',null,L(o.desc))));
  }

  /* ── шаг 2–3: анкета и оферта ────────────────────────────────────── */
  // Поле анкеты; ctx — строка повторяемого блока (type:'group' в reg-config.js): {g, row, i}.
  const fid=(f,ctx)=>ctx?'f-'+ctx.g.key+'-'+ctx.i+'-'+f.key:'f-'+f.key;
  const ekey=(f,ctx)=>ctx?ctx.g.key+'.'+ctx.i+'.'+f.key:f.key;
  const getV=(f,ctx)=>ctx?ctx.row[f.key]:S.values[f.key];
  const putV=(f,ctx,v)=>{if(ctx)ctx.row[f.key]=v;else S.values[f.key]=v};
  // when:{key,value} — поле видно, только когда в другом поле выбрано это значение (например, статус «Другое»).
  const shown=f=>!f.when||S.values[f.when.key]===f.when.value;
  const isoDay=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  // maxAgeYears — дата не позже сегодняшнего дня и не раньше, чем столько лет назад.
  const dateBounds=f=>{if(!f.maxAgeYears)return null;const now=new Date(),min=new Date(now);min.setFullYear(now.getFullYear()-f.maxAgeYears);return {min:isoDay(min),max:isoDay(now)}};
  function clearErr(key,id){
    if(!S.errors[key])return;
    delete S.errors[key];
    const el=document.getElementById(id);if(el){el.removeAttribute('aria-invalid');const w=el.closest('.r-field');if(w)w.classList.remove('bad')}
    const m=document.getElementById(id+'-err');if(m)m.remove();
  }
  function field(f,ctx){
    if(f.type==='group')return groupField(f);
    if(f.type==='receipt')return receiptField(f);
    const id=fid(f,ctx),key=ekey(f,ctx),err=S.errors[key],v=getV(f,ctx);
    const lab=h('span',{class:'r-label'},L(f.label),f.required?h('i',{'aria-hidden':'true'},' *'):h('em',null,''));
    const common={id,name:ctx?null:f.key,'aria-invalid':err?'true':null,'aria-describedby':err?id+'-err':(f.hint?id+'-hint':null),required:f.required||null};
    const set=e=>{putV(f,ctx,e.target.value);clearErr(key,id)};
    let ctl;
    if(f.type==='select'){
      // Выбор может показать или скрыть другие поля и подсказки — перерисовываем и возвращаем фокус.
      const pick=e=>{set(e);render();const el=document.getElementById(id);if(el)el.focus()};
      ctl=h('select',{...common,onchange:pick},h('option',{value:''},'—'),f.options.map(o=>h('option',{value:o.ru,selected:v===o.ru},L(o))));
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
      const b=f.type==='date'?dateBounds(f):null;
      ctl=h('input',{...common,type:{tel:'tel',email:'email',date:'date',number:'number'}[f.type]||'text',maxlength:f.type==='number'||f.type==='date'?null:f.max||(f.type==='tel'?20:200),
        inputmode:f.type==='tel'?'tel':f.type==='number'?'numeric':null,min:b?b.min:f.type==='number'?f.min:null,max:b?b.max:f.type==='number'?f.max:null,
        autocomplete:f.auto||null,placeholder:f.placeholder?L(f.placeholder):null,value:v||'',oninput:set});
    }
    return h('label',{class:'r-field'+(f.wide||f.type==='textarea'?' wide':'')+(err?' bad':''),for:id},lab,ctl,
      f.hint&&h('small',{class:'r-hint',id:id+'-hint'},L(f.hint)),err&&h('small',{class:'r-err',id:id+'-err'},err));
  }

  /* Повторяемый блок (участники команды, призовые места). size(values) → [мин, макс] — например, по категории.
     cert:true — у каждой строки свой обязательный файл (сертификат / диплом), он уходит на сервер сразу, как сертификаты. */
  const newRow=()=>({_k:Math.random().toString(36).slice(2)});
  function rowsOf(f){
    let r=S.values[f.key];
    if(!Array.isArray(r)){r=Array.from({length:f.start||f.min||1},newRow);S.values[f.key]=r}
    return r;
  }
  const sizeOf=f=>(typeof f.size==='function'&&f.size(S.values))||[f.min||1,f.max||5];
  function groupField(f){
    const rows=rowsOf(f),[a,b]=sizeOf(f),err=S.errors[f.key],id='f-'+f.key;
    const add=()=>{rows.push(newRow());clearErr(f.key,id);render();const el=document.querySelector('#'+id+' .r-row:last-of-type input, #'+id+' .r-row:last-of-type select');if(el)el.focus()};
    return h('fieldset',{class:'r-group'+(err?' bad':''),id,tabindex:'-1'},
      h('legend',{class:'r-label'},L(f.label)),
      f.hint&&h('small',{class:'r-hint'},L(f.hint)),
      rows.map((row,i)=>{
        const ctx={g:f,row,i};
        return h('div',{class:'r-row'},
          h('div',{class:'r-row-head'},h('b',null,L(f.item)+' '+(i+1)),
            rows.length>(f.min||1)&&h('button',{type:'button',class:'btn btn-sm','aria-label':T().gRemove+': '+L(f.item)+' '+(i+1),onclick:()=>removeRow(f,row)},T().gRemove)),
          h('div',{class:'r-grid'},f.fields.map(sf=>field(sf,ctx))),
          f.cert&&rowCert(f,row,i));
      }),
      f.size&&h('p',{class:'r-hint','aria-live':'polite'},T().gCount(rows.length,a,b)),
      rows.length<(f.max||5)&&h('div',{class:'r-actions'},h('button',{type:'button',class:'btn',id:id+'-add',onclick:add},'+ '+L(f.add))),
      err&&h('small',{class:'r-err',id:id+'-err'},err));
  }
  function removeRow(f,row){
    S.values[f.key]=rowsOf(f).filter(r=>r!==row);
    if(row.cert)dropCertOnServer(row.cert);
    // Номера строк сдвигаются — ошибки строк этого блока покажем заново при следующей проверке.
    for(const k of Object.keys(S.errors))if(k===f.key||k.startsWith(f.key+'.'))delete S.errors[k];
    render();
  }
  function rowCert(f,row,i){
    const id='f-'+f.key+'-'+i+'-cert',key=f.key+'.'+i+'._cert',err=S.errors[key],c=row.cert;
    const pick=fl=>onRowCert(row,fl&&fl[0],key);
    return h('div',{class:'r-field wide r-rowcert'+(err?' bad':'')},
      h('span',{class:'r-label'},T().doc,h('i',{'aria-hidden':'true'},' *')),
      f.certHint&&h('small',{class:'r-hint'},L(f.certHint)),
      c&&h('div',{class:'r-cert'+(c.busy?' busy':'')},
        c.img?h('img',{src:c.img,alt:'',class:'r-cert-img'}):h('span',{class:'r-cert-img r-cert-pdf','aria-hidden':'true'},c.pdf?'PDF':'…'),
        h('span',{class:'r-cert-name'},h('b',null,c.name),c.busy&&h('small',null,T().cUploading)),
        !c.busy&&h('span',{class:'r-cert-btns'},certPicker(id,T().cReplace,pick,false,'btn btn-sm'))),
      !c&&h('div',null,certPicker(id,T().docAdd,pick,false,'btn')),
      row.certErr&&h('p',{class:'r-alert',role:'alert'},row.certErr),
      err&&h('small',{class:'r-err',id:id+'-err'},err));
  }
  async function onRowCert(row,file,key){
    if(!file)return;
    row.certErr='';delete S.errors[key];
    if(!S.pd){row.certErr=T().pdFirst;render();return}
    const p=await prepareCert(file);
    if(p.err){row.certErr=(file.name?file.name+': ':'')+p.err;render();return}
    const old=row.cert,item={key:Math.random().toString(36).slice(2),name:file.name||'certificate',pdf:p.file.type==='application/pdf',img:await thumb(p.file),busy:true};
    row.cert=item;render();
    const r=await uploadCert(p.file,item.name);
    item.busy=false;
    if(r.ok&&r.data&&r.data.id){item.id=r.data.id;if(old)dropCertOnServer(old)}
    else{row.cert=old||null;row.certErr=(file.name?file.name+': ':'')+certErrText(r)}
    render();
  }

  /* Чек об оплате прямо в анкете (type:'receipt'): файл хранится в браузере и загружается сразу после отправки анкеты. */
  function receiptField(f){
    const pay=(flow()||{}).pay||{},payUrl=safeUrl(pay.url),err=S.errors[f.key],id='f-'+f.key;
    const input=h('input',{type:'file',id:id+'-in',class:'r-cert-input',accept:'.jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf',tabindex:'-1','aria-hidden':'true',
      onchange:e=>{const file=e.target.files&&e.target.files[0];e.target.value='';pickReceipt(f,file)}});
    return h('div',{class:'r-field wide r-receipt'+(err?' bad':'')},
      h('span',{class:'r-label'},L(f.label),f.required&&h('i',{'aria-hidden':'true'},' *')),
      f.hint&&h('small',{class:'r-hint'},L(f.hint)),
      payUrl&&h('p',null,h('a',{class:'btn btn-pri'+(pay.kaspi?' btn-kaspi':''),href:payUrl,target:'_blank',rel:'noopener noreferrer'},pay.kaspi?T().btnKaspi:T().btnPartner,' ↗')),
      S.receipt&&h('p',{class:'r-hint'},T().rcChosen,h('b',null,S.receipt.name)),
      h('div',null,input,h('button',{type:'button',class:'btn',id,onclick:()=>input.click()},S.receipt?T().cReplace:T().rcPick)),
      S.receiptErr&&h('p',{class:'r-alert',role:'alert'},S.receiptErr),
      err&&h('small',{class:'r-err',id:id+'-err'},err));
  }
  async function pickReceipt(f,file){
    if(!file)return;
    S.receiptErr='';delete S.errors[f.key];
    const p=await shrink(file);
    if(!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(p.type)){S.receiptErr=T().rType;S.receipt=null}
    else if(p.size>MAX_BYTES){S.receiptErr=T().rSize;S.receipt=null}
    else S.receipt=p;
    render();
  }

  // Сертификаты анкеты: у строк блока с cert:true (по одному на призовое место) или общим списком S.certs.
  const certGroup=F=>F.fields.find(f=>f.type==='group'&&f.cert);
  const allCerts=F=>{const g=certGroup(F);return g?rowsOf(g).map(r=>r.cert).filter(Boolean):S.certs};
  // «Завершить» доступна после галочек и (если нужны) загруженных сертификатов.
  function certsReady(F){
    if(!F.certs)return true;
    const g=certGroup(F);
    if(g)return rowsOf(g).every(r=>r.cert&&r.cert.id&&!r.cert.busy);
    return S.certs.some(c=>c.id)&&!S.certs.some(c=>c.busy);
  }
  // Данные уходят иностранному организатору (международный этап или crossBorder в reg-config.js) — нужно отдельное согласие.
  const needCb=()=>S.stage==='international'||!!(flow()||{}).crossBorder;
  const consentsReady=()=>S.accepted&&(!((flow()||{}).offer||{}).regulation||S.regl)&&S.pd&&(!needCb()||S.cb)&&(!(flow()||{}).truth||S.truth);
  const canFinish=()=>consentsReady()&&!S.sending&&certsReady(flow());
  // Полный текст согласия и политика — на azgroup.kz (оператор данных — AZ Group), на языке страницы.
  const azUrl=p=>'https://www.azgroup.kz'+(lang==='ru'?'':'/'+lang)+p;
  // Галочка согласия: key — поле S, err — ключ ошибки, id — id поля.
  const consentBox=(key,err,id,content)=>[
    h('label',{class:'r-accept'+(S.errors[err]?' bad':''),for:id},
      h('input',{type:'checkbox',id,checked:S[key],onchange:e=>{S[key]=e.target.checked;document.getElementById('r-finish').disabled=!canFinish();if(S.errors[err]){delete S.errors[err];render()}}}),
      h('span',null,content)),
    S.errors[err]&&h('small',{class:'r-err'},S.errors[err])];
  function viewForm(){
    const F=flow();
    const offer=F.offer||{},offerUrl=safeUrl(offer.url);
    const head=h('div',{class:'r-card r-picked'},
      h('span',null,h('small',null,T().stage),h('b',null,[tracks.length>1?L(tracks.find(t=>t.id===S.track).name):'',L(stg(stages.find(s=>s.id===S.stage)).name)].filter(Boolean).join(' · '))),
      h('button',{class:'btn',type:'button',onclick:()=>{S.view='choose';render(true)}},T().change));
    const cl=closedState(F);
    if(cl)return [stepper(1),head,h('section',{class:'r-card'},h('p',{class:'r-alert',role:'status'},cl==='early'?T().notYet(fmtDay(F.from)):T().closed))];
    // {section:…} в списке полей начинает новую карточку анкеты.
    const cards=[];let card=null;
    for(const f of F.fields){
      if(f.section){card={title:L(f.section),intro:f.intro,fields:[]};cards.push(card);continue}
      if(!card){card={title:F.formTitle?L(F.formTitle):T().form,fields:[]};cards.push(card)}
      if(shown(f))card.fields.push(f);
    }
    const cbText=F.crossBorder&&typeof F.crossBorder==='object'?L(F.crossBorder):T().cb;
    // Согласие на персональные данные: в анкетах с сертификатами — первым блоком, до загрузки файлов.
    const pdCard=h('section',{class:'r-card r-offer'},h('h2',null,T().pd),
        ...consentBox('pd','_pd','f-pd',[F.team?T().pdTeamA:T().pdA,h('a',{href:azUrl('/consent'),target:'_blank',rel:'noopener'},T().pdLink),F.team?T().pdTeam:T().pdB,
          h('a',{href:azUrl('/privacy'),target:'_blank',rel:'noopener'},T().pdPol),T().pdC]),
        ...(needCb()?consentBox('cb','_cb','f-cb',cbText):[]));
    const form=h('form',{class:'r-form',novalidate:true,onsubmit:submit},
      F.certs&&pdCard,
      cards.map(c=>h('section',{class:'r-card'},h('h2',null,c.title),c.intro&&h('p',{class:'r-hint r-intro'},L(c.intro)),h('div',{class:'r-grid'},c.fields.map(f=>field(f))))),
      F.certs&&!certGroup(F)&&viewCerts(),
      h('section',{class:'r-card r-offer'},h('h2',null,offer.title?L(offer.title):T().offer),
        h('p',null,offerUrl?(offer.read?L(offer.read):T().offerRead):T().offerPending),
        offerUrl&&h('p',null,h('a',{href:offerUrl,target:'_blank',rel:'noopener'},offer.open?L(offer.open):T().offerOpen,' ↗')),
        ...consentBox('accepted','_offer','f-offer',offer.accept?L(offer.accept):T().accept),
        ...(offer.regulation?[h('p',null,h('a',{href:safeUrl(offer.regulation.url)||'#',target:'_blank',rel:'noopener'},L(offer.regulation.open),' ↗')),
          ...consentBox('regl','_regl','f-regl',L(offer.regulation.accept))]:[]),
        ...(F.truth?consentBox('truth','_truth','f-truth',L(F.truth)):[])),
      !F.certs&&pdCard,
      h('input',{class:'hp',name:'website',tabindex:'-1',autocomplete:'off','aria-hidden':'true',id:'f-website'}),
      S.error&&h('p',{class:'r-alert',role:'alert'},S.error),
      h('div',{class:'r-actions'},h('button',{class:'btn btn-pri',type:'submit',id:'r-finish',disabled:!canFinish()},S.sending?T().sending:T().finish)),
      F.certs&&!certsReady(F)&&h('p',{class:'r-hint'},allCerts(F).some(c=>c.busy)?T().cWait:certGroup(F)?T().docNeed:T().cNeed));
    return [stepper(consentsReady()?2:1),head,form];
  }
  function checkValue(f,v,ctx,e){
    const key=ekey(f,ctx);
    if(f.type==='checks'){if(f.required&&!(Array.isArray(v)&&v.length))e[key]=T().e_checks;return}
    const s=(v||'').trim();
    if(f.required&&!s){e[key]=T().e_req;return}
    if(!s)return;
    if(f.type==='tel'&&(!PHONE_RE.test(s)||s.replace(/\D/g,'').length<10))e[key]=T().e_phone;
    if(f.type==='email'&&!EMAIL_RE.test(s))e[key]=T().e_email;
    if(f.type==='number'&&(!/^\d{1,6}$/.test(s)||(f.min!=null&&+s<f.min)||(f.max!=null&&+s>f.max)))e[key]=T().e_num;
    const b=f.type==='date'&&dateBounds(f);
    if(b){if(s>b.max)e[key]=T().e_future;else if(s<b.min)e[key]=T().e_old(f.maxAgeYears)}
  }
  function validate(F){
    const e={};
    for(const f of F.fields){
      if(f.section||!shown(f))continue;
      if(f.type==='group'){
        const rows=rowsOf(f);
        rows.forEach((row,i)=>{
          for(const sf of f.fields)checkValue(sf,row[sf.key],{g:f,row,i},e);
          if(f.cert&&!(row.cert&&row.cert.id&&!row.cert.busy))e[f.key+'.'+i+'._cert']=row.cert&&row.cert.busy?T().cWait:T().docNeed;
        });
        const [a,b]=sizeOf(f);
        if(rows.length<a||rows.length>b)e[f.key]=T().e_size(a,b);
        continue;
      }
      if(f.type==='receipt'){if(f.required&&!S.receipt)e[f.key]=T().rcNeed;continue}
      checkValue(f,S.values[f.key],null,e);
    }
    if(F.certs&&!certGroup(F)){
      if(S.certs.some(c=>c.busy))e._certs=T().cWait;
      else if(S.certs.filter(c=>c.id).length<CERT_MIN)e._certs=T().cNeed;
    }
    if(!S.accepted)e._offer=T().e_offer;
    if(F.offer&&F.offer.regulation&&!S.regl)e._regl=L(F.offer.regulation.error);
    if(F.truth&&!S.truth)e._truth=T().e_truth;
    if(!S.pd)e._pd=T().e_pd;
    if(needCb()&&!S.cb)e._cb=T().e_cb;
    return e;
  }
  // Ответы анкеты для сервера: подписи — по-русски (их читает админка), повторяемые блоки — по строке на запись.
  function collect(F){
    const core={},answers=[];
    const val=(f,raw)=>{const v=Array.isArray(raw)?raw.join(', '):(raw||'').trim();return f.type==='date'&&/^\d{4}-\d\d-\d\d$/.test(v)&&f.maxAgeYears?v.split('-').reverse().join('.'):v};
    for(const f of F.fields){
      if(f.section||f.type==='receipt'||!shown(f))continue;
      if(f.type!=='group'){const v=val(f,S.values[f.key]);if(f.core)core[f.core]=v;else answers.push({key:f.key,label:f.label.ru,value:v});continue}
      const rows=rowsOf(f);
      if(f.count)answers.push({key:f.key+'_count',label:f.count.ru,value:String(rows.length)});
      rows.forEach((row,i)=>{
        const parts=f.fields.map(sf=>[sf.label.ru,val(sf,row[sf.key])]).filter(p=>p[1]);
        let value=f.fields.length>2?parts.map(p=>p[0]+': '+p[1]).join('; '):parts.map(p=>p[1]).join(' — ');
        if(f.cert&&row.cert)value+='; Документ: сертификат №'+(i+1)+' ('+row.cert.name+')';
        answers.push({key:f.key+'_'+(i+1),label:f.item.ru+' '+(i+1),value:value.slice(0,1000)});
      });
    }
    if(F.name)core.participantName=String(F.name(S.values)||'').slice(0,160);
    return {core,answers};
  }
  async function submit(ev){
    ev.preventDefault();
    if(S.sending)return;
    const F=flow();
    if(closedState(F)){render();return}
    const e=validate(F);
    S.errors=e;
    if(Object.keys(e).length){
      S.error=T().e_check;render();
      const k=Object.keys(e)[0];
      const el=document.getElementById({_offer:'f-offer',_regl:'f-regl',_truth:'f-truth',_pd:'f-pd',_cb:'f-cb',_certs:'r-certs-add'}[k]||'f-'+k.replace(/\./g,'-').replace(/-_cert$/,'-cert'));
      if(el){el.focus&&el.focus();if(document.activeElement!==el)el.scrollIntoView({block:'center'})}
      return;
    }
    const {core,answers}=collect(F);
    S.sending=true;S.error='';render();
    let r;
    try{
      const certs=F.certs?{draft:S.draft,certificates:allCerts(F).filter(c=>c.id).map(c=>c.id)}:{};
      r=await api('/registrations',{site:C.site,track:S.track,stage:S.stage,...core,answers,offer:(F.offer&&F.offer.id)||C.site+'-'+S.stage,consent:true,pdConsent:true,crossBorder:needCb()&&S.cb,
        website:(document.getElementById('f-website')||{}).value||'',...certs,...visit()});
    }catch(err){r={ok:false,status:0}}
    S.sending=false;
    if(r.ok&&r.data&&r.data.id){
      const receipt=S.receipt;
      const saved={id:r.data.id,token:r.data.token,track:S.track,stage:S.stage,name:core.participantName||'',at:Date.now()};
      remember(saved);
      S.current={...saved,status:'new',receipts:0,rejectReason:''};
      S.values={};S.accepted=false;S.regl=false;S.truth=false;S.pd=false;S.cb=false;S.errors={};S.receipt=null;S.receiptErr='';S.view='done';
      if(F.certs){S.certs=[];S.draft=newDraft();S.certErr='';refreshStatus()}
      try{window.ym&&C.ym&&window.ym(C.ym,'reachGoal','registration')}catch(x){}
      render(true);
      if(receipt)sendReceipt(S.current,receipt);
      return;
    }
    if(r.status===422&&r.data&&r.data.error&&/^certificates_/.test(r.data.error.code||'')){
      // Черновик устарел (больше суток) или файлы не дошли: просим загрузить заново.
      const g=certGroup(F);
      if(r.data.error.code==='certificates_missing'){S.certs=[];if(g)rowsOf(g).forEach(x=>{x.cert=null})}
      if(g)rowsOf(g).forEach((x,i)=>{if(!x.cert)S.errors[g.key+'.'+i+'._cert']=T().docNeed});
      else S.errors._certs=T().cNeed;
      S.error=T().e_check;render();return;
    }
    if(r.status===422&&r.data&&r.data.error&&r.data.error.fields){
      for(const k of Object.keys(r.data.error.fields)){const f=F.fields.find(x=>x.core===k||x.key===k);if(f)S.errors[f.key]=T().e_check}
    }
    S.error=r.status===429?T().e_many:r.status===422?T().e_check:T().e_fail;
    render();
  }
  // Чек, приложенный к анкете, загружаем сразу после её отправки; не вышло — покажем обычную форму загрузки чека.
  async function sendReceipt(cur,file){
    cur.uploading=true;render();
    try{
      const fd=new FormData();fd.set('token',cur.token);fd.set('file',file,file.name);
      const r=await api('/registrations/'+cur.id+'/receipt',fd);
      if(r.ok&&r.data)Object.assign(cur,r.data);else cur.upErr=T().rcAuto;
    }catch(e){cur.upErr=T().rcAuto}
    cur.uploading=false;
    if(S.current===cur)render();
  }

  /* ── сертификаты команды (certs:true в reg-config.js) ────────────── */
  // Миниатюра для предпросмотра: data:-адрес (CSP сайта не разрешает blob:).
  async function thumb(file){
    if(!/^image\//.test(file.type))return '';
    try{
      const bmp=await createImageBitmap(file),k=Math.min(1,240/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');
      c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
      return c.toDataURL('image/jpeg',.8);
    }catch(e){return ''}
  }
  const CERT_STEPS=[[2200,.86],[1800,.82],[1500,.78],[1200,.72]];
  // Готовит файл к отправке: проверяет формат, большие фото уменьшает. Возвращает {file} или {err}.
  async function prepareCert(file){
    if(!CERT_TYPES.test(file.type))return {err:T().cType};
    const f=file.size>MAX_BYTES&&/^image\//.test(file.type)?await shrink(file,CERT_STEPS):file;
    if(f.size>MAX_BYTES)return {err:T().cSize};
    return {file:f};
  }
  const certErrText=r=>r.status===413?T().cSize:r.status===422?T().cType:r.data&&r.data.error&&r.data.error.code==='duplicate'?T().cDup
    :r.data&&r.data.error&&r.data.error.code==='too_many_files'?T().cMax:r.status===429?T().e_many:T().cFail;
  async function uploadCert(file,name){
    try{const fd=new FormData();fd.set('draft',S.draft);fd.set('file',file,file.name||name);return await api('/team-certificates',fd)}catch(e){return {ok:false,status:0}}
  }
  function dropCertOnServer(c){if(c&&c.id)api('/team-certificates/'+c.id+'/delete',{draft:S.draft}).catch(()=>{})}
  // Загружает файл в черновик; replace — запись, которую новый файл заменяет (её файл удаляется после успеха).
  async function addCert(file,replace){
    S.certErr='';delete S.errors._certs;
    const p=await prepareCert(file);
    if(p.err){S.certErr=(file.name?file.name+': ':'')+p.err;render();return}
    const item={key:Math.random().toString(36).slice(2),name:file.name||'certificate',pdf:p.file.type==='application/pdf',img:await thumb(p.file),busy:true};
    const at=replace?S.certs.indexOf(replace):-1;
    if(at>=0)S.certs.splice(at+1,0,item);else S.certs.push(item);
    render();
    const r=await uploadCert(p.file,item.name);
    item.busy=false;
    if(r.ok&&r.data&&r.data.id){
      item.id=r.data.id;
      if(replace){S.certs=S.certs.filter(c=>c!==replace);dropCertOnServer(replace)}
    }else{
      S.certs=S.certs.filter(c=>c!==item);S.certErr=(file.name?file.name+': ':'')+certErrText(r);
    }
    render();
  }
  async function onCertFiles(files,replace){
    const list=Array.from(files||[]);
    if(!list.length)return;
    if(!S.pd){S.certErr=T().pdFirst;render();return}
    if(replace){await addCert(list[0],replace);return}
    const room=CERT_MAX-S.certs.length;
    if(list.length>room)S.certErr=T().cMax;
    for(const f of list.slice(0,Math.max(0,room)))await addCert(f);
    if(list.length>room){S.certErr=T().cMax;render()}
  }
  function removeCert(c){S.certs=S.certs.filter(x=>x!==c);dropCertOnServer(c);render()}
  function certPicker(id,label,onPick,multiple,cls){
    const input=h('input',{type:'file',id:id+'-in',class:'r-cert-input',accept:'.jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf',multiple:multiple||null,tabindex:'-1','aria-hidden':'true',
      onchange:e=>{const fl=e.target.files;onPick(fl);e.target.value=''}});
    return [input,h('button',{type:'button',class:cls||'btn',id,onclick:()=>input.click()},label)];
  }
  function viewCerts(){
    const n=S.certs.length,err=S.errors._certs;
    return h('section',{class:'r-card r-certs'+(err?' bad':''),id:'r-certs'},
      h('h2',null,T().cTitle,h('i',{'aria-hidden':'true',class:'r-req'},' *')),
      h('ul',{class:'r-cert-rules'},T().cRules.map(x=>h('li',null,x))),
      n?h('ul',{class:'r-cert-list'},S.certs.map((c,i)=>h('li',{class:'r-cert'+(c.busy?' busy':'')},
        c.img?h('img',{src:c.img,alt:'',class:'r-cert-img'}):h('span',{class:'r-cert-img r-cert-pdf','aria-hidden':'true'},c.pdf?'PDF':'…'),
        h('span',{class:'r-cert-name'},h('b',null,(i+1)+'. '+c.name),c.busy&&h('small',null,T().cUploading)),
        !c.busy&&h('span',{class:'r-cert-btns'},
          certPicker('r-cert-rep-'+c.key,T().cReplace,fl=>onCertFiles(fl,c),false,'btn btn-sm'),
          h('button',{type:'button',class:'btn btn-sm','aria-label':T().cRemove+': '+c.name,onclick:()=>removeCert(c)},T().cRemove))))):null,
      h('p',{class:'r-cert-count','aria-live':'polite'},T().cCount(S.certs.filter(c=>c.id).length,CERT_MAX)),
      n<CERT_MAX&&h('div',{class:'r-actions'},certPicker('r-certs-add',n?T().cAddMore:T().cAdd,fl=>onCertFiles(fl),true,'btn')),
      S.certErr&&h('p',{class:'r-alert',role:'alert'},S.certErr),
      err&&h('small',{class:'r-err'},err));
  }
  async function refreshStatus(){
    const cur=S.current;if(!cur)return;
    const res=await api('/registrations/'+cur.id+'/status',{token:cur.token}).catch(()=>({ok:false}));
    if(res.ok&&res.data&&S.current===cur){Object.assign(cur,res.data);render()}
  }
  async function uploadMoreCert(ev){
    ev.preventDefault();
    const cur=S.current,input=document.getElementById('r-cert-more'),file=input&&input.files&&input.files[0];
    if(!file||cur.certBusy)return;
    cur.certErr='';cur.certOk='';cur.certBusy=true;render();
    try{
      const p=await prepareCert(file);
      if(p.err)cur.certErr=p.err;
      else{
        const fd=new FormData();fd.set('token',cur.token);fd.set('file',p.file,p.file.name);
        const r=await api('/registrations/'+cur.id+'/team-certificates',fd);
        if(r.ok&&r.data){Object.assign(cur,r.data);cur.certOk=T().cSent}
        else cur.certErr=r.status===403?T().rBad:certErrText(r);
      }
    }catch(e){cur.certErr=T().cFail}
    cur.certBusy=false;render();
  }
  function viewCertStatus(cur){
    const list=cur.certificates||[];
    const active=list.filter(c=>c.status!=='rejected').length;
    const needMore=list.some(c=>c.status==='rejected')&&active<CERT_MAX&&cur.status!=='cancelled'&&cur.status!=='spam';
    return [h('section',{class:'r-card r-certs'},h('h2',null,T().cAfter),
      h('ul',{class:'r-cert-list'},list.map((c,i)=>h('li',{class:'r-cert r-cert-st-'+c.status},
        h('span',{class:'r-cert-name'},h('b',null,(i+1)+'. '+c.fileName),
          h('small',null,c.status==='rejected'?T().cRejected(c.rejectReason):T().cSt[c.status]||''))))),
      cur.certOk&&h('p',{class:'r-hint',role:'status'},cur.certOk)),
      needMore&&h('form',{class:'r-card r-upload',novalidate:true,onsubmit:uploadMoreCert},
        h('h2',null,T().cReplaceTitle),h('p',{class:'r-hint'},T().cReplaceHint),
        h('input',{type:'file',id:'r-cert-more',accept:'.jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf','aria-label':T().cReplaceTitle,
          onchange:()=>{cur.certErr='';const b=document.getElementById('r-cert-send');if(b)b.disabled=false}}),
        cur.certErr&&h('p',{class:'r-alert',role:'alert'},cur.certErr),
        h('div',{class:'r-actions'},h('button',{class:'btn btn-pri',type:'submit',id:'r-cert-send',disabled:true},cur.certBusy?T().sending:T().cSend)))];
  }

  /* ── шаг 4: оплата и чек ─────────────────────────────────────────── */
  async function openSaved(r){
    S.current={...r,status:null,receipts:0,rejectReason:''};S.view='done';render(true);
    const res=await api('/registrations/'+r.id+'/status',{token:r.token}).catch(()=>({ok:false,status:0}));
    if(res.ok&&res.data){Object.assign(S.current,res.data);remember({...r,track:res.data.track,stage:res.data.stage})}
    else if(res.status===403){S.current.bad=true}
    render();
  }
  async function shrink(file,steps){
    if(file.size<=MAX_BYTES&&/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.type))return file;
    if(!/^image\//.test(file.type))return file;
    let bmp=null;try{bmp=await createImageBitmap(file)}catch(e){return file}
    for(const [side,qual] of steps||[[1600,.82],[1280,.75],[1024,.7]]){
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
      h('p',null,h('b',null,cur.name||''),h('br'),[tracks.length>1?L(tracks.find(t=>t.id===cur.track)?.name):'',L(stg(stages.find(s=>s.id===cur.stage),cur.track)?.name)].filter(Boolean).join(' · ')),
      cur.status&&h('p',{class:'r-status r-st-'+cur.status},T().st[cur.status]||''),
      cur.status==='rejected'&&h('p',{class:'r-alert'},T().rejected(cur.rejectReason)),
      cur.bad&&h('p',{class:'r-alert'},T().rBad))];
    if(!cur.bad&&Array.isArray(cur.certificates))kids.push(...viewCertStatus(cur).filter(Boolean));
    if(cur.status!=='confirmed'&&cur.status!=='cancelled'&&cur.status!=='spam'&&!cur.bad){
      // Чек прикладывали к анкете (type:'receipt') и он дошёл — ссылка на оплату больше не нужна.
      const inForm=(F.fields||[]).some(f=>f.type==='receipt');
      if(!(inForm&&cur.status==='receipt'))kids.push(h('section',{class:'r-card'},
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
      h('button',{class:'btn',type:'button',onclick:()=>{S.current=null;S.view='choose';history.replaceState(null,'',location.pathname+location.search);render(true)}},F.another?L(F.another):T().another),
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

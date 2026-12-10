/* Google Analytics (GA4) G-MH8ZEQGWCF — the config half of the Google tag.
   The loader is <script async src="https://www.googletagmanager.com/gtag/js…"> in
   each page's <head>. A file rather than inline, like metrika.js: the CSP in
   vercel.json (script-src 'self') blocks inline scripts. */
window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments);}
gtag('js',new Date());
// page_location без #фрагмента: в ссылке возврата к анкете после # лежит секрет участника.
gtag('config','G-MH8ZEQGWCF',{page_location:location.origin+location.pathname+location.search});

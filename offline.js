// Hoort bij sw.js, in beide apps gelijk: zet het bewaren aan en vertelt of gegevens uit de bewaarde kopie komen.
const Bewaar=(()=>{const dag=d=>new Date(d).toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'}),sw='serviceWorker'in navigator;
 if(sw)navigator.serviceWorker.register('sw.js').catch(()=>{});
 // op: tijdstip waarop een antwoord is bewaard, 0 als het vers van het internet komt
 const op=r=>+r.headers.get('x-bewaard')||0;
 return{op,vandaag:d=>dag(d)===dag(Date.now()),
  // liefst een verse stand; anders de nieuwste bewaarde
  async stand(urls){let best=null;for(const u of urls)try{const r=await fetch(u,{cache:'no-store'});if(!r.ok)continue;const j=await r.json(),o=op(r);if(!j.bijgewerkt)continue;if(!o)return{j,op:0};if(!best||new Date(j.bijgewerkt)>new Date(best.j.bijgewerkt))best={j,op:o}}catch{}return best},
  vul(){if(sw)navigator.serviceWorker.ready.then(r=>r.active.postMessage({urls:performance.getEntriesByType('resource').map(q=>q.name)})).catch(()=>{})}}})();

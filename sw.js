// Bewaart de app op het toestel, zodat hij ook werkt als het internet (even) wegvalt.
// In beide apps gelijk. Verhoog V als hier of in VAST iets verandert.
const V=1,APP=new URL(registration.scope).pathname.split('/').filter(Boolean).pop()||'app',C=`${APP}-v${V}`,K=`${APP}-kaart`;
const RAW=r=>`https://raw.githubusercontent.com/snzt-terlet/${r}/main/data.json`;
const PAGINA=['./','route.html','offline.js','route.js','netwerk.json','plekken.json','manifest.webmanifest'],VAST=['leaflet/leaflet.js','leaflet/leaflet.css','icoon-180.png','icoon-192.png'],STAND=['data.json',RAW('familie-naardesneeuw'),RAW('tiaraski-2027')];
const vol=u=>new URL(u,registration.scope).href,WACHT=3000,MAXKAART=800;
// alleen deze soorten worden bewaard, al het andere gaat gewoon naar het internet
const soort=u=>{const q=new URL(u);if(q.host==='tile.openstreetmap.org')return'kaart';if(/^fonts\.(googleapis|gstatic)\.com$/.test(q.host))return'vast';if(q.host==='api.open-meteo.com')return'data';
 if(q.host==='raw.githubusercontent.com')return STAND.includes(q.href)?'data':null;if(q.origin!==location.origin)return null;if(q.pathname.endsWith('/data.json'))return'data';
 const p=new URL(registration.scope).pathname;return !q.pathname.startsWith(p)?null:/^(leaflet\/|icoon-)/.test(q.pathname.slice(p.length))?'vast':'pagina'};
const sleutel=u=>{const q=new URL(u);q.hash='';if(q.origin===location.origin){q.search='';q.pathname=q.pathname.replace(/\/index\.html$/,'/')}return q.href};
const pot=s=>caches.open(s==='kaart'?K:C),pak=async(k,s)=>(await pot(s)).match(k,{ignoreVary:true}),op=r=>+r.headers.get('x-bewaard');
const bewaar=async(k,s,r)=>{const h=new Headers(r.headers);h.set('x-bewaard',Date.now());const c=await pot(s);await c.put(k,new Response(await r.blob(),{headers:h}));
 if(s==='kaart'&&Math.random()<.05){const a=await c.keys();await Promise.all(a.slice(0,Math.max(0,a.length-MAXKAART)).map(q=>c.delete(q)))}};
// haal op en bewaar; vol toestel mag de app niet stukmaken
const haal=async(req,k,s)=>{const r=await fetch(req);if(r.status===200)await bewaar(k,s,r.clone()).catch(()=>{});return r};
const extern=(req,s)=>s==='kaart'||s==='vast'&&new URL(req.url).origin!==location.origin?new Request(req,{mode:'cors',credentials:'omit'}):req;
let traagTot=0,dataTraag=false;
addEventListener('install',e=>{skipWaiting();e.waitUntil((async()=>{await Promise.all([...PAGINA,...VAST].map(async u=>{const k=vol(u),r=await fetch(k,{cache:'no-cache'});if(r.status!==200)throw Error(u);await bewaar(k,'pagina',r)}));
 await Promise.all(STAND.map(u=>haal(new Request(vol(u),{cache:'no-cache'}),vol(u),'data').catch(()=>{})))})())});
addEventListener('activate',e=>e.waitUntil((async()=>{for(const n of await caches.keys())if(n.startsWith(APP+'-')&&n!==C&&n!==K)await caches.delete(n);await clients.claim()})()));
addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;const s=soort(q.url);if(!s)return;const k=sleutel(q.url);
 if(s==='kaart'||s==='vast'){const a=(async()=>{const oud=await pak(k,s);if(oud&&(s==='vast'||Date.now()-op(oud)<6048e5))return oud;try{const r=await haal(extern(q,s),k,s);return r.ok||!oud?r:oud}catch(f){if(oud)return oud;throw f}})();e.respondWith(a);return}
 const net=haal(q,k,s);e.waitUntil(net.catch(()=>{}));
 e.respondWith((async()=>{const oud=await pak(k,s);if(!oud)return net;
  // net al gemerkt dat het internet hapert: pagina-onderdelen direct uit de bewaarde kopie
  const traag=q.mode!=='navigate'&&Date.now()<traagTot;if(traag&&s==='pagina')return oud;
  const r=await Promise.race([net.catch(()=>null),new Promise(ok=>setTimeout(ok,traag?(s==='data'&&dataTraag?800:2500):WACHT,null))]);
  if(r&&(r.ok||s==='pagina'&&r.status<500)){if(q.mode==='navigate')traagTot=0;dataTraag=false;return r}if(!r){traagTot=Date.now()+15e3;dataTraag=s==='data'}return oud})())});
// na het openen: vul aan wat deze pagina gebruikte en ververs wat ouder is dan tien minuten
addEventListener('message',e=>{const u=e.data?.urls;if(!Array.isArray(u))return;e.waitUntil((async()=>{
 for(const[a,max]of[[u,Infinity],[[...PAGINA,...STAND].map(vol),6e5]])await Promise.all(a.map(async x=>{const s=soort(x);if(!s)return;const k=sleutel(x),oud=await pak(k,s);if(oud&&Date.now()-op(oud)<max)return;await haal(extern(new Request(x,{cache:max===6e5?'no-cache':'default'}),s),k,s).catch(()=>{})}))})())});

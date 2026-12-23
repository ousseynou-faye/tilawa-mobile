// Seuls les fichiers publics de l’interface locale sont mis en cache.
// Ne jamais intercepter les MP3, sauvegardes, identifiants ou requêtes WebDAV.
const assets={"icone-180.png": "7cb6901d068cbdbd75dba3069013c7e601632b6d1ef1cd640ec3f7dd93a05f42", "icone-192.png": "6c1250039dc7578cad2e8b184eeddbeae78efecd2eb56ca38959820ff7840d83", "icone-512.png": "19c16cde1c418d32b68a16ff00db4fe6d90484c6b7b0e811dfaeb457766a4ba2", "index.html": "e2d99c9457e6eae0f9ff1de0243dfdf07b8691694def20268932bcaf53ab2593", "manifest.webmanifest": "25141cf033442c9d6a9f842ab6a334977b7381a742e908d9fe880b6f41e6883b", "tilawa.bin": "fbb3969040df6d007f258c22deb754371104ec26dbbeb4668b84558d1c080e16"};
const prefix='tilawa-shell:'+self.registration.scope+':';
const name=prefix+'b44b6da6c23a17e4f2de';
const base=self.registration.scope;
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(name);
 try{
  for(const [file,hash] of Object.entries(assets)){
   const url=new URL(file,base).href;
   const r=await fetch(url,{cache:'no-store',redirect:'error'});
   if(!r.ok)throw Error('Fichier indisponible');
   const digest=await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer());
   if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==hash)throw Error('Version incohérente');
   await cache.put(url,r)
  }
 }catch(e){await caches.delete(name);throw e}
})()));
self.addEventListener('message',e=>{if(e.data==='activate')e.waitUntil(self.skipWaiting())});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==name)await caches.delete(k);
 await self.clients.claim()
})()));
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method!=='GET'||!r.url.startsWith(base)||r.headers.has('Authorization'))return;
 const file=r.url.slice(base.length).split('?')[0]||'index.html';
 if(!Object.hasOwn(assets,file))return;
 e.respondWith((async()=>{
  const match=await (await caches.open(name)).match(new URL(file,base).href);
  return match||fetch(r)
 })())
})
// Rappel du téléphone. Le navigateur choisit l’heure ; rien n’est envoyé à un serveur.
const memo=new URL('rappels.json',base).href;
async function rappel(){
 const cache=await caches.open('tilawa-rappels'),saved=await cache.match(memo);
 if(!saved)return;
 const state=await saved.json(),now=new Date(),day=now.toISOString().slice(0,10),hour=now.getUTCHours();
 if(!state.on||state.open===day||state.shown===day||hour<6||hour>21)return;
 await self.registration.showNotification('Tilāwa · Programme du jour',{body:'Un verset, un hadith et ta révision t’attendent.',lang:'fr',tag:'tilawa-jour',icon:'./icone-192.png',badge:'./icone-192.png',data:{i:'jour'}});
 await cache.put(memo,new Response(JSON.stringify({...state,shown:day})))
}
self.addEventListener('periodicsync',e=>{if(e.tag==='tilawa-rappel')e.waitUntil(rappel())});
self.addEventListener('notificationclick',e=>{
 const i=e.notification.data?.i;e.notification.close();
 e.waitUntil((async()=>{
  const open=(await self.clients.matchAll({type:'window',includeUncontrolled:true})).find(c=>c.url.startsWith(base));
  if(open){if(i!==undefined)open.postMessage({rappel:i});await open.focus().catch(()=>{})}
  else await self.clients.openWindow(base+(i===undefined?'':'?rappel='+i))
 })())
});

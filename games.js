// Locked game shelf: the sheets in games/ are encrypted, and open only with the shelf password.
// The password unlocks a private key (games/key.json); each sheet and its title are sealed to that key.
(function(){
const $=id=>document.getElementById(id),S=window.crypto&&crypto.subtle;
const PDFJS='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/';
const INFO=new TextEncoder().encode('quick-sheets game shelf v1'),LS='sb.gamekey';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const b64=u=>{let s='';for(const c of u)s+=String.fromCharCode(c);return btoa(s)};
let priv=null,items=null,keyFile=null,pdfjs=null,blobUrl=null,want=null,busy=null,openTok=0;

// capitals, spaces and dashes don't matter, so the password is easy to type on a phone
const normPass=p=>p.toLowerCase().replace(/[^a-z0-9]+/g,'');
async function json(p){const r=await fetch(p,{cache:'no-cache'});if(!r.ok)throw new Error('missing '+p);return r.json()}
async function unwrap(pass){
  keyFile=keyFile||await json('games/key.json');
  const pk=await S.importKey('raw',new TextEncoder().encode(keyFile.norm?normPass(pass):pass),'PBKDF2',false,['deriveKey']);
  const w=await S.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:unb64(keyFile.salt),iterations:keyFile.iter},pk,{name:'AES-GCM',length:256},false,['decrypt']);
  return new Uint8Array(await S.decrypt({name:'AES-GCM',iv:unb64(keyFile.iv)},w,unb64(keyFile.wrapped)))}
const usePk8=p8=>S.importKey('pkcs8',p8,{name:'ECDH',namedCurve:'P-256'},false,['deriveBits']);
async function openBox(box){
  const pub=await S.importKey('raw',box.slice(0,65),{name:'ECDH',namedCurve:'P-256'},false,[]);
  const bits=await S.deriveBits({name:'ECDH',public:pub},priv,256);
  const hk=await S.importKey('raw',bits,'HKDF',false,['deriveKey']);
  const k=await S.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(0),info:INFO},hk,{name:'AES-GCM',length:256},false,['decrypt']);
  return new Uint8Array(await S.decrypt({name:'AES-GCM',iv:box.slice(65,77)},k,box.slice(77)))}
async function loadItems(){
  const idx=await json('games/index.json');
  items=await Promise.all(idx.items.map(async it=>Object.assign(JSON.parse(new TextDecoder().decode(await openBox(unb64(it.m)))),{f:it.f,k:it.k||'pdf'})));
  items.sort((a,b)=>a.g.localeCompare(b.g)||a.t.localeCompare(b.t)||(a.k==='abc'?-1:1));
  loadSongs()}
// Converted songs join the songbook library (favorites, folders, levels, sound) once unlocked.
let songsP=null;
function loadSongs(){
  if(songsP)return songsP;
  songsP=Promise.all(items.filter(i=>i.k==='abc').map(async i=>{
    try{const r=await fetch('games/'+i.f+'.bin');if(!r.ok)return null;
      const s=JSON.parse(new TextDecoder().decode(await openBox(new Uint8Array(await r.arrayBuffer()))));
      const link=typeof s.link==='string'&&/^https:\/\/[\w.-]+\/[\w\/.-]*$/.test(s.link)?s.link:null;
      return {id:'g-'+i.f,sec:'games',title:s.t,by:s.g+(s.by?' · '+s.by:''),src:'converted',head:s.head.join('\n'),struct:s,pdf:s.pdf||null,link,checked:s.checked||''}}
    catch(e){return null}})).then(list=>{
      const S=window.SONGS||[];for(const x of list)if(x&&!S.some(y=>y.id===x.id))S.push(x);
      if(window.SongbookRefresh)window.SongbookRefresh();return list.filter(Boolean)});
  return songsP}
function dropSongs(){const S=window.SONGS||[];for(let i=S.length-1;i>=0;i--)if(S[i].struct)S.splice(i,1);songsP=null;if(window.SongbookRefresh)window.SongbookRefresh()}
function saved(){try{return localStorage.getItem(LS)}catch(e){return null}}
async function ready(){ // unlock with the key this device remembers, if any
  if(items)return true;if(!S)return false;const k=saved();if(!k)return false;
  if(!busy)busy=(async()=>{try{priv=await usePk8(unb64(k));await loadItems();return true}catch(e){priv=null;items=null;return false}finally{busy=null}})();
  return busy}

function view(which){for(const id of ['glock','gshelf','gview'])$(id).hidden=id!==which}
// shelf groups: one heading per series (sealed with each entry as grp), so the list stays short on a phone
const series=i=>i.grp||i.g;
const bare=t=>t.replace(/\s*\(arr\.[^)]*\)\s*$/,''),arr=t=>(t.match(/\((arr\.[^)]*)\)\s*$/)||['',''])[1];
function drawShelf(){
  const q=$('gq').value.trim().toLowerCase();
  const conv=items.filter(i=>i.k==='abc'),covered=new Set(conv.map(i=>i.pdf).filter(Boolean));
  const rows=items.filter(i=>(i.k==='abc'||!covered.has(i.f))&&(!q||(i.t+' '+i.g).toLowerCase().includes(q)));
  const groups=[...new Set(rows.map(series))].sort((a,b)=>a.localeCompare(b));
  const sub=i=>{const s=series(i);if(i.g===s)return '';const r=i.g.startsWith(s)?i.g.slice(s.length).replace(/^[\s:\-]+/,''):i.g;return esc(r||i.g)+' · '};
  $('gsheets').innerHTML=rows.length?groups.map(g=>`<h3>${esc(g)}</h3><ol>${rows.filter(i=>series(i)===g).sort((a,b)=>a.g.localeCompare(b.g)||a.t.localeCompare(b.t)).map(i=>i.k==='abc'
      ?`<li class="two"><a href="#g-${i.f}">${esc(i.t)}<small>${sub(i)}notation</small></a>${i.pdf?`<a class="pdfl" href="#g/${i.pdf}" aria-label="PDF of ${esc(i.t)}">PDF</a>`:''}</li>`
      :`<li><a href="#g/${i.f}">${esc(bare(i.t))}<small>${sub(i)}PDF${arr(i.t)?' · '+esc(arr(i.t)):''}</small></a></li>`).join('')}</ol>`).join('')
    :'<p class="empty">No sheets match.</p>';
  const nPdf=items.filter(i=>i.k!=='abc').length,nConv=conv.length,nOnly=nPdf-covered.size;
  $('gcount').textContent=`${nConv+nOnly} songs in ${new Set(items.map(series)).size} groups. ${nConv} are in the songbook's notation, with sound and levels; ${nOnly} open as PDFs.`}
function closeSheet(){openTok++;if(blobUrl){URL.revokeObjectURL(blobUrl);blobUrl=null}$('gpages').innerHTML=''}

async function show(f){ // f: a sheet to open, or null for the list
  want=f||null;closeSheet();
  if(!S){view('glock');$('gmsg').textContent='This browser can only unlock the sheets on a secure (https) page.';return}
  if(!(await ready())){view('glock');$('gmsg').textContent=f?'Type the password to open this sheet.':'';return}
  if(!want){view('gshelf');drawShelf();return}
  const it=items.find(i=>i.f===want);if(!it){view('gshelf');drawShelf();return}
  view('gview');const tok=++openTok;
  $('gtitle').textContent=it.t.replace(/\s*\(arr\.[^)]*\)\s*$/,'');$('ggame').textContent=it.g+((it.t.match(/\((arr\.[^)]*)\)\s*$/)||['',''])[1]?' · '+it.t.match(/\((arr\.[^)]*)\)\s*$/)[1]:'');
  $('gstatus').textContent='Opening…';$('gopen').hidden=true;
  let pdf;
  try{const r=await fetch('games/'+it.f+'.bin');if(!r.ok)throw 0;pdf=await openBox(new Uint8Array(await r.arrayBuffer()))}
  catch(e){if(tok===openTok)$('gstatus').textContent='This sheet could not be opened. Check the connection and try again.';return}
  if(tok!==openTok)return;
  blobUrl=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));$('gopen').href=blobUrl;$('gopen').hidden=false;
  try{
    if(!pdfjs){pdfjs=await import(PDFJS+'pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.mjs'}
    const doc=await pdfjs.getDocument({data:pdf.slice()}).promise;
    const w=Math.max(320,$('gpages').clientWidth),dpr=Math.min(2,window.devicePixelRatio||1);
    for(let p=1;p<=doc.numPages;p++){if(tok!==openTok)return;
      const page=await doc.getPage(p),vp0=page.getViewport({scale:1}),vp=page.getViewport({scale:w/vp0.width*dpr});
      const c=document.createElement('canvas');c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);c.setAttribute('aria-label',`Page ${p} of ${doc.numPages}`);
      $('gpages').appendChild(c);await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise}
    $('gstatus').textContent=doc.numPages>1?`${doc.numPages} pages.`:'';
  }catch(e){if(tok!==openTok)return;
    $('gpages').innerHTML=`<iframe title="${esc(it.t)}" src="${blobUrl}"></iframe>`;$('gstatus').textContent='If the sheet looks cut off, tap "Open as PDF".'}}

$('glockf').addEventListener('submit',async e=>{e.preventDefault();const pass=$('gpass').value.trim();if(!pass)return;
  $('gunlock').disabled=true;$('gmsg').textContent='Checking…';
  try{const p8=await unwrap(pass);priv=await usePk8(p8);await loadItems();try{localStorage.setItem(LS,b64(p8))}catch(e){}
    $('gpass').value='';$('gmsg').textContent='';show(want)}
  catch(err){priv=null;items=null;$('gmsg').textContent=/missing/.test(err&&err.message)?'The locked sheets could not be loaded. Check the connection and try again.':'That password didn\'t work. Check the spelling.'}
  finally{$('gunlock').disabled=false}});
$('gq').addEventListener('input',drawShelf);
$('gforget').onclick=()=>{const b=$('gforget');if(!b.dataset.armed){b.dataset.armed='1';b.textContent='Tap again to forget it on this device';return}
  b.dataset.armed='';b.textContent='Forget the password on this device';try{localStorage.removeItem(LS)}catch(e){}priv=null;items=null;dropSongs();closeSheet();view('glock');$('gmsg').textContent='Forgotten on this device.'};
window.GameShelf={show,close:closeSheet,ready};
// unlock in the background when this device remembers the password, so game songs appear in the library
if(saved())ready();
})();

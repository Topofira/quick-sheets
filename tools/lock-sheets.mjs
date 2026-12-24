// Locks PDF sheets for the game shelf, so the public repo only holds unreadable files.
//
//   node tools/lock-sheets.mjs init                 make games/key.json (asks for QS_PASSWORD in the environment)
//   node tools/lock-sheets.mjs add <list.tsv> <dir>  lock every PDF in the list that isn't on the shelf yet
//   node tools/lock-sheets.mjs addsong <songs.jsonl> [--replace]  lock converted songs (one {"src":..., "song":{...}} per line);
//                                                 --replace updates songs already on the shelf in place
//   QS_PASSWORD=... node tools/lock-sheets.mjs group <rules.json>   sealed shelf headings from [["regex","Heading"],...] (keep the file out of the repo)
//   QS_PASSWORD=old QS_NEW_PASSWORD=new node tools/lock-sheets.mjs repass   (capitals, spaces and dashes are ignored from then on)
//   node tools/lock-sheets.mjs check                open every locked sheet with QS_PASSWORD to prove it works
//
// list.tsv has one sheet per line: source id <TAB> game <TAB> title. The PDF is <dir>/<source id>.pdf.
// Adding sheets needs only the public key in games/key.json, never the password.
// Never put the password or the plain PDFs in this repository.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const S=globalThis.crypto.subtle,R=n=>globalThis.crypto.getRandomValues(new Uint8Array(n));
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),G=join(ROOT,'games');
const KEY=join(G,'key.json'),IDX=join(G,'index.json');
const b64=u=>Buffer.from(u).toString('base64'),unb64=s=>new Uint8Array(Buffer.from(s,'base64'));
const INFO=new TextEncoder().encode('quick-sheets game shelf v1');
const ITER=600000;

async function seal(pubRaw,bytes){ // ephemeral ECDH P-256 + HKDF-SHA256 + AES-256-GCM
  const pub=await S.importKey('raw',pubRaw,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const eph=await S.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const bits=await S.deriveBits({name:'ECDH',public:pub},eph.privateKey,256);
  const hk=await S.importKey('raw',bits,'HKDF',false,['deriveKey']);
  const k=await S.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(0),info:INFO},hk,{name:'AES-GCM',length:256},false,['encrypt']);
  const iv=R(12),ct=new Uint8Array(await S.encrypt({name:'AES-GCM',iv},k,bytes));
  const epk=new Uint8Array(await S.exportKey('raw',eph.publicKey));
  const out=new Uint8Array(65+12+ct.length);out.set(epk,0);out.set(iv,65);out.set(ct,77);return out}
const normPass=p=>p.toLowerCase().replace(/[^a-z0-9]+/g,''); // same as games.js
async function unwrap(key,pass){
  const pk=await S.importKey('raw',new TextEncoder().encode(key.norm?normPass(pass):pass),'PBKDF2',false,['deriveKey']);
  const w=await S.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:unb64(key.salt),iterations:key.iter},pk,{name:'AES-GCM',length:256},false,['decrypt']);
  return new Uint8Array(await S.decrypt({name:'AES-GCM',iv:unb64(key.iv)},w,unb64(key.wrapped)))}
async function unlock(key,pass){
  const pk=await S.importKey('raw',new TextEncoder().encode(key.norm?normPass(pass):pass),'PBKDF2',false,['deriveKey']);
  const w=await S.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:unb64(key.salt),iterations:key.iter},pk,{name:'AES-GCM',length:256},false,['decrypt']);
  const p8=await S.decrypt({name:'AES-GCM',iv:unb64(key.iv)},w,unb64(key.wrapped));
  return S.importKey('pkcs8',p8,{name:'ECDH',namedCurve:'P-256'},false,['deriveBits'])}
async function open(priv,box){
  const pub=await S.importKey('raw',box.slice(0,65),{name:'ECDH',namedCurve:'P-256'},false,[]);
  const bits=await S.deriveBits({name:'ECDH',public:pub},priv,256);
  const hk=await S.importKey('raw',bits,'HKDF',false,['deriveKey']);
  const k=await S.deriveKey({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(0),info:INFO},hk,{name:'AES-GCM',length:256},false,['decrypt']);
  return new Uint8Array(await S.decrypt({name:'AES-GCM',iv:box.slice(65,77)},k,box.slice(77)))}
const hex=u=>Buffer.from(u).toString('hex');
const tag=async id=>hex(new Uint8Array(await S.digest('SHA-256',new TextEncoder().encode('qs-src:'+id)))).slice(0,20);

const [cmd,a,b]=process.argv.slice(2);
if(cmd==='init'){
  const pass=process.env.QS_PASSWORD;if(!pass)throw new Error('Set QS_PASSWORD');
  if(existsSync(KEY))throw new Error('games/key.json already exists');
  mkdirSync(G,{recursive:true});
  const kp=await S.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const p8=await S.exportKey('pkcs8',kp.privateKey),pubRaw=await S.exportKey('raw',kp.publicKey);
  const salt=R(16),iv=R(12);
  const pk=await S.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
  const w=await S.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITER},pk,{name:'AES-GCM',length:256},false,['encrypt']);
  const wrapped=await S.encrypt({name:'AES-GCM',iv},w,p8);
  writeFileSync(KEY,JSON.stringify({v:1,iter:ITER,salt:b64(salt),iv:b64(iv),wrapped:b64(new Uint8Array(wrapped)),pub:b64(new Uint8Array(pubRaw))},null,1)+'\n');
  if(!existsSync(IDX))writeFileSync(IDX,JSON.stringify({v:1,items:[]})+'\n');
  console.log('made games/key.json');
}else if(cmd==='add'){
  const key=JSON.parse(readFileSync(KEY,'utf8')),idx=JSON.parse(readFileSync(IDX,'utf8')),pub=unb64(key.pub);
  const have=new Set(idx.items.map(x=>x.src));let n=0;
  for(const line of readFileSync(a,'utf8').split('\n')){
    const [id,game,title]=line.split('\t');if(!id||!title)continue;
    const src=await tag(id);if(have.has(src))continue;
    const pdf=readFileSync(join(b,id+'.pdf'));
    if(pdf.subarray(0,5).toString()!=='%PDF-')throw new Error('Not a PDF: '+id);
    const f=hex(R(8));
    writeFileSync(join(G,f+'.bin'),await seal(pub,pdf));
    const m=await seal(pub,new TextEncoder().encode(JSON.stringify({g:game.trim(),t:title.trim()})));
    idx.items.push({f,src,m:b64(m)});have.add(src);n++}
  writeFileSync(IDX,JSON.stringify(idx)+'\n');
  console.log(`added ${n}, shelf now has ${idx.items.length}`);
}else if(cmd==='addsong'){
  // song: {v:1, g, t, by, head:[...], voices:[{id,decl,bars:[...]}], melhead:[...], mel:{id,decl,bars}, pdf?, checked}
  const key=JSON.parse(readFileSync(KEY,'utf8')),idx=JSON.parse(readFileSync(IDX,'utf8')),pub=unb64(key.pub);
  const have=new Set(idx.items.map(x=>x.src));let n=0;const replace=process.argv.includes('--replace');
  for(const line of readFileSync(a,'utf8').split('\n')){
    if(!line.trim())continue;
    const {src:id,song}=JSON.parse(line);
    if(!id||!song||song.v!==1||!song.t||!Array.isArray(song.voices))throw new Error('bad song line');
    const src=await tag(id);
    let f;
    if(have.has(src)){
      if(!replace)continue;
      const old=idx.items.find(x=>x.src===src&&x.k==='abc');if(!old)continue;
      f=old.f;idx.items=idx.items.filter(x=>x!==old);   // same file name, so favorites keep working
    }else f=hex(R(8));
    writeFileSync(join(G,f+'.bin'),await seal(pub,new TextEncoder().encode(JSON.stringify(song))));
    const meta={g:song.g,t:song.t,k:'abc'};if(song.pdf)meta.pdf=song.pdf;
    idx.items.push({f,src,k:'abc',m:b64(await seal(pub,new TextEncoder().encode(JSON.stringify(meta))))});have.add(src);n++}
  writeFileSync(IDX,JSON.stringify(idx)+'\n');
  console.log(`added ${n} songs, shelf now has ${idx.items.length} entries`);
}else if(cmd==='repass'){ // same private key, new password: the sealed sheets don't change
  const key=JSON.parse(readFileSync(KEY,'utf8')),nw=process.env.QS_NEW_PASSWORD;if(!nw)throw new Error('Set QS_PASSWORD and QS_NEW_PASSWORD');
  const p8=await unwrap(key,process.env.QS_PASSWORD||''),salt=R(16),iv=R(12);
  const pk=await S.importKey('raw',new TextEncoder().encode(normPass(nw)),'PBKDF2',false,['deriveKey']);
  const w=await S.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITER},pk,{name:'AES-GCM',length:256},false,['encrypt']);
  const wrapped=new Uint8Array(await S.encrypt({name:'AES-GCM',iv},w,p8));
  writeFileSync(KEY,JSON.stringify({v:1,norm:1,iter:ITER,salt:b64(salt),iv:b64(iv),wrapped:b64(wrapped),pub:key.pub},null,1)+'\n');
  console.log('password changed');
}else if(cmd==='group'){ // set each entry's shelf heading; the rules file stays outside the repo
  const key=JSON.parse(readFileSync(KEY,'utf8')),idx=JSON.parse(readFileSync(IDX,'utf8')),pub=unb64(key.pub);
  const priv=await unlock(key,process.env.QS_PASSWORD||''),rules=JSON.parse(readFileSync(a,'utf8')).map(([re,n])=>[new RegExp(re,'i'),n]);let n=0;
  for(const it of idx.items){const meta=JSON.parse(new TextDecoder().decode(await open(priv,unb64(it.m))));
    const hit=rules.find(([re])=>re.test(meta.g)),grp=hit?hit[1]:undefined;
    if(meta.grp===grp)continue;if(grp)meta.grp=grp;else delete meta.grp;
    it.m=b64(await seal(pub,new TextEncoder().encode(JSON.stringify(meta))));n++}
  writeFileSync(IDX,JSON.stringify(idx)+'\n');console.log(`regrouped ${n} entries`);
}else if(cmd==='check'){
  const key=JSON.parse(readFileSync(KEY,'utf8')),idx=JSON.parse(readFileSync(IDX,'utf8'));
  const priv=await unlock(key,process.env.QS_PASSWORD||'');let n=0;
  for(const it of idx.items){const meta=JSON.parse(new TextDecoder().decode(await open(priv,unb64(it.m))));
    const body=await open(priv,new Uint8Array(readFileSync(join(G,it.f+'.bin'))));
    if(it.k==='abc'){const song=JSON.parse(new TextDecoder().decode(body));if(song.v!==1||!song.voices)throw new Error('bad song '+meta.t)}
    else if(Buffer.from(body.slice(0,5)).toString()!=='%PDF-')throw new Error('bad '+meta.t);n++}
  console.log(`opened ${n} sheets`);
}else console.log('use: init | add <list.tsv> <dir> | addsong <songs.jsonl> [--replace] | group <rules.json> | repass | check');

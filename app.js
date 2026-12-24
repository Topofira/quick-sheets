// Extra links under "Also in Google Drive" on the game shelf. Keep each Drive file private to you ("Restricted").
// The game sheets themselves are locked in games/ (see tools/lock-sheets.mjs).
const GAME_LINKS=[
  // {title:"Song name", game:"Game name", url:"https://drive.google.com/file/d/.../view"}
  {title:"All game sheets (Drive folder)", game:"Zelda, Golden Sun, Final Fantasy X, Pokemon", url:"https://drive.google.com/drive/folders/1EtUkkSb7cFBOCpcxGyxO1qXbFwiogSX2"}
];
(function(){
const $=id=>document.getElementById(id);
const store={get(k,d){try{const v=localStorage.getItem('sb.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('sb.'+k,JSON.stringify(v))}catch(e){}}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const NAMES=['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const BASE={C:0,'C#':1,Db:1,D:2,Eb:3,E:4,F:5,'F#':6,Gb:6,G:7,Ab:8,A:9,Bb:10,B:11};
const SIZES=[1,1.2,1.45,1.75,2.1],SPEEDS=[50,65,80,100,120];
const SECS=[['all','All'],['fav','★ Favorites'],['hymns','Hymns'],['christmas','Christmas'],['classical','Classical'],['folk','Folk & lullabies'],['drills','One-hand drills'],['games','Game music']];
const SONGS=window.SONGS=window.SONGS||[];
let filter=store.get('filter','all'),cur=null,vo=null,ctx=null,play=null;
let sizeI=store.get('size',window.innerWidth<600?1:2),speedI=store.get('speed',3),trans=store.get('trans',{}),level=store.get('level',1),lag=store.get('lag',0);
let favs=store.get('favs',[]),folders=store.get('folders',[]);
const saveLib=()=>{store.set('favs',favs);store.set('folders',folders);$('exp').value=exportCode()};

function keyName(song){const m=song.head.match(/^K:\s*([A-G][b#]?)(m?)/m);const t=trans[song.id]||0;
 const i=((BASE[m[1]]+t)%12+12)%12;return 'Key '+NAMES[i]+(m[2]?' minor':'')+(t?` (${t>0?'+':''}${t})`:'')}
function visible(){const q=$('q').value.trim().toLowerCase();
 let list=SONGS;
 if(filter==='fav')list=list.filter(s=>favs.includes(s.id));
 else if(filter.startsWith('f:')){const f=folders.find(x=>x.id===filter.slice(2));list=f?f.songs.map(id=>SONGS.find(s=>s.id===id)).filter(Boolean):[]}
 else if(filter!=='all'&&filter!=='games')list=list.filter(s=>s.sec===filter);
 if(q)list=(filter==='games'?SONGS:list).filter(s=>(s.title+' '+s.by).toLowerCase().includes(q));
 return list}
function drawFilters(){const all=SECS.concat(folders.map(f=>['f:'+f.id,'📁 '+f.name]));
 if(!all.some(x=>x[0]===filter))filter='all';
 $('filters').innerHTML=all.map(([k,n])=>`<button type="button" data-f="${esc(k)}" aria-pressed="${k===filter}">${esc(n)}</button>`).join('');
 $('fdel').classList.toggle('hidden',!filter.startsWith('f:'));$('fdel').textContent='Delete this folder';$('fdel').dataset.armed=''}
function drawList(){const q=$('q').value.trim();const list=visible();
 const games=filter==='games'&&!q;
 $('list').innerHTML=games?'':list.length?list.map(s=>`<li><button type="button" class="star" data-star="${s.id}" aria-pressed="${favs.includes(s.id)}" aria-label="Favorite ${esc(s.title)}">${favs.includes(s.id)?'★':'☆'}</button><button type="button" class="pick" data-id="${s.id}" aria-current="${cur&&s.id===cur.id&&!showingGames()}">${esc(s.title)}<small>${esc(s.by)}</small></button></li>`).join('')
  :`<li class="empty2">${filter==='fav'?'Tap the star on a song to keep it here.':filter.startsWith('f:')?'This folder is empty. Open a song and tick this folder under the title.':'No songs match.'}</li>`}
const showingGames=()=>/^#(games$|g\/)/.test(location.hash);
function route(){const h=decodeURIComponent(location.hash.slice(1));
 if(h.startsWith('g-')&&!SONGS.some(x=>x.id===h)){$('sheet').hidden=false;$('games').hidden=true;stop();$('title').textContent='Game song';$('by').textContent='';$('pdfl').hidden=true;$('srcl').hidden=true;$('score').innerHTML='<p class="small">Opening… This song is on the locked game shelf. If it does not open, <a href="#games">unlock the shelf</a> first.</p>';return}
 if(h==='games'||h.startsWith('g/')){filter='games';store.set('filter',filter);drawFilters();drawList();$('sheet').hidden=true;$('games').hidden=false;stop();drawGames();if(window.GameShelf)GameShelf.show(h.startsWith('g/')?h.slice(2):null);if(h.startsWith('g/'))window.scrollTo(0,$('games').offsetTop-8);return}
 $('sheet').hidden=false;$('games').hidden=true;if(window.GameShelf)GameShelf.close();
 cur=SONGS.find(s=>s.id===h)||SONGS.find(s=>s.id===store.get('last'))||SONGS[0];if(!cur)return;
 store.set('last',cur.id);drawFilters();drawList();draw()}
function drawFolds(){$('fold').innerHTML=folders.length?folders.map(f=>`<label><input type="checkbox" data-fold="${f.id}" ${f.songs.includes(cur.id)?'checked':''}> ${esc(f.name)}</label>`).join(''):'<span>Make a folder in the library to sort songs, for example "Christmas party".</span>'}
function draw(){stop();
 $('title').textContent=cur.title;$('by').textContent=cur.by+(cur.src==='checked'?' · checked against a hymnal score':cur.src==='original'?' · written for this songbook':'');
 const game=!!cur.struct;
 $('pdfl').hidden=!(game&&cur.pdf);if(game&&cur.pdf)$('pdfl').href='#g/'+cur.pdf;
 $('srcl').hidden=!(game&&cur.link);if(game&&cur.link)$('srcl').href=cur.link;
 $('levels').children[2].hidden=game;const lv=game&&level===3?2:level;
 $('levels').children[1].textContent=game?'Full piano':'Both hands';
 $('note').textContent=game&&cur.link?'Converted from the arrangement credited above; the linked page has the original. Dynamics and pedal marks are left out.':game?'Converted by script from your own PDF, which stays the reference. Every bar was checked to add up in both hands. Grace notes, dynamics and pedal marks are left out, and 8va passages are marked like the PDF and play at written pitch.'
   :'Melodies come from public domain hymnals and scores. The two-hand and fuller parts are simple arrangements built on each song\'s chords. Key, size, level and sound delay are remembered on this device.';
 const f=favs.includes(cur.id);$('fav').textContent=f?'★':'☆';$('fav').setAttribute('aria-pressed',f);$('fav').setAttribute('aria-label',f?'Remove from favorites':'Add to favorites');
 for(const b of $('levels').children)b.setAttribute('aria-pressed',+b.dataset.l===lv);
 $('key').textContent=keyName(cur);$('size').textContent='Size '+(sizeI+1);$('speed').textContent='Speed '+SPEEDS[speedI]+'%';
 $('lag').value=lag;$('lagv').textContent=lag+' ms';drawFolds();
 if(!window.ABCJS||!window.Arrange){$('score').textContent='The music engine did not load. Check the connection and reload.';return}
 const el=$('score'),w=el.clientWidth||800,scale=SIZES[sizeI],t=trans[cur.id]||0,sw=w/scale;
 const per=level===1?(sw>700?4:sw>420?3:2):(sw>760?4:sw>480?3:2);
 if(game){ // converted game songs carry their own line breaks (clef changes need them)
  // shrink a little when the busiest bar would not fit the screen at this size
  const vs=lv===1?[cur.struct.mel]:cur.struct.voices,ws=vs[0].bars.map((b,i)=>Math.max(...vs.map(v=>barWeight(v.bars[i]||'')))).sort((a,b)=>a-b),wmax=ws[Math.floor(ws.length*.85)]||1;
  const fit=Math.min(1,Math.max(.6,(w/scale-90)/(30+wmax*PX))),sc=scale*fit,sw2=w/sc;
  vo=ABCJS.renderAbc('score',structAbc(cur.struct,lv===1,Math.max(260,sw2-20)),{scale:sc,staffwidth:Math.max(260,sw2-20),visualTranspose:t,add_classes:true,paddingleft:0,paddingright:0})[0];
 }else
 vo=ABCJS.renderAbc('score',Arrange.build(cur,level),{scale,staffwidth:Math.max(260,sw-20),visualTranspose:t,add_classes:true,paddingleft:0,paddingright:0,
  wrap:{minSpacing:1.6,maxSpacing:2.6,preferredMeasuresPerLine:per}})[0];
 vo.setUpAudio({midiTranspose:t})}

// Lay out a converted song: pick how many bars fit on each line from how busy the bars are.
const PX=20;
function barWeight(b){const t=b.replace(/"[^"]*"/g,'').replace(/\[[A-Za-z]:[^\]]*\]/g,'').replace(/\[\d/g,'').replace(/\[[^\]]*\]/g,'C');return (t.match(/[A-Ga-gzx]/g)||[]).length}
function structAbc(st,mel,width){
 const vs=mel?[st.mel]:st.voices,head=mel?st.melhead:st.head,n=vs[0].bars.length;
 const w=[];for(let i=0;i<n;i++)w.push(Math.max(...vs.map(v=>barWeight(v.bars[i]||''))));
 const lines=[];let cur=[],used=0;const avail=width-70;
 for(let i=0;i<n;i++){const need=30+w[i]*PX;if(cur.length&&used+need>avail){lines.push(cur);cur=[];used=0}cur.push(i);used+=need}
 if(cur.length)lines.push(cur);
 // abcjs: an inline [V:x clef=..] mid-line starts a new system, so each line re-declares the voice
 // with the clef in force and a change inside a line is written as [K:clef=..]
 const out=head.filter(h=>!/^[TC]:/.test(h)),CL=/\[V:\S+ clef=([\w+-]+)\]/g;
 for(const v of vs){let cur=(/clef=([\w+-]+)/.exec(v.decl)||[,'treble'])[1];const rest=v.decl.replace(/ clef=[\w+-]+/,'');
  for(const ln of lines){let c0=null,row='';
   ln.forEach((i,j)=>{let b=v.bars[i]||'';
    b=b.replace(CL,(m,c,off)=>{const atStart=j===0&&!/[A-Ga-gzx]/.test(b.slice(0,off).replace(/"[^"]*"/g,'').replace(/\[[A-Za-z]:[^\]]*\]/g,''));
     if(c===cur)return '';cur=c;if(atStart){c0=c;return ''}return `[K:clef=${c}]`});
    if(j===0&&c0===null)c0=cur;row+=(j?' ':'')+b});
   out.push(`${rest} clef=${c0}`,row)}}
 return out.join('\n')+'\n'}

// ----- sound: notes are timed on the audio clock, and the lit notes follow the same clock minus the speaker delay
function voice(dest,pitch,t0,d){const f=440*2**((pitch-69)/12);
 const o=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain(),g2=ctx.createGain();
 o.type='triangle';o2.type='sine';o.frequency.value=f;o2.frequency.value=f*2;g2.gain.value=.25;
 o2.connect(g2).connect(g);o.connect(g).connect(dest);const v=pitch<57?.2:.24;
 g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(v,t0+.015);g.gain.exponentialRampToValueAtTime(v*.45,t0+.25);
 g.gain.setValueAtTime(v*.45,t0+Math.max(.05,d*.85));g.gain.exponentialRampToValueAtTime(.0001,t0+d+.12);
 o.start(t0);o2.start(t0);o.stop(t0+d+.15);o2.stop(t0+d+.15)}
function stop(){if(play){cancelAnimationFrame(play.raf);try{play.out.disconnect()}catch(e){}play=null}
 $('play').textContent='Play';for(const e of document.querySelectorAll('#score .on'))e.classList.remove('on')}
function start(){if(play){stop();return}
 try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume()}catch(e){ctx=null}
 if(!vo)return;const tc=new ABCJS.TimingCallbacks(vo,{});const ev=tc.noteTimings.filter(e=>e.type==='event');
 if(!ev.length)return;const m=vo.getMeterFraction(),k=100/SPEEDS[speedI];
 const msWhole=ev[0].millisecondsPerMeasure*m.den/m.num*k;
 const notes=[];for(const e of ev)for(const p of e.midiPitches||[])notes.push({t:p.start*msWhole/1000,d:p.duration*msWhole/1000*.95,p:p.pitch});
 notes.sort((a,b)=>a.t-b.t);
 const marks=ev.map(e=>({t:e.milliseconds*k/1000,end:e.milliseconds*k/1000+Math.max(.1,...(e.midiPitches||[]).map(p=>p.duration))*msWhole/1000,els:(e.elements||[]).flat()}));
 const total=Math.max(...notes.map(n=>n.t+n.d),0);
 const out=ctx?ctx.createGain():null;if(out)out.connect(ctx.destination);
 const t0=ctx?ctx.currentTime+.15:0,wall0=performance.now()+150;
 play={out,raf:0,ni:0,mi:0,lit:[]};$('play').textContent='Stop';
 const tick=()=>{if(!play)return;
  const now=ctx?ctx.currentTime-t0:(performance.now()-wall0)/1000;
  if(ctx)while(play.ni<notes.length&&notes[play.ni].t<now+.4){const n=notes[play.ni++];voice(out,n.p,t0+Math.max(n.t,now),n.d)}
  // what you hear right now = what was sent minus the device and speaker delay
  const delay=ctx?((ctx.outputLatency||0)+(ctx.baseLatency||0)):0;const heard=now-delay-lag/1000;
  play.lit=play.lit.filter(x=>{if(x.end<=heard){x.els.forEach(e=>e.classList.remove('on'));return false}return true});
  while(play.mi<marks.length&&marks[play.mi].t<=heard){const mk=marks[play.mi++];play.lit.forEach(x=>x.els.forEach(e=>e.classList.remove('on')));play.lit=[mk];mk.els.forEach(e=>e.classList.add('on'))}
  if(heard>total+.2){stop();return}
  play.raf=requestAnimationFrame(tick)};
 play.raf=requestAnimationFrame(tick)}

// ----- library: favorites, folders, backup code
function exportCode(){return JSON.stringify({songbook:1,favs,folders:folders.map(f=>({name:f.name,songs:f.songs}))})}
function importCode(txt){let d;try{d=JSON.parse(txt.trim())}catch(e){return 'That code could not be read. Copy the whole code and try again.'}
 if(!d||d.songbook!==1)return 'That does not look like a songbook code.';
 const ok=id=>SONGS.some(s=>s.id===id);let nf=0;
 for(const id of (d.favs||[]))if(ok(id)&&!favs.includes(id))favs.push(id);
 for(const f of (d.folders||[])){if(!f||typeof f.name!=='string')continue;const name=f.name.slice(0,40);let mine=folders.find(x=>x.name===name);
  if(!mine){mine={id:'f'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name,songs:[]};folders.push(mine);nf++}
  for(const id of (f.songs||[]))if(ok(id)&&!mine.songs.includes(id))mine.songs.push(id)}
 saveLib();drawFilters();drawList();if(cur&&!showingGames())draw();
 return `Loaded. ${favs.length} favorites and ${folders.length} folders on this device now.`}
function drawGames(){$('glist').innerHTML=GAME_LINKS.map(g=>`<li><a href="${esc(g.url)}" target="_blank" rel="noopener"><span>${esc(g.title)}</span><span class="small">${esc(g.game||'')}</span></a></li>`).join('')}

$('filters').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;filter=b.dataset.f;store.set('filter',filter);
 if(filter==='games'){location.hash='games';return}
 if(showingGames()){const v=visible();location.hash=(v.find(s=>s.id===store.get('last'))||v[0]||SONGS[0]).id;return}
 drawFilters();drawList()});
$('list').addEventListener('click',e=>{const s=e.target.closest('[data-star]');if(s){toggleFav(s.dataset.star);return}
 const b=e.target.closest('[data-id]');if(b){if(location.hash==='#'+b.dataset.id)route();else location.hash=b.dataset.id;if(window.innerWidth<900)$('sheet').scrollIntoView({behavior:'smooth'})}});
function toggleFav(id){favs=favs.includes(id)?favs.filter(x=>x!==id):favs.concat(id);saveLib();drawList();
 if(cur&&cur.id===id){const f=favs.includes(id);$('fav').textContent=f?'★':'☆';$('fav').setAttribute('aria-pressed',f)}}
$('fav').onclick=()=>cur&&toggleFav(cur.id);
$('q').addEventListener('input',()=>{if(filter==='games'&&$('q').value.trim()){filter='all';drawFilters()}drawList()});
$('fadd').onclick=()=>{const n=$('fname').value.trim().slice(0,40);if(!n)return;
 const f={id:'f'+Date.now().toString(36),name:n,songs:cur&&!showingGames()?[cur.id]:[]};folders.push(f);$('fname').value='';saveLib();
 filter='f:'+f.id;store.set('filter',filter);drawFilters();drawList();if(cur&&!showingGames())drawFolds()};
$('fname').addEventListener('keydown',e=>{if(e.key==='Enter')$('fadd').click()});
$('fdel').onclick=()=>{const b=$('fdel');if(!b.dataset.armed){b.dataset.armed='1';b.textContent='Tap again to delete the folder (songs stay)';return}
 folders=folders.filter(f=>'f:'+f.id!==filter);filter='all';store.set('filter',filter);saveLib();drawFilters();drawList();if(cur&&!showingGames())drawFolds()};
$('fold').addEventListener('change',e=>{const c=e.target.closest('[data-fold]');if(!c)return;const f=folders.find(x=>x.id===c.dataset.fold);if(!f)return;
 f.songs=c.checked?(f.songs.includes(cur.id)?f.songs:f.songs.concat(cur.id)):f.songs.filter(x=>x!==cur.id);saveLib();drawList()});
$('copy').onclick=()=>{const t=$('exp');t.select();(navigator.clipboard?navigator.clipboard.writeText(t.value):Promise.reject()).then(()=>{$('impnote').textContent='Copied.'}).catch(()=>{$('impnote').textContent='Select the code above and copy it.'})};
$('load').onclick=()=>{$('impnote').textContent=importCode($('imp').value);if(/^Loaded/.test($('impnote').textContent))$('imp').value=''};
$('levels').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;level=+b.dataset.l;store.set('level',level);draw()});
$('play').onclick=start;
$('lag').addEventListener('input',()=>{lag=+$('lag').value;store.set('lag',lag);$('lagv').textContent=lag+' ms'});
const redraw=()=>{const p=!!play;draw();if(p)start()};
$('up').onclick=()=>{trans[cur.id]=Math.min(6,(trans[cur.id]||0)+1);store.set('trans',trans);redraw()};
$('down').onclick=()=>{trans[cur.id]=Math.max(-6,(trans[cur.id]||0)-1);store.set('trans',trans);redraw()};
$('bigger').onclick=()=>{sizeI=Math.min(SIZES.length-1,sizeI+1);store.set('size',sizeI);draw()};
$('smaller').onclick=()=>{sizeI=Math.max(0,sizeI-1);store.set('size',sizeI);draw()};
$('fast').onclick=()=>{speedI=Math.min(SPEEDS.length-1,speedI+1);store.set('speed',speedI);redraw()};
$('slow').onclick=()=>{speedI=Math.max(0,speedI-1);store.set('speed',speedI);redraw()};
window.addEventListener('hashchange',route);
let lastW=0,rt;if(window.ResizeObserver)new ResizeObserver(()=>{const w=$('score').clientWidth;if(!showingGames()&&w&&Math.abs(w-lastW)>40){lastW=w;clearTimeout(rt);rt=setTimeout(()=>{if(!play)draw()},150)}}).observe($('score'));
// Ask-for-a-song button, only where this page can reach Claude (it stays hidden on the public site)
$('askf').addEventListener('submit',e=>e.preventDefault());
try{if(window.claude&&claude.use)claude.use("room").then(async room=>{
  const can=await room?.canSendToClaudeSession?.().catch(()=>"off");
  $('askb').hidden=can!=="available";
  const deliver="userActivation" in MessageEvent.prototype?"send":"stage";
  $('askb').onclick=()=>{const v=$('askin').value.trim();if(!v)return;$('asknote').textContent="";
    room.sendToClaudeSession({songRequest:v},{deliver}).then(()=>{$('asknote').textContent="Check the channel."}).catch(()=>{$('asknote').textContent="This may not have reached Claude."})};
}).catch(()=>{})}catch(e){}
$('exp').value=exportCode();
// game songs arrive after the shelf is unlocked; redraw the library and open one if the page asked for it
window.SongbookRefresh=()=>{drawFilters();drawList();const h=decodeURIComponent(location.hash.slice(1));
 if(h.startsWith('g-')&&(!cur||cur.id!==h)&&SONGS.some(x=>x.id===h))route();else if(cur&&!showingGames()&&!cur.struct&&!SONGS.includes(cur))route()};
if(!location.hash&&filter==='games')filter='all';
route();
})();

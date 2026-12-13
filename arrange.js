// Builds the sheet for each level from a song's melody and chord list.
// Level 1: melody with chord letters. Level 2: melody plus left-hand bass notes.
// Level 3: melody with a harmony note under the longer notes, plus a moving left hand.
(function(){
const LET='CDEFGAB',NAT=[0,2,4,5,7,9,11];
const KEYS={C:0,G:1,D:2,A:3,E:4,B:5,'F#':6,'C#':7,F:-1,Bb:-2,Eb:-3,Ab:-4,Db:-5,Gb:-6,Cb:-7};
const MINOR={A:'C',E:'G',B:'D','F#':'A','C#':'E','G#':'B','D#':'F#',D:'F',G:'Bb',C:'Eb',F:'Ab',Bb:'Db',Eb:'Gb'};
function keySig(k){const m=k.match(/^([A-G][b#]?)(m?)/);let n=m[2]?KEYS[MINOR[m[1]]]:KEYS[m[1]];
 const sig=[0,0,0,0,0,0,0];const sh='FCGDAEB',fl='BEADGCF';
 for(let i=0;i<Math.abs(n);i++){if(n>0)sig[LET.indexOf(sh[i])]=1;else sig[LET.indexOf(fl[i])]=-1}return sig}
function frac(s){if(!s)return 1;let m=s.match(/^(\d*)(\/*)(\d*)$/);let n=m[1]?+m[1]:1;if(!m[2])return n;let d=m[3]?+m[3]:2**m[2].length;return n/d}
function head(h){const g=k=>{const m=h.match(new RegExp('^'+k+':\\s*(.*)$','m'));return m?m[1].trim():''};
 const M=g('M').split('/').map(Number),L=g('L').split('/').map(Number);return{num:M[0],den:M[1],L:L[0]/L[1],K:g('K'),Q:g('Q')}}
// pitch helpers: {l:letter index, o:octave (C4 = middle C), a:alter}
const midi=p=>12*(p.o+1)+NAT[p.l]+p.a;
function abcName(p){let s=LET[p.l];if(p.o>=5){s=s.toLowerCase()+"'".repeat(p.o-5)}else s+=','.repeat(4-p.o);return s}
function accStr(a){return a===1?'^':a===-1?'_':a===2?'^^':a===-2?'__':'='}
function parseMel(mel){const re=/(\^\^|\^|__|_|=)?([A-Ga-g])([,']*)([\d\/]*)(-?)|z([\d\/]*)|(\|\]|\|)|(\s+)/g;
 const bars=[[]];let m,gap=false;while((m=re.exec(mel))){if(m[8]){gap=true;continue}const g=gap;gap=false;
  if(m[2]){const c=m[2],up=c===c.toLowerCase();let o=up?5:4;for(const ch of m[3])o+=ch===','?-1:1;
   bars[bars.length-1].push({t:'n',acc:m[1]?{'^':1,'^^':2,'_':-1,'__':-2,'=':0}[m[1]]:null,l:LET.indexOf(c.toUpperCase()),o,ds:m[4],d:frac(m[4]),tie:!!m[5],g})}
  else if(m[6]!==undefined)bars[bars.length-1].push({t:'z',ds:m[6],d:frac(m[6]),g});
  else if(m[7]){bars[bars.length-1].end=m[7];bars.push([])}}
 if(!bars[bars.length-1].length)bars.pop();return bars}
function parseChord(c){if(c==='-')return null;const m=c.match(/^([A-G])([b#]?)(m?)(7?)(?:\/([A-G])([b#]?))?$/);if(!m)return null;
 const r={l:LET.indexOf(m[1]),a:m[2]==='#'?1:m[2]==='b'?-1:0};const q=m[3]?'m':'M',sev=!!m[4];
 const ints=q==='m'?[0,3,7]:[0,4,7];const steps=[0,2,4];if(sev){ints.push(10);steps.push(6)}
 const tones=ints.map((iv,i)=>{const l=(r.l+steps[i])%7;const pc=(NAT[r.l]+r.a+iv)%12;let a=((pc-NAT[l])%12+12)%12;if(a>6)a-=12;return{l,a,pc}});
 const bass=m[5]?(()=>{const l=LET.indexOf(m[5]),a=m[6]==='#'?1:m[6]==='b'?-1:0;return{l,a,pc:(NAT[l]+a+12)%12}})():tones[0];
 return{name:c,tones,bass,sev}}
function slots(chStr,barQ){ // chord slots in quarter beats for one bar
 const parts=chStr.trim().split(/\s+/);const ex=parts.map(p=>{const i=p.lastIndexOf(':');return i>0?{c:p.slice(0,i),q:+p.slice(i+1)}:{c:p,q:null}});
 const fixed=ex.filter(e=>e.q!=null).reduce((s,e)=>s+e.q,0),free=ex.filter(e=>e.q==null).length;
 ex.forEach(e=>{if(e.q==null)e.q=free?(barQ-fixed)/free:0});
 let t=0;const out=[];for(const e of ex){let q=Math.min(e.q,barQ-t);if(q<=1e-9)continue;out.push({ch:parseChord(e.c),name:e.c,start:t,q});t+=q}
 if(out.length&&t<barQ-1e-9)out[out.length-1].q+=barQ-t;return out}
// durations
const OK=[];for(let e=-6;e<=2;e++){const b=2**e;OK.push(b,b*1.5,b*1.75)}OK.sort((a,b)=>b-a); // in whole notes
function split(w){const out=[];let r=w;let g=0;while(r>1e-9&&g++<12){const p=OK.find(x=>x<=r+1e-9);if(!p)break;out.push(p);r-=p}return out}
function dStr(w,L){const u=w/L;const r=Math.round(u*64)/64;if(Math.abs(r-Math.round(r))<1e-9)return r===1?'':String(Math.round(r));
 for(const d of [2,4,8,16,32,64]){const n=r*d;if(Math.abs(n-Math.round(n))<1e-9)return (Math.round(n)===1?'':Math.round(n))+'/'+d}return ''}
// writer that tracks accidentals per bar for one voice
function Writer(sig){this.sig=sig;this.st={}}
Writer.prototype.bar=function(){this.st={}};
Writer.prototype.cur=function(p){const k=p.l+','+p.o;return k in this.st?this.st[k]:this.sig[p.l]};
Writer.prototype.note=function(p){const need=p.a!==this.cur(p);if(need)this.st[p.l+','+p.o]=p.a;return (need?accStr(p.a):'')+abcName(p)};
function place(t,lo,hi){ // put a chord tone {l,a,pc} into a midi range, return pitch
 for(let o=1;o<=7;o++){const p={l:t.l,o,a:t.a};const m=midi(p);if(m>=lo&&m<=hi)return p}return null}
function leftHand(sl,h,level,w){const L=h.L;let s='';
 const note=(ps,wd,first,name)=>{const parts=split(wd);return parts.map((pw,i)=>{const chord=ps.length>1;const nm=ps.map(p=>w.note(p)).join('');
   return (i===0&&first&&name?'"'+name+'"':'')+(chord?'['+nm+']':nm)+dStr(pw,L)+(i<parts.length-1?'-':'')}).join(' ')};
 const rest=wd=>split(wd).map(pw=>'z'+dStr(pw,L)).join(' ');
 for(const x of sl){const wd=x.q/4;
  if(!x.ch){s+=rest(wd)+' ';continue}
  const R=place(x.ch.bass,45,56)||place(x.ch.bass,40,60),r0=place(x.ch.tones[0],45,56);
  if(level===2){s+=note([R],wd,true,x.name)+' ';continue}
  const top=x.ch.sev?x.ch.tones[3]:x.ch.tones[2];
  const third=place(x.ch.tones[1],midi(r0)+1,midi(r0)+12),up=place(top,midi(third)+1,midi(third)+12);
  const dy=[third,up].sort((a,b)=>midi(a)-midi(b));
  const comp=h.den===8; // 6/8 style: beats are dotted quarters
  const beat=comp?1.5:1;
  if(x.q<2*beat-1e-9||Math.abs(x.q/beat-Math.round(x.q/beat))>1e-9){s+=note([R,...dy],wd,true,x.name)+' ';continue}
  const n=Math.round(x.q/beat);const bw=beat/4;const seq=[note([R],bw,true,x.name)];
  for(let i=1;i<n;i++){if(n===4&&i===2){const f=place(x.ch.tones[2],midi(R)-12,midi(R)+8)||R;seq.push(note([f],bw,false))}else seq.push(note(dy,bw,false))}
  s+=seq.join(' ')+' '}
 return s.trim()}
function build(song,level){const h=head(song.head),sig=keySig(h.K),bars=parseMel(song.mel),chs=song.ch.split('|');
 const rw=new Writer(sig),lw=new Writer(sig);const orig=new Writer(sig);let rh='',lh='';
 bars.forEach((bar,bi)=>{rw.bar();lw.bar();orig.bar();const barW=bar.reduce((s,e)=>s+e.d*h.L,0),barQ=barW*4;
  const sl=slots(chs[bi]||'-',barQ);let t=0,si=0,prevTie=bi>0&&bars[bi-1].length&&bars[bi-1][bars[bi-1].length-1].tie;
  for(const e of bar){const q0=t;let ann='';while(si<sl.length&&sl[si].start<=q0+1e-9){if(sl[si].ch&&level===1&&e.t==='n')ann='"'+sl[si].name+'"';si++}
   const cur=sl.slice().reverse().find(x=>x.start<=q0+1e-9);t+=e.d*h.L*4;
   const sp=(e.g||e===bar[0])?' ':'';if(e.t==='z'){rh+=sp+'z'+e.ds;prevTie=false;continue}
   const p={l:e.l,o:e.o,a:e.acc!=null?e.acc:orig.cur(e)};if(e.acc!=null)orig.st[e.l+','+e.o]=e.acc;
   let harm=null;const qd=e.d*h.L*4;
   if(level===3&&!song.noRH&&!prevTie&&cur&&cur.ch&&qd>=1-1e-9){const mp=midi(p),pc=((mp%12)+12)%12;
    if(cur.ch.tones.some(x=>x.pc===pc)){let best=null;for(const tn of cur.ch.tones){if(tn.pc===pc)continue;for(let o=2;o<=6;o++){const c={l:tn.l,o,a:tn.a},d=mp-midi(c);
      if(d>=3&&d<=9&&midi(c)>=55){const sc=Math.abs(d-4)+(d===6?5:0);if(!best||sc<best.sc)best={c,sc}}}}if(best)harm=best.c}}
   const mn=rw.note(p);rh+=sp+ann+(harm?'['+rw.note(harm)+mn+']':mn)+e.ds+(e.tie?'-':'');prevTie=e.tie}
  rh+=' '+(bar.end||'|');
  if(level>1)lh+=leftHand(sl,h,level,lw)+' '+(bar.end||'|')+' '});
 let out='X:1\n'+song.head.replace(/^K:.*$/m,'')+'\n';out=out.replace(/\n+$/,'\n');
 if(level===1)return out+'K:'+h.K+'\n'+rh.trim()+'\n';
 return out+'%%score {RH LH}\nV:RH clef=treble\nV:LH clef=bass\nK:'+h.K+'\n[V:RH] '+rh.trim()+'\n[V:LH] '+lh.trim()+'\n'}
const api={build,head,parseMel,parseChord,keySig,midi};
if(typeof module!=='undefined')module.exports=api;else window.Arrange=api;
})();

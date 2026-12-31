{
// ---------- LANGUAGE AND PEOPLE (kept on this device) ----------
const PK='small-steps.prefs';let pref={};try{pref=JSON.parse(localStorage.getItem(PK)||'{}')||{}}catch{}
const keepP=()=>{try{localStorage.setItem(PK,JSON.stringify(pref))}catch{}};
let L=pref.lang==='cs'||pref.lang==='en'?+(pref.lang==='cs'):+/^cs|^sk/i.test(navigator.language||'');
const t=(k,v)=>{let s=UI[k][L];if(v)for(const i in v)s=s.replaceAll('{'+i+'}',v[i]);return s};
const NAME={p1:['Leo','Leo'],p2:['Nina','Nina']},nm=w=>NAME[w]?.[L]||'';
const badge=w=>NAME[w]?`<i class="bd ${w}" aria-hidden="true">${w==='p1'?'L':'N'}</i>`:'';
const A=Object.keys(AREAS),byId=Object.fromEntries(ACTS.map(x=>[x.id,x]));
const pool0=Object.fromEntries(A.map(a=>[a,Array.from({length:12},(_,m)=>ACTS.filter(x=>x.a===a&&x.m===m))]));
// ---------- DATES ----------
const day=(y,m,d)=>new Date(y,m,d,12),W0=day(2027,0,4),add=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const parse=s=>{const [a,b,c]=String(s).split('-').map(Number);return day(a,b-1,c)};
// the demo stands still on one Wednesday in May, so the year is half full. Help has a button for the real date
const DEMO_DAY=day(2027,4,12),today=()=>{if(!pref.real)return DEMO_DAY;const n=new Date();return day(n.getFullYear(),n.getMonth(),n.getDate())};
// the time to stamp things with: the real one, or the same hour on the demo day
const clock=()=>{const n=new Date();return pref.real?+n:+new Date(2027,4,12,n.getHours(),n.getMinutes(),n.getSeconds())};
const weekOf=d=>Math.floor(Math.round((d-W0)/864e5)/7),clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),nowW=()=>clamp(weekOf(today()),0,51);
const ws=w=>add(W0,w*7),wm=w=>ws(w).getMonth(),wid=w=>'w'+String(w+1).padStart(2,'0');
const wkIn=w=>{let n=0;while(w-n-1>=0&&wm(w-n-1)===wm(w))n++;return n};
const span=w=>{const a=ws(w),b=add(a,6),M=UI.months[L],o=L?'.':'',same=a.getMonth()===b.getMonth();return `${a.getDate()}${o}${same?'':' '+M[a.getMonth()]} ${t('to')} ${b.getDate()}${o} ${M[b.getMonth()]}`};
const dshort=d=>L?`${d.getDate()}. ${d.getMonth()+1}.`:`${d.getDate()} ${UI.months[0][d.getMonth()]}`;
const dlong=d=>`${UI.wd[L][d.getDay()]} ${d.getDate()}${L?'. '+UI.months[1][d.getMonth()]:' '+MONTHS[d.getMonth()].n[0]}`;
const ago=ts=>{const s=(ts-clock())/1e3,f=new Intl.RelativeTimeFormat(L?'cs':'en',{numeric:'auto'}),a=Math.abs(s);return a<60?f.format(0,'minute'):a<3600?f.format(Math.round(s/60),'minute'):a<86400?f.format(Math.round(s/3600),'hour'):f.format(Math.round(s/86400),'day')};
// ---------- STATE AND SAVING ----------
const COL=['weeks','miles','words','moments','events','settings','notes','favs','nights','checks'];
const S=Object.fromEntries(COL.map(c=>[c,{}]));
const LS='small-steps.v1';
{let j=null;try{j=JSON.parse(localStorage.getItem(LS)||'null')}catch{}
 if(!j&&!pref.real){j=window.DEMO({add,iso,DEMO_DAY,ACTS,W0});pref.me??='p1'}for(const c of COL)Object.assign(S[c],j?.[c])}
const keep=()=>{try{localStorage.setItem(LS,JSON.stringify(S))}catch{}};
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const merge=(a,b)=>{const o=obj(a)?{...a}:{};for(const k in b)o[k]=obj(b[k])?merge(o[k],b[k]):b[k];return o};
const apply=q=>{if(q.del)delete S[q.c][q.id];else S[q.c][q.id]=merge(S[q.c][q.id],q.p)};
function write(c,id,p,del){apply({c,id,p,del});keep();say();draw()}
function say(x){$('save').textContent=x||t('son')}
let lt=0;const later=()=>{clearTimeout(lt);lt=setTimeout(draw,30)};
const who=()=>pref.me||'',stamp=()=>({by:who(),at:clock()}),nid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const nur=()=>S.settings.plan?.nur==='no'?'no':'yes';
// ---------- THE PLAN: two fixed goals, plus a cot and his own room only if chosen ----------
// settings/plan holds cot and room as '', go, later or no; cotw/roomw = first week; cotx/roomx = week it was stopped; pot = 20 when the cot comes first
const num=x=>Number.isInteger(x)?x:null,optv=k=>['go','later','no'].includes(S.settings.plan?.[k])?S.settings.plan[k]:'';
const soon=()=>{const d=today(),w=weekOf(d);return w<0?0:w+((d.getDay()+6)%7>2?1:0)};
const stepsOf=(p,l)=>l.map((x,n)=>({n,t:[x[0][0],x[1][0]],st:[0,1,2].map(i=>({k:p==='b'?'s'+i:`s${i}_${p}${n}`,x:[x[0][1][i],x[1][1][i]]}))}));
const BK={b:stepsOf('b',MAIN.slice(0,16)),p:stepsOf('p',MAIN.slice(16,26)),r:stepsOf('r',MAIN.slice(26,34)),c:stepsOf('c',COT),s:stepsOf('s',STAY),y:stepsOf('y',NUR.yes),n:stepsOf('n',NUR.no),e:stepsOf('e',END)};
const STEP={};for(const p in BK)if(p!=='b')for(const w of BK[p])for(const s of w.st)STEP[s.k]=s.x;
let _pk,_pl;
function PL(){const p=S.settings.plan||{},key=JSON.stringify(p);if(_pk===key)return _pl;_pk=key;
 const early=p.pot===20,pot=early?20:16,sum=early?30:26,span=(k,len)=>{const a=num(p[k+'w']);if(a==null||a<16||a>47)return null;const b=Math.min(a+len(a),num(p[k+'x'])??99);return b>a?[a,b]:null};
 const cot=span('cot',()=>4),room=span('room',a=>a<34?34-a:4),inn=(r,w)=>r&&w>=r[0]&&w<r[1],wk=[];
 for(let w=0;w<52;w++){let q,k;
  const rx=()=>{const n=room[0]<34?34-room[0]:4;return BK.r[(RPICK[n]||RPICK[4])[w-room[0]]]};
  if(w<16)[q,k]=[BK.b[w],'base'];else if(w>=pot&&w<pot+10)[q,k]=[BK.p[w-pot],'pot'];else if(inn(cot,w))[q,k]=[BK.c[w-cot[0]],'cot'];else if(inn(room,w))[q,k]=[rx(),'room'];
  else if(w<34)[q,k]=[BK.s[w<20?w-16:w-26],'stay'];else if(w<43)[q,k]=[(p.nur==='no'?BK.n:BK.y)[w-34],'new'];else [q,k]=[BK.e[w-43],'end'];
  if(w>42&&k!=='end')q={...q,st:[q.st[0],q.st[1],BK.e[w-43].st[0]]};
  wk.push({...q,k})}
 const on=k=>optv(k)==='go',roomS=on('room')&&!!room&&room[0]<34;
 return _pl={early,pot,sum,cot,room,wk,potDay:add(ws(pot),5),roomAt:on('room')&&room?room[0]:null,roomS,cotS:on('cot')&&!!cot&&cot[0]<34&&!roomS}}
const WK=w=>PL().wk[w];
// the next quiet gap for an optional step, counted from today
function slot(k){const P=PL(),s=soon(),go=x=>optv(x)==='go'&&num(S.settings.plan?.[x+'w'])!=null?S.settings.plan[x+'w']:null;
 if(k==='cot'){const r=go('room');if(r!=null&&r<s)return null;if(s<=16)return {cotw:16,cotx:null,pot:20};
  const c=Math.max(P.sum,s);if(c+4<=(r!=null&&r<34?30:34))return {cotw:c,cotx:null};
  const n=Math.max(43,s);return n<=47&&!(r!=null&&r>42)?{cotw:n,cotx:null}:null}
 const c=go('cot'),b=c!=null&&c>=26&&c<34?Math.max(P.sum,c+4):P.sum,r=Math.max(b,s);if(r<=30)return {roomw:r,roomx:null};
 const n=Math.max(43,s);return n<=47&&!(c!=null&&c>42)?{roomw:n,roomx:null}:null}
// everything that changes when a choice is made, including a later step that has to move
function decide(k,v){if(v==='go'&&optv(k)==='go')return null;const p=S.settings.plan||{},s=soon(),n={[k]:v,[k+'_by']:who(),[k+'_at']:clock()};
 if(v==='go'){const q=slot(k);if(!q)return null;Object.assign(n,q)}
 else{const a=num(p[k+'w']);if(a!=null&&num(p[k+'x'])==null){if(a<s)n[k+'x']=s;else n[k+'w']=null}if(k==='cot'&&s<=16)n.pot=16}
 const r=num(p.roomw);if(k==='cot'&&p.room==='go'&&r!=null&&r<43&&r>=s){const pot=n.pot??p.pot,c=v==='go'?n.cotw:null,b=Math.max(pot===20?30:26,s,c!=null&&c>=26&&c<34?c+4:0);if(b<=30)n.roomw=b}
 return n}
const oldPlan=()=>Object.fromEntries(['cot','cotw','cotx','cot_by','cot_at','room','roomw','roomx','room_by','room_at','pot'].map(k=>[k,S.settings.plan?.[k]??null]));
// weeks in which each question comes up
const askAt=k=>k==='cot'?[15,...(PL().early?[]:[25]),42]:[PL().sum-1,42];
function asks(w){return ['cot','room'].filter(k=>{const v=optv(k),a=num(S.settings.plan?.[k+'w']),l=askAt(k);return w===l[0]?v!=='go'||a<43:w===42?!v||v==='later'||(v==='go'&&a>42):!v&&(l.includes(w)||l.includes(w-1))})}
// month words follow the plan
function txt(w){const q=WK(w),m=wm(w),k=q.k;return k==='pot'?MONTHS[q.n<5?4:5]:k==='cot'?TM.cot:k==='room'?MONTHS[q.n>3&&w<43?7:6]:k==='stay'?(m<7?TM.stay1:TM.stay2):MONTHS[m]}
const dress=(x,i)=>({...MONTHS[i],...x,n:MONTHS[i].n,c:MONTHS[i].c,d:MONTHS[i].d,w:x.w.map((s,l)=>s.replace('{p}',l===L?dshort2(PL().potDay):''))});
const dshort2=d=>L?`${d.getDate()}. ${UI.months[1][d.getMonth()]}`:`${d.getDate()} ${MONTHS[d.getMonth()].n[0]}`;
const MW=w=>dress(txt(w),wm(w));
function MT(i){const c=new Map;for(let w=0;w<52;w++)if(wm(w)===i){const x=txt(w);c.set(x,(c.get(x)||0)+1)}return dress([...c].reduce((a,b)=>b[1]>a[1]?b:a)[0],i)}
// checkpoints ask only about steps you chose
let _ck,_cl;const CK=()=>{const P=PL();if(_ck===P)return _cl;_ck=P;const f=x=>typeof x==='function'?x(P):x;return _cl=CHECKS.map(c=>({...c,d:f(c.d),go:f(c.go),q:c.q.map((x,j)=>({x,j})).filter(o=>!o.x[2]||P[o.x[2]+'S'])}))};
function planDates(){const P=PL(),o=[],e=(w,n,k,x,y)=>o.push({d:iso(add(ws(w),n)),k,t:t(x),n:y?t(y):'',u:x});e(P.pot,5,'step','ev_p','ev_pn');
 const c=optv('cot'),r=optv('room');if(!c)e(15,0,'step','ev_c');if(c==='later')e(42,0,'step','ev_c');if(c==='go'&&P.cot){e(P.cot[0]-1,5,'admin','ev_c0','ev_c0n');e(P.cot[0],0,'step','ev_c1')}
 if(!r)e(P.sum-1,0,'step','ev_r');if(r==='later')e(42,0,'step','ev_r');if(r==='go'&&P.room){e(P.room[0]-4,0,'admin','ev_r0','ev_r0n');e(P.room[0]-2,0,'step','ev_r1');e(P.room[0],0,'step','ev_r2')}return o}
function optCard(k,h){const o=OPTS[k],v=optv(k),q=slot(k),p=S.settings.plan||{},rng=(a,n)=>t('o_when',{a:dshort2(ws(a)),b:dshort2(add(ws(a+n),-1))}),P=PL();
 const len=a=>k==='cot'?4:a<34?34-a:4,pot=k==='cot'&&(x=>x)(v==='go'?P.early&&p.cotw===16:q?.pot===20)?' '+t('o_pot',{p:dshort2(add(ws(20),5))}):'';
 const nx=askAt(k).find(w=>w>=nowW()&&(v!=='later'||w===42));
 const st=v==='go'?rng(p[k+'w'],len(p[k+'w']))+pot:v==='no'?t(k==='cot'?'o_drop':'o_dropr'):!q?t('o_late'):(nx!=null?t('o_decin',{n:nx+1,d:span(nx)})+'. ':'')+(v?'':t('o_go')+': '+rng(q[k+'w'],len(q[k+'w']))+pot);
 return `<div class="opt" style="background:${v==='go'?'#dcf7e2':v==='no'?'#f1eef7':'#fff6cf'}"><div class="row nw"><div style="width:74px;flex:none">${svg(o.s)}</div><div style="flex:1"><${h}>${(v?o.n:o.q)[L]}</${h}><b class="sm">${t({go:'o_yes',no:'o_dropped',later:'o_nov','':'o_un'}[v])}</b></div></div><p>${o.p[L]} ${o.r.map(src).join(', ')}</p><div class="seg o3">${[['go','o_go'],...(nowW()<43||v==='later'?[['later','o_nov']]:[]),['no','o_no']].map(([x,y])=>`<button data-opt="${k}" data-ov="${x}" aria-pressed="${v===x}" ${x==='go'&&v!=='go'&&!q?'disabled':''}>${t(y)}</button>`).join('')}</div><p style="font-weight:900">${st}</p></div>`}
const slOn=i=>!!S.miles['z'+i]?.on,slList=()=>SLEEP.map((x,i)=>({g:x[0],i,x:[x[1],x[2]]})).filter(o=>GOALS[o.g]||optv(o.g)==='go'||slOn(o.i));
const TV=(w,k)=>S.weeks[wid(w)]?.t?.[k],T=(w,k)=>!!TV(w,k);
const score=w=>A.filter(a=>T(w,a)).length,rainy=w=>!!S.weeks[wid(w)]?.rainy,got=w=>score(w)>=4||(rainy(w)&&['r0','r1','r2'].every(k=>T(w,k)));
// suggested bedtimes for Leo, as weekday numbers
const matN=w=>w<4?[]:w<6?[5,6]:w<7?[5,6,1]:w<9?[5,6,1,0]:w%2?[1,3,5,0]:[1,4,6,0];
const events=()=>[...CK().map((c,i)=>({d:c.d,k:'step',t:t('cn',{n:i+1})+': '+c.t[L],n:'',u:'check'+i})),...planDates(),...DATES.map(e=>({d:e[0],k:e[1],t:e[2][L],n:e[3]?.[L]||''})),...Object.entries(S.events).map(([id,e])=>({d:String(e.d||''),k:'own',t:String(e.t||''),n:'',id,by:e.by}))].filter(e=>/^\d{4}-\d\d-\d\d$/.test(e.d)).sort((a,b)=>a.d<b.d?-1:1);
const KC={party:'#ff4f5e',step:'#8457e8',health:'#2fb457',admin:'#2389dc',hol:'#ffb21f',own:'#ff8fc4'};
// ---------- VIEW STATE ----------
let W=nowW(),calM=clamp(today().getFullYear()<2027?0:today().getMonth(),0,11),sel=null,view='week',tab=0,whyA='',sits='',pickId='',shown=20,hearts=false,plan=null,fresh='',allW=false,undo=null;
const openD=new Set,openA=new Set;let autoOpen='';
document.addEventListener('toggle',e=>{const i=e.target.dataset?.o;if(i)e.target.open?openD.add(i):openD.delete(i)},true);
const op=i=>`data-o="${i}"${openD.has(i)?' open':''}`;
const src=k=>`<a href="${SRC[k][2]}" target="_blank" rel="noopener">${SRC[k][4][L]}</a>`;
const row=(id,x,on)=>`<button class="tick ${on?'on':''} ${fresh===id?'fresh':''}" data-t="${id}" aria-pressed="${!!on}"><i>${on?tickI:''}</i><span>${x}</span></button>`;
const starO='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 7 7 .7-5.300 4.800L18.300 22 12 18.200 5.700 22l1.600-7.500L2 9.700 9 9z" fill="#2a1a52"/></svg>';
const heart=on=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C4 15 2 11 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 3-2 7-10 13z" fill="${on?'#ff4f5e':'none'}" stroke="#2a1a52" stroke-width="2.200" stroke-linejoin="round"/></svg>`;
const fav=id=>!!S.favs[id]?.on;
// which game a side gets in a given week: new, another new, then both come back harder
// strong at the start line: begin with the harder version until his birthday
const lead=(w,a)=>w<13&&{talk:'q3',move:'q4'}[a]&&S.checks.c1?.a?.[{talk:'q3',move:'q4'}[a]]===0;
function choose(w,a){const m=wm(w),k=wkIn(w),l=pool0[a][m],s=S.weeks[wid(w)]?.s?.[a];if(typeof s==='string'&&byId[s]?.a===a)return {x:byId[s],lab:t('swapped')};
 const i=k===4?2:k%2,x=l[i]||(k===4&&m?pool0[a][m-1][0]:l[0]);return {x,up:k===2||k===3||lead(w,a),lab:UI.lab[L][k]}}
function card(x,o){// o: ctx id, open, lab, up, week (adventure) or play
 const c=AREAS[x.a],on=o.week!=null&&T(o.week,x.a),k=o.ctx+x.id,F=fresh===x.a&&o.adv;
 return `<article class="ac" style="background:${c.soft};--c:${c.c}"><div class="hdr"><button class="hd" data-op="${k}" aria-expanded="${!!o.open}"><span>${svg(x.a)}</span><span><small>${c.n[L]}${o.lab?' · '+o.lab:''}</small><b>${x.t[L]}</b><small>${x.n} ${t('min')} · ${UI.where[L][x.w]}</small></span></button>${o.adv?`<button class="star ${on?'on':''} ${F?'fresh':''}" data-t="${x.a}" aria-pressed="${on}" aria-label="${t('did')}: ${x.t[L]}">${on?svg('star'):`<i>${starO}</i>`}</button>`:`<button class="hrt" data-fav="${x.id}" aria-pressed="${fav(x.id)}" aria-label="${t('fav')}: ${x.t[L]}">${heart(fav(x.id))}</button>`}</div>`+
 (o.open?`<div class="body"><p>${x.h[L]}</p>${o.up?`<p><b>${t('up')}</b> ${x.u[L]}</p>`:''}<div class="cz"><p>${badge('p1')}<b lang="cs">${x.p[0]}</b></p><p>${badge('p2')}<b lang="en">${x.p[1]}</b></p></div><p><b>${t('easier')}</b> ${x.e[L]}</p>${o.up?'':`<p><b>${t('harder')}</b> ${x.u[L]}</p>`}<div class="chips"><span>${t('trains')}: ${x.k.map(q=>SKILLS[q][L]).join(', ')}</span><span>${t('why')} ${src(c.r)}</span></div><footer>${o.adv?`<button class="b ${on?'ok':''}" data-t="${x.a}" aria-pressed="${on}">${on?t('done'):t('did')}</button>${on?'':`<button class="b l" data-swap="${x.a}">${t('swap')}</button>`}<button class="hrt" data-fav="${x.id}" aria-pressed="${fav(x.id)}" aria-label="${t('fav')}">${heart(fav(x.id))}</button>`:`<button class="b ${TV(nowW(),x.a)?.g===x.id?'ok':''}" data-played="${x.id}">${TV(nowW(),x.a)?.g===x.id?t('done'):t('did')}</button>`}</footer></div>`:'')+'</article>'}
// ---------- WEEK ----------
function scene(m,ic){const winter=m<2||m===11,aut=m>7&&m<11,g=winter?['#f4fbff','#dcefff']:aut?['#f6b13f','#e58f22']:['#58c866','#3aae52'];
 const tree=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})">${P('M-7 0l3-50h8l4 50z','#8a5a3c')}${winter?P('M0-45l-22-30M0-55l20-28M0-40v-52','none',`stroke="#8a5a3c" stroke-width="7" stroke-linecap="round"`):P('M0-125q30-4 34 24 22 14 6 36-8 20-40 16-32 4-40-16-16-22 6-36 4-28 34-24z',aut?'#ff7a2b':m===3?'#ff9dc6':'#2f9c48')}</g>`;
 const cl=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity=".9"><circle r="22"/><circle cx="26" cy="-10" r="28"/><circle cx="56" r="22"/><rect x="0" y="0" width="56" height="22"/></g>`;
 return `<svg viewBox="0 0 800 330" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${cl(150,75,.9)}${cl(610,70,.7)}<path d="M0 210Q180 130 400 200T800 170V330H0z" fill="${g[1]}"/>${tree(90,215,1)}${tree(720,205,1.15)}<path d="M0 262Q220 200 430 252T800 238V330H0z" fill="${g[0]}"/><g fill="#2a1a52" opacity=".14"><ellipse cx="258" cy="290" rx="52" ry="9"/><ellipse cx="400" cy="305" rx="82" ry="12"/><ellipse cx="545" cy="292" rx="52" ry="9"/></g>${put('talk',120,150,96)}${put('move',198,176,112,'class="bob"')}${put(ic,593,168,112)}${put('do',490,176,112)}${put('feel',312,106,186,'class="bob" style="animation-delay:-1s"')}${put('think',482,92,84)}${put('rest',414,240,86)}${m>2&&m<9?put('ball',286,274,42):''}</svg>`}
const face=(v,on)=>`<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="26" fill="${['#7fe0a0','#ffd42e','#ff9d8f'][v]}" stroke="${K}" stroke-width="3.500"/><circle cx="21" cy="25" r="3.500" fill="${K}"/><circle cx="39" cy="25" r="3.500" fill="${K}"/><path d="${['M18 35q12 14 24 0','M19 40q6-4 11 0t11 0','M19 43q11-12 22 0'][v]}" fill="none" stroke="${K}" stroke-width="3.500" stroke-linecap="round"/></svg>`;
const NC=['#7fe0a0','#ffd42e','#ff9d8f'];let lastS=-1;
const evRow=e=>{const d=parse(e.d);return `<div class="ev"><time datetime="${e.d}">${dshort(d)}</time><div><b>${esc(e.t)}</b>${e.n?`<br><span class="sm">${esc(e.n)}</span>`:''}</div>${e.id?`<button class="x" data-del="events/${esc(e.id)}" aria-label="${t('remove')}: ${esc(e.t)}">×</button>`:`<i style="width:14px;height:14px;border-radius:50%;background:${KC[e.k]}" title="${UI.kind[e.k][L]}"></i>`}</div>`};
function news(){const l=[],N=UI.nw,p=(by,at,k,x)=>{if(at)l.push({by,at,x:(k?N[k][L]+': ':'')+x})};
 for(const id in S.weeks){const w=+id.slice(1)-1,tk=S.weeks[id].t||{};for(const k in tk){const v=tk[k];if(!obj(v)||!v.at)continue;if(AREAS[k])p(v.by,v.at,'',(byId[v.g]||choose(w,k).x).t[L]);else if(/^s\d/.test(k)){const st=k.length>2?STEP[k]:w<16&&WK(w).st[+k[1]]?.x;if(st)p(v.by,v.at,'step',st[L])}}}
 for(const x of Object.values(S.words))p(x.by,x.at,'word',String(x.t));for(const x of Object.values(S.moments))p(x.by,x.at,'mom',String(x.t));
 for(const x of Object.values(S.events))p(x.by,x.at,'ev',String(x.t)+', '+dshort(parse(x.d)));
 for(const i in S.favs)if(S.favs[i].on&&byId[i])p(S.favs[i].by,S.favs[i].at,'fav',byId[i].t[L]);
 for(const i in S.miles){const m=S.miles[i],g=i[0]==='z'?SLEEP[+i.slice(1)]:MILES.find(q=>q.id===i[0])?.i[+i.slice(1)];if(m.on&&g)p(m.by,m.at,'mile',g[1+L])}
 for(const k in OPTS){const q=S.settings.plan||{},v=optv(k);if(v&&q[k+'_at'])p(q[k+'_by'],q[k+'_at'],'opt',OPTS[k].n[L]+', '+t({go:'o_yes',no:'o_dropped',later:'o_nov'}[v]).toLowerCase())}
 CK().forEach((c,i)=>{if(result(i).k)p(ans(i).by,ans(i).at,'check',c.t[L]+', '+t(result(i).k).toLowerCase())});
 return l.sort((a,b)=>b.at-a.at).slice(0,6)}
function drawWeek(){const w=W,m=wm(w),M=MW(w),{t:ti,st:steps}=WK(w),d=today(),cur=w===nowW(),before=weekOf(d)<0;
 $('hi').hidden=!!pref.me;if(!pref.me)$('hi').innerHTML=`<h3>${t('who')}</h3><p class="sm" style="margin-top:4px">${t('whop')}</p><div class="row"><button class="b l row nw" data-me="p1">${badge('p1')}${nm('p1')}</button><button class="b l row nw" data-me="p2">${badge('p2')}${nm('p2')}</button></div>`;
 $('wkname').innerHTML=`${L?`${w+1}. týden`:`Week ${w+1}`}<br><span class="sm">${span(w)}</span>`;$('prev').disabled=!w;$('next').disabled=w>50;$('prev').ariaLabel=t('prev');$('next').ariaLabel=t('next');
 $('wt').textContent=ti[L];$('ws').textContent=before&&!w?t('soon'):M.n[L]+': '+M.w[L];$('bk').hidden=cur;$('bk').textContent=t('back');
 if(lastS!==m+M.s){lastS=m+M.s;$('scene').innerHTML=scene(m,M.s)}
 {const q=asks(w);$('dec').hidden=!q.length;$('dec').innerHTML=q.length?`<h2>${t('dec')}</h2><p>${t('optp')}</p>`+q.map(k=>optCard(k,'h3')).join(''):''}
 $('steps').innerHTML=steps.map(s=>row(s.k,s.x[L],T(w,s.k))).join('')+`<details ${op('pb'+m+M.s)} class="sm"><summary>${t('planb')}</summary><p>${M.b[L]}</p><p style="margin-top:6px">${M.y[L]} ${M.r.map(src).join(', ')}</p></details>`;
 {const e6=iso(add(ws(w),6)),s6=iso(ws(w)),i=CK().findIndex((c,j)=>(c.d>=s6&&c.d<=e6)||(cur&&c.d<s6&&result(j).left&&!CHECKS.some((_,z)=>z>j&&result(z).k)));$('wck').hidden=i<0;if(i>=0){const r=result(i);$('wck').innerHTML=`<div style="width:58px;flex:none">${svg('flag')}</div><div style="flex:1"><h3>${t('cn',{n:i+1})}: ${CHECKS[i].t[L]}</h3><p class="sm">${r.k?t(r.k):t('ckw')}</p></div><button class="b" data-gock="${i}">${r.k?t('redo'):t('doit')}</button>`}}
 const di=(d.getDay()+6)%7,live7=cur&&weekOf(d)===w,T4=UI.tiny4[L],tk='bmfz';
 $('tiny').innerHTML=`<h3>${live7?t('tiny'):t('tinyall')}</h3>`+(live7?T4.map((s,i)=>row(`d${di}${tk[i]}`,s,T(w,`d${di}${tk[i]}`))).join(''):`<ul style="margin:8px 0 0;padding-left:22px">${T4.map(x=>`<li>${x}</li>`).join('')}</ul>`);
 $('night').hidden=!cur;if(cur)drawNight();
 const sc=score(w);$('prog').innerHTML=Array.from({length:4},(_,i)=>i<sc?svg('star'):'<i></i>').join('')+`<span>${got(w)?t('earned'):t('left',{n:sc})}</span>`;
 const o=di<6?di:0,todo=[...A.slice(o),...A.slice(0,o)].find(a=>!T(w,a)),fin=A.some(a=>{const v=TV(w,a);return v?.at&&iso(new Date(v.at))===iso(d)}),tp=cur&&!fin?todo:'';
 if(cur&&tp&&autoOpen!==iso(d)){autoOpen=iso(d);openA.add('w'+w+choose(w,tp).x.id)}
 $('adv').innerHTML=A.map(a=>{const c=choose(w,a),v=TV(w,a),x=v?.g&&byId[v.g]?.a===a?byId[v.g]:c.x;return card(x,{ctx:'w'+w,adv:1,week:w,up:c.up&&x===c.x,lab:a===tp?t('today'):c.lab,open:openA.has('w'+w+x.id)})}).join('');
 $('sunp').textContent=cur&&fin?t('tdone'):t('sun');
 const a=iso(ws(w)),b=iso(add(ws(w),6)),ev=events().filter(e=>e.d>=a&&e.d<=b),mn=matN(w).slice().sort((x,y)=>(x||7)-(y||7)).map(x=>UI.wd3[L][x]);
 $('wdates').innerHTML=`<h3>${t('cal')}</h3>`+(ev.map(evRow).join('')||`<p style="margin-top:6px">${t('nocal')}</p>`)+(mn.length?`<p class="sm row nw" style="margin-top:8px">${badge('p1')}<span><b>${t('matb')}</b> ${mn.join(', ')}</span></p>`:'');
 $('notes').innerHTML=Object.entries(S.notes).sort((x,y)=>(y[1].at||0)-(x[1].at||0)).slice(0,12).map(([id,n])=>`<div class="nt">${badge(n.by)}<div>${esc(n.t)}<br><span class="sm">${ago(+n.at||clock())}</span></div><button class="x" style="background:#fff" data-del="notes/${esc(id)}" aria-label="${t('remove')}">×</button></div>`).join('');
 const nl=news();$('news').innerHTML=`<h3>${t('latest')}</h3>`+(nl.map(n=>`<div class="nws">${badge(n.by)}<div style="flex:1">${esc(n.x)}<br><span class="sm">${NAME[n.by]?nm(n.by)+', ':''}${ago(n.at)}</span></div>${n.by&&n.by!==pref.me&&n.at>(pref.seen||0)?`<em>${t('newb')}</em>`:''}</div>`).join('')||`<p class="sm" style="margin-top:4px">${t('nonews')}</p>`);
 const from=Math.max(0,w-3),c=A.map(k=>{let n=0;for(let i=from;i<=w;i++)n+=T(i,k);return [k,n]}),tot=w-from+1,min=c.reduce((x,y)=>y[1]<x[1]?y:x),any=c.some(x=>x[1]),even=c.every(x=>x[1]===c[0][1]);
 $('bal').innerHTML=`<h3>${t('bal')}</h3><p class="sm" style="margin:4px 0 8px">${tot>1?t('balw',{a:from+1,b:w+1}):t('bal1')}</p>`+c.map(([k,n])=>`<div class="bar" title="${AREAS[k].n[L]}">${svg(k)}<i role="img" aria-label="${AREAS[k].n[L]}: ${n}/${tot}"><u style="width:${n/tot*100}%;background:${AREAS[k].c}"></u></i>${n}/${tot}</div>`).join('')+`<p style="margin-top:8px">${!any?t('bal0'):even?t('bale'):`${AREAS[min[0]].g[L]}: ${AREAS[min[0]].n[L].toLowerCase()}.`}</p>`;
 const r=rainy(w);$('rain').innerHTML=`<div class="row nw"><div style="width:70px;flex:none">${svg('umb')}</div><h3>${r?t('rain1'):t('rain0')}</h3></div>`+(r?UI.rain3[L].map((s,i)=>row('r'+i,s,T(w,'r'+i))).join('')+`<p class="sm">${t('rainf')}</p><button class="b l" data-rain style="margin-top:10px">${t('rainx')}</button>`:`<p style="margin:8px 0 12px">${t('rainp')}</p><button class="b" data-rain>${t('rainb')}</button>`)}
const nd=()=>{const n=new Date();return iso(add(today(),n.getHours()<12?-1:0))};
function drawNight(){const id=nd(),n=S.nights[id]||{},l=[];for(let i=13;i>=0;i--){const k=iso(add(parse(id),-i));l.push([k,S.nights[k]||{}])}
 const rec=l.filter(x=>x[1].how!=null||x[1].who);
 $('night').innerHTML=`<h3>${new Date().getHours()<12?t('lnight'):t('night')}</h3><p style="margin:8px 0 4px;font-weight:900">${t('nwho')}</p><div class="seg">${['p1','p2'].map(x=>`<button data-nw="${x}" aria-pressed="${n.who===x}">${nm(x)}</button>`).join('')}</div><p style="margin:10px 0 0;font-weight:900">${t('nhow')}</p><div class="fc">${UI.nf[L].map((x,i)=>`<button data-nh="${i}" aria-pressed="${n.how===i}">${face(i)}${x}</button>`).join('')}</div>`+(rec.length?`<div id="n14">${l.map(([k,x])=>`<div title="${dshort(parse(k))}"><i style="${x.how!=null?'background:'+NC[x.how]:''}"></i>${x.who?(x.who==='p1'?'L':'N'):'·'}</div>`).join('')}</div><p class="sm">${t('nsum',{m:rec.filter(x=>x[1].who==='p1').length,b:rec.filter(x=>x[1].who==='p2').length,e:rec.filter(x=>x[1].how===0).length})}</p>`:`<p class="sm" style="margin-top:10px">${t('nhint')}</p>`)}
// ---------- CHECKPOINTS ----------
let ckSel=-1;const ans=i=>S.checks[wk0(i)]||{},wk0=i=>'c'+(i+1),wksBetween=(a,b)=>Math.round((b-a)/864e5/7*10)/10;
function result(i){const c=CK()[i],a=ans(i).a||{},n=c.q.filter(o=>a['q'+o.j]!=null).length;if(n<c.q.length)return {n,left:c.q.length-n};
 const p=c.q.reduce((s,o)=>s+2-a['q'+o.j],0)/(c.q.length*2),when=new Date(+ans(i).at||clock()),lead=wksBetween(when,parse(c.d));
 return {n,p,pass:p>=.75,k:i===0?'r_s':p>=.75?(lead>=2&&c.early?'r_a':'r_o'):p>=.4?'r_n':'r_t'}}
// one line for the whole plan: waiting, behind, ahead or on plan
function standing(){const now=today(),CHECKS=CK(),r=CHECKS.map((_,i)=>result(i));if(r[0].left)return {x:t('st0'),i:0};
 for(let i=1;i<CHECKS.length;i++){const w=wksBetween(parse(CHECKS[i].d),now);if(w<0)break;const later=r.slice(i+1).some(q=>q.pass);if(later)continue;if(r[i].left)return {x:t('stw',{n:i+1,t:CHECKS[i].t[L]}),i};if(!r[i].pass&&w>=1)return {x:t('stb',{n:Math.round(w)}),i}}
 const lf=r.findLastIndex((q,i)=>i&&!q.left);if(lf>0&&!r[lf].pass)return {x:t(r[lf].k)+': '+CHECKS[lf].t[L]+'.',i:lf};
 let ah=0,ai=0;for(let i=1;i<CHECKS.length;i++)if(r[i].pass){const w=wksBetween(now,parse(CHECKS[i].d));if(w>=2){ah=Math.round(w);ai=i}}
 const nx=CHECKS.findIndex((_,i)=>i&&r[i].left);return ah?{x:t('sta',{n:ah}),i:ai}:{x:t('sto'),i:nx<0?CHECKS.length-1:nx}}
const RC={r_s:'#dcf0ff',r_a:'#dcf7e2',r_o:'#dcf7e2',r_n:'#fff0b3',r_t:'#ffe3cc'};
function report(i){const c=CK()[i],a=ans(i),R=UI.rep[L],f=(s,v)=>{for(const k in v)s=s.replaceAll('{'+k+'}',v[k]);return s},r=result(i),W1=nowW()+(weekOf(today())<0?0:1),l=[t('title')+' · '+t('cn',{n:i+1})+': '+c.t[L]];
 l.push(f(R.by,{d:dshort(new Date(+a.at||clock())),w:nm(a.by)||'?'})+'. '+t('due',{d:dshort(parse(c.d))}).replace(/\.?$/,'.'));if(r.p!=null)l.push(f(R.res,{r:t(r.k),p:Math.round(r.p*100)}));l.push('');
 c.q.forEach(({x:q,j})=>l.push('- '+q[L]+': '+(a.a?.['q'+j]==null?R.un:UI.ans[L][a.a['q'+j]].toLowerCase())));l.push('- '+f(R.par,{x:a.a?.par==null?R.un:PARQ[1][a.a.par][L].toLowerCase()}));if(a.note)l.push('- '+f(R.note,{x:a.note}));
 let s=0,rn=0;for(let w=0;w<W1;w++){s+=got(w);rn+=rainy(w)}l.push('',R.since+':','- '+f(R.st,{a:s,b:W1,c:rn}),'- '+R.side+': '+A.map(k=>{let n=0;for(let w=0;w<W1;w++)n+=T(w,k);return AREAS[k].n[L].toLowerCase()+' '+n}).join(', '));
 const nn=[];for(let d=13;d>=0;d--){const x=S.nights[iso(add(parse(nd()),-d))];if(x&&(x.who||x.how!=null))nn.push(x)}if(nn.length)l.push('- '+f(R.nt,{x:nm('p1')+' '+nn.filter(x=>x.who==='p1').length+', '+nm('p2')+' '+nn.filter(x=>x.who==='p2').length+', '+UI.nf[L].map((q,j)=>q.toLowerCase()+' '+nn.filter(x=>x.how===j).length).join(', ')}));
 l.push('- '+f(R.wd,{x:Object.keys(S.words).length}));const g=MILES[parse(c.d)<parse('2027-07-01')?0:1],ms=g.i.filter((_,j)=>!S.miles[g.id+j]?.on);l.push('- '+f(R.mi,{t:g.t[L].toLowerCase(),x:ms.length===g.i.length?t('nofill'):ms.map(x=>x[1+L]).join('; ')||'0'}),'- '+f(R.nur,{x:nur()==='yes'?t('nury'):t('nurn')}),'- '+f(R.opt,{x:Object.keys(OPTS).map(k=>{const v=optv(k),q=S.settings.plan||{};return OPTS[k].n[L].toLowerCase()+' = '+t({go:'o_yes',no:'o_dropped',later:'o_nov','':'o_un'}[v]).toLowerCase()+(v==='go'?', '+t('o_from',{d:dshort2(ws(q[k+'w']))}):'')}).join('; ')}),'- '+f(R.sl,{x:slList().filter(o=>slOn(o.i)).map(o=>o.x[L]).join('; ')||'0'}));
 l.push('',R.ask);return l.join('\n')}
function drawChecks(){$('chg').innerHTML=CHG.map(([d,x])=>`<p style="margin-bottom:12px"><b>${dshort(parse(d))}</b> ${x[L]}</p>`).join('');const st=standing();if(ckSel<0)ckSel=st.i;$('ckf').innerHTML=svg('flag');$('cks').textContent=st.x;
 $('ckr').innerHTML=CK().map((c,i)=>{const r=result(i);return `<button data-ck="${i}" aria-pressed="${ckSel===i}" aria-label="${t('cn',{n:i+1})}: ${c.t[L]}" style="background:${r.k?RC[r.k]:''}">${r.k?`<span style="width:30px">${svg(r.pass||!i?'star':'flag')}</span>`:i+1}<small>${L?dshort(parse(c.d)).replace(/ /g,''):dshort(parse(c.d)).replace(/^\d+ /,'')}</small></button>`}).join('');
 const i=ckSel,c=CK()[i],a=ans(i).a||{},r=result(i),q=(k,x,o)=>`<div class="qq"><p>${x}</p><div class="seg">${o.map((y,j)=>`<button data-qa="${k}" data-qv="${j}" aria-pressed="${a[k]===j}">${y}</button>`).join('')}</div></div>`;
 $('ckq').innerHTML=(pref.me?'':`<div class="opt" style="background:#fff6cf;margin-top:14px"><h3>${t('who')}</h3><div class="row"><button class="b l row nw" data-me="p1">${badge('p1')}${nm('p1')}</button><button class="b l row nw" data-me="p2">${badge('p2')}${nm('p2')}</button></div></div>`)+`<h3 style="margin-top:14px">${t('cn',{n:i+1})}: ${c.t[L]}</h3><p class="sm" style="margin-bottom:6px">${t('due',{d:L?dlong(parse(c.d)).toLowerCase():dlong(parse(c.d))})}</p>`+c.q.map(({x,j})=>q('q'+j,x[L],UI.ans[L])).join('')+q('par',PARQ[0][L],PARQ[1].map(x=>x[L]))+
 (r.k?`<div class="res" style="background:${RC[r.k]}"><h3>${t(r.k)}</h3><p>${(r.k==='r_a'?c.early:r.pass?c.go:c.hold)[L]}</p>${c.m?.some(j=>a['q'+j]===2)?`<p><b>${t('hv')}</b></p>`:''}${a.par===2?`<p><b>${t('low')}</b></p>`:''}</div>`:r.n?`<p style="font-weight:900;margin-bottom:12px">${t('leftq',{n:r.left})}</p>`:'')+
 (r.n?`<form id="ckn"><label>${t('ckn')}<input id="ck-t" maxlength="300" placeholder="${t('cknp')}" value="${esc(ans(i).note||'')}"></label><button class="b l">${t('savn')}</button></form><button class="b" data-copy style="width:100%;margin-top:10px">${t('copy')}</button><p class="sm" style="margin-top:6px" id="cpm" role="status">${t('copyp')}</p><div id="repb"></div>`:'')}
// ---------- YEAR ----------
function drawYear(){if(document.activeElement?.id!=='ck-t')drawChecks();
 $('goals').innerHTML=Object.keys(GOALS).map(g=>{const l=slList().filter(o=>o.g===g),n=l.filter(o=>slOn(o.i)).length;return `<button class="goal" data-goal="${g}"><span>${svg(g==='a'?'moon':'heart')}</span><span><b>${GOALS[g][L]}</b><i><u style="width:${n/l.length*100}%"></u></i><small>${t('seen',{n,t:l.length})}</small></span></button>`}).join('');$('opts').innerHTML=Object.keys(OPTS).map(k=>optCard(k,'h3')).join('');
 document.querySelectorAll('[data-set]').forEach(b=>b.setAttribute('aria-pressed',nur()===b.dataset.set));const aw=PL().wk;let n=0;for(let w=0;w<52;w++)n+=got(w);$('yc').textContent=t('yc',{n});
 $('months').innerHTML=MONTHS.map((_,i)=>{const M=MT(i),wk=[];for(let w=0;w<52;w++)if(wm(w)===i)wk.push(w);const wl=w=>L?`${w+1}. týden`:`Week ${w+1}`;
 return `<div class="mo" style="background:${M.c};--d:${M.d}"><div class="wrap"><div class="h">${svg(M.s)}<div><b>${M.n[L]}</b><h2>${M.t[L]}</h2><p>${M.w[L]}</p></div></div><div class="trail">${wk.map(w=>`<button data-w="${w}" class="${got(w)?'got':score(w)?'part':''} ${w===nowW()?'now':''}" style="--p:${score(w)/4*100}%" aria-label="${wl(w)}: ${aw[w].t[L]}${got(w)?', '+t('earned'):''}">${got(w)?svg(rainy(w)&&score(w)<4?'umb':A[w%6]):w+1}</button>`).join('')}</div><details ${op('m'+i)}><summary>${t('wbw')}</summary><dl>${wk.map(w=>`<dt>${wl(w)}: ${aw[w].t[L]}</dt><dd>${aw[w].st.map(s=>s.x[L]).join('. ')}.</dd>`).join('')}<dt>${t('good')}</dt><dd>${M.l[L]}</dd><dt>${t('pb')}</dt><dd>${M.b[L]}</dd><dt>${t('whyn')}</dt><dd>${M.y[L]} ${M.r.map(src).join(', ')}</dd></dl></details></div></div>`}).join('')}
// ---------- CALENDAR ----------
const moon='<svg class="moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 2A10 10 0 1 0 22 16 9 9 0 0 1 15 2z" fill="#ffb21f"/></svg>';
function drawCal(){const ev=events(),off=(day(2027,calM,1).getDay()+6)%7,n=new Date(2027,calM+1,0).getDate(),ti=iso(today()),mn=MONTHS[calM].n[L];
 $('calh').innerHTML=`<button class="x" data-cm="-1" aria-label="${t('pm')}" ${calM?'':'disabled'}>‹</button><h2>${mn}</h2><button class="x" data-cm="1" aria-label="${t('nm')}" ${calM<11?'':'disabled'}>›</button>`;
 let h=UI.cal7[L].map(x=>`<b>${x}</b>`).join('')+'<span></span>'.repeat(off);
 for(let d=1;d<=n;d++){const D=day(2027,calM,d),k=iso(D),e=ev.filter(x=>x.d===k),w=weekOf(D),mt=w>=0&&w<52&&matN(w).includes(D.getDay());h+=`<button data-day="${k}" class="${k===ti?'t':''} ${k===sel?'s':''}" aria-label="${dlong(D)}${e.length?': '+esc(e.map(x=>x.t).join(', ')):''}${mt?', '+t('moonk'):''}">${d}<em>${mt?moon:''}${e.slice(0,3).map(x=>`<i style="background:${KC[x.k]}"></i>`).join('')}</em></button>`}
 $('cal').innerHTML=h;$('key').innerHTML=`<span class="row nw" style="gap:5px">${moon}${t('moonk')}</span>`+Object.keys(KC).map(k=>`<span><i style="background:${KC[k]}"></i>${UI.kind[k][L]}</span>`).join('');
 if(sel){const D=parse(sel),w=weekOf(D),e=ev.filter(x=>x.d===sel),q=S.nights[sel];$('dayb').innerHTML=`<h3>${dlong(D)}</h3>`+(e.map(evRow).join('')||`<p style="margin-top:6px">${t('nofix')}</p>`)+(q?`<p class="row nw" style="margin-top:8px">${badge(q.who)}${q.how!=null?`<span style="width:30px">${face(q.how)}</span>${UI.nf[L][q.how]}`:''}</p>`:'')+(w>=0&&w<52?`<p style="margin:10px 0">${L?`${w+1}. týden`:`Week ${w+1}`}: <b>${WK(w).t[L]}</b></p><button class="b" data-w="${w}">${t('openw')}</button>`:'')}
 else $('dayb').innerHTML=`<h3>${t('tapd')}</h3><p style="margin-top:6px">${t('tapp')}</p>`;
 const p='2027-'+String(calM+1).padStart(2,'0');$('mlist').innerHTML=`<h2>${t('dates',{m:mn})}</h2>`+(ev.filter(x=>x.d.startsWith(p)).map(evRow).join('')||`<p>${t('nocal')}</p>`)}
// ---------- PLAY ----------
const SI={wait:'clock',rain:'umb',wild:'ball',calm:'moon',cook:'pot',park:'leaf',trip:'bus',bath:'duck',sick:'rest',call:'phone'};
const plain=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const hay={};const hayOf=x=>hay[x.id+L]??=plain([x.t[L],x.h[L],x.p.join(' '),AREAS[x.a].n[L],...x.s.map(q=>SIT[q][L]),...x.g.map(q=>PROPS[q][L]),...x.k.map(q=>SKILLS[q][L])].join(' '));
function pool(){const a=$('f-a').value,m=+$('f-m').value||999,p=$('f-p').value,g=$('f-g').value,q=plain($('f-q').value.trim()).split(/[\s,]+/).filter(Boolean);
 return ACTS.filter(x=>(!a||x.a===a)&&x.n<=m&&(!p||x.w===p||x.w==='any')&&(!g||x.g.includes(g))&&(!sits||x.s.includes(sits))&&(!hearts||fav(x.id))&&q.every(z=>hayOf(x).includes(z.slice(0,z.length>6?-2:z.length>3?-1:9))))}
const order=(()=>{const mo=today().getFullYear()<2027?0:today().getMonth(),r=x=>(x.m-mo+12)%12;return (a,b)=>{const p=x=>Math.min(r(x),12-r(x));return p(a)-p(b)||A.indexOf(a.a)-A.indexOf(b.a)}})();
const rnd=l=>l[Math.floor(Math.random()*l.length)];
function makePlan(){const m=today().getFullYear()<2027?0:today().getMonth(),near=x=>x.m<=m+1,ok=(a,f)=>{const l=ACTS.filter(x=>x.a===a&&near(x)&&f(x));return (l.length?rnd(l):rnd(ACTS.filter(x=>x.a===a&&near(x)))).id};
 plan=[ok('talk',x=>x.w!=='out'),'o'+OUT.indexOf(rnd(OUT.filter(o=>o[2]!=='cz'&&o[3]))),ok('move',x=>x.w!=='in'),ok('do',x=>x.s.includes('cook')||x.w==='in'),ok('think',x=>x.w!=='out'),ok('feel',x=>x.w!=='out'),ok('rest',x=>x.s.includes('calm'))]}
function drawPlay(){$('pp').textContent=t('pp',{n:ACTS.length});$('ptabs').innerHTML=UI.tabs[L].map((x,i)=>`<button data-tab="${i}" aria-pressed="${tab===i}">${x}</button>`).join('');$('t-games').hidden=tab>0;$('t-lists').hidden=!tab;
 if(tab)return drawLists();
 $('sit').innerHTML=Object.keys(SI).map(k=>`<button data-sit="${k}" aria-pressed="${sits===k}" ${L?'lang="cs"':''}>${svg(SI[k])}${SIT[k][L]}</button>`).join('');
 const l=pool().sort(order);if(!l.some(x=>x.id===pickId))pickId=l[0]?.id||'';
 $('pc').innerHTML=pickId?card(byId[pickId],{ctx:'p',open:1}):`<h3 style="color:#fff">${t('none')}</h3>`;$('shuf').hidden=l.length<2;
 $('dayp').hidden=!!plan;$('plan').innerHTML=plan?plan.map((id,i)=>{const out=id[0]==='o',x=out?OUT[+id.slice(1)]:byId[id];return `<li><button ${out?'data-tab="3"':`data-show="${id}"`}>${svg(out?'map':x.a)}<span><small>${UI.parts[L][i]}</small><b>${out?x[0][L]:x.t[L]}</b></span></button></li>`}).join(''):'';
 $('f-h').setAttribute('aria-pressed',hearts);$('f-h').classList.toggle('l',!hearts);$('f-x').hidden=!(sits||hearts||['f-a','f-m','f-p','f-g','f-q'].some(i=>$(i).value));
 $('dn').textContent=t('games',{n:l.length});$('deck').innerHTML=l.slice(0,shown).map(x=>card(x,{ctx:'g',open:openA.has('g'+x.id)})).join('')||`<p>${t('none')}</p>`;$('more').hidden=l.length<=shown;
 $('tips').innerHTML=TIPS.map(([a,b,s])=>`<div class="st"><h3>${a[L]}</h3><p style="margin-top:6px">${b[L]} ${s?src(s):''}</p></div>`).join('')}
function drawLists(){const H=[0,'song','book','out'][tab];$('lh').textContent=t(H+'h');$('lp').textContent=t(H+'p');const box=(a,h)=>`<div class="li" style="background:${AREAS[a].soft}"><div class="row nw"><div style="width:54px;flex:none">${svg(a)}</div>${h}`;
 const lg=x=>`<span class="lv">${x==='cs'?t('lcs'):t('len')}</span>`,srt=(l,i)=>[...l].sort((x,y)=>L?(x[i]==='cs'?0:1)-(y[i]==='cs'?0:1):(x[i]==='en'?0:1)-(y[i]==='en'?0:1));
 $('lists').innerHTML=tab===1?srt(SONGS,1).map(s=>box(s[2],`<div><h3 lang="${s[1]}">${s[0]}</h3></div></div>${lg(s[1])}<p>${s[3][L]}</p></div>`)).join(''):tab===2?srt(BOOKS,2).map(s=>box(s[3],`<div><h3 lang="${s[2]}">${s[0]}</h3><p class="sm">${s[1]==='lidová pohádka'&&!L?'Czech folk tale':s[1]}</p></div></div>${lg(s[2])}<p>${s[4][L]}</p></div>`)).join(''):
 OUT.map(s=>box(s[1],`<h3>${s[0][L]}</h3></div><span class="lv">${UI.cost[s[2]][L]}</span><p>${s[4][L]}</p>${s[3]?`<a href="${s[3]}" target="_blank" rel="noopener">${t('site')}</a>`:''}</div>`)).join('')}
// ---------- GROW ----------
function drawGrow(){{const l=slList();$('sm').innerHTML=`<h2>${t('sm')}</h2><p class="sm">${t('smp')}</p>`+[...Object.keys(GOALS),...Object.keys(OPTS)].map(g=>{const q=l.filter(o=>o.g===g);return q.length?`<h3 style="margin-top:12px">${(GOALS[g]||OPTS[g].n)[L]}</h3>`+q.map(o=>{const id='z'+o.i,on=slOn(o.i);return `<button class="tick ${on?'on':''} ${fresh===id?'fresh':''}" data-mi="${id}" aria-pressed="${on}"><i ${on?`style="background:${AREAS.rest.soft}"`:''}>${on?`<span style="width:44px">${svg('rest')}</span>`:''}</i><span>${o.x[L]}</span></button>`}).join(''):''}).join('')}
 $('miles').innerHTML=MILES.map(g=>{const n=g.i.filter((_,i)=>S.miles[g.id+i]?.on).length;return `<div class="st gt"><h2>${g.t[L]}</h2><p class="sm">${g.s[L]}. ${t('seen',{n,t:g.i.length})} ${g.r?src(g.r):'<a href="https://www.whittington.nhs.uk/default.asp?c=46649" target="_blank" rel="noopener">Whittington Health NHS</a>'}</p>${g.i.map((x,i)=>{const id=g.id+i,on=!!S.miles[id]?.on;return `<button class="tick ${on?'on':''} ${fresh===id?'fresh':''}" data-mi="${id}" aria-pressed="${on}"><i ${on?`style="background:${AREAS[x[0]].soft}"`:''}>${on?`<span style="width:44px">${svg(x[0])}</span>`:''}</i><span>${x[1+L]}</span></button>`}).join('')}</div>`}).join('');
 const w=Object.entries(S.words).sort((a,b)=>(b[1].at||0)-(a[1].at||0)),c=l=>w.filter(x=>x[1].l===l).length;$('wc').textContent=w.length;$('wcs').textContent=w.length?t('wjs',{c:c('cz'),e:c('en'),o:c('own')}):'';
 $('jar').innerHTML=w.slice(0,allW?999:40).map(([id,x])=>`<span class="wd" style="background:${{cz:'#ffe1e3',en:'#dcf0ff'}[x.l]||'#fff0b3'}">${esc(x.t)}<button data-del="words/${esc(id)}" aria-label="${t('remove')}: ${esc(x.t)}">×</button></span>`).join('')+(w.length>40&&!allW?`<button class="b l sm" data-allw>${t('allw',{n:w.length})}</button>`:'')||`<p class="sm">${t('nowords')}</p>`;
 $('moms').innerHTML=Object.entries(S.moments).sort((a,b)=>(b[1].at||0)-(a[1].at||0)).map(([id,x])=>`<div class="ev"><time>${dshort(new Date(+x.at||0))}</time><div class="row nw">${badge(x.by)}<span>${esc(x.t)}</span></div><button class="x" data-del="moments/${esc(id)}" aria-label="${t('remove')}">×</button></div>`).join('')}
// ---------- HELP ----------
function again(real){pref={lang:pref.lang,...(real?{real:1}:{})};keepP();try{real?localStorage.setItem(LS,'{}'):localStorage.removeItem(LS)}catch{}location.hash='week';location.reload()}
function drawHelp(){$('demo').innerHTML=`<h2>${t('dmh')}</h2><p style="margin:8px 0 12px;max-width:60ch">${t(pref.real?'dmr':'dmp')}</p><div class="row"><button class="b l" data-again="demo">${t('dma')}</button><button class="b l" data-again="real">${t('dme')}</button></div>`;$('hp').innerHTML=HELP.map(([a,l,n],i)=>`<details ${op('h'+i)}><summary>${a[L]}</summary><ul>${l[L].map(x=>`<li>${x}</li>`).join('')}</ul><p style="margin-bottom:14px">${n[L]}</p></details>`).join('');
 $('ideas').innerHTML=UI.ideas[L].map(x=>`<p style="margin-top:10px"><b>${x[0]}</b> ${x[1]}</p>`).join('');
 $('lk').innerHTML=LINKS.map(([a,d,u])=>`<a href="${u}" target="_blank" rel="noopener">${a[L]}<span>${d[L]}</span></a>`).join('');
 $('wf-a').innerHTML=[['',t('all')],...A.map(k=>[k,AREAS[k].n[L]])].map(([k,n])=>`<button class="b ${whyA===k?'':'l'}" data-wa="${k}" aria-pressed="${whyA===k}">${n}</button>`).join('');
 $('ev').innerHTML=A.flatMap(a=>Object.values(SRC).filter(s=>s[0]===a&&(!whyA||a===whyA))).map(s=>`<article style="background:${AREAS[s[0]].soft}"><div class="row nw"><div style="width:56px;flex:none">${svg(s[0])}</div><h3>${s[4][L]}</h3></div><span class="lv">${LV[s[1]][L]}</span><p>${s[5][L]}</p><p class="sm"><a href="${s[2]}" target="_blank" rel="noopener">${s[3]}</a>${s[6]?`, <a href="${s[6][0]}" target="_blank" rel="noopener">${s[6][1]}</a>`:''}</p></article>`).join('')}
// ---------- FRAME ----------
const VIEWS={week:['star',drawWeek,''],year:['flower',drawYear,'#8bd3ff'],calendar:['calen',drawCal,'#ffb35c'],play:['ball',drawPlay,'#ffd42e'],grow:['feel',drawGrow,'#7fe0a0'],help:['bulb',drawHelp,'#c3b0ff']};
function words(){document.documentElement.lang=L?'cs':'en';document.title=t('title');document.querySelectorAll('[data-i]').forEach(e=>e.textContent=t(e.dataset.i));document.querySelectorAll('[data-p]').forEach(e=>e.placeholder=t(e.dataset.p));
 document.querySelectorAll('#lang button').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.l==='cs')===!!L));
 $('nav').innerHTML=Object.keys(VIEWS).map((k,i)=>`<a href="#${k}" data-v="${k}" ${k===view?'aria-current="page"':''}>${svg(VIEWS[k][0])}${UI.nav[L][i]}</a>`).join('');$('frs').innerHTML=svg('fridge');
 const opt=(id,l)=>{const v=$(id).value;$(id).innerHTML=`<option value="">${t('any')}</option>`+l.map(([a,b])=>`<option value="${a}">${b}</option>`).join('');$(id).value=v};
 opt('f-a',A.map(k=>[k,AREAS[k].n[L]]));opt('f-m',[5,10,15].map(n=>[n,t('upto',{n})]));opt('f-p',[['in',UI.where[L].in],['out',UI.where[L].out]]);opt('f-g',Object.keys(PROPS).map(k=>[k,PROPS[k][L]]));
 meB();say()}
function meB(){if(pref.me&&!$('w-t').value)$('w-l').value=pref.me==='p2'?'en':'cz';$('me').hidden=!pref.me;if(pref.me){$('me').innerHTML=badge(pref.me)+nm(pref.me);$('me').ariaLabel=t('iam',{n:nm(pref.me)})}}
function draw(){VIEWS[view][1]();const c=view==='week'?MONTHS[wm(W)].c:VIEWS[view][2];document.documentElement.style.setProperty('--bg',c)}
function go(top){const v=location.hash.slice(1),old=view;view=VIEWS[v]?v:v==='why'?'help':'week';if(old==='week'&&view!=='week')seen();for(const k in VIEWS)$('v-'+k).hidden=k!==view;document.querySelectorAll('#nav a').forEach(a=>a.dataset.v===view?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));draw();if(top)scrollTo(0,0)}
const seen=()=>{pref.seen=clock();keepP()};addEventListener('pagehide',()=>{if(view==='week')seen()});
let tt=0;function toast(x,o={}){clearTimeout(tt);undo=o.undo||null;$('toast').innerHTML=`<div>${o.art?svg(o.art):''}<span>${esc(x)}</span>${undo?`<button data-undo>${t('undo')}</button>`:''}</div>`;tt=setTimeout(()=>{$('toast').innerHTML='';undo=null},undo?7000:3200)}
addEventListener('hashchange',()=>go(1));
function setTick(w,k,g){const was=got(w),v=T(w,k)&&!(g&&TV(w,k)?.g!==g)?false:{...stamp(),...(g?{g}:{})};fresh=k;write('weeks',wid(w),{t:{[k]:v}});fresh='';if(!was&&got(w))toast(t('won',{n:w+1}),{art:rainy(w)&&score(w)<4?'umb':A[w%6]})}
document.addEventListener('click',e=>{const b=e.target.closest('button,#nav a');if(!b)return;const d=b.dataset,re=q=>document.querySelector(q)?.focus({preventScroll:true});
 if(d.v){e.preventDefault();if(d.v===view){if(view==='week')W=nowW();draw();scrollTo(0,0)}else location.hash=d.v}
 else if(d.l){L=+(d.l==='cs');pref.lang=d.l;keepP();words();draw()}
 else if(b.id==='me'||d.me){const had=pref.me;pref.me=d.me||(pref.me==='p1'?'p2':'p1');keepP();if(!had)for(const k in S.checks)if(S.checks[k].by==='')write('checks',k,{by:pref.me});meB();draw();toast(t('iam',{n:nm(pref.me)}))}
 else if('undo' in d){const u=undo;$('toast').innerHTML='';undo=null;u&&write(...u)}
 else if(d.t){const card=b.className.split(' ')[0];setTick(W,d.t,AREAS[d.t]&&!T(W,d.t)?choose(W,d.t).x.id:'');re(`.${card}[data-t="${d.t}"]`)}
 else if(d.op){openA.has(d.op)?openA.delete(d.op):openA.add(d.op);if(d.op[0]==='p')return;draw();re(`[data-op="${d.op}"]`)}
 else if(d.swap){const cur=choose(W,d.swap).x,m=wm(W),l=ACTS.filter(x=>x.a===d.swap&&x.m<=m+1&&x!==cur),x=rnd(l);openA.add('w'+W+x.id);write('weeks',wid(W),{s:{[d.swap]:x.id}});re(`[data-swap="${d.swap}"]`)}
 else if(d.fav){write('favs',d.fav,{on:!fav(d.fav),...stamp()});re(`[data-fav="${d.fav}"]`)}
 else if(d.played){const x=byId[d.played];setTick(nowW(),x.a,x.id);if(T(nowW(),x.a)&&!$('toast').innerHTML)toast(t('cnt'),{art:'star'});re(`[data-played="${d.played}"]`)}
 else if('rain' in d){write('weeks',wid(W),{rainy:!rainy(W)});re('[data-rain]')}
 else if(d.nw){const id=nd(),v=S.nights[id]?.who===d.nw?null:d.nw;write('nights',id,{who:v,...stamp()});re(`[data-nw="${d.nw}"]`)}
 else if(d.nh){const id=nd(),v=S.nights[id]?.how===+d.nh?null:+d.nh,p={how:v,...stamp()};if(v!=null&&!S.nights[id]?.who&&pref.me)p.who=pref.me;write('nights',id,p);re(`[data-nh="${d.nh}"]`)}
 else if(d.w){W=+d.w;view==='week'?draw():location.hash='week'}
 else if(b.id==='bk'){W=nowW();draw()}
 else if(d.again){if(b.dataset.sure)return again(d.again==='real');b.dataset.sure=1;b.textContent=t('sure')}
 else if(d.set)write('settings','plan',{nur:d.set});
 else if(d.opt){const old=oldPlan(),k=d.opt,v=optv(k)===d.ov?'':d.ov,p=decide(k,v);if(p){write('settings','plan',p);toast(OPTS[k].n[L]+': '+t({go:'o_yes',no:'o_dropped',later:'o_nov','':'o_un'}[v]).toLowerCase(),{art:OPTS[k].s,undo:['settings','plan',old]});re(`[data-opt="${k}"][data-ov="${d.ov}"]`)}}
 else if(d.goal){location.hash='grow';setTimeout(()=>$('sm').scrollIntoView(),60)}
 else if(d.cm){calM=clamp(calM+ +d.cm,0,11);sel=null;draw();re(`[data-cm="${d.cm}"]`)}
 else if(d.day){sel=d.day;draw();re(`[data-day="${sel}"]`);if(innerWidth<760)$('dayb').scrollIntoView({block:'nearest',behavior:'smooth'})}
 else if(d.mi){fresh=d.mi;write('miles',d.mi,{on:!S.miles[d.mi]?.on,...stamp()});fresh='';re(`[data-mi="${d.mi}"]`)}
 else if(d.ck){ckSel=+d.ck;drawChecks();re(`[data-ck="${d.ck}"]`)}
 else if(d.gock){ckSel=+d.gock;location.hash='year';setTimeout(()=>$('ck').scrollIntoView(),60)}
 else if(d.qa){const v=ans(ckSel).a?.[d.qa]===+d.qv?null:+d.qv,was=result(ckSel).k;write('checks',wk0(ckSel),{a:{[d.qa]:v},...stamp()});re(`[data-qa="${d.qa}"][data-qv="${d.qv}"]`);const k=result(ckSel).k;if(!was&&k)toast(t(k),{art:'flag'})}
 else if('copy' in d){const x=report(ckSel);(navigator.clipboard?.writeText(x)||Promise.reject()).then(()=>{$('cpm').textContent=t('copied')}).catch(()=>{$('cpm').textContent=t('copyf');$('repb').innerHTML='<textarea id="rep" readonly></textarea>';$('rep').value=x;$('rep').select()})}
 else if(d.del){const i=d.del.indexOf('/'),c=d.del.slice(0,i),id=d.del.slice(i+1),old=S[c][id];write(c,id,null,true);toast(t('removed'),{undo:[c,id,old]})}
 else if('wa' in d){whyA=d.wa;draw();re(`[data-wa="${d.wa}"]`)}
 else if('allw' in d){allW=true;draw()}
 else if(d.tab){tab=+d.tab;draw();if(!b.closest('#ptabs'))$('ptabs').scrollIntoView();else re(`#ptabs [data-tab="${d.tab}"]`)}
 else if(d.sit){sits=sits===d.sit?'':d.sit;shown=20;pickId='';drawPlay();re(`[data-sit="${d.sit}"]`);if(sits&&innerWidth<760)document.querySelector('.big2').scrollIntoView({block:'start',behavior:'smooth'})}
 else if(d.show){pickId=d.show;clearF();pickId=d.show;drawPlay();$('pc').scrollIntoView({block:'center',behavior:'smooth'})}});
const clearF=()=>{sits='';hearts=false;shown=20;for(const i of ['f-a','f-m','f-p','f-g','f-q'])$(i).value=''};
$('prev').onclick=()=>{W=clamp(W-1,0,51);draw()};$('next').onclick=()=>{W=clamp(W+1,0,51);draw()};
$('shuf').onclick=()=>{const l=pool().filter(x=>x.id!==pickId);pickId=rnd(l).id;drawPlay()};$('mix').onclick=()=>{makePlan();pref.plan={d:iso(today()),l:plan};keepP();drawPlay()};
if(pref.plan?.d===iso(today())&&Array.isArray(pref.plan.l)&&pref.plan.l.every(i=>byId[i]||OUT[+i.slice(1)]))plan=pref.plan.l;
$('f-h').onclick=()=>{hearts=!hearts;shown=20;drawPlay()};$('f-x').onclick=()=>{clearF();drawPlay()};$('more').onclick=()=>{shown+=30;drawPlay()};
for(const i of ['f-a','f-m','f-p','f-g'])$(i).onchange=()=>{shown=20;pickId='';drawPlay()};let ft=0;$('f-q').oninput=()=>{clearTimeout(ft);ft=setTimeout(()=>{shown=20;pickId='';drawPlay()},180)};
const form=(f,i,fn)=>$(f).onsubmit=e=>{e.preventDefault();const x=$(i).value.trim();if(x&&fn(x)!==false)$(i).value=''};
document.addEventListener('submit',e=>{if(e.target.id!=='ckn')return;e.preventDefault();const v=$('ck-t').value.trim();$('ck-t').blur();write('checks',wk0(ckSel),{note:v});toast(t('son'))});
form('nf','n-t',x=>write('notes',nid(),{t:x,...stamp()}));form('mf','m-t',x=>write('moments',nid(),{t:x,...stamp()}));
form('wf','w-t',x=>{const l=$('w-l').value;if(Object.values(S.words).some(q=>q.l===l&&String(q.t).toLowerCase()===x.toLowerCase())){$('wm').textContent=t('dup');return false}$('wm').textContent='';write('words',nid(),{t:x,l,...stamp()})});
form('evf','ev-t',x=>{const d=$('ev-d').value;if(!d)return false;if(d>='2027'){calM=+d.slice(5,7)-1;sel=d}write('events',nid(),{t:x,d,...stamp()});toast(t('added'))});
(async()=>{let D={save:({filename,data})=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/calendar'}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4e3)}};$('icsb').hidden=false;$('ics').onclick=async()=>{
 const q=s=>String(s).replace(/[\\;,]/g,'\\$&').replace(/\n/g,' '),c=s=>s.replace(/-/g,''),st=new Date().toISOString().replace(/[-:]|\.\d+/g,'');
 const f=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Small Steps//EN',...events().flatMap((e,i)=>['BEGIN:VEVENT',`UID:${e.id||'k'+c(e.d)+e.k+(e.u||'')}@small-steps`,`DTSTAMP:${st}`,`DTSTART;VALUE=DATE:${c(e.d)}`,`DTEND;VALUE=DATE:${c(iso(add(parse(e.d),1)))}`,`SUMMARY:${q(e.t)}`,...(e.n?[`DESCRIPTION:${q(e.n)}`]:[]),'END:VEVENT']),'END:VCALENDAR'].join('\r\n')+'\r\n';
 try{await D.save({filename:'small-steps.ics',data:f});$('icsm').textContent=t('icsy')}catch{$('icsm').textContent=t('icsn')}}})();
// put back half-typed text and place after a new version loads
const F=['w-t','m-t','ev-t','ev-d','n-t'],hot=window.claude?.hot;hot?.snapshot?.(()=>({W,calM,tab,f:F.map(i=>$(i).value)}));
const boot=d=>{if(Number.isInteger(d?.W))W=clamp(d.W,0,51);if(Number.isInteger(d?.calM))calM=clamp(d.calM,0,11);if(Number.isInteger(d?.tab))tab=clamp(d.tab,0,3);d?.f?.forEach((v,i)=>{if(v&&F[i])$(F[i]).value=v});draw()};
words();go();hot?.ready?.(boot);

}

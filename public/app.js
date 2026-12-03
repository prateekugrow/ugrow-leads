'use strict';
let leads=[],shown=100,track={},tab='re',page='out',GAP=3;
const TEAM=['Prateek','Muskan','Yashi'];
const DEF={m1:'{name}?',
m2:'Hi {name}, I tried reaching you a couple of days back. Is this the right number for {business}?',
m3:'{name}, last try from my side. I had a quick idea for {business}. Should I send it or leave it?',
intro:'Thanks for replying {name}. I am {me} from Ugrow. We make reels and videos for businesses like {business} using AI, with no shoot, so you do not have to record anything. Can I send you two short samples of our work?',
intro2:'Hi {name}, sharing this again in case it got buried. Should I send the two samples?',
f1:'Hi {name}, here are two samples of our work: [link]. Which one is closer to what you would want for {business}?',
f2:'{name}, quick one. Our clients post around 20 reels a month without shooting anything. Would a 15 minute call this week help? I can show you how it would look for {business}.',
f3:'{name}, I recorded a 30 second voice note with one idea for {business}. Have a listen when you are free.',
f4:'{name}, I do not want to keep messaging if the timing is wrong. Should I check back next month, or is this not for you? Either answer is fine.'};
const TL={m1:'Outreach message 1 (opener)',m2:'Outreach message 2',m3:'Outreach message 3 (last)',intro:'Intro, after their first reply',intro2:'Intro reminder'};
['f1','f2','f3','f4'].forEach((x,i)=>{TL[x]='Follow-up '+(i+1)+' of 4 (day '+[3,7,11,15][i]+')'});
let TPL=Object.assign({},DEF),ME='';
try{const v=localStorage.getItem('ugrow_me')||'';if(TEAM.indexOf(v)>=0)ME=v}catch(e){}
function today(){return iso(new Date())}
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function days(a,b){return Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5)}
function addDays(s,n){const d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return iso(d)}
function nice(s){const d=new Date(s+'T00:00:00');return d.getDate()+' '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()]}
try{const g=parseInt(localStorage.getItem('ugrow_gap'),10);if(g>=2&&g<=5)GAP=g}catch(e){}
try{Object.assign(TPL,JSON.parse(localStorage.getItem('ugrow_tpl')||'{}'))}catch(e){}
/* old-format records: r was Yes/No with a separate mb flag */
function norm(k){if(!k||typeof k!=='object')return k;if(k.r==='Yes'){k.r=k.mb==='Yes'?'2':'1'}else if(k.r==='No'){delete k.r}if(k.r==='2'&&!k.d2)k.d2=today();delete k.mb;return k}
const $=id=>document.getElementById(id),esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const K=l=>l.wa||('n'+l.n),T=l=>track[K(l)]||{};
function first(l){let n=String(l.nm||'').replace(/^(dr|mr|mrs|ms)\.?\s+/i,'').trim().split(/\s+/)[0]||'';return /^[A-Za-z][A-Za-z'.-]{1,}$/.test(n)?n:''}
function fill(key,l){const nm=first(l);if(key==='m1'&&!nm)return '';const seg=String(l.co||'').split(/\s+[-–|:]\s+|\s*\|\s*|,\s*/).map(x=>x.trim()).filter(Boolean);let biz=seg[0]||'';if(seg.length>1&&l.nm&&biz.toLowerCase().indexOf(String(l.nm).toLowerCase().split(' ')[0])===0)biz=seg[1];if(biz.length>45)biz='your business';
 const who=ME||T(l).a||'Prateek';
 return (TPL[key]||'').replace(/\{name\}/g,nm||'there').replace(/\{business\}/g,biz||'your business').replace(/\{me\}/g,who).replace(/\s+/g,' ').trim()}
/* Each app opens in ONE reused tab. WhatsApp Web allows only one open tab, and a new tab per click
   shows "WhatsApp is open in another window". Reusing the tab avoids that. */
const MOBILE=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
let WAMODE='';try{WAMODE=localStorage.getItem('ugrow_wamode')||''}catch(e){}
if(WAMODE!=='web'&&WAMODE!=='app')WAMODE=MOBILE?'app':'web';
const TGT={wa:'ugrow_whatsapp',ig:'ugrow_instagram',li:'ugrow_linkedin',em:'ugrow_email'};
function link(l,key){const t=key?fill(key,l):'';
 if(WAMODE==='web')return 'https://web.whatsapp.com/send?phone='+l.wa+(t?'&text='+encodeURIComponent(t):'');
 return 'https://wa.me/'+l.wa+(t?'?text='+encodeURIComponent(t):'')}

/* ---------- live sync with the shared database ---------- */
const SYNC={online:false,ver:0,pending:{},inflight:{},lw:{},timer:null,lastOk:0,skew:0,started:false,dirtyRender:false,failCount:0};
let cacheT=null;function cacheLocal(){clearTimeout(cacheT);cacheT=setTimeout(cacheNow,300)}
function cacheNow(){clearTimeout(cacheT);try{localStorage.setItem('ugrow_track',JSON.stringify(track));localStorage.setItem('ugrow_pending',JSON.stringify(SYNC.pending))}catch(e){}}
function queue(key,delay){SYNC.pending[key]=1;cacheLocal();if(!SYNC.started)return;clearTimeout(SYNC.timer);SYNC.timer=setTimeout(flush,delay==null?150:delay)}
async function flush(){clearTimeout(SYNC.timer);const keys=Object.keys(SYNC.pending);if(!keys.length||!SYNC.started)return;
 const changes={};keys.forEach(k=>{changes[k]=track[k]||null;SYNC.inflight[k]=1;delete SYNC.pending[k]});
 try{const r=await fetch('/api/state',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({changes:changes})});
  if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();keys.forEach(k=>{SYNC.lw[k]=j.ver;delete SYNC.inflight[k]});
  if(j.at)keys.forEach(k=>{if(track[k]&&!SYNC.pending[k])track[k].at=j.at});
  setOnline(true,j.now);cacheLocal()}
 catch(e){keys.forEach(k=>{SYNC.pending[k]=1;delete SYNC.inflight[k]});cacheLocal();setOnline(false);clearTimeout(SYNC.timer);SYNC.timer=setTimeout(flush,5000)}}
function busy(){const a=document.activeElement;return !!(a&&$('list').contains(a)&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName))}
function softRender(){if(busy()){SYNC.dirtyRender=true;return}SYNC.dirtyRender=false;render()}
async function poll(){if(!SYNC.started)return;
 try{const r=await fetch('/api/state?since='+SYNC.ver,{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
  if(j.reset){const r2=await fetch('/api/state?since=0',{cache:'no-store'});if(!r2.ok)throw new Error('HTTP '+r2.status);const f=await r2.json();
   const keep={};Object.keys(SYNC.pending).forEach(k=>{keep[k]=track[k]});track={};Object.keys(f.recs||{}).forEach(k=>{if(f.recs[k])track[k]=norm(f.recs[k])});
   Object.keys(keep).forEach(k=>{if(keep[k])track[k]=keep[k];else delete track[k]});SYNC.ver=f.ver;SYNC.lw={};setOnline(true,f.now);cacheLocal();softRender();return}
  let changed=false;Object.keys(j.recs||{}).forEach(k=>{if(SYNC.pending[k]||SYNC.inflight[k])return;const s=(j.vers||{})[k]||0;if(s&&s<(SYNC.lw[k]||0))return;
   const v=j.recs[k];const old=JSON.stringify(track[k]||null);if(v)track[k]=norm(v);else delete track[k];if(JSON.stringify(track[k]||null)!==old)changed=true});
  SYNC.ver=j.ver;setOnline(true,j.now);if(changed){cacheLocal();softRender()}
  if(Object.keys(SYNC.pending).length)flush()}
 catch(e){setOnline(false)}}
function setOnline(ok,now){SYNC.online=ok;if(ok){SYNC.lastOk=Date.now();SYNC.failCount=0;if(now)SYNC.skew=now-Date.now()}else SYNC.failCount++;liveStatus()}
function liveStatus(){const p=Object.keys(SYNC.pending).length+Object.keys(SYNC.inflight).length;const dot=$('dot'),s=$('sync');
 if(!SYNC.started){dot.className='dot off';s.textContent='Not connected to the team database. Your entries are kept on this device and upload automatically once it connects. Retrying…';return}
 if(SYNC.online){dot.className='dot on';s.textContent='Live · team sync on'+(p?' · saving '+p+'…':' · all saved')+' · checked '+ago(SYNC.lastOk,Date.now())}
 else{dot.className='dot off';s.textContent='Connection lost · '+(p?p+' change'+(p>1?'s':'')+' waiting to save, will retry':'retrying')+'…'}}
function ago(t,now){const s=Math.max(0,Math.round(((now==null?Date.now()+SYNC.skew:now)-t)/1000));if(s<10)return 'just now';if(s<60)return s+' sec ago';const m=Math.floor(s/60);if(m<60)return m+' min ago';const h=Math.floor(m/60);if(h<24)return h+' hr ago';const d=Math.floor(h/24);return d+' day'+(d>1?'s':'')+' ago'}

/* outreach stage */
function ost(k){const m=k.m||[];if(k.r==='2')return 'moved';
 if(k.r==='1'){const i=k.i||[];if(!i.length)return 'intro';const late=days(i[i.length-1],today())>=GAP;return i.length>=2?(late?'closed':'waiting'):(late?'introdue':'waiting')}
 if(!m.length)return 'new';const late=days(m[m.length-1],today())>=GAP;return m.length>=3?(late?'closed':'waiting'):(late?'due':'waiting')}
function oinfo(k){const m=k.m||[],i=k.i||[],s=ost(k);
 if(s==='new')return {c:'',t:'Not contacted',b:'WhatsApp',key:'m1',arr:'m'};
 if(s==='due')return {c:'act',t:'Message '+(m.length+1)+' due',b:'Send message '+(m.length+1),key:'m'+(m.length+1),arr:'m'};
 if(s==='intro')return {c:'act',t:'First reply received. Send intro now',b:'Send intro',key:'intro',arr:'i'};
 if(s==='introdue')return {c:'act',t:'Intro reminder due',b:'Send intro reminder',key:'intro2',arr:'i'};
 if(s==='moved')return {c:'replied',t:'Interested. Moved to Follow-ups page',b:'WhatsApp',key:'',arr:''};
 if(s==='closed')return {c:'closed',t:k.r==='1'?'No reply after intro':'No reply after '+m.length+' messages',b:'WhatsApp',key:'',arr:'',fade:1};
 if(k.r==='1')return {c:'',t:(i.length===1?'Intro sent ':'Intro reminder sent ')+nice(i[i.length-1])+(i.length<2?' · reminder due '+nice(addDays(i[i.length-1],GAP)):' · last one'),b:'Open chat',key:'',arr:'',fade:1};
 return {c:'',t:'Message '+m.length+' sent '+nice(m[m.length-1])+(m.length<3?' · next due '+nice(addDays(m[m.length-1],GAP)):' · last one'),b:'Open chat',key:'',arr:'',fade:1}}
/* follow-up stage */
const PRE=[3,7,11,15];
let VIEW='';function vday(){return VIEW||today()}
function finfo(k,tt){const t=tt||vday(),f=k.f||[],base=k.d2||today();
 if(k.mt==='B')return {s:'bk',c:'replied',t:'Meeting booked',b:'WhatsApp',key:'',arr:'',due:'9999'};
 if(f.length>=4)return {s:'closed',c:'closed',t:'4 of 4 follow-ups sent, no meeting. Closed',b:'WhatsApp',key:'',arr:'',fade:1,due:'9999'};
 const due=addDays(base,PRE[f.length]);
 if(t>=due)return {s:'due',c:'act',t:'Follow-up '+(f.length+1)+' of 4: '+(VIEW&&!tt?'due '+wd(t)+' '+nice(t):'send today')+(t>due?' (was due '+nice(due)+')':''),b:'Send follow-up '+(f.length+1),key:'f'+(f.length+1),arr:'f',due:due};
 return {s:'nb',c:'',t:'Next: follow-up '+(f.length+1)+' of 4 on '+wd(due)+' '+nice(due),b:f.length?'Open chat':'WhatsApp',key:'',arr:'',fade:f.length?1:0,due:due}}
function wd(s){return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(s+'T00:00:00').getDay()]}
function sched(k){const f=k.f||[],base=k.d2||today();return PRE.map((d,i)=>{const dt=addDays(base,d);return (i+1)+') '+wd(dt)+' '+nice(dt)+(i<f.length?' ✓':'')}).join(' · ')}
function dueCount(){return leads.filter(l=>{const k=T(l);return k.r==='2'&&(!ME||k.a===ME)&&finfo(k,today()).s==='due'}).length}
function info(k){return page==='out'?oinfo(k):finfo(k)}
function stg(k){return page==='out'?(o=>o==='due'||o==='intro'||o==='introdue'?'act':o)(ost(k)):finfo(k).s}
function inPage(l){const k=T(l);if(ME&&k.a!==ME)return false;return page==='fu'?k.r==='2':true}
function filt(){const c=$('country').value,t=$('type').value,hs=$('has').value,fa=$('fa').value,sg=$('stage').value,ct=$('cat').value,gt=$('gt').value,q=$('q').value.trim().toLowerCase();
 return leads.filter(l=>{const k=T(l);if((l.g!==tab&&!q)||!inPage(l))return false;const s=stg(k);
  if(page==='out'&&!sg&&s==='moved')return false;
  if(gt){const th=their(l);if(!th||!th.good)return false}
  return (!sg||s===sg)&&(!ct||(ct==='__ind'?l.ind===1:ct==='__gen'?l.ind!==1:l.cat===ct))&&(!c||l.c===c)&&(!t||l.t===t)&&(!hs||l[hs])&&(ME||!fa||(fa==='-'?!k.a:k.a===fa))&&(!q||hit(l,k,q))})}
function hit(l,k,q){if([l.nm,l.co,l.ci,l.c,l.cat,l.em,l.ig,l.li,k.n].join(' ').toLowerCase().includes(q.replace(/^@/,'')))return true;
 const d=q.replace(/\D/g,'');return d.length>=4&&!/[a-z]/.test(q)&&String(l.wa||'').includes(d.replace(/^0+/,''))}
function opts(list,val,blank){return '<option value="">'+blank+'</option>'+list.map(o=>{const v=Array.isArray(o)?o[0]:o,tx=Array.isArray(o)?o[1]:o;return '<option value="'+esc(v)+'"'+(v===val?' selected':'')+'>'+esc(tx)+'</option>'}).join('')}
function chip(n,label,stage,cls){const on=stage!=null&&$('stage').value===stage;return '<button type="button" class="chip'+(cls?' '+cls:'')+(on?' on':'')+'"'+(stage!=null?' data-stage="'+stage+'"':'')+'><b>'+n+'</b>'+esc(label)+'</button>'}
function stats(n){const dc=dueCount();
 $('pg-fu').textContent='Follow-ups'+(dc?' ('+dc+' due)':'');$('pg-fu').className='pg'+(page==='fu'?' on':'')+(dc&&page!=='fu'?' alert':'');
 if(page==='fu'){const c={due:0,nb:0,bk:0,closed:0};leads.forEach(l=>{const k=T(l);if(k.r==='2'&&(!ME||k.a===ME))c[finfo(k).s]++});
  $('count').innerHTML='<span class="chip plain"><b>'+(VIEW?wd(VIEW)+' '+nice(VIEW):'Today')+'</b></span>'+chip(c.due,'to send',null,c.due?'hot':'')+chip(c.nb,'coming up')+chip(c.bk,'meeting booked')+chip(c.closed,'closed');
  $('count').querySelectorAll('.chip').forEach(x=>x.classList.add('plain'));return}
 const L=leads.filter(l=>l.g===tab&&(!ME||T(l).a===ME));const c={new:0,act:0,waiting:0,moved:0,closed:0};L.forEach(l=>c[stg(T(l))]++);
 $('count').innerHTML=chip(n,'shown','')+chip(c.act,'action needed','act',c.act?'hot':'')+chip(c.new,'not contacted','new')+chip(c.waiting,'waiting','waiting')+chip(c.moved,'in follow-ups','moved')+chip(c.closed,'closed','closed');
 $('asgcount').textContent='Assigned so far: '+TEAM.map(p=>p+' '+leads.filter(l=>l.g===tab&&T(l).a===p).length).join(', ')+'. Not assigned: '+leads.filter(l=>l.g===tab&&!T(l).a).length+'.'}
const asg=k=>ME?'':'<select data-k="a" aria-label="Assigned to">'+opts(TEAM,k.a,'Assigned to')+'</select>';

const ZN={NY:'America/New_York',CH:'America/Chicago',LA:'America/Los_Angeles',TO:'America/Toronto',VA:'America/Vancouver',ED:'America/Edmonton',WI:'America/Winnipeg',RE:'America/Regina'};
const AC={};
[['NY','732 908 848 201 973 862 551 856 609 516 631 347 917 646 718 929 845 212 607 919 984 703 571 202 678 404 770 470 706 734 772 781 423'],
 ['CH','972 214 469 945 817 682 832 281 713 346 512 830 210 726 325 956 630 331 708 815 312 612'],
 ['LA','510 341 408 669 650 925 415 628 949 213 442 206 702'],
 ['TO','647 416 437 905 289 365 343 226 249 613 519 548 705 942 514 438'],['VA','604 778 236 672 250'],['ED','780 403 587 825'],['WI','204 431'],['RE','306 639']
].forEach(x=>x[1].split(' ').forEach(c=>{AC[c]=ZN[x[0]]}));
const BRIS=/brisbane|fortitude valley|spring hill|west end|eight mile plains|newstead|kangaroo point|woolloongabba|greenslopes|chermside|toowong|mount gravatt|stones corner|carina|chapel hill|milton/i;
function zone(l){const w=l.wa||'';
 if(l.c==='UK')return 'Europe/London';if(l.c==='UAE')return 'Asia/Dubai';
 if(l.c==='USA'||l.c==='Canada'){return (w.length===11&&w[0]==='1'&&AC[w.slice(1,4)])||''}
 if(l.c==='Australia'){if(w.indexOf('617')===0||BRIS.test(l.ci||''))return 'Australia/Brisbane';if(w.indexOf('6188')===0||/adelaide/i.test(l.ci||''))return 'Australia/Adelaide';if(w.indexOf('618')===0||/perth/i.test(l.ci||''))return 'Australia/Perth';return 'Australia/Sydney'}
 return ''}
const ZC={};let ZCmin=-1;
function zt(z){const nowMin=Math.floor(Date.now()/60000);if(nowMin!==ZCmin){ZCmin=nowMin;Object.keys(ZC).forEach(k=>delete ZC[k])}
 if(ZC[z]!==undefined)return ZC[z];let r=null;
 try{const p=new Intl.DateTimeFormat('en-GB',{timeZone:z,weekday:'short',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(new Date());const g=t=>(p.find(x=>x.type===t)||{}).value;
  const hh=parseInt(g('hour'),10)%24,mm=parseInt(g('minute'),10),wk=g('weekday');const mins=hh*60+mm;
  r={wk:wk,mins:mins,txt:wk+' '+fmt12(mins),good:['Sat','Sun'].indexOf(wk)<0&&((mins>=600&&mins<750)||(mins>=960&&mins<1140))}}catch(e){r=null}
 ZC[z]=r;return r}
function fmt12(m){m=((m%1440)+1440)%1440;const h=Math.floor(m/60),mi=m%60;return ((h%12)||12)+(mi?':'+String(mi).padStart(2,'0'):'')+(h<12?' am':' pm')}
function their(l){const z=zone(l);if(!z)return null;return zt(z)}
function zoff(z){const p=new Intl.DateTimeFormat('en-GB',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(new Date());const g=t=>parseInt((p.find(x=>x.type===t)||{}).value,10);
 const asUTC=Date.UTC(g('year'),g('month')-1,g('day'),g('hour')%24,g('minute'));return Math.round((asUTC-Date.now())/60000)}
function bestTimes(){const my=-new Date().getTimezoneOffset();const rows=[['UAE','Asia/Dubai'],['UK','Europe/London'],['USA East (New Jersey, New York, Virginia, Georgia)','America/New_York'],['Canada: Toronto, Brampton, Mississauga','America/Toronto'],['USA Central (Dallas, Houston, Chicago)','America/Chicago'],['Canada: Winnipeg','America/Winnipeg'],['Canada: Calgary, Edmonton','America/Edmonton'],['USA West (California)','America/Los_Angeles'],['Canada: Vancouver, Surrey','America/Vancouver'],['Australia: Sydney, Melbourne','Australia/Sydney'],['Australia: Brisbane','Australia/Brisbane'],['Australia: Adelaide','Australia/Adelaide'],['Australia: Perth','Australia/Perth']];
 let out='<div class="bt"><div><b>When to message, shown in your own clock time.</b> Their good hours are 10 am to 12:30 pm and 4 pm to 7 pm, Monday to Friday.</div>';
 rows.forEach(r=>{try{const d=my-zoff(r[1]);out+='<div>'+esc(r[0])+': <b>'+fmt12(600+d)+' to '+fmt12(750+d)+'</b> and <b>'+fmt12(960+d)+' to '+fmt12(1140+d)+'</b></div>'}catch(e){}});
 return out+'</div>'}
function tmHtml(th){return 'Their time '+esc(th.txt)+(th.good?', good time to message':', outside good hours')}
function byHtml(k){return k.at?'Updated '+ago(k.at)+(k.by?' by '+esc(k.by):''):''}

/* When a lead has no Instagram / LinkedIn / email saved, the button searches for it instead. */
function findBtn(l,kind){const who=[l.nm,String(l.co||'').replace(/\s*L\.?L\.?C.*$/i,''),l.ci||l.c].filter(Boolean).join(' ');
 const u=kind==='li'?'https://www.linkedin.com/search/results/all/?keywords='+encodeURIComponent([l.nm,String(l.co||'').replace(/\s*L\.?L\.?C.*$/i,'')].filter(Boolean).join(' '))
  :kind==='ig'?'https://www.google.com/search?q='+encodeURIComponent('site:instagram.com '+who)
  :'https://www.google.com/search?q='+encodeURIComponent(who+' email');
 const lab={ig:'Instagram',li:'LinkedIn',em:'Email'}[kind];
 return '<a class="b o find" target="'+TGT[kind]+'" title="Not saved for this lead. Click to search for their '+lab+'." href="'+esc(u)+'">'+lab+' ?</a>'}
function row(l){const th=their(l);const k=T(l),o=info(k),has=page==='fu'?(k.f||[]).length>0&&k.mt!=='B':((k.m||[]).length+(k.i||[]).length)>0;
 const wa=l.wa?'<a class="b wa'+(o.fade?' sent':'')+'" target="'+TGT.wa+'" data-arr="'+(page==='fu'&&VIEW?'':o.arr)+'" href="'+esc(link(l,o.key))+'">'+esc(o.b)+'</a>':'<span class="b wa">No WhatsApp</span>';
 const ctl=page==='out'
  ?asg(k)+'<select data-k="r" aria-label="Reply">'+opts([['1','1st reply (to name)'],['2','2nd reply (interested)']],k.r,'No reply yet')+'</select><input data-k="n" type="text" placeholder="Notes" aria-label="Notes" value="'+esc(k.n)+'">'
  :'<select data-k="mt" aria-label="Meeting">'+opts([['B','Meeting booked'],['O','Back to outreach']],k.mt,'Meeting not booked')+'</select><input data-k="n" type="text" placeholder="Notes" aria-label="Notes" value="'+esc(k.n)+'">';
 const z=zone(l),sp=t=>t?'<span>'+esc(t)+'</span>':'';
 return '<li data-wa="'+esc(K(l))+'"><div class="info">'
 +'<div class="head"><div class="nm"><span class="no">'+l.n+'</span>'+esc(l.nm||l.co)+'</div><span class="st '+o.c+'">'+esc(o.t)+'</span></div>'
 +'<div class="sub">'+sp(l.nm?l.co:'')+sp([l.ci,l.c].filter(Boolean).join(', '))+(l.g==='os'||page==='fu'?sp(l.cat):'')+sp(l.wa?'+'+l.wa+(l.t&&l.t!=='Mobile'?' ('+l.t+')':''):l.t)+sp(l.em)+(page==='fu'&&!ME&&k.a?sp('Assigned to '+k.a):'')+'</div>'
 +'<div class="meta">'+(th?'<span class="tm'+(th.good?' ok':'')+'" data-z="'+esc(z)+'">'+tmHtml(th)+'</span>':'')+'<span class="by" data-at="'+(k.at||'')+'">'+byHtml(k)+'</span>'+(has?'<button type="button" class="undo" data-undo="1">Undo last sent</button>':'')+'</div>'
 +(page==='fu'&&k.mt!=='B'?'<div class="sch">Follow-up days: '+esc(sched(k))+'</div>':'')
 +'<div class="trk">'+ctl+'</div></div>'
 +'<div class="btns">'+wa
 +(l.ig?'<a class="b o" target="'+TGT.ig+'" href="https://www.instagram.com/'+esc(encodeURIComponent(l.ig))+'/">Instagram</a>':findBtn(l,'ig'))
 +(l.em?'<a class="b o" target="'+TGT.em+'" title="Opens a new Gmail message to '+esc(l.em)+'" href="https://mail.google.com/mail/?view=cm&fs=1&to='+esc(encodeURIComponent(l.em))+'">Email</a>':findBtn(l,'em'))
 +(l.li?'<a class="b o" target="'+TGT.li+'" href="'+esc(l.li)+'">LinkedIn</a>':findBtn(l,'li'))+'</div></li>'}
function render(){SYNC.dirtyRender=false;
 if(page==='fu'){const f=leads.filter(l=>{const k=T(l);return k.r==='2'&&(!ME||k.a===ME)}).map(l=>({l:l,o:finfo(T(l))}));
  const sec=[['due',VIEW?'To send on '+wd(VIEW)+' '+nice(VIEW):'Send today'],['nb','Coming up'],['bk','Meeting booked'],['closed','Closed, no meeting']];let html='';
  sec.forEach(x=>{const g=f.filter(y=>y.o.s===x[0]).sort((p,q)=>p.o.due<q.o.due?-1:p.o.due>q.o.due?1:0);if(g.length)html+='<li class="hd">'+x[1]+' ('+g.length+')</li>'+g.map(y=>row(y.l)).join('')});
  stats(f.length);$('list').innerHTML=html||'<li class="empty">No follow-ups yet. A lead comes here when its reply is set to “2nd reply (interested)” on the Outreach page.</li>';$('more').hidden=true;return}
 const f=filt();stats(f.length);$('list').innerHTML=f.length?f.slice(0,shown).map(row).join(''):'<li class="empty">'+(ME?'No leads here for '+ME+'. Ask your manager to assign leads to you, or clear the filters.':'No leads match these filters. Clear the filters to see all leads.')+'</li>';$('more').hidden=f.length<=shown}
function stamp(k){k.by=ME||'Manager';k.at=Date.now()+SYNC.skew;return k}
function isEmpty(k){return !Object.keys(k).some(x=>x!=='by'&&x!=='at')}
function put(wa,k,delay){Object.keys(k).forEach(x=>{if(k[x]===''||k[x]==null||(Array.isArray(k[x])&&!k[x].length))delete k[x]});
 if(isEmpty(k))delete track[wa];else track[wa]=stamp(k);
 queue(wa,delay)}
function edit(e){const el=e.target;if(!el.dataset||!el.dataset.k)return;const li=el.closest('li');if(!li||!li.dataset.wa)return;const wa=li.dataset.wa,k=Object.assign({},track[wa]||{});
 k[el.dataset.k]=el.value;if(el.dataset.k==='mt'&&el.value==='O'){k.r='1';delete k.mt;delete k.d2;delete k.f}if(el.dataset.k==='r'){if(el.value==='2'){if(!k.d2)k.d2=today()}else{delete k.d2}}
 const typing=el.tagName==='INPUT'&&el.type!=='date';
 put(wa,k,typing?800:150);if(typing){stats(filt().length);const b=li.querySelector('.by');if(b){b.dataset.at=track[wa]?track[wa].at:'';b.innerHTML=track[wa]?byHtml(track[wa]):''}}else render()}
$('list').addEventListener('change',e=>{if(e.target.tagName==='SELECT'||e.target.type==='date')edit(e)});$('list').addEventListener('input',e=>{if(e.target.tagName==='INPUT'&&e.target.type!=='date')edit(e)});
$('list').addEventListener('focusout',()=>{setTimeout(()=>{if(SYNC.dirtyRender&&!busy())render()},50)});
$('list').addEventListener('click',e=>{const li=e.target.closest('li');if(!li||!li.dataset.wa)return;const wa=li.dataset.wa,k=Object.assign({},track[wa]||{});
 if(e.target.dataset&&e.target.dataset.undo){const order=page==='out'?['i','m']:['f'];for(const x of order){if((k[x]||[]).length){k[x]=k[x].slice(0,-1);break}}put(wa,k);render();return}
 const a=e.target.closest('a.wa');if(!a)return;const arr=a.dataset.arr;if(arr){k[arr]=(k[arr]||[]).concat(today());put(wa,k);setTimeout(render,400)}});
['stage','cat','country','type','has','fa','gt'].forEach(i=>$(i).addEventListener('change',()=>{shown=100;render()}));$('q').addEventListener('input',()=>{shown=100;render()});
$('gap').addEventListener('change',()=>{GAP=parseInt($('gap').value,10)||3;try{localStorage.setItem('ugrow_gap',String(GAP))}catch(e){}render()});
$('more').addEventListener('click',()=>{shown+=100;render()});
function csv(sep){const q=v=>{v=String(v==null?'':v);return sep===','?'"'+v.replace(/"/g,'""')+'"':v.replace(/[\t\n]/g,' ')};const keep=page;
 const rows=leads.filter(l=>track[K(l)]).map(l=>{const k=T(l),m=k.m||[];page='out';const o=oinfo(k).t;page='fu';const fu=k.r==='2'?finfo(k).t:'';
  return [l.n,l.cat,l.nm||l.co,l.co,l.c,l.wa?'+'+l.wa:'',k.a,o,m.length,m[0]||'',k.r==='1'?'1st reply':k.r==='2'?'2nd reply (interested)':'',fu,(k.f||[]).length,k.mt==='B'?'Yes':'',k.n,k.by||'',k.at?new Date(k.at).toLocaleString():''].map(q).join(sep)});page=keep;
 return {n:rows.length,text:['No.','Category','Name','Company','Country','WhatsApp','Assigned to','Outreach stage','Outreach messages sent','First message date','Reply','Follow-up stage','Follow-ups sent','Meeting booked','Notes','Last updated by','Last updated at'].map(q).join(sep)+'\n'+rows.join('\n')}}
$('exp').addEventListener('click',()=>{const c=csv(',');if(!c.n){say('Nothing filled in yet.');return}
 try{const u=URL.createObjectURL(new Blob(['﻿'+c.text],{type:'text/csv'}));const a=document.createElement('a');a.href=u;a.download='ugrow_outreach_entries.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);say(c.n+' entries downloaded.')}
 catch(e){say('Download did not work here.')}});
let sayT=null;function say(t){$('msg').textContent=t;clearTimeout(sayT);sayT=setTimeout(()=>{$('msg').textContent=''},5000)}
function copy(text,ok){$('code').value=text;try{navigator.clipboard.writeText(text).then(()=>say(ok),()=>say('Copy was blocked. The code is in the box: select it and copy.'))}catch(e){say('Copy was blocked. The code is in the box: select it and copy.')}}
function ranges(a){a=a.slice().sort((x,y)=>x-y);const out=[];for(let i=0;i<a.length;i++){let j=i;while(j+1<a.length&&a[j+1]===a[j]+1)j++;out.push(i===j?String(a[i]):a[i]+'-'+a[j]);i=j}return out.join(',')}
function applyMe(){$('mgr').hidden=!!ME;$('mgr').style.display=ME?'none':'';$('fa').hidden=!!ME;$('fa').style.display=ME?'none':''}
$('me').addEventListener('change',()=>{ME=$('me').value;try{localStorage.setItem('ugrow_me',ME)}catch(e){}shown=100;applyMe();render()});
$('asgn').addEventListener('click',()=>{if(page!=='out'){say('Switch to the Outreach page to assign new leads.');return}
 const n=Math.max(1,parseInt($('an').value,10)||30),p=$('ap').value,pick=filt().filter(l=>!T(l).a&&ost(T(l))==='new').slice(0,n);
 pick.forEach(l=>{const k=Object.assign({},T(l));k.a=p;put(K(l),k)});render();say(pick.length?('Assigned '+pick.length+' leads to '+p+'.'+(SYNC.started?' Your team sees this live.':'')):'No unassigned, not contacted leads in this view.')});
$('cpa').addEventListener('click',()=>{const parts=TEAM.map(p=>p+'='+ranges(leads.filter(l=>T(l).a===p).map(l=>l.n)));copy('UGA1;'+parts.join(';')+';N='+leads.filter(l=>T(l).a).length,'Assignment code copied.')});
$('cpp').addEventListener('click',()=>{const d={};leads.forEach(l=>{const k=track[K(l)];if(k&&(!ME||k.a===ME))d[l.n]=k});const c=Object.keys(d).length;if(!c){say('Nothing to share yet.');return}
 let code;try{code='UGP1:'+btoa(unescape(encodeURIComponent(JSON.stringify(d))))}catch(e){say('Could not build the code.');return}copy(code,'Progress code copied ('+c+' leads).')});
$('load').addEventListener('click',()=>{const code=$('code').value.trim();const byN={};leads.forEach(l=>{byN[l.n]=l});
 if(code.indexOf('UGA1;')===0){const want={};let bad=false,tot=-1;code.slice(5).split(';').forEach(part=>{const i=part.indexOf('=');const p=part.slice(0,i);if(p==='N'){tot=/^\d+$/.test(part.slice(i+1))?parseInt(part.slice(i+1),10):-2;return}if(TEAM.indexOf(p)<0){bad=true;return}
   part.slice(i+1).split(',').filter(Boolean).forEach(r=>{if(!/^\d+(-\d+)?$/.test(r)){bad=true;return}const m=r.split('-').map(x=>parseInt(x,10));const a=m[0],b=m.length>1?m[1]:m[0];if(!(a>0&&b>=a&&b-a<5000)){bad=true;return}for(let x=a;x<=b;x++)want[x]=p})});
  if(bad||tot!==Object.keys(want).length){say('That assignment code looks damaged or cut off. Nothing was changed. Ask for it again.');return}
  leads.forEach(l=>{const k=Object.assign({},T(l)),w=want[l.n]||'';if((k.a||'')!==w){k.a=w;put(K(l),k)}});
  render();say('Assignments loaded: '+TEAM.map(p=>p+' '+leads.filter(l=>T(l).a===p).length).join(', ')+'.');return}
 if(code.indexOf('UGP1:')===0){let d;try{d=JSON.parse(decodeURIComponent(escape(atob(code.slice(5)))))}catch(e){say('That progress code looks damaged. Ask for it again.');return}
  let c=0;Object.keys(d).forEach(n=>{const l=byN[n];if(!l||typeof d[n]!=='object'||!d[n])return;const k=norm(Object.assign({},d[n]));if(!k.a&&T(l).a)k.a=T(l).a;put(K(l),k);c++});render();say('Progress loaded for '+c+' leads.'+(SYNC.started?' Saved for the whole team.':''));return}
 say('Paste an assignment code or a progress code first.')});
$('fdate').addEventListener('change',()=>{const v=$('fdate').value;VIEW=(!v||v===today())?'':v;render()});
$('ftoday').addEventListener('click',()=>{VIEW='';$('fdate').value=today();render()});
const SO={out:[['new','Not contacted'],['act','Action needed today'],['waiting','Waiting for reply'],['moved','Moved to follow-ups'],['closed','Closed, no reply']],fu:[['due','Due today'],['nb','No meeting yet'],['bk','Meeting booked'],['closed','Closed']]};
const NOTE={out:'Outreach page. Tap WhatsApp to send message 1 (the text is already typed in the chat). The button fades until the next message is due. When they answer the opener, set "1st reply" and send the intro. When they answer the intro, set "2nd reply (interested)" and the lead moves to the Follow-ups page. Everything you do is saved for the whole team and shows up on everyone\'s screen within a few seconds.',
 fu:'Leads who showed interest. Each gets 4 follow-ups over 15 days (day 3, 7, 11 and 15). Whatever is due shows under Send today. Tap the button, send, done. Change the date at the top to see who is due on another day. For each lead choose Meeting not booked, Meeting booked or Back to outreach.'};
function setPage(p){page=p;shown=100;$('pg-out').className='pg'+(p==='out'?' on':'');document.querySelectorAll('.out-only').forEach(e=>{e.hidden=p!=='out'});document.querySelectorAll('.fu-only').forEach(e=>{e.hidden=p!=='fu'});if(p!=='fu'){VIEW=''}$('fdate').value=vday();
 $('stage').innerHTML='<option value="">'+(p==='out'?'All open leads':'All follow-ups')+'</option>'+SO[p].map(o=>'<option value="'+o[0]+'">'+o[1]+'</option>').join('');$('stage').value='';$('note').textContent=NOTE[p];render()}
function setTab(g){tab=g;shown=100;$('tab-re').className='tab'+(g==='re'?' on':'');$('tab-os').className='tab'+(g==='os'?' on':'');
 const L=leads.filter(l=>l.g===g);
 $('cat').innerHTML=g==='re'?'<option value="">All real estate</option><option value="__ind">Indian names only</option><option value="__gen">Other real estate</option>':'<option value="">All services</option>'+[...new Set(L.map(l=>l.cat))].map(c=>'<option>'+esc(c)+'</option>').join('');
 $('cat').value='';render()}
$('tab-re').addEventListener('click',()=>setTab('re'));$('tab-os').addEventListener('click',()=>setTab('os'));
$('pg-out').addEventListener('click',()=>setPage('out'));$('pg-fu').addEventListener('click',()=>setPage('fu'));
$('tp').innerHTML=Object.keys(DEF).map(k=>'<label>'+esc(TL[k])+'<textarea data-t="'+k+'">'+esc(TPL[k])+'</textarea></label>').join('');
$('tp').addEventListener('input',e=>{const k=e.target.dataset&&e.target.dataset.t;if(!k)return;TPL[k]=e.target.value;try{const d={};Object.keys(DEF).forEach(x=>{if(TPL[x]!==DEF[x])d[x]=TPL[x]});localStorage.setItem('ugrow_tpl',JSON.stringify(d))}catch(err){}});
$('tpl').addEventListener('toggle',()=>{if(!$('tpl').open)render()});

/* ---------- live clocks: tick every second, no reload needed ---------- */
let lastDay=today(),lastMin=-1;
function tick(){const now=new Date();
 $('clock').textContent='Your time: '+now.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'})+' '+now.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit',second:'2-digit'});
 const min=Math.floor(now.getTime()/60000);
 if(now.getSeconds()%5===0||min!==lastMin){
  document.querySelectorAll('#list .tm[data-z]').forEach(el=>{const th=zt(el.dataset.z);if(!th)return;el.className='tm'+(th.good?' ok':'');el.innerHTML=tmHtml(th)});
  document.querySelectorAll('#list .by[data-at]').forEach(el=>{const at=+el.dataset.at;if(!at)return;const li=el.closest('li');const k=li&&track[li.dataset.wa];if(k)el.innerHTML=byHtml(k)});
  liveStatus()}
 if(min!==lastMin){const first=lastMin<0;lastMin=min;if(!first){$('btx').innerHTML=bestTimes();
  if(today()!==lastDay){lastDay=today();if(!VIEW)$('fdate').value=today();softRender()}else if($('gt').value)softRender()}}}

/* ---------- layout wiring ---------- */
$('wamode').value=WAMODE;$('wamode').addEventListener('change',()=>{WAMODE=$('wamode').value;try{localStorage.setItem('ugrow_wamode',WAMODE)}catch(e){}render();say(WAMODE==='web'?'WhatsApp will open in one WhatsApp Web tab.':'WhatsApp will open in the WhatsApp app.')});
$('count').addEventListener('click',e=>{const c=e.target.closest('.chip[data-stage]');if(!c||page!=='out')return;const v=c.dataset.stage;$('stage').value=$('stage').value===v?'':v;shown=100;render()});
$('clearf').addEventListener('click',()=>{['stage','cat','country','type','has','gt','fa'].forEach(i=>{$(i).value=''});$('q').value='';shown=100;render()});
function side(open){document.body.classList.toggle('open',open)}
$('sideopen').addEventListener('click',()=>side(true));$('sideclose').addEventListener('click',()=>side(false));$('scrim').addEventListener('click',()=>side(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape')side(false)});

/* ---------- start ---------- */
async function start(){
 try{track=JSON.parse(localStorage.getItem('ugrow_track')||'{}')||{}}catch(e){track={}}
 try{SYNC.pending=JSON.parse(localStorage.getItem('ugrow_pending')||'{}')||{}}catch(e){}
 Object.keys(track).forEach(w=>norm(track[w]));
 $('btx').innerHTML=bestTimes();tick();setInterval(tick,1000);
 let d;try{const r=await fetch('/leads.json');if(!r.ok)throw 0;d=await r.json()}catch(e){$('list').innerHTML='<li class="empty">Could not load the lead list. Check your internet and reload the page.</li>';return}
 leads=d;[...new Set(d.map(l=>l.c))].forEach(c=>{const o=document.createElement('option');o.value=o.textContent=c;$('country').appendChild(o)});$('gap').value=String(GAP);$('me').value=ME;applyMe();$('tab-re').textContent='Real estate ('+d.filter(l=>l.g==='re').length+')';$('tab-os').textContent='Other services ('+d.filter(l=>l.g==='os').length+')';
 setTab('re');setPage('out');connect()}
async function connect(){
 try{const r=await fetch('/api/state?since=0',{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();
  const remote={};Object.keys(j.recs||{}).forEach(k=>{if(j.recs[k])remote[k]=norm(j.recs[k])});
  /* keep this device's unsaved changes, take everything else from the server */
  Object.keys(SYNC.pending).forEach(k=>{if(track[k])remote[k]=track[k];else delete remote[k]});
  track=remote;SYNC.ver=j.ver;SYNC.started=true;setOnline(true,j.now);cacheLocal();
  setInterval(poll,4000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()});window.addEventListener('online',()=>{poll();flush()});
  if(Object.keys(SYNC.pending).length)flush();softRender()}
 catch(e){SYNC.started=false;liveStatus();setTimeout(connect,10000)}}
window.addEventListener('pagehide',()=>cacheNow());
window.addEventListener('beforeunload',e=>{cacheNow();if(SYNC.started&&(Object.keys(SYNC.pending).length||Object.keys(SYNC.inflight).length)){flush();e.preventDefault();e.returnValue=''}});
start();

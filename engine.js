/* Motor da escala: calcula a escala a partir do config.json. Sem nomes. */
(function(){
const P=['P1','P2','P3','P4','P5','P6','P7','P8','P9','P10'],MAN=['P1','P2','P3','P4','P5'];
const PARES=[['P1','P6'],['P2','P7'],['P3','P8'],['P4','P9'],['P5','P10']];
const ORD=['P1','P6','P2','P7','P3','P8','P4','P9','P5','P10'],POOL=[2,3,4,1,0],DIAS=['seg','ter','qua','qui','sex'];
const GRADE={P1:['09:20','10:20','13:00'],P2:['09:00','10:40','12:30'],P3:['09:10','11:00','12:50'],P4:['10:10','11:20','12:40'],P5:['10:00','12:00','13:10'],P6:['13:20','14:20','16:10'],P7:['13:30','14:40','16:20'],P8:['13:50','15:00','16:40'],P9:['14:10','15:20','16:30'],P10:['14:00','15:40','16:50']};
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const parse=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
const add=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const mon=d=>add(d,-((d.getDay()+6)%7));
const okD=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(parse(v));
const nP=v=>String(v).toUpperCase().trim(),okP=v=>P.includes(nP(v));
const okO=v=>/^OP\d{2}$/.test(nP(v));
function montar(cfg){
  if(!cfg||typeof cfg!=='object')throw new Error('config');
  const inicio=okD(cfg.inicio)?cfg.inicio:'2026-12-21',fim=okD(cfg.fim)?cfg.fim:iso(add(parse(inicio),190));
  const ops=[...new Set((cfg.operadores||[]).filter(okO).map(nP))];
  const pos0={};Object.entries(cfg.posicaoInicial||{}).forEach(([p,o])=>{if(okP(p)&&okO(o)&&ops.includes(nP(o)))pos0[nP(p)]=nP(o)});
  const rv=cfg.revezamento||{},tipo=['semanal','quinzenal','mensal'].includes(rv.tipo)?rv.tipo:'nenhum',desde=okD(rv.aPartirDe)?rv.aPartirDe:inicio;
  const nTrocas=d=>{if(tipo==='nenhum'||iso(d)<desde)return 0;const a=parse(desde);
    if(tipo==='mensal')return(d.getFullYear()-a.getFullYear())*12+d.getMonth()-a.getMonth();
    const w=Math.round((mon(d)-mon(a))/6048e5);return tipo==='semanal'?w:Math.floor(w/2)};
  const cachePos={};
  /* Trocas pontuais de um dia: {"AAAA-MM-DD":[["OP05","OP01"]]} — as duas pessoas trocam de posição só nesse dia */
  const TD={};Object.entries(cfg.trocasDia||{}).forEach(([k,v])=>{if(okD(k)&&Array.isArray(v))TD[k]=v.filter(x=>Array.isArray(x)&&x.length===2&&x.every(okO)).map(x=>x.map(nP))});
  const posDe=d=>{const k=iso(d);if(cachePos[k])return cachePos[k];const m={...pos0};
    if(nTrocas(d)%2===1)PARES.forEach(([a,b])=>{const t=m[a];m[a]=m[b];m[b]=t});
    (TD[k]||[]).forEach(([a,b])=>{const pa=P.find(p=>m[p]===a),pb=P.find(p=>m[p]===b);if(pa&&pb){m[pa]=b;m[pb]=a}});
    Object.keys(m).forEach(p=>{if(!m[p])delete m[p]});return cachePos[k]=m};
  const posOp=(o,d)=>{const m=posDe(d);return P.find(p=>m[p]===o)||null};
  const posOpBase=(o,d)=>{const m={...pos0};if(nTrocas(d)%2===1)PARES.forEach(([a,b])=>{const t=m[a];m[a]=m[b];m[b]=t});return P.find(p=>m[p]===o)||null};
  const temTroca=(o,d)=>(TD[iso(d)]||[]).some(x=>x.includes(o));
  const ff={};Object.entries(cfg.folgaFixa||{}).forEach(([o,d])=>{const i=DIAS.indexOf(String(d).toLowerCase().slice(0,3));if(okO(o)&&i>=0)ff[nP(o)]=i});
  const sup=new Set((cfg.suporte||[]).filter(okO).map(nP));
  const NJ=(cfg.naoJuntos||[]).filter(a=>Array.isArray(a)&&a.length===2&&a.every(okO)).map(a=>a.map(nP));
  const parc=o=>NJ.filter(a=>a.includes(o)).map(a=>a[0]===o?a[1]:a[0]);
  const fer=(cfg.ferias||[]).filter(f=>f&&okO(f.op)&&okD(f.inicio)&&+f.dias>0&&+f.dias<=60).map(f=>({op:nP(f.op),inicio:f.inicio,dias:+f.dias}));
  const sabOv={};Object.entries(cfg.sabados||{}).forEach(([k,v])=>{if(okD(k)&&Array.isArray(v))sabOv[k]=v.filter(okO).map(nP).slice(0,3)});
  const FER=(cfg.feriados||[]).filter(okD),SEMSAB=(cfg.semExpedienteSabado||[]).filter(okD);
  const VES={};Object.entries(cfg.vesperas||{}).forEach(([k,v])=>{if(okD(k)&&Array.isArray(v))VES[k]=v.filter(okO).map(nP)});
  const fimFer=f=>iso(add(parse(f.inicio),f.dias-1));
  const emFer=(o,k)=>fer.some(f=>f.op===o&&k>=f.inicio&&k<=fimFer(f));
  const ativos=ops.filter(o=>Object.values(pos0).includes(o));
  const ordem=o=>{const p=P.find(x=>pos0[x]===o);return p?ORD.indexOf(p):99};
  const sats=[];let d0=parse(inicio);while(d0.getDay()!==6)d0=add(d0,1);
  for(let d=d0;d<=parse(fim);d=add(d,7)){const k=iso(d);if(!SEMSAB.includes(k)&&!FER.includes(k))sats.push(k)}
  const cnt={},last={},map={},fd={};
  const diasFolga=(team,sat)=>{const m=add(parse(sat),-5),o={},us=new Set(),ok=i=>!FER.includes(iso(add(m,i))),ok2=(x,i)=>ok(i)&&!parc(x).some(q=>emFer(q,iso(add(m,i))));
    team.forEach(x=>{const f=ff[x];if(f!==undefined&&!us.has(f)){let i=f;while(i>0&&!ok(i))i--;o[x]=i;us.add(f);us.add(i)}});
    team.forEach(x=>{if(o[x]!==undefined)return;for(const i of POOL)if(!us.has(i)&&ok2(x,i)){o[x]=i;us.add(i);return}for(const i of POOL)if(!us.has(i)&&ok(i)){o[x]=i;us.add(i);return}o[x]=2});return o};
  for(const k of sats){let team=[];
    if(sabOv[k]&&sabOv[k].length)team=sabOv[k];else{
      const cand=ativos.filter(o=>!emFer(o,k)).sort((a,b)=>(cnt[a]||0)-(cnt[b]||0)||(last[a]||'').localeCompare(last[b]||'')||ordem(a)-ordem(b));
      let s=0;const us=new Set();for(const o of cand){if(team.length===3)break;const su=sup.has(o);if(su&&s>=1)continue;const f=ff[o];if(f!==undefined&&us.has(f))continue;if(su)s++;if(f!==undefined)us.add(f);team.push(o)}}
    team.forEach(o=>{cnt[o]=(cnt[o]||0)+1;last[o]=k});map[k]=team;fd[k]=diasFolga(team,k)}
  const code=(o,d)=>{if(!o)return null;const k=iso(d);if(k<inicio||k>fim)return null;const wd=(d.getDay()+6)%7,sat=iso(add(mon(d),5)),team=map[sat]||[];
    let c;if(wd===6)c='D';else if(FER.includes(k))c='FER';else if(VES[k])c=VES[k].includes(o)?'V':'F';
    else if(wd===5)c=team.includes(o)?'S':(SEMSAB.includes(k)?'R':'F');
    else if(team.includes(o)&&(fd[sat]||{})[o]===wd)c='F';else{const p=posOp(o,d);if(!p)return null;c=MAN.includes(p)?'M':'T'}
    if(!['D','FER','R'].includes(c)&&emFer(o,k))c='FE';return c};
  const retorno=f=>{let x=add(parse(f.inicio),f.dias);while(x.getDay()===0||FER.includes(iso(x)))x=add(x,1);return x};
  const aus=c=>c==='F'||c==='FE',conflitos=[];
  for(let d=parse(inicio);d<=parse(fim);d=add(d,1)){const wd=d.getDay();if(wd===0||wd===6||FER.includes(iso(d)))continue;
    NJ.forEach(([a,b])=>{if(aus(code(a,d))&&aus(code(b,d)))conflitos.push({d:iso(d),a,b})});
    [MAN,P.slice(5)].forEach((g,i)=>{const m=posDe(d);const q=g.filter(p=>['M','T'].includes(code(m[p],d))).length;if(g.some(p=>m[p])&&q<4&&!VES[iso(d)])conflitos.push({d:iso(d),turno:i?'tarde':'manhã',q})})}
  return{P,MAN,GRADE,DIAS,inicio,fim,ops,ativos,tipo,desde,posDe,posOp,code,fer,retorno,conflitos,sabados:map,folgaSab:fd,trocasDia:TD,posOpBase,temTroca}}
window.Escala={montar,P,MAN,GRADE,DIAS,PARES,iso,parse,add,mon,okD};
})();
/* Botões de navegação da coordenação */
(function(){
  const run=()=>{const host=document.querySelector('.brand');if(!host||document.getElementById('navCoord'))return;
    const pag=(location.pathname.split('/').pop()||'index.html');
    let coord=false;try{coord=Object.keys(JSON.parse(localStorage.getItem('escala_nomes')||'{}')).length>0||!!localStorage.getItem('escala_token')}catch(e){}
    if(pag==='index.html'&&!coord)return;
    const links=[['./','Ver site','index.html'],['editar.html','Editar escala','editar.html'],['guia.html','Guia','guia.html']];
    const nav=document.createElement('nav');nav.id='navCoord';nav.setAttribute('aria-label','Coordenação');
    nav.style.cssText='display:flex;gap:8px;flex-wrap:wrap;margin-left:auto';
    links.forEach(([h,t,p])=>{const a=document.createElement('a');a.href=h;a.textContent=t;const at=p===pag;
      a.style.cssText='text-decoration:none;font-weight:700;font-size:14px;padding:8px 14px;border-radius:8px;border:1px solid #6e3df7;'+(at?'background:#6e3df7;color:#fff':'color:#6e3df7');if(at)a.setAttribute('aria-current','page');nav.appendChild(a)});
    host.style.width='100%';host.appendChild(nav)};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();
/* Link discreto para a coordenação no rodapé */
(function(){const run=()=>{const f=document.getElementById('rodape');if(!f||document.getElementById('lnkCoord'))return;
  const a=document.createElement('a');a.id='lnkCoord';a.href='editar.html';a.textContent='Área da coordenação';a.style.cssText='margin-left:8px;color:inherit';
  const g=document.createElement('a');g.href='guia.html';g.textContent='Guia';g.style.cssText='margin-left:8px;color:inherit';
  const sp=document.createElement('div');sp.style.marginTop='6px';sp.append(a,' ·',g);f.appendChild(sp)};
  const obs=new MutationObserver(()=>{if(document.getElementById('rodape')?.textContent){run()}});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{run();obs.observe(document.body,{childList:true,subtree:true})});else{run();obs.observe(document.body,{childList:true,subtree:true})}})();
/* Nomes protegidos por senha (nomes.enc.json: AES-GCM, chave PBKDF2-SHA256) */
(function(){
  const temNomes=()=>{try{return Object.keys(JSON.parse(localStorage.getItem('escala_nomes')||'{}')).length>0}catch(e){return false}};
  const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  async function abrir(senha){
    const r=await fetch('nomes.enc.json?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error('arquivo');
    const e=await r.json(),base=await crypto.subtle.importKey('raw',new TextEncoder().encode(senha),'PBKDF2',false,['deriveKey']);
    const k=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:b64(e.salt),iterations:e.it},base,{name:'AES-GCM',length:256},false,['decrypt']);
    const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(e.iv)},k,b64(e.ct));return JSON.parse(new TextDecoder().decode(pt))}
  function caixa(){const d=document.createElement('div');d.id='caixaSenha';
    d.style.cssText='margin:12px 0;padding:14px;border:2px solid #6e3df7;border-radius:12px;background:#f4f0ff;color:#1d1640;font-size:15px';
    d.innerHTML='<b>Ver os nomes da equipe</b><div style="margin:6px 0 10px">Digite a senha da equipe. Só precisa fazer isso uma vez neste computador.</div>'+
      '<form style="display:flex;gap:8px;flex-wrap:wrap"><input type="password" autocomplete="current-password" placeholder="Senha da equipe" style="flex:1;min-width:180px;padding:10px;font-size:16px;border:1px solid #b9a8f5;border-radius:8px">'+
      '<button type="submit" style="padding:10px 18px;font-size:16px;font-weight:700;border:0;border-radius:8px;background:#6e3df7;color:#fff;cursor:pointer">Entrar</button></form><div class="sMsg" style="margin-top:8px;font-weight:600"></div>';
    const f=d.querySelector('form'),i=d.querySelector('input'),m=d.querySelector('.sMsg');
    f.onsubmit=async ev=>{ev.preventDefault();if(!i.value.trim()){m.textContent='Digite a senha.';m.style.color='#c0392b';return}
      m.textContent='Conferindo...';m.style.color='#1d1640';
      try{const n=await abrir(i.value.trim());localStorage.setItem('escala_nomes',JSON.stringify(n));localStorage.setItem('escala_senha',JSON.stringify(i.value.trim()));localStorage.setItem('escala_nomes_pub',JSON.stringify(JSON.stringify(n)));m.textContent='Pronto! Carregando os nomes...';m.style.color='#1e8e3e';setTimeout(()=>location.reload(),600)}
      catch(e){m.textContent=e.message==='arquivo'?'Não encontrei a lista protegida no site. Avise o Douglas.':'Senha incorreta. Confira e tente de novo.';m.style.color='#c0392b'}};
    return d}
  window.EscalaSenha={temNomes,caixa};
  const atualizar=async()=>{let s='';try{s=JSON.parse(localStorage.getItem('escala_senha')||'""')}catch(x){}if(!s)return;
    try{let pub='';try{pub=JSON.parse(localStorage.getItem('escala_nomes_pub')||'""')}catch(x){}if(pub&&pub!==localStorage.getItem('escala_nomes'))return;const n=await abrir(s),j=JSON.stringify(n);if(j!==localStorage.getItem('escala_nomes')){localStorage.setItem('escala_nomes',j);localStorage.setItem('escala_nomes_pub',JSON.stringify(j));if(!sessionStorage.getItem('nomesRec')){sessionStorage.setItem('nomesRec','1');location.reload()}}}catch(x){}};
  const run=()=>{if(temNomes()){atualizar();return}
    const host=document.getElementById('senhaHost');if(host){host.appendChild(caixa());return}
    const pag=(location.pathname.split('/').pop()||'index.html');if(pag!=='index.html'||document.getElementById('lnkSenha'))return;
    const add=()=>{const f=document.getElementById('rodape');if(!f||!f.textContent||document.getElementById('lnkSenha'))return;
      const a=document.createElement('a');a.id='lnkSenha';a.href='#';a.textContent='Ver com nomes (coordenação)';a.style.cssText='display:inline-block;margin-top:6px;color:inherit;font-weight:700';
      a.onclick=ev=>{ev.preventDefault();if(document.getElementById('caixaSenha'))return;const c=caixa(),mn=document.querySelector('main')||document.body;mn.prepend(c);c.scrollIntoView({behavior:'smooth'});c.querySelector('input').focus()};
      const dv=document.createElement('div');dv.appendChild(a);f.appendChild(dv)};
    add();new MutationObserver(add).observe(document.body,{childList:true,subtree:true})};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',run);else run();
})();

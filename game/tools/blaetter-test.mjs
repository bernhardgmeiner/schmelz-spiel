// Zwei große Proben für den Leser der Werkstatt: übliche Überschriften × Aufgabenformen × Schlüsselschreibweisen,
// dazu Blätter mit ein bis drei Übungen. Die richtigen Lösungen sind bekannt. Eine falsche ohne Hinweis ist ein Fehler.
// Aufruf: node tools/blaetter-test.mjs   (SEED=7 ANZ=20000 für andere Mischungen)
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { build } from 'esbuild'; import { pathToFileURL } from 'node:url';
const speicher=new Map([['schmelz:sprache','de']]); const alles=new Proxy(function(){}, {get:(_,k)=>k===Symbol.toPrimitive?()=>0:k===Symbol.iterator?function*(){}:alles,apply:()=>alles,construct:()=>alles,set:()=>true});
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>speicher.get(k)??null,setItem(){}}}); Object.assign(globalThis,{document:alles,addEventListener(){},location:{search:'',hash:'',href:'http://x/'},matchMedia:()=>({matches:false})});
const ZIEL = join(mkdtempSync(join(tmpdir(), 'blaetter-')), 'lesen.mjs');
await build({entryPoints:[process.cwd()+'/src/aufgaben/lesen.ts'],bundle:true,platform:'node',format:'esm',outfile:ZIEL,logLevel:'error',define:{'import.meta.env':'{"BASE_URL":"./"}'}});
const {liesMaterial}=await import(pathToFileURL(ZIEL));
const wfK = ['Richtig oder falsch?','Richtig oder falsch? Kreuze an.','Kreuze an: richtig oder falsch.','Kreuze an, ob die Aussagen richtig oder falsch sind.','Entscheide, ob die Aussagen richtig (R) oder falsch (F) sind.','Sind die Aussagen richtig (R) oder falsch (F)?','Richtig (R) oder falsch (F)?','R/F','Stimmt das? Schreib R für richtig und F für falsch.','Wahr oder falsch?','Richtig / Falsch','1. Richtig oder falsch?','Aufgabe 1: Richtig oder falsch?','Aufgabe 1 – Richtig oder falsch? (4 Punkte)','A) Richtig oder falsch?','Teil A: Richtig oder falsch?','Übung 1: Kreuze an, was stimmt.','True or false?','True or False','True/False','T/F','Are the statements true (T) or false (F)?','Write T (true) or F (false).','Tick true or false.','Decide whether the statements are true or false.','Exercise 1: True or false?','Read the text and decide if the sentences are true or false.','Read the text. Are the sentences true (T) or false (F)?','Circle T or F.','Say whether these statements are true or false. Correct the false ones.','Alpen: richtig oder falsch?'];
const S = [['Wien liegt an der Donau.',1],['Graz liegt am Inn.',0],['Linz ist eine Stadt.',1],['Der Rhein fließt durch Wien.',0]];
const wfF = { nr:(s,i)=>`${i+1}. ${s}`, klammer:(s,i)=>`${i+1}) ${s}`, bst:(s,i)=>`${'abcd'[i]}) ${s}`, strich:(s,i)=>`${i+1}. ${s} ___`, strichvor:(s,i)=>`___ ${i+1}. ${s}`, tf:(s,i)=>`${i+1}. ${s} T / F`, rf:(s,i)=>`${i+1}. ${s} (R/F)`, kl:(s,i)=>`${i+1}. ${s} (   )`, nackt:(s)=>s, punkt:(s)=>`• ${s}`, tab:(s,i)=>`${i+1}\t${s}`, kasten:(s,i)=>`${i+1}. ${s} ☐ richtig ☐ falsch`, kastenx:(s,i)=>`${i+1}. ${s} ${S[i][1]?'☒':'☐'} richtig ${S[i][1]?'☐':'☒'} falsch`, kastennackt:(s,i)=>`${s} ${S[i][1]?'☒':'☐'} T ${S[i][1]?'☐':'☒'} F`, stern:(s,i)=>`${i+1}. ${s} (${S[i][1]?'richtig':'falsch'})`, dopp:(s,i)=>`${i+1}. ${s} – ${S[i][1]?'true':'false'}`, dt:(s,i)=>`${i+1}. ${s} ${S[i][1]?'T':'F'}`, dr:(s,i)=>`${i+1}. ${s} (${S[i][1]?'R':'F'})` };
const selbst = new Set(['kastenx','kastennackt','stern','dopp','dt','dr']);
const wfS = { a:(i,w)=>`${i+1} ${w?'T':'F'}`, b:(i,w)=>`${i+1}. ${w?'richtig':'falsch'}`, c:(i,w)=>`${i+1}${w?'R':'F'}`, d:(i,w)=>`${i+1}: ${w?'true':'false'}`, e:(i,w)=>`${i+1}) ${w?'R':'F'}` };
const kopfS = ['\nLösungen: ','\nKey: ','\nAnswers\n','\nLösung:\n'];
const stumm=new Map(), lautM=new Map(); let n=0, gut=0, still=new Map(), laut=0, leer=0;
const pruef=(name,text,soll)=>{ n++; const g=liesMaterial(text); const falsch=[]; let vertan=0;
  g.zeilen.forEach((z,i)=>{ const f=z.frage.replace(/\s+/g,' '); const t=soll.filter(([s])=>f.includes(s)); const l=(z.typ==='zuordnen'||z.typ==='reihenfolge')?z.antworten:z.richtig; if(!l) return; if(g.unsicher.has(i)) {vertan++; return;} if(t.length!==1||!t[0][1](z)) falsch.push(`${z.typ}|${f.slice(0,90)}|${l.slice(0,50)}`); });
  if(falsch.length) still.set(name,[text,falsch]); else { const da=soll.filter(([s])=>g.zeilen.some(z=>z.frage.replace(/\s+/g,' ').includes(s)&&((z.typ==='zuordnen'||z.typ==='reihenfolge')?z.antworten:z.richtig))).length; if(da===soll.length&&g.zeilen.length===soll.length&&!vertan) gut++; else if (g.hinweise.length||vertan) { laut++;  } else { leer++; stumm.set(name,[text,[g.zeilen.map(z=>`${z.typ}|${z.frage.slice(0,60).replace(/\n/g,'⏎')}|${(z.richtig||z.antworten).slice(0,40)}`).join(' ## ')||'nichts']]); } } };
const soll=S.map(([s,w])=>[s.replace(/\.$/,''),(z)=>z.typ==='wahr_falsch'&&z.richtig===(w?'wahr':'falsch')]);
for(const k of wfK) for(const [fn,f] of Object.entries(wfF)) for (const lz of ['\n','\n\n']) { const kopf=k+lz+S.map(([s],i)=>f(s,i)).join('\n'); if(selbst.has(fn)) pruef(`WF ${k} | ${fn} | ${lz.length}`,kopf,soll); else if(!['nackt','punkt','bst'].includes(fn)) for(const [sn,s] of Object.entries(wfS)) for(const ks of kopfS) pruef(`WF ${k} | ${fn} | ${lz.length} | ${sn} | ${ks.trim()}`,kopf+'\n'+ks+S.map(([,w],i)=>s(i,w)).join(', '),soll); else pruef(`WF ${k} | ${fn} | ${lz.length}`,kopf,soll); }
const lK=['Fill in the gaps.','Complete the sentences.','Complete the sentences with the correct form of the verb.','Put the verbs in brackets into the past simple.','Exercise 2: Past tense','Ergänze die Lücken.','Setze die richtige Form ein.','Fill in: a, an or the.','B) Fill in the correct word.','2. Fill in the correct word.','Past simple','Past simple: fill in.','Exercise 1 Complete.','Fill in the words from the box: went, saw, ate','Use the words in the box.\nwent – saw – ate'];
const L=[['She ___ home yesterday.','went'],['They ___ a film.','saw'],['We ___ pizza.','ate']];
const lF={u:(s)=>s,p:(s)=>s.replace('___','………'),q:(s)=>s.replace('___','(...)'),k:(s,i)=>s.replace('___','________ ('+['go','see','eat'][i]+')'),b:(s)=>s.replace('___','[ ]'),d:(s)=>s.replace('___','....')};
const lS={a:(i,w)=>`${i+1} ${w}`,b:(i,w)=>`${i+1}. ${w}`,c:(i,w)=>`${i+1}) ${w}`,d:(i,w)=>`${i+1}: ${w}`};
for(const k of lK) for(const [fn,f] of Object.entries(lF)) for(const nr of ['.',')',' ']) for(const [sn,s] of Object.entries(lS)) for(const ks of kopfS) for(const tr of [', ','\n','  ']) pruef(`LÜ ${k} | ${fn} | ${nr} | ${sn} | ${ks.trim()} | ${JSON.stringify(tr)}`,k+'\n'+L.map(([x],i)=>`${i+1}${nr} ${f(x,i)}`).join('\n')+'\n'+ks+L.map(([,w],i)=>s(i,w)).join(tr),L.map(([x,w])=>[x.split(' ___ ')[1].replace('.',''),(z)=>z.richtig===w]));
const mK=['','Choose the correct answer.','Kreuze die richtige Antwort an.','Multiple Choice','Exercise 1: Choose a, b or c.','Aufgabe 1\n','Quiz: Europa'];
const M=[['Was ist die Hauptstadt von Italien?',['Mailand','Rom','Turin'],1],['Which river flows through London?',['Thames','Seine','Danube'],0],['Der höchste Berg Österreichs ist',['Dachstein','Ortler','Großglockner'],2]];
const mF={a:(o)=>o.map((x,i)=>`${'abc'[i]}) ${x}`).join('\n'),A:(o)=>o.map((x,i)=>`${'ABC'[i]}. ${x}`).join('\n'),e:(o)=>'   '+o.map((x,i)=>`${'abc'[i]}) ${x}`).join('   '),k:(o)=>o.map((x,i)=>`(${'abc'[i]}) ${x}`).join('\n'),n:(o)=>o.map((x,i)=>`${'ABC'[i]} ${x}`).join('\n')};
const mS={a:(i,b)=>`${i+1}${b}`,b:(i,b)=>`${i+1}. ${b}`,c:(i,b)=>`${i+1}-${b}`,d:(i,b)=>`${i+1}${b.toUpperCase()}`,e:(i,b)=>`${i+1}) ${b})`,f:(i,b,w)=>`${i+1}. ${w}`,g:(i,b,w)=>`${i+1}${b}) ${w}`};
for(const k of mK) for(const [fn,f] of Object.entries(mF)) for(const nr of ['.',')',' ','F']) for(const lz of ['\n','\n\n']) for(const [sn,s] of Object.entries(mS)) for(const ks of kopfS) for (const tr of [', ','\n',' ']) pruef(`MC ${k} | ${fn} | ${nr} | ${lz.length} | ${sn} | ${ks.trim()} | ${JSON.stringify(tr)}`,(k?k+'\n':'')+M.map(([q,o],i)=>`${nr==='F'?`Frage ${i+1}: `:`${i+1}${nr} `}${q}\n${f(o)}`).join(lz)+'\n'+ks+M.map(([,o,r],i)=>s(i,'abc'[r],o[r])).join(tr),M.map(([q,o,r])=>[q.replace(/\?$/,''),(z)=>z.richtig===o[r]]));
console.log(n,'einzelne Übungen, ganz richtig',gut,'gemeldet',laut,'ohne Meldung unvollständig',leer,'still falsch',still.size);
let schlecht=still.size+leer; if(gut/n<.99) schlecht++;
[...still].slice(0,3).forEach(([k,[t,f]])=>console.log(k,'\n'+t,'\n=>',f));
{
let seed=+process.env.SEED||1; const z=()=>{ seed=(seed*1664525+1013904223)%4294967296; return seed/4294967296; }, w=(a)=>a[Math.floor(z()*a.length)];
const mischeR=(a)=>{ const b=[...a]; for(let i=b.length-1;i>0;i--){ const j=Math.floor(z()*(i+1)); [b[i],b[j]]=[b[j],b[i]]; } return b; };
const AUS=[['London is in England.',1],['Paris is in Spain.',0],['Oslo is the capital of Norway.',1],['Wien liegt an der Donau.',1],['Graz liegt am Inn.',0],['The Danube flows into the Baltic Sea.',0],['Der Großglockner ist ein Berg.',1]];
const GAP=[['She ___ home yesterday.','went','go'],['They ___ a film last night.','saw','see'],['We ___ pizza for lunch.','ate','eat'],['He ___ a new car in May.','bought','buy'],['I ___ a letter to my aunt.','wrote','write'],['Die Hauptstadt von Ungarn heißt ___.','Budapest','?'],['Der längste Fluss Europas ist die ___.','Wolga','?']];
const MCQ=[['What is the capital of Italy?',['Milan','Rome','Turin'],1],['Which river flows through London?',['Thames','Seine','Danube'],0],['Wie heißt der höchste Berg Österreichs?',['Dachstein','Ortler','Großglockner'],2],['Welches Land grenzt an Österreich?',['Polen','Ungarn','Belgien'],1],['She ___ to school every day.',['go','goes','going'],1]];
const PAAR=[['airport','planes land here'],['station','trains stop here'],['library','you borrow books here'],['bakery','you buy bread here'],['harbour','ships stop here']];
const ODD=[['apple – pear – carrot – banana','carrot'],['bus – car – tree – train','tree'],['Wien – Graz – Berlin – Linz','Berlin'],['sad – happy – table – angry','table']];
const TYP={
 wf:()=>({k:w(['True or false?','Richtig oder falsch?','Are the statements true (T) or false (F)?','Entscheide: richtig (R) oder falsch (F)?','True or false? Tick.']), l:(()=>{const s=w(['',' ___',' T / F',' (   )']); return mischeR(AUS).slice(0,3).map(([t,r])=>({t:t+s,such:t.replace(/\.$/,''),ok:(x)=>x.typ==='wahr_falsch'&&x.richtig===(r?'wahr':'falsch'),key:(st)=>st[0](r)}));})(), st:[w([(r)=>r?'T':'F',(r)=>r?'richtig':'falsch',(r)=>r?'true':'false',(r)=>r?'R':'F'])]}),
 gap:()=>({k:w(['Fill in the gaps.','Complete the sentences.','Past simple','Fill in the correct form of the verb.','Setze das richtige Wort ein.']), l:mischeR(GAP).slice(0,3).map(([t,r,v])=>({t:v!=='?'&&z()<.5?t.replace('___',`___ (${v})`):t,such:t.split('___').sort((a,b)=>b.length-a.length)[0].trim().replace(/\.$/,''),ok:(x)=>x.typ==='lueckentext'&&x.richtig===r,key:()=>r})), st:[]}),
 mc:()=>{ const f=w([(o)=>o.map((x,i)=>`${'abc'[i]}) ${x}`).join('\n'),(o)=>o.map((x,i)=>`${'ABC'[i]}. ${x}`).join('\n'),(o)=>'   '+o.map((x,i)=>`${'abc'[i]}) ${x}`).join('   ')]); return {k:w(['Choose the correct answer.','Kreuze die richtige Antwort an.','Multiple choice']), l:mischeR(MCQ).slice(0,3).map(([t,o,r])=>({t:`${t}\n${f(o)}`,such:t.replace(/___.*/,'').replace(/\?$/,'').trim(),ok:(x)=>x.richtig===o[r],key:()=>'abc'[r]})), st:[]}; },
 match:()=>{ const p=mischeR(PAAR).slice(0,3),r=mischeR(p); const neben=z()<.5; return {k:w(['Match the words and the definitions.','Match.','Verbinde.']), neben, l:p.map(([a],i)=>({t:neben?`${a}      ${'abc'[i]}) ${r[i][1]}`:a,such:a,paar:1,key:()=>'abc'[r.findIndex((y)=>y[0]===a)]})), nach:neben?'':r.map((y,i)=>`${'abc'[i]}) ${y[1]}`).join('\n'), p, st:[]}; },
 odd:()=>({k:w(['Find the odd one out.','Welches Wort passt nicht?']), l:mischeR(ODD).slice(0,3).map(([t,r])=>({t,such:null,opt:t.split(' – ')[0],ok:(x)=>x.richtig===r,key:()=>r})), st:[]})};
const N0=+process.env.ANZ||20000; let gut=0,laut=0; const still=[],gem=new Map(); const statistik={};
for(let q=0;q<N0;q++){
 const arten=mischeR(Object.keys(TYP)).slice(0,z()<.35?1:z()<.6?2:3), ue=arten.map((a)=>({a,...TYP[a]()}));
 const kopf=w([(i,k)=>`Exercise ${i+1}: ${k}`,(i,k)=>`Übung ${i+1}: ${k}`,(i,k)=>`${'ABC'[i]}) ${k}`,(i,k)=>`${'ABC'[i]}. ${k}`,(i,k)=>k,(i,k)=>`Exercise ${i+1}\n${k}`,(i,k)=>`Aufgabe ${i+1} – ${k}`,(i,k)=>`Teil ${'ABC'[i]}: ${k}`]); const kArt=String(kopf);
 const durch=ue.length>1&&z()<.35, nz=w(['.',')']), lz=w(['','\n']); let c=0; const titel=w(['','Unit 5 Revision\n\n','Name: ________   Klasse: ____\n\n','Arbeitsblatt: Europa\n\n']);
 const text=ue.map((u,i)=>{ if(!durch) c=0; const s=u.l.map((x)=>{ c++; x.nr=c; return `${c}${nz} ${x.t}`; }).join('\n'+lz); return `${kopf(i,u.k)}\n${s}${u.nach?'\n\n'+u.nach:''}`; }).join('\n\n');
 const ks=w([(n,v)=>`${n} ${v}`,(n,v)=>`${n}. ${v}`,(n,v)=>/^[a-c]$/.test(v)?`${n}${v}`:`${n}. ${v}`,(n,v)=>`${n}: ${v}`,(n,v)=>`${n}) ${v}`]), tr=w([', ','  ','\n','; ']);
 const eine=(u)=>u.l.map((x)=>ks(x.nr,x.key(u.st))).join(tr); const kopf2=w(['Key:','Solutions:','Lösungen:','Answer key','Lösung:']);
 const uk=/Exercise \$/.test(kArt)?w(['Exercise','Ex']):/Übung/.test(kArt)?'Übung':/Aufgabe/.test(kArt)?'Aufgabe':/Teil/.test(kArt)?'Teil':'';
 const je=w(['unten','gleich']); let key;
 let blatt;
 if(ue.length>1&&!durch&&(je==='gleich'||!uk&&!/ABC/.test(kArt))){ const teile=text.split(/\n\n(?=(?:Exercise|Übung|[ABC][).]|Aufgabe|Teil) ?)/); blatt=null; let c2; blatt=ue.map((u,i)=>{ const s=u.l.map((x)=>`${x.nr}${nz} ${x.t}`).join('\n'+lz); return `${kopf(i,u.k)}\n${s}${u.nach?'\n\n'+u.nach:''}\n\n${kopf2} ${eine(u)}`; }).join('\n\n'); key='je'; }
 else if(ue.length>1&&!durch){ blatt=`${text}\n\n${kopf2}\n${ue.map((u,i)=>`${uk?`${uk} ${uk==='Teil'?'ABC'[i]:i+1}: `:`${'ABC'[i]}) `}${eine(u)}`).join('\n')}`; key='unten je Übung'; }
 else { blatt=`${text}\n\n${kopf2} ${ue.map(eine).join(tr)}`; key=durch?'durchlaufend':'eins'; }
 blatt=titel+blatt; const g=liesMaterial(blatt); const falsch=[]; const da=new Set();
 g.zeilen.forEach((x,i)=>{ const f=(x.frage+' '+x.antworten).replace(/\s+/g,' '); const l=(x.typ==='zuordnen'||x.typ==='reihenfolge')?x.antworten:x.richtig;
  if(x.typ==='zuordnen'){ const u=ue.find((y)=>y.p); const pa=x.antworten.split('|'); const ok=u&&pa.every((s)=>{const [a,b]=s.split(' = ');return u.p.some((y)=>y[0]===a&&y[1]===(b??'').trim());}); if(ok&&pa.length===3) u.l.forEach((y)=>da.add(y)); else if(x.antworten&&!g.unsicher.has(i)&&!/=\s*(?:\||$)/.test(x.antworten)) falsch.push(`zuordnen|${x.antworten.slice(0,120)}`); return; }
  if(!l||g.unsicher.has(i)) return; const t=ue.flatMap((u)=>u.l).filter((y)=>y.such?f.includes(y.such):(x.antworten||'').startsWith(y.opt)); const treffer=t.filter((y)=>y.ok?.(x)); if(treffer.length) treffer.forEach((y)=>da.add(y)); else falsch.push(`${x.typ}|${x.frage.replace(/\n/g,'⏎').slice(0,80)}|${x.antworten.slice(0,60)}|=> ${l.slice(0,50)}`); });
 const alles=ue.reduce((s,u)=>s+u.l.length,0), sauber=g.zeilen.length===ue.reduce((s,u)=>s+(u.p?1:u.l.length),0)&&!g.unsicher.size;
 const id=`${key} | ${kArt.replace(/\(i, ?k\) ?=> ?/,'').slice(0,34)} | ${arten.sort().join('+')}`;
 if(falsch.length) still.push([(process.env.GR==='2'?`${key} | ${arten.sort().join('+')} | ${falsch[0].split('|')[0]}`:id),blatt,falsch]); else if(da.size===alles&&sauber) gut++; else { laut++;  if(!g.hinweise.length&&!g.unsicher.size) console.log('STUMM UNVOLLSTÄNDIG',JSON.stringify(blatt).slice(0,500)); }
}
console.log(N0,'gemischte Blätter, ganz richtig',gut,'gemeldet',laut,'STILL FALSCH',still.length);
schlecht+=still.length; if(gut/N0<.99) schlecht++;
still.slice(0,3).forEach(([k,t,f])=>console.log(k,'\n'+t,'\n=>',f));
}
// 3. Blätter, wie sie wirklich aussehen (blaetter.json): Was der Leser daraus macht, wurde einzeln durchgesehen und soll so bleiben.
//    NEU=1 schreibt den neuen Stand hinein. Danach die Unterschiede in git ansehen!
{
  const datei = new URL('./blaetter.json', import.meta.url), B = JSON.parse(readFileSync(datei, 'utf8'));
  const jetzt = B.map(({ text }) => { const g = liesMaterial(text); return g.zeilen.map((z, i) => [z.typ, z.frage, z.antworten, z.richtig, g.unsicher?.has?.(i) ? 1 : 0]); });
  const anders = B.flatMap((b, i) => (JSON.stringify(b.soll) === JSON.stringify(jetzt[i]) ? [] : [i]));
  if (process.env.NEU) writeFileSync(datei, `[\n${B.map((b, i) => JSON.stringify({ text: b.text, soll: jetzt[i] })).join(',\n')}\n]\n`);
  else schlecht += anders.length;
  console.log(B.length, 'durchgesehene Blätter, anders gelesen', anders.length);
  anders.slice(0, 3).forEach((i) => console.log(B[i].text, '\n=> soll', JSON.stringify(B[i].soll), '\n=> ist ', JSON.stringify(jetzt[i])));
  // 4. Zeilen aller Blätter durcheinander: darf nie abstürzen und nie lang dauern
  const zeilen = B.flatMap((b) => b.text.split('\n')); let s = 7, kaputt = 0, lang = 0; const r = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
  for (let i = 0; i < 20000; i++) {
    const t = Array.from({ length: 1 + r(14) }, () => { const x = zeilen[r(zeilen.length)], w = r(12); return w === 0 ? x.repeat(20) : w === 1 ? x.slice(r(x.length + 1)) : x; }).join('\n'), ab = performance.now();
    try { const g = liesMaterial(t); g.rest(() => true); g.rest(() => false); } catch (e) { if (!kaputt++) console.log(e.stack.split('\n').slice(0, 2).join(' '), JSON.stringify(t).slice(0, 400)); }
    if (performance.now() - ab > 500) lang++;
  }
  console.log(20000, 'Zufallsmischungen, Abstürze', kaputt, 'zu langsam', lang); schlecht += kaputt + lang;
}
console.log(schlecht?'NEIN':'Alles gut'); process.exit(schlecht?1:0);

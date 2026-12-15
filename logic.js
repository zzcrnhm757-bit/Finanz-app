/* Rechenlogik der Haushalts-App ohne Bildschirm-Bezug.
 * Wird im Browser vor dem Hauptskript geladen (globale Funktionen) und in tests/ mit Node geprüft. */
"use strict";

/* ---------- Formatierung & HTML ---------- */
// Texte aus Splitwise, Kontoauszug & Co. vor dem Einsetzen in HTML entschärfen
const esc=v=>v==null?"":String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const eur=(v,d=0)=>v==null||isNaN(v)?"–":v.toLocaleString("de-DE",{style:"currency",currency:"EUR",minimumFractionDigits:d,maximumFractionDigits:d});
const num=(v,d=1)=>v==null||isNaN(v)?"–":v.toLocaleString("de-DE",{minimumFractionDigits:d,maximumFractionDigits:d});
const ym=d=>d.slice(0,7);
const monthName=k=>{const [y,m]=k.split("-");return new Date(+y,+m-1,1).toLocaleDateString("de-DE",{month:"long",year:"numeric"})};
const monthShort=k=>{const [y,m]=k.split("-");return new Date(+y,+m-1,1).toLocaleDateString("de-DE",{month:"short",year:"2-digit"})};

/* ---------- Monate & Zeiträume ---------- */
const mEnd=m=>{const [y,mo]=m.split("-").map(Number);return `${m}-${String(new Date(y,mo,0).getDate()).padStart(2,"0")}`};
function monthsBetween(a,b){const out=[];let [y,m]=a.split("-").map(Number);while(`${y}-${String(m).padStart(2,"0")}`<=b){out.push(`${y}-${String(m).padStart(2,"0")}`);m++;if(m>12){m=1;y++}}return out}
function last12(m){const out=[];let [y,mo]=m.split("-").map(Number);for(let i=11;i>=0;i--){let yy=y,mm=mo-i;while(mm<1){mm+=12;yy--}out.push(`${yy}-${String(mm).padStart(2,"0")}`)}return out}
function addM(m,n){let [y,mo]=m.split("-").map(Number);mo+=n;while(mo>12){mo-=12;y++}while(mo<1){mo+=12;y--}return `${y}-${String(mo).padStart(2,"0")}`}

/* ---------- Fixkosten-Perioden ---------- */
function perioden(p){return p.perioden||[{ab:"1900-01-01",bis:null,andre:p.andre,claudi:p.claudi,gesamt:p.gesamt}]}
function periodeIn(p,m){return perioden(p).find(x=>x.ab<=mEnd(m)&&(!x.bis||x.bis>=m+"-01"))}

/* ---------- Eingaben ---------- */
const numIn=v=>{v=String(v||"").trim().replace(/\s|€/g,"");if(!v)return null;v=v.includes(",")?v.replace(/\./g,"").replace(",","."):v;const n=Number(v);return isNaN(n)?NaN:Math.round(n*100)/100};

/* ---------- Ladeanbieter ---------- */
// Ladeanbieter: bekannte mit fester Farbe, neue (z. B. Arbeitsplatz-Dienstleister ab 12/2026) kommen automatisch aus den Daten dazu
const PROV_FARBE={"IONITY":"--s1","L-Strom.drive":"--s2","E.ON Drive":"--s3","BMW Charging":"--s4","Sonstige":"--s5"},PROV_NEU=["--s7","--s8","--s6","--s3","--s2"];
function provs(rows){const bek=Object.keys(PROV_FARBE).filter(p=>p!=="Sonstige");const da=new Set(rows.map(x=>x.anbieter||"Sonstige"));
  const neu=[...da].filter(p=>!(p in PROV_FARBE)).sort((a,b)=>a.localeCompare(b,"de"));
  return [...bek.filter(p=>da.has(p)),...neu,...(da.has("Sonstige")?["Sonstige"]:[])]}
const provFarbe=(p,liste)=>PROV_FARBE[p]||PROV_NEU[liste.filter(x=>!(x in PROV_FARBE)).indexOf(p)%PROV_NEU.length];

/* ---------- Fixkosten ändern (Korrektur / Änderung ab Datum / Wegfall) ---------- */
function applyEdit(data,op){ // wendet die Änderung auf eine frische Kopie der Datei an
  data.version=2;data.posten=data.posten||[];data.aenderungen=data.aenderungen||[];
  const dm1=d=>{const x=new Date(d+"T12:00:00");x.setDate(x.getDate()-1);return x.toISOString().slice(0,10)};
  const fmt=v=>eur(v,2),dd=d=>new Date(d).toLocaleDateString("de-DE");let text;
  if(op.art==="neu"){let id=(op.kategorie+"-"+op.posten).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
    while(data.posten.some(p=>p.id===id))id+="-2";
    data.posten.push({id,kategorie:op.kategorie,posten:op.posten,anbieter:op.anbieter||null,wer_zahlt:op.wer,gemeinsam:op.andre>0&&op.claudi>0,
      rhythmus:op.rhythmus,faellig:op.faellig,
      perioden:[{ab:op.datum,bis:null,andre:op.andre,claudi:op.claudi,mutti:op.mutti,gesamt:op.gesamt,...(op.jahr?{jahr:op.jahr}:{})}]});
    text=`Neuer Posten „${op.posten}“ (${op.kategorie}) ab ${dd(op.datum)}: ${fmt(op.gesamt)}/Monat`+(op.jahr?` (Jahresbeitrag ${fmt(op.jahr.gesamt)})`:"");op.id=id}
  else{const p=data.posten.find(x=>x.id===op.id);if(!p)throw new Error("Posten nicht mehr vorhanden – bitte neu laden.");
    if(!p.perioden)p.perioden=perioden(p);const cur=p.perioden.at(-1);
    if(op.art==="korrektur"){const alt=`${fmt(cur.gesamt)}`;Object.assign(cur,{andre:op.andre,claudi:op.claudi,mutti:op.mutti,gesamt:op.gesamt});if(op.jahr)cur.jahr=op.jahr;else delete cur.jahr;if(op.datum)cur.ab=op.datum;
      Object.assign(p,{posten:op.posten,kategorie:op.kategorie,anbieter:op.anbieter||null,wer_zahlt:op.wer,rhythmus:op.rhythmus,faellig:op.faellig});
      text=`Korrektur „${p.posten}“: ${alt} → ${fmt(op.gesamt)}/Monat`+(op.jahr?` (Jahresbeitrag ${fmt(op.jahr.gesamt)}, ${op.rhythmus})`:"")+` (Fehleintrag, rückwirkend)`}
    else if(op.art==="aenderung"){if(op.datum<=cur.ab)throw new Error("Das Datum muss nach dem Beginn des bisherigen Betrags liegen – sonst „Fehleintrag korrigieren“ wählen.");
      const alt=cur.gesamt;cur.bis=dm1(op.datum);p.perioden.push({ab:op.datum,bis:null,andre:op.andre,claudi:op.claudi,mutti:op.mutti,gesamt:op.gesamt,...(op.jahr?{jahr:op.jahr}:{})});
      Object.assign(p,{posten:op.posten,kategorie:op.kategorie,anbieter:op.anbieter||null,wer_zahlt:op.wer,rhythmus:op.rhythmus,faellig:op.faellig});
      text=`Änderung „${p.posten}“ ab ${dd(op.datum)}: ${fmt(alt)} → ${fmt(op.gesamt)}/Monat (${op.gesamt>=alt?"+":"−"}${fmt(Math.abs(op.gesamt-alt))})`+(op.jahr?` · Jahresbeitrag ${fmt(op.jahr.gesamt)}`:"")}
    else{if(op.datum<cur.ab)throw new Error("Das Enddatum liegt vor dem Beginn des Postens.");cur.bis=op.datum;
      text=`Wegfall „${p.posten}“ zum ${dd(op.datum)} (bisher ${fmt(cur.gesamt)}/Monat)`}}
  if(op.notiz)text+=` – ${op.notiz}`;
  data.aenderungen.push({zeit:new Date().toISOString().slice(0,16),art:op.art,posten_id:op.id,von:"Andre",beschreibung:text});
  data.stand=new Date().toISOString().slice(0,16);return text}

/* ---------- Auswertungen ---------- */
// Ausreißer: Bereiche, in denen der Monat deutlich über dem Schnitt der Vergleichsmonate liegt
function ausreisser(jetzt,verlauf,namen,{faktor=1.5,min=30}={}){
  if(!verlauf.length)return [];
  return namen.map(([k,n])=>{const avg=verlauf.reduce((s,r)=>s+(r[k]||0),0)/verlauf.length,v=jetzt[k]||0;return {k,n,wert:v,schnitt:avg,mehr:v-avg}})
    .filter(x=>x.mehr>=min&&x.wert>x.schnitt*faktor).sort((a,b)=>b.mehr-a.mehr)}
// Jahresprognose: bisherige Monate (ist) + geplante restliche Monate (plan), jeweils als Summen
const jahresPrognose=(ist,plan)=>ist.reduce((s,v)=>s+v,0)+plan.reduce((s,v)=>s+v,0);
// Sparquote in Prozent; null, wenn keine Einnahmen bekannt
const sparquote=(ein,aus)=>ein>0?(ein-aus)/ein*100:null;

if(typeof module!=="undefined")module.exports={esc,eur,num,ym,monthName,monthShort,mEnd,monthsBetween,last12,addM,perioden,periodeIn,numIn,PROV_FARBE,PROV_NEU,provs,provFarbe,applyEdit,ausreisser,jahresPrognose,sparquote};

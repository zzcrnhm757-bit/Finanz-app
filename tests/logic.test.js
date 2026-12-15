// Tests für logic.js – ausführen mit: node --test
const test=require("node:test");const assert=require("node:assert/strict");
const L=require("../logic.js");

test("esc entschärft HTML, lässt normale Texte lesbar",()=>{
  assert.equal(L.esc('<b onclick="x">&\'</b>'),"&lt;b onclick=&quot;x&quot;&gt;&amp;&#39;&lt;/b&gt;");
  assert.equal(L.esc(null),"");assert.equal(L.esc(undefined),"");assert.equal(L.esc(12.5),"12.5");
  assert.equal(L.esc("Hochzeit <3"),"Hochzeit &lt;3");
});

test("numIn liest deutsche und englische Schreibweisen",()=>{
  assert.equal(L.numIn("12,99"),12.99);assert.equal(L.numIn("1.234,56 €"),1234.56);
  assert.equal(L.numIn("12.5"),12.5);assert.equal(L.numIn(""),null);assert.ok(Number.isNaN(L.numIn("abc")));
});

test("Monatsfunktionen",()=>{
  assert.equal(L.mEnd("2026-02"),"2026-02-28");assert.equal(L.mEnd("2028-02"),"2028-02-29");
  assert.deepEqual(L.monthsBetween("2026-11","2027-02"),["2026-11","2026-12","2027-01","2027-02"]);
  const l=L.last12("2026-03");assert.equal(l.length,12);assert.equal(l[0],"2025-04");assert.equal(l[11],"2026-03");
  assert.equal(L.addM("2026-12",1),"2027-01");assert.equal(L.addM("2026-01",-13),"2024-12");
});

test("periodeIn findet den gültigen Betrag",()=>{
  const p={perioden:[{ab:"2025-01-01",bis:"2026-03-31",gesamt:10},{ab:"2026-04-01",bis:null,gesamt:12}]};
  assert.equal(L.periodeIn(p,"2026-03").gesamt,10);assert.equal(L.periodeIn(p,"2026-04").gesamt,12);
  assert.equal(L.periodeIn(p,"2024-12"),undefined);
  assert.equal(L.periodeIn({andre:5,claudi:5,gesamt:10},"2026-01").gesamt,10); // alte Dateien ohne Perioden
});

test("Ladeanbieter: bekannte in fester Reihenfolge, neue davor, Sonstige zuletzt",()=>{
  const liste=L.provs([{anbieter:"Sonstige"},{anbieter:"Zeta Laden"},{anbieter:"IONITY"},{},{anbieter:"Alpha Strom"}]);
  assert.deepEqual(liste,["IONITY","Alpha Strom","Zeta Laden","Sonstige"]);
  assert.equal(L.provFarbe("IONITY",liste),"--s1");assert.equal(L.provFarbe("Alpha Strom",liste),"--s7");assert.equal(L.provFarbe("Zeta Laden",liste),"--s8");
  assert.deepEqual(L.provs([]),[]);
});

const basis=()=>({posten:[{id:"wohnen-strom",kategorie:"Wohnen",posten:"Strom",perioden:[{ab:"2025-01-01",bis:null,andre:40,claudi:40,mutti:0,gesamt:80}]}]});
const op=o=>({id:"wohnen-strom",posten:"Strom",kategorie:"Wohnen",anbieter:"",wer:"Andre",rhythmus:"monatlich",faellig:[],andre:45,claudi:45,mutti:0,gesamt:90,...o});

test("applyEdit: Änderung ab Datum beendet alten Betrag am Vortag",()=>{
  const d=basis();L.applyEdit(d,op({art:"aenderung",datum:"2026-07-01"}));
  const per=d.posten[0].perioden;assert.equal(per.length,2);assert.equal(per[0].bis,"2026-06-30");assert.equal(per[1].ab,"2026-07-01");assert.equal(per[1].gesamt,90);
  assert.equal(L.periodeIn(d.posten[0],"2026-06").gesamt,80);assert.equal(L.periodeIn(d.posten[0],"2026-07").gesamt,90);
  assert.equal(d.aenderungen.length,1);assert.equal(d.aenderungen[0].art,"aenderung");
});

test("applyEdit: Änderung vor Beginn wird abgelehnt",()=>{
  assert.throws(()=>L.applyEdit(basis(),op({art:"aenderung",datum:"2024-12-01"})),/nach dem Beginn/);
});

test("applyEdit: Korrektur überschreibt rückwirkend ohne neue Periode",()=>{
  const d=basis();L.applyEdit(d,op({art:"korrektur"}));
  assert.equal(d.posten[0].perioden.length,1);assert.equal(d.posten[0].perioden[0].gesamt,90);
});

test("applyEdit: Wegfall setzt Enddatum, früheres Datum wird abgelehnt",()=>{
  const d=basis();L.applyEdit(d,op({art:"wegfall",datum:"2026-09-30"}));
  assert.equal(d.posten[0].perioden[0].bis,"2026-09-30");assert.equal(L.periodeIn(d.posten[0],"2026-10"),undefined);
  assert.throws(()=>L.applyEdit(basis(),op({art:"wegfall",datum:"2024-01-01"})),/Enddatum/);
});

test("applyEdit: neuer Posten bekommt eindeutige ID",()=>{
  const d=basis();L.applyEdit(d,op({art:"neu",id:null,posten:"Strom",kategorie:"Wohnen",datum:"2026-01-01"}));
  assert.equal(d.posten[1].id,"wohnen-strom-2");assert.equal(d.posten[1].gemeinsam,true);
});

test("applyEdit: unbekannter Posten",()=>{
  assert.throws(()=>L.applyEdit(basis(),op({art:"korrektur",id:"gibts-nicht"})),/nicht mehr vorhanden/);
});

test("ausreisser meldet nur deutliche Abweichungen",()=>{
  const verlauf=[{laden:100,hobby:50},{laden:120,hobby:50},{laden:80,hobby:50}];
  const n=[["laden","Laden"],["hobby","Hobby & Co"]];
  assert.deepEqual(L.ausreisser({laden:260,hobby:70},verlauf,n).map(x=>x.k),["laden"]); // hobby: +20 € < 30 €
  assert.deepEqual(L.ausreisser({laden:140,hobby:50},verlauf,n),[]);                    // laden: 1,4-fach
  const r=L.ausreisser({laden:300,hobby:200},verlauf,n);assert.deepEqual(r.map(x=>x.k),["laden","hobby"]);assert.equal(r[0].schnitt,100);
  assert.deepEqual(L.ausreisser({laden:999},[],n),[]);
});

test("jahresPrognose und sparquote",()=>{
  assert.equal(L.jahresPrognose([100,200],[50,50]),400);assert.equal(L.jahresPrognose([],[]),0);
  assert.equal(L.sparquote(2000,1500),25);assert.equal(L.sparquote(0,100),null);assert.equal(L.sparquote(1000,1200),-20);
});

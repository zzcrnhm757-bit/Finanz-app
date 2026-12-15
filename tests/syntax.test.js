// Prüft, dass das Hauptskript in index.html zusammen mit logic.js gültiges JavaScript ist
const test=require("node:test");const assert=require("node:assert/strict");const fs=require("node:fs");const vm=require("node:vm");const path=require("node:path");
test("index.html-Skript ist syntaktisch gültig",()=>{
  const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
  const a=html.lastIndexOf("<script>")+8,b=html.lastIndexOf("</script>");assert.ok(a>8&&b>a);
  const src=fs.readFileSync(path.join(__dirname,"..","logic.js"),"utf8")+"\n"+html.slice(a,b);
  assert.doesNotThrow(()=>new vm.Script(src,{filename:"index.html"}));
});

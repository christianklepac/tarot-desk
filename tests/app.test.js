// Run: node tests/app.test.js   (needs Playwright; screenshots go to $SHOTS if set)
// Drives the page at phone size. The real td-backend.gs runs here against a pretend sheet.
const {chromium}=require("playwright"),http=require("http"),fs=require("fs"),path=require("path"),vm=require("vm"),assert=require("assert");
const ROOT=path.join(__dirname,".."),SHOTS=process.env.SHOTS,KEY="test-key";

/* a pretend spreadsheet with the few calls the backend makes */
function sheet(){
  const tabs={};
  const conv=v=>{v=String(v);return v[0]==="'"?v.slice(1):/^=/.test(v)?"#FORMULA!":/^\d{4}-\d\d-\d\d$/.test(v)?"DATE":v};
  function tab(name,max=30){const g=[];return tabs[name]={name,g,max,getMaxRows(){return this.max},getLastRow(){return g.filter(r=>r&&r.some(x=>x)).length},insertRowsAfter(a,n){this.max+=n},
    getRange(r,c,nr,nc){if(typeof r!=="number")throw Error("a1");if(r+nr-1>this.max)throw Error("out of grid");return {setValues(v){assert.strictEqual(v.length,nr);v.forEach((row,i)=>{assert.strictEqual(row.length,nc);g[r-1+i]=row.map(conv)});return this},setFontWeight(){return this},getDisplayValues(){return Array.from({length:nr},(_,i)=>Array.from({length:nc},(_,j)=>(g[r-1+i]||[])[c-1+j]||""))}}}}}
  const ss={getId:()=>"SID",getSheetByName:n=>tabs[n]||null,insertSheet:n=>tab(n),getRange(a1){const m=/^(\w+)!A:([A-Z])$/.exec(a1),t=tabs[m[1]],w=m[2].charCodeAt(0)-64;return {getDisplayValues:()=>Array.from({length:t.max},(_,i)=>Array.from({length:w},(_,j)=>(t.g[i]||[])[j]||""))}}};
  const props={};
  const box={SpreadsheetApp:{getActiveSpreadsheet:()=>ss,openById:id=>{assert.strictEqual(id,"SID");return ss},flush(){}},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Logger:{log(){}},Utilities:{getUuid:()=>"aaaa-bbbb-cccc"},
    PropertiesService:{getScriptProperties:()=>({setProperties:o=>Object.assign(props,o),getProperties:()=>props})},ContentService:{MimeType:{JSON:1},createTextOutput:t=>({t,setMimeType(){return this}})}};
  vm.createContext(box);vm.runInContext(fs.readFileSync(ROOT+"/apps-script/td-backend.gs","utf8"),box);
  vm.runInContext("setup()",box);props.KEY=KEY;
  return {tabs,post:b=>vm.runInContext("doPost",box)({postData:{contents:b}}).t,rows:n=>JSON.parse(JSON.stringify(tabs[n].g.slice(1).filter(r=>r&&r[0])))};
}
const TYPES={".html":"text/html",".js":"text/javascript",".webp":"image/webp",".png":"image/png",".webmanifest":"application/json"};
const srv=http.createServer((q,r)=>{let p=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]));if(p.endsWith("/"))p+="index.html";fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{"Content-Type":TYPES[path.extname(p)]||"text/plain"});r.end(d)})});
const tests=[];const test=(n,f)=>tests.push([n,f]);
let browser,base;
async function open(o={}){
  const sh=o.sheet||sheet(),net={on:true,delay:0,calls:0,loseReply:0};
  const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:o.dpr||1,colorScheme:o.dark?"dark":"light",serviceWorkers:o.sw?"allow":"block",timezoneId:"America/Los_Angeles",hasTouch:true,isMobile:true});
  const pg=await ctx.newPage(),errs=[];pg.on("pageerror",e=>errs.push(e.message));
  await pg.clock.install({time:new Date("2027-01-05T07:40:00-08:00")});await pg.clock.resume();
  await ctx.route("https://script.google.com/**",async rt=>{net.calls++;if(!net.on)return rt.abort();if(net.delay)await new Promise(r=>setTimeout(r,net.delay));const b=rt.request().postData(),out=sh.post(b);if(net.loseReply&&/"a":"put"/.test(b)){net.loseReply--;return rt.abort()}await rt.fulfill({status:200,contentType:"application/json",body:out,headers:{"access-control-allow-origin":"*"}})});
  if(!o.bare)await pg.addInitScript(k=>{if(!localStorage.getItem("td.backend"))localStorage.setItem("td.backend",JSON.stringify({url:"https://script.google.com/macros/s/x/exec",key:k}))},KEY);
  if(o.init)await pg.addInitScript(o.init);
  await pg.goto(base);await pg.waitForSelector("#view .card, #view .empty:not(:text('Loading'))");
  const a=n=>pg.locator(`#view [data-act="${n}"]`);
  const t={pg,sh,net,errs,ctx,a,
    synced:()=>pg.waitForFunction(()=>document.getElementById("refresh").textContent==="Sync"&&!localStorage.getItem("td.queue")),
    async reading(cards,thoughts){await a("ready").click();await pg.fill("#drawn",cards);if(thoughts)await pg.fill("#thoughts",thoughts);await a("save").click()},
    names:()=>pg.$$eval("#laid .sp-row:first-child .place > span:last-child, #laid ol.places div",e=>e.map(x=>x.firstChild?x.firstChild.textContent:"")),
    shot:async n=>{if(SHOTS){await pg.waitForTimeout(250);await pg.screenshot({path:`${SHOTS}/${n}.png`,fullPage:true})}},
    async flat(){const o=await pg.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert(o[0]<=o[1],"page scrolls sideways: "+o)},
    async done(){assert.deepStrictEqual(errs,[]);await ctx.close()}};
  return t;
}
test("a morning reading reaches the sheet",async()=>{
  const t=await open();await t.synced();
  assert.strictEqual(await t.pg.inputValue("#mean0"),"Past");
  await t.shot("1-before");await t.a("ready").click();
  await t.pg.fill("#drawn","star, to of pentacles reversed, ace of wands");
  assert.deepStrictEqual(await t.names(),["The Star","Two of Pentacles, reversed","Ace of Wands"]);
  await t.pg.fill("#thoughts","=not a formula\nsecond line");await t.shot("2-cards");await t.flat();
  await t.a("save").click();await t.synced();
  const r=t.sh.rows("Readings"),c=t.sh.rows("Cards");
  assert.deepStrictEqual(r[0].slice(0,8),["R-0001","2027-01-05","07:40","Past, present, future","3","row","=not a formula\nsecond line",""]);
  assert.deepStrictEqual(c.map(x=>x.slice(1)),[["R-0001","1","Past","The Star","",""],["R-0001","2","Present","Two of Pentacles","yes",""],["R-0001","3","Future","Ace of Wands","",""]]);
  await t.pg.reload();await t.pg.waitForSelector("a.entry");assert.match(await t.pg.textContent("#view"),/Today's reading/);
  await t.a("another").click();await t.reading("moon, sun, world");await t.synced();assert.strictEqual(t.sh.rows("Readings").length,2);await t.done();
});
test("Celtic Cross: ten places in shape",async()=>{
  const t=await open();await t.synced();await t.a("count").filter({hasText:"10"}).click();
  assert.match(await t.pg.inputValue("#mean0"),/^Covers: /);await t.a("ready").click();
  await t.pg.fill("#drawn","lovers, four of swords, three of cups reversed, world, eight of pentacles, three of wands, hermit, ten of pentacles, moon, sun");
  assert.strictEqual(await t.pg.locator("#laid .pic img").count(),10);await t.flat();await t.shot("3-celtic");
  await t.pg.locator(".p2 .pic").click();assert.match(await t.pg.textContent("#fix"),/2\. Crosses/);
  await t.a("fixclose").click();await t.a("save").click();await t.synced();await t.pg.click("a.entry");await t.shot("4-celtic-reading");await t.flat();
  await t.pg.locator(".p2 .pic").click();assert.strictEqual(await t.pg.textContent("#big span"),"Four of Swords");await t.pg.click("#big");await t.pg.waitForSelector("#big",{state:"hidden"});
  assert.strictEqual(t.sh.rows("Cards").length,10);await t.done();
});
test("fixing: unclear name, nickname, turn, move, clarifying, extra",async()=>{
  const t=await open();await t.synced();await t.a("ready").click();await t.pg.fill("#drawn","odd bird, moon, sun, world");
  assert.match(await t.pg.textContent("#laid"),/isn't clear/);await t.a("save").click();assert.match(await t.pg.textContent("#toast"),/marked \?/);
  await t.a("place").first().click();await t.pg.fill("#fixq","seven sw");assert.strictEqual(await t.pg.locator("#fixs button").first().textContent(),"Seven of Swords");await t.shot("5-fix");
  await t.pg.locator("#fixs button").first().click();assert.strictEqual(await t.pg.inputValue("#drawn"),"Seven of Swords, The Moon, The Sun, The World");
  await t.a("extraclar").click();assert.strictEqual(await t.pg.inputValue("#drawn"),"Seven of Swords, The Moon, The Sun");
  await t.pg.locator('[data-act="place"][data-id="c0"]').click();await t.a("clarfor").filter({hasText:"Future"}).click();await t.a("turn").click();await t.a("fixclose").click();
  await t.a("place").first().click();await t.a("turn").click();await t.a("move").filter({hasText:"Future"}).click();
  assert.deepStrictEqual(await t.names(),["The Sun","The Moon","Seven of Swords, reversed"]);await t.shot("6-clarifying");
  await t.a("save").click();await t.synced();
  assert.deepStrictEqual(t.sh.rows("Cards")[3].slice(1),["R-0001","3","Future","The World","yes","yes"]);
  assert.deepStrictEqual(t.sh.rows("Nicknames")[0].slice(0,2),["odd bird","Seven of Swords"]);
  await t.a("another").click();await t.a("ready").click();await t.pg.fill("#drawn","odd bird");assert.strictEqual((await t.names())[0],"Seven of Swords");await t.done();
});
test("own places for a day, saving a spread, later changes leave old readings alone",async()=>{
  const t=await open();await t.synced();await t.a("newspread").click();
  for(const [i,m] of ["Root","Stem","Leaf"].entries())await t.pg.fill("#mean"+i,m);
  await t.a("saveas").click();await t.pg.fill("#spname","Plant");await t.a("savespread").click();await t.synced();
  assert.strictEqual(t.sh.rows("Spreads").length,6);await t.reading("star, moon, sun");await t.synced();
  await t.a("another").click();assert.strictEqual(await t.pg.inputValue("#mean0"),"Root","last spread used comes first");
  await t.pg.fill("#mean0","Seed");await t.a("saveas").click();await t.a("savespread").click();await t.synced();
  assert.strictEqual(t.sh.rows("Spreads").length,6);assert.match(t.sh.rows("Spreads").find(r=>r[1]==="Plant")[3],/^Seed/);
  assert.strictEqual(t.sh.rows("Cards")[0][3],"Root");
  await t.pg.fill("#mean1","Only today");await t.a("ready").click();assert.match(await t.pg.textContent("h1"),/Seed, Only today, Leaf/);
  await t.pg.goto(base+"#library");await t.pg.locator("li",{hasText:"Plant"}).locator("button").click();await t.pg.locator("li",{hasText:"Plant"}).locator("button").click();await t.synced();
  assert.strictEqual(t.sh.rows("Spreads").find(r=>r[1]==="Plant")[5],"hidden");await t.shot("7-library");await t.done();
});
test("journal: open, edit, later note, delete",async()=>{
  const t=await open();await t.synced();await t.reading("star, moon, sun","First thoughts");await t.synced();
  await t.pg.click('nav [data-tab="journal"]');await t.shot("8-journal");await t.pg.click("a.entry");
  await t.pg.fill("#later","It rained");await t.a("addnote").click();await t.synced();assert.match(t.sh.rows("Readings")[0][7],/^\[2027-01-05 07:4\d\] It rained$/);
  await t.shot("9-reading");await t.a("edit").click();await t.pg.fill("#fdate","2027-01-04");await t.pg.fill("#drawn","star, sun");await t.pg.fill("#thoughts","Changed");await t.pg.fill("#mean2","Beyond");await t.pg.fill("#ln0","It poured");await t.shot("10-edit");
  await t.a("save").click();await t.synced();
  assert.deepStrictEqual(t.sh.rows("Readings")[0].slice(1,3),["2027-01-04","07:40"]);assert.match(t.sh.rows("Readings")[0][7],/It poured/);
  assert.deepStrictEqual(t.sh.rows("Cards").map(r=>r.slice(3,5)),[["Past","The Star"],["Present","The Sun"],["Beyond",""]]);
  await t.a("del").click();await t.a("delyes").click();await t.synced();assert.strictEqual(t.sh.rows("Readings").length+t.sh.rows("Cards").length,0);
  assert.match(await t.pg.textContent("#view"),/No readings yet/);await t.done();
});
test("offline: nothing is lost, and a lost reply makes no duplicate",async()=>{
  const t=await open();await t.synced();t.net.on=false;await t.reading("star, moon, sun","Offline words");
  await t.pg.waitForSelector(".banner.err");await t.pg.click("a.entry");await t.pg.fill("#later","Still offline");await t.a("addnote").click();
  await t.pg.reload();await t.pg.waitForSelector(".said");assert.match(await t.pg.textContent("#view"),/Offline words.*Still offline/s);
  t.net.on=true;t.net.loseReply=1;await t.pg.click("#refresh");await t.pg.waitForSelector(".banner.err");await t.pg.click("#refresh");await t.synced();
  assert.strictEqual(t.sh.rows("Readings").length,1);assert.strictEqual(t.sh.rows("Cards").length,3);assert.match(t.sh.rows("Readings")[0][7],/Still offline/);
  assert.match(await t.pg.textContent("#view"),/Offline words/);await t.done();
});
test("an edit made while the reading is uploading is kept",async()=>{
  const t=await open();await t.synced();t.net.delay=500;await t.reading("star, moon, sun","One");await t.pg.click("a.entry");
  await t.pg.waitForTimeout(700);await t.a("edit").click();await t.pg.fill("#thoughts","Two");await t.a("save").click();await t.synced();
  assert.strictEqual(t.sh.rows("Readings").length,1);assert.strictEqual(t.sh.rows("Readings")[0][6],"Two");await t.done();
});
test("a sync never disturbs dictation, and a draft survives closing the app",async()=>{
  const t=await open();await t.synced();await t.a("ready").click();t.net.delay=400;await t.pg.click("#thoughts");
  await t.pg.evaluate(()=>{window.box=document.getElementById("thoughts");window.dispatchEvent(new Event("online"))});
  await t.pg.keyboard.type("words while syncing",{delay:50});await t.synced();
  assert(await t.pg.evaluate(()=>window.box.isConnected&&document.activeElement===window.box&&window.box.value==="words while syncing"));
  await t.pg.reload();await t.pg.waitForSelector("#thoughts");assert.strictEqual(await t.pg.inputValue("#thoughts"),"words while syncing");await t.done();
});
test("rows sorted by hand or added elsewhere are not overwritten; a full tab grows",async()=>{
  const t=await open();await t.synced();for(let i=0;i<12;i++){await t.reading("star, moon, sun","n"+i);await t.synced();if(i<11)await t.a("another").click()}
  assert.strictEqual(t.sh.rows("Cards").length,36);
  const g=t.sh.tabs.Readings.g;g.splice(1,g.length-1,...g.slice(1).reverse());
  await t.pg.locator("a.entry").last().click();const words=await t.pg.textContent(".said");await t.pg.fill("#later","hello");await t.a("addnote").click();await t.synced();
  const hit=t.sh.rows("Readings").filter(r=>/hello/.test(r[7]));assert.strictEqual(hit.length,1);assert.strictEqual(hit[0][6],words);await t.done();
});
test("without a connection set up, readings stay on the device; then they upload",async()=>{
  const t=await open({bare:true});await t.reading("star, moon, sun","Local");assert.match(await t.pg.textContent("#banner"),/saved on this device only/);await t.shot("11-unconnected");
  await t.pg.click('#banner [data-act="setup"]');await t.pg.fill("#s_url","https://script.google.com/macros/s/x/exec");await t.pg.fill("#s_key","wrong");await t.pg.click("#setupform .main");
  await t.pg.waitForSelector(".banner.err");assert.match(await t.pg.textContent("#banner"),/key doesn't match/);
  await t.pg.click('#banner [data-act="setup"]');await t.pg.fill("#s_key",KEY);await t.pg.click("#setupform .main");await t.synced();assert.strictEqual(t.sh.rows("Readings").length,1);await t.done();
});
test("five-card cross and other counts, dark mode",async()=>{
  const t=await open({dark:true});await t.synced();await t.a("count").filter({hasText:"5"}).click();await t.a("ready").click();
  await t.pg.fill("#drawn","hermit, eight of cups, moon reversed, strength, nine of swords");await t.shot("12-dark-cross");await t.flat();await t.a("save").click();
  await t.a("another").click();await t.shot("13-dark-before");await t.a("other").click();await t.pg.fill("#othern","4");await t.pg.keyboard.press("Enter");await t.pg.waitForSelector("#mean3");
  for(let i=0;i<4;i++)await t.pg.fill("#mean"+i,"W"+i);await t.reading("star, moon, sun, world");await t.synced();assert.strictEqual(t.sh.rows("Readings")[1][4],"4");
  await t.pg.click('nav [data-tab="journal"]');await t.shot("14-dark-journal");await t.done();
});
test("search finds cards, spreads and words, and keeps its place",async()=>{
  const t=await open();await t.synced();const go=async(c,w)=>{await t.reading(c,w);await t.synced()};
  await go("star, seven of swords, sun reversed","Starting again. The rain won’t stop, said the gardener");await t.a("another").click();
  await go("moon, world, tower","The seven of swords is on my mind, and\nthe star too");await t.a("another").click();await go("hermit, moon, fool","Plain day");
  await t.pg.click('nav [data-tab="journal"]');
  const heads=()=>t.pg.$$eval("#found .month",e=>e.map(x=>x.textContent)),count=()=>t.pg.locator("#found a.entry").count(),q=v=>t.pg.fill("#find",v);
  assert.strictEqual(await count(),3);
  await q("star");assert.deepStrictEqual(await heads(),["Drawn in 1 reading","Mentioned in 1 more"]);await t.shot("15-search");await t.flat();
  await q("7 of swords");assert.deepStrictEqual(await heads(),["Drawn in 1 reading","Mentioned in 1 more"]);assert.strictEqual(await t.pg.textContent("#found mark"),"seven of swords");
  await q("moon");assert.deepStrictEqual(await heads(),["Drawn in 2 readings"]);await q("moon, tower");assert.deepStrictEqual(await heads(),["Drawn in 1 reading"]);
  await q("sun reversed");assert.deepStrictEqual(await heads(),["Drawn in 1 reading"]);await q("moon reversed");assert.strictEqual(await count(),0);
  await q("won't gard");assert.deepStrictEqual(await heads(),["1 reading"]);await q("swords");assert.strictEqual(await count(),2);await q("obstacle");assert.strictEqual(await count(),0);
  await q("past pres");assert.strictEqual(await count(),3);await q("zebra <b>");assert.match(await t.pg.textContent("#found"),/Nothing found for “zebra <b>”/);
  await q("rain");await t.pg.click("a.entry");await t.pg.waitForSelector(".said");await t.pg.click('#view [data-act="tojournal"]');assert.strictEqual(await t.pg.inputValue("#find"),"rain");assert.strictEqual(await count(),1);
  await q("");assert.strictEqual(await count(),3);await t.done();
});
test("meditation: bells at both ends, dims, stays awake, remembers the length",async()=>{
  const t=await open({init:()=>{
    window.strikes=[];const s=OscillatorNode.prototype.start,e=OscillatorNode.prototype.stop;
    OscillatorNode.prototype.start=function(at){if(this.frequency.value===264)strikes.push(this.r={in:at-this.context.currentTime,cut:false});return s.call(this,at)};
    OscillatorNode.prototype.stop=function(at){if(at===undefined&&this.r)this.r.cut=true;return e.call(this,at)};
    window.locks={on:0,asked:0};Object.defineProperty(navigator,"wakeLock",{value:{request:async()=>{locks.on++;locks.asked++;return {release:async()=>{locks.on--}}}}});
  }});
  const near=(x,y)=>assert(Math.abs(x-y)<1,x+" is not about "+y),strikes=()=>t.pg.evaluate(()=>strikes),locks=()=>t.pg.evaluate(()=>locks.on);
  await t.synced();await t.pg.click('nav [data-tab="meditate"]');await t.shot("16-meditate");await t.flat();
  await t.pg.fill("#mins","7");assert.strictEqual(await t.pg.locator('[data-act="mins"][aria-pressed=true]').count(),0);await t.a("medstart").click();
  assert.match(await t.pg.textContent("#medclock"),/^(7:00|6:59)$/);let s=await strikes();assert.strictEqual(s.length,2);near(s[0].in,0);near(s[1].in,420);assert.strictEqual(await locks(),1);await t.shot("17-running");
  await t.pg.clock.runFor(6000);await t.pg.waitForSelector("#med.dim");await t.pg.waitForTimeout(1300);await t.shot("18-dim");
  await t.pg.click("#medend");assert(await t.pg.isVisible("#med"),"the first tap only lights the page");await t.pg.click("#medend");await t.pg.waitForSelector("#med",{state:"hidden"});
  assert((await strikes()).every(x=>x.cut),"ending early leaves no bell behind");assert.strictEqual(await locks(),0);assert.strictEqual(await t.pg.evaluate(()=>location.hash),"#meditate");
  await t.pg.reload();await t.pg.waitForSelector("#mins");assert.strictEqual(await t.pg.inputValue("#mins"),"7");
  await t.a("mins").filter({hasText:"5"}).first().click();await t.a("medstart").click();await t.pg.clock.fastForward(301000);
  await t.pg.waitForFunction(()=>document.getElementById("medmsg").textContent==="Your time is up.");await t.pg.waitForFunction(()=>strikes.length===3);
  s=await strikes();assert(s[1].cut&&!s[2].cut);near(s[2].in,0);assert.strictEqual(await locks(),0);await t.shot("19-over");
  await t.pg.goBack();await t.pg.waitForSelector("#med",{state:"hidden"});await t.pg.fill("#mins","7");await t.pg.fill("#mins","");await t.a("medstart").click();assert.match(await t.pg.textContent("#toast"),/how many minutes/);await t.done();
});
test("the last sync time stays on the page",async()=>{
  const t=await open();await t.synced();assert.strictEqual(await t.pg.textContent("#synced"),"Synced 7:40 am");
  t.net.on=false;await t.reading("star, moon, sun");await t.pg.waitForSelector(".banner.err");assert.strictEqual(await t.pg.textContent("#synced"),"Not all uploaded");
  t.net.on=true;await t.pg.click("#refresh");await t.synced();assert.match(await t.pg.textContent("#synced"),/^Synced 7:4\d am$/);await t.done();
});
test("opens with no connection at all after the first visit, pictures included",async()=>{
  const t=await open({sw:true});await t.synced();
  let n=0;for(let i=0;i<80&&n<156;i++){await t.pg.waitForTimeout(250);n=await t.pg.evaluate(async()=>(await caches.match("./cards.js"))?(await (await caches.open("td-img")).keys()).length:0)}
  assert.strictEqual(n,156);
  await t.ctx.setOffline(true);await t.pg.reload();await t.pg.waitForSelector("#mean0");await t.a("ready").click();await t.pg.fill("#drawn","tower");
  await t.pg.waitForFunction(()=>{const i=document.querySelector("#laid img");return i&&i.naturalWidth>300});await t.done();
});
(async()=>{
  await new Promise(r=>srv.listen(0,r));base="http://localhost:"+srv.address().port+"/";browser=await chromium.launch();
  const only=process.argv[2],q=tests.filter(x=>!only||x[0].includes(only));let bad=0,i=0;
  await Promise.all([0,1,2].map(async()=>{while(i<q.length){const [n,f]=q[i++];try{await f();console.log("ok   "+n)}catch(e){bad++;console.log("FAIL "+n+"\n     "+String(e.stack||e).split("\n").slice(0,9).join("\n     "))}}}));
  await browser.close();srv.close();console.log(bad?bad+" failed":q.length+" passed");process.exit(bad?1:0);
})();

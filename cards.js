/* The 78 cards, and the code that turns typed or dictated words into cards.
   No page code here, so the tests can load it on its own. */
(function(root){
"use strict";
var MAJ=["The Fool","The Magician","The High Priestess","The Empress","The Emperor","The Hierophant","The Lovers","The Chariot","Strength","The Hermit","Wheel of Fortune","Justice","The Hanged Man","Death","Temperance","The Devil","The Tower","The Star","The Moon","The Sun","Judgement","The World"];
var RANK=["Ace","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Page","Knight","Queen","King"];
var SUIT=["Wands","Cups","Swords","Pentacles"];
function two(n){return n<10?"0"+n:""+n}
var CARDS=MAJ.map(function(n,i){return {id:"m"+two(i),name:n}});
SUIT.forEach(function(s){RANK.forEach(function(r,i){CARDS.push({id:s.charAt(0).toLowerCase()+two(i+1),name:r+" of "+s})})});
var BYID={},BYNAME={};
CARDS.forEach(function(c){BYID[c.id]=c;BYNAME[c.name.toLowerCase()]=c});

// What dictation tends to write for each word.
var RANKW={ace:0,one:0,"1":0,two:1,to:1,too:1,"2":1,three:2,"3":2,four:3,"for":3,"4":3,five:4,"5":4,six:5,"6":5,sicks:5,sixth:5,seven:6,"7":6,eight:7,ate:7,"8":7,nine:8,"9":8,ten:9,"10":9,page:10,paige:10,knight:11,night:11,nite:11,queen:12,king:13};
var SUITW={wands:0,wand:0,wans:0,ones:0,"one's":0,once:0,rods:0,staves:0,cups:1,cup:1,cupps:1,swords:2,sword:2,sords:2,words:2,pentacles:3,pentacle:3,pentacals:3,pentagles:3,tentacles:3,pinnacles:3,coins:3,disks:3,discs:3};
var MAJW=[["fool"],["magician"],["high priestess","hi priestess","priestess"],["empress"],["emperor"],["hierophant","higher phant","higher font","hire a font","hiero phant"],["lovers","lover"],["chariot"],["strength"],["hermit"],["wheel of fortune","wheel fortune","will of fortune","wheel"],["justice"],["hanged man","hangman","hang man","hanging man"],["death"],["temperance"],["devil"],["tower"],["star"],["moon"],["sun","son"],["judgement","judgment"],["world"]];
var FILLER={};("the a an and then is was i i've drew got pulled have has my our card cards first second third fourth fifth sixth seventh eighth ninth tenth last next it it's its in on at for to of position spot place um uh so okay ok we here there with by also finally plus").split(" ").forEach(function(w){FILLER[w]=1});

function dist(a,b){
  if(a===b)return 0;var p=[],i,j;for(j=0;j<=b.length;j++)p[j]=j;
  for(i=1;i<=a.length;i++){var d=p[0];p[0]=i;for(j=1;j<=b.length;j++){var t=p[j];p[j]=Math.min(p[j]+1,p[j-1]+1,d+(a.charAt(i-1)===b.charAt(j-1)?0:1));d=t}}
  return p[b.length];
}
function norm(s){return String(s||"").toLowerCase().replace(/[\u2018\u2019]/g,"'").replace(/[^a-z0-9' ]+/g," ").replace(/\s+/g," ").trim()}
function words(s){
  // "|" marks a break the person made: a comma, a full stop, a new line.
  return String(s||"").toLowerCase().replace(/[\u2018\u2019]/g,"'").replace(/[,;:.\n\r|/&]+/g," | ").replace(/[^a-z0-9'|?]+/g," ").trim().split(/\s+/).filter(Boolean);
}
function own(o,k){return Object.prototype.hasOwnProperty.call(o,k)}
function suitOf(w){
  if(!w)return -1;if(own(SUITW,w))return SUITW[w];
  // A typing slip in the suit still reads, as long as it can only be one suit.
  var hit=-1,n=0;SUIT.forEach(function(s,i){s=s.toLowerCase();var lim=s.length>7?2:s.length>4?1:0;if(lim&&w.length>3&&dist(w,s)<=lim){hit=i;n++}});
  return n===1?hit:-1;
}
function phraseAt(w,i,p){for(var k=0;k<p.length;k++)if(w[i+k]!==p[k])return 0;return p.length}
var MAJP=[];MAJW.forEach(function(a,i){a.forEach(function(p){MAJP.push({p:p.split(" "),c:CARDS[i]})})});
MAJP.sort(function(a,b){return b.p.length-a.p.length});
function cardAt(w,i,nick){
  var k,n;
  for(k=0;k<nick.length;k++){n=phraseAt(w,i,nick[k].p);if(n)return {c:nick[k].c,n:n}}
  if(own(RANKW,w[i])){
    var of=/^(of|off|uv)$/.test(w[i+1]||""),s=-1,len=0;
    if(of){s=suitOf(w[i+2]);len=3}
    else if(!/^(to|too|for|one|ate)$/.test(w[i])&&/^(wands?|cups?|swords?|pentacles?)$/.test(w[i+1]||"")){s=SUITW[w[i+1]];len=2}
    if(s>=0)return {c:CARDS[22+s*14+RANKW[w[i]]],n:len};
  }
  for(k=0;k<MAJP.length;k++){n=phraseAt(w,i,MAJP[k].p);if(n)return {c:MAJP[k].c,n:n}}
  if(w[i].length>=7){var hit=null,c=0;MAJW.forEach(function(a,m){if(a[0].indexOf(" ")<0&&a[0].length>=7&&dist(w[i],a[0])<=(a[0].length>8?2:1)){hit=CARDS[m];c++}});if(c===1)return {c:hit,n:1}}
  return null;
}
function revAt(w,i){
  if(/^(reversed|reverse|reversal|inverted)$/.test(w[i]))return 1;
  if((w[i]==="in"&&w[i+1]==="reverse")||(w[i]==="upside"&&w[i+1]==="down")||(w[i]==="re"&&/^versed?$/.test(w[i+1]||"")))return 2;
  if(w[i]==="upsidedown")return 1;
  return 0;
}
/* parse(text, {places:[meanings], nicknames:{phrase:cardName}})
   Returns {slots:[...one per place], extra:[...]}. A slot is null, {card,rev,said} or {unknown,rev}. */
function parse(text,opt){
  opt=opt||{};var places=opt.places||[],w=words(text),toks=[],i=0,buf=[],pend=false,sawBreak=true;
  var nick=Object.keys(opt.nicknames||{}).map(function(k){return {p:norm(k).split(" "),c:BYNAME[String(opt.nicknames[k]).toLowerCase()]}}).filter(function(x){return x.c&&x.p[0]});
  nick.sort(function(a,b){return b.p.length-a.p.length});
  var labels=places.map(function(m,ix){var s=norm(String(m).split(":")[0]).replace(/^(the|my) /,"");return {p:s.split(" "),ix:ix,s:s}}).filter(function(l){return l.s&&!cardAt(l.p,0,nick)});
  labels.sort(function(a,b){return b.p.length-a.p.length});
  function flush(){
    var real=buf.filter(function(x){return !own(FILLER,x)});
    if(real.length)toks.push({unknown:buf.join(" "),rev:false});
    buf=[];
  }
  while(i<w.length){
    if(w[i]==="|"){flush();sawBreak=true;i++;continue}
    if(w[i]==="?"||w[i]==="blank"||w[i]==="skip"){flush();toks.push({blank:true});i++;sawBreak=false;continue}
    var r=revAt(w,i);
    if(r){
      flush();
      var nx=i+r;while(w[nx]==="the")nx++;
      // "reversed star" after a break belongs to the star; otherwise it belongs to the card just named.
      var last=toks[toks.length-1],prevCard=last&&(last.card||last.unknown);
      if((sawBreak||!prevCard)&&nx<w.length&&w[nx]!=="|"&&cardAt(w,nx,nick))pend=true;
      else if(prevCard)last.rev=true;
      i+=r;continue;
    }
    if(w[i]==="upright"){flush();i++;continue}
    var lab=null,k;for(k=0;k<labels.length&&!lab;k++)if(phraseAt(w,i,labels[k].p))lab=labels[k];
    var c=cardAt(w,i,nick);
    if(c&&!(lab&&lab.p.length>c.n)){flush();toks.push({card:c.c,rev:pend,said:w.slice(i,i+c.n).join(" ")});pend=false;i+=c.n;sawBreak=false;continue}
    if(lab){flush();toks.push({label:lab.ix});i+=lab.p.length;sawBreak=false;continue}
    buf.push(w[i]);sawBreak=false;i++;
  }
  flush();
  // Place names count only when they come before the cards: "future star, past moon".
  var byLabel=toks.length>0&&toks[0].label!==undefined,slots=places.map(function(){return null}),used={},extra=[],loose=[],at=null;
  toks.forEach(function(t){
    if(t.label!==undefined){at=byLabel?t.label:null;return}
    if(at!==null&&!used[at]){used[at]=1;slots[at]=t.blank?null:t}else loose.push(t);
    at=null;
  });
  var pos=0;loose.forEach(function(t){while(pos<slots.length&&used[pos])pos++;if(pos<slots.length){used[pos]=1;slots[pos]=t.blank?null:t}else if(!t.blank)extra.push(t)});
  return {slots:slots,extra:extra};
}
function suggest(text,max){
  var q=norm(text).split(" ").filter(function(x){return x&&!/^(the|a|of|card)$/.test(x)});if(!q.length)return [];
  return CARDS.map(function(c,ix){
    var n=norm(c.name).split(" ").filter(function(x){return x!=="the"&&x!=="of"}),sc=0;
    q.forEach(function(a){var best=1;n.forEach(function(b){var d=b.indexOf(a)===0?0.1*(1-a.length/b.length):dist(a,b)/Math.max(a.length,b.length);
      if(ix>=22&&own(RANKW,a)&&RANK[RANKW[a]].toLowerCase()===b)d=0;if(own(SUITW,a)&&ix>=22&&SUIT[SUITW[a]].toLowerCase()===b)d=0;best=Math.min(best,d)});sc+=best});
    sc/=q.length;sc+=Math.max(0,n.length-q.length)*0.04;return {c:c,s:sc,ix:ix};
  }).sort(function(a,b){return a.s-b.s||a.ix-b.ix}).slice(0,max||6).map(function(x){return x.c});
}
// The text that reads back as exactly these slots.
function toText(slots,extra){
  var a=slots.map(function(s){return !s?"?":(s.card?s.card.name:s.unknown)+(s.rev?" reversed":"")});
  while(a.length&&a[a.length-1]==="?")a.pop();
  if((extra||[]).length){while(a.length<slots.length)a.push("?");extra.forEach(function(s){a.push((s.card?s.card.name:s.unknown)+(s.rev?" reversed":""))})}
  return a.join(", ");
}
root.TarotCards={all:CARDS,byId:BYID,byName:function(n){return BYNAME[String(n||"").trim().toLowerCase()]||null},parse:parse,suggest:suggest,toText:toText,norm:norm};
})(typeof window!=="undefined"?window:module.exports);

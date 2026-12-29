// Run: node tests/cards.test.js
const T=require("../cards.js").TarotCards,assert=require("assert");
const P=["Past","Present","Future"];let n=0;
const show=r=>r.slots.map(s=>!s?"-":(s.card?s.card.name:"??"+s.unknown)+(s.rev?" R":"")).join(" | ")+(r.extra.length?" + "+r.extra.map(s=>s.card?s.card.name:"??"+s.unknown).join(", "):"");
function t(text,want,opt){n++;assert.strictEqual(show(T.parse(text,Object.assign({places:P},opt))),want,text)}
assert.strictEqual(T.all.length,78);
t("star, two of pentacles reversed, ace of wands","The Star | Two of Pentacles R | Ace of Wands");
t("the star two of pentacles reversed ace of wands","The Star | Two of Pentacles R | Ace of Wands");
t("to of cups night of wands judgment","Two of Cups | Knight of Wands | Judgement");
t("Hermit, Wheel of Fortune, Devil","The Hermit | Wheel of Fortune | The Devil");
t("8 of swords and then the high priestess and the sun","Eight of Swords | The High Priestess | The Sun");
t("ate of ones, for of cups, 10 of tentacles","Eight of Wands | Four of Cups | Ten of Pentacles");
t("five of words. queen of pentacels. page cups","Five of Swords | Queen of Pentacles | Page of Cups");
t("star, reversed, moon","The Star R | The Moon | -");
t("star, reversed moon","The Star | The Moon R | -");
t("sun in reverse death upside down","The Sun R | Death R | -");
t("star, purple walrus, moon","The Star | ??purple walrus | The Moon");
t("star purple walrus reversed moon","The Star | ??purple walrus R | The Moon");
t("future star, past moon, present sun","The Moon | The Sun | The Star");
t("past the star present the moon future the sun","The Star | The Moon | The Sun");
t("future the star, moon, sun","The Moon | The Sun | The Star");
t("star in the past, moon, sun","The Star | The Moon | The Sun");
t("star, moon, sun, world","The Star | The Moon | The Sun + The World");
t("star, ?, sun","The Star | - | The Sun");
t("i drew the empress","The Empress | - | -");
t("","- | - | -");t("the","- | - | -");t("constructor, tostring","??constructor | ??tostring | -");
t("odd bird, moon","Seven of Swords | The Moon | -",{nicknames:{"odd bird":"Seven of Swords"}});
t("death, sun","Death | The Sun | -",{places:["Strength","Outcome","x"]});
t("wheel, hanged man, emperor","Wheel of Fortune | The Hanged Man | The Emperor");
// every card reads back from its own name, upright and reversed, and from the text the app writes
T.all.forEach(c=>{n++;const s=[{card:c,rev:true},null,{card:c,rev:false}];const r=T.parse(T.toText(s),{places:P});assert.strictEqual(show(r),`${c.name} R | - | ${c.name}`)});
// all 78 dictated in one breath with no commas
{n++;const r=T.parse(T.all.map(c=>c.name).join(" "),{places:T.all.map((c,i)=>"p"+i)});assert.deepStrictEqual(r.slots.map(s=>s.card.name),T.all.map(c=>c.name))}
assert.strictEqual(T.suggest("purple empres")[0].name,"The Empress");
assert(T.suggest("cups").every(c=>/Cups/.test(c.name)));assert(T.suggest("2").some(c=>/^Two/.test(c.name)));
assert.strictEqual(T.suggest("knig sw")[0].name,"Knight of Swords");
console.log(n+" checks passed");

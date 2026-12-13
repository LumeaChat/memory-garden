const assert=require("node:assert/strict");require("./free-tree-progression.js");
const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
const p=globalThis.MysticFreeTree.create("memory",storage);
const win=(level,moves=20)=>p.complete({level,mode:"classic",puzzleId:"fixed-"+level,moves});
for(let i=1;i<=100;i++)win(i);
assert.equal(p.snapshot().crystals,5);assert.deepEqual(p.snapshot().cards,[25,75]);assert.equal(p.nextLevel(),null);
win(25);assert.equal(p.snapshot().crystals,5);win(25,19);assert.equal(p.snapshot().crystals,6);win(25,18);assert.equal(p.snapshot().crystals,6);
assert.throws(()=>win(101));assert.deepEqual(globalThis.MysticFreeTree.create("memory",storage).snapshot(),p.snapshot());assert.equal(globalThis.MysticFreeTree.create("treasures",storage).snapshot().crystals,0);
console.log("Free Tree progression checks passed");
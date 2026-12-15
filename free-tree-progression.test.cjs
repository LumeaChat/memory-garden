const assert=require("node:assert/strict");require("./free-tree-progression.js");
const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
const p=globalThis.MysticFreeTree.create("memory",storage);
const win=(level,moves=20)=>p.complete({level,mode:"classic",puzzleId:"fixed-"+level,moves});
for(let i=1;i<=100;i++)win(i);
assert.equal(p.snapshot().crystals,5);assert.deepEqual(p.snapshot().cards,[25,75]);assert.equal(p.nextLevel(),null);
win(25);assert.equal(p.snapshot().crystals,5);win(25,19);assert.equal(p.snapshot().crystals,6);win(25,18);assert.equal(p.snapshot().crystals,6);
assert.throws(()=>win(101));assert.deepEqual(globalThis.MysticFreeTree.create("memory",storage).snapshot(),p.snapshot());assert.equal(globalThis.MysticFreeTree.create("treasures",storage).snapshot().crystals,0);
console.log("Free Tree progression checks passed");
for (const game of ['memory','treasures']) {
  const values = new Map();
  const ledger = {getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
  const mode = game === 'memory' ? 'classic' : 'hard';
  const levels = [25,75,150,250,375,500];
  let progress = MysticFreeTree.create(game,ledger);
  const finish = (level,moves=20,assisted=false) =>
    progress.complete({level,mode,puzzleId:'board-'+level,moves,assisted}).earned;
  for (let n=1;n<=500;n++) {
    if (n===101) {
      assert.equal(progress.nextLevel(),null);
      assert.throws(()=>finish(n));
      progress=MysticFreeTree.create(game,ledger,500);
    }
    assert.equal(progress.nextLevel(),n);
    const expected = [];
    if (n%25===0) expected.push('milestone-crystal');
    if (levels.includes(n)) expected.push('card-'+n);
    if (n===100) expected.push('completion-crystal');
    if (n===500) expected.push('sanctuary-crystal','sanctuary-crystal');
    assert.deepEqual(finish(n),expected);
    if (n>100 && n%100===0) {
      progress=MysticFreeTree.create(game,ledger,500);
      assert.deepEqual(finish(n),[]);
    }
  }
  assert.equal(progress.nextLevel(),null);
  assert.throws(()=>finish(501));
  assert.equal(progress.snapshot().crystals,23);
  assert.deepEqual(progress.snapshot().cards,levels);
  assert.deepEqual(finish(500,18,true),[]);
  assert.deepEqual(finish(500,19),['record-crystal']);
  assert.deepEqual(finish(500,18),[]);
}
console.log('500-level reward, replay and upgrade checks passed');

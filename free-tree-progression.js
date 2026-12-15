/* Shared reward rules. Free by default. Access is checked by the launch ledger. */
(function(root){
"use strict";
const milestones=[25,75,150,250,375,500], cap=100;
function blank(){return {version:1,completed:[],crystals:0,cards:[],records:{},recordAwards:[],bonus100:false};}
function create(game,storage,limit=cap){
if(limit!==100&&limit!==500)throw Error("Invalid journey length");
if(!["memory","treasures"].includes(game))throw Error("Unknown game");
const key="mystic-free-tree-v1:"+game;
let s=blank();try{const x=JSON.parse(storage.getItem(key));if(x&&x.version===1&&Array.isArray(x.completed)&&Array.isArray(x.cards)&&Array.isArray(x.recordAwards)&&x.records&&Number.isInteger(x.crystals)&&x.crystals>=0)s=x}catch(e){}
const snapshot=()=>JSON.parse(JSON.stringify(s));
function complete({level,mode,puzzleId,moves,assisted=false}){
if(!Number.isInteger(level)||level<1||level>limit||!Number.isInteger(moves)||moves<1||typeof mode!=="string"||!mode||typeof puzzleId!=="string"||!puzzleId)throw Error("Invalid completion");
const before=snapshot(), earned=[];
if(!s.completed.includes(level)){
s.completed.push(level);
if(s.completed.length%25===0){s.crystals++;earned.push("milestone-crystal")}
if(milestones.includes(level)&&!s.cards.includes(level)){s.cards.push(level);earned.push("card-"+level)}
if(s.completed.length===100&&!s.bonus100){s.bonus100=true;s.crystals++;earned.push("completion-crystal")}
if(s.completed.length===500&&!s.bonus500){s.bonus500=true;s.crystals+=2;earned.push("sanctuary-crystal","sanctuary-crystal")}
}
// Compare the same puzzle, mode, level, and unassisted play. At most one record crystal per level/mode.
const recordKey=JSON.stringify([level,mode,puzzleId]), awardKey=JSON.stringify([level,mode]);
if(!assisted){const prior=s.records[recordKey];if(Number.isInteger(prior)&&moves<prior&&!s.recordAwards.includes(awardKey)){s.crystals++;s.recordAwards.push(awardKey);earned.push("record-crystal")}if(!Number.isInteger(prior)||moves<prior)s.records[recordKey]=moves;}
try{storage.setItem(key,JSON.stringify(s))}catch(e){s=before;throw Error("Progress could not be saved")}
return {earned,state:snapshot(),upgradeReady:s.crystals>=5||s.completed.length===limit};
}
return {complete,snapshot,cap:limit,nextLevel(){for(let l=1;l<=limit;l++)if(!s.completed.includes(l))return l;return null}};
}
root.MysticFreeTree={create};
})(typeof globalThis!=="undefined"?globalThis:this);

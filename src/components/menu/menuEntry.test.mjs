import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
async function load(file){const code=ts.transpileModule(fs.readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));}
const {createEntryRequest}=await load('./entryRequest.ts');
const {validRoomCode,cleanRoomForm}=await load('./menuValidation.ts');
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('room validation normalizes accidental outer spaces without changing room rules',()=>{
 const form={name:'  Ana  ',roomName:' Mesa ',code:' ab2d3f ',visibility:'private',maxPlayers:4};
 const clean=cleanRoomForm(form);assert.equal(clean.name,'Ana');assert.equal(clean.roomName,'Mesa');assert.equal(clean.code,'AB2D3F');assert(validRoomCode(clean.code));assert.equal(form.code,' ab2d3f ');
 for(const code of ['ABC','ABC2345','ABI2','ABO2','AB01','AB 2','!!!!'])assert.equal(validRoomCode(code),false,code);
 for(const code of ['AB2D','ZZ99','ABC234'])assert(validRoomCode(code));
});
test('repeated submissions share one active operation; success unlocks the next request',async()=>{
 const gate=createEntryRequest(1000),d=deferred(),accepted=[];let calls=0;
 const run=()=>gate.run(()=>{calls++;return d.promise;},v=>accepted.push(v),async()=>assert.fail(),assert.fail);
 const pending=run();await run();await tick();assert.equal(calls,1);assert(gate.busy);
 d.resolve('ROOM');await pending;assert.deepEqual(accepted,['ROOM']);assert.equal(gate.busy,false);
 await gate.run(async()=>'NEXT',v=>accepted.push(v),async()=>assert.fail(),assert.fail);assert.deepEqual(accepted,['ROOM','NEXT']);
});
test('real service errors remain available and allow retry',async()=>{
 const gate=createEntryRequest(1000),errors=[];const error=new Error('Sala cheia.');
 await gate.run(async()=>{throw error;},assert.fail,async()=>assert.fail(),e=>errors.push(e));assert.deepEqual(errors,[error]);assert.equal(gate.busy,false);
});
test('expired response cannot navigate and cleans up its late room',async()=>{
 const gate=createEntryRequest(10),d=deferred(),errors=[],late=[];
 await gate.run(()=>d.promise,assert.fail,async room=>late.push(room),e=>errors.push(e.message));
 assert.deepEqual(errors,['entry-timeout']);assert.equal(gate.busy,false);
 await gate.run(async()=>'NEW',v=>assert.equal(v,'NEW'),async()=>assert.fail(),assert.fail);
 d.resolve('OLD');await tick();assert.deepEqual(late,['OLD']);
});
test('dispose prevents state callbacks and cleans up a pending successful entry',async()=>{
 const gate=createEntryRequest(1000),d=deferred(),late=[];
 const pending=gate.run(()=>d.promise,assert.fail,async room=>late.push(room),assert.fail);await tick();gate.dispose();await pending;d.resolve('ROOM');await tick();assert.deepEqual(late,['ROOM']);
 await gate.run(async()=>assert.fail(),assert.fail,async()=>assert.fail(),assert.fail);
});
test('menu translations have the same complete set of keys',async()=>{
 const {menuMessages}=await load('../../i18n/menu.ts');
 const keys=Object.keys(menuMessages['pt-BR']).sort();
 for(const messages of Object.values(menuMessages)){assert.deepEqual(Object.keys(messages).sort(),keys);assert(Object.values(messages).every(v=>typeof v==='string'&&v.length>0));}
 assert.equal(menuMessages['pt-BR'].welcome,'Sua próxima jogada começa aqui.');
});

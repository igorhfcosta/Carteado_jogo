import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const source=fs.readFileSync(new URL('./handOrder.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {moveHandCard,reconcileHandOrder}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
test('visual order survives fresh online snapshots, added and removed identities',()=>{
 const snapshot=['number-7-a','number-7-b','joker'];
 const ordered=moveHandCard(snapshot,'number-7-a',2);
 assert.deepEqual(ordered,['number-7-b','joker','number-7-a']);
 assert.deepEqual(snapshot,['number-7-a','number-7-b','joker']);
 assert.deepEqual(reconcileHandOrder(ordered,[...snapshot]),ordered);
 assert.deepEqual(reconcileHandOrder(ordered,['number-7-a','joker','new']),['joker','number-7-a','new']);
 assert.deepEqual(moveHandCard(ordered,'number-7-a',0),snapshot);
 assert.deepEqual(reconcileHandOrder(ordered,[]),[]);
});
test('invalid moves preserve order, duplicate-valued cards remain distinct',()=>{
 const ids=['seven-a','seven-b'];
 assert.deepEqual(moveHandCard(ids,'seven-a',1),['seven-b','seven-a']);
 for(const target of [-1,2])assert.equal(moveHandCard(ids,'seven-a',target),ids);
 assert.equal(moveHandCard(ids,'absent',1),ids);
});

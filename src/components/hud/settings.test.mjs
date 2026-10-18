import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
async function load(file){const source=fs.readFileSync(new URL(file,import.meta.url),'utf8');const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));}
const {toggleDocumentFullscreen}=await load('./fullscreen.ts');
const {createUserPreferences,preferencesKey}=await load('./userPreferences.ts');
test('fullscreen follows the browser confirmation on repeated entry and exit',async()=>{
 const doc={fullscreenElement:null,fullscreenEnabled:true,documentElement:{},async exitFullscreen(){this.fullscreenElement=null;}};
 let accept;doc.documentElement.requestFullscreen=()=>new Promise(resolve=>{accept=()=>{doc.fullscreenElement=doc.documentElement;resolve();};});
 const request=toggleDocumentFullscreen(doc);assert.equal(doc.fullscreenElement,null);accept();assert.equal(await request,true);assert.equal(await toggleDocumentFullscreen(doc),true);assert.equal(doc.fullscreenElement,null);
});
test('unsupported, rejected, and non-confirming fullscreen never produce a false success',async()=>{
 assert.equal(await toggleDocumentFullscreen({fullscreenElement:null,fullscreenEnabled:false,documentElement:{}}),false);
 const doc={fullscreenElement:null,fullscreenEnabled:true,documentElement:{requestFullscreen:async()=>{throw new Error('Denied');}}};
 await assert.rejects(toggleDocumentFullscreen(doc),/Denied/);assert.equal(doc.fullscreenElement,null);
 doc.documentElement.requestFullscreen=async()=>{};assert.equal(await toggleDocumentFullscreen(doc),false);
});
test('language and unified volume use one durable preference record and preserve each other',()=>{
 const storage=new Map(),access={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
 const first=createUserPreferences(access);first.write({language:'es'});first.write({volume:0});assert.equal(storage.size,1);assert(storage.has(preferencesKey));
 const restored=createUserPreferences(access);assert.deepEqual(restored.read(),{language:'es',volume:0});restored.write({volume:.73});assert.equal(restored.read().language,'es');
});
test('invalid stored preferences fall back safely without exposing game state',()=>{
 for(const value of ['{','null','[]','{"language":"xx","volume":"loud"}','{"language":{"toString":4},"volume":null}']){
  const prefs=createUserPreferences({getItem:()=>value,setItem(){}});assert.deepEqual(prefs.read(),{});
 }
 assert.deepEqual(createUserPreferences({getItem:()=>'{"language":"en","volume":8,"turn":300}',setItem(){}}).read(),{language:'en',volume:1});
});
test('preferences remain usable when storage is blocked, subscriptions clean up',()=>{
 const prefs=createUserPreferences({getItem(){throw Error('Blocked');},setItem(){throw Error('Blocked');}}),events=[],source=Symbol();
 const unsubscribe=prefs.subscribe(event=>events.push(event));prefs.write({language:'en',volume:.5},source);assert.deepEqual(prefs.read(),{language:'en',volume:.5});assert.deepEqual(events,[source]);unsubscribe();prefs.write({volume:.2});assert.equal(events.length,1);
});
test('storage refresh updates the one shared record and all translations are complete',async()=>{
 let value='{"language":"en","volume":0.4}';const prefs=createUserPreferences({getItem:()=>value,setItem(_,text){value=text;}});assert.equal(prefs.read().language,'en');value='{"language":"es","volume":0.7}';prefs.refresh();assert.deepEqual(prefs.read(),{language:'es',volume:.7});
 const {settingsMessages}=await load('../../i18n/settings.ts');for(const messages of Object.values(settingsMessages))assert.deepEqual(Object.keys(messages).sort(),Object.keys(settingsMessages.en).sort());
});

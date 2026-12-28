import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {read,validate,ratio,observed,canonical} from '../src/model.mjs';
import {argsFor,unpack} from '../src/mcp.mjs';
const c=await read(new URL('../config/system.json',import.meta.url));
test('starter validates',()=>assert.equal(validate(c).length,20));
test('known WCAG contrast extremes',()=>assert.equal(ratio('#000000','#ffffff'),21));
test('broken aliases fail early',()=>{
  const x=structuredClone(c);x.semantic['text/default'].modes.Light='Primitives/color/missing';assert.throws(()=>validate(x),/Invalid alias/);
});
test('contrast regression fails early',()=>{
  const x=structuredClone(c);x.semantic['text/default'].modes.Light='Primitives/color/neutral/0';assert.throws(()=>validate(x),/Contrast failure/);
});
test('canonical serialization sorts keys',()=>assert.equal(JSON.stringify(canonical({z:1,a:{z:2,b:3}})),'{"a":{"b":3,"z":2},"z":1}'));
test('schema mismatch fails before calling tool',()=>assert.throws(()=>argsFor({name:'use_figma',inputSchema:{properties:{code:{}},required:['fileKey']}},{code:'x'}),/Unsupported MCP schema/));
test('MCP errors fail closed',()=>assert.throws(()=>unpack({isError:true,content:[]}),/MCP error/));
test('JSON content decodes',()=>assert.deepEqual(unpack({content:[{type:'text',text:'{"id":"1:2"}'}]}),{id:'1:2'}));
test('observed alias normalization',()=>{
 const s={collections:{c:{id:'c',name:'Primitives',modes:[{modeId:'m',name:'Base'}]},s:{id:'s',name:'Semantic',modes:[{modeId:'l',name:'Light'}]}},variables:{a:{id:'a',name:'gray',collectionId:'c',type:'COLOR',valuesByMode:{m:{r:0,g:0,b:0,a:1}}},b:{id:'b',name:'text',collectionId:'s',type:'COLOR',valuesByMode:{l:{type:'VARIABLE_ALIAS',id:'a'}}}},styles:{}};
 assert.deepEqual(observed(s).collections.Semantic.tokens.text.modes.Light,{alias:'Primitives/gray'});
});
test('all Figma snippets parse as async function bodies',async()=>{
 const base=new URL('../figma/',import.meta.url);const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
 for(const name of await fs.readdir(base))if(name.endsWith('.js'))assert.doesNotThrow(()=>new AsyncFunction('INPUT','figma',awaitable[name]||'')); 
});
const awaitable={};for(const n of await fs.readdir(new URL('../figma/',import.meta.url)))if(n.endsWith('.js'))awaitable[n]=await fs.readFile(new URL('../figma/'+n,import.meta.url),'utf8');

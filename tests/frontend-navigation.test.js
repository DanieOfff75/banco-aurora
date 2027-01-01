import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const js=readFileSync(new URL('../public/app.js',import.meta.url),'utf8')
  .replace(/^import\s+.*?from\s+['"]\.\/[^'"]+['"];?\s*$/gm,'');
const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const tags=[...html.matchAll(/<section\s+id="(\w+View)"/g)].map(m=>m[1]);

function startup(path='/'){
 const cache=new Map();
 function node(id){
  if(!cache.has(id)){
   const el={id,dataset:{},hidden:false,textContent:'',innerHTML:'',style:{},value:'',
    classList:{add(){},remove(){},toggle(){}},setAttribute(){},scrollIntoView(){},focus(){},
    querySelector(){const child=node(id+'-child');child.disabled=false;return child},querySelectorAll(){return []},replaceChildren(){},addEventListener(){},reset(){},
    elements:new Proxy({kind:{value:'personal'},accountKind:{value:'checking'},wantsCard:{value:'no'}},
      {get(target,key){return target[key]||(target[key]={value:'',addEventListener(){},removeEventListener(){}})}})};
   cache.set(id,el);
  }
  return cache.get(id);
 }
 const tabs=['registration','deposits','accounts','cards','credits','merchants','contracts'].map(x=>Object.assign(node('tab-'+x),{dataset:{staffSection:x}}));
 const panels=tabs.map(t=>Object.assign(node('panel-'+t.dataset.staffSection),{dataset:{section:t.dataset.staffSection}}));
 const views=tags.map(node);
 const document={
  documentElement:{dataset:{theme:'dark'}},
  querySelector(s){return node(s[0]==='#'?s.slice(1):s)},
  getElementById(id){return node(id)},
  querySelectorAll(s){return s==='.staff-tab'?tabs:s==='.staff-panel'?panels:s==='.view'?views:[]},
  addEventListener(){},createElement(){return node('new')}
 };
 const location={pathname:path,search:''};
 const history={pushState(_state,_unused,destination){location.pathname=destination.split('?')[0];location.search=destination.includes('?')?'?'+destination.split('?')[1]:''},
  replaceState(...args){this.pushState(...args)}};
 const window={scrollTo(){},addEventListener(){},location};
 const context={document,window,location,history,localStorage:{setItem(){},getItem(){return null}},
  URLSearchParams,setTimeout(){},clearTimeout(){},fetch:async()=>({ok:false,json:async()=>({error:'No active session'})}),
  configureReceipts:()=>({open:async()=>({})}),initAuroraContracts:()=>({loadClient:async()=>{},loadStaff:async()=>{},open:async()=>{}}),FormData:class {},crypto:{randomUUID:()=>''},console};
 vm.runInNewContext(js,context,{timeout:2000});
 return {node,tabs,panels,views,location};
}

test('checkout login control exists in the static page before event binding',()=>{
 assert.match(html,/id="checkoutLogin"/);
});

test('Aurora SPA boots without throwing, and all navigation handlers exist',()=>{
 const app=startup('/');
 assert.equal(typeof app.node('loginNav').onclick,'function');
 assert.equal(typeof app.node('heroLogin').onclick,'function');
 assert.equal(typeof app.node('checkoutLogin').onclick,'function');
 assert.ok(app.tabs.every(t=>typeof t.onclick==='function'));
});
test('login button navigates to the customer login screen',()=>{
 const app=startup('/');
 app.node('loginNav').onclick();
 assert.equal(app.location.pathname,'/login');
 assert.equal(app.node('loginView').hidden,false);
 assert.equal(app.node('homeView').hidden,true);
});
test('direct branch URL displays staff-only login and branch sections switch',()=>{
 const app=startup('/access/admin');
 assert.equal(app.node('loginTitle').textContent,'Acceso de operadores');
 app.tabs[2].onclick();
 assert.equal(app.panels.filter(p=>!p.hidden).length,1);
 assert.equal(app.panels[2].hidden,false);
});
test('checkout URL displays checkout screen, not the public home',()=>{
 const app=startup('/checkout/01234567-89ab-4cde-8fab-0123456789ab');
 assert.equal(app.node('checkoutView').hidden,false);
 assert.equal(app.node('homeView').hidden,true);
});

test('branch contract archive keeps the other panels hidden',()=>{
 const app=startup('/access/admin');
 app.tabs[6].onclick();
 assert.equal(app.panels.filter(p=>!p.hidden).length,1);
 assert.equal(app.panels[6].hidden,false);
});

import assert from 'node:assert/strict';
const base=process.env.STOCKPILOT_URL||'http://127.0.0.1:5096';
async function call(path,method='GET',body,token,expected=200){
 const r=await fetch(base+'/api'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 const t=await r.text();assert.equal(r.status,expected,path+' '+t);return r.headers.get('content-type')?.includes('json')?JSON.parse(t):t
}
const health=await call('/health');
if(health.mode==='readonly'){assert.ok((await call('/snapshot')).products.length);await call('/auth/login','POST',{email:'manager@stockpilot.test',password:'StockDemo123!'},null,403);await call('/movements','POST',{},null,403);console.log('Read-only demo passed');process.exit(0)}
await call('/snapshot','GET',undefined,null,401);
await call('/auth/login','POST',{email:'manager@stockpilot.test',password:'wrong'},null,401);
const login=e=>call('/auth/login','POST',{email:e,password:'StockDemo123!'});
const manager=(await login('manager@stockpilot.test')).token, worker=(await login('warehouse@stockpilot.test')).token;
const p={sku:'TEST-'+Date.now(),name:'Test cable',supplier:'Test supply',location:'F-01',category:'Accessories',costOre:10000,reorder:4};
await call('/products','POST',p,worker,403);
const {id}=await call('/products','POST',p,manager,201);
await call('/products','POST',p,manager,400);
const move=(type,quantity,token=worker,expected=201)=>call('/movements','POST',{productId:id,type,quantity,reference:'TEST-01',notes:'API smoke'},token,expected);
assert.equal((await move('Receipt',10)).quantity,10);
await move('Issue',11,worker,400);
assert.equal((await move('Issue',3)).quantity,7);
await move('Stock count',0,worker,403);
await call('/products/'+id,'DELETE',undefined,manager,400);
assert.equal((await move('Stock count',0,manager)).quantity,0);
await call('/products/'+id,'PUT',{...p,name:'Updated test cable'},manager);
await call('/products/'+id,'DELETE',undefined,manager);
await move('Receipt',1,worker,404);
const s=await call('/snapshot','GET',undefined,manager);assert.equal(s.products.find(x=>x.id===id).active,0);assert.equal(s.movements.filter(m=>m.productId===id).length,3);assert.equal(s.movements.filter(m=>m.productId===id).reduce((a,m)=>a+m.delta,0),0);
assert.ok((await call('/reports/stock','GET',undefined,manager)).includes('Updated test cable'));
assert.ok((await call('/reports/movements','GET',undefined,worker)).includes('TEST-01'));
await call('/reports/movements?from=2027-02-01&to=2027-01-01','GET',undefined,worker,400);
await call('/auth/logout','POST',undefined,worker);
await call('/snapshot','GET',undefined,worker,401);
console.log('API smoke passed: login, permissions, SKU uniqueness, receipt/issue/count, no negative stock, product editing/archive, movement audit, CSV, logout.');

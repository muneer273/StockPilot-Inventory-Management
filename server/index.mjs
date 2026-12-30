import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
import {mkdirSync,existsSync,readFileSync,statSync} from 'node:fs';
import {dirname,resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {categories,productInput,calculateStock,string,csvCell} from './rules.mjs';
const root=dirname(dirname(fileURLToPath(import.meta.url)));
const mode=process.env.STOCKPILOT_MODE||'local';
if(!['local','readonly'].includes(mode))throw Error('Invalid STOCKPILOT_MODE');
const host=process.env.HOST||(mode==='local'?'127.0.0.1':'0.0.0.0');
if(mode==='local'&&!['127.0.0.1','localhost','::1'].includes(host))throw Error('Local demo must bind to loopback only.');
const port=Number(process.env.PORT||5096);
const dbfile=process.env.STOCKPILOT_DB||resolve(root,'data',mode+'.db');
if(dbfile!==':memory:')mkdirSync(dirname(dbfile),{recursive:true});
const db=new DatabaseSync(dbfile);
db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL UNIQUE,role TEXT NOT NULL CHECK(role IN ('Manager','Warehouse')),salt TEXT NOT NULL,hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products(id INTEGER PRIMARY KEY,sku TEXT NOT NULL UNIQUE,name TEXT NOT NULL,category TEXT NOT NULL,supplier TEXT NOT NULL,location TEXT NOT NULL,costOre INTEGER NOT NULL CHECK(costOre>=0),reorder INTEGER NOT NULL CHECK(reorder>=0),quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity>=0),active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS movements(id INTEGER PRIMARY KEY,productId INTEGER NOT NULL REFERENCES products(id),type TEXT NOT NULL,delta INTEGER NOT NULL,after INTEGER NOT NULL,reference TEXT NOT NULL,notes TEXT NOT NULL,userName TEXT NOT NULL,createdAt TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS movement_product ON movements(productId,createdAt);`);
const password='StockDemo123!';
function passwordHash(p,salt){return scryptSync(p,salt,64).toString('hex')}
function transaction(fn){db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}
function seed(){
 if(db.prepare('SELECT COUNT(*) n FROM users').get().n)return;
 transaction(()=>{
 for(const [name,email,role] of [['Alex Morgan','manager@stockpilot.test','Manager'],['Sofia Chen','warehouse@stockpilot.test','Warehouse']]){
 const salt=randomBytes(16).toString('hex');db.prepare('INSERT INTO users(name,email,role,salt,hash) VALUES(?,?,?,?,?)').run(name,email,role,salt,passwordHash(mode==='local'?password:randomBytes(30).toString('hex'),salt))}
 const rows=[
 ['ELE-001','USB-C docking station','Electronics','Nordic Tech','A-01',89900,12,48],
 ['ELE-002','Wireless keyboard','Electronics','Nordic Tech','A-02',39900,15,8],
 ['ELE-003','27-inch monitor','Electronics','Nordic Tech','A-03',219900,8,23],
 ['ACC-001','USB-C cable 2 m','Accessories','Connect Supply','B-01',12900,25,92],
 ['ACC-002','Laptop sleeve 15 inch','Accessories','Connect Supply','B-02',24900,10,6],
 ['ACC-003','Wireless mouse','Accessories','Connect Supply','B-03',27900,15,0],
 ['OFF-001','A4 copy paper','Office supplies','Paper & Co','C-01',6990,30,120],
 ['OFF-002','Whiteboard marker set','Office supplies','Paper & Co','C-02',8900,10,17],
 ['OFF-003','Desk notebook','Office supplies','Paper & Co','C-03',4900,15,64],
 ['PKG-001','Shipping box medium','Packaging','PackNord','D-01',1590,40,32],
 ['PKG-002','Packing tape roll','Packaging','PackNord','D-02',2990,30,95],
 ['TLS-001','Precision screwdriver kit','Tools','ToolWorks','E-01',34900,6,11]];
 rows.forEach((r,i)=>{
 const id=Number(db.prepare('INSERT INTO products(sku,name,category,supplier,location,costOre,reorder) VALUES(?,?,?,?,?,?,?)').run(...r.slice(0,7)).lastInsertRowid);
 const initial=r[7]+(i%4+1)*3;
 const date=new Date(Date.now()-(6-i%6)*86400000-3600000*i).toISOString();
 db.prepare('INSERT INTO movements(productId,type,delta,after,reference,notes,userName,createdAt) VALUES(?,?,?,?,?,?,?,?)').run(id,'Receipt',initial,initial,'PO-'+(2400+i),'Initial stock receipt','Alex Morgan',date);
 const delta=r[7]-initial;
 db.prepare('INSERT INTO movements(productId,type,delta,after,reference,notes,userName,createdAt) VALUES(?,?,?,?,?,?,?,?)').run(id,'Issue',delta,r[7],'SO-'+(1800+i),'Order fulfilment','Sofia Chen',new Date(Date.now()-(i%5)*86400000-1800000*i).toISOString());
 db.prepare('UPDATE products SET quantity=? WHERE id=?').run(r[7],id);
 });
 });
}
seed();
const sessions=new Map(), attempts=new Map();
function hashToken(t){return createHash('sha256').update(t).digest('hex')}
function user(req){const header=req.headers.authorization||'';if(!header.startsWith('Bearer '))return null;const key=hashToken(header.slice(7));const s=sessions.get(key);if(!s||s.expires<Date.now()){sessions.delete(key);return null}return s.user}
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value))}
function error(res,status,message){json(res,status,{error:message})}
async function body(req){let size=0;const chunks=[];for await(const b of req){size+=b.length;if(size>32768)throw Object.assign(Error('Request too large.'),{status:413});chunks.push(b)}try{const x=JSON.parse(Buffer.concat(chunks).toString()||'{}');if(!x||typeof x!=='object'||Array.isArray(x))throw Error();return x}catch{throw Error('Invalid JSON request.')}}
function products(){return db.prepare('SELECT * FROM products ORDER BY name').all()}
function movements(){return db.prepare('SELECT m.*,p.name productName,p.sku FROM movements m JOIN products p ON p.id=m.productId ORDER BY m.createdAt DESC,m.id DESC').all()}
function snapshot(){return {mode,products:products(),movements:movements(),categories}}
function login(req,res,p){
 const ip=req.socket.remoteAddress||'local';let limit=attempts.get(ip);if(!limit||limit.until<Date.now()){limit={n:0,until:Date.now()+60000};attempts.set(ip,limit)}
 if(++limit.n>20)return error(res,429,'Too many attempts. Try again in a minute.');
 if(typeof p.email!=='string'||typeof p.password!=='string'||p.password.length>128)return error(res,400,'Enter email and password.');
 const row=db.prepare('SELECT * FROM users WHERE email=?').get(p.email.trim().toLowerCase());
 if(!row||!timingSafeEqual(Buffer.from(row.hash,'hex'),Buffer.from(passwordHash(p.password,row.salt),'hex')))return error(res,401,'Invalid email or password.');
 const u={id:row.id,name:row.name,role:row.role};const token=randomBytes(32).toString('hex');
 for(const [key,s] of sessions)if(s.expires<Date.now())sessions.delete(key);
 sessions.set(hashToken(token),{user:u,expires:Date.now()+8*3600000});json(res,200,{token,user:u});
}
function csv(res,filename,header,rows){res.writeHead(200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="'+filename+'"','Cache-Control':'no-store'});res.end([header.map(csvCell).join(','),...rows.map(row=>row.map(csvCell).join(','))].join('\r\n'))}
const assets=resolve(root,'client','dist');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.ico':'image/x-icon','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost'),path=url.pathname,method=req.method;
 if(!path.startsWith('/api/')){
 if(method!=='GET'&&method!=='HEAD')return error(res,405,'Method not allowed.');
 const file=resolve(assets,'.'+decodeURIComponent(path));
 if(!(file===assets||file.startsWith(assets+sep)))return error(res,403,'Forbidden.');
 const actual=existsSync(file)&&statSync(file).isFile()?file:!extname(path)?resolve(assets,'index.html'):null;
 if(!actual||!existsSync(actual))return error(res,404,'Frontend missing or file not found. Run npm run build.');
 res.writeHead(200,{'Content-Type':mime[extname(actual)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});return res.end(method==='HEAD'?undefined:readFileSync(actual));
 }
 if(path==='/api/health'&&method==='GET')return json(res,200,{status:'ok',mode});
 if(mode==='readonly'&&method!=='GET')return error(res,403,'Public demo is read-only.');
 if(path==='/api/auth/login'&&method==='POST')return login(req,res,await body(req));
 const u=user(req);if(mode==='local'&&!u)return error(res,401,'Sign in first.');
 if(path==='/api/auth/logout'&&method==='POST'){sessions.delete(hashToken(req.headers.authorization.slice(7)));return json(res,200,{ok:true})}
 if(path==='/api/me'&&method==='GET')return json(res,200,{user:u});
 if(path==='/api/snapshot'&&method==='GET')return json(res,200,snapshot());
 if(path==='/api/reports/stock'&&method==='GET')return csv(res,'stockpilot-stock.csv',['SKU','Product','Category','Supplier','Location','Quantity','Reorder level','Unit cost NOK','Stock value NOK','Active'],products().map(p=>[p.sku,p.name,p.category,p.supplier,p.location,p.quantity,p.reorder,(p.costOre/100).toFixed(2),(p.costOre*p.quantity/100).toFixed(2),p.active?'Yes':'No']));
 if(path==='/api/reports/movements'&&method==='GET'){
 const from=url.searchParams.get('from')||'',to=url.searchParams.get('to')||'';
 if((from&&!/^\d{4}-\d{2}-\d{2}$/.test(from))||(to&&!/^\d{4}-\d{2}-\d{2}$/.test(to))||(from&&to&&from>to))return error(res,400,'Choose valid report dates.');
 return csv(res,'stockpilot-movements.csv',['Date UTC','SKU','Product','Type','Change','Balance','Reference','User'],movements().filter(m=>(!from||m.createdAt.slice(0,10)>=from)&&(!to||m.createdAt.slice(0,10)<=to)).map(m=>[m.createdAt,m.sku,m.productName,m.type,m.delta,m.after,m.reference,m.userName]));}
 if(path==='/api/products'&&method==='POST'){
 if(u?.role!=='Manager')return error(res,403,'Manager access required.');
 const p=productInput(await body(req));
 if(db.prepare('SELECT id FROM products WHERE sku=?').get(p.sku))return error(res,400,'SKU already exists.');
 const result=db.prepare('INSERT INTO products(sku,name,category,supplier,location,costOre,reorder) VALUES(?,?,?,?,?,?,?)').run(p.sku,p.name,p.category,p.supplier,p.location,p.costOre,p.reorder);
 return json(res,201,{id:Number(result.lastInsertRowid)});
 }
 const match=path.match(/^\/api\/products\/(\d+)$/);
 if(match&&(method==='PUT'||method==='DELETE')){
 if(u?.role!=='Manager')return error(res,403,'Manager access required.');
 const id=Number(match[1]),p=db.prepare('SELECT * FROM products WHERE id=?').get(id);if(!p)return error(res,404,'Product not found.');
 if(method==='DELETE'){
 if(p.quantity!==0)return error(res,400,'Only products with zero stock can be archived.');
 db.prepare('UPDATE products SET active=0 WHERE id=?').run(id);return json(res,200,{id});
 }
 const input=productInput(await body(req));
 if(db.prepare('SELECT id FROM products WHERE sku=? AND id!=?').get(input.sku,id))return error(res,400,'SKU already exists.');
 db.prepare('UPDATE products SET sku=?,name=?,category=?,supplier=?,location=?,costOre=?,reorder=? WHERE id=?').run(input.sku,input.name,input.category,input.supplier,input.location,input.costOre,input.reorder,id);
 return json(res,200,{id});
 }
 if(path==='/api/movements'&&method==='POST'){
 const input=await body(req);
 if(!Number.isSafeInteger(input.productId)||!string(input.reference,60)||typeof input.notes!=='string'||input.notes.length>300)return error(res,400,'Product and reference required; notes max 300 characters.');
 if(input.type==='Stock count'&&u?.role!=='Manager')return error(res,403,'Manager access required for stock counts.');
 const result=transaction(()=>{
 const p=db.prepare('SELECT * FROM products WHERE id=? AND active=1').get(input.productId);if(!p)throw Object.assign(Error('Active product not found.'),{status:404});
 const {delta,next}=calculateStock(p.quantity,input.type,input.quantity);
 db.prepare('UPDATE products SET quantity=? WHERE id=?').run(next,p.id);
 const r=db.prepare('INSERT INTO movements(productId,type,delta,after,reference,notes,userName,createdAt) VALUES(?,?,?,?,?,?,?,?)').run(p.id,input.type,delta,next,input.reference.trim(),input.notes.trim(),u.name,new Date().toISOString());
 return {id:Number(r.lastInsertRowid),quantity:next};
 });
 return json(res,201,result);
 }
 return error(res,404,'Endpoint not found.');
 }catch(e){if(res.headersSent){res.end();return}if(e.code?.startsWith('SQLITE')){console.error(e);return error(res,500,'Database error.')}return error(res,e.status||400,e.message||'Request failed.')}
});
server.listen(port,host,()=>console.log('StockPilot running at http://'+host+':'+port+' ('+mode+')'));

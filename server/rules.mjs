export const categories=['Electronics','Office supplies','Packaging','Tools','Accessories','Other'];
export const types=['Receipt','Issue','Stock count'];
export function string(value,max=80){return typeof value==='string'&&value.trim().length>0&&value.trim().length<=max?value.trim():null}
export function int(value,min=0,max=100000000){return Number.isSafeInteger(value)&&value>=min&&value<=max}
export function productInput(p){
 const sku=string(p.sku,30)?.toUpperCase(), name=string(p.name), supplier=string(p.supplier), location=string(p.location,40);
 if(!sku||!/^[-A-Z0-9_]+$/.test(sku)||!name||!supplier||!location||!categories.includes(p.category)||!int(p.costOre,0,100000000)||!int(p.reorder,0,1000000)) throw Error('Valid SKU, name, category, supplier, location, unit cost and reorder level are required.');
 return {sku,name,supplier,location,category:p.category,costOre:p.costOre,reorder:p.reorder};
}
export function calculateStock(current,type,quantity){
 if(!types.includes(type)||!int(quantity,type==='Stock count'?0:1,1000000))throw Error('Enter a valid movement quantity.');
 const delta=type==='Receipt'?quantity:type==='Issue'?-quantity:quantity-current;
 const next=current+delta;
 if(next<0)throw Error('Not enough stock available.');
 if(next>1000000)throw Error('Stock exceeds the supported maximum.');
 if(delta===0)throw Error('No stock change is needed.');
 return {delta,next};
}
export function csvCell(v){let s=String(v??'');if(/^[=+\-@\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}

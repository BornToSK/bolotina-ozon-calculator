import {raiseStorefrontPrice} from '../calculation/storefrontPrice';
import {decodeReferenceLink} from './referenceLink';
import {gunzipSync,strFromU8} from 'fflate';
import {storageKey,validateSaved} from './storage';

// The decryption key lives in the URL fragment and is never sent to Pages.
export async function restoreSharedSnapshot(fragment:string,ermosh:boolean){
 const params=new URLSearchParams(fragment.slice(1));
 if(!ermosh){
  const keyText=params.get('bolotinaSnapshot');
  if(!keyText)return;
  const marker=storageKey+':snapshot:2026-12-04';
  const fullSourceMarker=marker+':full-source';
  const raisePrices=params.get('apply')==='storefront100';
  const applyMarker=raisePrices?marker+':storefront100':params.get('apply')==='dec4'?fullSourceMarker+':direct':fullSourceMarker;
  const prior=localStorage.getItem(storageKey);
  if(!localStorage.getItem(applyMarker)||!prior){
   let snapshot=await readSnapshot(keyText,'bolotina-20261204.bin');
   if(raisePrices){

    if(prior){
     const raw=JSON.parse(prior);
     if(raw.products?.length)snapshot=validateSaved(raw);
    }
    if(snapshot.appliedStorefrontIncrease!==applyMarker){
     snapshot={...snapshot,appliedStorefrontIncrease:applyMarker,products:snapshot.products.map(product=>raiseStorefrontPrice(product,snapshot.tariff,100))};
    }
   }
   if(prior)localStorage.setItem(applyMarker+':backup',prior);
   localStorage.setItem(storageKey,JSON.stringify(snapshot));
   localStorage.setItem(storageKey+'-additions-2026-10-09','applied');
   localStorage.setItem(marker,'1');
   localStorage.setItem(fullSourceMarker,'1');
   localStorage.setItem(applyMarker,'1');
   if(raisePrices)localStorage.setItem(fullSourceMarker+':direct','1');
  }
  history.replaceState(null,'',location.pathname+location.search);
  return;
 }
 const keyText=new URLSearchParams(fragment.slice(1)).get('ermoshSnapshot');
 if(!keyText)return;
 const storage=storageKey+':ermosh', marker=storage+':snapshot:v1476';
 const prior=localStorage.getItem(storage);
 if(!localStorage.getItem(marker)||!prior){
  const data=await readSnapshot(keyText,'ermosh-v1476.bin');
  if(prior){
   await archiveErmosh(marker,prior);
   const saved=JSON.parse(prior);
   const names=new Map<string,string>(saved.products?.map((p:{sku:string,name:string})=>[p.sku,p.name])??[]);
   for(const p of data.products)p.name=names.get(p.sku)||p.name;
   const available=new Set(data.products.map(p=>p.sku));
   data.markedSkus=[...new Set<string>([...(saved.markedSkus??[]),...(data.markedSkus??[])])].filter(k=>available.has(k));
  }
  localStorage.setItem(storage,JSON.stringify(data));
  localStorage.setItem(marker,'1');
 }
 history.replaceState(null,'',location.pathname+location.search);
}

async function readSnapshot(keyText:string,file:string){
 const keyBytes=Uint8Array.from(atob(keyText.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const key=await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['decrypt']);
 const response=await fetch(import.meta.env.BASE_URL+'snapshots/'+file);
 if(!response.ok)throw Error('Не удалось скачать расчёт');
 const bytes=new Uint8Array(await response.arrayBuffer());
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12));
 return validateSaved(JSON.parse(strFromU8(gunzipSync(new Uint8Array(plain)))));
}

export async function loadBolotinaReference(link:string){
 const config=decodeReferenceLink(link);
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(config)));
 const key=btoa(String.fromCharCode(...new Uint8Array(digest)));
 try{return await readSnapshot(key,'bolotina-source-20261204.bin');}
 catch(e){if(e instanceof DOMException&&e.name==='OperationError')throw Error('Вставьте ссылку исходного расчёта Болотиной от 04.12.2026');throw e;}
}
async function archiveErmosh(marker:string,prior:string){
 const db=await new Promise<IDBDatabase>((resolve,reject)=>{
  const req=indexedDB.open('ermosh-backups',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('copies');
  req.onsuccess=()=>resolve(req.result);
  req.onerror=()=>reject(req.error);
 });
 try{
  const copies=Object.keys(localStorage).filter(k=>k.startsWith(storageKey+':ermosh:')&&(k.endsWith(':backup')||k.includes(':before-'))).map(k=>[k,localStorage.getItem(k)!]);
  await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction('copies','readwrite');
   tx.oncomplete=()=>resolve();
   tx.onabort=()=>reject(tx.error);
   const store=tx.objectStore('copies');
   const stamp=Date.now();
   store.put(prior,marker+':'+stamp);
   for(const [key,value] of copies)store.put(value,key+':'+stamp);
  });
  for(const [key,value] of copies)if(localStorage.getItem(key)===value)localStorage.removeItem(key);
 }finally{db.close();}
}

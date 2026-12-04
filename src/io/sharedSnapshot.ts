import {gunzipSync,strFromU8} from 'fflate';
import {storageKey,validateSaved} from './storage';

// The decryption key lives in the URL fragment and is never sent to Pages.
export async function restoreSharedSnapshot(fragment:string,ermosh:boolean){
 const params=new URLSearchParams(fragment.slice(1));
 if(!ermosh){
  const keyText=params.get('bolotinaSnapshot');
  if(!keyText)return;
  const marker=storageKey+':snapshot:2026-12-04';
  const priceMarker=marker+':verified-prices';
  const prior=localStorage.getItem(storageKey);
  if(!localStorage.getItem(priceMarker)||!prior){
   const snapshot=await readSnapshot(keyText,'bolotina-20261204.bin');
   let existing;
   if(prior){
    try{existing=validateSaved(JSON.parse(prior));}
    catch{/* Unreadable local data is still backed up before loading. */}
   }
   let data=snapshot;
   if(existing&&localStorage.getItem(marker)){
    const sourcePrices=new Map(snapshot.products.map(p=>[p.sku,p.sellerPrice]));
    data={...existing,products:existing.products.map(p=>{
     const sellerPrice=sourcePrices.get(p.sku);
     return sellerPrice===undefined||sellerPrice===p.sellerPrice?p:{...p,sellerPrice};
    })};
   }else if(existing){
    const names=new Map(existing.products.map(p=>[p.sku,p.name]));
    data.products=data.products.map(p=>({...p,name:names.get(p.sku)||p.name}));
    const available=new Set(data.products.map(p=>p.sku));
    data.markedSkus=[...new Set([...(data.markedSkus??[]),...(existing.markedSkus??[]).filter(sku=>available.has(sku))])];
   }
   if(prior)localStorage.setItem((localStorage.getItem(marker)?priceMarker:marker)+':backup',prior);
   localStorage.setItem(storageKey,JSON.stringify(data));
   localStorage.setItem(storageKey+'-additions-2026-10-09','applied');
   localStorage.setItem(marker,'1');
   localStorage.setItem(priceMarker,'1');
  }
  history.replaceState(null,'',location.pathname+location.search);
  return;
 }
 const keyText=new URLSearchParams(fragment.slice(1)).get('ermoshSnapshot');
 if(!keyText)return;
 const storage=storageKey+':ermosh', marker=storage+':snapshot:2026-12-03';
 const marksMarker=marker+':motivation-v2';
 if(!localStorage.getItem(marksMarker)||!localStorage.getItem(storage)){
  const data=await readSnapshot(keyText,'ermosh-20261203.bin?v=2');
  const prior=localStorage.getItem(storage);
  if(prior&&localStorage.getItem(marker)){
   const existing=validateSaved(JSON.parse(prior));
   const available=new Set(existing.products.map(p=>p.sku));
   existing.markedSkus=[...new Set([...(existing.markedSkus??[]),...(data.markedSkus??[]).filter(sku=>available.has(sku))])];
   localStorage.setItem(storage,JSON.stringify(existing));
  }else{
   if(prior)localStorage.setItem(marker+':backup',prior);
  localStorage.setItem(storage,JSON.stringify(data));
  }
  localStorage.setItem(marker,'1');
  localStorage.setItem(marksMarker,'1');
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

import {gunzipSync,strFromU8} from 'fflate';
import {storageKey,validateSaved} from './storage';

// The decryption key lives in the URL fragment and is never sent to Pages.
export async function restoreSharedSnapshot(fragment:string){
 const keyText=new URLSearchParams(fragment.slice(1)).get('ermoshSnapshot');
 if(!keyText)return;
 const storage=storageKey+':ermosh', marker=storage+':snapshot:2026-12-03';
 const marksMarker=marker+':motivation-v2';
 if(!localStorage.getItem(marksMarker)||!localStorage.getItem(storage)){
  const keyBytes=Uint8Array.from(atob(keyText.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const key=await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['decrypt']);
  const response=await fetch(import.meta.env.BASE_URL+'snapshots/ermosh-20261203.bin?v=2');
  if(!response.ok)throw Error('Не удалось скачать расчёт');
  const bytes=new Uint8Array(await response.arrayBuffer());
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12));
  const data=validateSaved(JSON.parse(strFromU8(gunzipSync(new Uint8Array(plain)))));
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

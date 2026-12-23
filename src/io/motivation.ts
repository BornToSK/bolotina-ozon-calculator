import hashes from '../data/ermoshMotivation.json';
import {storageKey,validateSaved} from './storage';

export async function updateMotivation(){
 const key=storageKey+':ermosh';
 const raw=localStorage.getItem(key);
 if(!raw)return;
 const saved=validateSaved(JSON.parse(raw)) as ReturnType<typeof validateSaved>&{motivationVersion?:string};
 const version='1476-'+hashes.length;
 if(saved.motivationVersion===version)return;
 const targets=new Set(hashes);
 const marked=new Set(saved.markedSkus);
 await Promise.all(saved.products.map(async ({sku})=>{
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sku));
  const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
  if(targets.has(hash))marked.add(sku);
 }));
 if(localStorage.getItem(key)!==raw)return;
 localStorage.setItem(key,JSON.stringify({...saved,markedSkus:[...marked],motivationVersion:version}));
}

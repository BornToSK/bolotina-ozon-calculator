import {decodeReferenceLink,referenceProducts,appendNewProducts} from './referenceLink';
import {storageKey,validateSaved} from './storage';
import {defaultTariff} from '../calculation/tariffs';
import {defaultSettings} from './productDefaults';
import {calculate} from '../calculation/unitEconomics';
import {upperVolume} from '../calculation/ozonLogistics';
import type {SavedCalculation} from '../calculation/types';

export async function restoreTestSnapshot(fragment:string){
 const keyText=new URLSearchParams(fragment.slice(1)).get('testSnapshot');
 if(!keyText)return;
 const keyBytes=Uint8Array.from(atob(keyText.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 const key=await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['decrypt']);
 const response=await fetch(new URL('snapshots/test-20261209.b64',new URL(import.meta.env.BASE_URL,location.origin)),{cache:'no-store'});
 if(!response.ok)throw Error('Не удалось скачать расчёт');
 const bytes=Uint8Array.from(atob((await response.text()).trim()),c=>c.charCodeAt(0));
 const plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12)));
 let binary='';
 for(const byte of plain)binary+=String.fromCharCode(byte);
 const config=decodeReferenceLink('https://example.invalid/#gzdata='+btoa(binary));
 return importTestConfig(config);
}

export function restoreTestSource(fragment:string){
 const value=new URLSearchParams(fragment.slice(1)).get('testSource');
 if(!value)throw Error('Нет данных для импорта');
 return importTestConfig(decodeReferenceLink('https://example.invalid/#gzdata='+encodeURIComponent(value.replace(/ /g,'+'))));
}

function importTestConfig(config:ReturnType<typeof decodeReferenceLink>){
 const storage=storageKey+':test',marker=storage+':snapshot:2026-12-09';
 const raw=localStorage.getItem(storage);
 if(localStorage.getItem(marker)&&raw){const parsed=JSON.parse(raw);if(parsed.products?.length){history.replaceState(null,'',location.pathname+location.search);return;}}
 const baseline:SavedCalculation={calculatorVersion:'1.0.0',name:'Тест',savedAt:new Date().toISOString(),products:[],settings:{...defaultSettings,targetMargin:15,yellowMargin:10},tariff:defaultTariff,tariffVersion:defaultTariff.version};
 const prior=raw&&JSON.parse(raw).products?.length?validateSaved(JSON.parse(raw)):baseline;
 // Keep the original encrypted source available only in the user's browser.
 // The existing October tariff does not model November trusted SC dispatch; map to ordinary SC and the 18h time band.
 const incoming=referenceProducts(config,config.rows.length,prior.tariff).map((p,i)=>{
  const row=config.rows[i],profile=config.globals.profiles[Number(row['in-profile'])];
  const exact=Number(row['in-volx']);
  const band=prior.tariff.volumes.find(v=>upperVolume(v)>=exact);
  if(Number.isFinite(exact)&&exact>0&&band){p.volumeLiters=exact;p.volumeBand=band;}
  if(p.fbsPoint==='sc_trust'&&!(p.fbsPoint in prior.tariff.FBS.intake)){p.fbsPoint='sc';const hours=Number(profile.fbsNovTime);if(Number.isFinite(hours)&&hours>0)p.fbsSpeed=hours<=12?'12h':hours<=24?'12_24h':hours<=36?'24_36h':hours<=48?'36_48h':'48h';}
  return p;
 });
 const merged=appendNewProducts(prior.products,incoming);
 const next=validateSaved({...prior,products:merged.products,savedAt:new Date().toISOString()});
 next.products.forEach(p=>calculate(p,next.tariff));
 if(raw)localStorage.setItem(marker+':backup',raw);
 localStorage.setItem(marker+':source',JSON.stringify(config));
 localStorage.setItem(storage,JSON.stringify(next));
 localStorage.setItem(marker,'1');
 history.replaceState(null,'',location.pathname+location.search);
}

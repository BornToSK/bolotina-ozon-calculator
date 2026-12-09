import type {SavedCalculation} from '../calculation/types';
import {storageKey,validateSaved} from './storage';

const stateKey='calculation';
let connection:Promise<IDBDatabase>|undefined;
function openDatabase():Promise<IDBDatabase>{
 if(!connection){
  connection=new Promise((resolve,reject)=>{
   const request=indexedDB.open('ozon-test-calculation',1);
   request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('records'))request.result.createObjectStore('records');};
   request.onsuccess=()=>{const database=request.result;database.onversionchange=()=>{database.close();connection=undefined;};resolve(database);};
   request.onerror=()=>reject(request.error??Error('Не удалось открыть IndexedDB'));
   request.onblocked=()=>reject(Error('Хранилище занято другой вкладкой.'));
  });
  void connection.catch(()=>{connection=undefined;});
 }
 return connection;
}
export async function readTestRecord(key:string):Promise<unknown>{
 const database=await openDatabase();
 return new Promise((resolve,reject)=>{
  const transaction=database.transaction('records','readonly');
  const request=transaction.objectStore('records').get(key);
  transaction.oncomplete=()=>resolve(request.result);
  transaction.onabort=()=>reject(transaction.error??Error('Не удалось прочитать расчёт'));
  transaction.onerror=()=>reject(transaction.error??Error('Не удалось прочитать расчёт'));
 });
}
export async function writeTestRecords(entries:ReadonlyArray<readonly [string,unknown]>):Promise<void>{
 const database=await openDatabase();
 return new Promise((resolve,reject)=>{
  const transaction=database.transaction('records','readwrite');
  const store=transaction.objectStore('records');
  transaction.oncomplete=()=>resolve();
  transaction.onabort=()=>reject(transaction.error??Error('Не удалось сохранить расчёт'));
  transaction.onerror=()=>reject(transaction.error??Error('Не удалось сохранить расчёт'));
  for(const [key,value] of entries)store.put(value,key);
 });
}
export async function readTestCalculation():Promise<SavedCalculation|undefined>{
 const current=await readTestRecord(stateKey);
 if(current!==undefined){
  const saved=current as SavedCalculation;
  if(Array.isArray(saved.products)&&saved.products.length===0)return saved;
  return validateSaved(current);
 }
 let raw:string|null=null;
 try{raw=localStorage.getItem(storageKey+':test');}catch{/* Storage may be disabled. */}
 if(raw){
  const parsed=JSON.parse(raw) as SavedCalculation;
  if(Array.isArray(parsed.products)&&parsed.products.length){
   const saved=validateSaved(parsed);
   await writeTestRecords([[stateKey,saved]]);
   return saved;
  }
 }
 return undefined;
}
export function saveTestCalculation(state:SavedCalculation){
 return writeTestRecords([[stateKey,state]]);
}
export function saveTestBackup(key:string,state:SavedCalculation){
 return writeTestRecords([[key,state]]);
}
export function saveTestImport(state:SavedCalculation,prior:SavedCalculation|undefined,source:unknown,marker:string){
 const entries:Array<[string,unknown]>=[[stateKey,state],[marker,true],[marker+':source',source]];
 if(prior?.products.length)entries.push([marker+':backup',prior]);
 return writeTestRecords(entries);
}

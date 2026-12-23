import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import {defaultTariff} from './calculation/tariffs';
import {defaultSettings} from './io/productDefaults';
import {restoreTestSnapshot,restoreTestSource} from './io/testSnapshot';
import {readTestCalculation} from './io/testStorage';
import type {SavedCalculation} from './calculation/types';
import './styles.css';
const shop=new URLSearchParams(location.search).get("shop");
const ermosh=shop==="ermosh",testMode=shop==="test";
async function renderShop(){
 if(ermosh){
  document.title='Юнит-экономика Ozon — Ермошенко';
  try{await (await import('./io/motivation')).updateMotivation();}
  catch{window.alert('Не удалось обновить цветовые метки. Проверьте свободное место в браузере.');}
 }
 render();
}
if(testMode)document.title="Юнит-экономика Ozon — Тест";
const root=createRoot(document.getElementById('root')!);
const render=(saved?:SavedCalculation)=>root.render(<React.StrictMode><App testMode={testMode} baseline={saved??(ermosh||testMode?{calculatorVersion:"1.0.0",name:testMode?"Тест":"Ермошенко",savedAt:new Date().toISOString(),products:[],settings:testMode?{...defaultSettings,targetMargin:15,yellowMargin:10}:defaultSettings,tariff:defaultTariff,tariffVersion:defaultTariff.version}:undefined)}/></React.StrictMode>);

const snapshotParam=ermosh?'ermoshSnapshot':'bolotinaSnapshot';
const hasSnapshot=()=>!testMode&&new URLSearchParams(location.hash.slice(1)).has(snapshotParam);
const hasTestSource=()=>testMode&&new URLSearchParams(location.hash.slice(1)).has('testSource');
const hasTestSnapshot=()=>testMode&&(new URLSearchParams(location.hash.slice(1)).has('testSnapshot')||hasTestSource());
window.addEventListener('hashchange',()=>{if(hasSnapshot()||hasTestSnapshot())location.reload();});
if(testMode){
 root.render(<p role='status'>Загрузка расчёта «Тест»…</p>);
 void Promise.resolve().then(()=>hasTestSnapshot()?(hasTestSource()?restoreTestSource(location.hash):restoreTestSnapshot(location.hash)):undefined).then(()=>readTestCalculation()).then(render).catch(error=>root.render(<main style={{margin:0,width:'100%',maxWidth:760,padding:24}}><h1>Не удалось импортировать расчёт «Тест»</h1><p role="alert">{error instanceof Error?error.message:String(error)}</p><p>Данные текущих расчётов не удалены. Можно открыть «Тест» без импорта и загрузить файл вручную.</p><a href="./?shop=test">Вернуться в «Тест» и повторить импорт</a></main>));
}else if(hasSnapshot()){
 root.render(<p role='status'>Загрузка расчёта…</p>);
 void import('./io/sharedSnapshot').then(m=>m.restoreSharedSnapshot(location.hash,ermosh)).then(renderShop).catch(error=>root.render(<p role='alert'>Не удалось открыть сохранённый расчёт. {error instanceof Error?error.name+' '+error.message:'Проверьте ссылку.'}</p>));
}else void renderShop();

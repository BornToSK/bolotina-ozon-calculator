import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import {defaultTariff} from './calculation/tariffs';
import {defaultSettings} from './io/productDefaults';
import './styles.css';
const ermosh=new URLSearchParams(location.search).get("shop")==="ermosh";
const root=createRoot(document.getElementById('root')!);
const render=()=>root.render(<React.StrictMode><App baseline={ermosh?{calculatorVersion:"1.0.0",name:"Ермошенко",savedAt:new Date().toISOString(),products:[],settings:defaultSettings,tariff:defaultTariff,tariffVersion:defaultTariff.version}:undefined}/></React.StrictMode>);

const snapshotParam=ermosh?'ermoshSnapshot':'bolotinaSnapshot';
const hasSnapshot=()=>new URLSearchParams(location.hash.slice(1)).has(snapshotParam);
window.addEventListener('hashchange',()=>{if(hasSnapshot())location.reload();});
if(hasSnapshot()){
 root.render(<p role='status'>Загрузка расчёта…</p>);
 void import('./io/sharedSnapshot').then(m=>m.restoreSharedSnapshot(location.hash,ermosh)).then(render).catch(()=>root.render(<p role='alert'>Не удалось открыть сохранённый расчёт. Проверьте ссылку и обновите страницу.</p>));
}else render();

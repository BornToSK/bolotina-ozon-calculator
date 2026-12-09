import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import {defaultTariff} from './calculation/tariffs';
import {defaultSettings} from './io/productDefaults';
import './styles.css';
const shop=new URLSearchParams(location.search).get("shop");
const ermosh=shop==="ermosh",testMode=shop==="test";
if(testMode)document.title="Юнит-экономика Ozon — Тест";
const root=createRoot(document.getElementById('root')!);
const render=()=>root.render(<React.StrictMode><App testMode={testMode} baseline={ermosh||testMode?{calculatorVersion:"1.0.0",name:testMode?"Тест":"Ермошенко",savedAt:new Date().toISOString(),products:[],settings:testMode?{...defaultSettings,targetMargin:15,yellowMargin:10}:defaultSettings,tariff:defaultTariff,tariffVersion:defaultTariff.version}:undefined}/></React.StrictMode>);

const snapshotParam=ermosh?'ermoshSnapshot':'bolotinaSnapshot';
const hasSnapshot=()=>!testMode&&new URLSearchParams(location.hash.slice(1)).has(snapshotParam);
const hasTestSnapshot=()=>testMode&&new URLSearchParams(location.hash.slice(1)).has('testSnapshot');
window.addEventListener('hashchange',()=>{if(hasSnapshot()||hasTestSnapshot())location.reload();});
if(hasTestSnapshot()){
 root.render(<p role='status'>Загрузка расчёта «Тест»…</p>);
 void import('./io/testSnapshot').then(m=>m.restoreTestSnapshot(location.hash)).then(render).catch(()=>root.render(<p role='alert'>Не удалось импортировать расчёт «Тест». Проверьте ссылку и обновите страницу.</p>));
}else if(hasSnapshot()){
 root.render(<p role='status'>Загрузка расчёта…</p>);
 void import('./io/sharedSnapshot').then(m=>m.restoreSharedSnapshot(location.hash,ermosh)).then(render).catch(()=>root.render(<p role='alert'>Не удалось открыть сохранённый расчёт. Проверьте ссылку и обновите страницу.</p>));
}else render();

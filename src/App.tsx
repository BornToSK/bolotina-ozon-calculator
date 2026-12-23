import {lazy,Suspense,useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowDownToLine,ArrowUpFromLine,Search,Plus,Save,Copy,RotateCcw,LayoutGrid,BarChart3,GitCompareArrows,Settings2,Table2,Check,FileJson} from 'lucide-react';
import initial from './data/initial.json';
const additions:ProductInput[]=[];
import {createCachedCalculator} from './calculation/cachedCalculator';
import {portfolio} from './calculation/portfolio';
import {defaultTariff,validateTariff} from './calculation/tariffs';
import {validateProduct} from './calculation/validation';
import {planMarginPrices} from './calculation/breakEven';
import {speedCodes} from './calculation/ozonCommission';
import type {ProductInput,SavedCalculation} from './calculation/types';
import type {ImportPreview} from './io/excel';
import {defaultSettings,newProduct} from './io/productDefaults';
import {numberValue} from './io/normalizer';
import {saveTestCalculation,saveTestBackup} from './io/testStorage';
import {downloadJson,excludeSkus,loadLocalBaseline,storageKey,validateSaved,type LocalBaseline} from './io/storage';
import {fmt,pct,rub} from './ui';
import DataGrid from './components/DataGrid';



import NumberInput from './components/NumberInput';

const Drawer=lazy(()=>import('./components/Drawer'));
const Analytics=lazy(()=>import('./components/Analytics'));
const Pnl=lazy(()=>import('./components/Reports').then(m=>({default:m.Pnl})));
const Scenarios=lazy(()=>import('./components/Reports').then(m=>({default:m.Scenarios})));
const OzonPriceExport=lazy(()=>import('./components/OzonPriceExport'));
const ReferenceImport=lazy(()=>import('./components/ReferenceImport'));
const calculate=createCachedCalculator();
const seed=initial as ProductInput[];
function initialState():SavedCalculation {try{const stored=localStorage.getItem(storageKey);if(stored){const loaded=validateSaved(JSON.parse(stored));const migrationKey=storageKey+'-additions-2026-10-09';if(additions.length&&!localStorage.getItem(migrationKey)&&loaded.products.some(p=>p.sku==='LP-25')){const known=new Set(loaded.products.map(p=>p.sku));loaded.products.push(...(additions as ProductInput[]).filter(p=>!known.has(p.sku)));localStorage.setItem(storageKey,JSON.stringify(loaded));localStorage.setItem(migrationKey,'applied');}return loaded;}}catch{try{const raw=localStorage.getItem(storageKey);if(raw)localStorage.setItem(storageKey+'-recovery',raw);}catch{/* Storage may be unavailable. */}}return {calculatorVersion:'1.0.0',tariffVersion:defaultTariff.version,name:'Болотина — базовый расчёт',savedAt:new Date().toISOString(),products:seed,settings:defaultSettings,tariff:defaultTariff};}
export default function App({baseline,testMode=false}:{baseline?:LocalBaseline;testMode?:boolean}={}){
 const shopName=testMode?'Тест':baseline?'Ермошенко':'Болотина',activeStorage=testMode?storageKey+':test':baseline?storageKey+':ermosh':storageKey;
 const startingState=()=>{if(!baseline)return initialState();if(testMode)return baseline;try{return loadLocalBaseline(baseline,activeStorage,localStorage);}catch{try{const raw=localStorage.getItem(activeStorage);if(raw)return validateSaved(JSON.parse(raw));}catch{/* Use the source if browser storage is unreadable. */}return baseline;}};
 const importBuffer=useRef<ArrayBuffer|null>(null);
 const [priceExportOpen,setPriceExportOpen]=useState(false),[referenceOpen,setReferenceOpen]=useState(false);
 const [state,setState]=useState(startingState),[tab,setTab]=useState('products'),[search,setSearch]=useState(''),[filter,setFilter]=useState('all'),[fulfillment,setFulfillment]=useState('all'),[selected,setSelected]=useState(new Set<string>()),[activeSku,setActiveSku]=useState<string|null>(null),[preview,setPreview]=useState<ImportPreview|null>(null),[notice,setNotice]=useState(''),[saved,setSaved]=useState(false),[bulkField,setBulkField]=useState('sellerPrice'),[bulkValue,setBulkValue]=useState(''),[paste,setPaste]=useState(''),[mappingDraft,setMappingDraft]=useState(''),[history,setHistory]=useState<SavedCalculation[]>([]);
 const [exclusionList,setExclusionList]=useState('');
 const [marginDraft,setMarginDraft]=useState('15'),[marginResult,setMarginResult]=useState<{text:string;unreachable:string[]}|null>(null);
 const [markText,setMarkText]=useState(''),[showOnlyMarked,setShowOnlyMarked]=useState(false);
 const drrFileRef=useRef<HTMLInputElement>(null);
 const excelRef=useRef<HTMLInputElement>(null),jsonRef=useRef<HTMLInputElement>(null),tariffRef=useRef<HTMLInputElement>(null);
 const {products,settings,tariff}=state;
 const results=useMemo(()=>products.map(p=>calculate(p,tariff)),[products,tariff]);
 const port=useMemo(()=>portfolio(products,results),[products,results]);
 const markedSkus=useMemo(()=>new Set(state.markedSkus),[state.markedSkus]);
 const markedCount=useMemo(()=>products.filter(p=>markedSkus.has(p.sku)).length,[products,markedSkus]);
 const rows=useMemo(()=>products.map((p,i)=>({p,r:results[i],marked:markedSkus.has(p.sku)})).filter(({p,r,marked})=>(!showOnlyMarked||marked)&&(`${p.sku} ${p.name??''}`.toLowerCase().includes(search.toLowerCase()))&&(fulfillment==='all'||p.fulfillment===fulfillment)&&(filter==='all'||filter==='loss'&&r.profit<0||filter==='target'&&r.margin<settings.targetMargin||filter==='drr'&&p.drrPercent>settings.maxDrr||filter==='warnings'&&r.warnings.length>0)),[products,results,search,fulfillment,filter,settings,markedSkus,showOnlyMarked]);
 useEffect(()=>{setSaved(false);if(testMode){let current=true;void saveTestCalculation({...state,savedAt:new Date().toISOString()}).then(()=>{if(current)setSaved(true);}).catch(()=>{if(current)setNotice('Не удалось сохранить в IndexedDB. Сохраните JSON-файл.');});return ()=>{current=false;};}const timer=setTimeout(()=>{try{localStorage.setItem(activeStorage,JSON.stringify({...state,savedAt:new Date().toISOString()}));setSaved(true);}catch{setNotice('Не удалось автосохранить. Сохраните JSON-файл.');}},400);return ()=>clearTimeout(timer);},[state,activeStorage,testMode]);
 useEffect(()=>{if(testMode)return;const flush=()=>{try{localStorage.setItem(activeStorage,JSON.stringify({...state,savedAt:new Date().toISOString()}));}catch{/* Keep JSON export available if storage is full. */}};window.addEventListener('pagehide',flush);return ()=>window.removeEventListener('pagehide',flush);},[state,activeStorage,testMode]);
 useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){setActiveSku(null);setPreview(null);setPriceExportOpen(false);setReferenceOpen(false);}};window.addEventListener('keydown',close);return ()=>window.removeEventListener('keydown',close);},[]);
 const commitProducts=useCallback((next:ProductInput[])=>{try{for(const p of next){const errors=validateProduct(p);if(errors.length)throw Error(`${p.sku}: ${errors.join('; ')}`);calculate(p,tariff);}setHistory(h=>[...h.slice(-19),state]);setState(s=>({...s,products:next}));return true;}catch(e){setNotice(String(e));return false;}},[state,tariff]);
 const apply=useCallback((sku:string,patch:Partial<ProductInput>)=>{const next=products.map(p=>{if(p.sku!==sku)return p;const changed={...p,...patch};if(patch.fbsPoint&&!speedCodes(changed.fbsPoint).includes(changed.fbsSpeed))changed.fbsSpeed=speedCodes(changed.fbsPoint).find(k=>tariff.FBS.speedPP[k]===0)??'48h';return changed;});const changed=next.find(p=>p.sku===sku)!;const errors=validateProduct(changed);if(errors.length)throw Error(errors.join('; '));calculate(changed,tariff);commitProducts(next);},[products,commitProducts,tariff]);
 const applyLatest=useRef(apply);
 useLayoutEffect(()=>{applyLatest.current=apply;},[apply]);
 const update=useCallback((sku:string,k:keyof ProductInput,v:any)=>applyLatest.current(sku,{[k]:v}),[]);
 const marginTarget=useMemo(()=>{
  try{const n=numberValue(marginDraft);return n!==null&&n>=0&&n<100?n:null;}catch{return null;}
 },[marginDraft]);
 const marginLabel=marginTarget===null?'':fmt(marginTarget,15)+'%';
 const applyMargin=useCallback((skus:ReadonlySet<string>|null)=>{
  if(marginTarget===null)return;
  try{
   const plan=planMarginPrices(products,tariff,marginTarget,skus);
   if(plan.changed&&!commitProducts(plan.products))return;
   setMarginResult({text:`Маржа ${marginLabel}. Цены изменены: ${plan.changed}. Уже подходящие цены: ${plan.unchanged}. Не удалось подобрать: ${plan.unreachable.length}.`,unreachable:plan.unreachable});
  }catch(e){setMarginResult({text:'Не удалось подобрать цены. '+String(e),unreachable:[]});}
 },[products,tariff,marginTarget,marginLabel,commitProducts]);
 const undo=()=>{if(history.length){setState(history[history.length-1]);setHistory(h=>h.slice(0,-1));setMarginResult(null);}};
 const applyMarks=()=>{
  const requested=new Set(markText.split(/\r?\n/).map(line=>line.split('\t',1)[0].trim()).filter(sku=>sku&&sku.toLowerCase()!=='артикул'&&sku.toLowerCase()!=='sku'));
  const matches=products.filter(p=>requested.has(p.sku)).map(p=>p.sku);
  if(matches.length){
   setHistory(h=>[...h.slice(-19),state]);
   setState(s=>({...s,markedSkus:[...new Set([...(s.markedSkus??[]),...matches])]}));
   setMarkText('');
  }
  setNotice('По списку найдено '+matches.length+' SKU. Нет в текущем расчёте: '+(requested.size-matches.length)+'.');
 };
 const bulk=(all=false)=>{try{if(!all&&!selected.size)throw Error('Выберите товары');const next=products.map(p=>{if(!all&&!selected.has(p.sku))return p;if(bulkField==='pricePercent'){const percent=numberValue(bulkValue);if(percent===null)throw Error('Введите процент');return {...p,sellerPrice:p.sellerPrice*(1+percent/100)};}if(bulkField==='fulfillment'){if(!['FBO','FBS'].includes(bulkValue))throw Error('Введите FBO или FBS');return {...p,fulfillment:bulkValue as ProductInput['fulfillment']};}const n=numberValue(bulkValue);if(n===null)throw Error('Введите значение');return {...p,[bulkField]:n};});if(commitProducts(next))setNotice('Обновлено '+(all?products.length:selected.size)+' SKU');}catch(e){setNotice(String(e));}};
 const copy=async()=>{const chosen=rows.filter(row=>!selected.size||selected.has(row.p.sku));const fields=['sku','sellerPrice','costPrice','drrPercent','commissionPercent','buyoutPercent','monthlySales','fulfillment'] as const;const text=[fields.join('\t'),...chosen.map(({p})=>fields.map(k=>p[k]??'').join('\t'))].join('\n');setPaste(text);try{await navigator.clipboard.writeText(text);setNotice(`Скопировано ${chosen.length} строк`);}catch{setNotice('Текст подготовлен в поле Copy / Paste ниже');}};
 const pasteData=(text:string)=>{try{if(text.trimStart().startsWith('{')){restoreJson(text);setPaste('');return;}const lines=text.trim().split(/\r?\n/).map(l=>l.split('\t'));if(lines.length<2)throw Error('Вставьте TSV с заголовком: sku, sellerPrice, costPrice, drrPercent…');const keys=lines[0].map(h=>h.trim()),valid=newProduct('');if(!keys.includes('sku'))throw Error('В первой строке нужна колонка sku');const bySku=new Map(products.map(p=>[p.sku,p]));for(const line of lines.slice(1)){const sku=line[keys.indexOf('sku')];const p=bySku.get(sku);if(!p)throw Error(`Неизвестный SKU: ${sku}`);const patch:Record<string,unknown>={};keys.forEach((key,i)=>{if(key==='sku')return;if(!Object.hasOwn(valid,key))throw Error('Неизвестное поле: '+key);const sample=valid[key as keyof ProductInput];patch[key]=typeof sample==='number'||['monthlySales','stockUnits'].includes(key)?numberValue(line[i])??sample:typeof sample==='boolean'?line[i]==='true':line[i];});bySku.set(sku,{...p,...patch});}const next=[...bySku.values()];for(const p of next){const errs=validateProduct(p);if(errs.length)throw Error(errs.join('; '));calculate(p,tariff);}commitProducts(next);setNotice(`Вставлено ${lines.length-1} строк`);}catch(e){setNotice(String(e));}};
 const exclusionSet=useMemo(()=>new Set(exclusionList.split(/\r?\n/).map(sku=>sku.trim()).filter(Boolean)),[exclusionList]);
 const exclusionCount=useMemo(()=>products.filter(p=>exclusionSet.has(p.sku)).length,[products,exclusionSet]);
 const exclude=()=>{try{
  const next=excludeSkus(state,exclusionSet);
  if(next===state)return;
  if(testMode)void saveTestBackup('catalog-backup',state).catch(()=>setNotice('Не удалось создать резервную копию. Сохраните JSON-файл.'));else localStorage.setItem(activeStorage+':catalog-backup',JSON.stringify(state));
  setHistory(h=>[...h.slice(-19),state]);setState(next);setSelected(new Set());setActiveSku(null);setExclusionList('');
  setNotice('Исключено '+exclusionCount+' SKU. Осталось '+next.products.length+'.');
 }catch(e){setNotice('Не удалось исключить товары: '+String(e));}};
 const fill=()=>{const chosen=rows.filter(row=>selected.has(row.p.sku));if(chosen.length<2){setNotice('Выберите не менее двух товаров');return;}const key=bulkField==='pricePercent'?'sellerPrice':bulkField as keyof ProductInput;commitProducts(products.map(p=>selected.has(p.sku)?{...p,[key]:chosen[0].p[key]}:p));};
 const loadExcel=async(file:File)=>{try{if(file.size>20*1024*1024)throw Error('Максимальный размер Excel — 20 МБ');importBuffer.current=await file.arrayBuffer();const {parseExcel}=await import('./io/excel');const p=parseExcel(importBuffer.current);setPreview(p);setMappingDraft(JSON.stringify(p.mapping,null,2));}catch(e){setNotice(String(e));}};
 const open=useCallback((sku:string)=>setActiveSku(sku),[]);
 const active=products.findIndex(p=>p.sku===activeSku);
 const savedDownload=()=>downloadJson({...state,savedAt:new Date().toISOString()},`${state.name}.json`);
 const add=()=>{const sku=prompt('Артикул нового товара');if(!sku)return;if(products.some(p=>p.sku===sku)){setNotice('Такой артикул уже существует');return;}commitProducts([...products,newProduct(sku)]);setActiveSku(sku);};
 const restoreJson=(text:string)=>{
  const next=validateSaved(JSON.parse(text));
  next.products.forEach(p=>calculate(p,next.tariff));
  if(testMode)void saveTestBackup('before-json-import',state).catch(()=>setNotice('Не удалось создать резервную копию. Сохраните JSON-файл.'));else localStorage.setItem(activeStorage+':before-json-import:'+new Date().toISOString(),JSON.stringify(state));
  setHistory(h=>[...h.slice(-19),state]);setState(next);setSelected(new Set());setActiveSku(null);
  setNotice('Расчёт загружен: '+next.products.length+' SKU. Предыдущий расчёт сохранён в браузере.');
 };
 const loadJson=async(file:File)=>{try{restoreJson(await file.text());}catch(e){setNotice(String(e));}};
 const loadDrr=async(file:File)=>{try{
  const source=validateSaved(JSON.parse(await file.text())) as LocalBaseline;
  const update=source.drrUpdate;
  if(!update?.id||!update.values||!Object.keys(update.values).length)throw Error('В файле нет пакета обновления ДРР');
  const sourceRates=new Map(source.products.map(p=>[p.sku,p.drrPercent]));
  if(Object.entries(update.values).some(([sku,rate])=>!sourceRates.has(sku)||sourceRates.get(sku)!==rate))throw Error('Значения ДРР в пакете не совпадают с расчётом');
  const next=products.map(p=>Object.hasOwn(update.values,p.sku)&&p.drrPercent!==update.values[p.sku]?{...p,drrPercent:update.values[p.sku]}:p);
  const changed=next.filter((p,i)=>p!==products[i]).length;
  if(!changed){setNotice('Нет изменений ДРР для товаров текущего расчёта');return;}
  if(commitProducts(next)){setState(s=>({...s,appliedDrrUpdate:update.id}));setNotice('ДРР обновлён: '+changed+' SKU');}
 }catch(e){setNotice(String(e));}};
 const setBusiness=(key:keyof typeof settings,value:number)=>{const next={...settings,[key]:value};if(value<0||value>100||next.yellowMargin>next.targetMargin){setNotice('Пороги: 0–100%; жёлтая граница не выше целевой');return;}setState(s=>({...s,settings:next}));};
 const replaceTariff=async(file:File)=>{try{const t=validateTariff(JSON.parse(await file.text()));products.forEach(p=>calculate(p,t));setState(s=>({...s,tariff:t,tariffVersion:t.version}));setNotice('Тариф загружен и расчёты обновлены');}catch(e){setNotice(String(e));}};
 const kpis=[['Выручка / мес.',rub(port.revenue)],['Прибыль / мес.',rub(port.profit)],['Средняя маржа',pct(port.averageMargin)],['Взвешенная маржа',pct(port.weightedMargin)],['Средний ROI',pct(port.averageRoi)],['Расходы Ozon / мес.',rub(port.ozon)],['Реклама / мес.',rub(port.advertising)],['Налоги / мес.',rub(port.tax)],['Деньги в товаре',rub(port.money)]];
 return <div className="app"><aside className="sidebar"><div className="brand-mark">{shopName[0]}<span>.</span></div><div className="side-title">{shopName}<small>Финансы магазина</small></div><nav className="shop-switcher" aria-label="Выбор юнит-экономики"><span className="shop-switcher-label">Рабочие расчёты</span>{[{name:"Болотина",initial:"Б",href:"./",active:!baseline},{name:"Ермошенко",initial:"Е",href:"?shop=ermosh",active:!!baseline&&!testMode},{name:"Тест",initial:"Т",href:"?shop=test",active:testMode}].map(shop=><a key={shop.name} href={shop.href} className={`shop-switch${shop.active?" current":""}`} aria-current={shop.active?"page":undefined}><span className="shop-switch-avatar" aria-hidden="true">{shop.initial}</span><span className="shop-switch-name">{shop.name}</span>{shop.active&&<Check size={14} className="shop-switch-check" aria-hidden="true"/>}</a>)}</nav><nav>{[['products','Товары',Table2],['analytics','Аналитика',BarChart3],['scenarios','Сценарии',GitCompareArrows],['pnl','P&L',LayoutGrid],['settings','Настройки',Settings2]].map(([id,label,Icon])=>{const I=Icon as typeof Table2;return <button key={String(id)} className={tab===id?'active':''} onClick={()=>setTab(String(id))}><I size={19}/>{String(label)}{id==='products'&&<span>{products.length}</span>}</button>;})}</nav><div className="sidebar-bottom"><span className="local-dot"/>Локальные расчёты<small>{testMode?'IndexedDB · данные в браузере':'Данные остаются в браузере'}</small><div>Модель 1.0.0</div></div></aside>
 <main><Suspense fallback={<div role="status" className="notice">Загрузка раздела…</div>}><header className="page-header"><div><span className="eyebrow">OZON / ФИНАНСОВЫЙ ИНСТРУМЕНТ</span><h1>Юнит-экономика Ozon — {shopName}</h1><div className="subtitle"><span>{state.name}</span>{baseline&&!testMode&&<span>{localStorage.getItem(activeStorage+":snapshot:v1476")?"Версия 1476 · "+products.length+" товаров":"Доступна версия 1476 · 254 товара. Откройте файл «Ермошенко 1476.html» в этом браузере."}</span>}<span className="save-indicator">{saved?<><Check size={13}/>Сохранено локально</>:'Сохраняем…'}</span></div></div><div className="header-actions">{baseline&&!testMode&&products.length>0&&<button onClick={()=>drrFileRef.current?.click()}>Обновить ДРР из JSON</button>}{<button onClick={()=>jsonRef.current?.click()}><FileJson size={16}/>Загрузить расчёт JSON</button>}<button onClick={()=>setReferenceOpen(true)}>Добавить из ссылки</button><button onClick={()=>setPriceExportOpen(true)}><ArrowDownToLine size={16}/>Цены для Ozon</button><button onClick={()=>excelRef.current?.click()}><ArrowUpFromLine size={16}/>Загрузить Excel</button><button className="primary" onClick={async()=>{try{setNotice('Подготовка Excel…');const {exportExcel}=await import('./io/excel');exportExcel(products,results,settings,tariff,shopName);setNotice('Excel выгружен');}catch(e){setNotice(String(e));}}}><ArrowDownToLine size={16}/>Экспорт Excel</button></div></header>
 <input hidden type="file" accept=".json" ref={drrFileRef} onChange={e=>{const f=e.target.files?.[0];if(f)void loadDrr(f);e.target.value='';}}/><input hidden type="file" accept=".xlsx,.xls,.csv" ref={excelRef} data-testid="excel-input" onChange={e=>{const f=e.target.files?.[0];if(f)void loadExcel(f);e.target.value='';}}/><input hidden type="file" accept=".json" ref={jsonRef} onChange={e=>{const f=e.target.files?.[0];if(f)void loadJson(f);e.target.value='';}}/><input hidden type="file" accept=".json" ref={tariffRef} onChange={e=>{const f=e.target.files?.[0];if(f)void replaceTariff(f);e.target.value='';}}/>
 {!baseline&&<details className="panel" open={state.tariffVersion!=='2026-12-04-bolotina-export'||undefined}><summary>Загрузить исходный расчёт Болотиной</summary>
 <form onSubmit={async e=>{
  e.preventDefault();
  const form=e.currentTarget;
  const link=String(new FormData(form).get('source')??'');
  try{
   const {loadBolotinaReference}=await import('./io/sharedSnapshot');
   const snapshot=await loadBolotinaReference(link);
   restoreJson(JSON.stringify(snapshot));
   form.reset();
  }catch(error){setNotice(String(error));}
 }}>
 <label>Ссылка «Синий Рассвет» от 04.12.2026 <input required type="url" name="source" aria-label="Ссылка исходного расчёта Болотиной" /></label>
 <button type="submit">Применить полный расчёт</button>
 </form></details>}
 <div className="tariff-line"><span>{tariff.observedFbs?'Снимок логистики: с ':'Тариф Ozon: действует с '}{new Date(tariff.effectiveFrom+'T12:00:00').toLocaleDateString('ru-RU')}</span><span>Версия {tariff.version} · снимок референса</span><span>Целевая маржа <b>{settings.targetMargin}%</b> · ДРР до <b>{settings.maxDrr}%</b></span></div>
 {testMode&&products.length===0&&<section className="panel test-import-panel"><h3>Загрузить сохранённый расчёт «Тест»</h3><p>Пока нет товаров. Вставьте ключ зашифрованного расчёта или полную сохранённую ссылку «Синий Рассвет». Данные будут импортированы локально в этот раздел.</p><form onSubmit={e=>{e.preventDefault();const value=String(new FormData(e.currentTarget).get('source')??'').trim();try{const params=new URLSearchParams();if(/^[A-Za-z0-9_-]{43}=?$/.test(value)){params.set('testSnapshot',value);}else{const url=new URL(value);const hash=new URLSearchParams(url.hash.slice(1));const source=hash.get('gzdata')??hash.get('testSource'),key=hash.get('testSnapshot');if(source)params.set('testSource',source.replace(/ /g,'+'));else if(key)params.set('testSnapshot',key);else throw Error('В ссылке нет данных расчёта');}location.hash=params.toString();}catch(error){setNotice(String(error));}}}><label className="block-label">Ключ или ссылка<input name="source" required autoComplete="off" placeholder="Вставьте ключ расчёта или сохранённую ссылку"/></label><button className="primary" type="submit">Загрузить товары</button></form></section>}
 {testMode&&<p className="notice warning">Для импорта «Синий Рассвет» от 09.12.2026: сохранены исходные цены и параметры товаров. Снимок тарифов калькулятора не воспроизводит новую схему логистики и доверительного СЦ: при импорте используется обычный СЦ и старый диапазон отгрузки 12–24 ч вместо новой формулы 18 ч. Вес и коробочные параметры не участвуют в текущей модели. Проверьте тариф перед подбором цен.</p>}
  {tariff.observedFbs&&<p className="notice warning">Ставки FBS из выгрузки 06.11.2026. При смене схемы, кластера, маршрута возврата, выходе за известные объёмы или цене до 300 ₽ логистика оценивается по прежней сетке. Ставка УСН 12% перенесена из файла; источник помечает её предупреждением.</p>}
 {notice&&<div role="alert" className="notice"><span>{notice}</span><button onClick={()=>setNotice('')}>×</button></div>}
 <div className="kpi-grid">{kpis.map(([label,value],i)=><div className={`kpi ${i===1?'highlight':''}`} key={label}><span>{label}</span><strong>{value}</strong><small>{[0,1,3,5,6,7].includes(i)?port.complete?'по продажам магазина':'Не заполнены продажи / мес.':i===8?'по остаткам товаров':'невзвешенно по SKU'}</small></div>)}</div>
 {tab==='products'&&<><div className="section-heading"><div><h2>Ассортимент <span>{products.length}</span></h2><p>Цена, расходы и прибыль — в одном рабочем расчёте</p></div><button onClick={add}><Plus size={16}/>Добавить SKU</button></div><div className="toolbar"><label className="search"><Search size={17}/><input placeholder="Поиск по SKU или названию" value={search} onChange={e=>setSearch(e.target.value)}/></label><select aria-label="Фильтр проблемных SKU" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Все товары</option><option value="loss">Убыточные</option><option value="target">Маржа ниже {settings.targetMargin}%</option><option value="drr">ДРР выше {settings.maxDrr}%</option><option value="warnings">Предупреждения</option></select><select aria-label="Фильтр схемы" value={fulfillment} onChange={e=>setFulfillment(e.target.value)}><option value="all">FBS + FBO</option><option>FBS</option><option>FBO</option></select><span className="legend"><i className="good-dot"/>≥ {settings.targetMargin}%<i className="yellow-dot"/>≥ {settings.yellowMargin}%<i className="red-dot"/>&lt; {settings.yellowMargin}%</span></div>
 <div className="bulk-panel margin-panel">
  <div><strong>Цены по марже</strong><small>Меняется цена продавца с учётом текущих расходов и ДРР. «Всем» включает товары вне фильтра.</small></div>
  <label>Целевая маржа, %<input aria-label="Целевая маржа для цены, %" inputMode="decimal" aria-invalid={marginTarget===null} value={marginDraft} onChange={e=>{setMarginDraft(e.target.value);setMarginResult(null);}}/></label>
  <button className="primary" type="button" disabled={marginTarget===null||!selected.size} onClick={()=>applyMargin(selected)}>Цены выбранным ({selected.size})</button>
  <button type="button" disabled={marginTarget===null||!products.length} onClick={()=>applyMargin(null)}>Цены всем ({products.length})</button>
  <button type="button" disabled={!history.length} onClick={undo}>Отменить последнее действие</button>
  {marginTarget===null&&<p className="margin-feedback bad">Введите маржу от 0% до значения меньше 100%.</p>}
  {marginResult&&<div className="margin-feedback"><p role="status">{marginResult.text}</p>{marginResult.unreachable.length>0&&<details><summary>Товары без новой цены</summary><p>{marginResult.unreachable.join(', ')}</p></details>}</div>}
 </div>
 <details className="panel paste-panel sku-mark-panel"><summary><span className="sku-mark-dot" aria-hidden="true"/>Цветные метки ({markedCount})</summary>
  <p>Вставьте список артикулов или таблицу с артикулом в первом столбце. Совпадения выделятся сиреневым цветом.</p>
  <textarea aria-label="Артикулы для цветной метки" value={markText} onChange={e=>setMarkText(e.target.value)}/>
  <button type="button" disabled={!markText.trim()||!products.length} onClick={applyMarks}>Пометить совпадения</button>
  <button type="button" disabled={!markedSkus.size} onClick={()=>{setHistory(h=>[...h.slice(-19),state]);setState(s=>({...s,markedSkus:[]}));setShowOnlyMarked(false);}}>Снять все метки</button>
 </details>
 {(markedCount>0||showOnlyMarked)&&<label className="marked-filter"><input type="checkbox" checked={showOnlyMarked} onChange={e=>setShowOnlyMarked(e.target.checked)}/>Только помеченные ({markedCount})</label>}
 <DataGrid rows={rows} settings={settings} tariff={tariff} update={update} selected={selected} setSelected={setSelected} open={open} onPaste={pasteData} onCopy={()=>void copy()} onFill={fill}/>
 <div className="bulk-panel"><div><strong>Массовое редактирование</strong><small>Выбрано {selected.size} SKU. Fill down копирует поле из первой видимой выбранной строки.</small></div><select aria-label="Поле массового изменения" value={bulkField} onChange={e=>setBulkField(e.target.value)}>{[['sellerPrice','Цена, ₽'],['pricePercent','Изменение цены, %'],['drrPercent','ДРР, %'],['commissionPercent','Комиссия, %'],['coinvestPercent','Соинвест, %'],['buyoutPercent','Выкуп, %'],['costPrice','Себестоимость, ₽'],['monthlySales','Продажи / мес.'],['stockUnits','Остаток'],['fulfillment','Схема FBO / FBS']].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><input aria-label="Значение массового изменения" placeholder={bulkField==='fulfillment'?'FBO или FBS':'Значение'} value={bulkValue} onChange={e=>setBulkValue(e.target.value)}/><button className="primary" onClick={()=>bulk()} disabled={!selected.size}>Применить выбранным</button><button onClick={()=>bulk(true)} disabled={!products.length}>Применить всем ({products.length})</button><button disabled={!history.length} onClick={undo}>Отменить</button></div>
 {baseline&&products.length>0&&<details className="panel paste-panel"><summary>Исключить артикулы из расчёта</summary><p>Вставьте по одному артикулу на строку. Перед исключением сохраняется копия расчёта в браузере. Действие можно отменить.</p><textarea aria-label="Артикулы для исключения" value={exclusionList} onChange={e=>setExclusionList(e.target.value)}/><button onClick={exclude} disabled={!exclusionCount||exclusionCount===products.length}>Исключить {exclusionCount} SKU</button>{exclusionCount<exclusionSet.size&&<p>Не найдено: {exclusionSet.size-exclusionCount}</p>}</details>}
 <details className="panel paste-panel"><summary>Copy / Paste из Excel</summary><p className="muted">TSV с заголовками полей: sku, sellerPrice, costPrice, drrPercent, commissionPercent, buyoutPercent, monthlySales, fulfillment. SKU сопоставляются точно. Copy готовит этот формат. Можно вставить JSON сохранённого расчёта: он заменяет весь расчёт после проверки, с резервной копией и отменой.</p><textarea id="paste-panel" aria-label="Табличные данные TSV" value={paste} onChange={e=>setPaste(e.target.value)} placeholder={'sku\tsellerPrice\tdrrPercent\nLP-25\t1697\t13'}/><button onClick={()=>pasteData(paste)}>Вставить данные</button></details></>}
 {tab==='analytics'&&<Analytics products={products} results={results} settings={settings} open={open}/>}{tab==='pnl'&&<Pnl products={products} results={results}/>}{tab==='scenarios'&&<Scenarios products={products} tariff={tariff}/>}
 {tab==='settings'&&<div className="settings-grid"><section className="panel"><h3>Бизнес-ориентиры</h3><p className="muted">Пороги меняют подсветку и цели подбора. Они не меняют финансовые формулы.</p><div className="edit-form">{([['targetMargin','Целевая маржа, %'],['yellowMargin','Жёлтая граница маржи, %'],['maxDrr','Максимальный желательный ДРР, %']] as const).map(([k,l])=><label key={k}>{l}<NumberInput value={settings[k]} label={l} onChange={n=>setBusiness(k,n??0)}/></label>)}</div></section><section className="panel"><h3>Сохранение и версии</h3><label className="block-label">Название расчёта<input value={state.name} onChange={e=>setState(s=>({...s,name:e.target.value}))}/></label><div className="settings-actions"><button onClick={savedDownload}><Save size={15}/>Сохранить расчёт</button><button onClick={()=>jsonRef.current?.click()}><FileJson size={15}/>Загрузить расчёт</button><button onClick={()=>{const copy={...state,name:state.name+' — копия',savedAt:new Date().toISOString()};setState(copy);downloadJson(copy,copy.name+'.json');}}><Copy size={15}/>Создать копию</button>{(baseline?.products??seed).length>0&&<button onClick={()=>{commitProducts(structuredClone(baseline?.products??seed));setSelected(new Set());setNotice('Входные данные восстановлены из исходного Excel. Настройки бизнеса и текущий тариф сохранены.');}}><RotateCcw size={15}/>Сбросить изменения</button>}</div></section><section className="panel"><h3>Тарифы Ozon</h3><p>Версия: {tariff.version} · {tariff.effectiveFrom} — {tariff.effectiveTo??'без окончания'}</p><p className="muted">Матрицы маршрутов и ставки получены из референса. Официальные тарифы кабинета независимо не подтверждены. Кросс-докинг вводится по подтверждённому тарифу точки.</p><div className="settings-actions"><button onClick={()=>tariffRef.current?.click()}>Загрузить тарифный JSON</button><button onClick={()=>downloadJson(tariff,`ozon-${tariff.version}.json`)}>Скачать текущий тариф</button></div>{tariff.observedFbs?<p>Доли кластеров зафиксированы в средневзвешенных ставках выгрузки.</p>:<><h4>Доли заказов по кластерам</h4><p className="muted">Взвешиваются автоматически. Применяются ко всем SKU; склад FBO задаётся в параметрах товара.</p><div className="edit-form">{tariff.destinations.map(c=><label key={c}>{c}<NumberInput label={`Доля ${c}`} value={tariff.shares[c]??0} onChange={n=>{try{const t=validateTariff({...tariff,shares:{...tariff.shares,[c]:n??0}});setState(s=>({...s,tariff:t}));}catch(e){setNotice(String(e));}}}/></label>)}</div></>}</section><section className="panel"><h3>Модель и допущения</h3><p>Товары восстановлены из Excel или сохранённой ссылки. Выкуп относится к заказам; продажи / мес. — к выкупленным единицам.</p><p>Соинвест снижает цену покупателя, покрывает расходы Ozon; при покрытии всех расходов избыток включается в налоговую выручку. Финансовая прибыль считается от цены продавца после скидки.</p>{!baseline&&<p>Настройки legacy Excel подтверждены сохранённой ссылкой: УСН доходы 12%, ИП, эквайринг 1,5%, FBS позже 48 часов, возвратная упаковка 25 ₽ × 25%.</p>}<p>ASSUMPTION: взносы ИП — 1% базы без годового порога и лимита; FBO выбирает ближайший размещённый склад по сетке соседства. Неизвестные тарифы не подставляются из произвольных коэффициентов.</p><p>Расходы в таблице включают налог. В исходнике «Итого расходов» налог исключён. ROI исходника округлён до целого процента.</p><p><a href={tariff.source} target="_blank" rel="noreferrer">Функциональный референс</a> · формулы и ограничения описаны в README проекта.</p></section></div>}
 <footer className="page-footer"><span>{shopName} · Ozon · Модель 1.0.0</span><span>Расчёт локально в браузере · без отправки товарных данных</span></footer></Suspense></main>
 <Suspense fallback={<div role="status" className="notice loading-overlay">Загрузка окна…</div>}>
 {active>=0&&<Drawer key={products[active].sku} p={products[active]} r={results[active]} t={tariff} settings={settings} update={update} apply={apply} close={()=>setActiveSku(null)}/>}
 {priceExportOpen&&<OzonPriceExport shopName={shopName} products={products} visibleSkus={rows.map(row=>row.p.sku)} selected={selected} tariff={tariff} close={()=>setPriceExportOpen(false)}/>}
 {referenceOpen&&<ReferenceImport tariff={tariff} onClose={()=>setReferenceOpen(false)} onAdd={async incoming=>{const {appendNewProducts}=await import('./io/referenceLink');const merged=appendNewProducts(products,incoming);if(!commitProducts(merged.products))return;setReferenceOpen(false);setNotice(`Добавлено ${merged.added} SKU; уже существующих пропущено: ${merged.skipped}`);}}/>}
 {preview&&<div className="modal-overlay"><section className="modal"><header><h2>Предпросмотр импорта Excel</h2><button onClick={()=>setPreview(null)}>×</button></header><p>Листы: {preview.sheets.join(', ')} · найдено {preview.products.length} SKU</p><details><summary>Сопоставление полей</summary><textarea aria-label="Сопоставление колонок" value={mappingDraft} onChange={e=>setMappingDraft(e.target.value)}/></details><button onClick={async()=>{try{const {parseExcel}=await import('./io/excel');if(importBuffer.current)setPreview(parseExcel(importBuffer.current,JSON.parse(mappingDraft)));}catch(e){setNotice(String(e));}}}>Применить сопоставление</button><p className="muted">Сопоставление — JSON: название колонки → поле модели, например «Цена закупки»: «costPrice». Примените его до импорта.</p>{preview.warnings.map((w,i)=><div key={i} className="notice warning">{w}</div>)}{preview.errors.map((e,i)=><div key={i} className="notice error">{e}</div>)}<table className="compact"><thead><tr><th>SKU</th><th>Цена</th><th>Себест.</th><th>Выкуп</th><th>ДРР</th><th>Объём</th></tr></thead><tbody>{preview.products.slice(0,8).map(p=><tr key={p.sku}><td>{p.sku}</td><td>{rub(p.sellerPrice)}</td><td>{rub(p.costPrice)}</td><td>{pct(p.buyoutPercent)}</td><td>{pct(p.drrPercent)}</td><td>{fmt(p.volumeLiters)} л</td></tr>)}</tbody></table><footer><button onClick={()=>setPreview(null)}>Отмена</button><button className="primary" disabled={!!preview.errors.length||!preview.products.length} onClick={()=>{if(!commitProducts(preview.products))return;setSelected(new Set());setActiveSku(null);setPreview(null);setNotice(`Импортировано ${preview.products.length} SKU`);}}>Импортировать {preview.products.length} SKU</button></footer></section></div>}
 </Suspense></div>;
}




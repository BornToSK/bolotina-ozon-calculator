import {useRef,useState} from 'react';
import {numberValue} from '../io/normalizer';
import {pct} from '../ui';

export default function MarginInput({sku,value,color,formula,onApply}:{
 sku:string;value:number;color:string;formula:string;onApply:(target:number)=>void;
}){
 const [draft,setDraft]=useState<string|null>(null),[error,setError]=useState('');
 const cancelled=useRef(false);
 function finish(){
  if(draft!==null&&!cancelled.current){
   try{
    const target=numberValue(draft);
    if(target===null||target<0||target>=100)throw Error('Введите маржу от 0 до 100% (не включая 100%)');
    onApply(target);
    setError('');
   }catch(e){setError(e instanceof Error?e.message:String(e));}
  }
  cancelled.current=false;
  setDraft(null);
 }
 return <span className={'number-wrap '+color}><input aria-label={sku+' Маржа'} inputMode="decimal"
  title={'Введите целевую маржу. Enter или Tab применяет цену. '+formula}
  style={{color:'inherit',fontWeight:700}} value={draft??pct(value)} aria-invalid={!!error}
  onFocus={e=>e.currentTarget.select()} onChange={e=>{setDraft(e.target.value);setError('');}}
  onBlur={finish} onKeyDown={e=>{
   if(e.key==='Escape'){cancelled.current=true;setError('');e.currentTarget.blur();}
   if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}
  }}/>{error&&<small role="alert" className="field-error">{error}</small>}</span>;
}

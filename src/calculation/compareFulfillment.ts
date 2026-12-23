import {calculate} from './unitEconomics';
import type {ProductInput,Tariff} from './types';

import rules from '../data/fbs1476.json';
export function compareFulfillment(p:ProductInput,t:Tariff){
 if(p.fulfillment==='FBS')return calculate({...p,fulfillment:'FBO'},t);
 const profile={fbsPoint:'sc_trust',fbsSpeed:'12h',originCluster:'Москва, МО и Дальние регионы',returnsToOzon:true};
 const fbsDispatch={point:profile.fbsPoint,speed:profile.fbsSpeed,penaltyPercent:rules.penaltyPercent,latePercent:rules.latePercent,cap:rules.cap};
 // ASSUMPTION: for a new volume without a reference weight estimate 1 kg per 5 litres.
 const kg=(rules.weights as Record<string,number>)[p.volumeLiters]??p.volumeLiters/5;
 const sorting=rules.sorting+Math.min(32,Math.ceil(Math.max(0,kg-3)));
 const price=p.sellerPrice*(1-p.discountPercent/100);
 const observedFbs={origin:profile.originCluster,returnsToOzon:true,minimumExclusive:0,bands:Object.fromEntries(t.volumes.map((band,i)=>{
  const [forward,reverse]=rules.rates[i][price<=300?0:1];
  return [band,{forward,reverse}];
 }))};
 const FBS={...t.FBS,speedPP:{...t.FBS.speedPP,[profile.fbsSpeed]:rules.speedPP}};
 return calculate({...p,...profile,sortingTransferPerReturn:sorting,fulfillment:'FBS'},{...t,FBS,observedFbs,fbsDispatch});
}


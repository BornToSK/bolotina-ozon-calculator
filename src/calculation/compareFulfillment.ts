import {calculate} from './unitEconomics';
import type {ProductInput,Tariff} from './types';

// Ermosh v1476, profile 0. ASSUMPTION: use the existing 12h tariff
// for the 18:00 profile. No separate index 99 adjustment is verified.
export function compareFulfillment(p:ProductInput,t:Tariff){
 if(p.fulfillment==='FBS')return calculate({...p,fulfillment:'FBO'},t);
 const profile={fbsPoint:'sc_trust',fbsSpeed:'12h',originCluster:'Москва, МО и Дальние регионы',returnsToOzon:true};
 const fbsDispatch=t.fbsDispatch?{...t.fbsDispatch,latePercent:32}:undefined;
 return calculate({...p,...profile,fulfillment:'FBS'},{...t,fbsDispatch});
}

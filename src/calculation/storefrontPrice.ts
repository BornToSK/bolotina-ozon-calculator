import {calculate} from './unitEconomics';
import type {ProductInput,Tariff} from './types';

export function raiseStorefrontPrice(product:ProductInput,tariff:Tariff,increase:number):ProductInput{
 const factor=(1-product.discountPercent/100)*(1-product.coinvestPercent/100);
 if(factor<=0)throw Error(product.sku+': проверьте скидку и соинвест');
 const updated={...product,sellerPrice:Math.round((product.sellerPrice+increase/factor)*100)/100};
 const before=Math.round(calculate(product,tariff).buyerPrice*100);
 const after=Math.round(calculate(updated,tariff).buyerPrice*100);
 if(after-before!==Math.round(increase*100))throw Error(product.sku+': не удалось подобрать цену до копейки');
 return updated;
}

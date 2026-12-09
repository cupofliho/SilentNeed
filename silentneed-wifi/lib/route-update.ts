import {entersMarkedArea,type AvoidPin} from './turn.ts';
import type {Point} from './core.ts';
export type RouteUpdate={id:string;before:number;outcome:'checking'|'detour'|'no-detour'|'unavailable';after?:number};
export function changedBarrier<T extends AvoidPin&{id:string}>(previousIds:string,line:Point[],pins:readonly T[]){
 const previous=new Set(previousIds.split(','));
 return pins.find(pin=>!previous.has(pin.id)&&entersMarkedArea(line,pin));
}
const min=(s:number)=>'~'+Math.max(1,Math.round(s/60))+' min';
export function routeUpdateText(change:RouteUpdate){
 if(change.outcome==='checking')return 'Checking a detour around the new report.';
 if(change.outcome==='unavailable')return 'Could not confirm a detour. Check the route warnings.';
 if(change.outcome==='no-detour'||change.after===undefined)return 'No returned route avoids all marked obstructions.';
 return 'Detour found: '+min(change.before)+' → '+min(change.after)+'.';
}

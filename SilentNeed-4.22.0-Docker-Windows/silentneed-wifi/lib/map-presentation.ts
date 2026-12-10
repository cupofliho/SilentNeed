import {categories,type LocalReport} from './local.ts';
import type {TransitLeg} from './transit.ts';
import type {Trip} from './trip.ts';

export type PinTone='major'|'minor'|'practice';
export const pinMarks:Record<PinTone,string>={major:'!',minor:'i',practice:'P'};
export function pinPresentation(report:LocalReport){
 const tone:PinTone='demo' in report&&report.demo===true?'practice':report.grade;
 const description=(tone==='practice'?'Practice report':tone==='major'?'Major obstruction':'Minor obstruction')+': '+categories[report.kind];
 return {tone,description,glyph:pinMarks[tone]};
}
type LineTone='picked'|'alternate'|TransitLeg['mode'];
const legendLabels:Record<LineTone,string>={'picked':'Selected route','alternate':'Alternative','walk':'Walk / roll','bus':'Bus','rail':'MRT / LRT'};
export function routeKey(trip:Trip,hasAlternate:boolean):{tone:LineTone;label:string}[]{
 if(!trip.transit)return (hasAlternate?['picked','alternate'] as const:['picked'] as const).map(tone=>({tone,label:legendLabels[tone]}));
 return (['walk','bus','rail'] as const).filter(mode=>trip.transit!.legs.some(l=>l.mode===mode&&l.line.length>1)).map(tone=>({tone,label:legendLabels[tone]}));
}

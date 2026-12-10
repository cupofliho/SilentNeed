export type AdviceOption={route:number;seconds:number;nearby:number};
export function adviceInput(value:unknown):AdviceOption[]|null{
 if(!Array.isArray(value)||value.length<2||value.length>3)return null;
 const seen=new Set<number>(), result:AdviceOption[]=[];
 for(const p of value){
  if(!p||typeof p!=='object'||!Number.isInteger(p.route)||p.route<1||p.route>3||seen.has(p.route)||!Number.isFinite(p.seconds)||p.seconds<1||p.seconds>86400||!Number.isInteger(p.nearby)||p.nearby<0||p.nearby>300)return null;
  seen.add(p.route); result.push({route:p.route,seconds:p.seconds,nearby:p.nearby});
 }
 return result;
}
export function readAdvice(value:unknown,options:AdviceOption[]){
 if(!value||typeof value!=='object'||!('route' in value)||!('reason' in value))return null;
 const picked=options.find(x=>x.route===value.route);
 if(!picked)return null;
 if(value.reason==='quicker'&&picked.seconds<=Math.min(...options.map(x=>x.seconds))+60)return {route:picked.route,reason:'A quicker option among routes that avoid the marked area.'};
 if(value.reason==='fewer'&&picked.nearby<Math.max(...options.map(x=>x.nearby))&&picked.nearby<=Math.min(...options.map(x=>x.nearby)))return {route:picked.route,reason:'Fewer nearby saved reports among the options that avoid the marked area.'};
 return null;
}

'use client';
import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {combinePlaces,postalCode,type Place} from '../lib/places';
export default function PlaceField({id,value,places,onChange,onSelect,placeholder='Postal code, address or landmark',required=false}:{
 id:string;value:string;places:Place[];onChange:(q:string)=>void;onSelect:(p:Place)=>void;placeholder?:string;required?:boolean;
}){
 const uid=useId(),[open,setOpen]=useState(false),[remote,setRemote]=useState<Place[]>([]),[hint,setHint]=useState(''),[busy,setBusy]=useState(false),[active,setActive]=useState(-1);
 const cache=useRef(new Map<string,Place[]>()), chosen=useRef(false);
 const results=useMemo(()=>combinePlaces(value,places,remote),[value,places,remote]);
 useEffect(()=>{
   setRemote([]);setHint('');setBusy(false);setActive(-1);
   const q=value.trim(), postal=postalCode(q);
   if(!open||chosen.current||q.length<3)return;
   if(!postal&&/^(?:s\s*)?\d{1,5}$/i.test(q)){setHint('Enter all six postal-code digits.');return;}
   if(q.includes(',')&&/^\s*-?\d/.test(q))return;
   const normalized=(postal??q).toLowerCase();
   if(cache.current.has(normalized)){setRemote(cache.current.get(normalized)!);return;}
   const controller=new AbortController();
   const timer=setTimeout(async()=>{
     setBusy(true);
     try{
       const res=await fetch('/api/place',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:postal??q}),signal:controller.signal});
       const data=await res.json();
       if(controller.signal.aborted)return;
       if(!res.ok){setHint(data.error??'Address search is temporarily unavailable.');return;}
       const list=Array.isArray(data.places)?data.places:[];
       if(cache.current.size>40)cache.current.clear();
       cache.current.set(normalized,list);setRemote(list);
       if(!list.length)setHint('No OneMap matches. Try a building name or MRT exit.');
     }catch{if(!controller.signal.aborted)setHint('Address search is temporarily unavailable.');}
     finally{if(!controller.signal.aborted)setBusy(false);}
   },postal?180:350);
   return ()=>{clearTimeout(timer);controller.abort();};
 },[value,open]);
 function select(p:Place){chosen.current=true;setOpen(false);onSelect(p);}
 return <div className="place-field"><input id={id} role="combobox" aria-autocomplete="list" aria-controls={uid} aria-expanded={open&&!!results.length} aria-activedescendant={open&&active>=0&&results[active]?uid+'-'+active:undefined}
  autoComplete="off" required={required} value={value} placeholder={placeholder} onFocus={()=>{if(!chosen.current)setOpen(true)}} onBlur={()=>setOpen(false)}
  onChange={e=>{chosen.current=false;onChange(e.target.value);setOpen(true)}}
  onKeyDown={e=>{
   if(e.key==='Escape'){setOpen(false);return;}
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(results.length){e.preventDefault();setOpen(true);setActive(i=>e.key==='ArrowDown'?Math.min(i+1,results.length-1):Math.max(i-1,0));}}
   if(e.key==='Enter'&&open&&results[active]){e.preventDefault();select(results[active]);}
  }}/>
  <ul id={uid} role="listbox" className="autocomplete" hidden={!open||!results.length}>{results.map((p,i)=><li id={uid+'-'+i} key={p.name+'-'+p.point.join(',')+'-'+i} role="option" aria-selected={i===active} onMouseDown={e=>e.preventDefault()} onClick={()=>select(p)}><strong>{p.name}</strong>{p.station&&<small>LTA station exit · access not verified</small>}{p.detail&&<small>{p.detail}</small>}</li>)}</ul>
  {open&&(hint||busy)&&<div className="autocomplete-note" role="status">{busy?'Looking up places…':hint}</div>}
 </div>;
}

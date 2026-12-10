'use client';
import dynamic from 'next/dynamic';
import {useEffect,useMemo,useRef,useState,type FormEvent} from 'react';
import {routeKey,pinMarks} from '../lib/map-presentation';
import {validPoint,type Point} from '../lib/core';
import {type Trip,type RouteMode} from '../lib/trip';
import {isTransitMode,tripNearbyReports,tripHitsReport} from '../lib/transit';
import TransitGuide,{transitSequence} from './transit-guide';
import {combinePlaces,labelEntrances,placeId,placeRank,postalCode,type Place} from '../lib/places';
import {liftNoticesNear,type LiftNotice} from '../lib/lifts';
import PlaceField from './place-field';
import TurnGuide from './turn-guide';
import {Icon} from './symbols';
import {entersMarkedArea,type AvoidPin} from '../lib/turn';
import type {AdviceOption} from '../lib/advice';
import RouteChecklist from './route-checklist';
import {PIN_CHECKS_KEY,pinCheckAt,readPinChecks,recordPinCheck,type PinCheck,type OnSiteResult} from '../lib/checklist';
import {changedBarrier,routeUpdateText,type RouteUpdate} from '../lib/route-update';
import {endpointGaps,chooseCloseRoute,gpsReading,WARN_GAP_METRES} from '../lib/accuracy';
import {areaName,categories,loadReports,storageKey,validKind,type Area,type Kind,type LocalReport} from '../lib/local';
import {encodePhoto,SharedDetail,useCommunity} from './community';
import {reportState,stateLabel} from '../lib/community';
import {areaScores} from '../lib/area-scores';
import {filterAccess,type AccessFilter} from '../lib/access-tools';
import {TripText,VenueHandoff} from './access-tools';
import {ProfileLanding} from './travel-profile';
import {TRAVEL_PROFILE_KEY,travelProfiles,readTravelProfile,type TravelProfile} from '../lib/travel-profile';
import type {Impact} from '../lib/impact';
import CaseFollowUp from './follow-up';
import VenueQueue from './venue-queue';
import {facilityActions,readCaseDraft,readReportDraft,type ReportDraft,type FacilityAction} from '../lib/report-draft';
const MapView=dynamic(()=>import('./map'),{ssr:false,loading:()=> <div className="map" aria-label="Loading map"/>});
const empty:Point[]=[];
type Route=Trip;
type SearchTarget='from'|'to'|'map';
const metresLabel=(n:number)=>n>=1000?(n/1000).toFixed(1)+' km':Math.round(n/5)*5+' m';
type LiftFeed={state:'loading'|'available'|'unavailable'|'not-configured';checkedAt?:number;notices?:LiftNotice[]};
type Pick='from'|'to'|'report';
type MobilePanel='map'|'trip'|'reports';
const MOBILE='(max-width: 760px), (max-height: 540px) and (pointer: coarse)';
type AvoidPolicy='all'|'major'|'off';
const norm=(s:string)=>s.normalize('NFKC').trim().toLowerCase();
const landmarks:Place[]=[
 {name:'SIT Punggol Campus',point:[103.9108,1.4093]},
 {name:'Punggol MRT',point:[103.9021,1.4053]},{name:'Waterway Point',point:[103.9023,1.4066]},
 {name:'Tampines MRT',point:[103.9451,1.3533]},{name:'Tampines Mall',point:[103.9447,1.3526]},
 {name:'Our Tampines Hub',point:[103.9402,1.3534]},{name:'City Hall MRT',point:[103.8525,1.2932]},
 {name:'Raffles Place MRT',point:[103.8514,1.284]},
 {name:'Jurong East MRT',point:[103.7423,1.3331]},{name:'Woodlands MRT',point:[103.7865,1.437]},
 {name:'Ang Mo Kio MRT',point:[103.8495,1.3698]},{name:'Bishan MRT',point:[103.8484,1.3508]},
 {name:'Bedok MRT',point:[103.9296,1.324]},{name:'Sengkang MRT',point:[103.8955,1.3917]},
 {name:'Pasir Ris MRT',point:[103.9493,1.373]},{name:'Singapore Botanic Gardens',point:[103.8159,1.3149]},
];
function location(q:string,places:Place[]):Place|null{
 const direct=[...new Map(places.filter(p=>norm(p.name)===norm(q)).map(p=>[placeId(p),p])).values()];if(direct.length===1)return direct[0];if(direct.length>1)return null;
 const pair=q.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);if(pair){const point:Point=[Number(pair[2]),Number(pair[1])];if(validPoint(point))return {name:q.trim(),point};}
 const partial=q.trim().length>=3?places.filter(p=>norm(p.name).includes(norm(q))):[];return partial.length===1?partial[0]:null;
}
export default function Home(){
 const [profile,setProfile]=useState<TravelProfile|null|undefined>(undefined);
 const choseProfile=useRef(false);
 useEffect(()=>{let saved:TravelProfile|null=null;try{saved=readTravelProfile(localStorage.getItem(TRAVEL_PROFILE_KEY));}catch{}setProfile(saved);},[]);
 function saveProfile(next:TravelProfile){setProfile(next);try{localStorage.setItem(TRAVEL_PROFILE_KEY,next);}catch{}}
 if(profile===undefined)return <main className="profile-loading" aria-busy="true"><img src="/silentneed-mark.svg" width="48" height="48" alt=""/><span>Opening SilentNeed…</span></main>;
 if(profile===null)return <ProfileLanding onChoose={next=>{choseProfile.current=true;saveProfile(next);}}/>;
 return <Planner profile={profile} saveProfile={saveProfile} focusOnEntry={choseProfile.current}/>;
}

function Planner({profile,saveProfile,focusOnEntry}:{profile:TravelProfile;saveProfile:(profile:TravelProfile)=>void;focusOnEntry:boolean}){
 const shell=useRef<HTMLElement>(null);
 useEffect(()=>{if(focusOnEntry)shell.current?.focus({preventScroll:true});},[focusOnEntry]);
 const community=useCommunity();
 const [accessFilter,setAccessFilter]=useState<AccessFilter>("all");
 const [includeDemo,setIncludeDemo]=useState(false),[staged,setStaged]=useState(false),[publishing,setPublishing]=useState(false);
 const communityVisible=useMemo(()=>community.reports.filter(r=>community.sandbox||includeDemo||!r.demo),[community.reports,includeDemo,community.sandbox]);
 const filteredCommunity=useMemo(()=>filterAccess(communityVisible,accessFilter),[communityVisible,accessFilter]);
 const communityFresh=useMemo(()=>communityVisible.filter(r=>reportState(r,community.now)==='active'),[communityVisible,community.now]);
 const communityKey=communityFresh.map(r=>r.id).join(',');
 const previousCommunity=useRef('');

 const [outlines,setOutlines]=useState<Area[]>([]),[needAreas,setNeedAreas]=useState(false),[areaFailed,setAreaFailed]=useState(false);
 const [areas,setAreas]=useState<Area[]>([]),[reports,setReports]=useState<LocalReport[]>([]),[ready,setReady]=useState(false),[baseError,setBaseError]=useState(false);
 const [pinChecks,setPinChecks]=useState<PinCheck[]>([]);
 const [fromPlace,setFromPlace]=useState<Place|null>(null),[toPlace,setToPlace]=useState<Place|null>(null);
 const [from,setFrom]=useState(''),[to,setTo]=useState(''),[query,setQuery]=useState('');
 const [selected,setSelected]=useState(''),[activeReport,setActiveReport]=useState(''),[showAreas,setShowAreas]=useState(false),[showExits,setShowExits]=useState(true),[exits,setExits]=useState<Place[]>([]),[exitSelection,setExitSelection]=useState<Place|null>(null),[liftFeed,setLiftFeed]=useState<LiftFeed>({state:'loading'}),[avoidPolicy,setAvoidPolicy]=useState<AvoidPolicy>('all'),[zones,setZones]=useState<AvoidPin[]>([]),[turn,setTurn]=useState<Point|null>(null),[gps,setGps]=useState<{point:Point;metres:number}|null>(null);
 const [pick,setPick]=useState<Pick|null>(null),[focus,setFocus]=useState<{point:Point;key:number;zoom?:number}|null>(null);
 const [listFirst,setListFirst]=useState(false),[mapOnly,setMapOnly]=useState(false);
 const [mobilePanel,setMobilePanel]=useState<MobilePanel>('map');
 const [plannerOpen,setPlannerOpen]=useState(true),[layersOpen,setLayersOpen]=useState(true);
 const [routes,setRoutes]=useState<Route[]>([]),[active,setActive]=useState(0),[mode,setMode]=useState<RouteMode>(travelProfiles[profile].mode);
 const [matches,setMatches]=useState<{target:SearchTarget;places:Place[]}|null>(null),[finding,setFinding]=useState(false),[extraPlaces,setExtraPlaces]=useState<Place[]>([]);
 const [start,setStart]=useState<Point|null>(null),[end,setEnd]=useState<Point|null>(null);
 const [postedId,setPostedId]=useState('');
 const [routeUpdate,setRouteUpdate]=useState<RouteUpdate|null>(null);
 const [routeFailure,setRouteFailure]=useState(''),[lastRouteAt,setLastRouteAt]=useState<number|null>(null);
 const [status,setStatus]=useState(''),[routeBusy,setRouteBusy]=useState(false);
 const [editing,setEditing]=useState(false),[pin,setPin]=useState<Point|null>(null),[pinInput,setPinInput]=useState(''),[kind,setKind]=useState<Kind>('obstruction'),[grade,setGrade]=useState<Impact|''>(''),[extent,setExtent]=useState<'path'|'wide'>('path'),[note,setNote]=useState('');
 const [photo,setPhoto]=useState<File|null>(null),[scanBusy,setScanBusy]=useState(false),[reportError,setReportError]=useState('');
 const [photoPreview,setPhotoPreview]=useState(''),[geminiReady,setGeminiReady]=useState(false),[scanAdvice,setScanAdvice]=useState<(ReportDraft&{notes:string})|null>(null),[scanError,setScanError]=useState('');
 const [draftSummary,setDraftSummary]=useState(''),[draftAction,setDraftAction]=useState<FacilityAction>('inspect_site');
 const typeEdit=useRef(0),extentEdit=useRef(0);
 const autoKind=useRef<{prior:Kind}|null>(null),autoExtent=useRef<{prior:'path'|'wide'}|null>(null);
 const scanRequest=useRef<AbortController|null>(null),gradeSource=useRef<'none'|'gemini'|'manual'>('none'),notesLatest=useRef(''),manualRevision=useRef(0);
 useEffect(()=>{let alive=true;fetch('/api/scan',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(alive)setGeminiReady(d?.configured===true)}).catch(()=>{});return()=>{alive=false;scanRequest.current?.abort();};},[]);
 useEffect(()=>{if(!photo){setPhotoPreview('');return;}const src=URL.createObjectURL(photo);setPhotoPreview(src);return()=>URL.revokeObjectURL(src);},[photo]);
 const modal=useRef<HTMLDialogElement>(null),fab=useRef<HTMLButtonElement>(null),phoneFab=useRef<HTMLButtonElement>(null),reportDetail=useRef<HTMLDivElement>(null),resultPanel=useRef<HTMLDivElement>(null);
 const [ai,setAi]=useState<{route:number;reason:string}|null>(null),[aiBusy,setAiBusy]=useState(false),[aiError,setAiError]=useState('');
 const aiRequest=useRef<AbortController|null>(null);
 const routing=useRef<AbortController|null>(null), searching=useRef<AbortController|null>(null);
 useEffect(()=>{let alive=true;fetch('/areas-outline.json').then(r=>r.ok?r.json():Promise.reject()).then(a=>{if(alive)setOutlines(a)}).catch(()=>{});
   try{setPinChecks(readPinChecks(localStorage.getItem(PIN_CHECKS_KEY)));}catch{}
   try{setReports(loadReports(localStorage.getItem(storageKey)));if(localStorage.getItem('silentneed.list-first')==='1'){setListFirst(true);setMobilePanel('trip');}}catch{setStatus('This browser has blocked local storage. Reports cannot be saved.');}
   fetch('/rail-exits.json').then(r=>r.ok?r.json():Promise.reject()).then(data=>{if(alive)setExits(labelEntrances(data))}).catch(()=>{});
   fetch('/api/lifts').then(r=>r.json()).then(data=>{if(alive)setLiftFeed(data)}).catch(()=>{if(alive)setLiftFeed({state:'unavailable'})});
   setReady(true);return ()=>{alive=false;routing.current?.abort();searching.current?.abort()};
 },[]);
 useEffect(()=>{function sync(e:StorageEvent){if(e.key===storageKey||e.key===null)setReports(loadReports(e.key?e.newValue:null));if(e.key===PIN_CHECKS_KEY||e.key===null)setPinChecks(readPinChecks(e.key?e.newValue:null));}window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);},[]);
 useEffect(()=>{const d=modal.current;if(editing&&d&&!d.open)d.showModal();else if(!editing&&d?.open)d.close();},[editing]);
 useEffect(()=>{
  if(areas.length)return;
  if(!needAreas&&mobilePanel!=='reports'&&!showAreas&&!activeReport&&!selected)return;
  const c=new AbortController();
  fetch('/areas.json',{signal:c.signal}).then(r=>r.ok?r.json():Promise.reject()).then(setAreas).catch(()=>{if(!c.signal.aborted)setAreaFailed(true);});
  return()=>c.abort();
 },[needAreas||mobilePanel==='reports'||showAreas||!!activeReport||!!selected]);
 const places=useMemo(()=>[...outlines.map(a=>({name:a.name,point:a.point})),...landmarks,...exits,...extraPlaces].sort((a,b)=>a.name.localeCompare(b.name)),[outlines,exits,extraPlaces]);
 const sharedScoreKey=community.reports.filter(r=>!r.demo&&reportState(r,community.now)==='active').map(r=>r.id).join(',');
 const badges=useMemo(()=>areaScores(areas,reports,community.reports,community.now),[areas,reports,sharedScoreKey]);
 const district=badges.find(b=>b.area.name===selected), item=[...reports,...communityVisible].find(r=>r.id===activeReport);
 const sharedItem=communityVisible.find(r=>r.id===activeReport);
 const tripReports=useMemo(()=>[...communityFresh,...reports],[communityKey,reports]);
 const allWarnings=useMemo(()=>routes.map(route=>tripNearbyReports(route,tripReports)),[routes,tripReports]);
 useEffect(()=>{if(activeReport&&mobilePanel==='reports'&&matchMedia(MOBILE).matches)reportDetail.current?.scrollIntoView({block:'nearest'});},[activeReport,mobilePanel]);
 const route=routes[active], warnings=allWarnings[active]??[];
 const changeReport=routeUpdate&&communityFresh.find(r=>r.id===routeUpdate.id);
 const mapKey=route?routeKey(route,routes.length>1):[];
 const staleNear=route?tripNearbyReports(route,communityVisible.filter(r=>reportState(r,community.now)==='stale')):[];
 useEffect(()=>{if(!routes.length){setPlannerOpen(true);return;}setPlannerOpen(false);},[routes.length]);
 const quickest=Math.min(...routes.map(r=>r.seconds));
 const selectedPins=useMemo(()=>tripReports.filter(r=>avoidPolicy==='all'||r.grade==='major'&&avoidPolicy==='major'),[tripReports,avoidPolicy]);
 const hitCounts=useMemo(()=>routes.map(r=>mode==='estimate'?selectedPins.filter(p=>entersMarkedArea(r.line,p)).length:0),[routes,selectedPins,mode]);
 const hasAvoidComparison=mode==='estimate'&&(hitCounts.some(h=>h>0)||zones.length>0);
 const firstAvoid=hasAvoidComparison&&start&&end?chooseCloseRoute(routes,start,end,r=>!selectedPins.some(p=>entersMarkedArea(r.line,p))):-1;
 const displayZones=useMemo(()=>mode==='estimate'?selectedPins.filter(pin=>routes.some(r=>entersMarkedArea(r.line,pin))).slice(0,6):[],[selectedPins,routes,mode]);
 const adviceOptions:AdviceOption[]=routes.flatMap((r,i)=>hasAvoidComparison&&!hitCounts[i]?[{route:i+1,seconds:r.seconds,nearby:allWarnings[i]?.length??0}]:[]);
 useEffect(()=>{aiRequest.current?.abort();aiRequest.current=null;setAi(null);setAiError('');setAiBusy(false);return ()=>aiRequest.current?.abort();},[routes,reports,avoidPolicy]);
 const alternatives=useMemo(()=>routes.flatMap((r,i)=>i===active||r.transit?[]:[{line:r.line,number:i+1}]),[routes,active]);
 useEffect(()=>{if(routes.length&&matchMedia(MOBILE).matches)resultPanel.current?.closest('.navigator')?.scrollTo({top:0});},[routes]);
 const gaps=route&&!route.transit&&start&&end?endpointGaps(route,start,end):null;
 const firstIssue=route?warnings.find(w=>tripHitsReport(route,w.report)):undefined;
 const hasEntranceGap=gaps?.some(g=>g.metres>=WARN_GAP_METRES)??false;
 const pinWarnings=[start,end].flatMap((point,i)=>{
  const check=point&&pinCheckAt(pinChecks,point,Math.max(Date.now(),community.now));
  return check?.result==='barrier-seen'?[{label:i===0?'start':'destination',stale:check.stale}]:[];
 });
 function savePinCheck(point:Point,outcome:OnSiteResult|null){
  try{const next=recordPinCheck(readPinChecks(localStorage.getItem(PIN_CHECKS_KEY)),point,outcome,Date.now());localStorage.setItem(PIN_CHECKS_KEY,JSON.stringify(next));setPinChecks(next);return true;}catch{return false;}
 }
 const autoImpact=scanAdvice?.notes===note.trim()&&scanAdvice.impact===grade&&gradeSource.current==='gemini';
 const routeLifts=useMemo(()=>{
  if(!route||liftFeed.state!=='available')return [];
  if(!route.transit)return liftNoticesNear(route.line,liftFeed.notices??[],exits);
  const points=route.transit.legs.filter(l=>l.mode==='rail').flatMap(l=>[l.fromPoint,l.toPoint]).filter(validPoint);
  return [...new Set(points.flatMap(p=>liftNoticesNear([p],liftFeed.notices??[],exits)))];
 },[route,liftFeed,exits]);
 function invalidateRoute(){setRouteUpdate(null);routing.current?.abort();routing.current=null;setZones([]);setTurn(null);setRouteBusy(false);setRoutes([]);setActive(0);setStart(null);setEnd(null);setRouteFailure('');setLastRouteAt(null);setStatus('');}
 function clearSearch(){searching.current?.abort();searching.current=null;setFinding(false);setMatches(null);}
 function change(which:'from'|'to',value:string,place:Place|null=null){clearSearch();invalidateRoute();if(which==='from'){setFrom(value);setFromPlace(place);}else{setTo(value);setToPlace(place);}}
 function showPlace(val:Place){setSelected(areas.some(a=>a.name===val.name)?val.name:'');setActiveReport('');centre(val.point);setStatus('Showing '+val.name+'.');}
 async function findPlace(target:SearchTarget,value:string){
  clearSearch();setStatus('');
  if(value.trim().length<3){setStatus('Enter at least 3 characters, or pick a location on the map.');return;}
  const controller=new AbortController();searching.current=controller;setFinding(true);
  try{const r=await fetch('/api/place',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:value}),signal:controller.signal});const d=await r.json();
   if(controller.signal.aborted)return;
   const local=placeRank(value,places);const candidates=combinePlaces(value,places,r.ok&&Array.isArray(d.places)?d.places:[]);
   if(!r.ok&&!local.length){setStatus(d.error??'Place search is unavailable.');return;}
   const code=postalCode(value);
   const exact=code?candidates.filter((p:Place)=>p.name.includes(code)):candidates;
   if(!exact.length){setStatus('No matching Singapore address. Try a building name or MRT exit.');return;}
   setMatches({target,places:exact});setStatus('Choose the matching '+(target==='from'?'start location':target==='to'?'destination':'place')+'.');
  }catch{if(!controller.signal.aborted)setStatus('Place search is unavailable. Try picking a point on the map.');}
  finally{if(searching.current===controller){searching.current=null;setFinding(false);}}
 }
 function choosePlace(target:SearchTarget,val:Place){
  setExtraPlaces(old=>[val,...old.filter(p=>placeId(p)!==placeId(val))].slice(0,40));
  if(target==='map'){clearSearch();setQuery(val.name);showPlace(val);setMobilePanel('map');}else{change(target,val.name,val);setMobilePanel('trip');}
 }
 function centre(point:Point,zoom?:number){setFocus({point,key:Date.now(),zoom});}
 function focusTurn(point:Point|null){setTurn(point);if(point)centre(point,18);}
 function locate(setter:(p:Point)=>void,feedback:(s:string)=>void){
   if(!navigator.geolocation){feedback('Location isn’t available. Choose a place or pin instead.');return;}
   navigator.geolocation.getCurrentPosition(p=>{
    const reading=gpsReading(p.coords);
    if(!reading){feedback('Location is outside the Singapore map or could not be measured. Choose a pin instead.');return;}
    setGps(reading);centre(reading.point,16);
    if(!reading.precise){feedback('GPS uncertainty is about '+reading.metres+' m. The blue circle is a guide only; tap the actual entrance or obstruction instead.');return;}
    setter(reading.point);
   },()=>feedback('Location unavailable. Choose an entrance or map pin.'),{timeout:12000,maximumAge:0,enableHighAccuracy:true});
 }
 function pickPoint(p:Point){
   if(!validPoint(p)){setStatus('Choose a point in Singapore.');return;}
   const text=p[1].toFixed(6)+', '+p[0].toFixed(6);
   if(pick==='report'){setPin(p);setPinInput(text);setEditing(true);}
   else if(pick){change(pick,text);setMobilePanel('trip');}
   setPick(null);
 }
 async function directions(e:FormEvent){
  e.preventDefault();const a=fromPlace??location(from,places),b=toPlace??location(to,places);
  if(!a){await findPlace('from',from);return;}
  if(!b){await findPlace('to',to);return;}
  clearSearch();invalidateRoute();setStart(a.point);setEnd(b.point);
  await getRoutes(a.point,b.point);
 }
 async function getRoutes(a:Point,b:Point,currentReports=tripReports,policy:AvoidPolicy=avoidPolicy,requestMode:RouteMode=mode,change?:RouteUpdate){
  setRouteUpdate(change??null);
  routing.current?.abort();const controller=new AbortController();routing.current=controller;setRouteBusy(true);setStatus('');
  if(liftFeed.state!=='not-configured')void fetch('/api/lifts',{cache:'no-store',signal:controller.signal}).then(r=>r.json()).then(data=>{if(!controller.signal.aborted)setLiftFeed(data)}).catch(()=>{});
  const avoidPins=requestMode==='estimate'&&policy!=='off'?currentReports.filter(r=>policy==='all'||r.grade==='major').slice(0,100).map(({point,grade,extent})=>({point,grade,extent})):[];
  try{
   const r=await fetch('/api/route',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({start:a,end:b,mode:requestMode,...(requestMode==='estimate'?{avoidPins}:{})}),signal:controller.signal});
   const d=await r.json();if(controller.signal.aborted)return;
   if(!r.ok){if(change)setRouteUpdate({...change,outcome:'unavailable'});setRouteFailure(d.error??'Directions are unavailable.');return;}
   const next=d.routes as Route[];
   setRouteFailure('');setLastRouteAt(Date.now());setRoutes(next);const qualified=chooseCloseRoute(next,a,b,r=>!avoidPins.some(pin=>entersMarkedArea(r.line,pin)));setActive(Math.max(0,qualified));setTurn(null);setZones(d.detour==='checked'&&Array.isArray(d.excluded)?d.excluded:[]);
   if(change)setRouteUpdate(qualified>=0?{...change,outcome:'detour',after:next[qualified].seconds}:{...change,outcome:d.detour==='unavailable'?'unavailable':'no-detour'});
   if(d.detour==='checked'||d.detour==='existing')setStatus(d.detour==='existing'?'An existing route avoids the marked area. No extra detour request was needed.':'Detour checked. Review which options avoid the marked area.');
   if(d.detour==='unavailable')setStatus('No usable detour response. The original options are shown with their warnings.');
   if(d.detour==='endpoint')setStatus('A report is too close to the start or finish to route around. Try a different entrance.');
  }catch{if(!controller.signal.aborted){if(change)setRouteUpdate({...change,outcome:'unavailable'});setRouteFailure('Could not connect to directions. Try again.');}}
  finally{if(routing.current===controller){routing.current=null;setRouteBusy(false);}}
 }
 useEffect(()=>{
  if(previousCommunity.current===communityKey||routeBusy)return;
  const previous=previousCommunity.current;previousCommunity.current=communityKey;setZones([]);
  if(!route||!start||!end||mode!=='estimate'||avoidPolicy==='off')return;
  const added=changedBarrier(previous,route.line,selectedPins.filter(p=>communityFresh.some(r=>r.id===p.id)));
  if(!added)return;
  const update:RouteUpdate={id:added.id,before:route.seconds,outcome:'checking'};
  const alt=chooseCloseRoute(routes,start,end,candidate=>!selectedPins.some(p=>entersMarkedArea(candidate.line,p)));
  if(alt>=0){setActive(alt);setTurn(null);setRouteUpdate({...update,outcome:'detour',after:routes[alt].seconds});setStatus('');}
  else void getRoutes(start,end,tripReports,avoidPolicy,mode,update);
 },[communityKey,routeBusy,route,start,end,mode,avoidPolicy,selectedPins,routes,communityFresh,tripReports]);
 function save(next:LocalReport[]){try{localStorage.setItem(storageKey,JSON.stringify(next));setReports(next);return true;}catch{return false;}}
 function cancelScan(){scanRequest.current?.abort();scanRequest.current=null;setScanBusy(false);}
 function closeReport(){if(publishing)return;cancelScan();setEditing(false);}
 function discardDraft(){
  if(autoKind.current){setKind(autoKind.current.prior);autoKind.current=null;}
  if(autoExtent.current){setExtent(autoExtent.current.prior);autoExtent.current=null;}
  setDraftSummary('');setDraftAction('inspect_site');
 }
 function openReport(){cancelScan();discardDraft();setPostedId('');setStaged(false);setPin(null);setPinInput('');setKind('obstruction');gradeSource.current='none';setGrade('');setExtent('path');notesLatest.current='';setNote('');setPhoto(null);setScanAdvice(null);setScanError('');setReportError('');setPick(null);setEditing(true);}
 function manualImpact(impact:Impact){manualRevision.current++;gradeSource.current='manual';setGrade(impact);setReportError('');}
 function changeNotes(value:string){
  notesLatest.current=value;setNote(value);
  if(value.trim()!==scanAdvice?.notes){discardDraft();if(scanAdvice){setScanAdvice(null);setScanError('Notes changed. Reanalyze the photo or finish the report manually.');}if(gradeSource.current==='gemini'){gradeSource.current='none';setGrade('');}}
 }
 function photoChosen(file:File|undefined,auto:boolean){
  if(!file)return;
  cancelScan();discardDraft();setPhoto(file);setScanAdvice(null);setScanError('');setReportError('');
  if(gradeSource.current==='gemini'){gradeSource.current='none';setGrade('');}
  if(auto)void analyse(file);
 }
 function removePhoto(){
  cancelScan();discardDraft();setPhoto(null);setScanAdvice(null);setScanError('');
  if(gradeSource.current==='gemini'){gradeSource.current='none';setGrade('');}
 }
 async function addReport(e:FormEvent){
  e.preventDefault();
  if(publishing||scanBusy)return;
  if(!community.enabled||community.unavailable){setReportError('Connect to the Wi-Fi host before posting.');return;}
  const point=pin??location(pinInput,places)?.point;
  if(!point){setReportError('Choose a location for the obstruction first.');return;}
  if(!photo&&note.trim().length<8){setReportError('Add a photo or describe the obstruction in at least eight characters.');return;}
  if(!grade){setReportError('Choose Minor or Major before posting.');return;}
  setPublishing(true);setReportError('');
  try{
   const encoded=photo?await encodePhoto(photo):null;
   const caseDraft=photo&&scanAdvice?.notes===note.trim()&&draftSummary.trim()?readCaseDraft({summary:draftSummary,action:draftAction}):null;
   if(!caseDraft&&photo&&scanAdvice?.notes===note.trim()&&draftSummary.trim()){setReportError('Use at least 5 characters for the case description, or leave it empty.');return;}
   const shared=await community.send({action:'add',point,kind,grade,extent,note:note.trim(),photo:encoded,demo:staged,caseDraft});
   if(shared.demo)setIncludeDemo(true);
   setEditing(false);setPostedId(shared.id);setActiveReport(shared.id);setSelected('');setLayersOpen(true);setMobilePanel('reports');centre(point);
   setStatus(community.sandbox?'Practice report saved in this judge session.':shared.demo?'Practice report posted. Only viewers who enable staged reports can see it.':'Posted to Shared reports. Other devices on this Wi-Fi can see it.');
   requestAnimationFrame(()=>(matchMedia(MOBILE).matches?phoneFab:fab).current?.focus());
  }catch(error){setReportError(error instanceof Error?error.message:'Could not post this report.');}
  finally{setPublishing(false);}
 }
 function loadReportsSafely(fallback:LocalReport[]){try{return loadReports(localStorage.getItem(storageKey));}catch{return fallback;}}
 async function askAI(){
  if(adviceOptions.length<2)return;
  aiRequest.current?.abort();const controller=new AbortController();aiRequest.current=controller;setAiBusy(true);setAiError('');setAi(null);
  try{
   const res=await fetch('/api/route-advice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({options:adviceOptions}),signal:controller.signal});
   const result=await res.json();if(controller.signal.aborted)return;
   if(!res.ok){setAiError(result.error??'AI comparison unavailable.');return;}
   if(!adviceOptions.some(x=>x.route===result.route)){setAiError('AI suggested an option outside this comparison.');return;}
   setAi(result);
  }catch{if(!controller.signal.aborted)setAiError('AI comparison unavailable. Use the route labels and ETAs.');}
  finally{if(aiRequest.current===controller){aiRequest.current=null;setAiBusy(false);}}
 }
 async function analyse(file:File){
  cancelScan();
  const controller=new AbortController();scanRequest.current=controller;
  const notes=notesLatest.current.trim(),revision=manualRevision.current;
  const kindRevision=typeEdit.current,extentRevision=extentEdit.current;
  const originalKind=autoKind.current?.prior??kind,originalExtent=autoExtent.current?.prior??extent;
  discardDraft();setScanBusy(true);setScanError('');setScanAdvice(null);
  if(gradeSource.current==='gemini'){gradeSource.current='none';setGrade('');}
  try{
   const data=await encodePhoto(file);
   if(controller.signal.aborted)return;
   const response=await fetch('/api/scan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data,notes}),signal:controller.signal});
   const result=await response.json();
   if(controller.signal.aborted)return;
   if(!response.ok)throw Error(result.error??'Gemini could not analyze this photo.');
   const advice=readReportDraft(result);
   if(!advice)throw Error('Gemini did not return a usable suggestion.');
   setScanAdvice({...advice,notes});
   if(notes!==notesLatest.current.trim())return;
   if(advice.kind!=='unknown'&&kindRevision===typeEdit.current){autoKind.current={prior:originalKind};setKind(advice.kind);}
   if(advice.extent!=='unknown'&&extentRevision===extentEdit.current){autoExtent.current={prior:originalExtent};setExtent(advice.extent);}
   setDraftSummary(advice.summary);setDraftAction(advice.action);
   if(advice.impact!=='uncertain'&&notes===notesLatest.current.trim()&&manualRevision.current===revision){
    gradeSource.current='gemini';setGrade(advice.impact);setReportError('');
   }
  }catch(error){if(!controller.signal.aborted)setScanError(error instanceof Error?error.message:'Analysis failed. Choose the impact manually.');}
  finally{if(scanRequest.current===controller){scanRequest.current=null;setScanBusy(false);}}
 }
 function changeProfile(next:TravelProfile){
  if(next===profile)return;
  const nextMode=travelProfiles[next].mode;
  saveProfile(next);setMode(nextMode);setAvoidPolicy('all');setPlannerOpen(true);
  // Do not carry over results or a late response from the previous profile.
  // Reuse the exact selected points if a trip has already been requested.
  const a=start,b=end;
  invalidateRoute();
  if(a&&b){setStart(a);setEnd(b);void getRoutes(a,b,tripReports,'all',nextMode);}
 }
 function skipTo(section:'trip'|'reports'){
  setMapOnly(false);setMobilePanel(section);if(section==='reports')setLayersOpen(true);
  requestAnimationFrame(()=>document.getElementById(section==='trip'?'planner-panel':'reports-panel')?.focus());
 }
 return <main ref={shell} tabIndex={-1} aria-label="SilentNeed map and trip planner" className="shell" data-mobile-panel={mobilePanel} data-list-first={listFirst&&!mapOnly} data-map-picking={!!pick} data-has-route={!!route}>
  {!pick&&<nav className="skip-controls" aria-label="Keyboard shortcuts"><button type="button" className="primary" onClick={()=>skipTo('trip')}>Skip to trip planner</button><button type="button" className="primary" onClick={()=>skipTo('reports')}>Skip to reports</button></nav>}
  <header className="phone-header">
    <img src="/silentneed-mark.svg" alt="" width="40" height="40"/>
    <div><span className="brand-kicker">SINGAPORE ACCESS MAP</span><h1>SilentNeed</h1></div>
    <span className="phone-network"><i aria-hidden="true"/>{community.sandbox?'Judge sandbox':community.enabled?(community.unavailable?'Wi-Fi offline':'Wi-Fi sharing'):'This device'}</span>
  </header>
  <MapView outlines={outlines} badges={badges} reports={tripReports} exits={showExits?exits:[]} onExit={p=>{setExitSelection(p);setActiveReport('');setSelected('');setLayersOpen(true);setMobilePanel('reports');}} line={route?.line??empty} transitLegs={route?.transit?.legs} gaps={gaps} gps={gps} zones={displayZones.length?displayZones:zones} turn={turn} alternatives={alternatives} onRoute={number=>{setActive(number-1);setTurn(null)}} start={start} end={end} selected={selected} showAreas={showAreas} picking={!!pick} onPick={pickPoint} focus={focus} mobilePanel={pick?'map':mobilePanel} onBaseError={setBaseError}
   onArea={name=>{setSelected(name);setActiveReport('');setLayersOpen(true);setMobilePanel('reports')}} onReport={id=>{setActiveReport(id);setSelected('');setLayersOpen(true);setMobilePanel('reports')}}/>
  {!pick&&mapKey.length>0&&<aside className="route-map-key" aria-label="Map line key">{mapKey.map(row=><span key={row.tone}><i data-line={row.tone} aria-hidden="true"/>{row.label}</span>)}</aside>}
  {!pick&&route&&mobilePanel==='map'&&<button type="button" className="phone-trip-peek" onClick={()=>skipTo('trip')}>
    <span className="peek-icon"><Icon name={route.transit?'train':'route'}/></span>
    <span><strong>~{Math.max(1,Math.round(route.seconds/60))} min · Route {active+1}</strong><small>{routeUpdate&&changeReport?routeUpdateText(routeUpdate):warnings.length?warnings.length+' nearby '+(warnings.length===1?'report':'reports')+(warnings.some(w=>w.report.grade==='major')?' · major nearby':''):'View trip and directions'}</small></span>
    <Icon name="chevron" className="flip"/>
  </button>}
  <datalist id="places">{Array.from(new Set(places.map(p=>p.name))).map(name=><option key={name} value={name}/>)}</datalist>
  <section id="planner-panel" tabIndex={-1} className="panel navigator" aria-label="Map search and directions" data-trip={!!route}>
   <header className="brand">
    {/* Static local vector. The app name supplies the accessible label. */}
    <img className="logo" src="/silentneed-mark.svg" alt="" width="48" height="48"/>
    <div className="brand-copy"><span className="brand-kicker">ACCESSIBLE TRIP PLANNER</span><h1>SilentNeed</h1></div>
    <span className="pill">SG</span>
   </header>
   <header className="phone-sheet-heading"><div><span className="brand-kicker">TRIP PLANNER</span><h2>{route?'Compare your routes':'Where are you going?'}</h2></div><button type="button" className="subtle" aria-label="Close trip panel" onClick={()=>setMobilePanel('map')}><Icon name="close"/></button></header>
   {route&&<div className="route-result" ref={resultPanel}>
    <header className="trip-glance" aria-label="Selected route summary" aria-live="polite">
     <div><span className="eyebrow">ROUTE {active+1}</span><h3>~{Math.max(1,Math.round(route.seconds/60))} min</h3></div>
     <div><strong>{route.transit?metresLabel(route.transit.walkMetres)+' walk/roll':metresLabel(route.metres)}</strong><p>{routeFailure?'Refresh failed · previous route':route.transit?'Bus / rail estimate':mode==='estimate'?'Wheelchair estimate':'Walking estimate'}</p></div>
    </header>
    <p className="trip-caveat"><Icon name="info"/> {mode==='walking'?'May include stairs.':'Step-free access isn’t verified.'}</p>
    {routeUpdate&&changeReport&&<div className={'route-change '+routeUpdate.outcome} role="status">
     <strong>{routeUpdateText(routeUpdate)}</strong>
     <button type="button" className="warning-link" onClick={()=>{setSelected('');setActiveReport(changeReport.id);setLayersOpen(true);setMobilePanel('reports');centre(changeReport.point,18)}}>{changeReport.demo?'Practice report':'Community report'}: {categories[changeReport.kind]}</button>
    </div>}
    <ul className="trip-flags" aria-label="Route alerts">
      {hasAvoidComparison&&firstAvoid<0&&!(changeReport&&routeUpdate?.outcome==='no-detour')?<li className="trip-flag danger"><Icon name="warning"/> No option avoids all marked obstructions.</li>
       :firstAvoid>=0&&active!==firstAvoid?<li className="trip-flag danger"><Icon name="warning"/> Route {firstAvoid+1} avoids the marked areas.</li>:null}
      {firstIssue?<li className="trip-flag danger"><Icon name="warning"/><button className="warning-link" type="button" onClick={()=>{setActiveReport(firstIssue.report.id);setLayersOpen(true);setMobilePanel('reports');centre(firstIssue.report.point,18)}}>{firstIssue.report.grade==='major'?'Major report: ':''}{categories[firstIssue.report.kind]} · {firstIssue.along<10?'near start':metresLabel(firstIssue.along)+' from start'}</button></li>
       :<li className="trip-flag"><Icon name="pin"/> {warnings.length?warnings.length+' nearby '+(warnings.length===1?'report':'reports')+(warnings.some(w=>w.report.grade==='major')?' · major nearby':''):'No nearby reports'}</li>}
      {firstIssue&&communityVisible.find(r=>r.id===firstIssue.report.id)?.followUp?.team&&<li className="trip-flag"><Icon name="layers"/> Wi-Fi follow-up: {communityVisible.find(r=>r.id===firstIssue.report.id)?.followUp?.team}</li>}
      {hasEntranceGap&&<li className="trip-flag danger"><Icon name="pin"/> Path doesn’t reach a selected pin. Open the access checklist.</li>}
      {pinWarnings.map(w=><li className="trip-flag danger" key={w.label}><Icon name="warning"/> {w.stale?'Older note: barrier at ':'You noted a barrier at '}{w.label}. Route still uses the pin.</li>)}
      {routeLifts.length>0&&<li className="trip-flag danger"><Icon name="lift"/> MRT lift notice · {routeLifts[0].station}{routeLifts.length>1?' + '+(routeLifts.length-1):''}</li>}
      {staleNear.length>0&&<li className="trip-flag"><Icon name="clock"/> {staleNear.length} {staleNear.length===1?'older report needs':'older reports need'} rechecking.</li>}
    </ul>
    {start&&end&&<RouteChecklist route={route} from={{name:from,detail:fromPlace?.detail,point:start}} to={{name:to,detail:toPlace?.detail,point:end}}
      gaps={gaps} nearby={warnings} old={staleNear} shared={communityVisible} checks={pinChecks} now={Math.max(Date.now(),community.now)}
      onFocus={point=>{setMapOnly(true);setMobilePanel('map');centre(point,18);}}
      onAdjust={(which,point)=>{setPick(which);centre(point,18);}}
      onReport={(id,point)=>{setSelected('');setActiveReport(id);setLayersOpen(true);setMobilePanel('reports');centre(point,18);}}
      onSave={savePinCheck}/>}
    {routes.length>1&&<div className="route-options compact-options" role="group" aria-label="Compare routes">{routes.map((option,i)=>{
      const hits=allWarnings[i]??[], major=hits.some(w=>w.report.grade==='major'), blocked=hits.some(w=>tripHitsReport(option,w.report));
      return <button type="button" key={i} aria-pressed={i===active} onClick={()=>{setActive(i);setTurn(null)}}>
       <strong><span className="route-number" aria-hidden="true">{i+1}</span> Route {i+1}</strong>
       <span className="route-time">~{Math.max(1,Math.round(option.seconds/60))} min{option.seconds-quickest>=60?' (+'+Math.round((option.seconds-quickest)/60)+')':''}</span>
       {option.transit&&<span className="option-sub">{transitSequence(option.transit)} · {option.transit.transfers} {option.transit.transfers===1?'transfer':'transfers'}</span>}
       {blocked?<span className="route-risk option-sub">Crosses a marked area</span>:hasAvoidComparison&&!hitCounts[i]?<span className="route-clear option-sub">Avoids marked areas</span>:major?<span className="route-risk option-sub">Major report nearby</span>:null}
      </button>;
    })}</div>}
    {route.transit&&<TransitGuide trip={route.transit} onFocus={point=>{focusTurn(point);setMobilePanel('map')}}/>}
    {route.steps.length>0&&<TurnGuide key={active+':'+route.line[0]?.join(',')+':'+route.metres} trip={route} onTurn={focusTurn}/>}
    <details className="trip-detail"><summary><Icon name="layers"/> Trip details</summary>
     {lastRouteAt&&<p className="small">Estimate checked {new Date(lastRouteAt).toLocaleTimeString('en-SG',{timeZone:'Asia/Singapore',hour:'2-digit',minute:'2-digit'})} SGT.</p>}
     {start&&end&&!routeFailure&&<button type="button" className="subtle" onClick={()=>void getRoutes(start,end)} disabled={routeBusy}>{routeBusy?'Refreshing directions…':'Refresh directions'}</button>}
     <TripText trip={route} from={from} to={to} warnings={warnings}/>
     {adviceOptions.length>=2&&<div className="ai-advice"><button type="button" className="subtle" disabled={aiBusy} onClick={askAI}><Icon name="spark"/>{aiBusy?'Comparing…':'Compare detours with Gemini'}</button><p className="small">Sends route numbers, times and report counts only.</p>{ai&&<p role="status"><strong>AI pick: Route {ai.route}.</strong> {ai.reason} <button type="button" className="subtle" onClick={()=>{setActive(ai.route-1);setTurn(null)}}>Show route</button></p>}{aiError&&<p role="status">{aiError}</p>}</div>}
    <div className="route-warning">
     <strong>{warnings.length?warnings.length+' saved '+(warnings.length===1?'report':'reports')+' near this route':'No current reports found nearby'}</strong>
     <p>{route.transit?'Only mapped walk/roll connections are checked for reports, not vehicle paths. This does not reroute a bus or train.':'The app checks reports within 30 m of the route. A pin may be on a different path. No reports does not mean the route is clear.'}</p>

     {warnings.length>0&&<ul className="trip-reports">{warnings.map(({report:r,along,away})=><li key={r.id}><button type="button" className="warning-link" onClick={()=>{setSelected('');setActiveReport(r.id);setLayersOpen(true);setMobilePanel('reports');centre(r.point)}}>{categories[r.kind]} <span>{r.grade==='major'?'· Major':''}</span></button>{communityVisible.some(x=>x.id===r.id)&&<span className="community-label">{communityVisible.find(x=>x.id===r.id)?.demo?'Staged demo':'Shared · reported active'}</span>}<p>{route.transit?'Near a walk/roll connection':along<10?'Near the start':'About '+metresLabel(along)+' into the trip'} · {Math.round(away)} m from route<br/><time dateTime={new Date(r.created).toISOString()}>{new Date(r.created).toLocaleDateString('en-SG')}</time>{r.note?' · '+r.note:''}</p></li>)}</ul>}
     {staleNear.length>0&&<p><strong>Older reports need rechecking:</strong> {staleNear.map(({report:r})=><button type="button" className="warning-link" key={r.id} onClick={()=>{setActiveReport(r.id);setLayersOpen(true);setMobilePanel('reports');centre(r.point,18)}}>{categories[r.kind]} · needs recheck</button>)} These aren’t used for automatic detours.</p>}
    </div>

    <div className="route-warning"><strong className="section-title"><Icon name="lift"/> MRT lift maintenance</strong>
      {liftFeed.state==='available'?<><p>Checked {new Date(liftFeed.checkedAt??0).toLocaleTimeString('en-SG',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Singapore'})}. {routeLifts.length?'Station notices near this route:':'No matching station notices in this check.'} It’s not an all-clear.</p>
      {routeLifts.map((n,i)=><p key={i}><strong>{n.station} ({n.code})</strong> {n.description||n.liftId} · Confirm the affected exit with the operator.</p>)}</>:<p>{liftFeed.state==='not-configured'?'Optional LTA DataMall key not added. Live lift notices aren’t checked.':liftFeed.state==='loading'?'Checking LTA…':'LTA feed unavailable. Verify the lift before leaving.'}</p>}
    </div>
    </details>
   </div>}
   <div className="profile-setting">
    <label htmlFor="travel-profile"><Icon name={profile==='wheelchair'?'wheelchair':'walk'}/> Travel profile</label>
    <select id="travel-profile" value={profile} aria-describedby="profile-mode-hint" onChange={e=>{const next=readTravelProfile(e.target.value);if(next)changeProfile(next);}}>{(Object.keys(travelProfiles) as TravelProfile[]).map(key=><option key={key} value={key}>{travelProfiles[key].label}</option>)}</select>
    <p id="profile-mode-hint">{route?'Switch to replan with the same pins.':'Your profile sets the default route.'}</p>
   </div>
   {route&&<button type="button" className="planner-toggle" aria-expanded={plannerOpen} aria-controls="planner-fields" onClick={()=>setPlannerOpen(open=>!open)}><Icon name="route"/><span>{plannerOpen?'Hide trip setup':'Edit trip'}</span><Icon name="chevron" className={plannerOpen?'flip':''}/></button>}
   <div id="planner-fields" hidden={!!route&&!plannerOpen}>
   <form className="search" onSubmit={e=>{e.preventDefault();const val=location(query,places);if(val){clearSearch();showPlace(val);setMobilePanel('map');}else void findPlace('map',query);}}>
    <label className="sr" htmlFor="search">Find a place</label><Icon name="search"/><PlaceField id="search" value={query} places={places} onChange={v=>{clearSearch();setQuery(v)}} onSelect={p=>choosePlace('map',p)} placeholder="Search postal code or landmark"/><button disabled={finding}>Find</button>
   </form>
   <form className="directions" onSubmit={directions}>
    <div className="waypoint"><Icon name="start" className="origin-icon"/><label htmlFor="from">From</label><PlaceField id="from" value={from} places={places} onChange={v=>change('from',v)} onSelect={p=>choosePlace('from',p)}/><button type="button" aria-label="Pick start on map" title="Pick start on map" onClick={()=>setPick('from')}><Icon name="locate"/></button></div>
    <div className="waypoint"><Icon name="pin" className="destination-icon"/><label htmlFor="to">To</label><PlaceField id="to" value={to} places={places} onChange={v=>change('to',v)} onSelect={p=>choosePlace('to',p)}/><button type="button" aria-label="Pick destination on map" title="Pick destination on map" onClick={()=>setPick('to')}><Icon name="locate"/></button></div>
    {fromPlace?.detail&&<p className="small">Start: {fromPlace.detail}</p>}
    {toPlace?.detail&&<p className="small">Destination: {toPlace.detail}</p>}
    <button type="button" className="subtle list-first-toggle" aria-pressed={listFirst} onClick={()=>{const next=!listFirst;setListFirst(next);setMapOnly(false);try{localStorage.setItem('silentneed.list-first',next?'1':'0');}catch{}}}>List-first view {listFirst?'on':'off'}</button>
    <div className="trip-settings">
     <label htmlFor="trip-mode">Travel mode</label><select id="trip-mode" value={mode} onChange={e=>{invalidateRoute();setMode(e.target.value as RouteMode);}}><option value={travelProfiles[profile].mode}>{profile==='wheelchair'?'Wheelchair map estimate':'Walking only'}</option><option value="transit">Bus &amp; MRT</option><option value="bus">Bus only</option><option value="rail">MRT / LRT only</option></select>
    </div>
    <p className="small">Postal codes find buildings. Choose a specific MRT exit or drop an entrance pin to get the correct side.</p>
    {mode==='estimate'&&<><p className="mode-note">Unverified estimate. It can still include steps or other barriers.</p><div className="trip-settings"><label htmlFor="avoid-policy">Obstruction avoidance</label><select id="avoid-policy" value={avoidPolicy} onChange={e=>{const choice=e.target.value as AvoidPolicy;setAvoidPolicy(choice);setRouteUpdate(null);setZones([]);if(!start||!end||!route)return;if(choice==='off'){setStatus('Showing existing routes with warnings only.');return;}const checks=tripReports.filter(r=>choice==='all'||r.grade==='major');if(!routes.some(candidate=>checks.some(pin=>entersMarkedArea(candidate.line,pin)))){setStatus('No selected marked area intersects these routes.');return;}const i=routes.findIndex(candidate=>!checks.some(pin=>entersMarkedArea(candidate.line,pin)));if(i>=0){setActive(i);setTurn(null);setStatus('Using Route '+(i+1)+': it avoids the marked area.');}else void getRoutes(start,end,tripReports,choice);}}><option value="all">Avoid major and minor</option><option value="major">Avoid major only</option><option value="off">Show warnings only</option></select></div><p className="small">Matching pin areas go to the route provider. Notes and photos stay out of routing.</p></>}
    {isTransitMode(mode)&&<p className="mode-note">Leave now · Singapore time. Transit doesn’t use wheelchair routing. Transfers and paths to stops are not verified step-free.</p>}
    <div className="route-actions"><button type="button" className="subtle" onClick={()=>locate(p=>{change('from',p[1].toFixed(6)+', '+p[0].toFixed(6));setStatus('GPS starting pin set. Verify the correct side and entrance on the map.');},message=>{setStatus(message);if(message.startsWith('GPS uncertainty'))setPick('from');})}><Icon name="locate"/>Use my location</button><button className="primary" disabled={routeBusy||finding}><Icon name="route"/>{routeBusy?'Finding routes…':'Find routes'}</button></div>
   </form>
   </div>
   {matches&&<section className="place-results" aria-label="Matching places"><strong>Matching places</strong><ul>{matches.places.map((p,i)=><li key={i}><button type="button" onClick={()=>choosePlace(matches.target,p)}>{p.name}</button></li>)}</ul></section>}
   {routeFailure&&<div className="feedback" role="status"><strong>{route?'Showing the previous estimate.':'No directions loaded.'}</strong> {routeFailure}{start&&end&&<button type="button" className="subtle" onClick={()=>void getRoutes(start,end)} disabled={routeBusy}>Retry directions</button>}</div>}
   {(status||baseError)&&<div className="feedback" role="status">{status}{baseError&&<p>Street tiles unavailable. Estate outlines and local reports can still be shown.</p>}</div>}
  </section>
  <section id="reports-panel" tabIndex={-1} className="panel legend" aria-label="Map legend">
    <header className="phone-sheet-heading"><div><span className="brand-kicker">MAP LAYERS</span><h2>Reports &amp; access</h2></div><button type="button" className="subtle" aria-label="Close reports panel" onClick={()=>setMobilePanel('map')}><Icon name="close"/></button></header>
    <header className="layer-heading"><button type="button" aria-expanded={layersOpen} aria-controls="layer-content" onClick={()=>setLayersOpen(open=>!open)}><span className="layer-icon"><Icon name="layers"/></span><span><span className="eyebrow">MAP LAYERS</span><strong>Access data</strong></span><Icon name="chevron" className={layersOpen?'flip':''}/></button></header>
    <div id="layer-content" hidden={!layersOpen}>
    <div className="report-pin-key" aria-label="Report marker key"><span><i className="report-map-pin major" aria-hidden="true">{pinMarks.major}</i> Major</span><span><i className="report-map-pin minor" aria-hidden="true">{pinMarks.minor}</i> Minor</span><span><i className="report-map-pin practice" aria-hidden="true">{pinMarks.practice}</i> Practice</span></div>
    <label className="avoid-setting"><input type="checkbox" checked={showExits} onChange={e=>setShowExits(e.target.checked)}/><Icon name="train"/> MRT/LRT exits ({exits.length})</label><p>Blue numbers show clusters of mapped exits, not accessibility grades. Zoom in for individual exits.</p><details className="estate-layer" open={district?true:undefined} onToggle={e=>{if(e.currentTarget.open)setNeedAreas(true)}}><summary>Reported obstruction points</summary>{areas.length===0&&<p role="status">{areaFailed?'Full boundaries unavailable. Reload to retry.':'Loading planning-area boundaries…'}</p>}<label className="avoid-setting"><input type="checkbox" checked={showAreas} onChange={e=>setShowAreas(e.target.checked)}/> Show report points on map</label><div className="keys"><span><i className="low"/>0–24</span><span><i className="mid"/>25–59</span><span><i className="high"/>60–100</span><span><i className="unknown"/>No reports</span></div>
    <p>More points mean more active reports on this device and Wi-Fi, not worse accessibility. Major adds 20, Minor adds 8 (cap 100). Cleared, stale and practice reports don’t count.</p>
    <label className="sr" htmlFor="estate">View report points by area</label><select id="estate" value={selected} onChange={e=>{setSelected(e.target.value);setActiveReport('');const entry=areas.find(a=>a.name===e.target.value);if(entry)centre(entry.point);}}><option value="">Choose an estate / planning area</option>{badges.map(a=><option key={a.area.name} value={a.area.name}>{a.area.name} · {a.value===null?'No reports':a.value+' report pts'}</option>)}</select>
    {district&&<div className="detail" aria-live="polite"><strong>{district.area.name}</strong><p>{district.value===null?'No current reports. Access conditions are unknown.':district.value+' report pts · '+district.count+' '+(district.count===1?'report':'reports')}</p>{district.count>0&&<p>{district.shared} shared · {district.privateCount} private on this device</p>}</div>}
    </details>
    {exitSelection&&<div className="detail"><strong>{exitSelection.name}</strong><p>LTA exit location. Lift access not verified.</p><button type="button" className="subtle" onClick={()=>choosePlace('from',exitSelection)}>Start here</button> <button type="button" className="subtle" onClick={()=>choosePlace('to',exitSelection)}>End here</button></div>}
    {community.enabled&&<VenueQueue reports={community.reports} areas={areas} now={community.now} practice={community.sandbox} offline={community.unavailable}
      onOpen={()=>setNeedAreas(true)} onDetail={r=>{setSelected('');setActiveReport(r.id);setMobilePanel('reports');centre(r.point,18);}}/>}
    {reports.length>0&&<details className="report-list" open={item?true:undefined}><summary>Older private reports ({reports.length})</summary><ul>{reports.map(r=><li key={r.id}><button type="button" onClick={()=>{setActiveReport(r.id);setSelected('');centre(r.point)}}>{categories[r.kind]} · {areaName(r.point,areas)}</button></li>)}</ul></details>}
    {community.enabled&&<details className="report-list community-list" open={sharedItem?true:undefined}><summary>{community.sandbox?'Judge practice reports':'Shared reports'} ({communityVisible.length})</summary>
      <p className="small" role="status">{community.sandbox?'This preview contains only practice reports saved in this browser session.':community.unavailable?'Host unavailable. Showing last received reports'+(community.syncedAt?' from '+new Date(community.syncedAt).toLocaleTimeString('en-SG'):'')+'.':community.syncedAt?'Last synced '+new Date(community.syncedAt).toLocaleTimeString('en-SG')+'.':'Checking Wi-Fi reports…'}</p>
      {!community.sandbox&&<label className="wifi-switch"><span><strong>Show practice reports</strong><small>Includes staged pins in routes, not area scores.</small></span><input type="checkbox" role="switch" checked={includeDemo} onChange={e=>setIncludeDemo(e.target.checked)}/><i aria-hidden="true"/></label>}
      <label className="impact-filter" htmlFor="report-filter">Filter this list</label><select id="report-filter" value={accessFilter} onChange={e=>setAccessFilter(e.target.value as AccessFilter)}><option value="all">All report types</option><option value="mobility">Mobility barriers</option><option value="vision">Low-vision barriers</option></select>
      <p className="small">Filtering doesn’t hide pins or change your route warnings.</p>
      {communityVisible.length>0&&!filteredCommunity.length&&<p>No reports match this filter.</p>}
      {filteredCommunity.length>0&&<ul>{filteredCommunity.map(r=><li key={r.id}><button type="button" onClick={()=>{setActiveReport(r.id);setSelected('');centre(r.point,18)}}>{categories[r.kind]} · {r.grade==='major'?'Major':'Minor'} · {areaName(r.point,areas)} · {stateLabel(r,community.now)}{r.demo?' · Staged demo':''}</button></li>)}</ul>}
    </details>}
    {item&&<div className="detail" ref={reportDetail}>
      {postedId===item.id&&<div className="post-confirmation" role="status"><span className="confirmation-icon"><Icon name="shield"/></span><span><strong>{sharedItem?.demo?'Practice report posted':'Posted to Wi-Fi'}</strong><small>{community.sandbox?'Saved in this judge session.':sharedItem?.demo?'Visible when practice reports are enabled.':'Other devices on this link can see it.'}</small></span><button type="button" className="subtle" aria-label="Dismiss confirmation" onClick={()=>setPostedId('')}><Icon name="close"/></button></div>}
      <strong>{categories[item.kind]}</strong><p>{areaName(item.point,areas)} · {item.grade==='major'?'Major':'Minor'}</p>{item.note&&<p>{item.note}</p>}{sharedItem?.caseDraft&&<p>{sharedItem.caseDraft.summary}</p>}{sharedItem?<><SharedDetail key={sharedItem.id} report={sharedItem} practicePhoto={community.photoFor(sharedItem.id)} now={community.now} allowDemo={includeDemo||community.sandbox} update={(state,expectedChecked)=>community.send({action:state,id:sharedItem.id,expectedChecked})}/><CaseFollowUp key={sharedItem.id+"-follow"} report={sharedItem} update={community.send} offline={community.unavailable}/><VenueHandoff key={sharedItem.id+"-handoff"} report={sharedItem} area={areaName(sharedItem.point,areas)} now={community.now}/></>:<button type="button" className="subtle" onClick={()=>{if(save(loadReportsSafely(reports).filter(r=>r.id!==item.id))){setActiveReport('');setStatus('Obstruction removed.')}else setStatus('Could not update browser storage.');}}>Remove report</button>}</div>}
    </div>
  </section>
  {pick&&<div className="pick-banner" role="status">Tap the map to place {pick==='from'?'the start':pick==='to'?'the destination':'the obstruction'}. <button type="button" onClick={()=>{if(pick==='report')setEditing(true);setPick(null)}}>Cancel</button></div>}
  <nav className="phone-dock" aria-label="Phone map controls">
    <button type="button" aria-pressed={mobilePanel==='map'||!!pick} disabled={!!pick} onClick={()=>{setMapOnly(true);setMobilePanel('map')}}><Icon name="pin"/><span>Map</span></button>
    <button type="button" aria-controls="planner-panel" aria-pressed={mobilePanel==='trip'&&!pick} disabled={!!pick} onClick={()=>{setMapOnly(false);setMobilePanel(mobilePanel==='trip'?'map':'trip')}}><Icon name="route"/><span>Trip</span></button>
    <button type="button" aria-controls="reports-panel" aria-pressed={mobilePanel==='reports'&&!pick} disabled={!!pick} onClick={()=>{setMapOnly(false);setLayersOpen(true);setMobilePanel(mobilePanel==='reports'?'map':'reports')}}><Icon name="layers"/><span>Reports{communityVisible.length>0?<b className="phone-count">{Math.min(99,communityVisible.length)}</b>:null}</span></button>
    <button type="button" className="phone-add" ref={phoneFab} disabled={!ready||!!pick} aria-label="Add obstruction" onClick={openReport}><Icon name="plus"/><span>Add report</span></button>
  </nav>
  {!pick&&(status||baseError)&&mobilePanel==='map'&&<p className="phone-status" role="status">{status||'Street tiles unavailable. Showing outlines and exit pins.'}</p>}
  <button type="button" ref={fab} className="fab" disabled={!ready||!!pick} aria-label="Add obstruction" onClick={openReport}><span aria-hidden="true"><Icon name="plus"/></span><b>Report</b></button>
  <aside className="source">URA areas · LTA exits · <a href="https://www.onemap.gov.sg/apidocs/routing" target="_blank" rel="noreferrer">SLA OneMap</a> · <a href="https://valhalla.openstreetmap.de/" target="_blank" rel="noreferrer">Valhalla</a></aside>
  <dialog className="report-dialog report-redesign" aria-labelledby="report-title" ref={modal} onCancel={e=>{e.preventDefault();closeReport();}}>
   <form onSubmit={addReport}>
    <header><div className="report-heading"><span className="layer-icon report-symbol"><Icon name="warning"/></span><div><span className="eyebrow">{community.sandbox?'JUDGE SANDBOX':'WI-FI REPORT'}</span><h2 id="report-title">Report an obstruction</h2></div></div><button type="button" aria-label="Close report" disabled={publishing} onClick={closeReport}><Icon name="close"/></button></header>
    <div className={'wifi-audience'+(!community.enabled||community.unavailable?' offline':'')} role="status">
     <span className="wifi-audience-icon"><Icon name={community.enabled&&!community.unavailable?'layers':'info'}/></span>
     <div><strong>{community.sandbox?'Practice only':community.enabled?(community.unavailable?'Wi-Fi host offline':'Shared on this Wi-Fi'):'Wi-Fi sharing isn’t running'}</strong><p>{community.sandbox?'Use a staged scene. Reports stay in this browser session and never reach the Wi-Fi board.':community.enabled?(community.unavailable?'Reconnect to the host to post.':'The location, notes and photo are visible to people using this SilentNeed link on your network.'):'Run Start-SilentNeed.cmd on the host and open its Phone link.'}</p></div>
    </div>
    <section className="report-step" aria-labelledby="step-location">
     <h3 id="step-location"><b>1</b> Location</h3>
     <label className="sr" htmlFor="pin">Where is it?</label><PlaceField id="pin" value={pinInput} places={places} onChange={value=>{setPin(null);setPinInput(value)}} onSelect={p=>{setPin(p.point);setPinInput(p.detail?p.name+' · '+p.detail:p.name)}} placeholder="Search a place or enter coordinates" required/>
     <div className="location-actions"><button type="button" disabled={publishing} className="subtle" onClick={()=>{setEditing(false);setPick('report');}}><Icon name="pin"/>{pin?'Change map pin':'Pick on map'}</button><button type="button" disabled={publishing} className="subtle" onClick={()=>locate(p=>{setPin(p);setPinInput(p[1].toFixed(6)+', '+p[0].toFixed(6));setReportError('')},setReportError)}>Use my location</button></div>
    </section>
    <section className="report-step" aria-labelledby="step-evidence">
     <h3 id="step-evidence"><b>2</b> Notes &amp; photo</h3>
     <label htmlFor="note">Notes <small>(optional)</small></label><textarea id="note" placeholder="E.g. Boxes cover the whole ramp. No room to go around." value={note} maxLength={240} disabled={publishing} onChange={e=>changeNotes(e.target.value)}/>
     <p className="small">Describe whether a wheelchair can get past. If you pick Analyze, the resized photo and these notes go to Gemini. Leave out faces and personal details.</p>
     <div className="report-photo-actions">
       {geminiReady&&<label className="report-upload ai-upload"><Icon name="spark"/>{photo?'Replace & analyze photo':'Add photo & analyze'}<input type="file" aria-label="Add photo and analyze with Gemini" accept="image/*" disabled={publishing} onChange={e=>{photoChosen(e.target.files?.[0],true);e.currentTarget.value='';}}/></label>}
       <label className="report-upload"><Icon name="camera"/>{photo?'Replace photo only':'Add photo only'}<input type="file" aria-label="Add photo without AI" accept="image/*" disabled={publishing} onChange={e=>{photoChosen(e.target.files?.[0],false);e.currentTarget.value='';}}/></label>
     </div>
     {!geminiReady&&<p className="small">Gemini is not configured. You can add a photo and choose the impact yourself.</p>}
     {photo&&<div className="report-photo-preview">{photoPreview&&<img src={photoPreview} alt="Selected obstruction photo"/>}<div><strong>{photo.name}</strong><button type="button" className="subtle" disabled={publishing} onClick={removePhoto}>Remove photo</button></div></div>}
     {scanBusy&&<p className="scan-pending" role="status"><Icon name="spark"/> Analyzing the photo and notes… <button type="button" className="subtle" onClick={cancelScan}>Cancel analysis</button></p>}
     {scanAdvice&&scanAdvice.notes===note.trim()&&<div className={'impact-advice '+scanAdvice.impact} role="status">
       <strong>{scanAdvice.impact==='uncertain'?'Gemini: not enough evidence':(scanAdvice.impact==='major'?'Major':'Minor')+(autoImpact?' selected by Gemini':' suggested by Gemini')}</strong>
       <p>{scanAdvice.reason}</p>
     </div>}
     {scanAdvice&&scanAdvice.notes!==note.trim()&&<p className="small" role="status">Notes changed. Recheck with the new notes or choose the impact yourself.</p>}
     {scanError&&<p className="feedback" role="status">{scanError}</p>}
     {geminiReady&&photo&&!scanBusy&&(!scanAdvice||scanAdvice.notes!==note.trim())&&<button type="button" className="subtle" onClick={()=>void analyse(photo)} disabled={publishing}>{scanAdvice?'Recheck with updated notes':'Analyze this photo and notes'}</button>}
    </section>
    <section className="report-step" aria-labelledby="step-impact">
     <h3 id="step-impact"><b>3</b> Review &amp; share</h3>
     {scanAdvice&&scanAdvice.notes===note.trim()&&<div className="case-draft">
      <strong><Icon name="spark"/> Gemini report draft</strong>
      <p className="small">Check the description, impact, barrier type and affected area before posting. Nothing is sent to a venue.</p>
      {(scanAdvice.kind==='unknown'||scanAdvice.extent==='unknown')&&<p className="small">Gemini couldn’t tell {scanAdvice.kind==='unknown'&&scanAdvice.extent==='unknown'?'the type or extent':scanAdvice.kind==='unknown'?'the barrier type':'the affected area'}. Check the choices below.</p>}
      <label htmlFor="draft-summary">Case description</label><textarea id="draft-summary" maxLength={180} rows={2} value={draftSummary} onChange={e=>setDraftSummary(e.target.value)} disabled={publishing}/>
      <label htmlFor="draft-action">Suggested next step for staff</label><select id="draft-action" value={draftAction} disabled={publishing} onChange={e=>setDraftAction(e.target.value as FacilityAction)}>{Object.entries(facilityActions).map(([key,text])=><option value={key} key={key}>{text}</option>)}</select>
     </div>}
     <fieldset className="report-impact"><legend>How much does it block the path?</legend>
       <label><input type="radio" name="impact" value="minor" checked={grade==='minor'} disabled={publishing} onChange={()=>manualImpact('minor')}/><span><strong>Minor</strong><small>Harder to pass</small></span></label>
       <label><input type="radio" name="impact" value="major" checked={grade==='major'} disabled={publishing} onChange={()=>manualImpact('major')}/><span><strong>Major</strong><small>May stop passage</small></span></label>
     </fieldset>
     {autoImpact&&<p className="impact-selected" role="status"><Icon name="spark"/> Gemini selected {grade==='major'?'Major':'Minor'}. You can change it.</p>}
     <label htmlFor="kind">Barrier type</label><select id="kind" value={kind} onChange={e=>{typeEdit.current++;autoKind.current=null;setKind(e.target.value as Kind);}}>{Object.entries(categories).map(([value,name])=><option key={value} value={value}>{name}</option>)}</select>
     <label htmlFor="extent">What area is blocked?</label><select id="extent" value={extent} onChange={e=>{extentEdit.current++;autoExtent.current=null;setExtent(e.target.value as 'path'|'wide');}}><option value="path">Just this path or pavement</option><option value="wide">A wider area or crossing</option></select>
     {!community.sandbox&&<label className="wifi-switch stage-option"><span><strong>Practice report</strong><small>For testing only. Hidden unless someone enables practice reports.</small></span><input type="checkbox" role="switch" checked={staged} disabled={publishing} onChange={e=>setStaged(e.target.checked)}/><i aria-hidden="true"/></label>}
    </section>
    <div className="report-submit">
     {reportError&&<p className="feedback" role="status">{reportError}</p>}
     <button className="primary full" disabled={scanBusy||publishing||!community.enabled||community.unavailable}>{publishing?'Posting…':scanBusy?'Analyzing…':staged||community.sandbox?'Post practice report':'Post to Wi-Fi'}</button>
     <p className="small">{staged||community.sandbox?'Practice reports don’t affect area scores.':'A photo is optional if you add a description. Nothing posts until you tap Post to Wi-Fi.'}</p>
    </div>
   </form>
  </dialog>
 </main>;
}

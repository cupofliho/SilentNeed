'use client';
import type {TransitLeg} from '../lib/transit';
import {pinPresentation} from '../lib/map-presentation';
import L from 'leaflet';
import {useEffect,useMemo,useRef} from 'react';
import {nearLine,type Point} from '../lib/core';
import {WARN_GAP_METRES,type Gap} from '../lib/accuracy';
import {Icon} from './symbols';
import type {Place} from '../lib/places';
import {exclusionRing,type AvoidPin} from '../lib/turn';
import {categories,type Area,type LocalReport} from '../lib/local';

export type Badge={area:Area;value:number|null;count:number};
const palette=(v:number|null)=>v===null?'#58656b':v<25?'#167756':v<60?'#875000':'#ab3023';
const latlng=([lng,lat]:Point):L.LatLngTuple=>[lat,lng];
export default function MapView({outlines,badges,reports,exits,onExit,line,transitLegs,gaps,gps,zones,turn,alternatives,onRoute,start,end,selected,showAreas,onArea,onReport,onPick,picking,focus,mobilePanel,onBaseError}:{outlines:Area[];badges:Badge[];reports:LocalReport[];exits:Place[];onExit:(p:Place)=>void;line:Point[];transitLegs?:TransitLeg[];gaps:[Gap,Gap]|null;gps:{point:Point;metres:number}|null;zones:AvoidPin[];turn:Point|null;alternatives:{line:Point[];number:number}[];onRoute:(number:number)=>void;start:Point|null;end:Point|null;selected:string;showAreas:boolean;onArea:(s:string)=>void;onReport:(s:string)=>void;onPick:(p:Point)=>void;picking:boolean;focus:{point:Point;key:number;zoom?:number}|null;mobilePanel:'map'|'trip'|'reports';onBaseError:(v:boolean)=>void}){
  const node=useRef<HTMLDivElement>(null);
  const instance=useRef<L.Map|null>(null);
  const outlineLayer=useRef<L.LayerGroup|null>(null),areaLayer=useRef<L.LayerGroup|null>(null), labelLayer=useRef<L.LayerGroup|null>(null), reportLayer=useRef<L.LayerGroup|null>(null), routeLayer=useRef<L.LayerGroup|null>(null);
  const latest=useRef({onPick,picking,onArea,onReport,onBaseError,onExit,onRoute});latest.current={onPick,picking,onArea,onReport,onBaseError,onExit,onRoute};
  useEffect(()=>{
    if(!node.current)return;
    const small=matchMedia('(max-width: 640px)').matches;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const m=L.map(node.current,{zoomControl:false,zoomAnimation:!reduce,fadeAnimation:!reduce,markerZoomAnimation:!reduce,minZoom:10,maxZoom:19,maxBounds:[[1,103.25],[1.7,104.4]],maxBoundsViscosity:0.9}).setView(small?[1.348,103.835]:[1.351,103.81],small?11:12);
    instance.current=m;
    m.attributionControl.setPrefix(false);
    const outlinePane=m.createPane('sg-outline');outlinePane.style.zIndex='190';outlinePane.style.pointerEvents='none';
    let tilesLoaded=0,errors=0;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>'}).on('tileerror',()=>{if(++errors>=3&&!tilesLoaded)latest.current.onBaseError(true)}).on('tileload',()=>{if(!tilesLoaded++)latest.current.onBaseError(false)}).addTo(m);
    outlineLayer.current=L.layerGroup().addTo(m);areaLayer.current=L.layerGroup().addTo(m);labelLayer.current=L.layerGroup().addTo(m);routeLayer.current=L.layerGroup().addTo(m);reportLayer.current=L.layerGroup().addTo(m);
    m.on('click',(e:L.LeafletMouseEvent)=>{if(latest.current.picking)latest.current.onPick([e.latlng.lng,e.latlng.lat]);});
    function labels(){const l=labelLayer.current;if(!l)return;if(m.getZoom()<12&&m.hasLayer(l))m.removeLayer(l);else if(m.getZoom()>=12&&!m.hasLayer(l))m.addLayer(l);}
    labels();m.on('zoomend',labels);
    const ro=new ResizeObserver(()=>m.invalidateSize({pan:false}));ro.observe(node.current);
    return ()=>{ro.disconnect();m.remove();instance.current=null;};
  },[]);

  useEffect(()=>{
    const layer=outlineLayer.current;if(!layer)return;
    layer.clearLayers();
    for(const area of outlines)for(const poly of area.polygons)L.polygon(poly.map(r=>r.map(([x,y])=>[y,x] as L.LatLngTuple)),{pane:'sg-outline',color:'#b1c9be',weight:.75,fillColor:'#f2f8ed',fillOpacity:1,interactive:false,className:'outline-fallback'}).addTo(layer);
  },[outlines]);
  useEffect(()=>{
    const a=areaLayer.current,l=labelLayer.current;if(!a||!l)return;a.clearLayers();l.clearLayers();if(!showAreas)return;
    for(const {area,value} of badges){
      const isSelected=selected===area.name;
      const color=palette(value);
      for(const p of area.polygons)L.polygon(p.map(r=>r.map(([x,y])=>[y,x] as L.LatLngTuple)),{color:isSelected?'#086052':color,weight:isSelected?2:0.8,opacity:0.6,fillOpacity:value===null?0.09:0.23,bubblingMouseEvents:true}).on('click',()=>{if(!latest.current.picking)latest.current.onArea(area.name);}).addTo(a);
      const pill=document.createElement('span');pill.className='map-pill';pill.style.setProperty('--label-color',color);pill.textContent=value===null?'—':String(value);pill.title=value===null?area.name+' · No current reports':area.name+' · '+value+' report points';
      L.marker(latlng(area.point),{icon:L.divIcon({html:pill,className:'bare-pin',iconSize:[30,28],iconAnchor:[15,14]}),keyboard:true,alt:area.name,title:area.name,bubblingMouseEvents:true}).on('click',()=>{if(!latest.current.picking)latest.current.onArea(area.name);}).addTo(l);
    }
  },[badges,showAreas,selected]);
  useEffect(()=>{
    const m=instance.current;if(!m)return;
    const layer=L.layerGroup().addTo(m);
    function render(){
      if(!m)return;
      layer.clearLayers();
      const visible=m.getBounds().pad(.08);
      if(m.getZoom()<14){
        const buckets=new Map<string,{point:Point;count:number}>();
        for(const exit of exits){
          if(!visible.contains(latlng(exit.point)))continue;
          const px=m.latLngToContainerPoint(latlng(exit.point)),key=Math.floor(px.x/62)+':'+Math.floor(px.y/62),bucket=buckets.get(key);
          if(bucket)bucket.count++;else buckets.set(key,{point:exit.point,count:1});
        }
        for(const g of buckets.values()){
          const icon=document.createElement('span');icon.className='exit-pin exit-cluster';icon.textContent=String(g.count);
          const label=g.count+' mapped exits nearby. Zoom to see the pins.';
          L.marker(latlng(g.point),{icon:L.divIcon({html:icon,className:'bare-pin',iconSize:[25,25],iconAnchor:[12,12]}),title:label,alt:label,bubblingMouseEvents:true,zIndexOffset:40}).on('click',()=>{if(!latest.current.picking)m.setView(latlng(g.point),14);}).addTo(layer);
        }
        return;
      }
      for(const exit of exits){
        if(!visible.contains(latlng(exit.point)))continue;
        const icon=document.createElement('span');icon.className='exit-pin';icon.textContent='M';
        L.marker(latlng(exit.point),{icon:L.divIcon({html:icon,className:'bare-pin',iconSize:[20,20],iconAnchor:[10,10]}),title:exit.name+(exit.detail?' · '+exit.detail:''),alt:exit.name+(exit.detail?' · '+exit.detail:''),bubblingMouseEvents:true,zIndexOffset:50}).on('click',()=>{if(!latest.current.picking)latest.current.onExit(exit);}).addTo(layer);
      }
    }
    render();m.on('moveend zoomend',render);
    return ()=>{m.off('moveend zoomend',render);layer.remove();};
  },[exits]);
  useEffect(()=>{
    const layer=reportLayer.current;if(!layer)return;layer.clearLayers();
    for(const r of reports){
      const {tone,description,glyph}=pinPresentation(r);
      const el=document.createElement('span');
      el.className='report-map-pin '+tone;el.setAttribute('aria-hidden','true');el.textContent=glyph;
      const marker=L.marker(latlng(r.point),{icon:L.divIcon({html:el,className:'bare-pin',iconSize:[28,28],iconAnchor:[14,14]}),title:description,alt:description,bubblingMouseEvents:true,zIndexOffset:tone==='major'?520:500})
        .on('click',()=>{if(!latest.current.picking)latest.current.onReport(r.id);}).addTo(layer);
      marker.getElement()?.setAttribute('aria-label',description);
    }
  },[reports]);
  useEffect(()=>{
    const layer=routeLayer.current;if(!layer)return;layer.clearLayers();
    if(gps)L.circle(latlng(gps.point),{radius:gps.metres,color:'#175fb1',weight:2,fillOpacity:.12,opacity:.75,interactive:false}).addTo(layer);
    for(const zone of zones)L.polygon(exclusionRing(zone).map(latlng),{color:zone.grade==='major'?'#a5362f':'#986406',weight:2,dashArray:'3 4',fillOpacity:.18,interactive:false}).addTo(layer);
    for(const alt of alternatives)if(alt.line.length>1){
      L.polyline(alt.line.map(latlng),{color:'#596bb3',opacity:.72,dashArray:'6 7',weight:5,bubblingMouseEvents:true}).on('click',()=>{if(!latest.current.picking)latest.current.onRoute(alt.number);}).addTo(layer);
      const middle=Math.floor(alt.line.length/2),stride=Math.max(1,Math.ceil(alt.line.length/42));
      const indices=[middle,...Array.from({length:Math.ceil(alt.line.length/stride)},(_,i)=>i*stride)].sort((a,b)=>Math.abs(a-middle)-Math.abs(b-middle));
      const ordered=indices.map(i=>({p:alt.line[i]}));
      const anchor=ordered.find(q=>!nearLine(q.p,line,18))?.p;
      if(anchor){
        const chip=document.createElement('span');chip.className='alternate-chip';chip.textContent=String(alt.number);
        const title='Select Route '+alt.number;
        L.marker(latlng(anchor),{icon:L.divIcon({html:chip,className:'bare-pin',iconSize:[26,26],iconAnchor:[13,13]}),title,alt:title,bubblingMouseEvents:true,zIndexOffset:150}).on('click',()=>{if(!latest.current.picking)latest.current.onRoute(alt.number);}).addTo(layer);
      }
    }
    if(transitLegs){
      for(const leg of transitLegs){
        if(leg.line.length>1)L.polyline(leg.line.map(latlng),{color:leg.mode==='bus'?'#0b715b':leg.mode==='rail'?'#5137cc':'#466378',weight:leg.mode==='walk'?4:6,dashArray:leg.mode==='walk'?'5 5':undefined,interactive:false}).addTo(layer);
        if(leg.mode==='rail'&&leg.line.length>1)L.polyline(leg.line.map(latlng),{color:'#fff',weight:2,interactive:false}).addTo(layer);
        if(leg.mode!=='walk'&&leg.fromPoint)L.circleMarker(latlng(leg.fromPoint),{color:'#fff',fillColor:leg.mode==='bus'?'#0b715b':'#5137cc',fillOpacity:1,radius:7,weight:2,interactive:false}).addTo(layer);
      }
    }else if(line.length){L.polyline(line.map(latlng),{color:'#fff',weight:10,interactive:false}).addTo(layer);L.polyline(line.map(latlng),{color:'#5b3ce4',weight:6,interactive:false}).addTo(layer);}
    if(turn)L.circleMarker(latlng(turn),{color:'#fff',fillColor:'#4823bd',fillOpacity:1,radius:11,weight:3,interactive:false}).addTo(layer);
    for(const [point,color] of [[start,'#1b6b50'],[end,'#5835d6']] as const)if(point)L.circleMarker(latlng(point),{color:'#fff',fillColor:color,fillOpacity:1,radius:8,weight:3,interactive:false}).addTo(layer);
    for(const g of gaps??[])if(g.metres>=WARN_GAP_METRES)L.circleMarker(latlng(g.mapped),{color:'#b4520d',fillColor:'#fff',fillOpacity:1,radius:6,weight:3}).bindTooltip('Mapped path endpoint · '+Math.round(g.metres)+' m from your pin').addTo(layer);
  },[line,transitLegs,gaps,gps,zones,turn,alternatives,start,end]);
  useEffect(()=>{
    const m=instance.current;if(line.length<=1||!m)return;
    if(matchMedia('(max-width: 760px), (max-height: 540px) and (pointer: coarse)').matches){
      m.invalidateSize({pan:false});
      m.fitBounds(L.latLngBounds(line.map(latlng)),{maxZoom:16,paddingTopLeft:[22,18],paddingBottomRight:[65,26],animate:false});
    }else{
      m.fitBounds(L.latLngBounds(line.map(latlng)),{maxZoom:16,paddingTopLeft:[Math.min(390,Math.round(m.getSize().x*.3)),45],paddingBottomRight:[Math.min(300,Math.round(m.getSize().x*.23)),75],animate:false});
    }
  },[line,mobilePanel]);
  useEffect(()=>{
    const m=instance.current;if(!focus||!m)return;
    const zoom=focus.zoom??Math.max(m.getZoom(),13);
    const pin=latlng(focus.point);
    m.invalidateSize({pan:false});m.setView(pin,zoom,{animate:!matchMedia('(prefers-reduced-motion: reduce)').matches});
  },[focus]);
  return <><div ref={node} id="street-map" aria-label="Interactive Singapore map" className={picking?'map picking':'map'}/><div className="map-buttons" aria-label="Map zoom"><button type="button" aria-label="Zoom in" onClick={()=>instance.current?.zoomIn()}><Icon name="plus"/></button><button type="button" aria-label="Zoom out" onClick={()=>instance.current?.zoomOut()}><Icon name="minus"/></button></div></>;
}

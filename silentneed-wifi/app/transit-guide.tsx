import type {Point} from '../lib/core';
import type {TransitPlan} from '../lib/transit';
import {Icon} from './symbols';
export const transitSequence=(t:TransitPlan)=>t.legs.filter(l=>l.mode!=='walk').map(l=>l.mode==='bus'?'Bus'+(l.service?' '+l.service:''):l.service||'MRT/LRT').join(' → ');
export default function TransitGuide({trip,onFocus}:{trip:TransitPlan;onFocus:(point:Point)=>void}){
 return <section className="transit-guide" aria-label="Public transport steps">
  <h3>Board, transfer and alight</h3>
  <ol>{trip.legs.map((l,i)=><li key={i} data-transport={l.mode}>
   <span className="transit-leg-icon"><Icon name={l.mode==='walk'?'route':l.mode==='bus'?'bus':'train'}/></span>
   <div><strong>{l.mode==='walk'?'Walk / roll':l.mode==='bus'?'Bus'+(l.service?' '+l.service:''):'MRT / LRT'+(l.service?' · '+l.service:'')}</strong>
   {l.seconds>0&&<small> · {Math.max(1,Math.round(l.seconds/60))} min</small>}
   <p><b>{l.mode==='walk'?'From':'Board at'}:</b> {l.from}<br/><b>{l.mode==='walk'?'To':'Alight at'}:</b> {l.to}</p>
   {l.headsign&&l.mode!=='walk'&&<p>Direction: {l.headsign}</p>}
   {l.fromPoint&&<button type="button" className="subtle" onClick={()=>onFocus(l.fromPoint!)}>Show {l.mode==='walk'?'start':'boarding stop'} on map</button>}</div>
  </li>)}</ol>
  {trip.walkGeometryMissing&&<p>OneMap did not supply the full shape of one or more walking connections. Check those segments separately.</p>}
 </section>;
}

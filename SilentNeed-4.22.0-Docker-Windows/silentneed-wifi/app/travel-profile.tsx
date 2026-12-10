import {travelProfiles,type TravelProfile} from '../lib/travel-profile';
import {Icon} from './symbols';

export function ProfileLanding({onChoose}:{onChoose:(profile:TravelProfile)=>void}){
 return <main className="profile-landing">
  <div className="profile-cover" aria-hidden="true">
   <svg viewBox="0 0 480 370" fill="none" preserveAspectRatio="xMidYMid slice" focusable="false">
    <path d="M-20 102h102q24 0 24 24v272M-10 268h467q20 0 20 19v95M30-20v43q0 17 17 17h273q22 0 22 22v328M225-20v390M-20 174h500M420-10v273" stroke="#42766d" strokeWidth="2.5"/>
    <path d="M-10 318h120q26 0 26-26v-67q0-20 20-20h308M293 385V177q0-29 29-29h167" stroke="#42766d" strokeWidth="2.5"/>
    <path d="M106 302v-99q0-29 29-29h62q28 0 28-28V91q0-28 28-28h89" stroke="#a6f3d7" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M106 301v-10q0-23 23-23h68q28 0 28-28v-27q0-39 39-39h50q28 0 28-28V64" stroke="#d6c7ff" strokeWidth="4" strokeDasharray="3 9" strokeLinecap="round"/>
    <circle cx="106" cy="302" r="11" fill="#163b34" stroke="#a6f3d7" strokeWidth="4"/><circle cx="106" cy="302" r="4" fill="#a6f3d7"/>
    <path d="M363 51c0 15-21 28-21 28s-21-13-21-28a21 21 0 1 1 42 0Z" fill="#a6f3d7"/><circle cx="342" cy="51" r="6" fill="#163b34"/>
    <rect x="271" y="108" width="30" height="30" rx="9" fill="#f6c884"/><path d="M286 115v9m0 5v1" stroke="#163b34" strokeWidth="3" strokeLinecap="round"/>
   </svg>
  </div>
  <section className="profile-content" aria-labelledby="profile-title">
   <header className="profile-brand"><img src="/silentneed-mark.svg" width="48" height="48" alt=""/><div><strong>SilentNeed</strong><span>SINGAPORE ACCESS MAP</span></div></header>
   <h1 id="profile-title">How are you getting around?</h1>
   <p className="profile-intro">Choose a travel profile to set your default route. You can switch it from Trip at any time.</p>
   <ul className="profile-choices">
    {(Object.keys(travelProfiles) as TravelProfile[]).map(key=>{
     const profile=travelProfiles[key];
     return <li key={key}><button type="button" className="profile-card" aria-labelledby={'profile-'+key} aria-describedby={'profile-description-'+key} onClick={()=>onChoose(key)}>
      <span className="profile-icon" data-profile={key}><Icon name={key==='wheelchair'?'wheelchair':'walk'}/></span>
      <span className="profile-copy"><strong id={'profile-'+key}>{profile.label}</strong><span id={'profile-description-'+key}>{profile.description} {profile.limitation}</span></span>
      <Icon name="chevron" className="profile-arrow"/>
     </button></li>;
    })}
   </ul>
   <p className="profile-footer"><Icon name="info"/> No account needed. Your choice is remembered in this browser.</p>
  </section>
 </main>;
}

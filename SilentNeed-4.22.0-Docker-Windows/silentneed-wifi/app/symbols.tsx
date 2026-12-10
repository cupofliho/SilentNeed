import type {ReactNode} from 'react';
const glyphs={
 wheelchair:<><circle cx="12" cy="3.6" r="1.7" fill="currentColor" stroke="none"/><path d="m11.5 7 .8 6h4.5l2.4 4.5 1.7-.8m-8.7-6.4h4M8.4 9.3a5.8 5.8 0 1 0 6 7.9"/></>,
 walk:<><circle cx="13" cy="3.8" r="1.6" fill="currentColor" stroke="none"/><path d="m6 12 3-1.9 2-3 3 1 2 3 3 1m-7.6-4.5L10 13l4 2.5 1 4.5m-5-7-1.2 4-3.3 3"/></>,
 search:<><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/></>,
 start:<><circle cx="11" cy="11" r="6.4"/><circle cx="11" cy="11" r="2.2" fill="currentColor" stroke="none"/></>,
 pin:<><path d="M11 20s6-4.3 6-10a6 6 0 1 0-12 0c0 5.7 6 10 6 10Z"/><circle cx="11" cy="10" r="1.8"/></>,
 locate:<><circle cx="11" cy="11" r="6"/><circle cx="11" cy="11" r="2" fill="currentColor" stroke="none"/><path d="M11 2v3m0 12v3M2 11h3m12 0h3"/></>,
 route:<><circle cx="5" cy="17" r="1.8"/><circle cx="17" cy="5" r="1.8"/><path d="M7 17h6a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6"/></>,
 layers:<><path d="m11 3 8 5-8 5-8-5 8-5Zm-8 9 8 5 8-5M3 16l8 5 8-5"/></>,
 bus:<><rect x="4" y="3" width="14" height="14" rx="3"/><path d="M4 10h14M7 17v2m8-2v2m-8-5h.1m7.9 0h.1"/></>,
 train:<><rect x="5" y="3" width="12" height="13" rx="3"/><path d="M5 10h12M8 19l2-3m4 3-2-3M8 13h.1m5.9 0h.1"/></>,
 shield:<><path d="M11 2.5 18 5v5c0 5.4-4.3 8.1-7 9.5C8.3 18 4 15.4 4 10V5l7-2.5Z"/><path d="m8 10.5 2 2 4-4"/></>,
 warning:<><path d="M9.7 4.2a1.5 1.5 0 0 1 2.6 0l7.2 12.4a1.5 1.5 0 0 1-1.3 2.3H3.8a1.5 1.5 0 0 1-1.3-2.3L9.7 4.2Z"/><path d="M11 8v4.3m0 3.5v.1"/></>,
 clock:<><circle cx="11" cy="11" r="7.5"/><path d="M11 7v4l2.5 1.5"/></>,
 lift:<><rect x="4" y="3" width="14" height="16" rx="2"/><path d="M8 12l3-3 3 3m-3-3v7M8 6h6"/></>,
 chevron:<path d="m6 8 5 5 5-5"/>,
 plus:<path d="M11 4v14M4 11h14"/>,
 minus:<path d="M4 11h14"/>,
 close:<path d="m6 6 10 10m0-10L6 16"/>,
 turn:<><path d="M6 17v-5a3 3 0 0 1 3-3h7m-3-3 3 3-3 3"/></>,
 info:<><circle cx="11" cy="11" r="8"/><path d="M11 10v5m0-8v.1"/></>,
 camera:<><path d="M7 6 8.5 4h5L15 6h3a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3Z"/><circle cx="11" cy="11.8" r="3"/></>,
 spark:<><path d="M11 2.5 13 8l5.5 2-5.5 2-2 5.5L9 12l-5.5-2L9 8l2-5.5ZM17.5 15.5v4m-2-2h4"/></>,
}
export type SymbolName=keyof typeof glyphs;
export function Icon({name,className}:{name:SymbolName;className?:string}){
 return <svg className={'app-icon '+(className??'')} viewBox="0 0 22 22" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{glyphs[name] as ReactNode}</svg>;
}

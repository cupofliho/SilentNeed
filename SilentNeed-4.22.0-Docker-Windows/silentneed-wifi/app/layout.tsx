import './style.css';
import 'leaflet/dist/leaflet.css';
import './visual.css';
import './phone.css';
import './map-polish.css';
import './profile.css';
import './quick-trip.css';
import type {Viewport} from 'next';
export const viewport:Viewport={width:'device-width',initialScale:1,viewportFit:'cover',themeColor:'#f2fbf7'};
import type {ReactNode} from 'react';
export const metadata={title:'SilentNeed · Singapore accessibility map',description:'Plan accessible trips in Singapore, compare paths and report local obstructions.'};
export default function Layout({children}:{children:ReactNode}){return <html lang="en"><body>{children}</body></html>}

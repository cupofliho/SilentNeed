export const TRAVEL_PROFILE_KEY='silentneed.travel-profile.v1';
export const travelProfiles = {
 wheelchair: {
  label:'Wheelchair-friendly',
  mode:'estimate',
  description:'Discourages mapped steps and checks for detours around reported obstructions.',
  limitation:'Not a step-free guarantee. Check kerbs, crossings and lifts.',
 },
 walking: {
  label:'Walking',
  mode:'walking',
  description:'Uses regular pedestrian routes and shows nearby obstruction reports.',
  limitation:'May include stairs. Reports are warnings, not automatic detours.',
 },
} as const;
export type TravelProfile=keyof typeof travelProfiles;
export function readTravelProfile(value:unknown):TravelProfile|null{
 return value==='wheelchair'||value==='walking'?value:null;
}

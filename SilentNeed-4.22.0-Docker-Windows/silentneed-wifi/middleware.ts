import {NextResponse,type NextRequest} from 'next/server';

function equal(actual:string,expected:string){
 if(actual.length!==expected.length)return false;
 let diff=0;for(let i=0;i<expected.length;i++)diff|=actual.charCodeAt(i)^expected.charCodeAt(i);
 return diff===0;
}
export function middleware(request:NextRequest){
 if(process.env.SILENTNEED_HOSTED_DEMO!=='1')return NextResponse.next();
 const passcode=process.env.SILENTNEED_JUDGE_PASSCODE??'';
 if(!/^[A-Za-z0-9_-]{16,96}$/.test(passcode)){
  return new NextResponse('The hosted judge preview isn’t configured.',{status:503,headers:{'Cache-Control':'no-store'}});
 }
 const expected='Basic '+btoa('judge:'+passcode);
 if(!equal(request.headers.get('authorization')??'',expected)){
  return new NextResponse('Sign in with the judge credentials from the submission.',{status:401,headers:{'WWW-Authenticate':'Basic realm="SilentNeed judge preview", charset="UTF-8"','Cache-Control':'no-store'}});
 }
 const response=NextResponse.next();
 response.headers.set('X-Robots-Tag','noindex, nofollow');
 response.headers.set('Cache-Control','private, no-store');
 return response;
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico).*)']};

const {spawn}=require('node:child_process');
const {networkInterfaces}=require('node:os');
const args=process.argv.slice(2);
const portArg=args.findIndex(arg=>arg==='--port'||arg==='-p');
const port=args.find(arg=>arg.startsWith('--port='))?.split('=')[1]??(portArg>=0?args[portArg+1]:process.env.PORT??'3000');
try{
 const addresses=[...new Set(Object.values(networkInterfaces()).flat().filter(entry=>entry&&entry.family==='IPv4'&&!entry.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(entry.address)).map(entry=>entry.address))];
 if(addresses.length)for(const ip of addresses)console.log('Phone link (use your Wi-Fi adapter): http://'+ip+':'+port);
 else console.log('No private IPv4 found. Connect to Wi-Fi, then check the Wi-Fi IPv4 address with ipconfig.');
}catch{console.log('Check your Wi-Fi IPv4 address with ipconfig.');}
const child=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'dev','--hostname','0.0.0.0',...args],{
 stdio:'inherit',env:{...process.env,SILENTNEED_LAN:'1'}
});
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{if(child.exitCode===null)child.kill(sig);});
child.on('exit',code=>{process.exitCode=code??0;});
child.on('error',err=>{console.error(err.message);process.exitCode=1;});

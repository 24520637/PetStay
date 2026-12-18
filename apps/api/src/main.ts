import dotenv from 'dotenv';
import express from 'express';
import {existsSync} from 'node:fs';
import {Store,databaseFile,projectFile} from './db';
import {demoClock,systemClock,sweep} from './domain';
import {createApp} from './app';

dotenv.config({path:projectFile('.env'),quiet:true});
const demo=process.env.DEMO_MODE==='1';
const port=Number(process.env.PORT??3001);
const host=process.env.HOST??'127.0.0.1';
const db=new Store(databaseFile(demo));
db.migrate();
const clock=demo?demoClock():systemClock;
const app=createApp(db,{clock,demo,origin:process.env.APP_ORIGIN??'http://127.0.0.1:'+port});
const dist=projectFile('apps/web/dist');
if(existsSync(dist)) {
  app.use(express.static(dist));
  app.get('/{*rest}',(_req,res)=>res.sendFile(projectFile('apps/web/dist/index.html')));
}
const timer=setInterval(()=>{
  try{sweep(db,clock());}catch(error){console.error('Expiry sweep failed',error);}
},60000);
timer.unref();
const server=app.listen(port,host,()=>console.log('PetStay http://127.0.0.1:'+port));
for(const signal of ['SIGINT','SIGTERM'] as const)process.on(signal,()=>server.close(()=>{clearInterval(timer);db.db.close();}));

import express from 'express';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Store,projectFile} from '../apps/api/src/db';
import {createApp} from '../apps/api/src/app';
import {demoClock} from '../apps/api/src/domain';
import {seed} from '../apps/api/src/seed';
const dir=mkdtempSync(join(tmpdir(),'petstay-browser-'));
const db=new Store(join(dir,'browser.sqlite'));
const clock=demoClock();
db.migrate();
await seed(db,'Browser-Demo-2026!',true,clock());
const owner=db.one("SELECT id FROM users WHERE email='customer@petstay.test'")!;
const pet=db.one("SELECT id FROM pets WHERE owner_id=? AND name='Bơ'",owner.id)!;
db.write(()=>{
  for(let i=0;i<105;i++){
    db.run("INSERT INTO bookings(code,owner_id,pet_id,pet_snapshot,type_id,arrival,departure,rate,deposit_due,status,created_at) VALUES(?,?,?,?,1,'2020-01-01','2020-01-02',150000,45000,'EXPIRED',?)",
      'HISTORY-'+i,owner.id,pet.id,JSON.stringify({name:'Bơ'}),i);
  }
});

const app=createApp(db,{clock,demo:true,origin:'http://127.0.0.1:3002'});
app.use(express.static(projectFile('apps/web/dist')));
app.get('/{*rest}',(_req,res)=>res.sendFile(projectFile('apps/web/dist/index.html')));
const server=app.listen(3002,'127.0.0.1');
for(const signal of ['SIGINT','SIGTERM'] as const)process.on(signal,()=>server.close(()=>{db.db.close();rmSync(dir,{recursive:true,force:true});}));

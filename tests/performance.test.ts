import {expect,it} from 'vitest';
import request from 'supertest';
import {mkdtempSync,rmSync} from 'node:fs';
import {cpus,platform,release,tmpdir,totalmem} from 'node:os';
import {join} from 'node:path';
import {createApp,passwordHash} from '../apps/api/src/app';
import {Store} from '../apps/api/src/db';
import {addDays,at} from '../apps/api/src/domain';

it('measures search and 30-day reports with 20 rooms, 1000 bookings, and five sessions',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'petstay-load-')),db=new Store(join(dir,'bench.sqlite'));
  try {
    db.migrate();
    const now=at('2027-01-10',15),password='Benchmark-2027!',secret=await passwordHash(password);
    db.write(()=>{
      db.run("INSERT INTO users(id,name,email,phone,password_hash,role) VALUES (1,'Customer','c@example.test','000',?,'CUSTOMER'),(2,'Manager','m@example.test','000',?,'MANAGER'),(3,'Reception','r@example.test','000',?,'RECEPTION')",secret,secret,secret);
      db.run("INSERT INTO room_types VALUES(1,'Ổ Mây','DOG',10000,150000,1)");
      for(let room=1;room<=20;room++)db.run('INSERT INTO rooms(id,code,type_id) VALUES(?,?,1)',room,'M'+room);
      for(let i=1;i<=1000;i++){
        const day=addDays('2027-01-10',-1-Math.floor((i-1)/20)),end=addDays(day,1),room=1+(i-1)%20;
        const snap=JSON.stringify({name:'Pet '+i,species:'DOG',grams:8000,feeding:'food',notes:'',emergencyPhone:'000'});
        db.run("INSERT INTO pets(id,owner_id,name,species,grams,feeding,emergency_phone) VALUES(?,1,?,'DOG',8000,'food','000')",i,'Pet '+i);
        db.run("INSERT INTO bookings(id,code,owner_id,pet_id,pet_snapshot,type_id,room_id,arrival,departure,rate,deposit_due,status,created_at,type_label) VALUES(?,?,1,?,?,1,?,?,?,150000,45000,'CHECKED_OUT',?,'Ổ Mây')",i,'PS-'+i,i,snap,room,day,end,at(day)-86400);
        db.run("INSERT INTO stays(booking_id,in_at,in_by,intake,belongings,out_at,out_by) VALUES(?,?,3,'well','bag',?,3)",i,at(day,14),at(end,10));
        db.run('INSERT INTO invoices(id,booking_id,issued_at,total,credit,balance) VALUES(?,?,?,150000,45000,105000)',i,i,at(end,10));
        db.run("INSERT INTO payments(booking_id,actor_id,kind,amount,paid_at) VALUES(?,1,'DEPOSIT',45000,?),(?,3,'BALANCE',105000,?)",i,at(day)-3600,i,at(end,10));
      }
    });
    const app=createApp(db,{clock:()=>now});
    async function sessions(email:string){
      return Promise.all(Array.from({length:5},async()=>{
        const agent=request.agent(app),start=await agent.get('/api/v1/auth/csrf');
        await agent.post('/api/v1/auth/login').set('X-CSRF-Token',start.body.data.csrfToken).send({email,password}).expect(200);
        return agent;
      }));
    }
    async function p95(email:string,url:string){
      const agents=await sessions(email);
      await Promise.all(agents.map(agent=>agent.get(url).expect(200)));
      const elapsed:number[]=[];
      for(let i=0;i<10;i++)await Promise.all(agents.map(async agent=>{
        const start=performance.now();await agent.get(url).expect(200);elapsed.push(performance.now()-start);
      }));
      return Number(elapsed.sort((a,b)=>a-b)[47].toFixed(2));
    }
    const search=await p95('c@example.test','/api/v1/availability?petId=1&arrival=2027-01-11&departure=2027-01-14');
    const reports=await p95('m@example.test','/api/v1/reports?from=2026-12-12&to=2027-01-11');
    console.log({p95SearchMs:search,p95ReportMs:reports,platform:platform(),os:release(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,memoryGiB:Math.round(totalmem()/2**30)});
    expect(search).toBeLessThan(1000);expect(reports).toBeLessThan(2000);
  }finally{db.db.close();rmSync(dir,{recursive:true,force:true});}
},30000);

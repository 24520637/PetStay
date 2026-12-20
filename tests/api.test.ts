import {afterEach,beforeAll,beforeEach,describe,expect,it} from 'vitest';
import request from 'supertest';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Store} from '../apps/api/src/db';
import {createApp,passwordHash} from '../apps/api/src/app';
import {at,sweep} from '../apps/api/src/domain';

const D='2027-01-10',END='2027-01-13';
const roles=['CUSTOMER','CUSTOMER','RECEPTION','CARE','CARE','MANAGER','ADMIN'];
const secret='testing-secret-2027';
type Client=ReturnType<typeof request.agent>;
let db:Store,app:ReturnType<typeof createApp>,dir:string,file:string,now:number,secretHash:string,fail:boolean,clients:Map<number,Promise<{agent:Client;csrf:string}>>;
beforeAll(async()=>{secretHash=await passwordHash(secret);});
beforeEach(()=>{
  dir=mkdtempSync(join(tmpdir(),'petstay-'));file=join(dir,'test.sqlite');db=new Store(file);db.migrate();now=at('2027-01-08',10);fail=false;
  app=createApp(db,{clock:()=>now,failCheckout:()=>{if(fail)throw new Error('Fixture rollback');}});
  clients=new Map();
  db.write(()=>{
    for(const [i,role] of roles.entries())db.run('INSERT INTO users(id,name,email,phone,password_hash,role) VALUES(?,?,?,?,?,?)',i+1,'Test '+(i+1),'u'+(i+1)+'@example.test','000000',secretHash,role);
    for(const [id,owner,name,species,grams] of [[1,1,'Bơ','DOG',8000],[2,2,'Mít','CAT',4000],[3,1,'Bắp','DOG',18000],[4,2,'Đậu','DOG',8000]] as const)db.run('INSERT INTO pets(id,owner_id,name,species,grams,feeding,notes,emergency_phone) VALUES(?,?,?,?,?,?,?,?)',id,owner,name,species,grams,'feeding','care','secret phone');
    db.db.exec("INSERT INTO room_types(id,name,species,max_grams,rate) VALUES (1,'Ổ Mây','DOG',10000,150000),(2,'Nhà Nắng','DOG',30000,220000),(3,'Gác Mèo','CAT',12000,180000); INSERT INTO rooms(code,type_id) VALUES ('M01',1),('M02',1),('N01',2),('N02',2),('G01',3),('G02',3); INSERT INTO services(name,price) VALUES ('Tắm thơm',100000),('Tỉa lông',150000);");
  });
});
afterEach(()=>{db.db.close();rmSync(dir,{recursive:true,force:true});});
async function makeClient(user:number,target=app){
  const agent=request.agent(target);
  const csrf=(await agent.get('/api/v1/auth/csrf')).body.data.csrfToken;
  const login=await agent.post('/api/v1/auth/login').set('X-CSRF-Token',csrf).send({email:'u'+user+'@example.test',password:secret});
  expect(login.status).toBe(200);
  return {agent,csrf:login.body.data.csrfToken as string};
}
function client(user:number){
  if(!clients.has(user))clients.set(user,makeClient(user));
  return clients.get(user)!;
}
async function get(user:number,path:string,status=200){
  const res=await (await client(user)).agent.get('/api/v1'+path);
  expect(res.status,JSON.stringify(res.body)).toBe(status);return status<400?res.body.data:res.body.error;
}
async function sendWith(s:Awaited<ReturnType<typeof makeClient>>,path:string,data:object,key=randomUUID(),method='post'){
  const req=method==='patch'?s.agent.patch('/api/v1'+path):s.agent.post('/api/v1'+path);
  return req.set('X-CSRF-Token',s.csrf).set('Idempotency-Key',key).send(data);
}
async function send(user:number,path:string,data:object,status=200,key=randomUUID(),method='post'){
  const res=await sendWith(await client(user),path,data,key,method);
  expect(res.status,JSON.stringify(res.body)).toBe(status);return status<400?res.body.data:res.body.error;
}
const pathFor=(id:number,action='')=>'/bookings/'+id+(action?'/'+action:'');
const ver=(id:number)=>db.one('SELECT version expectedVersion FROM bookings WHERE id=?',id)!;
const row=(id:number)=>db.one('SELECT * FROM bookings WHERE id=?',id)!;
const count=(table:string)=>db.one('SELECT count(*) n FROM '+table)!.n;
const payload=(petId=1,typeId=1,arrival=D,departure=END,expectedRate=150000)=>({petId,typeId,arrival,departure,expectedRate,acceptedPolicy:true});
const create=(user=1,p=payload())=>send(user,'/bookings',p,201);
const approve=(id:number,roomId=1)=>send(3,pathFor(id,'approve'),{...ver(id),roomId});
async function held(){const p=await create();return approve(p.id);}
async function confirmed(){const b=await held();await send(1,pathFor(b.id,'deposit'),{...ver(b.id),outcome:'SUCCESS'});return b.id;}
async function admit(){const id=await confirmed();now=at(D,14);await send(3,pathFor(id,'check-in'),{...ver(id),intake:'healthy',belongings:'bag',verified:true});return id;}
const task=(id:number)=>db.one('SELECT id FROM tasks WHERE booking_id=? ORDER BY due_at LIMIT 1',id)!.id;
async function assign(id:number,taskId:number,assigneeId=4){return send(6,'/tasks/'+taskId+'/assign',{...ver(id),assigneeId});}
async function service(id:number,serviceId:number){
  return send(1,pathFor(id,'requests'),{...ver(id),serviceId,expectedPrice:serviceId===1?100000:150000},201);
}
async function finishService(id:number,serviceId:number) {
  const r=await service(id,serviceId);
  await send(6,'/requests/'+r.id+'/assign',{...ver(id),assigneeId:4});
  await send(4,'/requests/'+r.id+'/complete',{...ver(id),note:'private result'});
}
function checkout(id:number,balance:number,args:object={}){
  return {...ver(id),expectedBalance:balance,returnNote:'bag returned',verified:true,outcome:'SUCCESS',...args};
}
describe('PetStay QA',()=>{
it('01 rejects extra registration privilege',async()=>{
  const a=request.agent(app),csrf=(await a.get('/api/v1/auth/csrf')).body.data.csrfToken;
  const res=await a.post('/api/v1/auth/register').set('X-CSRF-Token',csrf).send({name:'Guest',email:'guest@example.test',phone:'0900000000',password:secret,role:'ADMIN'});
  expect(res.status).toBe(422);expect(count('users')).toBe(7);
});
it('02 logout revokes the old cookie',async()=>{
  const a=request.agent(app),start=await a.get('/api/v1/auth/csrf');
  const login=await a.post('/api/v1/auth/login').set('X-CSRF-Token',start.body.data.csrfToken).send({email:'u1@example.test',password:secret});
  const old=login.headers['set-cookie'][0].split(';')[0];
  await a.post('/api/v1/auth/logout').set('X-CSRF-Token',login.body.data.csrfToken).expect(204);
  await request(app).get('/api/v1/auth/me').set('Cookie',old).expect(401);
});
it('03 scopes bookings and pets by owner',async()=>{
  const b=await create();
  await get(2,pathFor(b.id),404);
  await send(2,'/pets/1',{name:'Changed',species:'DOG',grams:8000,feeding:'food',emergencyPhone:'000'},404,randomUUID(),'patch');
  expect(db.one('SELECT name FROM pets WHERE id=1')?.name).toBe('Bơ');
});
it('04 locks a pet profile under an active booking',async()=>{
  const b=await held();
  const error=await send(1,'/pets/1',{name:'Bơ',species:'DOG',grams:9000,feeding:'food',emergencyPhone:'000'},409,randomUUID(),'patch');
  expect(error.fields.bookingCode).toBe(b.code);
});
it('05 filters room types by species and grams',async()=>{
  expect((await get(2,'/availability?petId=2&arrival='+D+'&departure='+END)).map((x:any)=>x.typeId)).toEqual([3]);
  expect((await get(1,'/availability?petId=3&arrival='+D+'&departure='+END)).map((x:any)=>x.typeId)).toEqual([2]);
});
it('06 rejects malformed or disallowed dates',async()=>{
  for(const [arrival,departure] of [[D,D],[D,'2027-02-10'],['2027-02-30','2027-03-03']])await send(1,'/bookings',payload(1,1,arrival,departure),422);
  now=at(D,14);await send(1,'/bookings',payload(),422);
});
it('07 quotes 450000 and 135000 and creates only pending',async()=>{
  const quote=(await get(1,'/availability?petId=1&arrival='+D+'&departure='+END))[0];
  expect(quote).toMatchObject({total:450000,depositDue:135000});
  const b=await create();
  expect(b).toMatchObject({status:'PENDING',depositDue:135000,roomCode:null});
  await send(1,'/bookings',payload(),409);
});
it('08 sends replacement quote when rate changes',async()=>{
  db.run('UPDATE room_types SET rate=160000 WHERE id=1');
  const e=await send(1,'/bookings',payload(),409);
  expect(e.code).toBe('PRICE_CHANGED');expect(e.fields.quote.rate).toBe(160000);
});
it('09 serializes conflicting approvals with two SQLite connections',async()=>{
  const a=await create(),b=await create(2,payload(4));
  const other=new Store(file);
  try{
    const second=createApp(other,{clock:()=>now});
    const [s,t]=await Promise.all([client(3),makeClient(3,second)]);
    const results=await Promise.all([sendWith(s,pathFor(a.id,'approve'),{...ver(a.id),roomId:1}),sendWith(t,pathFor(b.id,'approve'),{...ver(b.id),roomId:1})]);
    expect(results.map(x=>x.status).sort()).toEqual([200,409]);
    expect([row(a.id).status,row(b.id).status].sort()).toEqual(['HELD','PENDING']);
  }finally{other.db.close();}
});
it('10 blocks overlapping dates for the same pet',async()=>{
  const a=await create(),b=await create(1,payload(1,2,D,END,220000));
  await approve(a.id);
  await send(3,pathFor(b.id,'approve'),{...ver(b.id),roomId:3},409);
});
it('11 permits adjacent dates',async()=>{
  const a=await create(),b=await create(2,payload(4,1,END,'2027-01-14'));
  await approve(a.id);expect((await approve(b.id)).status).toBe('HELD');
});
it('12 expires at the deadline with no payment',async()=>{
  const b=await held();now=row(b.id).hold_until;
  expect((await send(1,pathFor(b.id,'deposit'),{...ver(b.id),outcome:'SUCCESS'},409)).code).toBe('HOLD_EXPIRED');
  expect(row(b.id).status).toBe('EXPIRED');expect(count('payments')).toBe(0);
});
it('13 permits demo payment retry after simulated failure',async()=>{
  const b=await held();
  await send(1,pathFor(b.id,'deposit'),{...ver(b.id),outcome:'FAIL'},422);
  await send(1,pathFor(b.id,'deposit'),{...ver(b.id),outcome:'SUCCESS'});
  expect(count('payments')).toBe(1);
});
it('14 replays the exact deposit response',async()=>{
  const b=await held(),key=randomUUID(),payload={...ver(b.id),outcome:'SUCCESS'};
  const a=await send(1,pathFor(b.id,'deposit'),payload,200,key);
  expect(await send(1,pathFor(b.id,'deposit'),payload,200,key)).toEqual(a);
  expect(count('payments')).toBe(1);
});
it.each([[0,135000],[60,0]])('15 applies the exact refund threshold at %s seconds',async(offset,expectedRefund)=>{
  const id=await confirmed();now=at(D,14)-86400+offset;
  const preview=await get(1,pathFor(id,'cancellation'));expect(preview.refund).toBe(expectedRefund);
  await send(1,pathFor(id,'cancel'),{...ver(id),expectedRefund,reason:'change of plans'});
  expect(db.one("SELECT coalesce(sum(amount),0) n FROM payments WHERE kind='REFUND'")?.n).toBe(expectedRefund);
});
it('16 refunds once when reception cancels',async()=>{
  const id=await confirmed();now=at(D,13);
  const body={...ver(id),expectedRefund:135000,reason:'room safety'};
  await send(3,pathFor(id,'cancel'),body);await send(3,pathFor(id,'cancel'),body,409);
  expect(count('payments')).toBe(2);
});
it('17 sweeps confirmed no-show at 20:00',async()=>{
  const id=await confirmed();now=at(D,20);sweep(db,now);
  expect(row(id).status).toBe('NO_SHOW');expect(count('payments')).toBe(1);
});
it('18 blocks early intake and intake in a room needing cleaning',async()=>{
  const id=await confirmed(),body={...ver(id),intake:'well',belongings:'bag',verified:true};
  now=at(D,14)-60;await send(3,pathFor(id,'check-in'),body,409);
  now=at(D,14);db.run("UPDATE rooms SET status='CLEANING' WHERE id=1");await send(3,pathFor(id,'check-in'),body,409);
  expect(count('stays')).toBe(0);
});
it('19 creates one stay and six tasks',async()=>{
  const id=await admit();expect(row(id).status).toBe('IN_HOUSE');expect(count('tasks')).toBe(6);
  expect(db.one('SELECT status FROM rooms WHERE id=1')?.status).toBe('OCCUPIED');
});
it('20 rejects care writes after reassignment and hides other tasks',async()=>{
  const id=await admit(),t=task(id);await assign(id,t);await assign(id,t,5);
  expect(await get(4,'/tasks')).toEqual([]);
  await send(4,'/tasks/'+t+'/complete',{...ver(id),result:'private',publicNote:'public'},404);
  expect(count('care_logs')).toBe(0);
});
it('21 returns only the public care note to the owner',async()=>{
  const id=await admit(),t=task(id);await assign(id,t);
  const mine=await get(4,'/tasks');expect(JSON.stringify(mine)).not.toContain('secret phone');
  await send(4,'/tasks/'+t+'/complete',{...ver(id),result:'private',publicNote:'public'});
  const log=await get(1,pathFor(id,'journal'));expect(log[0].note).toBe('public');expect(JSON.stringify(log)).not.toContain('private');
  await get(7,pathFor(id,'journal'),403);
});
it('22 charges completed services only',async()=>{
  const id=await admit();await finishService(id,1);
  const r=await service(id,2);await send(6,'/requests/'+r.id+'/reject',{...ver(id),reason:'unavailable'});
  expect((await get(3,pathFor(id,'bill'))).total).toBe(550000);
});
it('23 rejects duplicate live service requests',async()=>{
  const id=await admit(),r=await service(id,1);
  await send(6,'/requests/'+r.id+'/assign',{...ver(id),assigneeId:4});
  await send(1,pathFor(id,'requests'),{...ver(id),serviceId:1,expectedPrice:100000},409);
});
it('24 blocks checkout until the incident is resolved',async()=>{
  const id=await admit(),t=task(id);await assign(id,t);
  const r=await send(4,pathFor(id,'incidents'),{...ver(id),detail:'private observation',severity:'URGENT'},201);
  await send(3,pathFor(id,'check-out'),checkout(id,315000),409);
  await send(6,'/incidents/'+r.id+'/resolve',{...ver(id),resolution:'internal resolution',publicNote:'called owner'});
  expect(JSON.stringify(await get(1,pathFor(id,'journal')))).not.toContain('internal resolution');
  await send(3,pathFor(id,'check-out'),checkout(id,315000));
});
it('25 extends at the original rate and preserves the deposit',async()=>{
  const id=await admit();
  expect(await get(3,pathFor(id,'extension')+'?departure=2027-01-14')).toEqual({extraNights:1,extraCost:150000,available:true});
  await send(3,pathFor(id,'extend'),{...ver(id),departure:'2027-01-14',expectedExtraCost:150000});
  expect(row(id).deposit_due).toBe(135000);expect(count('tasks')).toBe(8);
});
it('26 blocks extension across a later booking',async()=>{
  const id=await confirmed(),later=await create(2,payload(4,1,END,'2027-01-15'));await approve(later.id);
  await send(2,pathFor(later.id,'deposit'),{...ver(later.id),outcome:'SUCCESS'});
  now=at(D,14);await send(3,pathFor(id,'check-in'),{...ver(id),intake:'well',belongings:'bag',verified:true});
  await send(3,pathFor(id,'extend'),{...ver(id),departure:'2027-01-14',expectedExtraCost:150000},409);
  expect(row(id).departure).toBe(END);expect(count('tasks')).toBe(6);
});
it('27 invoices 700000 with 565000 due at the desk',async()=>{
  const id=await admit();await finishService(id,1);await finishService(id,2);
  const i=await send(3,pathFor(id,'check-out'),checkout(id,565000));expect(i).toMatchObject({total:700000,credit:135000,balance:565000,outstanding:0});
  expect(i.lines).toHaveLength(3);
});
it('28 rejects checkout with stale data',async()=>{
  const id=await admit(),body=checkout(id,315000);await service(id,1);
  expect((await send(3,pathFor(id,'check-out'),body,409)).code).toBe('STALE_VERSION');
});
it('29 rolls back invoice and payment when a write fails',async()=>{
  const id=await admit();fail=true;
  await send(3,pathFor(id,'check-out'),checkout(id,315000),500);
  expect(count('invoices')).toBe(0);expect(count('invoice_lines')).toBe(0);expect(count('payments')).toBe(1);
  expect(row(id).status).toBe('IN_HOUSE');expect(db.one('SELECT status FROM rooms WHERE id=1')?.status).toBe('OCCUPIED');
  fail=false;await send(3,pathFor(id,'check-out'),checkout(id,315000));
});
it('30 early checkout bills the full stay and cancels future tasks',async()=>{
  const id=await admit();now=at(D,16);
  await assign(id,task(id));await send(4,'/tasks/'+task(id)+'/complete',{...ver(id),result:'fed',publicNote:'all good'});
  const i=await send(3,pathFor(id,'check-out'),checkout(id,315000));expect(i.total).toBe(450000);
  expect(db.one("SELECT count(*) n FROM tasks WHERE status='CANCELLED'")?.n).toBe(5);
  expect(db.one('SELECT status FROM rooms WHERE id=1')?.status).toBe('CLEANING');
  await send(3,'/rooms/1/cleaned',{});expect(db.one('SELECT status FROM rooms WHERE id=1')?.status).toBe('READY');
});
it('31 rejects a second checkout with a different key',async()=>{
  const id=await admit();await send(3,pathFor(id,'check-out'),checkout(id,315000));
  await send(3,pathFor(id,'check-out'),checkout(id,315000),409);expect(count('invoices')).toBe(1);
});
it('32 protects a room with future commitments from maintenance',async()=>{
  await held();await send(6,'/rooms/1/maintenance',{enabled:true,reason:'repair'},409);
});
it('33 reports checkout receipts separately from invoiced revenue',async()=>{
  const id=await admit();await finishService(id,1);await finishService(id,2);
  await send(3,pathFor(id,'check-out'),checkout(id,565000));
  expect(await get(6,'/reports?from='+D+'&to=2027-01-11')).toMatchObject({cashNet:565000,invoiced:700000});
});
it('34 prevents locking a staff member with assignments or the current admin',async()=>{
  const id=await admit();await assign(id,task(id));
  await send(7,'/users/4',{active:false},409,randomUUID(),'patch');await send(7,'/users/7',{active:false},409,randomUUID(),'patch');
});
it('35 revokes sessions on lock and records the actor',async()=>{
  await client(5);await send(7,'/users/5',{active:false},200,randomUUID(),'patch');
  await get(5,'/auth/me',401);
  expect((await get(7,'/audit?action=DISABLE_USER'))[0]).toMatchObject({actorId:7,entityId:5});
});
it('38 rejects different payload using the same key',async()=>{
  const b=await held(),key=randomUUID();await send(1,pathFor(b.id,'deposit'),{...ver(b.id),outcome:'SUCCESS'},200,key);
  expect((await send(1,pathFor(b.id,'deposit'),{...ver(b.id),outcome:'FAIL'},409,key)).code).toBe('IDEMPOTENCY_CONFLICT');
  expect(count('payments')).toBe(1);
});
it('39 prevents a second arrival while the previous pet remains',async()=>{
  const id=await confirmed(),later=await create(2,payload(4,1,END,'2027-01-15'));await approve(later.id);
  await send(2,pathFor(later.id,'deposit'),{...ver(later.id),outcome:'SUCCESS'});
  now=at(D,14);await send(3,pathFor(id,'check-in'),{...ver(id),intake:'well',belongings:'bag',verified:true});
  now=at(END,14);await send(3,pathFor(later.id,'check-in'),{...ver(later.id),intake:'well',belongings:'bag',verified:true},409);
  expect(count('stays')).toBe(1);
});
it('40 preserves an invoice after catalog changes',async()=>{
  const id=await admit();await finishService(id,1);const inv=await send(3,pathFor(id,'check-out'),checkout(id,415000));
  await send(6,'/room-types/1',{name:'New name',rate:200000},200,randomUUID(),'patch');
  await send(6,'/rooms/1',{typeId:2},200,randomUUID(),'patch');
  await send(6,'/services/1',{price:200000},200,randomUUID(),'patch');
  expect(await get(1,pathFor(id,'invoice'))).toEqual(inv);
});

it('assigns rooms to zones of the same species and protects booked room locations',async()=>{
  const dog=await send(6,'/zones',{code:'D-A',name:'Dogs A',species:'DOG'},201);
  const cat=await send(6,'/zones',{code:'C-A',name:'Cats A',species:'CAT'},201);
  await send(6,'/rooms/1',{zoneId:cat.id},422,randomUUID(),'patch');
  const room=await send(6,'/rooms/1',{zoneId:dog.id},200,randomUUID(),'patch');
  expect(room).toMatchObject({zoneId:dog.id,zoneName:'Dogs A'});
  await send(6,'/zones/'+dog.id,{species:'CAT'},409,randomUUID(),'patch');
  await held();
  const other=await send(6,'/zones',{code:'D-B',name:'Dogs B',species:'DOG'},201);
  await send(6,'/rooms/1',{zoneId:other.id},409,randomUUID(),'patch');
  expect(await get(3,'/zones')).toHaveLength(3);
  await get(4,'/zones',403);
});

it('filters old bookings out before paging the reception queue',async()=>{
  db.write(()=>{
    for(let index=0;index<105;index++){
      db.run("INSERT INTO bookings(code,owner_id,pet_id,pet_snapshot,type_id,arrival,departure,rate,deposit_due,status,created_at) VALUES(?,1,1,?,1,'2027-01-01','2027-01-02',150000,45000,'EXPIRED',?)",
        'OLD-'+index,JSON.stringify({name:'Bơ'}),at('2027-01-01')+index);
    }
  });
  const pending=await create();
  const {agent}=await client(3);
  const result=await agent.get('/api/v1/bookings?view=pending&limit=20').expect(200);
  expect(result.body.data.map((booking:{id:number})=>booking.id)).toEqual([pending.id]);
  expect(result.body.meta).toEqual({page:1,limit:20,total:1});
  const past=await agent.get('/api/v1/bookings?view=history&limit=20&page=6').expect(200);
  expect(past.body.data).toHaveLength(5);
  expect(past.body.meta.total).toBe(105);
});

it('reports occupied rooms from the same pool as the denominator',async()=>{
  await admit();
  const route='/reports?from=2027-01-10&to=2027-01-11';
  expect(await get(6,route)).toMatchObject({occupied:1,totalRooms:6,occupiedInactive:0});
  await send(6,'/rooms/1',{active:false},200,randomUUID(),'patch');
  expect(await get(6,route)).toMatchObject({occupied:0,totalRooms:5,occupiedInactive:1});
});
it('persists the isolated fixture and restores SQLite backup totals',async()=>{
  const id=await confirmed(),backup=join(dir,'backup.sqlite');await db.backup(backup);
  const recovered=new Store(backup);
  try{expect(recovered.one('SELECT status,deposit_due FROM bookings WHERE id=?',id)).toMatchObject({status:'CONFIRMED',deposit_due:135000});
  expect(recovered.all('PRAGMA foreign_key_check')).toHaveLength(0);}finally{recovered.db.close();}
});
});

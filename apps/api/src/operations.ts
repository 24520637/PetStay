import {z} from 'zod';
import * as c from '../../../packages/contracts/index';
import {type Context,type Route,list,matchVersion,range} from './app';
import {type Row} from './db';
import {at,iso,localDay,parse,found,ensure,state,audit} from './domain';
import {bookingById,requestDto,scoped,touch} from './booking';

const version={expectedVersion:c.id};
const assign=z.strictObject({...version,assigneeId:c.id});
const reason=z.strictObject({...version,reason:c.text});
const snapshotCols="b.version,b.status bookingStatus,b.room_id,r.code roomCode,b.code bookingCode,json_extract(b.pet_snapshot,'$.name') petName,json_extract(b.pet_snapshot,'$.feeding') feeding,json_extract(b.pet_snapshot,'$.notes') notes";
const tasksSql='SELECT t.*,'+snapshotCols+' FROM tasks t JOIN bookings b ON b.id=t.booking_id JOIN rooms r ON r.id=b.room_id';
const requestsSql='SELECT x.*,'+snapshotCols+' FROM requests x JOIN bookings b ON b.id=x.booking_id JOIN rooms r ON r.id=b.room_id';
const joinIncident='SELECT i.*,b.code bookingCode,r.code roomCode FROM incidents i JOIN bookings b ON b.id=i.booking_id JOIN rooms r ON r.id=b.room_id';
const activeFlag=z.coerce.string().pipe(z.enum(['true','false','1','0'])).transform(v=>v==='true'||v==='1');
const active=(input:unknown)=>Number(parse(activeFlag,input));
const staff=(ctx:Context,id:number)=>found(ctx.db.one("SELECT id FROM users WHERE id=? AND role='CARE' AND active=1",id));
function taskDto(row:Row,now:number) {
  return {id:row.id,bookingId:row.booking_id,bookingCode:row.bookingCode,inHouse:row.bookingStatus==='IN_HOUSE',roomCode:row.roomCode,petName:row.petName,feeding:row.feeding,notes:row.notes,assigneeId:row.assignee,dueAt:iso(row.due_at),kind:row.kind,status:row.status,overdue:row.status==='OPEN'&&row.due_at<now,version:row.version};
}
function related(ctx:Context,table:'requests'|'tasks'|'incidents',own=false) {
  const r=found(own?ctx.db.one('SELECT * FROM '+table+' WHERE id=? AND assignee=?',ctx.id,ctx.actor.id):ctx.db.one('SELECT * FROM '+table+' WHERE id=?',ctx.id));
  const b=bookingById(ctx.db,r.booking_id,ctx.actor.role==='CUSTOMER'?ctx.actor.id:undefined);
  matchVersion(ctx.body,b);
  state(b.status==='IN_HOUSE','Bé đã kết thúc kỳ ở.');
  return {r,b};
}
const incidentDto=(r:Row)=>({id:r.id,bookingId:r.booking_id,bookingCode:r.bookingCode,roomCode:r.roomCode,severity:r.severity,detail:r.detail,createdAt:iso(r.created_at),closedAt:iso(r.closed_at),resolution:r.resolution,publicNote:r.public_note,version:r.version});
export function operationsRoutes(route:Route) {
  route('get','/tasks',['CARE','MANAGER'],ctx=>{
    const {q,db,actor,now}=ctx;
    const start=q.date?at(parse(c.date,q.date)):null;
    let rows=db.all(tasksSql+(actor.role==='CARE'?' WHERE t.assignee=?':'')+' ORDER BY t.due_at,t.id',...(actor.role==='CARE'?[actor.id]:[]));
    rows=rows.filter(r=>(!q.status||r.status===q.status)&&(!q.room||r.roomCode===q.room)&&(q.assigneeId===undefined||(q.assigneeId==='unassigned'?r.assignee==null:r.assignee===Number(q.assigneeId)))&&(start==null||(r.due_at>=start&&r.due_at<start+86400)));
    const workload=new Map<number,Record<number,number>>();
    if(actor.role==='MANAGER'){
      for(const row of db.all("SELECT due_at,assignee,count(*) n FROM tasks WHERE status='OPEN' AND assignee IS NOT NULL GROUP BY due_at,assignee")){
        const counts=workload.get(row.due_at)??{};
        counts[row.assignee]=row.n;
        workload.set(row.due_at,counts);
      }
    }
    return list(rows.map(r=>({...taskDto(r,now),workload:workload.get(r.due_at)})),q);
  });
  route('post','/tasks/:id/assign',['MANAGER'],ctx=>{
    const {r,b}=related(ctx,'tasks'),v=parse(assign,ctx.body);
    state(r.status==='OPEN');
    staff(ctx,v.assigneeId);
    ctx.db.run('UPDATE tasks SET assignee=? WHERE id=?',v.assigneeId,r.id);
    touch(ctx,b,'ASSIGN_TASK',{taskId:r.id,assigneeId:v.assigneeId});
    return taskDto(found(ctx.db.one(tasksSql+' WHERE t.id=?',r.id)),ctx.now);
  });
  route('post','/tasks/:id/complete',['CARE'],ctx=>{
    const {r,b}=related(ctx,'tasks',true), v=parse(z.strictObject({...version,result:c.text,publicNote:c.text}),ctx.body);
    state(r.status==='OPEN');
    const id=ctx.db.insert('INSERT INTO care_logs(task_id,author_id,created_at,result,public_note) VALUES(?,?,?,?,?)',r.id,ctx.actor.id,ctx.now,v.result,v.publicNote);
    ctx.db.run("UPDATE tasks SET status='DONE' WHERE id=?",r.id);
    touch(ctx,b,'COMPLETE_TASK',{taskId:r.id});
    return {id,taskId:r.id,publicNote:v.publicNote,createdAt:iso(ctx.now)};
  });
  route('post','/bookings/:id/requests',['CUSTOMER'],ctx=>{
    const b=scoped(ctx,true);
    state(b.status==='IN_HOUSE');
    const v=parse(z.strictObject({...version,serviceId:c.id,expectedPrice:c.positiveMoney}),ctx.body);
    const service=found(ctx.db.one('SELECT * FROM services WHERE id=? AND active=1',v.serviceId));
    ensure(service.price===v.expectedPrice,409,'PRICE_CHANGED','Giá dịch vụ đã thay đổi.',{price:service.price});
    ensure(!ctx.db.one("SELECT id FROM requests WHERE booking_id=? AND service_id=? AND status IN ('REQUESTED','ASSIGNED')",b.id,service.id),409,'DUPLICATE','Dịch vụ này đang được xử lý.');
    const id=ctx.db.insert("INSERT INTO requests(booking_id,service_id,label,price,created_at,status) VALUES(?,?,?,?,?,'REQUESTED')",b.id,service.id,service.name,service.price,ctx.now);
    touch(ctx,b,'REQUEST_SERVICE',{requestId:id});
    return requestDto(found(ctx.db.one('SELECT * FROM requests WHERE id=?',id)),false,true);
  },true);
  route('get','/requests',['MANAGER','CARE'],ctx=>{
    const care=ctx.actor.role==='CARE',date=ctx.q.date?parse(c.date,ctx.q.date):null;
    const rows=ctx.db.all(requestsSql+(care?' WHERE x.assignee=?':'')+' ORDER BY x.created_at,x.id',...(care?[ctx.actor.id]:[]));
    return list(rows.filter(r=>(!ctx.q.status||r.status===ctx.q.status)&&(!date||localDay(r.created_at)===date)).map(r=>requestDto(r,care)),ctx.q);
  });
  route('post','/requests/:id/assign',['MANAGER'],ctx=>{
    const {r,b}=related(ctx,'requests'),v=parse(assign,ctx.body);
    state(['REQUESTED','ASSIGNED'].includes(r.status));
    staff(ctx,v.assigneeId);
    ctx.db.run("UPDATE requests SET assignee=?,status='ASSIGNED' WHERE id=?",v.assigneeId,r.id);
    touch(ctx,b,'ASSIGN_SERVICE',{requestId:r.id,assigneeId:v.assigneeId});
    return requestDto(found(ctx.db.one(requestsSql+' WHERE x.id=?',r.id)));
  });
  for(const action of ['reject','cancel'] as const)route('post','/requests/:id/'+action,action==='reject'?['MANAGER']:['MANAGER','CUSTOMER'],ctx=>{
    const {r,b}=related(ctx,'requests'),v=parse(reason,ctx.body);
    const expected=ctx.actor.role==='CUSTOMER'||action==='reject'?'REQUESTED':'ASSIGNED';
    state(r.status===expected);
    const status=action==='reject'?'REJECTED':'CANCELLED';
    ctx.db.run('UPDATE requests SET status=?,note=? WHERE id=?',status,v.reason,r.id);
    touch(ctx,b,action.toUpperCase()+'_SERVICE',{requestId:r.id,reason:v.reason});
    return requestDto(found(ctx.db.one(requestsSql+' WHERE x.id=?',r.id)),false,ctx.actor.role==='CUSTOMER');
  });
  route('post','/requests/:id/complete',['CARE'],ctx=>{
    const {r,b}=related(ctx,'requests',true),v=parse(z.strictObject({...version,note:c.text}),ctx.body);
    state(r.status==='ASSIGNED');
    ctx.db.run("UPDATE requests SET status='DONE',note=?,done_at=? WHERE id=?",v.note,ctx.now,r.id);
    touch(ctx,b,'COMPLETE_SERVICE',{requestId:r.id});
    return requestDto(found(ctx.db.one(requestsSql+' WHERE x.id=?',r.id)),true);
  });
  route('post','/bookings/:id/incidents',['CARE'],ctx=>{
    found(ctx.db.one("SELECT id FROM tasks WHERE booking_id=? AND assignee=? AND status IN ('OPEN','DONE') UNION SELECT id FROM requests WHERE booking_id=? AND assignee=? AND status IN ('ASSIGNED','DONE') LIMIT 1",ctx.id,ctx.actor.id,ctx.id,ctx.actor.id));
    const b=scoped(ctx,true),v=parse(z.strictObject({...version,severity:z.enum(['NORMAL','URGENT']),detail:c.text}),ctx.body);
    state(b.status==='IN_HOUSE');
    const id=ctx.db.insert('INSERT INTO incidents(booking_id,author_id,created_at,severity,detail) VALUES(?,?,?,?,?)',b.id,ctx.actor.id,ctx.now,v.severity,v.detail);
    touch(ctx,b,'REPORT_INCIDENT',{incidentId:id,severity:v.severity});
    return {id,bookingId:b.id,severity:v.severity,createdAt:iso(ctx.now)};
  },true);
  route('get','/incidents',['MANAGER','RECEPTION'],ctx=>{
    const rows=ctx.db.all(joinIncident.replace('i.*,','i.*,b.version,')+" ORDER BY i.closed_at IS NULL DESC,i.severity='URGENT' DESC,i.created_at DESC,i.id DESC");
    const open=ctx.q.open==null?null:parse(activeFlag,ctx.q.open);
    return list(rows.filter(r=>(open==null||open===(r.closed_at==null))&&(!ctx.q.severity||ctx.q.severity===r.severity)).map(incidentDto),ctx.q);
  });
  route('post','/incidents/:id/resolve',['MANAGER'],ctx=>{
    const {r,b}=related(ctx,'incidents');
    const v=parse(z.strictObject({...version,resolution:c.text,publicNote:c.optionalText}),ctx.body);
    state(r.closed_at==null);
    ctx.db.run('UPDATE incidents SET closed_at=?,closed_by=?,resolution=?,public_note=? WHERE id=?',ctx.now,ctx.actor.id,v.resolution,v.publicNote,r.id);
    touch(ctx,b,'RESOLVE_INCIDENT',{incidentId:r.id});
    return incidentDto(found(ctx.db.one(joinIncident.replace('i.*,','i.*,b.version,')+' WHERE i.id=?',r.id)));
  });
  const inventory={
    rooms:{select:'SELECT r.id,r.code,r.status,r.active,r.type_id typeId,t.name typeName,r.zone_id zoneId,z.name zoneName,(SELECT b.code FROM bookings b WHERE b.room_id=r.id AND b.status IN (\'HELD\',\'CONFIRMED\') AND b.arrival>=? ORDER BY b.arrival,b.id LIMIT 1) nextBooking FROM rooms r JOIN room_types t ON t.id=r.type_id LEFT JOIN zones z ON z.id=r.zone_id',schema:z.strictObject({code:c.text.max(20),typeId:c.id,zoneId:c.id.nullable().optional(),active:z.boolean().optional()}),columns:{code:'code',typeId:'type_id',zoneId:'zone_id',active:'active'}},
    zones:{select:'SELECT id,code,name,species FROM zones',schema:z.strictObject({code:c.text.max(20),name:c.text,species:c.species}),columns:{code:'code',name:'name',species:'species'}},
    'room-types':{select:'SELECT id,name,species,max_grams maxGrams,rate,active FROM room_types',schema:z.strictObject({name:c.text,species:c.species,maxGrams:c.id.max(150000),rate:c.positiveMoney,active:z.boolean().optional()}),columns:{name:'name',species:'species',maxGrams:'max_grams',rate:'rate',active:'active'}},
    services:{select:'SELECT id,name,price,active FROM services',schema:z.strictObject({name:c.text,price:c.positiveMoney,active:z.boolean().optional()}),columns:{name:'name',price:'price',active:'active'}}
  };
  for(const resource of Object.keys(inventory) as (keyof typeof inventory)[]) {
    const {select,schema,columns}=inventory[resource];
    const table=resource.replace('-','_');
    route('get','/'+resource,['RECEPTION','MANAGER'],ctx=>{
      const flag=ctx.q.active==null?null:active(ctx.q.active);
      const rows=ctx.db.all(select+' ORDER BY '+(resource==='rooms'?'r.id':'id'),...(resource==='rooms'?[localDay(ctx.now)]:[]));
      return list(rows.filter(r=>(flag==null||r.active===flag)&&(!ctx.q.status||r.status===ctx.q.status)),ctx.q);
    });
    for(const method of ['post','patch'] as const)route(method,'/'+resource+(method==='patch'?'/:id':''),['MANAGER'],ctx=>{
      const v=parse(schema.partial(),ctx.body) as Record<string,any>;
      if(!ctx.id)parse<unknown>(schema,ctx.body);
      const prior=ctx.id?found(ctx.db.one('SELECT * FROM '+table+' WHERE id=?',ctx.id)):null;

      if(resource==='rooms'){
        const type=found(ctx.db.one('SELECT id,species FROM room_types WHERE id=?',v.typeId??prior?.type_id));
        const zoneId=v.zoneId===undefined?prior?.zone_id:v.zoneId;
        if(zoneId!=null){
          const zone=found(ctx.db.one('SELECT species FROM zones WHERE id=?',zoneId));
          ensure(type.species===zone.species,422,'ZONE_SPECIES_MISMATCH','Loại phòng và khu phải dành cho cùng loài.');
        }
      }
      if(prior&&resource==='zones'&&v.species!==undefined&&v.species!==prior.species){
        state(!ctx.db.one('SELECT id FROM rooms WHERE zone_id=? LIMIT 1',ctx.id),'Hãy chuyển các phòng khỏi khu trước khi đổi loài.');
      }
      if(prior&&resource==='room-types'&&v.species!==undefined&&v.species!==prior.species){
        state(!ctx.db.one('SELECT r.id FROM rooms r JOIN zones z ON z.id=r.zone_id WHERE r.type_id=? AND z.species<>? LIMIT 1',ctx.id,v.species),'Loại phòng còn được sử dụng trong khu dành cho loài khác.');
      }
      if(prior) {
        let blocker:Row|undefined;
        if(resource==='rooms'&&((v.typeId!==undefined&&v.typeId!==prior.type_id)||(prior.zone_id!=null&&v.zoneId!==undefined&&v.zoneId!==prior.zone_id)))blocker=ctx.db.one("SELECT code FROM bookings WHERE room_id=? AND status IN ('PENDING','HELD','CONFIRMED','IN_HOUSE') LIMIT 1",ctx.id);
        if(resource==='room-types'&&((v.species!==undefined&&v.species!==prior.species)||(v.maxGrams!==undefined&&v.maxGrams!==prior.max_grams)))blocker=ctx.db.one("SELECT code FROM bookings WHERE type_id=? AND status IN ('PENDING','HELD','CONFIRMED','IN_HOUSE') LIMIT 1",ctx.id);
        ensure(!blocker,409,'INVENTORY_LOCKED','Đơn liên quan đang khóa thay đổi cấu hình.',{bookingCode:blocker?.code});
      }
      const entries=Object.entries(columns).filter(([key])=>v[key]!==undefined);
      ensure(entries.length,422,'INVALID_INPUT','Chưa có thông tin thay đổi.');
      const values=entries.map(([key])=>typeof v[key]==='boolean'?Number(v[key]):v[key]);
      const names=entries.map(([,column])=>column);
      let id=ctx.id;
      if(id)ctx.db.run('UPDATE '+table+' SET '+names.map(col=>col+'=?').join(',')+' WHERE id=?',...values,id);
      else id=ctx.db.insert('INSERT INTO '+table+'('+names.join(',')+') VALUES('+names.map(()=>'?').join(',')+')',...values);
      audit(ctx.db,ctx.actor.id,'SAVE_'+table.toUpperCase(),table,id,ctx.now);
      return found(ctx.db.one(select+' WHERE '+(resource==='rooms'?'r.id':'id')+'=?',...(resource==='rooms'?[localDay(ctx.now),id]:[id])));
    },method==='post');
  }
  route('post','/rooms/:id/maintenance',['MANAGER'],ctx=>{
    const r=found(ctx.db.one('SELECT id,code,status FROM rooms WHERE id=?',ctx.id)),v=parse(z.strictObject({enabled:z.boolean(),reason:c.text}),ctx.body);
    if(v.enabled) {
      const booking=ctx.db.one("SELECT code FROM bookings WHERE room_id=? AND status IN ('HELD','CONFIRMED','IN_HOUSE') LIMIT 1",r.id);
      ensure(!booking,409,'ROOM_COMMITTED','Phòng có cam kết lưu trú.',{bookingCode:booking?.code});
    }
    state(r.status===(v.enabled?'READY':'MAINTENANCE'));
    const status=v.enabled?'MAINTENANCE':'READY';
    ctx.db.run('UPDATE rooms SET status=? WHERE id=?',status,r.id);
    audit(ctx.db,ctx.actor.id,'MAINTENANCE','room',r.id,ctx.now,{reason:v.reason,enabled:v.enabled});
    return {...r,status};
  });
  route('post','/rooms/:id/cleaned',['RECEPTION'],ctx=>{
    const r=found(ctx.db.one('SELECT id,code,status FROM rooms WHERE id=?',ctx.id));
    state(r.status==='CLEANING');
    ctx.db.run("UPDATE rooms SET status='READY' WHERE id=?",r.id);
    audit(ctx.db,ctx.actor.id,'CLEANED','room',r.id,ctx.now);
    return {...r,status:'READY'};
  });
  route('get','/reports',['MANAGER'],ctx=>{
    const {db,q,now}=ctx,[from,to]=range(q.from,q.to);
    const payments=db.all("SELECT date(paid_at,'unixepoch','+7 hours') day,sum(CASE kind WHEN 'REFUND' THEN -amount ELSE amount END) amount FROM payments WHERE paid_at>=? AND paid_at<? GROUP BY day",from,to);
    const invoices=db.all("SELECT date(issued_at,'unixepoch','+7 hours') day,sum(total) amount FROM invoices WHERE issued_at>=? AND issued_at<? GROUP BY day",from,to);
    const retained=db.one("SELECT coalesce(sum(p.amount),0) amount FROM payments p JOIN bookings b ON b.id=p.booking_id WHERE p.kind='DEPOSIT' AND b.status IN ('CANCELLED','NO_SHOW') AND NOT EXISTS(SELECT 1 FROM payments r WHERE r.booking_id=b.id AND r.kind='REFUND') AND EXISTS(SELECT 1 FROM audit a WHERE a.entity='booking' AND a.entity_id=b.id AND a.action IN ('CANCEL','NO_SHOW') AND a.created_at>=? AND a.created_at<?)",from,to);
    const daily=[...new Set([...payments,...invoices].map(r=>r.day))].sort().map(day=>({day,cashNet:payments.find(r=>r.day===day)?.amount??0,invoiced:invoices.find(r=>r.day===day)?.amount??0}));
    return {cashNet:payments.reduce((s,r)=>s+r.amount,0),invoiced:invoices.reduce((s,r)=>s+r.amount,0),retainedDeposits:retained?.amount??0,occupied:db.one("SELECT count(*) n FROM rooms WHERE active=1 AND status='OCCUPIED'")?.n,occupiedInactive:db.one("SELECT count(*) n FROM rooms WHERE active=0 AND status='OCCUPIED'")?.n,totalRooms:db.one("SELECT count(*) n FROM rooms WHERE active=1 AND status<>'MAINTENANCE'")?.n,overdueTasks:db.one("SELECT count(*) n FROM tasks WHERE status='OPEN' AND due_at<?",now)?.n,openIncidents:db.one('SELECT count(*) n FROM incidents WHERE closed_at IS NULL')?.n,overstays:db.all("SELECT b.code,r.code roomCode,b.departure FROM bookings b JOIN rooms r ON r.id=b.room_id WHERE b.status='IN_HOUSE' AND b.departure<? ORDER BY b.departure,b.id",localDay(now)),daily};
  });
  route('get','/users',['ADMIN','MANAGER'],ctx=>{
    if(ctx.actor.role==='MANAGER')return list(ctx.db.all("SELECT id,name FROM users WHERE role='CARE' AND active=1 ORDER BY id"),ctx.q);
    const flag=ctx.q.active==null?null:active(ctx.q.active);
    return list(ctx.db.all('SELECT id,name,email,phone,role,active FROM users ORDER BY id').filter(u=>(flag==null||u.active===flag)&&(!ctx.q.role||ctx.q.role===u.role)),ctx.q);
  });
  route('post','/users',['ADMIN'],ctx=>{
    const {name,email,phone,password,role}=ctx.body;
    ensure(!ctx.db.one('SELECT id FROM users WHERE email=?',email),409,'EMAIL_USED','Email đã được sử dụng.');
    const id=ctx.db.insert('INSERT INTO users(name,email,phone,password_hash,role) VALUES(?,?,?,?,?)',name,email,phone,password,role);
    audit(ctx.db,ctx.actor.id,'CREATE_USER','user',id,ctx.now,{role});
    return {id,name,email,phone,role,active:1};
  },true);
  route('patch','/users/:id',['ADMIN'],ctx=>{
    const v=parse(z.strictObject({active:z.boolean()}),ctx.body);
    const u=found(ctx.db.one('SELECT id,name,email,phone,role,active FROM users WHERE id=?',ctx.id));
    if(!v.active) {
      state(ctx.id!==ctx.actor.id,'Không thể tự khóa tài khoản.');
      state(u.role!=='ADMIN'||ctx.db.one("SELECT id FROM users WHERE id<>? AND role='ADMIN' AND active=1",ctx.id),'Cần ít nhất một quản trị viên hoạt động.');
      state(!ctx.db.one("SELECT id FROM tasks WHERE assignee=? AND status='OPEN' UNION SELECT id FROM requests WHERE assignee=? AND status='ASSIGNED' LIMIT 1",ctx.id,ctx.id),'Hãy chuyển giao các công việc trước khi khóa.');
      ctx.db.run('DELETE FROM sessions WHERE user_id=?',ctx.id);
    }
    ctx.db.run('UPDATE users SET active=? WHERE id=?',Number(v.active),ctx.id);
    audit(ctx.db,ctx.actor.id,v.active?'ENABLE_USER':'DISABLE_USER','user',ctx.id,ctx.now);
    return {...u,active:Number(v.active)};
  });
  route('get','/audit',['ADMIN'],ctx=>{
    const {q,db}=ctx;
    const from=q.from?at(parse(c.date,q.from)):null,to=q.to?at(parse(c.date,q.to)):null,entityId=q.entityId?parse(z.coerce.number().int().positive(),q.entityId):null;
    ensure(from==null||to==null||from<to,422,'INVALID_INPUT','Khoảng ngày chưa hợp lệ.');
    const rows=db.all('SELECT a.id,a.actor_id actorId,u.name actorName,a.action,a.entity,a.entity_id entityId,a.created_at createdAt FROM audit a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.created_at DESC,a.id DESC');
    return list(rows.filter(r=>(from==null||r.createdAt>=from)&&(to==null||r.createdAt<to)&&(!q.action||r.action===q.action)&&(entityId==null||r.entityId===entityId)).map(r=>({...r,createdAt:iso(r.createdAt)})),q);
  });
}

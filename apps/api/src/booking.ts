import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import * as c from '../../../packages/contracts/index';
import {type Row,type Store,type Value} from './db';
import {type Context,type Route,list,matchVersion} from './app';
import {at,addDays,localDay,iso,nightsBetween,validDates,parse,found,ensure,state,audit,tasksFor} from './domain';

const commitment="('HELD','CONFIRMED','IN_HOUSE')";
const bookingSql='SELECT b.*,r.code room_code,z.name zone_name, coalesce(b.type_label,t.name) type_name FROM bookings b JOIN room_types t ON t.id=b.type_id LEFT JOIN rooms r ON r.id=b.room_id LEFT JOIN zones z ON z.id=r.zone_id';
export function bookingById(db:Store,id:number,owner?:number) {
  return found(owner==null?db.one(bookingSql+' WHERE b.id=?',id):db.one(bookingSql+' WHERE b.id=? AND b.owner_id=?',id,owner));
}
export function dto(b:Row) {
  const pet=JSON.parse(b.pet_snapshot);
  return {id:b.id,code:b.code,petId:b.pet_id,petName:pet.name,typeId:b.type_id,typeName:b.type_name,roomCode:b.room_code,zoneName:b.zone_name,arrival:b.arrival,departure:b.departure,rate:b.rate,nights:nightsBetween(b.arrival,b.departure),depositDue:b.deposit_due,status:b.status,holdUntil:iso(b.hold_until),version:b.version,reason:b.reason,createdAt:iso(b.created_at)};
}
export function scoped(ctx:Context,version=false) {
  const b=bookingById(ctx.db,ctx.id,ctx.actor.role==='CUSTOMER'?ctx.actor.id:undefined);
  if(version) {
    ensure(!(b.status==='EXPIRED'&&ctx.req.path.endsWith('/deposit')),409,'HOLD_EXPIRED','Đã hết hạn đặt cọc.');
    matchVersion(ctx.body,b);
  }
  return b;
}
export function touch(ctx:Context,b:Row,action:string,details?:unknown) {
  ctx.db.run('UPDATE bookings SET version=version+1 WHERE id=?',b.id);
  audit(ctx.db,ctx.actor.id,action,'booking',b.id,ctx.now,details);
  return dto(bookingById(ctx.db,b.id));
}
const nightDeposit=(rate:number,nights:number)=>Math.ceil(rate*nights*3/10);
export function petSnapshot(p:Row) {
  return {name:p.name,species:p.species,grams:p.grams,feeding:p.feeding,notes:p.notes??'',emergencyPhone:p.emergency_phone};
}
function compatible(type:Row,pet:Row) {
  return type.species===pet.species&&type.max_grams>=pet.grams;
}
function clashes(db:Store,pet:number,room:number|null,arrival:string,departure:string,id=0) {
  return db.one("SELECT id FROM bookings WHERE status IN "+commitment+" AND (pet_id=? OR room_id=?) AND arrival<? AND ?<departure AND id<>?",pet,room,departure,arrival,id);
}
function roomOptions(db:Store,type:number,pet:number,arrival:string,departure:string,now:number,id=0) {
  if(clashes(db,pet,null,arrival,departure,id))return [];
  return db.all("SELECT r.id,r.code,r.status,z.name zoneName FROM rooms r LEFT JOIN zones z ON z.id=r.zone_id WHERE r.type_id=? AND r.active=1 AND r.status<>'MAINTENANCE' AND (?=0 OR r.status<>'CLEANING') AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.room_id=r.id AND b.status IN "+commitment+" AND b.arrival<? AND ?<b.departure AND b.id<>?) ORDER BY r.code",type,Number(arrival===localDay(now)),departure,arrival,id);
}
const quote=(type:Row,count:number,nights:number)=>({typeId:type.id,name:type.name,species:type.species,maxGrams:type.max_grams,availableCount:count,nights,rate:type.rate,total:type.rate*nights,depositDue:nightDeposit(type.rate,nights)});
function ownerPet(ctx:Context,id:number) {
  return found(ctx.db.one('SELECT * FROM pets WHERE id=? AND owner_id=? AND active=1',id,ctx.actor.id));
}
function setStatus(db:Store,b:Row,status:string,reason:string|null=null) {
  db.run('UPDATE bookings SET status=?,reason=? WHERE id=?',status,reason,b.id);
}
function payment(ctx:Context,b:Row,kind:string,amount:number) {
  return ctx.db.insert('INSERT INTO payments(booking_id,actor_id,kind,amount,paid_at) VALUES(?,?,?,?,?)',b.id,ctx.actor.id,kind,amount,ctx.now);
}
function receipts(db:Store,id:number) {
  return db.all('SELECT id,kind,amount,paid_at paidAt FROM payments WHERE booking_id=? ORDER BY id',id).map(p=>({id:p.id,kind:p.kind,amount:p.amount,paidAt:iso(p.paidAt)}));
}
function cancellation(ctx:Context,b:Row) {
  const allowed=ctx.actor.role==='CUSTOMER'?['PENDING','HELD','CONFIRMED']:['CONFIRMED'];
  state(allowed.includes(b.status));
  const deposit=ctx.db.one("SELECT amount FROM payments WHERE kind='DEPOSIT' AND booking_id=?",b.id)?.amount??0;
  const full=ctx.actor.role==='RECEPTION'||at(b.arrival,14)-ctx.now>=86400;
  return {refund:full?deposit:0,retained:full?0:deposit,reasonCode:full?'FULL_REFUND':'LATE_CANCEL'};
}
function extension(ctx:Context,b:Row,departure:string) {
  state(b.status==='IN_HOUSE'&&ctx.now<=at(b.departure,11),'Đã quá hạn gia hạn.');
  const extraNights=nightsBetween(b.departure,departure);
  ensure(extraNights>0&&nightsBetween(b.arrival,departure)<=30,422,'INVALID_INPUT','Ngày trả mới phải muộn hơn và tổng kỳ ở tối đa 30 đêm.');
  return {extraNights,extraCost:extraNights*b.rate,available:!clashes(ctx.db,b.pet_id,b.room_id,b.departure,departure,b.id)};
}
export function requestDto(r:Row,care=false,customer=false) {
  const common={id:r.id,bookingId:r.booking_id,serviceId:r.service_id,label:r.label,status:r.status,createdAt:iso(r.created_at),doneAt:iso(r.done_at)};
  if(care)return {...common,inHouse:r.bookingStatus==='IN_HOUSE',version:r.version,petName:r.petName,feeding:r.feeding,notes:r.notes,roomCode:r.roomCode,note:r.note};
  if(customer)return {...common,price:r.price,note:['REJECTED','CANCELLED'].includes(r.status)?r.note:null};
  return {...common,price:r.price,note:r.note,assigneeId:r.assignee,version:r.version,roomCode:r.roomCode,petName:r.petName};
}
const lineDto=(label:string,qty:number,unitPrice:number,requestId:number|null=null)=>({label,qty,unitPrice,amount:qty*unitPrice,requestId});
export function calculateBill(db:Store,b:Row,now:number) {
  const lines=[lineDto(b.type_name,nightsBetween(b.arrival,b.departure),b.rate),...db.all("SELECT id,label,price FROM requests WHERE booking_id=? AND status='DONE' ORDER BY id",b.id).map(r=>lineDto(r.label,1,r.price,r.id))];
  const total=lines.reduce((sum,line)=>sum+line.amount,0);
  const history=receipts(db,b.id);
  const credit=history.reduce((sum,r)=>sum+(r.kind==='REFUND'?-r.amount:r.amount),0);
  const blockers=[
    ...db.all("SELECT id FROM tasks WHERE booking_id=? AND status='OPEN' AND due_at<=? ORDER BY id",b.id,now).map(({id})=>({kind:'TASK',id})),
    ...db.all('SELECT id FROM incidents WHERE booking_id=? AND closed_at IS NULL ORDER BY id',b.id).map(({id})=>({kind:'INCIDENT',id})),
    ...db.all("SELECT id FROM requests WHERE booking_id=? AND status IN ('REQUESTED','ASSIGNED') ORDER BY id",b.id).map(({id})=>({kind:'SERVICE',id}))
  ];
  return {lines,total,credit,balance:total-credit,blockers,receipts:history,late:now>at(b.departure,11),overstay:localDay(now)>b.departure};
}
function invoice(db:Store,b:Row) {
  const i=found(db.one('SELECT * FROM invoices WHERE booking_id=?',b.id));
  return {id:i.id,bookingId:b.id,code:b.code,petName:JSON.parse(b.pet_snapshot).name,arrival:b.arrival,departure:b.departure,issuedAt:iso(i.issued_at),total:i.total,credit:i.credit,balance:i.balance,outstanding:0,lines:db.all('SELECT label,qty,unit_price unitPrice,request_id requestId FROM invoice_lines WHERE invoice_id=? ORDER BY id',i.id).map(r=>lineDto(r.label,r.qty,r.unitPrice,r.requestId)),receipts:receipts(db,b.id)};
}
function nextActions(status:string,role:string) {
  const actions:Record<string,Record<string,string[]>>={
    CUSTOMER:{PENDING:['cancel'],HELD:['deposit','cancel'],CONFIRMED:['cancel'],IN_HOUSE:['journal','request','bill'],CHECKED_OUT:['journal','invoice']},
    RECEPTION:{PENDING:['approve','reject'],CONFIRMED:['check-in','cancel'],IN_HOUSE:['extend','check-out'],CHECKED_OUT:['invoice']},
    MANAGER:{IN_HOUSE:['journal'],CHECKED_OUT:['invoice']}
  };
  return actions[role]?.[status]??[];
}
const version={expectedVersion:c.id};
const reason=z.strictObject({...version,reason:c.text});
const search=z.object({petId:z.coerce.number().int().positive(),arrival:c.date,departure:c.date});
const roles=['CUSTOMER','RECEPTION','MANAGER'] as const;
export function bookingRoutes(route:Route,failCheckout:()=>void) {
  route('get','/availability',['CUSTOMER'],ctx=>{
    const {petId,arrival,departure}=parse(search,ctx.q);
    const n=validDates(arrival,departure,ctx.now),p=ownerPet(ctx,petId);
    return ctx.db.all('SELECT * FROM room_types WHERE active=1 ORDER BY id')
      .filter(t=>compatible(t,p)).map(t=>quote(t,roomOptions(ctx.db,t.id,p.id,arrival,departure,ctx.now).length,n)).filter(t=>t.availableCount>0);
  });
  route('post','/bookings',['CUSTOMER'],ctx=>{
    const {db,actor,now}=ctx;
    const v=parse(c.booking,ctx.body),n=validDates(v.arrival,v.departure,now),p=ownerPet(ctx,v.petId);
    const type=found(db.one('SELECT * FROM room_types WHERE id=? AND active=1',v.typeId));
    ensure(compatible(type,p),422,'INVALID_INPUT','Loại phòng không phù hợp với bé.');
    const count=roomOptions(db,type.id,p.id,v.arrival,v.departure,now).length;
    ensure(type.rate===v.expectedRate,409,'PRICE_CHANGED','Giá phòng đã cập nhật.',{quote:quote(type,count,n)});
    ensure(count>0,409,'SCHEDULE_CONFLICT','Không còn phòng phù hợp.');
    const duplicate=db.one("SELECT code FROM bookings WHERE pet_id=? AND arrival=? AND departure=? AND type_id=? AND status='PENDING'",p.id,v.arrival,v.departure,type.id);
    ensure(!duplicate,409,'DUPLICATE','Yêu cầu này đang chờ duyệt.',{bookingCode:duplicate?.code});
    const id=db.insert("INSERT INTO bookings(code,owner_id,pet_id,pet_snapshot,type_id,arrival,departure,rate,deposit_due,status,created_at,type_label) VALUES(?,?,?,?,?,?,?,?,?,'PENDING',?,?)",randomUUID(),actor.id,p.id,JSON.stringify(petSnapshot(p)),type.id,v.arrival,v.departure,type.rate,nightDeposit(type.rate,n),now,type.name);
    db.run('UPDATE bookings SET code=? WHERE id=?','PS-'+String(id).padStart(6,'0'),id);
    audit(db,actor.id,'SUBMIT','booking',id,now);
    return dto(bookingById(db,id));
  },true);
  route('get','/bookings',[...roles],ctx=>{
    const views={
      upcoming:['PENDING','HELD','CONFIRMED'],
      current:['IN_HOUSE'],
      history:['CHECKED_OUT','EXPIRED','CANCELLED','NO_SHOW','REJECTED'],
      pending:['PENDING'],
      arriving:['CONFIRMED'],
      departing:['IN_HOUSE']
    };
    const view=parse(z.enum(['upcoming','current','history','pending','arriving','departing']).optional(),ctx.q.view);
    const {status,code,date}=ctx.q;
    const today=localDay(ctx.now);
    const tomorrow=addDays(today,1);
    const where:string[]=[], values:Value[]=[];
    if(ctx.actor.role==='CUSTOMER'){where.push('b.owner_id=?');values.push(ctx.actor.id);}
    if(code){where.push('instr(lower(b.code),lower(?))>0');values.push(parse(z.string(),code));}
    if(status){where.push('b.status=?');values.push(parse(z.string(),status));}
    if(date){where.push('b.arrival<=? AND b.departure>=?');const day=parse(c.date,date);values.push(day,day);}
    if(view){
      const viewStatuses=views[view];
      where.push('b.status IN ('+viewStatuses.map(()=>'?').join(',')+')');
      values.push(...viewStatuses);
      if(view==='arriving'){where.push('b.arrival=?');values.push(today);}
      if(view==='departing'){where.push('b.departure<=?');values.push(tomorrow);}
    }
    const rows=ctx.db.all(bookingSql+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY b.created_at,b.id',...values);
    return list(rows.map(dto),ctx.q);
  });
  route('get','/bookings/:id',[...roles],ctx=>{
    const b=scoped(ctx);
    const internal=ctx.actor.role==='RECEPTION';
    const stay=internal?ctx.db.one('SELECT intake,belongings,return_note returnNote,in_at inAt,out_at outAt FROM stays WHERE booking_id=?',b.id):null;
    const snapshot=JSON.parse(b.pet_snapshot);
    if(ctx.actor.role==='MANAGER')delete snapshot.emergencyPhone;
    const owner=internal?ctx.db.one('SELECT name,phone FROM users WHERE id=?',b.owner_id):null;
    return {...dto(b),owner,pet:snapshot,stay:stay?{...stay,inAt:iso(stay.inAt),outAt:iso(stay.outAt)}:null,
      services:ctx.db.all('SELECT * FROM requests WHERE booking_id=? ORDER BY id',b.id).map(r=>requestDto(r,false,ctx.actor.role==='CUSTOMER')),
      receipts:receipts(ctx.db,b.id),nextActions:nextActions(b.status,ctx.actor.role)};
  });
  route('get','/bookings/:id/rooms',['RECEPTION'],ctx=>{
    const b=scoped(ctx);state(b.status==='PENDING');
    return roomOptions(ctx.db,b.type_id,b.pet_id,b.arrival,b.departure,ctx.now,b.id);
  });
  route('post','/bookings/:id/approve',['RECEPTION'],ctx=>{
    const b=scoped(ctx,true);
    const {roomId}=parse(z.strictObject({...version,roomId:c.id}),ctx.body);
    state(b.status==='PENDING'&&ctx.now<at(b.arrival,20));
    ensure(roomOptions(ctx.db,b.type_id,b.pet_id,b.arrival,b.departure,ctx.now,b.id).some(r=>r.id===roomId),409,'SCHEDULE_CONFLICT','Phòng hoặc bé không còn trống.');
    ctx.db.run("UPDATE bookings SET status='HELD',room_id=?,hold_until=? WHERE id=?",roomId,Math.min(ctx.now+1800,at(b.arrival,20)),b.id);
    return touch(ctx,b,'APPROVE',{roomId});
  });
  route('post','/bookings/:id/reject',['RECEPTION'],ctx=>{
    const b=scoped(ctx,true),v=parse(reason,ctx.body);state(b.status==='PENDING');
    setStatus(ctx.db,b,'REJECTED',v.reason);
    return touch(ctx,b,'REJECT',{reason:v.reason});
  });
  route('post','/bookings/:id/deposit',['CUSTOMER'],ctx=>{
    const b=scoped(ctx,true),v=parse(z.strictObject({...version,outcome:c.outcome}),ctx.body);
    state(b.status==='HELD');
    ensure(ctx.now<b.hold_until,409,'HOLD_EXPIRED','Đã hết hạn đặt cọc.');
    ensure(v.outcome==='SUCCESS',422,'PAYMENT_FAILED','Thanh toán mô phỏng thất bại. Hãy thử lại.');
    const id=payment(ctx,b,'DEPOSIT',b.deposit_due);
    setStatus(ctx.db,b,'CONFIRMED');
    return {booking:touch(ctx,b,'DEPOSIT'),payment:{id,kind:'DEPOSIT',amount:b.deposit_due,paidAt:iso(ctx.now)}};
  });
  route('get','/bookings/:id/cancellation',['CUSTOMER','RECEPTION'],ctx=>cancellation(ctx,scoped(ctx)));
  route('post','/bookings/:id/cancel',['CUSTOMER','RECEPTION'],ctx=>{
    const b=scoped(ctx,true),v=parse(reason.extend({expectedRefund:c.money}),ctx.body),preview=cancellation(ctx,b);
    ensure(preview.refund===v.expectedRefund,409,'REFUND_CHANGED','Số tiền hoàn đã thay đổi.',preview);
    if(preview.refund)payment(ctx,b,'REFUND',preview.refund);
    setStatus(ctx.db,b,'CANCELLED',v.reason);
    return {booking:touch(ctx,b,'CANCEL',{reason:v.reason}),...preview};
  });
  route('post','/bookings/:id/check-in',['RECEPTION'],ctx=>{
    const b=scoped(ctx,true),v=parse(z.strictObject({...version,intake:c.text,belongings:c.text,verified:c.verified}),ctx.body);
    state(b.status==='CONFIRMED'&&ctx.now>=at(b.arrival,14)&&ctx.now<at(b.arrival,20),'Chỉ nhận bé từ 14 giờ đến trước 20 giờ ngày đến.');
    const room=found(ctx.db.one('SELECT status FROM rooms WHERE id=?',b.room_id));
    state(room.status==='READY','Phòng chưa sẵn sàng. Kiểm tra vệ sinh hoặc báo quản lý.');
    state(!ctx.db.one("SELECT id FROM bookings WHERE pet_id=? AND status='IN_HOUSE'",b.pet_id),'Bé còn trong một kỳ ở khác.');
    ctx.db.run('INSERT INTO stays(booking_id,in_at,in_by,intake,belongings) VALUES(?,?,?,?,?)',b.id,ctx.now,ctx.actor.id,v.intake,v.belongings);
    const taskCount=tasksFor(ctx.db,b.id,b.arrival,b.departure);
    setStatus(ctx.db,b,'IN_HOUSE');
    ctx.db.run("UPDATE rooms SET status='OCCUPIED' WHERE id=?",b.room_id);
    return {booking:touch(ctx,b,'CHECK_IN'),stay:{bookingId:b.id,inAt:iso(ctx.now)},taskCount};
  });
  route('get','/bookings/:id/journal',[...roles],ctx=>{
    const b=scoped(ctx);
    const events=ctx.db.all("SELECT l.id,l.created_at time,l.public_note note,t.kind FROM care_logs l JOIN tasks t ON t.id=l.task_id WHERE t.booking_id=? UNION ALL SELECT id,closed_at,public_note,'INCIDENT' FROM incidents WHERE booking_id=? AND closed_at IS NOT NULL AND public_note<>'' UNION ALL SELECT id,done_at,label,'SERVICE' FROM requests WHERE booking_id=? AND status='DONE' ORDER BY time DESC,id DESC,kind",b.id,b.id,b.id);
    return list(events.map(r=>({...r,time:iso(r.time)})),ctx.q);
  });
  route('get','/bookings/:id/extension',['RECEPTION'],ctx=>extension(ctx,scoped(ctx),parse(c.date,ctx.q.departure)));
  route('post','/bookings/:id/extend',['RECEPTION'],ctx=>{
    const b=scoped(ctx,true),v=parse(z.strictObject({...version,departure:c.date,expectedExtraCost:c.money}),ctx.body),quote=extension(ctx,b,v.departure);
    ensure(quote.available,409,'SCHEDULE_CONFLICT','Phòng đã có cam kết sau ngày trả hiện tại.');
    ensure(quote.extraCost===v.expectedExtraCost,409,'PRICE_CHANGED','Chi phí gia hạn đã thay đổi.',quote);
    ctx.db.run('UPDATE bookings SET departure=? WHERE id=?',v.departure,b.id);
    tasksFor(ctx.db,b.id,b.departure,v.departure);
    return touch(ctx,b,'EXTEND',{from:b.departure,to:v.departure});
  });
  route('get','/bookings/:id/bill',['RECEPTION','CUSTOMER'],ctx=>{
    const b=scoped(ctx);
    state(['IN_HOUSE','CHECKED_OUT'].includes(b.status));
    if(b.status==='CHECKED_OUT')return {...invoice(ctx.db,b),blockers:[]};
    const bill=calculateBill(ctx.db,b,ctx.now);
    return {...bill,blockers:ctx.actor.role==='CUSTOMER'&&bill.blockers.length?[{kind:'PENDING'}]:bill.blockers,version:b.version};
  });
  route('post','/bookings/:id/check-out',['RECEPTION'],ctx=>{
    const b=scoped(ctx,true);
    state(b.status==='IN_HOUSE');
    const v=parse(z.strictObject({...version,expectedBalance:c.money,returnNote:c.text,verified:c.verified,outcome:c.outcome}),ctx.body);
    const bill=calculateBill(ctx.db,b,ctx.now);
    ensure(bill.blockers.length===0,409,'CHECKOUT_BLOCKED','Cần xử lý các việc còn mở trước khi bàn giao.',{blockers:bill.blockers});
    ensure(bill.balance===v.expectedBalance&&bill.balance>=0,409,'BALANCE_CHANGED','Số dư đã thay đổi.');
    ensure(v.outcome==='SUCCESS',422,'PAYMENT_FAILED','Thu tiền mô phỏng thất bại.');
    const id=ctx.db.insert('INSERT INTO invoices(booking_id,issued_at,total,credit,balance) VALUES(?,?,?,?,?)',b.id,ctx.now,bill.total,bill.credit,bill.balance);
    for(const line of bill.lines)ctx.db.run('INSERT INTO invoice_lines(invoice_id,request_id,label,qty,unit_price) VALUES(?,?,?,?,?)',id,line.requestId,line.label,line.qty,line.unitPrice);
    if(bill.balance>0)payment(ctx,b,'BALANCE',bill.balance);
    failCheckout();
    ctx.db.run("UPDATE tasks SET status='CANCELLED',reason='EARLY_CHECKOUT' WHERE booking_id=? AND status='OPEN' AND due_at>?",b.id,ctx.now);
    ctx.db.run('UPDATE stays SET out_at=?,out_by=?,return_note=? WHERE booking_id=?',ctx.now,ctx.actor.id,v.returnNote,b.id);
    setStatus(ctx.db,b,'CHECKED_OUT');
    ctx.db.run("UPDATE rooms SET status='CLEANING' WHERE id=?",b.room_id);
    touch(ctx,b,'CHECK_OUT',{invoiceId:id});
    return invoice(ctx.db,bookingById(ctx.db,b.id));
  });
  route('get','/bookings/:id/invoice',[...roles],ctx=>invoice(ctx.db,scoped(ctx)));
}

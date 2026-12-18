import { createHash } from 'node:crypto';
import { z } from 'zod';
import { Store, type Row } from './db';
import { date } from '../../../packages/contracts/index';

export const daySeconds = 86400;
export type Clock = () => number;
export const systemClock: Clock = () => Math.floor(Date.now()/1000);
export const localDay = (now:number) => new Date((now + 7*3600)*1000).toISOString().slice(0,10);
export const at = (date:string, hour=0) => Date.parse(date+'T00:00:00Z')/1000+(hour-7)*3600;
export const addDays = (date:string, days:number) => localDay(at(date)+days*daySeconds);
export const nightsBetween = (start:string,end:string) => (at(end)-at(start))/daySeconds;
export const iso = (seconds:number|null|undefined) => seconds == null ? null : new Date(seconds*1000).toISOString();
export const demoClock = ():Clock => { const fixed = at(localDay(systemClock()),14)+1800; return () => fixed; };
export const hash = (value:string) => createHash('sha256').update(value).digest('hex');

export class Fault extends Error {
  constructor(public status:number,public code:string,message:string,public fields:unknown={}) {super(message);}
}
export function ensure(condition:unknown,status:number,code:string,message:string,fields?:unknown): asserts condition {
  if (!condition) throw new Fault(status,code,message,fields);
}
export function parse<T>(schema:z.ZodType<T>,input:unknown):T {
  const result = schema.safeParse(input);
  if (!result.success) throw new Fault(422,'INVALID_INPUT','Thông tin chưa hợp lệ.',Object.fromEntries(result.error.issues.map(item=>[item.path.join('.') || 'input',item.message])));
  return result.data;
}
export function found(row:Row|undefined):Row {
  ensure(row,404,'NOT_FOUND','Không tìm thấy dữ liệu.');
  return row;
}
export function state(condition:unknown,message='Trạng thái đã thay đổi. Hãy tải lại.'):asserts condition {
  ensure(condition,409,'INVALID_STATE',message);
}
export function validDates(arrival:string,departure:string,now:number) {
  parse(date,arrival);
  parse(date,departure);
  const nights=nightsBetween(arrival,departure);
  ensure(nights>=1&&nights<=30&&now<at(arrival,14),422,'INVALID_INPUT','Ngày nhận phải còn trước 14 giờ và kỳ ở từ 1 đến 30 đêm.');
  return nights;
}
export function audit(db:Store,actor:number|null,action:string,entity:string,id:number,now:number,details?:unknown) {
  db.run('INSERT INTO audit(actor_id,action,entity,entity_id,created_at,details) VALUES(?,?,?,?,?,?)',actor,action,entity,id,now,details ? JSON.stringify(details):null);
}
export function sweep(db:Store,now:number,sessionNow=systemClock()) {
  return db.write(()=>{
    const due=db.all("SELECT id,status FROM bookings WHERE (status='HELD' AND hold_until<=?) OR (status IN ('PENDING','CONFIRMED') AND (arrival<? OR (arrival=? AND ?>=20)))",now,localDay(now),localDay(now),new Date((now+7*3600)*1000).getUTCHours());
    for(const item of due) {
      const status=item.status==='CONFIRMED'?'NO_SHOW':'EXPIRED';
      db.run('UPDATE bookings SET status=?,version=version+1 WHERE id=?',status,item.id);
      audit(db,null,status,'booking',item.id,now);
    }
    db.run('DELETE FROM sessions WHERE expires_at<=?',sessionNow);
  });
}
export function tasksFor(db:Store,id:number,from:string,to:string) {
  const nights=nightsBetween(from,to);
  for(let i=0;i<nights;i++) {
    const day=addDays(from,i);
    db.run("INSERT INTO tasks(booking_id,due_at,kind) VALUES(?,?,'FEED'),(?,?,'CHECK')",id,at(day,16),id,at(addDays(day,1),8));
  }
  return nights*2;
}

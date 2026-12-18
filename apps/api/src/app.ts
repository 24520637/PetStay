import express, {type Request,type Response,type NextFunction} from 'express';
import { randomBytes,randomUUID,timingSafeEqual } from 'node:crypto';
import argon2 from 'argon2';
import {z} from 'zod';
import * as c from '../../../packages/contracts/index';
import {Store, type Row} from './db';
import {Fault,ensure,parse,found,state,audit,sweep,hash,iso,at,systemClock,type Clock} from './domain';
import {bookingRoutes} from './booking';
import {operationsRoutes} from './operations';

export type Actor = c.User & {phone:string;email:string};
export interface Context {db:Store; req:Request; actor:Actor; now:number; body:Record<string,any>; id:number; q:Request['query']}
type Handler=(ctx:Context)=>unknown;
type Access=c.Role[]|'any'|'public';
export type Route=(method:'get'|'post'|'patch',path:string,access:Access,handler:Handler,created?:boolean)=>void;
const token=()=>randomBytes(32).toString('hex');
const userDto=(row:Row)=>({id:row.id,name:row.name,role:row.role});
const canonical=(data:unknown):unknown=>Array.isArray(data)?data.map(canonical):data!==null&&typeof data==='object'?Object.fromEntries(Object.entries(data).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)])):data;
export const passwordHash=(password:string)=>argon2.hash(password,{type:argon2.argon2id});
export const direct=(data:unknown,meta?:unknown)=>({wrapped:true,data,meta});
export function list(rows:unknown[],q:Request['query']) {
  const page=parse(z.coerce.number().int().min(1).max(100000),q.page??1);
  const limit=parse(z.coerce.number().int().min(1).max(100),q.limit??20);
  return direct(rows.slice((page-1)*limit,page*limit),{page,limit,total:rows.length});
}
export function range(from:unknown,to:unknown) {
  const start=at(parse(c.date,from)),end=at(parse(c.date,to));
  ensure(start<end,422,'INVALID_INPUT','Khoảng ngày chưa hợp lệ.');
  return [start,end] as const;
}
function cookie(req:Request,name:string) {
  return req.headers.cookie?.split(';').map(part=>part.trim()).find(part=>part.startsWith(name+'='))?.slice(name.length+1)??'';
}
const keys=z.uuid();
const versions=z.object({expectedVersion:c.id});
export function matchVersion(body:Context['body'],b:Row) {
  ensure(parse(versions,body).expectedVersion===b.version,409,'STALE_VERSION','Dữ liệu đã thay đổi. Hãy tải lại.');
}
export function createApp(db:Store,{clock=systemClock,origin='http://127.0.0.1:5173',authClock=systemClock,demo=false,failCheckout=()=>{}}:{clock?:Clock;authClock?:Clock;origin?:string;demo?:boolean;failCheckout?:()=>void}={}) {
  const app=express(),api=express.Router();
  app.disable('x-powered-by');
  app.use('/api/v1',express.json({limit:'32kb'}),api);
  const attempts=new Map<string,{count:number;until:number}>();
  const flags={httpOnly:true,sameSite:'lax' as const,path:'/',secure:origin.split(',').every(value=>value.startsWith('https:'))};
  const now=()=>clock();
  const envelope=(res:Response,data:unknown,status=200,meta?:unknown)=>res.status(status).json({data,serverNow:iso(now()),demo,meta});
  const csrf=(req:Request)=>{
    const supplied=req.get('X-CSRF-Token')??'',saved=cookie(req,'ps_csrf');
    ensure(!req.get('Origin')||origin.split(',').map(value=>value.trim()).includes(req.get('Origin')!),403,'CSRF','Nguồn yêu cầu không hợp lệ.');
    ensure(/^[0-9a-f]{64}$/.test(supplied)&&saved.length===64&&timingSafeEqual(Buffer.from(saved),Buffer.from(supplied)),403,'CSRF','Vui lòng tải lại trang rồi thử lại.');
  };
  const anonymous=(req:Request,res:Response)=> {
    let value=cookie(req,'ps_csrf');
    if(!/^[0-9a-f]{64}$/.test(value)) {
      value=token();
      res.cookie('ps_csrf',value,flags);
    }
    return value;
  };
  function session(req:Request) {
    const value=cookie(req,'ps_session');
    return value?db.one('SELECT u.id,u.name,u.role,u.email,u.phone FROM sessions s JOIN users u ON u.id=s.user_id WHERE token_hash=? AND expires_at>? AND u.active=1',hash(value),authClock()) as Actor|undefined:undefined;
  }
  api.get('/auth/csrf',(req,res)=>envelope(res,{csrfToken:anonymous(req,res)}));
  api.post('/auth/register',async(req,res)=>{
    csrf(req);
    const input=parse(c.account,{...req.body,email:typeof req.body?.email==='string'?req.body.email.trim():req.body?.email});
    const password=await passwordHash(input.password);
    const user=db.write(()=>{
      ensure(!db.one('SELECT id FROM users WHERE email=?',input.email),409,'EMAIL_USED','Email đã được sử dụng.');
      const id=db.insert("INSERT INTO users(name,email,phone,password_hash,role) VALUES(?,?,?,?,'CUSTOMER')",input.name,input.email,input.phone,password);
      audit(db,id,'REGISTER','user',id,now());
      return {id,name:input.name,role:'CUSTOMER'};
    });
    envelope(res,user,201);
  });
  api.post('/auth/login',async(req,res)=>{
    csrf(req);
    const input=parse(c.credentials,req.body);
    const ip=req.ip??'local';
    const stamp=Date.now();
    for(const [key,entry] of attempts) if(entry.until<=stamp) attempts.delete(key);
    const entry=attempts.get(ip)??{count:0,until:stamp+60_000};
    ensure(entry.count<20,429,'LOGIN_LIMIT','Quá nhiều lần thử. Vui lòng đợi một phút.');
    entry.count++;
    attempts.set(ip,entry);
    const user=db.one('SELECT * FROM users WHERE email=?',input.email);
    const checkedHash=user?.password_hash??await decoy;
    const matches=await argon2.verify(checkedHash,input.password);
    ensure(user?.active&&matches,401,'LOGIN_FAILED','Email hoặc mật khẩu không đúng.');
    const raw=token(), anti=token(), current=cookie(req,'ps_session');
    db.write(()=>{
      ensure(db.one('SELECT id FROM users WHERE id=? AND active=1',user.id),401,'LOGIN_FAILED','Email hoặc mật khẩu không đúng.');
      if(current)db.run('DELETE FROM sessions WHERE token_hash=?',hash(current));
      db.run('INSERT INTO sessions VALUES(?,?,?)',hash(raw),user.id,authClock()+8*3600);
      audit(db,user.id,'LOGIN','user',user.id,now());
    });
    res.cookie('ps_session',raw,{...flags,maxAge:8*3600*1000});
    res.cookie('ps_csrf',anti,flags);
    envelope(res,{user:userDto(user),csrfToken:anti});
  });
  const decoy=passwordHash(token());
  api.get('/auth/me',(req,res)=>{const actor=session(req);ensure(actor,401,'UNAUTHENTICATED','Vui lòng đăng nhập.');envelope(res,userDto(actor));});
  api.post('/auth/logout',(req,res)=>{
    csrf(req);
    const actor=session(req);
    ensure(actor,401,'UNAUTHENTICATED','Vui lòng đăng nhập.');
    db.write(()=>{db.run('DELETE FROM sessions WHERE token_hash=?',hash(cookie(req,'ps_session')));audit(db,actor.id,'LOGOUT','user',actor.id,now());});
    res.clearCookie('ps_session',flags).status(204).end();
  });
  const route:Route=(method,path,access,handler,created=false)=>{
    api[method](path,async(req,res)=>{
      const actor=session(req);
      if(access!=='public') {
        ensure(actor,401,'UNAUTHENTICATED','Vui lòng đăng nhập.');
        ensure(access==='any'||access.includes(actor.role),403,'FORBIDDEN','Bạn không có quyền thực hiện thao tác này.');
      }
      const base={db,req,actor:actor!,now:now(),body:req.body??{},id:req.params.id?parse(c.id,Number(req.params.id)):0,q:req.query};
      if(method==='get') {
        if(['/availability','/bookings','/bookings/:id','/bookings/:id/rooms','/bookings/:id/cancellation','/bookings/:id/extension','/reports'].includes(path)) sweep(db,now(),authClock());
        const result=await handler({...base,now:now()}) as any;
        return result?.wrapped?envelope(res,result.data,200,result.meta):envelope(res,result);
      }
      csrf(req);
      const key=parse(keys,req.get('Idempotency-Key'));
      const fingerprint=hash(JSON.stringify([method,req.path,canonical(base.body)]));
      let prepared=base.body;
      if(path==='/users'&&method==='post') {
        const input=parse(c.account.extend({role:z.enum(c.staffRoles)}),base.body);
        prepared={...input,password:await passwordHash(input.password)};
      }
      sweep(db,now(),authClock());
      const value=db.write(()=>{
        const replay=db.one('SELECT fingerprint,response FROM replay WHERE actor_id=? AND key=?',actor!.id,key);
        if(replay) {
          ensure(replay.fingerprint===fingerprint,409,'IDEMPOTENCY_CONFLICT','Mã gửi lại đã được dùng cho nội dung khác.');
          return JSON.parse(replay.response);
        }
        ensure(session(req),401,'UNAUTHENTICATED','Vui lòng đăng nhập.');
        const response=handler({...base,now:now(),body:prepared});
        db.run('INSERT INTO replay VALUES(?,?,?,?)',actor!.id,key,fingerprint,JSON.stringify(response));
        return response;
      });
      envelope(res,value,created?201:200);
    });
  };
  route('get','/pets',['CUSTOMER'],({db,actor,q})=>list(db.all("SELECT p.id,p.name,p.species,p.grams,p.feeding,p.notes,p.emergency_phone emergencyPhone,p.active,(SELECT code FROM bookings b WHERE b.pet_id=p.id AND b.status IN ('PENDING','HELD','CONFIRMED','IN_HOUSE') ORDER BY b.id LIMIT 1) lockedBy FROM pets p WHERE owner_id=? ORDER BY p.id",actor.id),q));
  for(const method of ['post','patch'] as const) route(method,method==='post'?'/pets':'/pets/:id',['CUSTOMER'],({db,id,actor,body,now})=>{
    const p=parse(c.pet,body);
    if(id) {
      found(db.one('SELECT id FROM pets WHERE id=? AND owner_id=?',id,actor.id));
      const active=db.one("SELECT code FROM bookings WHERE pet_id=? AND status IN ('PENDING','HELD','CONFIRMED','IN_HOUSE')",id);
      ensure(!active,409,'PET_LOCKED','Hồ sơ đang được dùng trong đơn.',{bookingCode:active?.code});
      db.run('UPDATE pets SET name=?,species=?,grams=?,feeding=?,notes=?,emergency_phone=?,active=coalesce(?,active) WHERE id=?',p.name,p.species,p.grams,p.feeding,p.notes,p.emergencyPhone,p.active==null?null:Number(p.active),id);
    } else {
      id=db.insert('INSERT INTO pets(owner_id,name,species,grams,feeding,notes,emergency_phone,active) VALUES(?,?,?,?,?,?,?,?)',actor.id,p.name,p.species,p.grams,p.feeding,p.notes,p.emergencyPhone,Number(p.active??true));
    }
    audit(db,actor.id,'SAVE_PET','pet',id,now);
    return {id,...p};
  },method==='post');
  route('get','/catalog','public',({db})=>({roomTypes:db.all('SELECT t.id,t.name,t.species,t.max_grams maxGrams,t.rate,(SELECT count(*) FROM rooms r WHERE r.type_id=t.id AND r.active=1 AND r.status<>\'MAINTENANCE\') roomCount FROM room_types t WHERE t.active=1 ORDER BY t.id'),zones:db.all("SELECT z.id,z.code,z.name,z.species,count(r.id) roomCount FROM zones z JOIN rooms r ON r.zone_id=z.id JOIN room_types t ON t.id=r.type_id WHERE r.active=1 AND r.status<>'MAINTENANCE' AND t.active=1 GROUP BY z.id ORDER BY z.id"),services:db.all('SELECT id,name,price FROM services WHERE active=1 ORDER BY id')}));
  bookingRoutes(route,failCheckout);
  operationsRoutes(route);
  api.use((_req,_res,next)=>next(new Fault(404,'NOT_FOUND','Không tìm thấy đường dẫn.')));
  app.use('/api',(_req,_res,next)=>next(new Fault(404,'NOT_FOUND','Không tìm thấy đường dẫn.')));
  app.use((error:unknown,_req:Request,res:Response,next:NextFunction)=>{
    if(res.headersSent)return next(error);
    let fault=error instanceof Fault?error:null;
    const message=error instanceof Error?error.message:'';
    if(!fault&&message.includes('SCHEDULE_CONFLICT'))fault=new Fault(409,'SCHEDULE_CONFLICT','Phòng hoặc bé vừa có lịch trùng.');
    if(!fault&&/unique constraint/i.test(message))fault=new Fault(409,'DUPLICATE','Dữ liệu đã tồn tại.');
    if(!fault&&/database is locked/i.test(message))fault=new Fault(503,'DB_BUSY','Cơ sở dữ liệu đang bận. Vui lòng thử lại.');
    if(!fault&&error instanceof SyntaxError)fault=new Fault(400,'BAD_JSON','JSON chưa hợp lệ.');
    if(!fault){console.error(error);fault=new Fault(500,'INTERNAL','Thao tác chưa hoàn tất.');}
    res.status(fault.status).json({error:{code:fault.code,message:fault.message,fields:fault.fields},requestId:randomUUID()});
  });
  return app;
}

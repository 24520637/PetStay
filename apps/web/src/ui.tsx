import {createContext,useContext,useEffect,useRef,useState,type ReactNode,type FormEvent} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {Link} from 'react-router-dom';
import type {User} from '../../../packages/contracts/index';

export type Data=Record<string,any>;
type Lang='vi'|'en';
export const Locale=createContext<{lang:Lang;setLang:(lang:Lang)=>void}>({lang:'vi',setLang:()=>{}});
const states:Record<string,[string,string]>={
 PENDING:['Chờ duyệt','Pending review'],HELD:['Chờ cọc','Deposit due'],CONFIRMED:['Đã xác nhận','Confirmed'],
 IN_HOUSE:['Bé đang ở','Checked in'],CHECKED_OUT:['Đã trả bé','Checked out'],EXPIRED:['Hết hạn','Expired'],
 NO_SHOW:['Không đến','No-show'],CANCELLED:['Đã hủy','Cancelled'],REJECTED:['Đã từ chối','Declined'],
 READY:['Sẵn sàng','Ready'],OCCUPIED:['Đang có bé','Occupied'],CLEANING:['Chờ vệ sinh','Needs cleaning'],MAINTENANCE:['Bảo trì','Maintenance'],
 OPEN:['Chưa xong','Open'],DONE:['Đã xong','Done'],REQUESTED:['Đã yêu cầu','Requested'],ASSIGNED:['Đã giao','Assigned'],
 FEED:['Cho ăn','Feeding'],CHECK:['Kiểm tra','Wellness check'],INCIDENT:['Sự cố','Incident'],SERVICE:['Dịch vụ','Service'],
 NORMAL:['Thông thường','Normal'],URGENT:['Khẩn cấp','Urgent'],DOG:['Chó','Dog'],CAT:['Mèo','Cat'],
 DEPOSIT:['Cọc','Deposit'],BALANCE:['Thu tại quầy','Final payment'],REFUND:['Hoàn cọc','Refund'],
 CUSTOMER:['Khách hàng','Customer'],RECEPTION:['Lễ tân','Reception'],CARE:['Chăm sóc','Care'],MANAGER:['Quản lý','Manager'],ADMIN:['Quản trị','Administrator'],
 ACTIVE:['Đang hoạt động','Active'],INACTIVE:['Đã tắt','Inactive'],TASK:['Việc chăm sóc','Care task'],
 REGISTER:['Đăng ký','Register'],LOGIN:['Đăng nhập','Sign in'],LOGOUT:['Đăng xuất','Sign out'],SAVE_PET:['Lưu hồ sơ bé','Save pet'],
 SUBMIT:['Gửi yêu cầu','Submit booking'],APPROVE:['Duyệt','Approve'],REJECT:['Từ chối','Decline'],CANCEL:['Hủy','Cancel'],
 CHECK_IN:['Nhận bé','Check in'],CHECK_OUT:['Trả bé','Check out'],ASSIGN_TASK:['Giao việc','Assign task'],
 COMPLETE_TASK:['Hoàn tất chăm sóc','Complete care task'],REQUEST_SERVICE:['Yêu cầu dịch vụ','Request service'],
 ASSIGN_SERVICE:['Giao dịch vụ','Assign service'],COMPLETE_SERVICE:['Hoàn tất dịch vụ','Complete service'],REJECT_SERVICE:['Từ chối dịch vụ','Decline service'],CANCEL_SERVICE:['Hủy dịch vụ','Cancel service'],
 REPORT_INCIDENT:['Báo sự cố','Report incident'],RESOLVE_INCIDENT:['Đóng sự cố','Resolve incident'],EXTEND:['Gia hạn','Extend'],
 CLEANED:['Đã vệ sinh','Mark clean'],CREATE_USER:['Tạo tài khoản','Create account'],ENABLE_USER:['Mở tài khoản','Enable account'],DISABLE_USER:['Khóa tài khoản','Disable account'],
 SAVE_ROOM_TYPES:['Lưu loại phòng','Save room type'],SAVE_ROOMS:['Lưu phòng','Save room'],SAVE_ZONES:['Lưu khu lưu trú','Save accommodation area'],SAVE_SERVICES:['Lưu dịch vụ','Save service']
};
const labels:Record<string,string>={'Ổ Mây':'Cloud Nook','Nhà Nắng':'Sunroom','Gác Mèo':'Cat Loft','Tắm thơm':'Fresh bath','Tỉa lông':'Coat trim','Chơi riêng':'Private play','Khu Mây':'Cloud Area','Khu Vườn':'Garden Area','Khu Nắng':'Sun Area','Khu Hiên':'Porch Area','Khu Trăng':'Moon Area','Khu Sao':'Star Area'};
const errors:Record<string,string>={
 INVALID_INPUT:'Check the information you entered.',LOGIN_FAILED:'Email or password is incorrect.',UNAUTHENTICATED:'Please sign in.',
 FORBIDDEN:'You do not have permission to do this.',NOT_FOUND:'We could not find this record.',CSRF:'Refresh the page and try again.',
 STALE_VERSION:'This record has changed. Refresh and try again.',PRICE_CHANGED:'The price has changed. Review the new quote.',
 SCHEDULE_CONFLICT:'That room or pet now has a conflicting booking.',HOLD_EXPIRED:'The deposit window has expired.',INVALID_STATE:'The current status or time prevents this action.',
 CHECKOUT_BLOCKED:'Resolve the open items before checkout.',PAYMENT_FAILED:'The simulated payment failed.',DB_BUSY:'The database is busy. Try again.',
 DUPLICATE:'This request already exists.',PET_LOCKED:'The pet profile is locked by an open booking.',LOGIN_LIMIT:'Too many attempts. Try again in a minute.',
 EMAIL_USED:'This email is already in use.',IDEMPOTENCY_CONFLICT:'This retry key was used with different information.',
 REFUND_CHANGED:'The refund changed. Review it again.',BALANCE_CHANGED:'The balance changed. Review it again.',
 ZONE_SPECIES_MISMATCH:'The room type and area must serve the same species.',ROOM_COMMITTED:'This room has a booking commitment.',INVENTORY_LOCKED:'A related booking prevents this change.'
};
export function useWords() {
  const {lang}=useContext(Locale);
  const t=(vi:string,en:string)=>lang==='vi'?vi:en;
  const region=t('vi-VN','en-GB');
  return {lang,t,label:(value:string)=>lang==='en'?labels[value]??value:value,enumText:(value:string)=>states[value]?.[lang==='vi'?0:1]??value,
    amount:(n:number)=>new Intl.NumberFormat(region,{style:'currency',currency:'VND',maximumFractionDigits:0}).format(n),
    date:(d:string)=>new Intl.DateTimeFormat(region,{dateStyle:'medium',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(d)),
    time:(d:string)=>new Intl.DateTimeFormat(region,{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(d))};
}
export class ApiError extends Error {
  constructor(public status:number,public code:string,message:string,public fields:Data){super(message);}
}
let csrfToken='';
export function resetCsrf(){csrfToken='';}
export async function api<T=any>(url:string,{method='GET',body,key}:{method?:string;body?:unknown;key?:string}={}) {
  const headers:Record<string,string>={};
  if(method!=='GET'){
    if(!csrfToken)csrfToken=(await api('/auth/csrf')).data.csrfToken;
    headers['Content-Type']='application/json';headers['X-CSRF-Token']=csrfToken;
    headers['Idempotency-Key']=key??crypto.randomUUID();
  }
  const response=await fetch('/api/v1'+url,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  if(response.status===204){resetCsrf();return {data:null as T,serverNow:'',demo:false};}
  const json=await response.json();
  if(!response.ok){
    if(json.error?.code==='CSRF')resetCsrf();
    throw new ApiError(response.status,json.error?.code??'INTERNAL',json.error?.message??'',json.error?.fields??{});
  }
  if(json.data?.csrfToken)csrfToken=json.data.csrfToken;
  return json as {data:T;serverNow:string;demo:boolean;meta?:{total:number;page:number;limit:number}};
}
export function useGet<T=any>(url:string,enabled=true,poll=false){
  return useQuery({queryKey:[url],queryFn:()=>api<T>(url),enabled,retry:false,refetchInterval:poll?30000:false});
}
export const Session=createContext<User|null>(null);
export function useAction() {
  const cache=useQueryClient();
  const intent=useRef<{fingerprint:string;key:string}|null>(null);
  return useMutation({
    mutationFn:async ({url,body,method='POST'}:{url:string;body?:Data;method?:string})=>{
      const fingerprint=JSON.stringify([url,method,body]);
      if(intent.current?.fingerprint!==fingerprint)intent.current={fingerprint,key:crypto.randomUUID()};
      return api(url,{body,method,key:intent.current.key});
    },
    onSuccess:()=>{intent.current=null;void cache.invalidateQueries();},
    onError:error=>{
      if(error instanceof ApiError&&error.status!==503)intent.current=null;
      if(error instanceof ApiError&&error.status===409)void cache.invalidateQueries();
    }
  });
}
export function ErrorBox({error}:{error:unknown}) {
  const {t,lang}=useWords();
  if(!error)return null;
  const e=error instanceof ApiError?error:null;
  const detail=e?.fields?.bookingCode;
  return <div className="error" role="alert">{e?(lang==='vi'?e.message:errors[e.code]??t('Thao tác chưa hoàn tất.','The operation could not be completed.')):t('Không thể kết nối. Hãy thử lại.','Could not connect. Please try again.')}{detail&&<div>{detail}</div>}{e?.code==='INVALID_INPUT'&&Object.entries(e.fields??{}).map(([key,value])=><small key={key}>{key}: {String(value)}</small>)}</div>;
}
export function Pending({query}:{query:{isPending:boolean;error:unknown}}){
  const {t}=useWords();
  if(query.isPending)return <p role="status">{t('Đang tải…','Loading…')}</p>;
  return <ErrorBox error={query.error}/>;
}
export function Empty({children}:{children?:ReactNode}){
  const {t}=useWords();
  return <div className="empty">{children??t('Chưa có dữ liệu phù hợp.','No matching records yet.')}</div>;
}
export function Heading({title,subtitle,children}:{title:string;subtitle?:string;children?:ReactNode}){
  return <div className="heading"><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{children}</div>;
}
export function Badge({value}:{value:string}){const {enumText}=useWords();return <span className={'badge state-'+value}>{enumText(value)}</span>;}
export function Field({label,children}:{label:string;children:ReactNode}){return <label className="field"><span>{label}</span>{children}</label>;}
export function Go({to,children,primary=false}:{to:string;children:ReactNode;primary?:boolean}){return <Link className={primary?'button primary':'button'} to={to}>{children}</Link>;}
export function Button({children,disabled=false,primary=true,onClick}:{children:ReactNode;disabled?:boolean;primary?:boolean;onClick?:()=>void}){
  return <button className={primary?'primary':''} disabled={disabled} type={onClick?'button':'submit'} onClick={onClick}>{children}</button>;
}
export function ErrorPage({code}:{code:403|404}){
  const {t}=useWords();
  return <><Heading title={code===403?t('Bạn không có quyền truy cập','Access denied'):t('Không tìm thấy trang','Page not found')}/><Go to="/">{t('Về trang chủ','Back to home')}</Go></>;
}
export function Modal({title,trigger,children,primary=false}:{title:string;trigger:string;children:(close:()=>void)=>ReactNode;primary?:boolean}){
  const {t}=useWords(),ref=useRef<HTMLDialogElement>(null),button=useRef<HTMLButtonElement>(null);
  const [open,setOpen]=useState(false);
  useEffect(()=>{if(open&&!ref.current?.open)ref.current?.showModal();},[open]);
  return <><button ref={button} type="button" className={primary?'primary':''} onClick={()=>setOpen(true)}>{trigger}</button>
    <dialog ref={ref} aria-label={title} onClose={()=>{setOpen(false);button.current?.focus();}}>
      {open&&<><h2>{title}</h2>{children(()=>ref.current?.close())}<button type="button" className="ghost" onClick={()=>ref.current?.close()}>{t('Quay lại','Back')}</button></>}
    </dialog></>;
}
export interface Input {key:string;label:string;kind?:string;value?:string|number|boolean;options?:{value:string|number;label:string}[];required?:boolean;min?:number;max?:number;step?:number;numeric?:boolean}
export function ActionForm({inputs=[],initial={},submit,onSubmit,disable=false,onSuccess}:{inputs?:Input[];initial?:Data;submit:string;onSubmit:(data:Data)=>{url:string;body?:Data;method?:string};disable?:boolean;onSuccess?:(data:Data)=>void}) {
  const {t}=useWords(),action=useAction();
  function send(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const data=new FormData(e.currentTarget),values={...initial};
    for(const input of inputs){
      const raw=data.get(input.key);
      values[input.key]=input.kind==='checkbox'?raw!==null:input.kind==='number'||input.numeric?Number(raw):raw;
    }
    action.mutate(onSubmit(values),{onSuccess:res=>onSuccess?.(res.data)});
  }
  return <form className="form" onSubmit={send}>
    {inputs.map(input=><Field key={input.key} label={input.label}>{input.kind==='select'?<select name={input.key} defaultValue={String(input.value??'')} required={input.required??true}><option value="" disabled>{t('Chọn…','Select…')}</option>{input.options?.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select>:input.kind==='textarea'?<textarea name={input.key} defaultValue={String(input.value??'')} required={input.required??true} maxLength={500}/>:<input name={input.key} type={input.kind??'text'} defaultValue={input.kind==='checkbox'?undefined:String(input.value??'')} defaultChecked={input.kind==='checkbox'?Boolean(input.value):undefined} required={input.required??true} min={input.min} max={input.max} step={input.step} maxLength={input.kind==='password'?128:500} minLength={input.kind==='password'?10:undefined}/>}</Field>)}
    <ErrorBox error={action.error}/>{action.isSuccess&&<p className="success" role="status">{t('Đã lưu thay đổi.','Changes saved.')}</p>}
    <div><Button disabled={disable||action.isPending}>{action.isPending?t('Đang lưu…','Saving…'):submit}</Button></div>
  </form>;
}
export const day=(offset=0)=>{
  const utc=new Date(Date.now()+7*3600000+offset*86400000);
  return utc.toISOString().slice(0,10);
};
export function queryString(params:Record<string,string|number|undefined>){
  const q=new URLSearchParams();
  for(const [key,value] of Object.entries(params))if(value!==undefined&&value!=='')q.set(key,String(value));
  return q.size?'?'+q.toString():'';
}

export function Pagination({meta,onPage}:{meta?:{page:number;limit:number;total:number};onPage:(page:number)=>void}){
  const {t}=useWords();
  if(!meta||meta.total<=meta.limit&&meta.page===1)return null;
  const last=Math.max(1,Math.ceil(meta.total/meta.limit));
  return <div className="cluster">
    <Button primary={false} disabled={meta.page<=1} onClick={()=>onPage(Math.min(last,meta.page-1))}>{t('Trang trước','Previous')}</Button>
    <span>{meta.page} / {last}</span>
    <Button primary={false} disabled={meta.page>=last} onClick={()=>onPage(meta.page+1)}>{t('Trang sau','Next')}</Button>
  </div>;
}

export function useGetAll<T>(url:string){
  return useQuery({queryKey:[url,'all'],retry:false,queryFn:async()=>{
    const items:T[]=[];
    for(let page=1;;page++){
      const res=await api<T[]>(url+'?limit=100&page='+page);
      items.push(...res.data);
      if(!res.meta||page*res.meta.limit>=res.meta.total)return items;
    }
  }});
}

import {useContext,useEffect,useState,type FormEvent} from 'react';
import {useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {useForm} from 'react-hook-form';
import {ActionForm,Badge,Button,Empty,ErrorBox,Field,Go,Heading,Modal,Pending,Session,day,queryString,useAction,useGet,useWords,type Data,type Input} from './ui';

export function Mascot(){return <div className="art" aria-hidden="true"><b className="star">✦</b><b className="heart">♥</b>{['dog','cat'].map(kind=><div className={kind} key={kind}><i className="ear"/><i className="ear r"/><i className="eye"/><i className="nose"/><i className="tongue"/><i className="cheek"/></div>)}</div>;}
export function Home(){
  const {t,label,amount,enumText}=useWords(),user=useContext(Session),catalog=useGet('/catalog');
  return <>
    <div className="hero"><div className="hero-copy"><h1>{t('Một kỳ nghỉ cho bé','A little holiday for your pet')}</h1><p>{t('Chỗ ở ấm áp cho chó mèo. Mỗi ngày có nhật ký để bạn an tâm khi xa bé.','A cozy stay for cats and dogs, with daily updates while you are apart.')}</p><Go primary to={user?.role==='CUSTOMER'?'/book':'/login?next=/book'}>{t('Tìm phòng cho bé','Find a room')}</Go></div><Mascot/></div>
    <Pending query={catalog}/>
    <section id="rooms"><Heading title={t('Chọn chỗ ở','Find their favorite spot')}/>
      <div className="tile-grid">{catalog.data?.data.roomTypes.map((room:Data,index:number)=><article className="card room-tile" key={room.id}><span className={'room-icon tone-'+index} aria-hidden="true">{['☁','☀','☾'][index%3]}</span><h2>{label(room.name)}</h2><p>{enumText(room.species)} · {t('Tối đa','Up to')} {room.maxGrams/1000} kg</p><small>{room.roomCount} {t('phòng mở bán','rooms open for booking')}</small><strong>{amount(room.rate)} <span className="muted">{t('/ đêm','/ night')}</span></strong></article>)}</div>
      {catalog.data?.data.roomTypes.length===0&&<Empty>{t('Hãy liên hệ lễ tân để được hỗ trợ.','Contact reception for availability.')}</Empty>}
    </section>
    {catalog.data?.data.zones?.length>0&&<section id="zones">
      <Heading title={t('Các khu lưu trú','Accommodation areas')}/>
      <div className="tile-grid">{catalog.data?.data.zones.map((zone:Data)=><article className="card room-tile" key={zone.id}>
        <h2>{label(zone.name)}</h2><p>{enumText(zone.species)} · {zone.roomCount} {t('phòng mở bán','rooms open for booking')}</p>
      </article>)}</div>
    </section>}
    <div className="split" id="policy"><section className="card"><h2>{t('Kỳ nghỉ diễn ra thế nào?','How it works')}</h2><ol><li>{t('Chọn bé và gửi yêu cầu đặt phòng.','Choose your pet and send a booking request.')}</li><li>{t('Sau khi được duyệt, cọc 30% trong thời gian giữ phòng.','Once approved, pay a 30% deposit before the hold expires.')}</li><li>{t('Nhận phòng từ 14:00 đến trước 20:00. Trả bé trước hoặc đúng 11:00.','Check in from 14:00 to before 20:00. Pick up your pet by 11:00.')}</li></ol><p>{t('Hủy trước giờ nhận ít nhất 24 giờ được hoàn đủ cọc.','Cancel at least 24 hours before check-in for a full deposit refund.')}</p></section>
    <section className="card"><h2>{t('Dịch vụ thêm','Extra services')}</h2>{catalog.data?.data.services.map((s:Data)=><div className="money-row" key={s.id}><span>{label(s.name)}</span><b>{amount(s.price)}</b></div>)}</section></div>
  </>;
}
export function Login({register=false}:{register?:boolean}){
  const {t}=useWords(),action=useAction(),navigate=useNavigate(),[search]=useSearchParams(),[show,setShow]=useState(false);
  const {register:bind,handleSubmit,setValue}=useForm<{name:string;phone:string;email:string;password:string}>();
  const next=search.get('next')==='/book'?'/book':null;
  const destinations:Record<string,string>={CUSTOMER:'/me/bookings',RECEPTION:'/desk',CARE:'/care',MANAGER:'/manage/schedule',ADMIN:'/admin/users'};
  return <section className="card auth"><Heading title={register?t('Tạo tài khoản','Create an account'):t('Đăng nhập','Sign in')}/>
    <form className="form" onSubmit={handleSubmit(values=>action.mutate({url:register?'/auth/register':'/auth/login',body:register?values:{email:values.email,password:values.password}},{onError:()=>setValue('password',''),onSuccess:res=>{navigate(register?'/login'+(next?'?next=/book':''):((res.data.user.role==='CUSTOMER'&&next)||destinations[res.data.user.role]),{replace:true,state:register?{registered:true}:null});}}))}>
      {register&&<><Field label={t('Họ tên','Full name')}><input autoComplete="name" required {...bind('name')}/></Field><Field label={t('Điện thoại','Phone')}><input autoComplete="tel" type="tel" required {...bind('phone')}/></Field></>}
      <Field label="Email"><input type="email" autoComplete="username" required {...bind('email')}/></Field>
      <Field label={t('Mật khẩu','Password')}><input type={show?'text':'password'} autoComplete={register?'new-password':'current-password'} minLength={register?10:undefined} maxLength={128} required {...bind('password')}/></Field>
      <label className="check"><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/>{t('Hiện mật khẩu','Show password')}</label>
      <ErrorBox error={action.error}/>
      <Button disabled={action.isPending}>{register?t('Đăng ký','Register'):t('Đăng nhập','Sign in')}</Button>
      <Go to={(register?'/login':'/register')+(next?'?next=/book':'')}>{register?t('Đã có tài khoản','I have an account'):t('Tạo tài khoản','Create an account')}</Go>
    </form>
  </section>;
}
export function Pets(){
  const {t,enumText}=useWords(),pets=useGet<Data[]>('/pets?limit=100');
  return <><Heading title={t('Bé của mình','My pets')}><Go primary to="/me/pets/new">{t('Thêm bé','Add pet')}</Go></Heading><Pending query={pets}/>
   {pets.data?.data.length===0&&<Empty>{t('Thêm bé đầu tiên để bắt đầu đặt phòng.','Add your first pet to start booking.')}</Empty>}
   <div className="tile-grid">{pets.data?.data.map(p=><article key={p.id} className="card">
     <div className="cluster"><span className="pet-mark" aria-hidden="true">{p.species==='CAT'?'☾':'✿'}</span><div><h2>{p.name}</h2><p>{enumText(p.species)} · {p.grams/1000} kg</p></div></div>
     {p.lockedBy&&<p className="muted">{t('Hồ sơ đang dùng trong đơn','Profile is in use by')} {p.lockedBy}</p>}
     <div className="cluster"><Go to={'/me/pets/'+p.id+'/edit'}>{t('Xem / sửa','View / edit')}</Go>{Boolean(p.active)&&<Go primary to={'/book?pet='+p.id}>{t('Đặt phòng','Book a stay')}</Go>}</div>
   </article>)}</div></>;
}
export function PetEditor(){
  const {t,enumText}=useWords(),{id}=useParams(),navigate=useNavigate(),pets=useGet<Data[]>('/pets?limit=100',Boolean(id));
  const p=pets.data?.data.find(row=>row.id===Number(id));
  if(id&&!p&&pets.isPending)return <Pending query={pets}/>;
  if(id&&!p)return <Empty>{t('Không tìm thấy hồ sơ.','Pet profile could not be found.')}</Empty>;
  const inputs:Input[]=[
    {key:'name',label:t('Tên bé','Pet name'),value:p?.name},
    {key:'species',label:t('Loài','Species'),kind:'select',value:p?.species,options:['DOG','CAT'].map(value=>({value,label:enumText(value)}))},
    {key:'kg',label:t('Cân nặng (kg)','Weight (kg)'),kind:'number',value:p?p.grams/1000:undefined,min:0.001,max:150,step:0.001},
    {key:'feeding',label:t('Khẩu phần và hướng dẫn ăn','Portions and feeding instructions'),kind:'textarea',value:p?.feeding},
    {key:'notes',label:t('Lưu ý chăm sóc','Care notes'),kind:'textarea',value:p?.notes,required:false},
    {key:'emergencyPhone',label:t('Số liên hệ khẩn cấp','Emergency phone'),kind:'tel',value:p?.emergencyPhone},
    ...(p?[{key:'active',label:t('Hồ sơ đang hoạt động','Active profile'),kind:'checkbox',value:Boolean(p.active),required:false}]:[])
  ];
  return <section className="card narrow"><Heading title={p?t('Hồ sơ của '+p.name,p.name+'’s profile'):t('Thêm bé','Add a pet')}/>
    {p?.lockedBy&&<p className="warning">{t('Hồ sơ đang dùng trong đơn','Profile is locked by booking')} <a href={'/me/bookings?code='+p.lockedBy}>{p.lockedBy}</a></p>}
    <ActionForm inputs={inputs} submit={t('Lưu hồ sơ','Save profile')} disable={Boolean(p?.lockedBy)} onSubmit={({kg,...body})=>({url:id?'/pets/'+id:'/pets',method:id?'PATCH':'POST',body:{...body,grams:Math.round(kg*1000)}})} onSuccess={()=>navigate('/me/pets')}/>
  </section>;
}
export function Book(){
  const {t,label,amount,enumText}=useWords(),[params]=useSearchParams(),navigate=useNavigate();
  const pets=useGet<Data[]>('/pets?limit=100'),[petId,setPet]=useState(params.get('pet')??''),[arrival,setArrival]=useState(day(1)),[departure,setDeparture]=useState(day(4)),[chosen,setChosen]=useState(0);
  const query=useGet<Data[]>('/availability'+queryString({petId,arrival,departure}),Boolean(petId&&arrival&&departure));
  const p=pets.data?.data.find(pet=>pet.id===Number(petId)), quote=query.data?.data.find(r=>r.typeId===chosen);
  const action=useAction();
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(!quote)return;
    action.mutate({url:'/bookings',body:{petId:Number(petId),arrival,departure,typeId:quote.typeId,expectedRate:quote.rate,acceptedPolicy:true}},{onSuccess:value=>navigate('/me/bookings/'+value.data.id)});
  }
  return <>
    <div className="hero"><div className="hero-copy"><h1>{p?t(p.name+' đi nghỉ nhé!',p.name+' is going on holiday!'):t('Tìm phòng cho bé','Book a holiday for your pet')}</h1><p>{t('Chọn một góc thật êm cho bé. Mỗi ngày đều có nhật ký gửi về.','Pick a cozy room for your pet and enjoy daily updates.')}</p></div><Mascot/></div>
    <Pending query={pets}/>
    {pets.data?.data.every(pet=>!pet.active)&&<div className="cluster"><Empty>{t('Bạn cần một hồ sơ bé đang hoạt động.','You need an active pet profile.')}</Empty><Go to="/me/pets/new">{t('Thêm bé','Add pet')}</Go></div>}
    <form className="split" onSubmit={submit}>
     <section className="card">
      <h2>{t('Ai sẽ đến chơi?','Who is coming to stay?')}</h2>
      <div className="form-row">
       <Field label={t('Bé của mình','My pet')}><select value={petId} onChange={e=>{setPet(e.target.value);setChosen(0);}} required><option value="">{t('Chọn bé','Select pet')}</option>{pets.data?.data.filter(pet=>pet.active).map(pet=><option key={pet.id} value={pet.id}>{pet.name} · {enumText(pet.species)} · {pet.grams/1000} kg</option>)}</select></Field>
       <Field label={t('Ngày nhận','Arrival')}><input type="date" value={arrival} onChange={e=>{setArrival(e.target.value);setChosen(0);}} required/></Field>
       <Field label={t('Ngày trả','Departure')}><input type="date" value={departure} onChange={e=>{setDeparture(e.target.value);setChosen(0);}} required/></Field>
      </div>
      <hr/><fieldset className="room-list"><legend>{t('Chọn chỗ ở','Choose a room type')}</legend>
       {Boolean(petId&&arrival&&departure)&&<Pending query={query}/>}
       {query.data?.data.length===0&&<Empty>{t('Hết phòng phù hợp. Hãy thử ngày khác.','No suitable rooms. Try different dates.')}</Empty>}
       {query.data?.data.map((q,index)=><label key={q.typeId} className={'room-choice '+(chosen===q.typeId?'selected':'')}><input type="radio" name="room" value={q.typeId} checked={chosen===q.typeId} onChange={()=>{setChosen(q.typeId);action.reset();}}/><span className={'room-icon tone-'+index} aria-hidden="true">{['☁','☀','☾'][index%3]}</span><span><b>{label(q.name)}</b><small>{enumText(q.species)} · {q.maxGrams/1000} kg · {q.availableCount} {t('phòng trống','available')}</small></span><strong>{amount(q.rate)}<small>{t('mỗi đêm','per night')}</small></strong></label>)}
      </fieldset><small>{t('Nhận bé từ 14:00 đến trước 20:00. Trả bé trước hoặc đúng 11:00.','Check in from 14:00 to before 20:00. Checkout is by 11:00.')}</small>
     </section>
     <aside className="card summary"><h2>{t('Kỳ nghỉ của bé','Stay summary')}</h2>
       <div aria-live="polite">{quote?<><span className="badge">{p?.name} · {label(quote.name)} · {quote.nights} {t('đêm','nights')}</span><div className="money-row">{t('Tiền phòng','Room total')} <b>{amount(quote.total)}</b></div><hr/><div className="money-row deposit">{t('Cọc 30%','30% deposit')} <strong>{amount(quote.depositDue)}</strong></div><div className="money-row">{t('Còn lại sau cọc','Remaining after deposit')} <b>{amount(quote.total-quote.depositDue)}</b></div></>:<p>{t('Chọn loại phòng để xem giá.','Select a room type to see the price.')}</p>}</div>
       <label className="check"><input type="checkbox" required/>{t('Tôi đồng ý chính sách hủy và đặt cọc.','I accept the cancellation and deposit policy.')}</label>
       <p className="muted">{t('Hủy trước giờ nhận ít nhất 24 giờ để được hoàn đủ cọc. Yêu cầu gửi đi chưa giữ phòng.','Cancel at least 24 hours before check-in for a full deposit refund. A submitted request does not hold a room.')}</p>
       <ErrorBox error={action.error}/><Button disabled={!quote||action.isPending}>{t('Gửi yêu cầu đặt phòng','Send booking request')}</Button>
     </aside>
    </form>
  </>;
}
export const groups:Record<string,string[]>={upcoming:['PENDING','HELD','CONFIRMED'],current:['IN_HOUSE'],history:['CHECKED_OUT','EXPIRED','CANCELLED','NO_SHOW','REJECTED'],pending:['PENDING'],arriving:['CONFIRMED'],departing:['IN_HOUSE']};
export function BookingList({desk=false}:{desk?:boolean}){
  const {t,date,label}=useWords(),[params,setParams]=useSearchParams();
  const selected=params.get('tab')??(desk?'pending':'upcoming'), code=params.get('code')??'',page=Number(params.get('page')??1);
  const tabs=desk?{pending:t('Chờ duyệt','Pending review'),arriving:t('Đến hôm nay','Arriving today'),current:t('Đang ở','Checked in'),departing:t('Sắp trả','Departing')}:{upcoming:t('Sắp đến','Upcoming'),current:t('Đang ở','Checked in'),history:t('Lịch sử','History')};
  const rows=useGet<Data[]>('/bookings'+queryString({limit:100,page,code}),true,true);
  const local=rows.data?.serverNow?new Date(Date.parse(rows.data.serverNow)+7*3600000).toISOString().slice(0,10):day();
  const filtered=rows.data?.data.filter(b=>code||((groups[selected]??[]).includes(b.status)&&(selected!=='arriving'||b.arrival===local)&&(selected!=='departing'||b.departure<=new Date(Date.parse(local)+86400000).toISOString().slice(0,10))));
  function update(k:string,value:string){ const next=new URLSearchParams(params);if(value)next.set(k,value);else next.delete(k);if(k!=='page')next.delete('page');setParams(next); }
  return <><Heading title={desk?t('Quầy lễ tân','Reception desk'):t('Chuyến đi của bé','My bookings')}>{!desk&&<Go primary to="/book">{t('Đặt chuyến mới','Book a stay')}</Go>}</Heading>
    <div className="toolbar"><div className="tabs">{Object.entries(tabs).map(([value,label])=><button key={value} aria-pressed={value===selected} onClick={()=>update('tab',value)}>{label}</button>)}</div><Field label={t('Tra mã đơn','Find booking code')}><input type="search" value={code} onChange={e=>update('code',e.target.value)} placeholder="PS-000001"/></Field></div>
    <Pending query={rows}/>{filtered?.length===0&&<Empty/>}
    <div className="stack">{filtered?.map(b=><article className="card item" key={b.id}><div><small>{b.code}</small><h2>{b.petName} · {label(b.typeName)} {desk&&b.roomCode?' / '+b.roomCode:''}</h2><p>{date(b.arrival)} → {date(b.departure)}</p>{b.status==='PENDING'&&<small>{t('Chưa giữ phòng','Room is not held yet')}</small>}</div><div className="cluster"><Badge value={b.status}/><Go to={(desk?'/desk/':'/me/bookings/')+b.id}>{t('Chi tiết','Details')}</Go></div></article>)}</div>
    {rows.data?.meta&&rows.data.meta.total>100&&<div className="cluster"><Button primary={false} disabled={page<=1} onClick={()=>update('page',String(page-1))}>{t('Trang trước','Previous')}</Button><span>{page}</span><Button primary={false} disabled={page*100>=rows.data.meta.total} onClick={()=>update('page',String(page+1))}>{t('Trang sau','Next')}</Button></div>}
  </>;
}
function Countdown({hold,serverNow,demo}:{hold:string;serverNow:string;demo:boolean}){
  const {t}=useWords(),[seconds,setSeconds]=useState(0);
  useEffect(()=>{const start=performance.now(),duration=(Date.parse(hold)-Date.parse(serverNow))/1000;const update=()=>setSeconds(Math.max(0,Math.ceil(duration-(demo?0:(performance.now()-start)/1000))));update();if(demo)return;const timer=setInterval(update,1000);return()=>clearInterval(timer);},[hold,serverNow,demo]);
  return <p className="warning">{t('Thời gian cọc còn','Time to pay')} <strong>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong></p>;
}
function Cancel({id,version}:{id:number;version:number}){
  const {t,amount}=useWords(),preview=useGet('/bookings/'+id+'/cancellation');
  return <Modal title={t('Xác nhận hủy','Confirm cancellation')} trigger={t('Hủy đơn','Cancel booking')}>{close=><><Pending query={preview}/>{preview.data&&<><div className="money-row">{t('Hoàn cọc','Deposit refund')} <b>{amount(preview.data.data.refund)}</b></div><div className="money-row">{t('Cọc giữ lại','Deposit retained')} <b>{amount(preview.data.data.retained)}</b></div>
   <ActionForm key={preview.data.data.refund} inputs={[{key:'reason',label:t('Lý do hủy','Cancellation reason'),kind:'textarea'}]} initial={{expectedVersion:version,expectedRefund:preview.data.data.refund}} submit={t('Xác nhận hủy đơn','Cancel booking')} onSubmit={body=>({url:'/bookings/'+id+'/cancel',body})} onSuccess={close}/></>}</>}</Modal>;
}
export function BookingDetail({desk=false}:{desk?:boolean}){
  const {id}=useParams(), {t,amount,date,time,label}=useWords(),bq=useGet('/bookings/'+id,true,true);
  const b=bq.data?.data,rooms=useGet<Data[]>('/bookings/'+id+'/rooms',desk&&b?.status==='PENDING');
  const bill=useGet('/bookings/'+id+'/bill',!desk&&b?.status==='IN_HOUSE');
  const actions:string[]=b?.nextActions??[];
  if(!b)return <Pending query={bq}/>;
  return <>
    <Heading title={b.petName+' · '+b.code} subtitle={date(b.arrival)+' → '+date(b.departure)}><Badge value={b.status}/></Heading>
    <div className="split"><section className="card"><h2>{t('Thông tin kỳ ở','Stay details')}</h2><p>{label(b.typeName)} {b.roomCode?'· '+b.roomCode:''} {b.zoneName?'· '+label(b.zoneName):''} · {b.nights} {t('đêm','nights')}</p>
      {b.status==='PENDING'&&<p className="warning">{t('Chờ lễ tân duyệt · Chưa giữ phòng','Awaiting reception approval · Room not held')}</p>}
      {b.status==='CONFIRMED'&&<p>{t('Nhận bé trong ngày đến từ 14:00 đến trước 20:00.','Check in on your arrival date from 14:00 to before 20:00.')}</p>}
      {b.reason&&<p className="warning">{b.reason}</p>}
      <h3>{t('Hướng dẫn chăm sóc','Care instructions')}</h3><p>{b.pet.feeding}</p><p>{b.pet.notes}</p>{b.pet.emergencyPhone&&<p>{t('Liên hệ khẩn cấp','Emergency contact')} · {b.pet.emergencyPhone}</p>}
      {b.stay&&<p>{t('Vật dụng','Belongings')} · {b.stay.belongings}</p>}
      {b.status==='HELD'&&<><Countdown hold={b.holdUntil} serverNow={bq.data!.serverNow} demo={bq.data!.demo}/><small>{time(b.holdUntil)}</small></>}
      {desk&&b.status==='PENDING'&&<div className="stack"><hr/><h3>{t('Phòng sẵn để duyệt','Available rooms for approval')}</h3><Pending query={rooms}/>
        {rooms.data?.data.length===0&&<Empty>{t('Không còn phòng phù hợp.','No suitable rooms remain.')}</Empty>}
        <ActionForm inputs={[{key:'roomId',label:t('Gán phòng','Allocate room'),kind:'select',numeric:true,options:rooms.data?.data.map(r=>({value:r.id,label:r.code+(r.zoneName?' · '+label(r.zoneName):'')}))??[]}]} disable={!rooms.data?.data.length} initial={{expectedVersion:b.version}} submit={t('Duyệt và giữ phòng','Approve and hold room')} onSubmit={body=>({url:'/bookings/'+id+'/approve',body})}/>
        <Modal title={t('Từ chối yêu cầu','Decline request')} trigger={t('Từ chối','Decline')}>{close=><ActionForm inputs={[{key:'reason',label:t('Lý do','Reason'),kind:'textarea'}]} initial={{expectedVersion:b.version}} submit={t('Xác nhận từ chối','Confirm decline')} onSubmit={body=>({url:'/bookings/'+id+'/reject',body})} onSuccess={close}/>}</Modal>
      </div>}
      <div className="cluster actions">
        {actions.includes('cancel')&&<Cancel id={b.id} version={b.version}/>}
        {actions.includes('check-in')&&<Go primary to={'/desk/'+id+'/intake'}>{t('Nhận bé','Check in')}</Go>}
        {actions.includes('check-out')&&<Go primary to={'/desk/'+id+'/checkout'}>{t('Gia hạn / trả bé','Extend / check out')}</Go>}
        {actions.includes('journal')&&<Go primary to={'/me/bookings/'+id+'/journal'}>{t('Nhật ký và dịch vụ','Journal and services')}</Go>}
        {actions.includes('invoice')&&<Go primary to={'/invoices/'+id}>{t('Xem hóa đơn','View invoice')}</Go>}
        {!desk&&['EXPIRED','CANCELLED','REJECTED','NO_SHOW'].includes(b.status)&&<Go primary to={'/book?pet='+b.petId}>{t('Tìm phòng khác','Find another room')}</Go>}
      </div>
    </section><aside className="card summary"><h2>{t('Chi phí kỳ ở','Stay cost')}</h2><div className="money-row">{t('Tiền phòng','Room total')} <b>{amount(b.nights*b.rate)}</b></div><div className="money-row">{t('Cọc dự kiến','Deposit')} <b>{amount(b.depositDue)}</b></div>
      {b.receipts.map((r:Data)=><div key={r.id} className="money-row"><Badge value={r.kind}/> <b>{amount(r.amount)}</b></div>)}
      {bill.data&&<div className="money-row">{t('Còn phải thu dự kiến','Estimated balance')} <b>{amount(bill.data.data.balance)}</b></div>}
      {actions.includes('deposit')&&<ActionForm initial={{expectedVersion:b.version}} inputs={[{key:'outcome',label:t('Kết quả mô phỏng','Simulated outcome'),kind:'select',value:'SUCCESS',options:[{value:'SUCCESS',label:t('Thành công','Success')},{value:'FAIL',label:t('Thất bại','Fail')}]}]} submit={t('Đặt cọc mô phỏng','Pay simulated deposit')} onSubmit={body=>({url:'/bookings/'+id+'/deposit',body})}/>}
    </aside></div>
  </>;
}
export function Journal(){
  const {id}=useParams(),{t,time,label,amount}=useWords(),b=useGet('/bookings/'+id,true,true),journal=useGet<Data[]>('/bookings/'+id+'/journal?limit=100',true,true),catalog=useGet('/catalog');
  const booking=b.data?.data;
  if(!booking)return <Pending query={b}/>;
  return <><Heading title={t('Nhật ký của '+booking.petName,booking.petName+'’s journal')} subtitle={booking.code}/><div className="split"><section className="card"><h2>{t('Cập nhật kỳ ở','Stay updates')}</h2><Pending query={journal}/>
    {journal.data?.data.length===0&&<Empty>{t('Cập nhật đầu tiên sẽ hiện tại đây.','The first update will appear here.')}</Empty>}
    <div className="timeline">{journal.data?.data.map(e=><article key={e.kind+'-'+e.id}><small>{time(e.time)}</small><Badge value={e.kind}/><p>{e.kind==='SERVICE'?label(e.note):e.note}</p></article>)}</div>
  </section><aside className="card summary"><h2>{t('Dịch vụ thêm','Extra services')}</h2>
     {booking.status==='IN_HOUSE'&&catalog.data?.data.services.map((s:Data)=><div className="stack service" key={s.id}><div className="money-row"><b>{label(s.name)}</b><b>{amount(s.price)}</b></div>
       <Modal title={label(s.name)} trigger={t('Yêu cầu dịch vụ','Request service')}>{close=><><p>{t('Xác nhận một lần sử dụng.','Confirm one use.')} {amount(s.price)}</p><ActionForm initial={{serviceId:s.id,expectedPrice:s.price,expectedVersion:booking.version}} submit={t('Gửi yêu cầu','Send request')} onSubmit={body=>({url:'/bookings/'+id+'/requests',body})} onSuccess={close}/></>}</Modal></div>)}
     {booking.services.map((r:Data)=><div className="service stack" key={r.id}><div className="money-row"><b>{label(r.label)}</b><Badge value={r.status}/></div>{r.note&&<p>{r.note}</p>}{r.status==='REQUESTED'&&<Modal title={t('Rút yêu cầu','Withdraw request')} trigger={t('Rút yêu cầu','Withdraw')}>{close=><ActionForm inputs={[{key:'reason',label:t('Lý do','Reason')}]} initial={{expectedVersion:booking.version}} submit={t('Xác nhận rút','Confirm withdrawal')} onSubmit={body=>({url:'/requests/'+r.id+'/cancel',body})} onSuccess={close}/>}</Modal>}</div>)}
  </aside></div></>;
}
export function BillLines({bill}:{bill:Data}){
  const {t,amount,label}=useWords();
  return <div className="bill">
    {bill.lines.map((row:Data,i:number)=><div className="money-row" key={i}><span>{label(row.label)}<small>{row.qty} × {amount(row.unitPrice)}</small></span><b>{amount(row.amount)}</b></div>)}
    <hr/><div className="money-row">{t('Tổng cộng','Total')} <b>{amount(bill.total)}</b></div>
    <div className="money-row">{t('Đã thu trước','Paid before checkout')} <b>{amount(bill.credit)}</b></div>
    <div className="money-row deposit">{bill.issuedAt?t('Đã thu tại quầy','Collected at desk'):t('Còn phải thu','Amount due')} <strong>{amount(bill.balance)}</strong></div>
    {bill.issuedAt&&<div className="money-row">{t('Còn nợ','Outstanding')} <b>{amount(bill.outstanding)}</b></div>}
  </div>;
}
export function Invoice(){
  const {id}=useParams(),{t,time,date,amount}=useWords(),invoice=useGet('/bookings/'+id+'/invoice'),user=useContext(Session);
  const i=invoice.data?.data;
  if(!i)return <><Pending query={invoice}/>{invoice.isError&&<Go to={user?.role==='RECEPTION'?'/desk/'+id+'/checkout':'/me/bookings/'+id}>{t('Về dự tính','Back to estimate')}</Go>}</>;
  return <section className="card narrow invoice"><Heading title={t('Biên nhận PetStay','PetStay receipt')} subtitle={i.code+' · '+i.petName}/><p>{date(i.arrival)} → {date(i.departure)}</p><small>{time(i.issuedAt)}</small><BillLines bill={i}/><section><h3>{t('Giao dịch','Transactions')}</h3>{i.receipts.map((r:Data)=><div className="money-row" key={r.id}><Badge value={r.kind}/>{time(r.paidAt)}<b>{amount(r.amount)}</b></div>)}</section><div className="no-print"><Button onClick={()=>window.print()}>{t('In biên nhận','Print receipt')}</Button></div></section>;
}

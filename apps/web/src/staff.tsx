import {useState} from 'react';
import {useNavigate,useParams,useSearchParams} from 'react-router-dom';
import {BillLines} from './customer';
import {ActionForm,api,Badge,Button,Empty,ErrorBox,Field,Go,Heading,Modal,Pagination,Pending,day,queryString,useGet,useGetAll,useWords,type Data,type Input} from './ui';
import {useQueryClient} from '@tanstack/react-query';

export function Intake(){
  const {id}=useParams(),{t}=useWords(),b=useGet('/bookings/'+id),navigate=useNavigate();
  const booking=b.data?.data;
  if(!booking)return <Pending query={b}/>;
  return <section className="card narrow"><Heading title={t('Nhận bé','Check in')+' · '+booking.petName} subtitle={booking.code+' · '+booking.roomCode}/>
    {booking.owner&&<p>{t('Chủ bé','Owner')} · {booking.owner.name} · {booking.owner.phone}</p>}<p>{booking.pet.feeding}</p><p>{booking.pet.notes}</p><p>{booking.pet.emergencyPhone}</p>
    <ActionForm initial={{expectedVersion:booking.version}} inputs={[{key:'intake',label:t('Tình trạng quan sát','Observed condition'),kind:'textarea'},{key:'belongings',label:t('Vật dụng kèm theo','Belongings'),kind:'textarea'},{key:'verified',label:t('Đã đối chiếu chủ, bé và điều kiện tiếp nhận','I verified the owner, pet and intake conditions'),kind:'checkbox'}]} submit={t('Xác nhận nhận bé','Confirm check-in')} disable={booking.status!=='CONFIRMED'} onSubmit={body=>({url:'/bookings/'+id+'/check-in',body})} onSuccess={()=>navigate('/desk/'+id)}/>
    <Go to="/desk/rooms">{t('Bảng phòng','Room board')}</Go>
  </section>;
}
export function Checkout(){
  const {id}=useParams(),{t,amount,enumText}=useWords(),booking=useGet('/bookings/'+id,true,true),bill=useGet('/bookings/'+id+'/bill',true,true),navigate=useNavigate(),[departure,setDeparture]=useState('');
  const extension=useGet('/bookings/'+id+'/extension'+queryString({departure}),!!departure);
  const b=booking.data?.data,f=bill.data?.data;
  if(!b||!f)return <><Pending query={booking}/><Pending query={bill}/></>;
  if(b.status==='CHECKED_OUT')return <Go primary to={'/invoices/'+id}>{t('Mở biên nhận','Open receipt')}</Go>;
  return <><Heading title={t('Bàn giao bé','Checkout')+' · '+b.petName} subtitle={b.code+' · '+b.roomCode}/>
    <div className="split"><section className="card"><h2>{t('Kiểm tra trước khi trả','Before checkout')}</h2>
      {f.late&&<p className="warning">{f.overstay?t('Đã quá ngày trả. Báo quản lý.','The pet is past the departure date. Notify the manager.'):t('Đã quá 11 giờ ngày trả.','Checkout is past 11:00.')}</p>}
      <p><b>{t('Vật dụng','Belongings')}</b> · {b.stay?.belongings}</p>
      {f.blockers.length>0?<ul className="warning">{f.blockers.map((r:Data)=><li key={r.kind+r.id}>{enumText(r.kind)} #{r.id}</li>)}</ul>:<p className="success">{t('Đã đủ điều kiện bàn giao.','Ready for handover.')}</p>}
      <Modal title={t('Gia hạn kỳ ở','Extend stay')} trigger={t('Gia hạn','Extend')}>{close=><>
       <Field label={t('Ngày trả mới','New departure date')}><input type="date" value={departure} onChange={e=>setDeparture(e.target.value)}/></Field>
       {departure&&<Pending query={extension}/>}
       {extension.data&&<><p>{extension.data.data.extraNights} {t('đêm thêm','extra nights')} · {amount(extension.data.data.extraCost)}</p>
       {!extension.data.data.available&&<p className="warning">{t('Lịch mới bị trùng.','The new dates conflict with another booking.')}</p>}
       <ActionForm initial={{departure,expectedVersion:b.version,expectedExtraCost:extension.data.data.extraCost}} inputs={[{key:'consent',label:t('Khách đồng ý mức phí gia hạn','The customer accepted the extension cost'),kind:'checkbox'}]} submit={t('Xác nhận gia hạn','Confirm extension')} disable={!extension.data.data.available} onSubmit={({consent,...body})=>({url:'/bookings/'+id+'/extend',body})} onSuccess={()=>{setDeparture('');close();}}/></>}
      </>}</Modal>
    </section><aside className="card summary"><h2>{t('Dự tính hóa đơn','Estimated bill')}</h2><BillLines bill={f}/>
    <ActionForm initial={{expectedVersion:f.version,expectedBalance:f.balance}} inputs={[{key:'returnNote',label:t('Ghi nhận bàn giao','Handover notes'),kind:'textarea'},{key:'outcome',label:t('Kết quả thu mô phỏng','Simulated payment outcome'),kind:'select',value:'SUCCESS',options:[{value:'SUCCESS',label:t('Thành công','Success')},{value:'FAIL',label:t('Thất bại','Fail')}]},{key:'verified',label:t('Đã đối chiếu người nhận, vật dụng và số tiền','I verified the recipient, belongings and amount'),kind:'checkbox'}]} disable={f.blockers.length>0||b.status!=='IN_HOUSE'} submit={t('Chốt hóa đơn và trả bé','Issue receipt and check out')} onSubmit={body=>({url:'/bookings/'+id+'/check-out',body})} onSuccess={()=>navigate('/invoices/'+id)}/>
    </aside></div></>;
}
export function Rooms(){
  const {t,label,enumText}=useWords(),[params,setParams]=useSearchParams();
  const type=params.get('type')??'',status=params.get('status')??'',zone=params.get('zone')??'';
  const zones=useGet<Data[]>('/zones?limit=100');
  const query=useGet<Data[]>('/rooms?limit=100',true,true);
  const types=useGet<Data[]>('/room-types?limit=100');
  const rooms=query.data?.data;
  const shown=rooms?.filter(room=>(!type||String(room.typeId)===type)&&(!status||room.status===status)&&(!zone||(zone==='unassigned'?room.zoneId==null:String(room.zoneId)===zone)));
  return <>
    <Heading title={t('Bảng phòng','Room board')}/>
    <div className="toolbar">
      <Field label={t('Khu lưu trú','Accommodation area')}>
        <select value={zone} onChange={e=>setParams({zone:e.target.value,type,status})}>
          <option value="">{t('Tất cả','All')}</option>
          {zones.data?.data.map(area=><option key={area.id} value={area.id}>{label(area.name)}</option>)}
          <option value="unassigned">{t('Chưa xếp khu','Unassigned')}</option>
        </select>
      </Field>
      <Field label={t('Loại phòng','Room type')}>
        <select value={type} onChange={e=>setParams({type:e.target.value,status,zone})}>
          <option value="">{t('Tất cả','All')}</option>
          {types.data?.data.map(roomType=><option key={roomType.id} value={roomType.id}>{label(roomType.name)}</option>)}
        </select>
      </Field>
      <Field label={t('Tình trạng phòng','Room status')}>
        <select value={status} onChange={e=>setParams({type,status:e.target.value,zone})}>
          <option value="">{t('Tất cả','All')}</option>
          {['READY','OCCUPIED','CLEANING','MAINTENANCE'].map(value=><option key={value} value={value}>{enumText(value)}</option>)}
        </select>
      </Field>
    </div>
    <Pending query={query}/>
    {types.error&&<ErrorBox error={types.error}/>}{zones.error&&<ErrorBox error={zones.error}/>}
    {shown?.length===0&&<Empty/>}
    <div className="tile-grid">{shown?.map(r=><article className="card" key={r.id}>
      <div className="money-row"><h2>{r.code}</h2><Badge value={r.status}/>{!r.active&&<Badge value="INACTIVE"/>}</div>
      <p>{label(r.typeName)} · {r.zoneName?label(r.zoneName):t('Chưa xếp khu','Unassigned')}</p>
      {r.nextBooking&&<p>{t('Đơn sắp đến','Next booking')} · {r.nextBooking}</p>}
      {r.status==='CLEANING'&&<Modal title={t('Xác nhận đã vệ sinh','Confirm cleaning')} trigger={t('Đã dọn phòng','Mark cleaned')}>{close=><ActionForm submit={t('Mở phòng','Make room ready')} onSubmit={body=>({url:'/rooms/'+r.id+'/cleaned',body})} onSuccess={close}/>}</Modal>}
    </article>)}</div>
  </>;
}
function WorkCard({r,children,service=false,assigned}:{r:Data;children:React.ReactNode;service?:boolean;assigned?:string}){
  const {t,time,enumText,label}=useWords();
  return <article className="card work"><div className="item"><div><small>{r.roomCode} {r.bookingCode?'· '+r.bookingCode:''}</small><h2>{r.petName} · {service?label(r.label):enumText(r.kind)}</h2>{(r.dueAt||r.createdAt)&&<small>{time(r.dueAt??r.createdAt)}</small>}</div><div className="cluster"><Badge value={r.status}/>{r.overdue&&<span className="badge state-URGENT">{t('Quá hạn','Overdue')}</span>}</div></div>
    {r.feeding&&<p>{r.feeding}</p>}{r.notes&&<small>{r.notes}</small>}{assigned&&<p>{t('Người phụ trách','Assigned to')} · {assigned}</p>}{children}</article>;
}
function IncidentAction({r}:{r:Data}){
  const {t,enumText}=useWords();
  return <Modal trigger={t('Báo sự cố','Report incident')} title={t('Báo sự cố','Report incident')}>{close=><ActionForm initial={{expectedVersion:r.version}} inputs={[{key:'severity',label:t('Mức độ','Severity'),kind:'select',value:'NORMAL',options:['NORMAL','URGENT'].map(value=>({value,label:enumText(value)}))},{key:'detail',label:t('Điều quan sát','Observation'),kind:'textarea'}]} submit={t('Gửi báo cáo','Send report')} onSubmit={body=>({url:'/bookings/'+r.bookingId+'/incidents',body})} onSuccess={close}/>}</Modal>;
}
export function Care(){
  const {t}=useWords(),[params,setParams]=useSearchParams();
  const date=params.get('date')??'',status=params.get('status')??'';
  const taskPage=params.get('taskPage')??'1',servicePage=params.get('servicePage')??'1';
  const tasks=useGet<Data[]>('/tasks'+queryString({page:taskPage,date,status}),true,true),requests=useGet<Data[]>('/requests'+queryString({page:servicePage}),true,true);
  function turnPage(key:string,page:number){const next=new URLSearchParams(params);next.set(key,String(page));setParams(next);}
  return <><Heading title={t('Ca của tôi','My shift')} subtitle={t('Việc chăm sóc và dịch vụ được giao','Assigned care tasks and services')}/>
    <div className="toolbar"><Field label={t('Ngày','Date')}><input type="date" value={date} onChange={e=>setParams({date:e.target.value,status})}/></Field>
    <Field label={t('Tình trạng','Status')}><select value={status} onChange={e=>setParams({date,status:e.target.value})}><option value="">{t('Tất cả','All')}</option><option value="OPEN">{t('Chưa làm','Open')}</option><option value="DONE">{t('Đã xong','Done')}</option></select></Field></div>
    <div className="split"><section className="stack"><h2>{t('Việc chăm sóc','Care tasks')}</h2><Pending query={tasks}/>{tasks.data?.data.length===0&&<Empty>{t('Chưa có việc trong ca.','No tasks for this shift.')}</Empty>}
    {tasks.data?.data.map(r=><WorkCard key={r.id} r={r}><div className="cluster actions">
     {r.status==='OPEN'&&<Modal primary trigger={t('Ghi nhật ký','Write update')} title={t('Hoàn tất chăm sóc','Complete care task')}>{close=><ActionForm initial={{expectedVersion:r.version}} inputs={[{key:'result',label:t('Kết quả nội bộ','Internal result'),kind:'textarea'},{key:'publicNote',label:t('Lời nhắn gửi chủ bé','Message to the owner'),kind:'textarea'}]} submit={t('Hoàn tất và gửi','Complete and send')} onSubmit={body=>({url:'/tasks/'+r.id+'/complete',body})} onSuccess={close}/>}</Modal>}
     {r.inHouse&&['OPEN','DONE'].includes(r.status)&&<IncidentAction r={r}/>}
    </div></WorkCard>)}<Pagination meta={tasks.data?.meta} onPage={page=>turnPage('taskPage',page)}/></section><section className="stack"><h2>{t('Dịch vụ','Services')}</h2><Pending query={requests}/>{requests.data?.data.length===0&&<Empty/>}
    {requests.data?.data.map(r=><WorkCard service key={r.id} r={r}><div className="cluster actions">{r.status==='ASSIGNED'&&<Modal primary trigger={t('Hoàn tất','Complete')} title={t('Hoàn tất dịch vụ','Complete service')}>{close=><ActionForm initial={{expectedVersion:r.version}} inputs={[{key:'note',label:t('Kết quả','Result'),kind:'textarea'}]} submit={t('Lưu kết quả','Save result')} onSubmit={body=>({url:'/requests/'+r.id+'/complete',body})} onSuccess={close}/>}</Modal>}{r.inHouse&&['ASSIGNED','DONE'].includes(r.status)&&<IncidentAction r={r}/>}</div></WorkCard>)}
      <Pagination meta={requests.data?.meta} onPage={page=>turnPage('servicePage',page)}/>
    </section></div>
  </>;
}
export function Schedule(){
  const {t}=useWords(),cache=useQueryClient(),[params,setParams]=useSearchParams(),[checked,setChecked]=useState<number[]>([]),[batch,setBatch]=useState<Data[]>([]),[running,setRunning]=useState(false);
  const tab=params.get('tab')??'tasks',date=params.get('date')??'',assignee=params.get('assignee')??'',room=params.get('room')??'';
  const page=params.get('page')??'1';
  const tasks=useGet<Data[]>('/tasks'+queryString({page,date,assigneeId:assignee,room}),tab==='tasks',true);
  const extras=useGet<Data[]>('/requests'+queryString({page,date}),tab==='extras',true),staff=useGetAll<Data>('/users');
  const options=staff.data?.map(s=>({value:s.id,label:s.name}))??[];
  const assignInput:Input={key:'assigneeId',label:t('Nhân viên chăm sóc','Care team member'),kind:'select',numeric:true,options};
  function update(key:string,value:string){const next=new URLSearchParams(params);if(value)next.set(key,value);else next.delete(key);if(key!=='page')next.delete('page');setChecked([]);setParams(next);}
  async function assignBatch(assigneeId:number){
    const versions=new Map<number,number>(),results:Data[]=[];
    setRunning(true);
    for(const r of tasks.data?.data.filter(task=>checked.includes(task.id))??[]){
      try {
        const res=await api('/tasks/'+r.id+'/assign',{method:'POST',body:{assigneeId,expectedVersion:versions.get(r.bookingId)??r.version}});
        versions.set(r.bookingId,res.data.version);results.push({id:r.id});
      }catch(error){results.push({id:r.id,error});}
    }
    setBatch(results);setChecked([]);setRunning(false);void cache.invalidateQueries();
  }
  return <><Heading title={t('Điều phối chăm sóc','Care schedule')}/>
    <div className="toolbar"><div className="tabs"><button aria-pressed={tab==='tasks'} onClick={()=>update('tab','tasks')}>{t('Nhiệm vụ','Tasks')}</button><button aria-pressed={tab==='extras'} onClick={()=>update('tab','extras')}>{t('Dịch vụ','Services')}</button></div>
     <Field label={t('Ngày','Date')}><input type="date" value={date} onChange={e=>update('date',e.target.value)}/></Field>
     {tab==='tasks'&&<><Field label={t('Mã phòng','Room code')}><input value={room} onChange={e=>update('room',e.target.value.toUpperCase())}/></Field><Field label={t('Người phụ trách','Assignee')}><select value={assignee} onChange={e=>update('assignee',e.target.value)}><option value="">{t('Tất cả','All')}</option><option value="unassigned">{t('Chưa giao','Unassigned')}</option>{options.map(s=><option key={s.value} value={s.value}>{s.label}</option>)}</select></Field></>}
    </div>
    {tab==='tasks'&&<><Pending query={tasks}/>{tasks.data?.data.length===0&&<Empty/>}
      <form className="toolbar" onSubmit={e=>{e.preventDefault();void assignBatch(Number(new FormData(e.currentTarget).get('care')));}}>
       <Field label={t('Giao việc đã chọn','Assign selected tasks')}><select name="care" required defaultValue=""><option value="">{t('Chọn nhân viên','Select staff')}</option>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></Field><Button disabled={!checked.length||running}>{t('Giao theo lô','Assign selected')} ({checked.length})</Button>
      </form>
      <div aria-live="polite">{batch.map(result=><div key={result.id}>#{result.id} {result.error?<ErrorBox error={result.error}/>:t('Đã giao','Assigned')}</div>)}</div>
      <div className="stack">{tasks.data?.data.map(r=><WorkCard key={r.id} r={r} assigned={options.find(s=>s.value===r.assigneeId)?.label??t('Chưa giao','Unassigned')}><div className="cluster actions">{r.status==='OPEN'&&<>
       <label className="check"><input type="checkbox" checked={checked.includes(r.id)} onChange={e=>setChecked(previous=>e.target.checked?[...previous,r.id]:previous.filter(id=>id!==r.id))}/>{t('Chọn việc','Select task')} #{r.id}</label>
       <Modal trigger={t('Giao hoặc đổi người','Assign or reassign')} title={t('Phân công chăm sóc','Assign care task')}>{close=><ActionForm initial={{expectedVersion:r.version}} inputs={[{...assignInput,value:r.assigneeId??undefined,options:options.map(o=>({...o,label:o.label+' · '+(r.workload?.[o.value]??0)+' '+t('việc cùng giờ','at this time')}))}]} submit={t('Lưu phân công','Save assignment')} onSubmit={body=>({url:'/tasks/'+r.id+'/assign',body})} onSuccess={close}/>}</Modal></>}</div></WorkCard>)}</div>
      <Pagination meta={tasks.data?.meta} onPage={value=>update('page',String(value))}/>
    </>}
    {tab==='extras'&&<><Pending query={extras}/>{extras.data?.data.length===0&&<Empty/>}<div className="stack">{extras.data?.data.map(r=><WorkCard service key={r.id} r={r} assigned={options.find(s=>s.value===r.assigneeId)?.label}><div className="cluster actions">
      {['ASSIGNED','REQUESTED'].includes(r.status)&&<Modal primary trigger={t('Giao dịch vụ','Assign service')} title={t('Giao dịch vụ','Assign service')}>{close=><ActionForm initial={{expectedVersion:r.version}} inputs={[{...assignInput,value:r.assigneeId??undefined}]} submit={t('Lưu phân công','Save assignment')} onSubmit={body=>({url:'/requests/'+r.id+'/assign',body})} onSuccess={close}/>}</Modal>}
      {['ASSIGNED','REQUESTED'].includes(r.status)&&<Modal trigger={r.status==='REQUESTED'?t('Từ chối','Decline'):t('Hủy dịch vụ','Cancel service')} title={t('Xử lý dịch vụ','Update service request')}>{close=><ActionForm initial={{expectedVersion:r.version}} inputs={[{key:'reason',label:t('Lý do','Reason'),kind:'textarea'}]} submit={t('Xác nhận','Confirm')} onSubmit={body=>({url:'/requests/'+r.id+(r.status==='REQUESTED'?'/reject':'/cancel'),body})} onSuccess={close}/>}</Modal>}
    </div></WorkCard>)}</div><Pagination meta={extras.data?.meta} onPage={value=>update('page',String(value))}/></>}
  </>;
}
export function Incidents({manager}:{manager:boolean}){
  const {t,time}=useWords(),[p,setP]=useSearchParams(),open=p.get('open')??'true',severity=p.get('severity')??'';
  const incidents=useGet<Data[]>('/incidents'+queryString({open,severity,limit:100}),true,true);
  return <><Heading title={t('Sự cố','Incidents')}/><div className="toolbar"><Field label={t('Trạng thái','Status')}><select value={open} onChange={e=>setP({open:e.target.value,severity})}><option value="true">{t('Đang mở','Open')}</option><option value="false">{t('Đã đóng','Closed')}</option><option value="">{t('Tất cả','All')}</option></select></Field><Field label={t('Mức độ','Severity')}><select value={severity} onChange={e=>setP({open,severity:e.target.value})}><option value="">{t('Tất cả','All')}</option><option value="URGENT">{t('Khẩn cấp','Urgent')}</option><option value="NORMAL">{t('Thông thường','Normal')}</option></select></Field></div>
    <Pending query={incidents}/>{incidents.data?.data.length===0&&<Empty/>}
    <div className="stack">{incidents.data?.data.map(i=><article className="card" key={i.id}><div className="item"><div><h2>#{i.id} · {i.bookingCode} · {i.roomCode}</h2><small>{time(i.createdAt)}</small></div><Badge value={i.severity}/></div><p>{i.detail}</p>{i.closedAt&&<p>{i.resolution} · {time(i.closedAt)}</p>}{manager&&!i.closedAt&&<Modal primary trigger={t('Ghi xử lý và đóng','Resolve incident')} title={t('Xử lý sự cố','Resolve incident')}>{close=><ActionForm initial={{expectedVersion:i.version}} inputs={[{key:'resolution',label:t('Kết quả liên hệ và hướng xử lý','Contact outcome and resolution'),kind:'textarea'},{key:'publicNote',label:t('Nội dung chia sẻ với chủ','Message shared with the owner'),kind:'textarea',required:false}]} submit={t('Đóng sự cố','Close incident')} onSubmit={body=>({url:'/incidents/'+i.id+'/resolve',body})} onSuccess={close}/>}</Modal>}</article>)}</div>
  </>;
}
export function Catalog(){
  const {t,label,amount,enumText}=useWords(),[params,setParams]=useSearchParams();
  const resource=params.get('tab')??'room-types';
  const zones=useGet<Data[]>('/zones?limit=100');
  const all=useGet<Data[]>('/'+resource+'?limit=100'),types=useGet<Data[]>('/room-types?limit=100');
  const names={zones:t('Khu lưu trú','Accommodation areas'),'room-types':t('Loại phòng','Room types'),rooms:t('Phòng','Rooms'),services:t('Dịch vụ','Services')};
  function fields(row?:Data):Input[]{
    if(resource==='zones')return [{key:'name',label:t('Tên khu','Area name'),value:row?.name},{key:'code',label:t('Mã khu','Area code'),value:row?.code},{key:'species',label:t('Loài','Species'),kind:'select',value:row?.species,options:['DOG','CAT'].map(value=>({value,label:enumText(value)}))}];
    const active:Input={key:'active',label:t('Đang mở bán','Active listing'),kind:'checkbox',value:row?Boolean(row.active):true,required:false};
    if(resource==='rooms')return [{key:'code',label:t('Mã phòng','Room code'),value:row?.code},{key:'typeId',label:t('Loại phòng','Room type'),kind:'select',numeric:true,value:row?.typeId,options:types.data?.data.map(type=>({value:type.id,label:label(type.name)}))??[]},{key:'zoneId',label:t('Khu lưu trú','Accommodation area'),kind:'select',numeric:true,value:row?.zoneId??0,options:[{value:0,label:t('Chưa xếp khu','Unassigned')},...(zones.data?.data.map(area=>({value:area.id,label:label(area.name)+' · '+enumText(area.species)}))??[])]},active];
    if(resource==='services')return [{key:'name',label:t('Tên dịch vụ','Service name'),value:row?.name},{key:'price',label:t('Giá (VND)','Price (VND)'),kind:'number',min:1,value:row?.price},active];
    return [{key:'name',label:t('Tên loại phòng','Room type name'),value:row?.name},{key:'species',label:t('Loài','Species'),kind:'select',value:row?.species,options:['DOG','CAT'].map(value=>({value,label:enumText(value)}))},{key:'maxGrams',label:t('Cân nặng tối đa (gram)','Maximum weight (grams)'),kind:'number',min:1,value:row?.maxGrams},{key:'rate',label:t('Giá mỗi đêm (VND)','Nightly rate (VND)'),kind:'number',min:1,value:row?.rate},active];
  }
  const editor=(row?:Data)=><Modal key={resource+'-'+(row?.id??'new')} primary={!row} trigger={row?t('Sửa','Edit'):t('Thêm mới','Add new')} title={row?t('Sửa danh mục','Edit catalog entry'):t('Tạo mục danh mục','Add catalog entry')}>{close=><ActionForm inputs={fields(row)} submit={t('Lưu danh mục','Save entry')} onSubmit={body=>({url:'/'+resource+(row?'/'+row.id:''),method:row?'PATCH':'POST',body:resource==='rooms'?{...body,zoneId:body.zoneId||null}:body})} onSuccess={close}/>}</Modal>;
  return <><Heading title={t('Danh mục','Catalog')}>{editor()}</Heading><div className="tabs">{Object.entries(names).map(([value,label])=><button key={value} aria-pressed={resource===value} onClick={()=>setParams({tab:value})}>{label}</button>)}</div>
    <Pending query={all}/>{all.data?.data.length===0&&<Empty/>}
    <div className="tile-grid">{all.data?.data.map(row=><article key={row.id} className="card"><h2>{label(row.name??row.code)}</h2><div className="cluster">{resource!=='zones'&&<Badge value={row.active?'ACTIVE':'INACTIVE'}/>}{row.status&&<Badge value={row.status}/>}</div><p>{resource==='zones'?row.code:row.typeName?label(row.typeName)+' · '+(row.zoneName?label(row.zoneName):t('Chưa xếp khu','Unassigned')):amount(row.price??row.rate)}{row.species?' · '+enumText(row.species):''}{row.maxGrams?' · '+row.maxGrams/1000+' kg':''}</p>
      <div className="cluster actions">{editor(row)}{resource==='rooms'&&['READY','MAINTENANCE'].includes(row.status)&&<Modal trigger={row.status==='READY'?t('Bảo trì','Start maintenance'):t('Mở lại','Reopen room')} title={t('Cập nhật bảo trì','Update maintenance')}>{close=><ActionForm initial={{enabled:row.status==='READY'}} inputs={[{key:'reason',label:t('Lý do','Reason'),kind:'textarea'}]} submit={t('Xác nhận','Confirm')} onSubmit={body=>({url:'/rooms/'+row.id+'/maintenance',body})} onSuccess={close}/>}</Modal>}</div>
    </article>)}</div>
  </>;
}
export function Reports(){
  const {t,amount,date}=useWords(),[p,setP]=useSearchParams(),from=p.get('from')??day(-29),to=p.get('to')??day(1);
  const report=useGet('/reports'+queryString({from,to}),!!from&&!!to),r=report.data?.data;
  const max=Math.max(1,...(r?.daily??[]).map((entry:Data)=>Math.max(entry.invoiced,Math.abs(entry.cashNet))));
  return <><Heading title={t('Báo cáo vận hành','Operations reports')}/><div className="toolbar"><Field label={t('Từ ngày','From')}><input type="date" value={from} onChange={e=>setP({from:e.target.value,to})}/></Field><Field label={t('Đến ngày (không gồm)','To date (exclusive)')}><input type="date" value={to} onChange={e=>setP({from,to:e.target.value})}/></Field></div><Pending query={report}/>
    {r&&<><div className="tile-grid">{[[t('Thực thu','Net receipts'),amount(r.cashNet)],[t('Doanh số lưu trú','Invoiced revenue'),amount(r.invoiced)],[t('Cọc giữ lại','Retained deposits'),amount(r.retainedDeposits)],[t('Phòng đang có bé','Occupied rooms'),r.totalRooms?r.occupied+' / '+r.totalRooms:t('Chưa có phòng','No rooms')],[t('Phòng ngừng bán vẫn có bé','Unlisted rooms still occupied'),r.occupiedInactive],[t('Việc quá hạn','Overdue tasks'),r.overdueTasks],[t('Sự cố đang mở','Open incidents'),r.openIncidents]].map(([title,value])=><article className="card stat" key={title}><h2>{title}</h2><strong>{value}</strong></article>)}</div>
    {r.overstays.length>0&&<section className="card warning"><h2>{t('Bé quá ngày trả','Pets past their departure date')}</h2>{r.overstays.map((item:Data)=><p key={item.code}>{item.code} · {item.roomCode} · {date(item.departure)}</p>)}</section>}<section className="card"><h2>{t('Giao dịch theo ngày','Daily transactions')}</h2>{!r.daily.length?<Empty/>:<><div className="chart" aria-hidden="true">{r.daily.map((entry:Data)=><div key={entry.day}><small>{date(entry.day)}</small><div className="chart-row"><i style={{width:Math.abs(entry.cashNet)*100/max+'%'}}/><i style={{width:entry.invoiced*100/max+'%'}}/></div></div>)}</div><div className="table-list">{r.daily.map((entry:Data)=><div className="item" key={entry.day}><b>{date(entry.day)}</b><span>{t('Thực thu','Net receipts')} · {amount(entry.cashNet)}</span><span>{t('Doanh số','Revenue')} · {amount(entry.invoiced)}</span></div>)}</div></>}</section></>}
  </>;
}
export function Users(){
  const {t,enumText}=useWords(),[params,setParams]=useSearchParams(),role=params.get('role')??'';
  const page=params.get('page')??'1';
  const users=useGet<Data[]>('/users'+queryString({role,page}));
  const roles=['RECEPTION','CARE','MANAGER','ADMIN'];
  return <><Heading title={t('Tài khoản','Accounts')}><Modal primary trigger={t('Thêm nhân viên','Add staff')} title={t('Tạo tài khoản nhân viên','Create staff account')}>{close=><ActionForm inputs={[{key:'name',label:t('Họ tên','Full name')},{key:'email',label:'Email',kind:'email'},{key:'phone',label:t('Điện thoại','Phone'),kind:'tel'},{key:'password',label:t('Mật khẩu','Password'),kind:'password'},{key:'role',label:t('Vai trò','Role'),kind:'select',options:roles.map(value=>({value,label:enumText(value)}))}]} submit={t('Tạo tài khoản','Create account')} onSubmit={body=>({url:'/users',body})} onSuccess={close}/>}</Modal></Heading>
    <div className="toolbar"><Field label={t('Vai trò','Role')}><select value={role} onChange={e=>setParams({role:e.target.value})}><option value="">{t('Tất cả','All')}</option>{['CUSTOMER',...roles].map(value=><option key={value} value={value}>{enumText(value)}</option>)}</select></Field></div>
    <Pending query={users}/>{users.data?.data.length===0&&<Empty/>}
    <div className="stack">{users.data?.data.map(u=><article key={u.id} className="card item"><div><h2>{u.name}</h2><p>{u.email}</p><small>{u.phone}</small></div><div className="cluster"><Badge value={u.role}/><Badge value={u.active?'ACTIVE':'INACTIVE'}/><Modal trigger={u.active?t('Khóa','Disable'):t('Mở','Enable')} title={u.active?t('Khóa tài khoản','Disable account'):t('Mở tài khoản','Enable account')}>{close=><><p>{u.name} · {u.email}</p><ActionForm initial={{active:!u.active}} submit={t('Xác nhận','Confirm')} onSubmit={body=>({url:'/users/'+u.id,method:'PATCH',body})} onSuccess={close}/></>}</Modal></div></article>)}</div>
    <Pagination meta={users.data?.meta} onPage={value=>setParams({role,page:String(value)})}/>
  </>;
}
export function Audit(){
  const {t,time,enumText}=useWords(),[p,setP]=useSearchParams(),from=p.get('from')??'',to=p.get('to')??'',action=p.get('action')??'',entityId=p.get('entityId')??'',page=Number(p.get('page')??1);
  const history=useGet<Data[]>('/audit'+queryString({from,to,action,entityId,page,limit:20}),true,true);
  function update(key:string,value:string){const next=new URLSearchParams(p);if(value)next.set(key,value);else next.delete(key);if(key!=='page')next.delete('page');setP(next);}
  return <><Heading title={t('Lịch sử thao tác','Audit history')}/><div className="toolbar">
    <Field label={t('Từ ngày','From')}><input type="date" value={from} onChange={e=>update('from',e.target.value)}/></Field>
    <Field label={t('Đến ngày (không gồm)','To date (exclusive)')}><input type="date" value={to} onChange={e=>update('to',e.target.value)}/></Field>
    <Field label={t('Hành động','Action')}><select value={action} onChange={e=>update('action',e.target.value)}><option value="">{t('Tất cả','All')}</option>{['LOGIN','LOGOUT','REGISTER','SUBMIT','APPROVE','DEPOSIT','CANCEL','CHECK_IN','CHECK_OUT','CREATE_USER','DISABLE_USER','ENABLE_USER','ASSIGN_TASK','COMPLETE_TASK','REPORT_INCIDENT','RESOLVE_INCIDENT','EXTEND','MAINTENANCE'].map(value=><option key={value} value={value}>{enumText(value)}</option>)}</select></Field>
    <Field label={t('ID đối tượng','Entity ID')}><input type="number" min="1" value={entityId} onChange={e=>update('entityId',e.target.value)}/></Field>
  </div><Pending query={history}/>{history.data?.data.length===0&&<Empty/>}
    <div className="stack">{history.data?.data.map(a=><article className="card item" key={a.id}><div><b>{enumText(a.action)}</b><p>{a.entity} #{a.entityId}</p></div><div>{a.actorName??t('Hệ thống','System')}<small>{time(a.createdAt)}</small></div></article>)}</div>
    <div className="cluster actions"><Button primary={false} disabled={page<=1} onClick={()=>update('page',String(page-1))}>{t('Trang trước','Previous')}</Button><span>{page}</span><Button primary={false} disabled={page*20>=(history.data?.meta?.total??0)} onClick={()=>update('page',String(page+1))}>{t('Trang sau','Next')}</Button></div>
  </>;
}

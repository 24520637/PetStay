import {useEffect,useState,type ReactNode} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,Link,NavLink,Navigate,Route,Routes,useLocation,useNavigate} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {Book,BookingDetail,BookingList,Home,Invoice,Journal,Login,PetEditor,Pets} from './customer';
import {Audit,Care,Catalog,Checkout,Incidents,Intake,Reports,Rooms,Schedule,Users} from './staff';
import {Button,ErrorPage,Locale,Pending,Session,useAction,useGet,useWords} from './ui';
import type {Role,User} from '../../../packages/contracts/index';
import './theme.css';

function App(){
  const [lang,setLang]=useState<'vi'|'en'>(()=>localStorage.getItem('petstay-language')==='en'?'en':'vi');
  useEffect(()=>{document.documentElement.lang=lang;localStorage.setItem('petstay-language',lang);},[lang]);
  return <Locale.Provider value={{lang,setLang}}><Shell toggle={()=>setLang(lang==='vi'?'en':'vi')}/></Locale.Provider>;
}
function Shell({toggle}:{toggle:()=>void}){
  const {t,enumText}=useWords(),me=useGet<User>('/auth/me'),network=useGet('/catalog'),logout=useAction(),navigate=useNavigate(),location=useLocation();
  const user=me.data?.data??null,role=user?.role;
  const staff=role&&role!=='CUSTOMER';
  const nav:Record<Role,[string,string,string][]>={
    CUSTOMER:[['/book','Đặt phòng','Book'],['/me/pets','Bé của mình','My pets'],['/me/bookings','Chuyến đi','Bookings']],
    RECEPTION:[['/desk','Quầy lễ tân','Reception'],['/desk/rooms','Bảng phòng','Rooms'],['/operations/incidents','Sự cố','Incidents']],
    CARE:[['/care','Ca của tôi','My shift']],
    MANAGER:[['/manage/schedule','Điều phối','Schedule'],['/manage/catalog','Danh mục','Catalog'],['/manage/reports','Báo cáo','Reports'],['/operations/incidents','Sự cố','Incidents']],
    ADMIN:[['/admin/users','Tài khoản','Accounts'],['/admin/audit','Lịch sử','Audit']]
  };
  useEffect(()=>{window.scrollTo(0,0);},[location.pathname]);
  function secure(roles:Role[],node:ReactNode){
    if(me.isPending)return <Pending query={me}/>;
    if(!role)return <Navigate to={'/login'+(location.pathname==='/book'?'?next=/book':'')} replace/>;
    return roles.includes(role)?node:<ErrorPage code={403}/>;
  }
  return <Session.Provider value={user}>
    <a className="skip-link" href="#main">{t('Bỏ qua điều hướng','Skip to content')}</a>
    <header className="header wrap">
      <Link className="brand" to="/"><span aria-hidden="true">✿</span> PetStay</Link>
      {!staff&&<nav aria-label={t('Điều hướng chính','Main navigation')} className="main-nav">{role?nav[role].map(([url,vi,en])=><NavLink key={url} to={url}>{t(vi,en)}</NavLink>):<><a href="/#rooms">{t('Phòng','Rooms')}</a><a href="/#policy">{t('Quy định','Policy')}</a></>}</nav>}
      <div className="cluster account">
        <button type="button" className="language" aria-label={t('Switch to English','Chuyển sang tiếng Việt')} onClick={toggle}>{t('EN','VI')}</button>
        {user?<><span className="account-name">{user.name}<small>{enumText(user.role)}</small></span><Button primary={false} disabled={logout.isPending} onClick={()=>logout.mutate({url:'/auth/logout'},{onSuccess:()=>navigate('/')})}>{t('Đăng xuất','Sign out')}</Button></>:<Link className="button primary" to="/login">{t('Đăng nhập','Sign in')}</Link>}
      </div>
    </header>
    {network.data?.demo&&<div className="wrap demo" role="status">{t('Dữ liệu demo · Đồng hồ máy chủ cố định 14:30 (giờ Việt Nam)','Demo data · Server clock fixed at 14:30 (Vietnam time)')}</div>}
    <div className={'wrap layout '+(staff?'staff':'')}>
      {staff&&<nav className="sidebar card" aria-label={t('Điều hướng nghiệp vụ','Staff navigation')}>{nav[role].map(([url,vi,en])=><NavLink key={url} to={url} end={url==='/desk'}>{t(vi,en)}</NavLink>)}</nav>}
      <main id="main" tabIndex={-1}>
      <Routes>
        <Route path="/" element={<Home/>}/><Route path="/login" element={<Login/>}/><Route path="/register" element={<Login register/>}/>
        <Route path="/book" element={secure(['CUSTOMER'],<Book/>)}/>
        <Route path="/me/pets" element={secure(['CUSTOMER'],<Pets/>)}/><Route path="/me/pets/new" element={secure(['CUSTOMER'],<PetEditor/>)}/><Route path="/me/pets/:id/edit" element={secure(['CUSTOMER'],<PetEditor/>)}/>
        <Route path="/me/bookings" element={secure(['CUSTOMER'],<BookingList/>)}/><Route path="/me/bookings/:id" element={secure(['CUSTOMER'],<BookingDetail/>)}/><Route path="/me/bookings/:id/journal" element={secure(['CUSTOMER'],<Journal/>)}/>
        <Route path="/invoices/:id" element={secure(['CUSTOMER','RECEPTION','MANAGER'],<Invoice/>)}/>
        <Route path="/desk" element={secure(['RECEPTION'],<BookingList desk/>)}/><Route path="/desk/:id" element={secure(['RECEPTION'],<BookingDetail desk/>)}/>
        <Route path="/desk/:id/intake" element={secure(['RECEPTION'],<Intake/>)}/><Route path="/desk/:id/checkout" element={secure(['RECEPTION'],<Checkout/>)}/><Route path="/desk/rooms" element={secure(['RECEPTION'],<Rooms/>)}/>
        <Route path="/care" element={secure(['CARE'],<Care/>)}/><Route path="/operations/incidents" element={secure(['RECEPTION','MANAGER'],<Incidents manager={role==='MANAGER'}/>)}/>
        <Route path="/manage/schedule" element={secure(['MANAGER'],<Schedule/>)}/><Route path="/manage/catalog" element={secure(['MANAGER'],<Catalog/>)}/><Route path="/manage/reports" element={secure(['MANAGER'],<Reports/>)}/>
        <Route path="/admin/users" element={secure(['ADMIN'],<Users/>)}/><Route path="/admin/audit" element={secure(['ADMIN'],<Audit/>)}/><Route path="*" element={<ErrorPage code={404}/>}/>
      </Routes>
      </main>
    </div>
    <footer className="wrap">{t('PetStay · Kỳ nghỉ của bé','PetStay · A holiday for your pet')}</footer>
  </Session.Provider>;
}
createRoot(document.getElementById('root')!).render(<QueryClientProvider client={new QueryClient()}><BrowserRouter><App/></BrowserRouter></QueryClientProvider>);

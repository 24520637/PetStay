import {readFileSync} from 'node:fs';
import {Store,projectFile} from './db';
import {passwordHash} from './app';
import {petSnapshot} from './booking';
import {addDays,localDay,at,tasksFor} from './domain';

export function validateDemoPassword(password:string) {
  if(password.length<10||password.length>128)throw new Error('Set DEMO_PASSWORD to 10–128 characters');
}

export async function seed(db:Store,password:string,demo:boolean,now:number) {
  validateDemoPassword(password);
  const hash=await passwordHash(password);
  db.write(()=>{
    db.db.exec(readFileSync(projectFile('db/seed.sql'),'utf8').replaceAll('INSERT INTO','INSERT OR IGNORE INTO'));
    const accounts=[
      ['customer','Minh Anh','CUSTOMER'],['customer2','Gia Hân','CUSTOMER'],['reception','Khánh','RECEPTION'],
      ['care','Linh','CARE'],['care2','Phương','CARE'],['manager','Ngọc','MANAGER'],['admin','Huy','ADMIN']
    ];
    const ids:Record<string,number>={};
    for(const [name,label,role] of accounts) {
      db.run('INSERT OR IGNORE INTO users(name,email,phone,password_hash,role) VALUES(?,?,?,?,?)',label,name+'@petstay.test','0900000000',hash,role);
      ids[name]=db.one('SELECT id FROM users WHERE email=?',name+'@petstay.test')!.id;
    }
    const animals=[['Bơ',8000,'DOG'],['Bắp',18000,'DOG'],['Mít',4000,'CAT'],['Đậu',7000,'DOG'],['Mơ',9000,'DOG'],['Bông',7000,'DOG'],['Chíp',6000,'DOG'],['Hạt Dẻ',7000,'DOG'],['Kem',4000,'CAT']] as const;
    const pets:Record<string,number>={};
    for(const [name,grams,species] of animals){
      const owner=name==='Kem'?ids.customer2:ids.customer;
      pets[name]=db.one('SELECT id FROM pets WHERE owner_id=? AND name=?',owner,name)?.id??db.insert('INSERT INTO pets(owner_id,name,species,grams,feeding,notes,emergency_phone) VALUES(?,?,?,?,?,?,?)',owner,name,species,grams,'Chia khẩu phần thành hai bữa.','Dùng bát riêng.','0900000001');
    }
    if(!demo)return;
    const day=localDay(now);
    db.db.exec('CREATE TABLE IF NOT EXISTS demo_seed(day TEXT PRIMARY KEY)');
    if(db.one('SELECT day FROM demo_seed WHERE day=?',day))return;
    if(db.one('SELECT day FROM demo_seed LIMIT 1'))throw new Error('Use the demo reset command to seed a new demo day');
    const samples=[
      ['PENDING','Đậu',null,1,4],['HELD','Mơ','M02',2,5],['CONFIRMED','Bông','M03',0,3],
      ['IN_HOUSE','Chíp','M04',-1,2],['IN_HOUSE','Hạt Dẻ','M05',-2,1],['CHECKED_OUT','Kem','G02',-4,-1]
    ] as const;
    for(const [index,[status,name,code,start,end]] of samples.entries()) {
      const pet=db.one('SELECT * FROM pets WHERE id=?',pets[name])!;
      const room=code?db.one('SELECT * FROM rooms WHERE code=?',code):undefined;
      const type=room?.type_id??1, rate=type===3?180000:150000,deposit=rate*9/10;
      const arrival=addDays(day,start),departure=addDays(day,end),created=Math.min(at(arrival,9)-86400,now-3600);
      const id=db.insert('INSERT INTO bookings(code,owner_id,pet_id,pet_snapshot,type_id,room_id,arrival,departure,rate,deposit_due,status,created_at,hold_until,type_label) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)','DEMO-'+day+'-'+index,pet.owner_id,pet.id,JSON.stringify(petSnapshot(pet)),type,room?.id??null,arrival,departure,rate,deposit,status,created,status==='HELD'?now+1500:null,db.one('SELECT name FROM room_types WHERE id=?',type)!.name);
      db.run('UPDATE bookings SET code=? WHERE id=?','PS-'+String(id).padStart(6,'0'),id);
      if(!['PENDING','HELD'].includes(status))db.run("INSERT INTO payments(booking_id,actor_id,kind,amount,paid_at) VALUES(?,?,'DEPOSIT',?,?)",id,pet.owner_id,deposit,created+3600);
      if(status==='IN_HOUSE'||status==='CHECKED_OUT') {
        const closed=status==='CHECKED_OUT';
        db.run('INSERT INTO stays(booking_id,in_at,in_by,intake,belongings,out_at,out_by,return_note) VALUES(?,?,?,?,?,?,?,?)',id,at(arrival,14),ids.reception,'Bé khỏe, đã kiểm tra thông tin.','Một túi thức ăn và một vòng cổ.',closed?at(departure,10):null,closed?ids.reception:null,closed?'Đã trả đủ vật dụng.':null);
        tasksFor(db,id,arrival,departure);
        const readyForCheckout=name==='Hạt Dẻ'||closed;
        for(const t of db.all('SELECT id,due_at FROM tasks WHERE booking_id=? ORDER BY id',id)) {
          if((readyForCheckout&&t.due_at<=now)||(!readyForCheckout&&!closed))db.run('UPDATE tasks SET assignee=? WHERE id=?',ids.care,t.id);
          if(readyForCheckout&&t.due_at<=now) {
            db.run("UPDATE tasks SET status='DONE' WHERE id=?",t.id);
            db.run('INSERT INTO care_logs(task_id,author_id,created_at,result,public_note) VALUES(?,?,?,?,?)',t.id,ids.care,t.due_at,'Đã hoàn tất kiểm tra.','Bé ăn ngon và nghỉ ngơi tốt.');
          }
        }
        if(!closed)db.run("UPDATE rooms SET status='OCCUPIED' WHERE id=?",room!.id);
        if(name==='Hạt Dẻ')for(const label of ['Tắm thơm','Tỉa lông']){
          const item=db.one('SELECT * FROM services WHERE name=?',label)!;
          db.run("INSERT INTO requests(booking_id,service_id,label,price,created_at,assignee,status,note,done_at) VALUES(?,?,?,?,?,?,'DONE',?,?)",id,item.id,item.name,item.price,at(arrival,16),ids.care,'Hoàn tất',now-3600);
        }
        if(closed){
          const total=rate*3, balance=total-deposit, paid=at(departure,10);
          const invoice=db.insert('INSERT INTO invoices(booking_id,issued_at,total,credit,balance) VALUES(?,?,?,?,?)',id,paid,total,deposit,balance);
          db.run('INSERT INTO invoice_lines(invoice_id,label,qty,unit_price) VALUES(?,?,3,?)',invoice,'Gác Mèo',rate);
          db.run("INSERT INTO payments(booking_id,actor_id,kind,amount,paid_at) VALUES(?,?,'BALANCE',?,?)",id,ids.reception,balance,paid);
        }
      }
    }
    db.run('INSERT INTO demo_seed VALUES(?)',day);
  });
}

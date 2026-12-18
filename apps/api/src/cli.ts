import dotenv from 'dotenv';
import {existsSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {databaseFile,projectFile,Store} from './db';
import {demoClock,systemClock} from './domain';
import {seed} from './seed';

dotenv.config({path:projectFile('.env'),quiet:true});
const [command,target]=process.argv.slice(2);
const demo=process.env.DEMO_MODE==='1';
const file=databaseFile(demo);
if(command==='reset-demo'){
  if(!demo||target!=='--confirm-demo-reset')throw new Error('Use DEMO_MODE=1 and --confirm-demo-reset with the server stopped');
  for(const suffix of ['','-wal','-shm'])rmSync(file+suffix,{force:true});
}
const db=new Store(file);
db.migrate();
try {
  if(command==='seed'||command==='reset-demo')await seed(db,process.env.DEMO_PASSWORD??'',demo,(demo?demoClock():systemClock)());
  else if(command==='backup'){
    if(!target||existsSync(resolve(target)))throw new Error('Provide a new backup path');
    await db.backup(resolve(target));
    console.log(resolve(target));
  } else if(command==='restore-check'){
    if(!target||!existsSync(resolve(target))||resolve(target)===file)throw new Error('Provide an existing backup on a separate path');
    const saved=new Store(resolve(target));
    const totals=(conn:Store)=>conn.one("SELECT (SELECT count(*) FROM bookings) bookings,(SELECT coalesce(sum(total),0) FROM invoices) invoiceTotal,(SELECT coalesce(sum(CASE kind WHEN 'REFUND' THEN -amount ELSE amount END),0) FROM payments) cashNet");
    try{
      if(saved.one('PRAGMA integrity_check')?.integrity_check!=='ok'||saved.all('PRAGMA foreign_key_check').length)throw new Error('Backup integrity check failed');
      const live=totals(db),restored=totals(saved);
      console.log({live,restored,match:JSON.stringify(live)===JSON.stringify(restored)});
      if(JSON.stringify(live)!==JSON.stringify(restored))process.exitCode=1;
    }finally{saved.db.close();}
  } else if(command!=='migrate')throw new Error('Unknown database command');
  console.log(file);
} finally {db.db.close();}

import {existsSync,mkdirSync,mkdtempSync,renameSync,rmSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {Store} from './db';
import {seed,validateDemoPassword} from './seed';

export async function resetDemo(file:string,password:string,now:number) {
  validateDemoPassword(password);
  mkdirSync(dirname(file),{recursive:true});
  const work=mkdtempSync(join(dirname(file),'.petstay-reset-'));
  const candidate=join(work,'demo.sqlite');
  try {
    const fresh=new Store(candidate);
    try {
      fresh.migrate();
      await seed(fresh,password,true,now);
      if(fresh.one('PRAGMA integrity_check')?.integrity_check!=='ok'||fresh.all('PRAGMA foreign_key_check').length) {
        throw new Error('New demo database failed integrity checks');
      }
      fresh.db.exec('PRAGMA journal_mode=DELETE');
    } finally {fresh.db.close();}

    if(existsSync(file)) {
      const previous=new DatabaseSync(file);
      try {
        const mode=previous.prepare('PRAGMA journal_mode=DELETE').get()?.journal_mode;
        if(mode!=='delete')throw new Error('Stop the demo server before resetting the database');
      } finally {previous.close();}
    }
    renameSync(candidate,file);
  } finally {rmSync(work,{recursive:true,force:true});}
}

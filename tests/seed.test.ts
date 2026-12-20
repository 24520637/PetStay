import {expect,it} from 'vitest';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {resetDemo} from '../apps/api/src/demo-reset';
import {Store} from '../apps/api/src/db';
import {seed} from '../apps/api/src/seed';
import {at} from '../apps/api/src/domain';

it('seeds 20 rooms by pet group and preserves existing room and booking states',async()=>{
  const db=new Store(':memory:');
  const now=at('2027-01-10',14)+1800;
  const password='Seed-Test-2027!';
  try {
    db.migrate();
    await seed(db,password,true,now);
    expect(db.all('SELECT type_id typeId,count(*) count FROM rooms GROUP BY type_id ORDER BY type_id')).toEqual([
      {typeId:1,count:8},{typeId:2,count:6},{typeId:3,count:6}
    ]);

    expect(db.all('SELECT count(r.id) count FROM zones z LEFT JOIN rooms r ON r.zone_id=z.id GROUP BY z.id ORDER BY z.id').map(row=>row.count)).toEqual([4,4,3,3,3,3]);
    expect(db.one('SELECT count(*) count FROM rooms WHERE zone_id IS NULL')?.count).toBe(0);

    expect(db.one('SELECT max(created_at) latest FROM bookings')?.latest).toBeLessThanOrEqual(now);
    expect(db.one('SELECT max(paid_at) latest FROM payments')?.latest).toBeLessThanOrEqual(now);
    db.run("UPDATE rooms SET status='MAINTENANCE' WHERE code='G03'");
    const before=db.all('SELECT id,room_id,status,version FROM bookings ORDER BY id');
    await seed(db,password,true,now);
    expect(db.one('SELECT count(*) count FROM rooms')?.count).toBe(20);
    expect(db.one("SELECT status FROM rooms WHERE code='G03'")?.status).toBe('MAINTENANCE');
    expect(db.all('SELECT id,room_id,status,version FROM bookings ORDER BY id')).toEqual(before);
  }finally{
    db.db.close();
  }
});

it('leaves the previous database intact when reset input is missing or a server has it open',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'petstay-reset-test-'));
  const file=join(dir,'demo.sqlite');
  const first=at('2027-01-10',14)+1800,second=at('2027-01-11',14)+1800;
  const valid='Seed-Test-2027!';
  try{
    const original=new Store(file);
    try{
      original.migrate();
      await seed(original,valid,true,first);
      original.run("UPDATE rooms SET status='MAINTENANCE' WHERE code='G03'");
      await expect(resetDemo(file,'',second)).rejects.toThrow('DEMO_PASSWORD');
      expect(original.one('SELECT count(*) n FROM bookings')?.n).toBe(6);
      await expect(resetDemo(file,valid,second)).rejects.toThrow();
      expect(original.one("SELECT status FROM rooms WHERE code='G03'")?.status).toBe('MAINTENANCE');
    }finally{original.db.close();}

    await resetDemo(file,valid,second);
    const restored=new Store(file);
    try{
      expect(restored.one('SELECT day FROM demo_seed')?.day).toBe('2027-01-11');
      expect(restored.one('SELECT count(*) n FROM users')?.n).toBe(7);
      expect(restored.one('SELECT count(*) n FROM bookings')?.n).toBe(6);
      expect(restored.one("SELECT status FROM rooms WHERE code='G03'")?.status).toBe('READY');
    }finally{restored.db.close();}
  }finally{rmSync(dir,{recursive:true,force:true});}
});

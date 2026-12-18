import {expect,it} from 'vitest';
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

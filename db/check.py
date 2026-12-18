from pathlib import Path
import sqlite3
db=sqlite3.connect(':memory:')
for name in ['schema','seed']:
 db.executescript(Path(__file__).with_name(name+'.sql').read_text())
db.execute("insert into users values(1,'An','an@example.test','000','fixture','CUSTOMER',1)")
for i in (1,2):
 db.execute("insert into pets values(?,1,'Bơ','DOG',8000,'demo',null,'000',1)",(i,))
def add(i,p,r,a,b):
 db.execute("""insert into bookings(code,owner_id,pet_id,pet_snapshot,type_id,room_id,arrival,departure,rate,deposit_due,status,created_at,hold_until)
 values(?,1,?,'{}',1,?,?,?,150000,45000,'HELD',1,1801)""",(str(i),p,r,'2027-01-'+a,'2027-01-'+b))
def blocked(fn):
 try: fn()
 except sqlite3.IntegrityError as e:
  assert 'SCHEDULE_CONFLICT' in str(e)
 else: raise AssertionError('overlap allowed')
add(1,1,1,'10','11')
blocked(lambda:add(2,2,1,'10','11'))
blocked(lambda:add(3,1,2,'10','11'))
add(4,2,1,'11','12')
blocked(lambda:db.execute("update bookings set departure='2027-01-12' where code='1'"))
db.execute("update bookings set status='EXPIRED' where code='1'")
add(5,1,1,'10','11')
assert not db.execute("pragma foreign_key_check").fetchall()
print('OK',db.execute("select count(*) from sqlite_master where type='table'").fetchone())

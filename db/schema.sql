PRAGMA foreign_keys=ON;
CREATE TABLE users(
 id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL COLLATE NOCASE, phone TEXT NOT NULL,
 password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('CUSTOMER','RECEPTION','CARE','MANAGER','ADMIN')),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)));
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users, expires_at INTEGER NOT NULL);
CREATE TABLE pets(id INTEGER PRIMARY KEY,owner_id INTEGER NOT NULL REFERENCES users,name TEXT NOT NULL,
 species TEXT NOT NULL CHECK(species IN ('DOG','CAT')),grams INTEGER NOT NULL CHECK(grams>0),
 feeding TEXT NOT NULL, notes TEXT, emergency_phone TEXT NOT NULL, active INTEGER DEFAULT 1 NOT NULL, UNIQUE(id,owner_id));
CREATE TABLE room_types(id INTEGER PRIMARY KEY,name TEXT NOT NULL UNIQUE,species TEXT NOT NULL CHECK(species IN ('DOG','CAT')),
 max_grams INTEGER NOT NULL CHECK(max_grams>0), rate INTEGER NOT NULL CHECK(rate>0),active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE rooms(id INTEGER PRIMARY KEY,code TEXT UNIQUE NOT NULL,type_id INTEGER NOT NULL REFERENCES room_types,
 status TEXT NOT NULL DEFAULT 'READY' CHECK(status IN ('READY','OCCUPIED','CLEANING','MAINTENANCE')),
 active INTEGER NOT NULL DEFAULT 1,UNIQUE(id,type_id));
CREATE TABLE bookings(id INTEGER PRIMARY KEY,code TEXT NOT NULL UNIQUE,owner_id INTEGER NOT NULL REFERENCES users,
 pet_id INTEGER NOT NULL,pet_snapshot TEXT NOT NULL,type_id INTEGER NOT NULL REFERENCES room_types,room_id INTEGER,
 arrival TEXT NOT NULL,departure TEXT NOT NULL,rate INTEGER NOT NULL CHECK(rate>0),deposit_due INTEGER NOT NULL CHECK(deposit_due>0),
 status TEXT NOT NULL CHECK(status IN ('PENDING','HELD','REJECTED','EXPIRED','CONFIRMED','CANCELLED','NO_SHOW','IN_HOUSE','CHECKED_OUT')),
 created_at INTEGER NOT NULL,hold_until INTEGER,reason TEXT,version INTEGER NOT NULL DEFAULT 1,type_label TEXT,
 FOREIGN KEY(pet_id,owner_id) REFERENCES pets(id,owner_id),FOREIGN KEY(room_id) REFERENCES rooms(id),
 CHECK(julianday(departure)-julianday(arrival) BETWEEN 1 AND 30),
 CHECK(status!='HELD' OR hold_until IS NOT NULL),
 CHECK(status NOT IN ('HELD','CONFIRMED','IN_HOUSE','CHECKED_OUT') OR room_id IS NOT NULL));
CREATE INDEX room_dates ON bookings(room_id,status,arrival,departure);
CREATE INDEX pet_dates ON bookings(pet_id,status,arrival,departure);
CREATE UNIQUE INDEX occupied ON bookings(room_id) WHERE status='IN_HOUSE';
CREATE UNIQUE INDEX resident ON bookings(pet_id) WHERE status='IN_HOUSE';
CREATE UNIQUE INDEX pending ON bookings(pet_id,arrival,departure,type_id) WHERE status='PENDING';
CREATE TABLE stays(booking_id INTEGER PRIMARY KEY REFERENCES bookings,in_at INTEGER NOT NULL,in_by INTEGER NOT NULL REFERENCES users,
 intake TEXT NOT NULL,belongings TEXT NOT NULL,out_at INTEGER,out_by INTEGER REFERENCES users,return_note TEXT);
CREATE TABLE tasks(id INTEGER PRIMARY KEY,booking_id INTEGER NOT NULL REFERENCES stays(booking_id),assignee INTEGER REFERENCES users,
 due_at INTEGER NOT NULL,kind TEXT NOT NULL CHECK(kind IN ('FEED','CHECK')),status TEXT NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','DONE','CANCELLED')),
 reason TEXT,UNIQUE(booking_id,due_at,kind));
CREATE INDEX my_tasks ON tasks(assignee,status,due_at);
CREATE TABLE care_logs(id INTEGER PRIMARY KEY,task_id INTEGER NOT NULL UNIQUE REFERENCES tasks,author_id INTEGER NOT NULL REFERENCES users,
 created_at INTEGER NOT NULL,result TEXT NOT NULL,public_note TEXT NOT NULL);
CREATE TABLE incidents(id INTEGER PRIMARY KEY,booking_id INTEGER NOT NULL REFERENCES stays(booking_id),author_id INTEGER NOT NULL REFERENCES users,
 created_at INTEGER NOT NULL,severity TEXT NOT NULL CHECK(severity IN ('NORMAL','URGENT')),detail TEXT NOT NULL,
 closed_by INTEGER REFERENCES users,closed_at INTEGER,resolution TEXT,public_note TEXT);
CREATE TABLE services(id INTEGER PRIMARY KEY,name TEXT NOT NULL UNIQUE,price INTEGER NOT NULL CHECK(price>0),active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE requests(id INTEGER PRIMARY KEY,booking_id INTEGER NOT NULL REFERENCES stays(booking_id),service_id INTEGER NOT NULL REFERENCES services,
 label TEXT NOT NULL,price INTEGER NOT NULL CHECK(price>0),created_at INTEGER NOT NULL,assignee INTEGER REFERENCES users,
 status TEXT NOT NULL CHECK(status IN ('REQUESTED','ASSIGNED','REJECTED','CANCELLED','DONE')),note TEXT,done_at INTEGER);
CREATE UNIQUE INDEX open_service ON requests(booking_id,service_id) WHERE status IN ('REQUESTED','ASSIGNED');
CREATE TABLE payments(id INTEGER PRIMARY KEY,booking_id INTEGER NOT NULL REFERENCES bookings,actor_id INTEGER NOT NULL REFERENCES users,
 kind TEXT NOT NULL CHECK(kind IN ('DEPOSIT','BALANCE','REFUND')),amount INTEGER NOT NULL CHECK(amount>0),
 paid_at INTEGER NOT NULL, UNIQUE(booking_id,kind));
CREATE TABLE invoices(id INTEGER PRIMARY KEY,booking_id INTEGER NOT NULL UNIQUE REFERENCES stays(booking_id),issued_at INTEGER NOT NULL,
 total INTEGER NOT NULL CHECK(total>0),credit INTEGER NOT NULL CHECK(credit>=0),balance INTEGER NOT NULL CHECK(balance=total-credit AND balance>=0));
CREATE TABLE invoice_lines(id INTEGER PRIMARY KEY,invoice_id INTEGER NOT NULL REFERENCES invoices,request_id INTEGER UNIQUE REFERENCES requests,
 label TEXT NOT NULL,qty INTEGER NOT NULL CHECK(qty>0),unit_price INTEGER NOT NULL CHECK(unit_price>0));
CREATE TABLE audit(id INTEGER PRIMARY KEY,actor_id INTEGER REFERENCES users,action TEXT NOT NULL,entity TEXT NOT NULL,entity_id INTEGER NOT NULL,
 created_at INTEGER NOT NULL,details TEXT);
CREATE TABLE replay(actor_id INTEGER NOT NULL REFERENCES users,key TEXT NOT NULL,fingerprint TEXT NOT NULL,response TEXT NOT NULL,PRIMARY KEY(actor_id,key));

CREATE TRIGGER guard_INSERT BEFORE INSERT ON bookings
WHEN NEW.status IN ('HELD','CONFIRMED','IN_HOUSE')
BEGIN
 SELECT RAISE(ABORT,'SCHEDULE_CONFLICT') WHERE EXISTS(
 SELECT 1 FROM bookings b WHERE b.status IN ('HELD','CONFIRMED','IN_HOUSE')
 AND (b.room_id=NEW.room_id OR b.pet_id=NEW.pet_id)
 AND b.arrival<NEW.departure AND NEW.arrival<b.departure
 );
END;

CREATE TRIGGER guard_UPDATE BEFORE UPDATE ON bookings
WHEN NEW.status IN ('HELD','CONFIRMED','IN_HOUSE')
BEGIN
 SELECT RAISE(ABORT,'SCHEDULE_CONFLICT') WHERE EXISTS(
 SELECT 1 FROM bookings b WHERE b.status IN ('HELD','CONFIRMED','IN_HOUSE')
 AND (b.room_id=NEW.room_id OR b.pet_id=NEW.pet_id)
 AND b.arrival<NEW.departure AND NEW.arrival<b.departure
 AND b.id<>OLD.id);
END;

CREATE TRIGGER booking_room_type_insert BEFORE INSERT ON bookings
WHEN NEW.status IN ('HELD','CONFIRMED','IN_HOUSE')
AND NOT EXISTS(SELECT 1 FROM rooms WHERE id=NEW.room_id AND type_id=NEW.type_id)
BEGIN
 SELECT RAISE(ABORT,'SCHEDULE_CONFLICT');
END;
CREATE TRIGGER booking_room_type_update BEFORE UPDATE ON bookings
WHEN NEW.status IN ('HELD','CONFIRMED','IN_HOUSE')
AND NOT EXISTS(SELECT 1 FROM rooms WHERE id=NEW.room_id AND type_id=NEW.type_id)
BEGIN
 SELECT RAISE(ABORT,'SCHEDULE_CONFLICT');
END;
CREATE TRIGGER room_type_active_bookings BEFORE UPDATE OF type_id ON rooms
WHEN OLD.type_id<>NEW.type_id AND EXISTS(
 SELECT 1 FROM bookings WHERE room_id=OLD.id AND status IN ('PENDING','HELD','CONFIRMED','IN_HOUSE'))
BEGIN
 SELECT RAISE(ABORT,'SCHEDULE_CONFLICT');
END;

CREATE TABLE zones(
 id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL UNIQUE,
 species TEXT NOT NULL CHECK(species IN ('DOG','CAT')));
ALTER TABLE rooms ADD COLUMN zone_id INTEGER REFERENCES zones;
CREATE INDEX rooms_zone ON rooms(zone_id);

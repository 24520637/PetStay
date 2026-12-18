CREATE TABLE replacement_bookings(id INTEGER PRIMARY KEY,code TEXT NOT NULL UNIQUE,owner_id INTEGER NOT NULL REFERENCES users,
 pet_id INTEGER NOT NULL,pet_snapshot TEXT NOT NULL,type_id INTEGER NOT NULL REFERENCES room_types,room_id INTEGER,
 arrival TEXT NOT NULL,departure TEXT NOT NULL,rate INTEGER NOT NULL CHECK(rate>0),deposit_due INTEGER NOT NULL CHECK(deposit_due>0),
 status TEXT NOT NULL CHECK(status IN ('PENDING','HELD','REJECTED','EXPIRED','CONFIRMED','CANCELLED','NO_SHOW','IN_HOUSE','CHECKED_OUT')),
 created_at INTEGER NOT NULL,hold_until INTEGER,reason TEXT,version INTEGER NOT NULL DEFAULT 1,
 FOREIGN KEY(pet_id,owner_id) REFERENCES pets(id,owner_id),FOREIGN KEY(room_id) REFERENCES rooms(id),
 CHECK(julianday(departure)-julianday(arrival) BETWEEN 1 AND 30),
 CHECK(status!='HELD' OR hold_until IS NOT NULL),
 CHECK(status NOT IN ('HELD','CONFIRMED','IN_HOUSE','CHECKED_OUT') OR room_id IS NOT NULL));
INSERT INTO replacement_bookings SELECT * FROM bookings;
DROP TABLE bookings;
ALTER TABLE replacement_bookings RENAME TO bookings;
CREATE INDEX room_dates ON bookings(room_id,status,arrival,departure);
CREATE INDEX pet_dates ON bookings(pet_id,status,arrival,departure);
CREATE UNIQUE INDEX occupied ON bookings(room_id) WHERE status='IN_HOUSE';
CREATE UNIQUE INDEX resident ON bookings(pet_id) WHERE status='IN_HOUSE';
CREATE UNIQUE INDEX pending ON bookings(pet_id,arrival,departure,type_id) WHERE status='PENDING';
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

ALTER TABLE bookings ADD COLUMN type_label TEXT;
UPDATE bookings SET type_label=(SELECT name FROM room_types WHERE room_types.id=bookings.type_id);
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

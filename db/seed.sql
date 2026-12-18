INSERT INTO room_types(id,name,species,max_grams,rate) VALUES
 (1,'Ổ Mây','DOG',10000,150000),(2,'Nhà Nắng','DOG',30000,220000),(3,'Gác Mèo','CAT',12000,180000);
INSERT INTO rooms(code,type_id) VALUES
 ('M01',1),('M02',1),('M03',1),('M04',1),('M05',1),('M06',1),('M07',1),('M08',1),
 ('N01',2),('N02',2),('N03',2),('N04',2),('N05',2),('N06',2),
 ('G01',3),('G02',3),('G03',3),('G04',3),('G05',3),('G06',3);
INSERT INTO services(name,price) VALUES ('Tắm thơm',100000),('Tỉa lông',150000),('Chơi riêng',50000);

INSERT INTO zones(code,name,species) VALUES
 ('DOG-A','Khu Mây','DOG'),('DOG-B','Khu Vườn','DOG'),
 ('DOG-C','Khu Nắng','DOG'),('DOG-D','Khu Hiên','DOG'),
 ('CAT-A','Khu Trăng','CAT'),('CAT-B','Khu Sao','CAT');
UPDATE rooms SET zone_id=(SELECT id FROM zones WHERE code=CASE
 WHEN rooms.type_id=1 AND rooms.code IN ('M01','M02','M03','M04') THEN 'DOG-A'
 WHEN rooms.type_id=1 AND rooms.code IN ('M05','M06','M07','M08') THEN 'DOG-B'
 WHEN rooms.type_id=2 AND rooms.code IN ('N01','N02','N03') THEN 'DOG-C'
 WHEN rooms.type_id=2 AND rooms.code IN ('N04','N05','N06') THEN 'DOG-D'
 WHEN rooms.type_id=3 AND rooms.code IN ('G01','G02','G03') THEN 'CAT-A'
 WHEN rooms.type_id=3 AND rooms.code IN ('G04','G05','G06') THEN 'CAT-B'
 END AND species=(SELECT species FROM room_types WHERE id=rooms.type_id))
 WHERE zone_id IS NULL;

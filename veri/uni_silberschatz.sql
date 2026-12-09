-- Silberschatz "university" şeması (PDF'teki Make-up soruları bu şemayı kullanıyor) — oyun için örnek veri
CREATE TABLE instructor (
  ID        VARCHAR(5) NOT NULL,
  name      VARCHAR(20),
  dept_name VARCHAR(20),
  salary    DECIMAL(8,2),
  PRIMARY KEY (ID)
);

CREATE TABLE student (
  ID        VARCHAR(5) NOT NULL,
  name      VARCHAR(20),
  dept_name VARCHAR(20),
  tot_cred  INT,
  PRIMARY KEY (ID)
);

CREATE TABLE advisor (
  s_id VARCHAR(5) NOT NULL,
  i_id VARCHAR(5),
  PRIMARY KEY (s_id),
  FOREIGN KEY (s_id) REFERENCES student(ID),
  FOREIGN KEY (i_id) REFERENCES instructor(ID)
);

CREATE TABLE course (
  course_id VARCHAR(8) NOT NULL,
  title     VARCHAR(50),
  dept_name VARCHAR(20),
  credits   INT,
  PRIMARY KEY (course_id)
);

CREATE TABLE section (
  course_id    VARCHAR(8) NOT NULL,
  sec_id       VARCHAR(8) NOT NULL,
  semester     VARCHAR(6) NOT NULL,
  year         INT        NOT NULL,
  building     VARCHAR(15),
  room_no      VARCHAR(7),
  time_slot_id VARCHAR(4),
  PRIMARY KEY (course_id, sec_id, semester, year),
  FOREIGN KEY (course_id) REFERENCES course(course_id)
);

CREATE TABLE teaches (
  ID        VARCHAR(5) NOT NULL,
  course_id VARCHAR(8) NOT NULL,
  sec_id    VARCHAR(8) NOT NULL,
  semester  VARCHAR(6) NOT NULL,
  year      INT        NOT NULL,
  PRIMARY KEY (ID, course_id, sec_id, semester, year),
  FOREIGN KEY (ID) REFERENCES instructor(ID)
);

CREATE TABLE takes (
  ID        VARCHAR(5) NOT NULL,
  course_id VARCHAR(8) NOT NULL,
  sec_id    VARCHAR(8) NOT NULL,
  semester  VARCHAR(6) NOT NULL,
  year      INT        NOT NULL,
  grade     VARCHAR(2),
  PRIMARY KEY (ID, course_id, sec_id, semester, year),
  FOREIGN KEY (ID) REFERENCES student(ID)
);

INSERT INTO instructor VALUES
 ('10101', 'Srinivasan', 'Comp. Sci.', 65000),
 ('12121', 'Wu',         'Finance',    90000),
 ('15151', 'Mozart',     'Music',      40000),
 ('22222', 'Einstein',   'Physics',    95000),
 ('45565', 'Katz',       'Comp. Sci.', 75000),
 ('76543', 'Singh',      'Finance',    80000),
 ('83821', 'Brandt',     'Comp. Sci.', 92000),
 ('98345', 'Kim',        'Elec. Eng.', 80000);

INSERT INTO student VALUES
 ('00128', 'Zhang',    'Comp. Sci.', 7),
 ('12345', 'Shankar',  'Comp. Sci.', 14),
 ('19991', 'Brandt',   'History',    0),
 ('23121', 'Chavez',   'Finance',    3),
 ('44553', 'Peltier',  'Physics',    4),
 ('76543', 'Brown',    'Comp. Sci.', 4),
 ('98988', 'Tanaka',   'Biology',    0);

INSERT INTO advisor VALUES
 ('00128', '45565'),
 ('12345', '10101'),
 ('23121', '76543'),
 ('44553', '22222'),
 ('76543', '45565'),
 ('98988', '98345');

INSERT INTO course VALUES
 ('CS-101',  'Intro. to Computer Science', 'Comp. Sci.', 4),
 ('CS-190',  'Game Design',                'Comp. Sci.', 4),
 ('CS-315',  'Robotics',                   'Comp. Sci.', 3),
 ('CS-347',  'Database System Concepts',   'Comp. Sci.', 3),
 ('FIN-201', 'Investment Banking',         'Finance',    3),
 ('PHY-101', 'Physical Principles',        'Physics',    4),
 ('MU-199',  'Music Video Production',     'Music',      3);

INSERT INTO section VALUES
 ('CS-101',  '1', 'Fall',   2017, 'Packard', '101',  'H'),
 ('CS-190',  '1', 'Spring', 2017, 'Taylor',  '3128', 'E'),
 ('CS-190',  '2', 'Spring', 2017, 'Taylor',  '3128', 'A'),
 ('CS-315',  '1', 'Spring', 2018, 'Watson',  '120',  'D'),
 ('CS-347',  '1', 'Fall',   2017, 'Taylor',  '3128', 'A'),
 ('FIN-201', '1', 'Spring', 2018, 'Packard', '101',  'B'),
 ('PHY-101', '1', 'Fall',   2017, 'Watson',  '100',  'A'),
 ('MU-199',  '1', 'Spring', 2018, 'Packard', '101',  'D'),
 ('CS-101',  '2', 'Spring', 2018, 'Packard', '101',  'D');

INSERT INTO teaches VALUES
 ('10101', 'CS-101',  '1', 'Fall',   2017),
 ('10101', 'CS-315',  '1', 'Spring', 2018),
 ('10101', 'CS-347',  '1', 'Fall',   2017),
 ('45565', 'CS-101',  '2', 'Spring', 2018),
 ('83821', 'CS-190',  '1', 'Spring', 2017),
 ('83821', 'CS-190',  '2', 'Spring', 2017),
 ('76543', 'FIN-201', '1', 'Spring', 2018),
 ('22222', 'PHY-101', '1', 'Fall',   2017),
 ('15151', 'MU-199',  '1', 'Spring', 2018);

INSERT INTO takes VALUES
 ('00128', 'CS-101',  '1', 'Fall',   2017, 'A'),
 ('00128', 'CS-347',  '1', 'Fall',   2017, 'A-'),
 ('12345', 'CS-101',  '1', 'Fall',   2017, 'C'),
 ('12345', 'CS-190',  '2', 'Spring', 2017, 'A'),
 ('12345', 'CS-315',  '1', 'Spring', 2018, 'A'),
 ('12345', 'CS-347',  '1', 'Fall',   2017, 'A'),
 ('23121', 'FIN-201', '1', 'Spring', 2018, 'C+'),
 ('44553', 'PHY-101', '1', 'Fall',   2017, 'B-'),
 ('76543', 'CS-101',  '2', 'Spring', 2018, 'A'),
 ('98988', 'MU-199',  '1', 'Spring', 2018, NULL);

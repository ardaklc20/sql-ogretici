-- UNIVERSITY veritabanı (Elmasri & Navathe, Şekil 1.2) — kitaptaki veri + oyun için eklenen satırlar
CREATE TABLE STUDENT (
  Name           VARCHAR(20),
  Student_number INT NOT NULL,
  Class          INT,
  Major          VARCHAR(10),
  PRIMARY KEY (Student_number)
);

CREATE TABLE COURSE (
  Course_name   VARCHAR(30),
  Course_number VARCHAR(10) NOT NULL,
  Credit_hours  INT,
  Department    VARCHAR(10),
  PRIMARY KEY (Course_number)
);

CREATE TABLE PREREQUISITE (
  Course_number       VARCHAR(10) NOT NULL,
  Prerequisite_number VARCHAR(10) NOT NULL,
  PRIMARY KEY (Course_number, Prerequisite_number),
  FOREIGN KEY (Course_number) REFERENCES COURSE(Course_number),
  FOREIGN KEY (Prerequisite_number) REFERENCES COURSE(Course_number)
);

CREATE TABLE SECTION (
  Section_identifier INT NOT NULL,
  Course_number      VARCHAR(10),
  Semester           VARCHAR(10),
  Year               INT,
  Instructor         VARCHAR(20),
  PRIMARY KEY (Section_identifier),
  FOREIGN KEY (Course_number) REFERENCES COURSE(Course_number)
);

CREATE TABLE GRADE_REPORT (
  Student_number     INT NOT NULL,
  Section_identifier INT NOT NULL,
  Grade              CHAR(1),
  PRIMARY KEY (Student_number, Section_identifier),
  FOREIGN KEY (Student_number) REFERENCES STUDENT(Student_number),
  FOREIGN KEY (Section_identifier) REFERENCES SECTION(Section_identifier)
);

INSERT INTO STUDENT VALUES
 ('Smith',   17, 1, 'CS'),
 ('Brown',    8, 2, 'CS'),
 ('Johnson', 21, 3, 'MATH'),
 ('Lee',     25, 1, 'MATH'),
 ('Garcia',  30, 4, 'CS'),
 ('Taylor',  33, 2, 'CS');

INSERT INTO COURSE VALUES
 ('Intro to Computer Science', 'CS1310',   4, 'CS'),
 ('Data Structures',           'CS3320',   4, 'CS'),
 ('Discrete Mathematics',      'MATH2410', 3, 'MATH'),
 ('Database',                  'CS3380',   3, 'CS'),
 ('Calculus I',                'MATH1410', 3, 'MATH'),
 ('Statistics',                'STAT2200', 3, 'STAT');

INSERT INTO PREREQUISITE VALUES
 ('CS3380', 'CS3320'),
 ('CS3380', 'MATH2410'),
 ('CS3320', 'CS1310'),
 ('MATH2410', 'MATH1410');

INSERT INTO SECTION VALUES
 (85,  'MATH2410', 'Fall',   7, 'King'),
 (92,  'CS1310',   'Fall',   7, 'Anderson'),
 (102, 'CS3320',   'Spring', 8, 'Knuth'),
 (112, 'MATH2410', 'Fall',   8, 'Chang'),
 (119, 'CS1310',   'Fall',   8, 'Anderson'),
 (135, 'CS3380',   'Fall',   8, 'Stone'),
 (145, 'CS3380',   'Fall',   7, 'Knuth'),
 (150, 'CS1310',   'Spring', 8, 'Anderson'),
 (155, 'MATH1410', 'Fall',   7, 'King');

INSERT INTO GRADE_REPORT VALUES
 (17, 112, 'B'),
 (17, 119, 'C'),
 (8,   85, 'A'),
 (8,   92, 'A'),
 (8,  102, 'B'),
 (8,  135, 'A'),
 (21,  92, 'C'),
 (21, 150, 'B'),
 (21, 135, 'B'),
 (25,  85, 'A'),
 (25, 155, 'A'),
 (33, 102, 'C'),
 (33, 145, 'B');

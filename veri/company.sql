-- COMPANY veritabanı (Elmasri & Navathe, Şekil 5.5 / 5.6) — kitaptaki veri + oyun için eklenen satırlar
CREATE TABLE EMPLOYEE (
  Fname     VARCHAR(15) NOT NULL,
  Minit     CHAR(1),
  Lname     VARCHAR(15) NOT NULL,
  Ssn       CHAR(9)     NOT NULL,
  Bdate     DATE,
  Address   VARCHAR(30),
  Sex       CHAR(1),
  Salary    DECIMAL(10,2),
  Super_ssn CHAR(9),
  Dno       INT,
  PRIMARY KEY (Ssn),
  FOREIGN KEY (Super_ssn) REFERENCES EMPLOYEE(Ssn),
  FOREIGN KEY (Dno) REFERENCES DEPARTMENT(Dnumber)
);

CREATE TABLE DEPARTMENT (
  Dname          VARCHAR(15) NOT NULL,
  Dnumber        INT         NOT NULL,
  Mgr_ssn        CHAR(9),
  Mgr_start_date DATE,
  PRIMARY KEY (Dnumber),
  FOREIGN KEY (Mgr_ssn) REFERENCES EMPLOYEE(Ssn)
);

CREATE TABLE DEPT_LOCATIONS (
  Dnumber   INT         NOT NULL,
  Dlocation VARCHAR(15) NOT NULL,
  PRIMARY KEY (Dnumber, Dlocation),
  FOREIGN KEY (Dnumber) REFERENCES DEPARTMENT(Dnumber)
);

CREATE TABLE PROJECT (
  Pname     VARCHAR(15) NOT NULL,
  Pnumber   INT         NOT NULL,
  Plocation VARCHAR(15),
  Dnum      INT,
  PRIMARY KEY (Pnumber),
  FOREIGN KEY (Dnum) REFERENCES DEPARTMENT(Dnumber)
);

CREATE TABLE WORKS_ON (
  Essn  CHAR(9) NOT NULL,
  Pno   INT     NOT NULL,
  Hours DECIMAL(3,1),
  PRIMARY KEY (Essn, Pno),
  FOREIGN KEY (Essn) REFERENCES EMPLOYEE(Ssn),
  FOREIGN KEY (Pno) REFERENCES PROJECT(Pnumber)
);

CREATE TABLE DEPENDENT (
  Essn           CHAR(9)     NOT NULL,
  Dependent_name VARCHAR(15) NOT NULL,
  Sex            CHAR(1),
  Bdate          DATE,
  Relationship   VARCHAR(8),
  PRIMARY KEY (Essn, Dependent_name),
  FOREIGN KEY (Essn) REFERENCES EMPLOYEE(Ssn)
);

INSERT INTO EMPLOYEE VALUES
 ('John',     'B', 'Smith',   '123456789', '1965-01-09', '731 Fondren, Houston, TX',  'M', 30000, '333445555', 5),
 ('Franklin', 'T', 'Wong',    '333445555', '1955-12-08', '638 Voss, Houston, TX',     'M', 40000, '888665555', 5),
 ('Alicia',   'J', 'Zelaya',  '999887777', '1968-01-19', '3321 Castle, Spring, TX',   'F', 25000, '987654321', 4),
 ('Jennifer', 'S', 'Wallace', '987654321', '1941-06-20', '291 Berry, Bellaire, TX',   'F', 43000, '888665555', 4),
 ('Ramesh',   'K', 'Narayan', '666884444', '1962-09-15', '975 Fire Oak, Humble, TX',  'M', 38000, '333445555', 5),
 ('Joyce',    'A', 'English', '453453453', '1972-07-31', '5631 Rice, Houston, TX',    'F', 25000, '333445555', 5),
 ('Ahmad',    'V', 'Jabbar',  '987987987', '1969-03-29', '980 Dallas, Houston, TX',   'M', 25000, '987654321', 4),
 ('James',    'E', 'Borg',    '888665555', '1937-11-10', '450 Stone, Houston, TX',    'M', 55000, NULL,        1),
 ('Kim',      'L', 'Hartley', '111222333', '1972-07-31', '12 Main, Dallas, TX',       'F', 52000, '123456789', 5),
 ('Tom',      'R', 'Baker',   '222333444', '1980-12-02', '88 Elm, Austin, TX',        'M', 35000, '123456789', 5),
 ('Sara',     'M', 'Novak',   '444555666', '1985-04-12', '17 Pine, Houston, TX',      'F', 28000, '555666777', 7),
 ('Peter',    'D', 'Quinn',   '555666777', '1978-08-21', '9 Oak, Stafford, TX',       'M', 47000, '888665555', 1),
 ('Lisa',     'K', 'Moore',   '777888999', '1990-02-14', '300 Bay, Houston, TX',      'F', 900,   '555666777', 7);

INSERT INTO DEPARTMENT VALUES
 ('Research',       5, '333445555', '1988-05-22'),
 ('Administration', 4, '987654321', '1995-01-01'),
 ('Headquarters',   1, '888665555', '1981-06-19'),
 ('Marketing',      7, '555666777', '2010-03-01');

INSERT INTO DEPT_LOCATIONS VALUES
 (1, 'Houston'), (4, 'Stafford'), (4, 'Houston'),
 (5, 'Bellaire'), (5, 'Sugarland'), (5, 'Houston'), (7, 'Dallas');

INSERT INTO PROJECT VALUES
 ('ProductX',        1,  'Bellaire',  5),
 ('ProductY',        2,  'Sugarland', 5),
 ('ProductZ',        3,  'Houston',   5),
 ('Computerization', 10, 'Stafford',  4),
 ('Reorganization',  20, 'Houston',   1),
 ('Newbenefits',     30, 'Stafford',  4);

INSERT INTO WORKS_ON VALUES
 ('123456789', 1, 32.5), ('123456789', 2, 7.5),
 ('666884444', 3, 40.0),
 ('453453453', 1, 20.0), ('453453453', 2, 20.0),
 ('333445555', 2, 10.0), ('333445555', 3, 10.0), ('333445555', 10, 10.0), ('333445555', 20, 20.0),
 ('999887777', 30, 30.0), ('999887777', 10, 10.0),
 ('987987987', 10, 35.0), ('987987987', 30, 5.0),
 ('987654321', 30, 20.0), ('987654321', 20, 15.0),
 ('888665555', 20, NULL),
 ('111222333', 1, 10.0), ('111222333', 2, 10.0), ('111222333', 3, 20.0),
 ('111222333', 10, 8.0), ('111222333', 20, 6.0), ('111222333', 30, 6.0),
 ('222333444', 1, 15.0), ('222333444', 3, 32.0),
 ('444555666', 20, 12.0), ('444555666', 3, 5.0),
 ('555666777', 30, 4.0);

INSERT INTO DEPENDENT VALUES
 ('333445555', 'Alice',     'F', '1986-04-05', 'Daughter'),
 ('333445555', 'Theodore',  'M', '1983-10-25', 'Son'),
 ('333445555', 'Joy',       'F', '1958-05-03', 'Spouse'),
 ('987654321', 'Abner',     'M', '1942-02-28', 'Spouse'),
 ('123456789', 'Michael',   'M', '1988-01-04', 'Son'),
 ('123456789', 'Alice',     'F', '1988-12-30', 'Daughter'),
 ('123456789', 'Elizabeth', 'F', '1967-05-05', 'Spouse'),
 ('987987987', 'Ahmad',     'M', '1995-06-10', 'Son'),
 ('987987987', 'Leila',     'F', '1998-09-01', 'Daughter'),
 ('453453453', 'Margaret',  'F', '1945-03-03', 'Parent');

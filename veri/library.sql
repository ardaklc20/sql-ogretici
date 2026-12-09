-- LIBRARY veritabanı (Elmasri & Navathe, Şekil 8.14) — oyun için örnek veri
CREATE TABLE PUBLISHER (
  Name    VARCHAR(20) NOT NULL,
  Address VARCHAR(30),
  Phone   VARCHAR(15),
  PRIMARY KEY (Name)
);

CREATE TABLE BOOK (
  Book_id        INT NOT NULL,
  Title          VARCHAR(40),
  Publisher_name VARCHAR(20),
  PRIMARY KEY (Book_id),
  FOREIGN KEY (Publisher_name) REFERENCES PUBLISHER(Name)
);

CREATE TABLE BOOK_AUTHORS (
  Book_id     INT NOT NULL,
  Author_name VARCHAR(30) NOT NULL,
  PRIMARY KEY (Book_id, Author_name),
  FOREIGN KEY (Book_id) REFERENCES BOOK(Book_id)
);

CREATE TABLE LIBRARY_BRANCH (
  Branch_id   INT NOT NULL,
  Branch_name VARCHAR(20),
  Address     VARCHAR(30),
  PRIMARY KEY (Branch_id)
);

CREATE TABLE BOOK_COPIES (
  Book_id      INT NOT NULL,
  Branch_id    INT NOT NULL,
  No_of_copies INT,
  PRIMARY KEY (Book_id, Branch_id),
  FOREIGN KEY (Book_id) REFERENCES BOOK(Book_id),
  FOREIGN KEY (Branch_id) REFERENCES LIBRARY_BRANCH(Branch_id)
);

CREATE TABLE BORROWER (
  Card_no INT NOT NULL,
  Name    VARCHAR(30),
  Address VARCHAR(30),
  Phone   VARCHAR(15),
  PRIMARY KEY (Card_no)
);

CREATE TABLE BOOK_LOANS (
  Book_id   INT NOT NULL,
  Branch_id INT NOT NULL,
  Card_no   INT NOT NULL,
  Date_out  DATE,
  Due_date  DATE,
  PRIMARY KEY (Book_id, Branch_id, Card_no),
  FOREIGN KEY (Book_id) REFERENCES BOOK(Book_id),
  FOREIGN KEY (Branch_id) REFERENCES LIBRARY_BRANCH(Branch_id),
  FOREIGN KEY (Card_no) REFERENCES BORROWER(Card_no)
);

INSERT INTO PUBLISHER VALUES
 ('McGraw-Hill', 'New York', '212-555-0100'),
 ('Pearson',     'London',   '44-20-555-0101'),
 ('Penguin',     'London',   NULL),
 ('Scribner',    'New York', '212-555-0102'),
 ('Doubleday',   'New York', NULL),
 ('Orbit',       'Boston',   '617-555-0103');

INSERT INTO BOOK VALUES
 (1,  'Database Systems',        'McGraw-Hill'),
 (2,  'Operating Systems',       'McGraw-Hill'),
 (3,  'Algorithms',              'Pearson'),
 (4,  'Computer Networks',       'Pearson'),
 (5,  'The Shining',             'Doubleday'),
 (6,  'It',                      'Scribner'),
 (7,  'Misery',                  'Scribner'),
 (8,  'Animal Farm',             'Penguin'),
 (9,  '1984',                    'Penguin'),
 (10, 'Clean Code',              'Pearson'),
 (11, 'Artificial Intelligence', 'Pearson');

INSERT INTO BOOK_AUTHORS VALUES
 (1, 'Abraham Silberschatz'), (1, 'Henry Korth'),
 (2, 'Andrew Tanenbaum'),
 (3, 'Thomas Cormen'), (3, 'Charles Leiserson'),
 (4, 'Andrew Tanenbaum'),
 (5, 'Stephen King'), (6, 'Stephen King'), (7, 'Stephen King'),
 (8, 'George Orwell'), (9, 'George Orwell'),
 (10, 'Robert Martin'),
 (11, 'Alan Smith'), (11, 'Anna Lee');

INSERT INTO LIBRARY_BRANCH VALUES
 (1, 'Central',    '100 Main St'),
 (2, 'Downtown',   '200 Elm St'),
 (3, 'Uptown',     '300 Oak St'),
 (4, 'Sharpstown', '400 Pine St');

INSERT INTO BOOK_COPIES VALUES
 (1, 1, 6), (1, 2, 3), (1, 3, 2), (1, 4, 1),
 (2, 1, 4), (2, 2, 2),
 (3, 1, 8), (3, 3, 5),
 (4, 2, 3),
 (5, 1, 7), (5, 2, 4),
 (6, 1, 2), (6, 4, 3),
 (7, 3, 2),
 (8, 2, 6), (8, 4, 2),
 (9, 1, 3),
 (11, 3, 1);

INSERT INTO BORROWER VALUES
 (101, 'Alice Walker', '100 Main St',  '555-1001'),
 (102, 'Brian Cox',    '12 Lake Rd',   '555-1002'),
 (103, 'Chloe Kim',    '12 Lake Rd',   '555-1003'),
 (104, 'David Park',   '45 Hill St',   '555-1004'),
 (105, 'Ella Stone',   '78 River Ave', '555-1005'),
 (106, 'Frank Hale',   '90 Bay St',    '555-1006');

INSERT INTO BOOK_LOANS VALUES
 (1,  1, 101, '2024-01-05', '2024-01-19'),
 (5,  1, 101, '2024-02-01', '2024-02-15'),
 (6,  1, 101, '2024-02-10', '2024-02-24'),
 (1,  1, 102, '2024-01-10', '2024-01-24'),
 (1,  2, 102, '2024-03-01', '2024-03-15'),
 (2,  2, 102, '2024-03-05', '2024-03-19'),
 (3,  1, 102, '2023-11-20', '2023-12-04'),
 (8,  2, 102, '2024-04-01', '2024-04-15'),
 (5,  2, 102, '2024-04-10', '2024-04-24'),
 (9,  1, 103, '2023-12-15', '2023-12-29'),
 (6,  1, 103, '2024-05-02', '2024-05-16'),
 (7,  3, 104, '2024-06-01', '2024-06-15'),
 (3,  3, 104, '2024-06-03', '2024-06-17'),
 (11, 3, 104, '2024-06-05', '2024-06-19'),
 (5,  1, 105, '2024-07-01', '2024-07-15'),
 (1,  3, 105, '2024-07-03', '2024-07-17');

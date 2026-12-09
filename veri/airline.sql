-- AIRLINE veritabanı (Elmasri & Navathe, Şekil 5.8) — oyun için örnek veri
CREATE TABLE AIRPORT (
  Airport_code CHAR(3) NOT NULL,
  Name         VARCHAR(40),
  City         VARCHAR(20),
  State        VARCHAR(20),
  PRIMARY KEY (Airport_code)
);

CREATE TABLE FLIGHT (
  Flight_number VARCHAR(6) NOT NULL,
  Airline       VARCHAR(20),
  Weekdays      VARCHAR(60),
  PRIMARY KEY (Flight_number)
);

CREATE TABLE FLIGHT_LEG (
  Flight_number            VARCHAR(6) NOT NULL,
  Leg_number               INT        NOT NULL,
  Departure_airport_code   CHAR(3),
  Scheduled_departure_time TIME,
  Arrival_airport_code     CHAR(3),
  Scheduled_arrival_time   TIME,
  PRIMARY KEY (Flight_number, Leg_number),
  FOREIGN KEY (Flight_number) REFERENCES FLIGHT(Flight_number),
  FOREIGN KEY (Departure_airport_code) REFERENCES AIRPORT(Airport_code),
  FOREIGN KEY (Arrival_airport_code) REFERENCES AIRPORT(Airport_code)
);

CREATE TABLE LEG_INSTANCE (
  Flight_number             VARCHAR(6) NOT NULL,
  Leg_number                INT        NOT NULL,
  Date                      DATE       NOT NULL,
  Number_of_available_seats INT,
  Airplane_id               INT,
  Departure_airport_code    CHAR(3),
  Departure_time            TIME,
  Arrival_airport_code      CHAR(3),
  Arrival_time              TIME,
  PRIMARY KEY (Flight_number, Leg_number, Date),
  FOREIGN KEY (Flight_number, Leg_number) REFERENCES FLIGHT_LEG(Flight_number, Leg_number),
  FOREIGN KEY (Airplane_id) REFERENCES AIRPLANE(Airplane_id),
  FOREIGN KEY (Departure_airport_code) REFERENCES AIRPORT(Airport_code),
  FOREIGN KEY (Arrival_airport_code) REFERENCES AIRPORT(Airport_code)
);

CREATE TABLE FARE (
  Flight_number VARCHAR(6) NOT NULL,
  Fare_code     VARCHAR(3) NOT NULL,
  Amount        DECIMAL(8,2),
  Restrictions  VARCHAR(30),
  PRIMARY KEY (Flight_number, Fare_code),
  FOREIGN KEY (Flight_number) REFERENCES FLIGHT(Flight_number)
);

CREATE TABLE AIRPLANE_TYPE (
  Airplane_type_name VARCHAR(20) NOT NULL,
  Max_seats          INT,
  Company            VARCHAR(20),
  PRIMARY KEY (Airplane_type_name)
);

CREATE TABLE CAN_LAND (
  Airplane_type_name VARCHAR(20) NOT NULL,
  Airport_code       CHAR(3)     NOT NULL,
  PRIMARY KEY (Airplane_type_name, Airport_code),
  FOREIGN KEY (Airplane_type_name) REFERENCES AIRPLANE_TYPE(Airplane_type_name),
  FOREIGN KEY (Airport_code) REFERENCES AIRPORT(Airport_code)
);

CREATE TABLE AIRPLANE (
  Airplane_id           INT NOT NULL,
  Total_number_of_seats INT,
  Airplane_type         VARCHAR(20),
  PRIMARY KEY (Airplane_id),
  FOREIGN KEY (Airplane_type) REFERENCES AIRPLANE_TYPE(Airplane_type_name)
);

CREATE TABLE SEAT_RESERVATION (
  Flight_number  VARCHAR(6) NOT NULL,
  Leg_number     INT        NOT NULL,
  Date           DATE       NOT NULL,
  Seat_number    VARCHAR(4) NOT NULL,
  Customer_name  VARCHAR(30),
  Customer_phone VARCHAR(15),
  PRIMARY KEY (Flight_number, Leg_number, Date, Seat_number),
  FOREIGN KEY (Flight_number, Leg_number, Date) REFERENCES LEG_INSTANCE(Flight_number, Leg_number, Date)
);

INSERT INTO AIRPORT VALUES
 ('JFK', 'John F. Kennedy International',   'New York',      'New York'),
 ('LGA', 'LaGuardia',                       'New York',      'New York'),
 ('LAX', 'Los Angeles International',       'Los Angeles',   'California'),
 ('SFO', 'San Francisco International',     'San Francisco', 'California'),
 ('SAN', 'San Diego International',         'San Diego',     'California'),
 ('IAH', 'George Bush Intercontinental',    'Houston',       'Texas'),
 ('HOU', 'William P. Hobby',                'Houston',       'Texas'),
 ('DFW', 'Dallas Fort Worth International', 'Dallas',        'Texas'),
 ('ATL', 'Hartsfield-Jackson Atlanta',      'Atlanta',       'Georgia'),
 ('ORD', 'OHare International',             'Chicago',       'Illinois'),
 ('MIA', 'Miami International',             'Miami',         'Florida'),
 ('BOS', 'Logan International',             'Boston',        'Massachusetts');

INSERT INTO FLIGHT VALUES
 ('DL100', 'Delta',     'Monday,Wednesday,Friday'),
 ('DL200', 'Delta',     'Monday,Tuesday'),
 ('DL300', 'Delta',     'Sunday'),
 ('DL400', 'Delta',     'Friday'),
 ('AA100', 'American',  'Monday,Sunday'),
 ('AA200', 'American',  'Tuesday,Thursday'),
 ('AA300', 'American',  'Saturday,Sunday'),
 ('AA400', 'American',  'Wednesday'),
 ('UA100', 'United',    'Monday,Wednesday'),
 ('UA200', 'United',    'Friday,Sunday'),
 ('UA300', 'United',    'Thursday'),
 ('SW100', 'Southwest', 'Monday,Tuesday,Wednesday,Thursday,Friday'),
 ('SW200', 'Southwest', 'Saturday');

INSERT INTO FLIGHT_LEG VALUES
 ('DL100', 1, 'JFK', '08:00', 'ATL', '10:30'),
 ('DL100', 2, 'ATL', '11:30', 'LAX', '13:45'),
 ('DL200', 1, 'ATL', '09:00', 'MIA', '10:50'),
 ('DL300', 1, 'SAN', '06:00', 'SFO', '07:30'),
 ('DL300', 2, 'SFO', '08:30', 'LAX', '10:00'),
 ('DL300', 3, 'LAX', '11:00', 'JFK', '19:30'),
 ('DL400', 1, 'DFW', '10:00', 'JFK', '14:00'),
 ('AA100', 1, 'DFW', '07:00', 'JFK', '11:30'),
 ('AA100', 2, 'JFK', '12:30', 'BOS', '13:45'),
 ('AA200', 1, 'DFW', '14:00', 'LAX', '15:30'),
 ('AA300', 1, 'IAH', '10:00', 'HOU', '10:45'),
 ('AA300', 2, 'HOU', '12:00', 'DFW', '13:00'),
 ('AA400', 1, 'DFW', '09:00', 'MIA', '12:00'),
 ('UA100', 1, 'ORD', '07:30', 'JFK', '10:30'),
 ('UA100', 2, 'JFK', '11:30', 'LGA', '12:15'),
 ('UA200', 1, 'SFO', '09:00', 'ORD', '15:00'),
 ('UA200', 2, 'ORD', '16:00', 'ATL', '19:00'),
 ('SW100', 1, 'HOU', '06:30', 'DFW', '07:30'),
 ('SW100', 2, 'DFW', '08:30', 'ATL', '11:30'),
 ('SW200', 1, 'IAH', '17:00', 'DFW', '18:00');

INSERT INTO AIRPLANE_TYPE VALUES
 ('Boeing 737',        189, 'Boeing'),
 ('Boeing 777',        396, 'Boeing'),
 ('Airbus A320',       180, 'Airbus'),
 ('Airbus A380',       853, 'Airbus'),
 ('Embraer E175',       88, 'Embraer'),
 ('Bombardier CRJ900',  90, 'Bombardier');

INSERT INTO CAN_LAND VALUES
 ('Boeing 737', 'JFK'), ('Boeing 777', 'JFK'), ('Airbus A320', 'JFK'), ('Airbus A380', 'JFK'), ('Embraer E175', 'JFK'), ('Bombardier CRJ900', 'JFK'),
 ('Boeing 737', 'LAX'), ('Boeing 777', 'LAX'), ('Airbus A320', 'LAX'), ('Embraer E175', 'LAX'),
 ('Boeing 737', 'SFO'), ('Boeing 777', 'SFO'), ('Airbus A320', 'SFO'),
 ('Boeing 737', 'SAN'), ('Airbus A320', 'SAN'), ('Embraer E175', 'SAN'),
 ('Boeing 737', 'IAH'), ('Boeing 777', 'IAH'), ('Airbus A320', 'IAH'), ('Embraer E175', 'IAH'),
 ('Boeing 737', 'HOU'), ('Embraer E175', 'HOU'), ('Bombardier CRJ900', 'HOU'),
 ('Boeing 737', 'DFW'), ('Boeing 777', 'DFW'), ('Airbus A320', 'DFW'), ('Bombardier CRJ900', 'DFW'),
 ('Boeing 737', 'ATL'), ('Boeing 777', 'ATL'), ('Airbus A320', 'ATL'), ('Embraer E175', 'ATL'), ('Bombardier CRJ900', 'ATL'),
 ('Boeing 737', 'ORD'), ('Airbus A320', 'ORD'), ('Bombardier CRJ900', 'ORD'),
 ('Boeing 737', 'MIA'), ('Boeing 777', 'MIA'), ('Airbus A320', 'MIA'),
 ('Boeing 737', 'LGA'), ('Airbus A320', 'LGA');

INSERT INTO AIRPLANE VALUES
 (1, 189, 'Boeing 737'),
 (2, 175, 'Boeing 737'),
 (3, 396, 'Boeing 777'),
 (4, 350, 'Boeing 777'),
 (5, 180, 'Airbus A320'),
 (6, 160, 'Airbus A320'),
 (7, 853, 'Airbus A380'),
 (8,  88, 'Embraer E175'),
 (9,  90, 'Bombardier CRJ900'),
 (10, 76, 'Embraer E175'),
 (11,  4, 'Bombardier CRJ900');

INSERT INTO LEG_INSTANCE VALUES
 ('DL100', 1, '2024-01-01',  40,  1, 'JFK', '08:05', 'ATL', '10:35'),
 ('DL100', 2, '2024-01-01',  30,  1, 'ATL', '11:30', 'LAX', '13:50'),
 ('DL100', 1, '2024-01-02', 120,  2, 'JFK', '08:00', 'ATL', '10:30'),
 ('DL100', 2, '2024-01-02', 110,  2, 'ATL', '11:40', 'LAX', '13:55'),
 ('DL200', 1, '2024-01-01',  60,  5, 'ATL', '09:00', 'MIA', '10:50'),
 ('DL200', 1, '2024-01-03',  95,  5, 'ATL', '09:20', 'MIA', '11:05'),
 ('DL300', 1, '2024-01-02', 150,  6, 'SAN', '06:00', 'SFO', '07:30'),
 ('DL300', 2, '2024-01-02', 140,  6, 'SFO', '08:30', 'LAX', '10:00'),
 ('DL300', 3, '2024-01-02', 130,  6, 'LAX', '11:00', 'JFK', '19:30'),
 ('DL400', 1, '2023-12-31',  55,  2, 'HOU', '10:00', 'JFK', '14:00'),
 ('AA100', 1, '2024-01-01', 200,  3, 'DFW', '07:00', 'JFK', '11:30'),
 ('AA100', 2, '2024-01-01', 190,  3, 'JFK', '12:30', 'BOS', '13:45'),
 ('AA100', 1, '2024-01-03', 210,  3, 'DFW', '07:10', 'JFK', '11:40'),
 ('AA200', 1, '2024-01-01',  45,  7, 'DFW', '14:00', 'LAX', '15:30'),
 ('AA300', 1, '2024-01-02',  70,  8, 'IAH', '10:00', 'HOU', '10:45'),
 ('AA300', 2, '2024-01-02',  65,  8, 'HOU', '12:00', 'DFW', '13:00'),
 ('AA400', 1, '2024-01-03', 100,  1, 'DFW', '09:00', 'MIA', '12:00'),
 ('UA100', 1, '2024-01-01',   3, 11, 'ORD', '07:30', 'JFK', '10:30'),
 ('UA100', 2, '2024-01-01', 100,  4, 'JFK', '11:30', 'LGA', '12:15'),
 ('UA200', 1, '2024-01-02', 160,  4, 'SFO', '10:00', 'ORD', '16:00'),
 ('UA200', 2, '2024-01-02', 150,  4, 'ORD', '17:00', 'ATL', '20:00'),
 ('SW100', 1, '2024-01-01',  20,  2, 'HOU', '06:30', 'DFW', '07:30'),
 ('SW100', 2, '2024-01-01',  25,  2, 'DFW', '08:30', 'ATL', '11:30'),
 ('SW100', 1, '2024-01-02',  80,  1, 'HOU', '06:45', 'DFW', '07:45'),
 ('SW100', 2, '2024-01-02',  85,  1, 'DFW', '08:30', 'ATL', '11:30'),
 ('SW100', 1, '2024-01-03',  90,  1, 'HOU', '06:30', 'DFW', '07:30'),
 ('SW100', 2, '2024-01-03',  88,  1, 'DFW', '08:30', 'ATL', '11:30'),
 ('SW200', 1, '2024-01-03', 140,  9, 'IAH', '17:00', 'DFW', '18:00');

INSERT INTO FARE VALUES
 ('DL100', 'Y',  450, 'Refundable'),
 ('DL100', 'B',  300, 'Non-refundable'),
 ('DL100', 'F', 1200, 'First class'),
 ('DL200', 'Y',  250, 'Refundable'),
 ('DL200', 'B',  180, 'Non-refundable'),
 ('DL300', 'Y',  520, 'Refundable'),
 ('DL300', 'F',  980, 'First class'),
 ('DL400', 'Y',  600, 'Refundable'),
 ('AA100', 'Y',  700, 'Refundable'),
 ('AA100', 'B',  550, 'Non-refundable'),
 ('AA200', 'Y',  400, 'Refundable'),
 ('AA300', 'Y',  150, 'Non-refundable'),
 ('AA400', 'Y',  320, 'Refundable'),
 ('UA100', 'Y',  380, 'Refundable'),
 ('UA100', 'B',  290, 'Non-refundable'),
 ('UA200', 'Y',  650, 'Refundable'),
 ('UA200', 'F', 1500, 'First class'),
 ('UA300', 'Y',  420, 'Refundable'),
 ('SW100', 'Y',  120, 'Non-refundable'),
 ('SW100', 'B',   99, 'Web only'),
 ('SW200', 'Y',  140, 'Non-refundable');

INSERT INTO SEAT_RESERVATION VALUES
 ('DL100', 1, '2024-01-01', '1A', 'John Doe',    '555-0101'),
 ('DL100', 1, '2024-01-01', '1B', 'Mary Clark',  '555-0102'),
 ('DL100', 1, '2024-01-01', '2A', 'Tom Clark',   '555-0102'),
 ('DL100', 1, '2024-01-01', '2B', 'Alice Brown', '555-0103'),
 ('DL100', 1, '2024-01-01', '3A', 'Bob White',   '555-0104'),
 ('DL100', 1, '2024-01-01', '3B', 'Carol King',  '555-0105'),
 ('DL100', 2, '2024-01-01', '1A', 'John Doe',    '555-0101'),
 ('DL100', 2, '2024-01-01', '1B', 'Mary Clark',  '555-0102'),
 ('DL100', 2, '2024-01-01', '4C', 'Dan Green',   '555-0106'),
 ('DL100', 1, '2024-01-02', '5A', 'Alice Brown', '555-0103'),
 ('DL100', 1, '2024-01-02', '5B', 'Eve Black',   '555-0107'),
 ('DL200', 1, '2024-01-01', '7A', 'John Doe',    '555-0101'),
 ('DL200', 1, '2024-01-01', '7B', 'Bob White',   '555-0104'),
 ('DL300', 1, '2024-01-02', '1A', 'John Doe',    '555-0101'),
 ('DL300', 1, '2024-01-02', '1C', 'Frank Moss',  '555-0108'),
 ('DL300', 3, '2024-01-02', '2C', 'Frank Moss',  '555-0108'),
 ('DL400', 1, '2023-12-31', '3C', 'John Doe',    '555-0101'),
 ('DL400', 1, '2023-12-31', '3D', 'Carol King',  '555-0105'),
 ('AA100', 1, '2024-01-01', '4A', 'Alice Brown', '555-0103'),
 ('AA100', 1, '2024-01-01', '4B', 'Grace Hill',  '555-0109'),
 ('AA200', 1, '2024-01-01', '9A', 'Bob White',   '555-0104'),
 ('AA200', 1, '2024-01-01', '9B', 'Henry Adams', '555-0110'),
 ('AA300', 1, '2024-01-02', '6A', 'Emma Clark',  '555-0111'),
 ('UA200', 1, '2024-01-02', '6B', 'Emma Clark',  '555-0111'),
 ('UA100', 1, '2024-01-01', '1A', 'Ivan Petrov', '555-0112'),
 ('UA100', 1, '2024-01-01', '1B', 'Julia Stone', '555-0113'),
 ('UA100', 1, '2024-01-01', '1C', 'Kevin Lee',   '555-0114'),
 ('UA100', 1, '2024-01-01', '1D', 'Laura Diaz',  '555-0115'),
 ('UA100', 1, '2024-01-01', '2A', 'Mike Ross',   '555-0116'),
 ('UA100', 2, '2024-01-01', '3A', 'Alice Brown', '555-0103'),
 ('SW100', 1, '2024-01-01', '8A', 'Bob White',   '555-0104'),
 ('SW100', 2, '2024-01-02', '8B', 'Grace Hill',  '555-0109');

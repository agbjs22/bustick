DROP DATABASE IF EXISTS bustick_db;
CREATE DATABASE bustick_db;
USE bustick_db;

CREATE TABLE admins (
  id INT PRIMARY KEY AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(100) NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE customers (
  id INT PRIMARY KEY AUTO_INCREMENT,
  customer_name VARCHAR(100) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  phone VARCHAR(20) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE buses (
  id VARCHAR(20) PRIMARY KEY,
  bus_number VARCHAR(20) NOT NULL UNIQUE,
  bus_name VARCHAR(100) NOT NULL,
  origin VARCHAR(80) NOT NULL,
  destination VARCHAR(80) NOT NULL,
  departure_time VARCHAR(20) NOT NULL,
  arrival_time VARCHAR(20) NOT NULL,
  travel_duration VARCHAR(20) NOT NULL,
  bus_type VARCHAR(40) NOT NULL,
  total_seats INT NOT NULL,
  price DECIMAL(10,2) NOT NULL
);

CREATE TABLE bookings (
  id VARCHAR(30) PRIMARY KEY,
  customer_id INT NOT NULL,
  bus_id VARCHAR(20) NOT NULL,
  travel_date DATE NOT NULL,
  seat_numbers VARCHAR(255) NOT NULL,
  total_fare DECIMAL(10,2) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'CONFIRMED',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_booking_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_booking_bus FOREIGN KEY (bus_id) REFERENCES buses(id)
);

CREATE TABLE payments (
  id INT PRIMARY KEY AUTO_INCREMENT,
  booking_id VARCHAR(30) NOT NULL UNIQUE,
  payment_method VARCHAR(40) NOT NULL,
  payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  amount DECIMAL(10,2) NOT NULL,
  transaction_ref VARCHAR(60) NOT NULL,
  paid_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payment_booking FOREIGN KEY (booking_id) REFERENCES bookings(id)
);

INSERT INTO admins (username, password, display_name) VALUES
  ('admin1', '123456', 'Primary Admin');

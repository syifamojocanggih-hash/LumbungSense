-- LumbungSense MySQL Schema (Laragon / MySQL 8+)
-- Database default: lumbungsense (port 3306, user root)

CREATE DATABASE IF NOT EXISTS lumbungsense
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE lumbungsense;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(80) NOT NULL DEFAULT 'Petugas Pemantauan',
  created_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessions (
  token VARCHAR(128) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sessions_user (user_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS config_meta (
  config_key VARCHAR(64) PRIMARY KEY,
  config_value LONGTEXT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sensor_logs (
  id BIGINT PRIMARY KEY,
  timestamp VARCHAR(40) NOT NULL,
  suhu_A DOUBLE NOT NULL,
  rh_A DOUBLE NOT NULL,
  suhu_B DOUBLE NOT NULL,
  rh_B DOUBLE NOT NULL,
  status_LED TINYINT NOT NULL DEFAULT 0,
  RSSI DOUBLE NULL,
  uptime BIGINT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_logs_timestamp (timestamp)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS actions (
  id BIGINT PRIMARY KEY,
  waktu VARCHAR(40) NOT NULL,
  timestamp VARCHAR(40) NOT NULL,
  node VARCHAR(40) NOT NULL,
  aksi VARCHAR(32) NOT NULL,
  sumber VARCHAR(40) NOT NULL,
  pencatat VARCHAR(120) NOT NULL,
  catatan TEXT NOT NULL,
  INDEX idx_actions_timestamp (timestamp)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS incidents (
  id BIGINT PRIMARY KEY,
  waktu VARCHAR(40) NOT NULL,
  timestamp VARCHAR(40) NOT NULL,
  keterangan TEXT NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bmkg_cache (
  id TINYINT PRIMARY KEY,
  adm4 VARCHAR(32) NULL,
  location_label VARCHAR(255) NULL,
  bmkg_endpoint TEXT NULL,
  rh_luar DOUBLE NULL,
  suhu_luar DOUBLE NULL,
  kondisi VARCHAR(120) NULL,
  hujan TINYINT NOT NULL DEFAULT 0,
  waktu_slot VARCHAR(64) NULL,
  slots_json LONGTEXT NULL,
  fetched_at BIGINT NULL,
  is_sample TINYINT NOT NULL DEFAULT 0
) ENGINE=InnoDB;

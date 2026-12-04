-- DirectStay v2 — MySQL 8.4 LTS schema (InnoDB, utf8mb4). Generated from apps/api/src/db/mysql/schema.ts:
--   npx tsx -e "import {stateSchemaDdl} from './apps/api/src/db/mysql/schema'; console.log(stateSchemaDdl().join(';\n\n'))"
-- The server creates these tables itself (CREATE TABLE IF NOT EXISTS); this file is for review only.
-- Side collections (audit_logs, idempotency_keys, counters, …) are created on first use as doc_<name> tables;
-- see the doc_* example at the end (apps/api/src/db/mysql/docCollection.ts).

CREATE TABLE IF NOT EXISTS `tenants` (
  `hotel_id` VARCHAR(191) NOT NULL,
  `name` VARCHAR(255) NULL,
  `status` VARCHAR(64) NULL,
  `source` ENUM('hotel', 'record') NOT NULL DEFAULT 'hotel',
  `created_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`hotel_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_state_meta` (
  `id` VARCHAR(32) NOT NULL,
  `revision` BIGINT NOT NULL DEFAULT 0,
  `has_revision` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_at_iso` VARCHAR(40) NOT NULL DEFAULT '',
  `state_keys` LONGTEXT NULL,
  `writes` BIGINT NOT NULL DEFAULT 0,
  `mode` VARCHAR(32) NULL,
  `info` LONGTEXT NULL,
  `changed_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_state_kv` (
  `state_key` VARCHAR(191) NOT NULL,
  `value` LONGTEXT NOT NULL,
  `updated_at_iso` VARCHAR(40) NOT NULL DEFAULT '',
  PRIMARY KEY (`state_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_hotels` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_hotels_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_packages` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_packages_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_custom_pages` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_custom_pages_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_staff` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `f_hotelId` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."hotelId"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."hotelId"')) END, 191) AS CHAR(191))) STORED,
  `f_username` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."username"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."username"')) END, 191) AS CHAR(191))) STORED,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  KEY `hotel_f_hotelId` (`hotel_id`, `f_hotelId`),
  KEY `hotel_f_username` (`hotel_id`, `f_username`),
  CONSTRAINT `fk_pms_staff_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_role_permissions` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_role_permissions_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_staff_leaves` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_staff_leaves_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_policies` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_policies_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_rooms` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `f_hotelId` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."hotelId"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."hotelId"')) END, 191) AS CHAR(191))) STORED,
  `f_roomNumber` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."roomNumber"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."roomNumber"')) END, 191) AS CHAR(191))) STORED,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  KEY `hotel_f_hotelId` (`hotel_id`, `f_hotelId`),
  KEY `hotel_f_roomNumber` (`hotel_id`, `f_roomNumber`),
  CONSTRAINT `fk_pms_rooms_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_room_blocks` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_room_blocks_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_price_history` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_price_history_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_room_verifications` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_room_verifications_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_cleaning_logs` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_cleaning_logs_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_bookings` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `f_hotelId` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."hotelId"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."hotelId"')) END, 191) AS CHAR(191))) STORED,
  `f_checkInDate` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."checkInDate"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."checkInDate"')) END, 191) AS CHAR(191))) STORED,
  `f_status` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."status"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."status"')) END, 191) AS CHAR(191))) STORED,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  KEY `hotel_f_hotelId` (`hotel_id`, `f_hotelId`),
  KEY `hotel_f_checkInDate` (`hotel_id`, `f_checkInDate`),
  KEY `hotel_f_status` (`hotel_id`, `f_status`),
  CONSTRAINT `fk_pms_bookings_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_checkins` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `f_hotelId` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."hotelId"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."hotelId"')) END, 191) AS CHAR(191))) STORED,
  `f_bookingId` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."bookingId"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."bookingId"')) END, 191) AS CHAR(191))) STORED,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  KEY `hotel_f_hotelId` (`hotel_id`, `f_hotelId`),
  KEY `hotel_f_bookingId` (`hotel_id`, `f_bookingId`),
  CONSTRAINT `fk_pms_checkins_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_handovers` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_handovers_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_travel_agents` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_travel_agents_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_agent_commission_payments` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_agent_commission_payments_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_lost_and_found` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_lost_and_found_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_laundry_items` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_laundry_items_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_laundry_orders` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_laundry_orders_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_water_bottles` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_water_bottles_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_notifications` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_notifications_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_pos_items` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_pos_items_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_pos_categories` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_pos_categories_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_pos_tables` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_pos_tables_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_pos_coupons` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_pos_coupons_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_pos_orders` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `f_hotelId` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."hotelId"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."hotelId"')) END, 191) AS CHAR(191))) STORED,
  `f_status` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."status"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."status"')) END, 191) AS CHAR(191))) STORED,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  KEY `hotel_f_hotelId` (`hotel_id`, `f_hotelId`),
  KEY `hotel_f_status` (`hotel_id`, `f_status`),
  CONSTRAINT `fk_pms_pos_orders_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_pos_advance_bookings` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_pos_advance_bookings_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_invoices` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `f_hotelId` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."hotelId"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."hotelId"')) END, 191) AS CHAR(191))) STORED,
  `f_bookingId` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."bookingId"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."bookingId"')) END, 191) AS CHAR(191))) STORED,
  `f_invoiceNumber` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."invoiceNumber"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."invoiceNumber"')) END, 191) AS CHAR(191))) STORED,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  KEY `hotel_f_hotelId` (`hotel_id`, `f_hotelId`),
  KEY `hotel_f_bookingId` (`hotel_id`, `f_bookingId`),
  KEY `hotel_f_invoiceNumber` (`hotel_id`, `f_invoiceNumber`),
  CONSTRAINT `fk_pms_invoices_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_expenses` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `f_hotelId` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."hotelId"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."hotelId"')) END, 191) AS CHAR(191))) STORED,
  `f_date` VARCHAR(191) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."date"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."date"')) END, 191) AS CHAR(191))) STORED,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  KEY `hotel_f_hotelId` (`hotel_id`, `f_hotelId`),
  KEY `hotel_f_date` (`hotel_id`, `f_date`),
  CONSTRAINT `fk_pms_expenses_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_finance_vouchers` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_finance_vouchers_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_vendors` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_vendors_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_vendor_bills` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_vendor_bills_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_owner_payments` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_owner_payments_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_reimbursements` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_reimbursements_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_daily_closings` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_daily_closings_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_petty_cash` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_petty_cash_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_cash_bank_accounts` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_cash_bank_accounts_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_recurring_expenses` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_recurring_expenses_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_expense_categories` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_expense_categories_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_misc_income` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_misc_income_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_inventory_products` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_inventory_products_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_inventory_categories` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_inventory_categories_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_inventory_suppliers` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_inventory_suppliers_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_inventory_purchases` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_inventory_purchases_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_inventory_stock_movements` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_inventory_stock_movements_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_asset_groups` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_asset_groups_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_ota_channels` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_ota_channels_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_ota_room_mappings` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_ota_room_mappings_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_ota_rate_rules` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_ota_rate_rules_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_ota_inventory_allocations` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_ota_inventory_allocations_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_ota_settlements` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_ota_settlements_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_ota_sync_logs` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_ota_sync_logs_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_override_logs` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_override_logs_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;

CREATE TABLE IF NOT EXISTS `pms_audit_logs` (
  `pk` VARCHAR(512) NOT NULL,
  `hotel_id` VARCHAR(191) NULL,
  `record_id` VARCHAR(255) GENERATED ALWAYS AS (CAST(LEFT(CASE JSON_TYPE(JSON_EXTRACT(`data`, '$."id"')) WHEN 'NULL' THEN NULL WHEN 'OBJECT' THEN NULL WHEN 'ARRAY' THEN NULL ELSE JSON_UNQUOTE(JSON_EXTRACT(`data`, '$."id"')) END, 255) AS CHAR(255))) STORED,
  `sort_order` DOUBLE NOT NULL,
  `data` LONGTEXT NOT NULL,
  `updated_at` TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`pk`),
  KEY `hotel_order` (`hotel_id`, `sort_order`),
  KEY `hotel_record` (`hotel_id`, `record_id`),
  KEY `sort_order` (`sort_order`),
  CONSTRAINT `fk_pms_audit_logs_tenant` FOREIGN KEY (`hotel_id`) REFERENCES `tenants` (`hotel_id`) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;


-- Registry of side collections and one example side-collection table (from the CI test database):
CREATE TABLE `doc_collections` (
  `name` varchar(191) COLLATE utf8mb4_0900_bin NOT NULL,
  `table_name` varchar(64) COLLATE utf8mb4_0900_bin NOT NULL,
  `created_at` timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`name`),
  UNIQUE KEY `table_name` (`table_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin;

CREATE TABLE `doc_idempotency_keys` (
  `id_key` varchar(512) COLLATE utf8mb4_0900_bin NOT NULL,
  `seq` bigint NOT NULL AUTO_INCREMENT,
  `doc` longtext COLLATE utf8mb4_0900_bin NOT NULL,
  `hotel_id` varchar(191) COLLATE utf8mb4_0900_bin GENERATED ALWAYS AS (cast(left((case json_type(json_extract(`doc`,_utf8mb4'$."hotelId"')) when _utf8mb4'NULL' then NULL when _utf8mb4'OBJECT' then json_unquote(json_extract(`doc`,_utf8mb4'$."hotelId"."$date"')) when _utf8mb4'ARRAY' then NULL else json_unquote(json_extract(`doc`,_utf8mb4'$."hotelId"')) end),191) as char(191) charset utf8mb4)) STORED,
  `updated_at` timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  `f_expiresAt` varchar(191) COLLATE utf8mb4_0900_bin GENERATED ALWAYS AS (cast(left((case json_type(json_extract(`doc`,_utf8mb4'$."expiresAt"')) when _utf8mb4'NULL' then NULL when _utf8mb4'OBJECT' then json_unquote(json_extract(`doc`,_utf8mb4'$."expiresAt"."$date"')) when _utf8mb4'ARRAY' then NULL else json_unquote(json_extract(`doc`,_utf8mb4'$."expiresAt"')) end),191) as char(191) charset utf8mb4)) STORED,
  PRIMARY KEY (`id_key`),
  UNIQUE KEY `seq` (`seq`),
  KEY `hotel_seq` (`hotel_id`,`seq`),
  KEY `ttl_expiresAt` (`f_expiresAt`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_bin ROW_FORMAT=DYNAMIC;


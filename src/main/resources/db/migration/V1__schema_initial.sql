-- Schema initial, identique a celui que Hibernate (ddl-auto=update) creait avant Flyway.
-- Une base existante n'execute pas ce script : elle est marquee en V1 (baseline-on-migrate).

CREATE TABLE `product_backlog` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `sprint` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `end_date` date DEFAULT NULL,
  `name` varchar(255) DEFAULT NULL,
  `start_date` date DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `user` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `email` varchar(255) DEFAULT NULL,
  `password` varchar(255) DEFAULT NULL,
  `role` enum('DEV','PO','SCRUM_MASTER') DEFAULT NULL,
  `username` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `epic` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `description` varchar(255) DEFAULT NULL,
  `title` varchar(255) DEFAULT NULL,
  `product_backlog_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FKehttdgv3180j1dq2t3nr3tdi5` (`product_backlog_id`),
  CONSTRAINT `FKehttdgv3180j1dq2t3nr3tdi5` FOREIGN KEY (`product_backlog_id`) REFERENCES `product_backlog` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `sprint_backlog` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(255) DEFAULT NULL,
  `sprint_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UK1l9u5tpin326dck1409jb8yqk` (`sprint_id`),
  CONSTRAINT `FKdr123p9gl28pxi6bgb663rdbm` FOREIGN KEY (`sprint_id`) REFERENCES `sprint` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `user_story` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `acceptance_criteria` varchar(255) DEFAULT NULL,
  `description` varchar(255) DEFAULT NULL,
  `moscow_priority` enum('COULD','MUST','SHOULD','WONT') DEFAULT NULL,
  `priority` int NOT NULL,
  `status` enum('DONE','IN_PROGRESS','TODO') DEFAULT NULL,
  `title` varchar(255) DEFAULT NULL,
  `epic_id` bigint DEFAULT NULL,
  `product_backlog_id` bigint DEFAULT NULL,
  `sprint_id` bigint DEFAULT NULL,
  `sprint_backlog_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FKd7pdcvsqyka7y7i6usss5awcy` (`epic_id`),
  KEY `FK55tw4mg9cpnj1e85xp29g4lfr` (`product_backlog_id`),
  KEY `FKb1dan6s8h4tdply2gbj0qat4d` (`sprint_id`),
  KEY `FK99byy67y83hivmrqtb55w77cf` (`sprint_backlog_id`),
  CONSTRAINT `FK55tw4mg9cpnj1e85xp29g4lfr` FOREIGN KEY (`product_backlog_id`) REFERENCES `product_backlog` (`id`),
  CONSTRAINT `FK99byy67y83hivmrqtb55w77cf` FOREIGN KEY (`sprint_backlog_id`) REFERENCES `sprint_backlog` (`id`),
  CONSTRAINT `FKb1dan6s8h4tdply2gbj0qat4d` FOREIGN KEY (`sprint_id`) REFERENCES `sprint` (`id`),
  CONSTRAINT `FKd7pdcvsqyka7y7i6usss5awcy` FOREIGN KEY (`epic_id`) REFERENCES `epic` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `task` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `description` varchar(255) DEFAULT NULL,
  `status` enum('DONE','IN_PROGRESS','TODO') DEFAULT NULL,
  `title` varchar(255) DEFAULT NULL,
  `developer_id` bigint DEFAULT NULL,
  `sprint_backlog_id` bigint DEFAULT NULL,
  `user_story_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK4vfhd436ykjnib62qovjdm976` (`developer_id`),
  KEY `FKo74se3o1e9gfosnst0hmmthec` (`sprint_backlog_id`),
  KEY `FKlso25fkuj3mijovbxi6md7c39` (`user_story_id`),
  CONSTRAINT `FK4vfhd436ykjnib62qovjdm976` FOREIGN KEY (`developer_id`) REFERENCES `user` (`id`),
  CONSTRAINT `FKlso25fkuj3mijovbxi6md7c39` FOREIGN KEY (`user_story_id`) REFERENCES `user_story` (`id`),
  CONSTRAINT `FKo74se3o1e9gfosnst0hmmthec` FOREIGN KEY (`sprint_backlog_id`) REFERENCES `sprint_backlog` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Date de la derniere reinitialisation des donnees de demonstration (une seule ligne).
-- Sans effet hors mode demo (variable DEMO_MODE).
CREATE TABLE `demo_state` (
  `id` int NOT NULL,
  `reset_on` date DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `demo_state` (`id`, `reset_on`) VALUES (1, NULL);

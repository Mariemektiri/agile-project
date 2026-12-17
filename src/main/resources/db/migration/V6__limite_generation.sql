-- Nombre d'appels au LLM par jour : une ligne 'total' et une ligne 'user:<nom>' par utilisateur.
CREATE TABLE `generation_usage` (
  `usage_day` date NOT NULL,
  `counter` varchar(255) NOT NULL,
  `used` int NOT NULL,
  PRIMARY KEY (`usage_day`, `counter`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

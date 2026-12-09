-- Historique des changements de statut des user stories.
-- Alimente par l'observateur StatusHistoryObserver ; supprime avec la story.

CREATE TABLE `status_history` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_story_id` bigint NOT NULL,
  `old_status` enum('DONE','IN_PROGRESS','TODO') DEFAULT NULL,
  `new_status` enum('DONE','IN_PROGRESS','TODO') NOT NULL,
  `changed_at` datetime(6) NOT NULL,
  `changed_by` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_status_history_story_date` (`user_story_id`, `changed_at`),
  CONSTRAINT `fk_status_history_user_story` FOREIGN KEY (`user_story_id`) REFERENCES `user_story` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

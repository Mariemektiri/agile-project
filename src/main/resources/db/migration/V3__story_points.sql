-- Estimation optionnelle d'une user story. Vide = compte pour 1 dans les calculs (burndown).
ALTER TABLE `user_story` ADD COLUMN `story_points` int DEFAULT NULL;

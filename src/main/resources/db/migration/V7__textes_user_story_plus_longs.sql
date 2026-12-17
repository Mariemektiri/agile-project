-- 255 caracteres ne suffisent pas a plusieurs criteres d'acceptation, en particulier ceux des suggestions de l'IA.
ALTER TABLE `user_story`
  MODIFY `description` varchar(1000) DEFAULT NULL,
  MODIFY `acceptance_criteria` varchar(2000) DEFAULT NULL;

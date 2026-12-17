-- Un nom d'utilisateur identifie un seul compte (login).

-- Doublons deja presents : le compte le plus ancien garde son nom, les suivants sont renommes
-- en "<nom>-doublon-<id>". Aucun compte n'est supprime. Sans cela, la contrainte serait refusee.
UPDATE `user` u
JOIN (
  SELECT `username`, MIN(`id`) AS `premier_id`
  FROM `user`
  WHERE `username` IS NOT NULL
  GROUP BY `username`
  HAVING COUNT(*) > 1
) d ON u.`username` = d.`username` AND u.`id` <> d.`premier_id`
SET u.`username` = CONCAT(LEFT(u.`username`, 220), '-doublon-', u.`id`);

ALTER TABLE `user` ADD CONSTRAINT `uk_user_username` UNIQUE (`username`);

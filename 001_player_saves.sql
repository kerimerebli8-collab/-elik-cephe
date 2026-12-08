CREATE TABLE IF NOT EXISTS `player_saves` (
  `user_id` int NOT NULL,
  `save_json` json NOT NULL,
  `revision` int NOT NULL DEFAULT 1,
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `player_saves_user_id_pk` PRIMARY KEY (`user_id`),
  CONSTRAINT `player_saves_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `player_game_records` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `user_id` int NOT NULL,
  `mode` varchar(32) NOT NULL,
  `score` int NOT NULL DEFAULT 0,
  `duration_ms` int NOT NULL DEFAULT 0,
  `won` boolean NOT NULL DEFAULT false,
  `kills` int NOT NULL DEFAULT 0,
  `record_json` json NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `player_game_records_id_pk` PRIMARY KEY (`id`),
  CONSTRAINT `player_game_records_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  INDEX `player_game_records_user_created_idx` (`user_id`, `created_at`)
);

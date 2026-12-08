CREATE TABLE IF NOT EXISTS `player_friend_requests` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `requester_id` int NOT NULL,
  `recipient_id` int NOT NULL,
  `status` varchar(16) NOT NULL DEFAULT 'pending',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  `updated_at` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `player_friend_requests_id_pk` PRIMARY KEY (`id`),
  CONSTRAINT `player_friend_requests_requester_fk` FOREIGN KEY (`requester_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `player_friend_requests_recipient_fk` FOREIGN KEY (`recipient_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  UNIQUE KEY `player_friend_requests_pair_idx` (`requester_id`, `recipient_id`),
  INDEX `player_friend_requests_recipient_status_idx` (`recipient_id`, `status`)
);

CREATE TABLE IF NOT EXISTS `player_friends` (
  `user_id` int NOT NULL,
  `friend_id` int NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `player_friends_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `player_friends_friend_fk` FOREIGN KEY (`friend_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  PRIMARY KEY (`user_id`, `friend_id`)
);

CREATE TABLE IF NOT EXISTS `player_parties` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `leader_id` int NOT NULL,
  `party_code` varchar(12) NOT NULL,
  `status` varchar(16) NOT NULL DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `player_parties_id_pk` PRIMARY KEY (`id`),
  CONSTRAINT `player_parties_leader_fk` FOREIGN KEY (`leader_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  UNIQUE KEY `player_parties_code_idx` (`party_code`),
  INDEX `player_parties_leader_status_idx` (`leader_id`, `status`)
);

CREATE TABLE IF NOT EXISTS `player_party_members` (
  `party_id` bigint NOT NULL,
  `user_id` int NOT NULL,
  `role` varchar(16) NOT NULL DEFAULT 'member',
  `joined_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `player_party_members_party_fk` FOREIGN KEY (`party_id`) REFERENCES `player_parties` (`id`) ON DELETE CASCADE,
  CONSTRAINT `player_party_members_user_fk` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  PRIMARY KEY (`party_id`, `user_id`),
  UNIQUE KEY `player_party_members_user_active_idx` (`user_id`, `party_id`)
);

CREATE TABLE IF NOT EXISTS `player_party_invites` (
  `id` bigint AUTO_INCREMENT NOT NULL,
  `party_id` bigint NOT NULL,
  `inviter_id` int NOT NULL,
  `invitee_id` int NOT NULL,
  `status` varchar(16) NOT NULL DEFAULT 'pending',
  `created_at` timestamp NOT NULL DEFAULT (now()),
  CONSTRAINT `player_party_invites_id_pk` PRIMARY KEY (`id`),
  CONSTRAINT `player_party_invites_party_fk` FOREIGN KEY (`party_id`) REFERENCES `player_parties` (`id`) ON DELETE CASCADE,
  CONSTRAINT `player_party_invites_inviter_fk` FOREIGN KEY (`inviter_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `player_party_invites_invitee_fk` FOREIGN KEY (`invitee_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  UNIQUE KEY `player_party_invites_unique_idx` (`party_id`, `invitee_id`),
  INDEX `player_party_invites_inbox_idx` (`invitee_id`, `status`)
);

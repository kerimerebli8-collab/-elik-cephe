-- Immutable score boards for the tactical Fogfront variant and classic Deathmatch.
-- These remain client-reported casual rankings; changed rules require new board IDs.
INSERT IGNORE INTO game_lb_boards
 (namespace,id,rules_version,direction,min_score,max_score,min_duration_ms,max_duration_ms,`open`)
VALUES
 ('production','fogfront-v1','v1','desc',0,50000000,1000,1200000,TRUE),
 ('production','deathmatch-v1','v1','desc',0,50000000,1000,1800000,TRUE);

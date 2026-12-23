-- Gives the demo account one title, so CI measures a vault with an entry in it.
INSERT INTO "MediaItem" (id, source, "externalId", "mediaType", title, genres, "updatedAt")
VALUES ('size-check-item', 'TMDB', 'size-check', 'MOVIE', 'Size check', '{}', now());

INSERT INTO "UserMediaProgress" (id, "userId", "mediaItemId", "updatedAt")
SELECT 'size-check-entry', id, 'size-check-item', now() FROM "User" WHERE email = 'demo@mediavault.app';

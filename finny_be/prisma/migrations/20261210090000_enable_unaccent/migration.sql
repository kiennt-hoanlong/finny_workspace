-- The list of users is searched by name ignoring accents (FIN-01 Bảng 3.8): "thanh" finds
-- "Thành" and "Thanh". `unaccent` is a trusted extension: the owner of the database may add it.
CREATE EXTENSION IF NOT EXISTS unaccent;

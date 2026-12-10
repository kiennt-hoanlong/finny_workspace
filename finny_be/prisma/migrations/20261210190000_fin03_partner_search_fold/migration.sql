-- FIN-03 UC 4.1 bước 3: a search finds a partner whatever the case and the Vietnamese marks of the
-- words, so "hai au" finds "Cty Phần mềm Hải Âu". `fold_search_text` gives a text in the form both the
-- words and the fields are compared in: combining marks left out (for a text saved decomposed), each
-- Vietnamese letter as its base letter, then lower case. `%`, `_` and `\` stay, so a LIKE pattern
-- escaped before it is folded keeps its escapes.
-- It only adds a function, which the release before this one never calls.
CREATE OR REPLACE FUNCTION fold_search_text(value text) RETURNS text
  LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
  AS $$
    SELECT lower(translate(
      regexp_replace(value, '[\u0300-\u036f]', '', 'g'),
      'àáảãạăằắẳẵặâầấẩẫậÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬèéẻẽẹêềếểễệÈÉẺẼẸÊỀẾỂỄỆìíỉĩịÌÍỈĨỊòóỏõọôồốổỗộơờớởỡợÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢùúủũụưừứửữựÙÚỦŨỤƯỪỨỬỮỰỳýỷỹỵỲÝỶỸỴđĐ',
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaeeeeeeeeeeeeeeeeeeeeeeiiiiiiiiiioooooooooooooooooooooooooooooooooouuuuuuuuuuuuuuuuuuuuuuyyyyyyyyyydd'
    ))
  $$;

-- Two demo Chadhava offerings, so /chadhava isn't empty on a fresh deploy.
-- Edit or hide them from Admin -> Chadhava.
--
-- Safe to re-run and safe on any database:
--   * an event whose slug already exists (for example from the dev seed) is
--     left untouched, and its items are not added a second time;
--   * the temple and its photo are linked only when that temple exists here,
--     otherwise the event is created without a temple.

INSERT INTO "ChadhavaEvent" (
  "id", "slug", "title", "titleHi", "summary", "summaryHi", "description", "descriptionHi",
  "images", "templeId", "scheduleLabel", "scheduleLabelHi", "benefits", "isActive", "sortOrder", "updatedAt"
)
SELECT
  e."id", e."slug", e."title", e."titleHi", e."summary", e."summaryHi", e."description", e."descriptionHi",
  CASE WHEN t."imageUrl" IS NULL THEN ARRAY[]::TEXT[] ELSE ARRAY[t."imageUrl"] END,
  t."id", e."scheduleLabel", e."scheduleLabelHi", e."benefits", true, e."sortOrder", CURRENT_TIMESTAMP
FROM (VALUES
  (
    'chadhava_demo_kashi_somvar', 'kashi-vishwanath-somvar-jal-abhishek', 'kashi-vishwanath-temple',
    'Somvar Jal Abhishek at Kashi Vishwanath',
    'काशी विश्वनाथ में सोमवार जलाभिषेक',
    'Offer Gangajal, bel patra and panchamrit to Mahadev in your name every Monday.',
    'हर सोमवार आपके नाम से महादेव को गंगाजल, बेलपत्र और पंचामृत अर्पित करें।',
    'Monday is dear to Lord Shiva. The temple priest offers your chosen items at the jyotirlinga with a sankalp in your name and gotra, and the offering is filmed for you.',
    'सोमवार भगवान शिव को प्रिय है। मंदिर के पुजारी आपके नाम और गोत्र से संकल्प लेकर ज्योतिर्लिंग पर आपकी चुनी सामग्री अर्पित करते हैं, और अर्पण का वीडियो आपको भेजा जाता है।',
    'Every Monday', 'हर सोमवार',
    ARRAY['Blessings of Mahadev', 'Peace of mind', 'Relief from obstacles'],
    1
  ),
  (
    'chadhava_demo_bhairav_ravivar', 'batuk-bhairav-ravivar-bhog', 'batuk-bhairav-mandir',
    'Ravivar Bhog for Batuk Bhairav',
    'बटुक भैरव को रविवार भोग',
    'Mustard-oil diya, imarti and coconut offered to Batuk Bhairav for protection.',
    'रक्षा के लिए बटुक भैरव को सरसों तेल का दीया, इमरती और नारियल।',
    'Bhairav is the guardian of Kashi. Offerings made on Sunday are believed to remove fear and protect the household.',
    'भैरव काशी के कोतवाल हैं। रविवार को किया गया अर्पण भय दूर करता है और परिवार की रक्षा करता है, ऐसी मान्यता है।',
    'Every Sunday', 'हर रविवार',
    ARRAY['Protection from negativity', 'Courage', 'Household harmony'],
    2
  )
) AS e("id", "slug", "templeSlug", "title", "titleHi", "summary", "summaryHi", "description", "descriptionHi",
       "scheduleLabel", "scheduleLabelHi", "benefits", "sortOrder")
LEFT JOIN "Temple" t ON t."slug" = e."templeSlug"
ON CONFLICT ("slug") DO NOTHING;

-- Items attach only to the events created above (matched by our fixed ids),
-- so an event that already existed never gets duplicate items.
INSERT INTO "ChadhavaItem" ("id", "eventId", "name", "nameHi", "priceInr", "maxQuantity", "sortOrder")
SELECT i."id", ev."id", i."name", i."nameHi", i."priceInr", i."maxQuantity", i."sortOrder"
FROM (VALUES
  ('chadhava_demo_kashi_belpatra',  'chadhava_demo_kashi_somvar',    'Bel Patra (108 leaves)',   'बेलपत्र (108 पत्ते)',  151, 10, 1),
  ('chadhava_demo_kashi_gangajal',  'chadhava_demo_kashi_somvar',    'Gangajal Kalash',          'गंगाजल कलश',           251, 10, 2),
  ('chadhava_demo_kashi_panchamrit','chadhava_demo_kashi_somvar',    'Panchamrit Abhishek',      'पंचामृत अभिषेक',        351, 10, 3),
  ('chadhava_demo_kashi_dhatura',   'chadhava_demo_kashi_somvar',    'Dhatura and Aak Flowers',  'धतूरा और आक के फूल',    101, 10, 4),
  ('chadhava_demo_kashi_rudraksha', 'chadhava_demo_kashi_somvar',    'Rudraksha Mala',           'रुद्राक्ष माला',          1100, 1, 5),
  ('chadhava_demo_bhairav_diya',    'chadhava_demo_bhairav_ravivar', 'Mustard Oil Diya',         'सरसों तेल का दीया',      101, 10, 1),
  ('chadhava_demo_bhairav_imarti',  'chadhava_demo_bhairav_ravivar', 'Imarti Bhog',              'इमरती भोग',             251, 10, 2),
  ('chadhava_demo_bhairav_coconut', 'chadhava_demo_bhairav_ravivar', 'Coconut',                  'नारियल',               151, 10, 3),
  ('chadhava_demo_bhairav_vastra',  'chadhava_demo_bhairav_ravivar', 'Black Cloth (Vastra)',     'काला वस्त्र',            501, 2, 4)
) AS i("id", "eventId", "name", "nameHi", "priceInr", "maxQuantity", "sortOrder")
JOIN "ChadhavaEvent" ev ON ev."id" = i."eventId"
ON CONFLICT ("id") DO NOTHING;

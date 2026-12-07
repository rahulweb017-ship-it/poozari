-- Production deploys run `prisma migrate deploy`, not the development seed.
-- Install the default checkout extras here so the booking form is useful as
-- soon as the add-on schema lands. Keep any row an admin already created or
-- edited by doing nothing on a matching slug.
INSERT INTO "Addon" (
  "id",
  "name",
  "nameHi",
  "slug",
  "description",
  "descriptionHi",
  "priceInr",
  "isActive",
  "sortOrder",
  "updatedAt"
)
VALUES
  (
    'addon_fruits_and_sweets',
    'Fruits & Sweets',
    'फल और मिठाई',
    'fruits-and-sweets',
    'Seasonal fruits and fresh sweets for the offering and prasad.',
    'भोग और प्रसाद के लिए मौसमी फल और ताज़ी मिठाई।',
    999,
    true,
    1,
    CURRENT_TIMESTAMP
  ),
  (
    'addon_hawan_kund',
    'Hawan Kund',
    'हवन कुंड',
    'hawan-kund',
    'Copper hawan kund with wood and ghee for the fire ritual.',
    'हवन के लिए ताम्र हवन कुंड, समिधा और घी सहित।',
    999,
    true,
    2,
    CURRENT_TIMESTAMP
  ),
  (
    'addon_flowers',
    'Flowers',
    'पुष्प',
    'flowers',
    'Fresh flowers and garlands for the altar and the deity.',
    'वेदी और देव-विग्रह के लिए ताज़े पुष्प और मालाएँ।',
    999,
    true,
    3,
    CURRENT_TIMESTAMP
  ),
  (
    'addon_samagri',
    'Samagri',
    'सामग्री',
    'samagri',
    'Complete puja samagri kit — roli, kalava, akshat, dhoop and more.',
    'संपूर्ण पूजा सामग्री — रोली, कलावा, अक्षत, धूप इत्यादि।',
    999,
    true,
    4,
    CURRENT_TIMESTAMP
  )
ON CONFLICT ("slug") DO NOTHING;

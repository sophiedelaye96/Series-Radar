-- Ne garder que les disponibilités des pays utiles (allège fortement la base et les temps de chargement)
UPDATE `shows` SET `providers` = (
  SELECT COALESCE(json_group_object(key, json(value)), '{}')
  FROM json_each(`shows`.`providers`)
  WHERE key IN ('BE', 'FR', 'CH', 'LU', 'CA', 'US', 'GB')
);

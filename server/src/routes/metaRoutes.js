import { Router } from 'express';
import {
  CATEGORIES,
  ITEM_TYPES,
  ITEM_STATUSES,
  CLAIM_STATUSES,
} from '../constants/categories.js';
import { ZONES, ZONE_GRAPH } from '../constants/zones.js';
import { COLOR_FAMILIES } from '../constants/colorAliases.js';

const router = Router();

router.get('/', (req, res) => {
  res.status(200).json({
    categories: CATEGORIES,
    itemTypes: ITEM_TYPES,
    itemStatuses: ITEM_STATUSES,
    claimStatuses: CLAIM_STATUSES,
    zones: ZONES,
    zoneGraph: ZONE_GRAPH,
    colorFamilies: Object.keys(COLOR_FAMILIES),
  });
});

export default router;

import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import {
  idParamSchema,
  createItemSchema,
  updateItemSchema,
  itemQuerySchema,
} from '../validators/itemValidators.js';
import { createClaimSchema } from '../validators/claimValidators.js';
import {
  listItems,
  getItemStats,
  getItemById,
  createItem,
  updateItem,
  deleteItem,
  getItemMatches,
  markItemReturned,
} from '../controllers/itemController.js';
import { createClaim, listItemClaims } from '../controllers/claimController.js';

const router = Router();

router.get('/stats', getItemStats);
router.get('/', validate(itemQuerySchema, 'query'), listItems);
router.post('/', validate(createItemSchema, 'body'), createItem);

router.get('/:id', validate(idParamSchema, 'params'), getItemById);
router.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateItemSchema, 'body'),
  updateItem
);
router.delete('/:id', validate(idParamSchema, 'params'), deleteItem);

router.get('/:id/matches', validate(idParamSchema, 'params'), getItemMatches);
router.patch('/:id/return', validate(idParamSchema, 'params'), markItemReturned);

router.get('/:id/claims', validate(idParamSchema, 'params'), listItemClaims);
router.post(
  '/:id/claims',
  validate(idParamSchema, 'params'),
  validate(createClaimSchema, 'body'),
  createClaim
);

export default router;

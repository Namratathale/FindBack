import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/itemValidators.js';
import { resolveClaimSchema } from '../validators/claimValidators.js';
import { listAllClaims, resolveClaim } from '../controllers/claimController.js';

const router = Router();

router.get('/', listAllClaims);
router.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(resolveClaimSchema, 'body'),
  resolveClaim
);

export default router;

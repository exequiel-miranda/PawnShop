import { Router } from 'express';
import {
  getInventory,
  createManualInventoryItem,
  transferFromContract,
  updateInventoryItem,
  markInventoryItemSold,
  markInventoryItemAvailable,
  deleteInventoryItem,
  reactivateInventoryItem
} from '../controllers/inventoryController.js';

const router = Router();

router.get('/', getInventory);
router.post('/', createManualInventoryItem);
router.post('/trasladar', transferFromContract);
router.put('/:id', updateInventoryItem);
router.patch('/:id/vender', markInventoryItemSold);
router.patch('/:id/disponible', markInventoryItemAvailable);
router.delete('/:id', deleteInventoryItem);
router.patch('/:id/reactivar', reactivateInventoryItem);

export default router;

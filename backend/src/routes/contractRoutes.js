import { Router } from 'express';
import {
  getContracts,
  getContractById,
  createContract,
  updateContract,
  updateContractStatus,
  deleteContract,
  createTransaction
} from '../controllers/contractController.js';

const router = Router();

router.get('/', getContracts);
router.get('/:id', getContractById);
router.post('/', createContract);
router.post('/:id/transaction', createTransaction);
router.put('/:id', updateContract);
router.patch('/:id/estado', updateContractStatus);
router.delete('/:id', deleteContract);

export default router;

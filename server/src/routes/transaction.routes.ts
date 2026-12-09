import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import {
    getTransactions,
    createTransaction,
    updateTransaction,
    deleteTransaction,
} from '../controllers/transaction.controller';

const router = Router();
router.use(authenticate);

router.get('/', getTransactions);
router.post('/', createTransaction);
router.patch('/:id', updateTransaction);
router.delete('/:id', deleteTransaction);

export default router;
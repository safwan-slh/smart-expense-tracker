import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import { getCategories, createCategory } from '../controllers/category.controller';

const router = Router();
router.use(authenticate); // ทุก route ในไฟล์นี้ต้อง Login ก่อน

router.get('/', getCategories);
router.post('/', createCategory);

export default router;
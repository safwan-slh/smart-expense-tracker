import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';

const createCategorySchema = z.object({
    name: z.string().min(1),
    type: z.enum(['INCOME', 'EXPENSE']),
    icon: z.string().optional(),
});

export const getCategories = async (req: AuthRequest, res: Response) => {
    const categories = await prisma.category.findMany({
        where: { userId: req.userId! },
        orderBy: { name: 'asc' },
    });
    res.json({ categories });
};

export const createCategory = async (req: AuthRequest, res: Response) => {
    const parsed = createCategorySchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.flatten().fieldErrors });
        return;
    }

    try {
        const category = await prisma.category.create({
            data: { ...parsed.data, userId: req.userId! },
        });
        res.status(201).json({ category });
    } catch {
        res.status(409).json({ error: 'Category already exists' });
    }
};
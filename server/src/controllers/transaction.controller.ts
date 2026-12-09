import { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';

const transactionSchema = z.object({
    amount: z.number().positive(),
    type: z.enum(['INCOME', 'EXPENSE']),
    categoryId: z.string().uuid(),
    note: z.string().optional(),
    date: z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
});

export const getTransactions = async (req: AuthRequest, res: Response) => {
    const { month, type, categoryId, page = '1', limit = '20' } = req.query;

    const where: any = { userId: req.userId! };
    if (type === 'INCOME' || type === 'EXPENSE') where.type = type;
    if (typeof categoryId === 'string') where.categoryId = categoryId;

    // กรองตามเดือน เช่น ?month=2026-12
    if (typeof month === 'string' && /^\d{4}-\d{2}$/.test(month)) {
        const [year, m] = month.split('-').map(Number);
        where.date = {
            gte: new Date(year, m - 1, 1),
            lt: new Date(year, m, 1),
        };
    }

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(100, Math.max(1, Number(limit)));

    const [transactions, total] = await Promise.all([
        prisma.transaction.findMany({
            where,
            include: { category: { select: { id: true, name: true, icon: true } } },
            orderBy: { date: 'desc' },
            skip: (pageNum - 1) * limitNum,
            take: limitNum,
        }),
        prisma.transaction.count({ where }),
    ]);

    res.json({
        transactions,
        pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
    });
};

export const createTransaction = async (req: AuthRequest, res: Response) => {
    const parsed = transactionSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.flatten().fieldErrors });
        return;
    }

    // เช็กว่า categoryId เป็นของ user นี้จริง (ป้องกันการแอบใช้ category ของคนอื่น)
    const category = await prisma.category.findFirst({
        where: { id: parsed.data.categoryId, userId: req.userId! },
    });
    if (!category) {
        res.status(404).json({ error: 'Category not found' });
        return;
    }

    const transaction = await prisma.transaction.create({
        data: {
            ...parsed.data,
            date: new Date(parsed.data.date),
            userId: req.userId!,
        },
        include: { category: { select: { id: true, name: true, icon: true } } },
    });

    res.status(201).json({ transaction });
};

export const updateTransaction = async (req: AuthRequest, res: Response) => {
    const parsed = transactionSchema.partial().safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.flatten().fieldErrors });
        return;
    }

    const existing = await prisma.transaction.findFirst({
        where: { id: String(req.params.id), userId: req.userId! },
    });
    if (!existing) {
        res.status(404).json({ error: 'Transaction not found' });
        return;
    }

    const updated = await prisma.transaction.update({
        where: { id: existing.id },
        data: {
            ...parsed.data,
            date: parsed.data.date ? new Date(parsed.data.date) : undefined,
        },
        include: { category: { select: { id: true, name: true, icon: true } } },
    });

    res.json({ transaction: updated });
};

export const deleteTransaction = async (req: AuthRequest, res: Response) => {
    const deleted = await prisma.transaction.deleteMany({
        where: { id: String(req.params.id), userId: req.userId! },
    });
    if (deleted.count === 0) {
        res.status(404).json({ error: 'Transaction not found' });
        return;
    }
    res.json({ message: 'Deleted successfully' });
};
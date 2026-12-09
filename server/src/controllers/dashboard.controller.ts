import { Response } from 'express';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';

export const getDashboardSummary = async (req: AuthRequest, res: Response) => {
    const month = typeof req.query.month === 'string'
        ? req.query.month
        : new Date().toISOString().slice(0, 7); // default เป็นเดือนปัจจุบัน เช่น "2026-12"

    const [year, m] = month.split('-').map(Number);
    const dateFilter = {
        gte: new Date(year, m - 1, 1),
        lt: new Date(year, m, 1),
    };

    // 1. รวมยอด INCOME กับ EXPENSE
    const totals = await prisma.transaction.groupBy({
        by: ['type'],
        where: { userId: req.userId!, date: dateFilter },
        _sum: { amount: true },
    });

    const totalIncome = Number(totals.find((t) => t.type === 'INCOME')?._sum.amount ?? 0);
    const totalExpense = Number(totals.find((t) => t.type === 'EXPENSE')?._sum.amount ?? 0);

    // 2. รวมยอดรายจ่ายแยกตามหมวดหมู่ (สำหรับเอาไปวาดกราฟ)
    const expenseByCategoryRaw = await prisma.transaction.groupBy({
        by: ['categoryId'],
        where: { userId: req.userId!, type: 'EXPENSE', date: dateFilter },
        _sum: { amount: true },
    });

    const categories = await prisma.category.findMany({
        where: { userId: req.userId! },
        select: { id: true, name: true, icon: true },
    });
    const catMap = new Map(categories.map((c) => [c.id, c]));

    const expenseByCategory = expenseByCategoryRaw.map((item) => ({
        categoryId: item.categoryId,
        name: catMap.get(item.categoryId)?.name ?? 'Unknown',
        icon: catMap.get(item.categoryId)?.icon ?? '📌',
        total: Number(item._sum.amount ?? 0),
    }));

    res.json({
        month,
        totalIncome,
        totalExpense,
        balance: totalIncome - totalExpense,
        expenseByCategory,
    });
};
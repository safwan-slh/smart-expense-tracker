import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { AuthRequest } from '../middlewares/auth.middleware';

const registerSchema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(6),
});

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
});

const signToken = (userId: string) =>
    jwt.sign({ userId }, process.env.JWT_SECRET!, { expiresIn: '7d' });

export const register = async (req: Request, res: Response) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.flatten().fieldErrors });
        return;
    }

    const { name, email, password } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
        res.status(409).json({ error: 'Email already in use' });
        return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // สร้าง User พร้อมหมวดหมู่เริ่มต้นในคำสั่งเดียว (Nested Write ของ Prisma)
    const user = await prisma.user.create({
        data: {
            name,
            email,
            passwordHash,
            categories: {
                create: [
                    { name: 'Food', type: 'EXPENSE', icon: '🍔' },
                    { name: 'Transport', type: 'EXPENSE', icon: '🚆' },
                    { name: 'Bills', type: 'EXPENSE', icon: '💡' },
                    { name: 'Salary', type: 'INCOME', icon: '💰' },
                ],
            },
        },
        select: { id: true, name: true, email: true, createdAt: true }, // ไม่ส่ง passwordHash กลับ
    });

    res.status(201).json({ user, token: signToken(user.id) });
};

export const login = async (req: Request, res: Response) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.flatten().fieldErrors });
        return;
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        res.status(401).json({ error: 'Invalid email or password' });
        return;
    }

    res.json({
        user: { id: user.id, name: user.name, email: user.email },
        token: signToken(user.id),
    });
};

export const me = async (req: AuthRequest, res: Response) => {
    const user = await prisma.user.findUnique({
        where: { id: req.userId },
        select: { id: true, name: true, email: true, createdAt: true },
    });
    res.json({ user });
};
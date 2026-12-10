'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { Trash2, LogOut } from 'lucide-react';
import { apiFetch } from '@/lib/api';

const COLORS = ['#0f172a', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function DashboardPage() {
    const router = useRouter();
    const [month] = useState(() => new Date().toISOString().slice(0, 7));
    const [summary, setSummary] = useState<any>(null);
    const [transactions, setTransactions] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);

    // Form state
    const [amount, setAmount] = useState('');
    const [type, setType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');
    const [categoryId, setCategoryId] = useState('');
    const [note, setNote] = useState('');
    const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

    const loadData = async () => {
        try {
            const [sumRes, txRes, catRes] = await Promise.all([
                apiFetch(`/dashboard/summary?month=${month}`),
                apiFetch<{ transactions: any[] }>(`/transactions?month=${month}`),
                apiFetch<{ categories: any[] }>('/categories'),
            ]);
            setSummary(sumRes);
            setTransactions(txRes.transactions);
            setCategories(catRes.categories);
            if (!categoryId && catRes.categories.length > 0) {
                setCategoryId(catRes.categories[0].id);
            }
        } catch {
            router.push('/login');
        }
    };

    useEffect(() => {
        if (!localStorage.getItem('token')) {
            router.push('/login');
            return;
        }
        loadData();
    }, [month]);

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        await apiFetch('/transactions', {
            method: 'POST',
            body: JSON.stringify({ amount: Number(amount), type, categoryId, note, date }),
        });
        setAmount('');
        setNote('');
        loadData();
    };

    const handleDelete = async (id: string) => {
        await apiFetch(`/transactions/${id}`, { method: 'DELETE' });
        loadData();
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        router.push('/login');
    };

    const filteredCategories = categories.filter((c) => c.type === type);

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 p-6">
            <div className="max-w-5xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-2xl font-bold">Expense Dashboard</h1>
                        <p className="text-sm text-slate-500">Month: {month}</p>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-2 text-sm px-3 py-2 border rounded-lg bg-white hover:bg-slate-100"
                    >
                        <LogOut size={16} /> Logout
                    </button>
                </div>

                {/* Summary Cards */}
                {summary && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-white p-5 rounded-xl border">
                            <p className="text-sm text-slate-500">Income</p>
                            <p className="text-2xl font-bold text-emerald-600">฿{summary.totalIncome.toLocaleString()}</p>
                        </div>
                        <div className="bg-white p-5 rounded-xl border">
                            <p className="text-sm text-slate-500">Expense</p>
                            <p className="text-2xl font-bold text-rose-600">฿{summary.totalExpense.toLocaleString()}</p>
                        </div>
                        <div className="bg-white p-5 rounded-xl border">
                            <p className="text-sm text-slate-500">Balance</p>
                            <p className="text-2xl font-bold">฿{summary.balance.toLocaleString()}</p>
                        </div>
                    </div>
                )}

                {/* Form + Chart */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <form onSubmit={handleAdd} className="bg-white p-6 rounded-xl border space-y-3">
                        <h2 className="font-semibold text-lg">Add Transaction</h2>
                        <div className="flex gap-2">
                            {(['EXPENSE', 'INCOME'] as const).map((t) => (
                                <button
                                    type="button"
                                    key={t}
                                    onClick={() => {
                                        setType(t);
                                        const first = categories.find((c) => c.type === t);
                                        if (first) setCategoryId(first.id);
                                    }}
                                    className={`flex-1 py-2 rounded-lg text-sm font-medium border ${type === t ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'
                                        }`}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>
                        <input
                            type="number"
                            step="0.01"
                            placeholder="Amount (THB)"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            className="w-full border rounded-lg px-3 py-2"
                            required
                        />
                        <select
                            value={categoryId}
                            onChange={(e) => setCategoryId(e.target.value)}
                            className="w-full border rounded-lg px-3 py-2"
                            required
                        >
                            {filteredCategories.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.icon} {c.name}
                                </option>
                            ))}
                        </select>
                        <input
                            type="text"
                            placeholder="Note (e.g. ข้าวผัดกระเพรา)"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            className="w-full border rounded-lg px-3 py-2"
                        />
                        <input
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            className="w-full border rounded-lg px-3 py-2"
                            required
                        />
                        <button className="w-full bg-slate-900 text-white py-2.5 rounded-lg font-medium hover:bg-slate-800">
                            Save Transaction
                        </button>
                    </form>

                    <div className="bg-white p-6 rounded-xl border">
                        <h2 className="font-semibold text-lg mb-4">Expense by Category</h2>
                        {summary?.expenseByCategory?.length > 0 ? (
                            <div className="h-64">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={summary.expenseByCategory}
                                            dataKey="total"
                                            nameKey="name"
                                            cx="50%"
                                            cy="50%"
                                            outerRadius={80}
                                            label
                                        >
                                            {summary.expenseByCategory.map((_: any, i: number) => (
                                                <Cell key={i} fill={COLORS[i % COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                        ) : (
                            <p className="text-sm text-slate-400">No expense data yet</p>
                        )}
                    </div>
                </div>

                {/* Transaction List */}
                <div className="bg-white p-6 rounded-xl border">
                    <h2 className="font-semibold text-lg mb-4">Recent Transactions</h2>
                    <div className="divide-y">
                        {transactions.map((tx) => (
                            <div key={tx.id} className="py-3 flex justify-between items-center">
                                <div>
                                    <p className="font-medium">
                                        {tx.category?.icon} {tx.note || tx.category?.name}
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        {tx.category?.name} • {new Date(tx.date).toLocaleDateString()}
                                    </p>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span className={tx.type === 'INCOME' ? 'text-emerald-600 font-semibold' : 'text-rose-600 font-semibold'}>
                                        {tx.type === 'INCOME' ? '+' : '-'}฿{Number(tx.amount).toLocaleString()}
                                    </span>
                                    <button onClick={() => handleDelete(tx.id)} className="text-slate-400 hover:text-rose-600">
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
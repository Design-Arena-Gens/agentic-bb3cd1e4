'use client';

import React, { useState, useEffect } from 'react';
import { getDB, Account, JournalEntry, generateId } from '@/lib/db';
import { createJournalEntry } from '@/lib/accounting';
import { formatCurrency } from '@/lib/accounting';
import { Plus, Search, Edit, Trash2, X } from 'lucide-react';

export default function Journal() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [filteredEntries, setFilteredEntries] = useState<JournalEntry[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showNewEntry, setShowNewEntry] = useState(false);
  const [showNewAccount, setShowNewAccount] = useState(false);

  const [entryForm, setEntryForm] = useState({
    date: new Date().toISOString().split('T')[0],
    description: '',
    lines: [
      { accountId: '', debit: 0, credit: 0 },
      { accountId: '', debit: 0, credit: 0 },
    ],
  });

  const [accountForm, setAccountForm] = useState({
    name: '',
    type: 'asset' as 'asset' | 'liability' | 'equity' | 'revenue' | 'expense',
  });

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const filtered = journalEntries.filter(entry =>
      entry.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      entry.entries.some(e => e.accountName.toLowerCase().includes(searchTerm.toLowerCase()))
    );
    setFilteredEntries(filtered);
  }, [searchTerm, journalEntries]);

  const loadData = async () => {
    const db = await getDB();
    const accs = await db.getAll('accounts');
    const entries = await db.getAll('journalEntries');
    setAccounts(accs.sort((a, b) => a.name.localeCompare(b.name)));
    setJournalEntries(entries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
  };

  const handleAddLine = () => {
    setEntryForm({
      ...entryForm,
      lines: [...entryForm.lines, { accountId: '', debit: 0, credit: 0 }],
    });
  };

  const handleRemoveLine = (index: number) => {
    if (entryForm.lines.length > 2) {
      setEntryForm({
        ...entryForm,
        lines: entryForm.lines.filter((_, i) => i !== index),
      });
    }
  };

  const handleLineChange = (index: number, field: string, value: any) => {
    const newLines = [...entryForm.lines];
    newLines[index] = { ...newLines[index], [field]: field === 'accountId' ? value : parseFloat(value) || 0 };
    setEntryForm({ ...entryForm, lines: newLines });
  };

  const getTotals = () => {
    const totalDebit = entryForm.lines.reduce((sum, line) => sum + line.debit, 0);
    const totalCredit = entryForm.lines.reduce((sum, line) => sum + line.credit, 0);
    return { totalDebit, totalCredit, difference: totalDebit - totalCredit };
  };

  const handleSubmitEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createJournalEntry(
        entryForm.date,
        entryForm.description,
        entryForm.lines.filter(line => line.accountId)
      );
      setShowNewEntry(false);
      setEntryForm({
        date: new Date().toISOString().split('T')[0],
        description: '',
        lines: [
          { accountId: '', debit: 0, credit: 0 },
          { accountId: '', debit: 0, credit: 0 },
        ],
      });
      loadData();
    } catch (error: any) {
      alert(error.message);
    }
  };

  const handleSubmitAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const db = await getDB();
    const newAccount: Account = {
      id: await generateId('acc'),
      name: accountForm.name,
      type: accountForm.type,
      balance: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await db.add('accounts', newAccount);
    setShowNewAccount(false);
    setAccountForm({ name: '', type: 'asset' });
    loadData();
  };

  const totals = getTotals();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-900">Journal Entries</h1>
        <div className="flex space-x-3">
          <button
            onClick={() => setShowNewAccount(true)}
            className="px-4 py-2 bg-success-600 text-white rounded-lg hover:bg-success-700 transition-colors flex items-center space-x-2"
          >
            <Plus size={20} />
            <span>New Account</span>
          </button>
          <button
            onClick={() => setShowNewEntry(true)}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
          >
            <Plus size={20} />
            <span>New Entry</span>
          </button>
        </div>
      </div>

      {/* Accounts Section */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Chart of Accounts</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Account Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Balance</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {accounts.map((account) => (
                <tr key={account.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{account.name}</td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-primary-100 text-primary-800">
                      {account.type}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-right text-gray-900">
                    {formatCurrency(account.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-xl shadow-md p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Search entries..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
      </div>

      {/* Journal Entries Table */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Transactions</h2>
        <div className="space-y-4">
          {filteredEntries.length === 0 ? (
            <p className="text-center text-gray-500 py-8">No journal entries found</p>
          ) : (
            filteredEntries.map((entry) => (
              <div key={entry.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="font-semibold text-gray-900">{entry.description}</h3>
                    <p className="text-sm text-gray-600">{new Date(entry.date).toLocaleDateString()}</p>
                  </div>
                </div>
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left">Account</th>
                      <th className="px-4 py-2 text-right">Debit</th>
                      <th className="px-4 py-2 text-right">Credit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entry.entries.map((line, idx) => (
                      <tr key={idx} className="border-t border-gray-100">
                        <td className="px-4 py-2">{line.accountName}</td>
                        <td className="px-4 py-2 text-right">{line.debit > 0 ? formatCurrency(line.debit) : '-'}</td>
                        <td className="px-4 py-2 text-right">{line.credit > 0 ? formatCurrency(line.credit) : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))
          )}
        </div>
      </div>

      {/* New Entry Modal */}
      {showNewEntry && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-2xl font-bold text-gray-900">New Journal Entry</h2>
              <button onClick={() => setShowNewEntry(false)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleSubmitEntry} className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Date</label>
                  <input
                    type="date"
                    value={entryForm.date}
                    onChange={(e) => setEntryForm({ ...entryForm, date: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Description</label>
                  <input
                    type="text"
                    value={entryForm.description}
                    onChange={(e) => setEntryForm({ ...entryForm, description: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  />
                </div>
              </div>

              <div className="space-y-3">
                {entryForm.lines.map((line, index) => (
                  <div key={index} className="grid grid-cols-12 gap-3 items-center">
                    <div className="col-span-6">
                      <select
                        value={line.accountId}
                        onChange={(e) => handleLineChange(index, 'accountId', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                        required
                      >
                        <option value="">Select Account</option>
                        {accounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>{acc.name} ({acc.type})</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2">
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Debit"
                        value={line.debit || ''}
                        onChange={(e) => handleLineChange(index, 'debit', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                      />
                    </div>
                    <div className="col-span-2">
                      <input
                        type="number"
                        step="0.01"
                        placeholder="Credit"
                        value={line.credit || ''}
                        onChange={(e) => handleLineChange(index, 'credit', e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                      />
                    </div>
                    <div className="col-span-2 flex justify-end">
                      {entryForm.lines.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(index)}
                          className="p-2 text-danger-600 hover:bg-danger-50 rounded-lg"
                        >
                          <Trash2 size={20} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddLine}
                className="text-primary-600 hover:text-primary-700 flex items-center space-x-2"
              >
                <Plus size={20} />
                <span>Add Line</span>
              </button>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex justify-between text-sm">
                  <span>Total Debit:</span>
                  <span className="font-semibold">{formatCurrency(totals.totalDebit)}</span>
                </div>
                <div className="flex justify-between text-sm mt-2">
                  <span>Total Credit:</span>
                  <span className="font-semibold">{formatCurrency(totals.totalCredit)}</span>
                </div>
                <div className={`flex justify-between text-sm mt-2 font-bold ${Math.abs(totals.difference) < 0.01 ? 'text-success-600' : 'text-danger-600'}`}>
                  <span>Difference:</span>
                  <span>{formatCurrency(Math.abs(totals.difference))}</span>
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowNewEntry(false)}
                  className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={Math.abs(totals.difference) >= 0.01}
                  className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
                >
                  Create Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Account Modal */}
      {showNewAccount && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-2xl font-bold text-gray-900">New Account</h2>
              <button onClick={() => setShowNewAccount(false)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>
            <form onSubmit={handleSubmitAccount} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Account Name</label>
                <input
                  type="text"
                  value={accountForm.name}
                  onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Account Type</label>
                <select
                  value={accountForm.type}
                  onChange={(e) => setAccountForm({ ...accountForm, type: e.target.value as any })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                  required
                >
                  <option value="asset">Asset</option>
                  <option value="liability">Liability</option>
                  <option value="equity">Equity</option>
                  <option value="revenue">Revenue</option>
                  <option value="expense">Expense</option>
                </select>
              </div>
              <div className="flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowNewAccount(false)}
                  className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-success-600 text-white rounded-lg hover:bg-success-700"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

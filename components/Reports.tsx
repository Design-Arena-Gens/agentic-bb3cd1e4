'use client';

import React, { useState, useEffect } from 'react';
import { getDB, Settings } from '@/lib/db';
import { getProfitLoss, getBalanceSheet, getTrialBalance, getLedger } from '@/lib/accounting';
import { formatCurrency } from '@/lib/accounting';
import { generateProfitLossReportPDF, generateBalanceSheetPDF, generateTrialBalancePDF } from '@/lib/pdf';
import { Download, FileText, BarChart3 } from 'lucide-react';

export default function Reports() {
  const [reportType, setReportType] = useState<'profit-loss' | 'balance-sheet' | 'trial-balance' | 'ledger'>('profit-loss');
  const [settings, setSettings] = useState<Settings | null>(null);
  const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [reportData, setReportData] = useState<any>(null);
  const [selectedAccount, setSelectedAccount] = useState('');
  const [accounts, setAccounts] = useState<any[]>([]);

  useEffect(() => {
    loadSettings();
    loadAccounts();
  }, []);

  const loadSettings = async () => {
    const db = await getDB();
    const sett = await db.get('settings', 'settings-1');
    setSettings(sett || null);
  };

  const loadAccounts = async () => {
    const db = await getDB();
    const accs = await db.getAll('accounts');
    setAccounts(accs.sort((a, b) => a.name.localeCompare(b.name)));
  };

  const generateReport = async () => {
    try {
      switch (reportType) {
        case 'profit-loss':
          const plData = await getProfitLoss(startDate, endDate);
          setReportData(plData);
          break;
        case 'balance-sheet':
          const bsData = await getBalanceSheet(endDate);
          setReportData(bsData);
          break;
        case 'trial-balance':
          const tbData = await getTrialBalance(endDate);
          setReportData(tbData);
          break;
        case 'ledger':
          if (selectedAccount) {
            const ledgerData = await getLedger(selectedAccount, startDate, endDate);
            setReportData(ledgerData);
          } else {
            alert('Please select an account for ledger report');
          }
          break;
      }
    } catch (error: any) {
      alert('Error generating report: ' + error.message);
    }
  };

  const downloadPDF = () => {
    if (!settings || !reportData) {
      alert('Please generate report first');
      return;
    }

    let pdf;
    switch (reportType) {
      case 'profit-loss':
        pdf = generateProfitLossReportPDF(reportData, settings, startDate, endDate);
        pdf.save('Profit-Loss-Statement.pdf');
        break;
      case 'balance-sheet':
        pdf = generateBalanceSheetPDF(reportData, settings, endDate);
        pdf.save('Balance-Sheet.pdf');
        break;
      case 'trial-balance':
        pdf = generateTrialBalancePDF(reportData, settings, endDate);
        pdf.save('Trial-Balance.pdf');
        break;
    }
  };

  const renderReport = () => {
    if (!reportData) {
      return (
        <div className="text-center py-12">
          <FileText size={48} className="mx-auto text-gray-400 mb-4" />
          <p className="text-gray-500">Click "Generate Report" to view the report</p>
        </div>
      );
    }

    switch (reportType) {
      case 'profit-loss':
        return (
          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-md p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Revenue</h3>
              <table className="w-full">
                <tbody>
                  {reportData.revenue.map((acc: any) => (
                    <tr key={acc.id} className="border-b">
                      <td className="py-2">{acc.name}</td>
                      <td className="py-2 text-right font-medium">{formatCurrency(acc.amount)}</td>
                    </tr>
                  ))}
                  <tr className="font-bold">
                    <td className="py-3">Total Revenue</td>
                    <td className="py-3 text-right">{formatCurrency(reportData.totalRevenue)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="bg-white rounded-xl shadow-md p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Expenses</h3>
              <table className="w-full">
                <tbody>
                  {reportData.expenses.map((acc: any) => (
                    <tr key={acc.id} className="border-b">
                      <td className="py-2">{acc.name}</td>
                      <td className="py-2 text-right font-medium">{formatCurrency(acc.amount)}</td>
                    </tr>
                  ))}
                  <tr className="font-bold">
                    <td className="py-3">Total Expenses</td>
                    <td className="py-3 text-right">{formatCurrency(reportData.totalExpenses)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className={`rounded-xl shadow-md p-6 ${reportData.netProfit >= 0 ? 'bg-success-50' : 'bg-danger-50'}`}>
              <div className="flex justify-between items-center">
                <h3 className={`text-2xl font-bold ${reportData.netProfit >= 0 ? 'text-success-900' : 'text-danger-900'}`}>
                  {reportData.netProfit >= 0 ? 'Net Profit' : 'Net Loss'}
                </h3>
                <p className={`text-3xl font-bold ${reportData.netProfit >= 0 ? 'text-success-900' : 'text-danger-900'}`}>
                  {formatCurrency(Math.abs(reportData.netProfit))}
                </p>
              </div>
            </div>
          </div>
        );

      case 'balance-sheet':
        return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-xl shadow-md p-6">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Assets</h3>
              <table className="w-full">
                <tbody>
                  {reportData.assets.map((acc: any) => (
                    <tr key={acc.id} className="border-b">
                      <td className="py-2">{acc.name}</td>
                      <td className="py-2 text-right font-medium">{formatCurrency(acc.amount)}</td>
                    </tr>
                  ))}
                  <tr className="font-bold">
                    <td className="py-3">Total Assets</td>
                    <td className="py-3 text-right">{formatCurrency(reportData.totalAssets)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="space-y-6">
              <div className="bg-white rounded-xl shadow-md p-6">
                <h3 className="text-xl font-bold text-gray-900 mb-4">Liabilities</h3>
                <table className="w-full">
                  <tbody>
                    {reportData.liabilities.map((acc: any) => (
                      <tr key={acc.id} className="border-b">
                        <td className="py-2">{acc.name}</td>
                        <td className="py-2 text-right font-medium">{formatCurrency(acc.amount)}</td>
                      </tr>
                    ))}
                    <tr className="font-bold">
                      <td className="py-3">Total Liabilities</td>
                      <td className="py-3 text-right">{formatCurrency(reportData.totalLiabilities)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="bg-white rounded-xl shadow-md p-6">
                <h3 className="text-xl font-bold text-gray-900 mb-4">Equity</h3>
                <table className="w-full">
                  <tbody>
                    {reportData.equity.map((acc: any) => (
                      <tr key={acc.id} className="border-b">
                        <td className="py-2">{acc.name}</td>
                        <td className="py-2 text-right font-medium">{formatCurrency(acc.amount)}</td>
                      </tr>
                    ))}
                    <tr className="font-bold">
                      <td className="py-3">Total Equity</td>
                      <td className="py-3 text-right">{formatCurrency(reportData.totalEquity)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );

      case 'trial-balance':
        return (
          <div className="bg-white rounded-xl shadow-md p-6">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Account</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Debit</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Credit</th>
                </tr>
              </thead>
              <tbody>
                {reportData.accounts.map((acc: any) => (
                  <tr key={acc.id} className="border-b">
                    <td className="px-4 py-3">{acc.name}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-1 text-xs font-semibold rounded-full bg-primary-100 text-primary-800">
                        {acc.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">{formatCurrency(acc.debit)}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(acc.credit)}</td>
                  </tr>
                ))}
                <tr className="font-bold bg-gray-50">
                  <td className="px-4 py-3" colSpan={2}>TOTAL</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(reportData.totalDebit)}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(reportData.totalCredit)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        );

      case 'ledger':
        return (
          <div className="bg-white rounded-xl shadow-md p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4">
              Ledger: {reportData.account.name}
            </h3>
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Description</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Debit</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Credit</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Balance</th>
                </tr>
              </thead>
              <tbody>
                {reportData.entries.map((entry: any) => {
                  const accountEntry = entry.entries.find((e: any) => e.accountId === selectedAccount);
                  return (
                    <tr key={entry.id} className="border-b">
                      <td className="px-4 py-3">{new Date(entry.date).toLocaleDateString()}</td>
                      <td className="px-4 py-3">{entry.description}</td>
                      <td className="px-4 py-3 text-right">{accountEntry?.debit > 0 ? formatCurrency(accountEntry.debit) : '-'}</td>
                      <td className="px-4 py-3 text-right">{accountEntry?.credit > 0 ? formatCurrency(accountEntry.credit) : '-'}</td>
                      <td className="px-4 py-3 text-right font-medium">{formatCurrency(entry.runningBalance)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-900">Reports</h1>
        {reportData && reportType !== 'ledger' && (
          <button
            onClick={downloadPDF}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
          >
            <Download size={20} />
            <span>Download PDF</span>
          </button>
        )}
      </div>

      {/* Report Type Selection */}
      <div className="bg-white rounded-xl shadow-md p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <button
            onClick={() => setReportType('profit-loss')}
            className={`p-4 rounded-lg border-2 transition-all ${
              reportType === 'profit-loss'
                ? 'border-primary-600 bg-primary-50'
                : 'border-gray-200 hover:border-primary-300'
            }`}
          >
            <BarChart3 size={32} className={reportType === 'profit-loss' ? 'text-primary-600' : 'text-gray-400'} />
            <h3 className="font-semibold mt-2">Profit & Loss</h3>
          </button>

          <button
            onClick={() => setReportType('balance-sheet')}
            className={`p-4 rounded-lg border-2 transition-all ${
              reportType === 'balance-sheet'
                ? 'border-primary-600 bg-primary-50'
                : 'border-gray-200 hover:border-primary-300'
            }`}
          >
            <FileText size={32} className={reportType === 'balance-sheet' ? 'text-primary-600' : 'text-gray-400'} />
            <h3 className="font-semibold mt-2">Balance Sheet</h3>
          </button>

          <button
            onClick={() => setReportType('trial-balance')}
            className={`p-4 rounded-lg border-2 transition-all ${
              reportType === 'trial-balance'
                ? 'border-primary-600 bg-primary-50'
                : 'border-gray-200 hover:border-primary-300'
            }`}
          >
            <FileText size={32} className={reportType === 'trial-balance' ? 'text-primary-600' : 'text-gray-400'} />
            <h3 className="font-semibold mt-2">Trial Balance</h3>
          </button>

          <button
            onClick={() => setReportType('ledger')}
            className={`p-4 rounded-lg border-2 transition-all ${
              reportType === 'ledger'
                ? 'border-primary-600 bg-primary-50'
                : 'border-gray-200 hover:border-primary-300'
            }`}
          >
            <FileText size={32} className={reportType === 'ledger' ? 'text-primary-600' : 'text-gray-400'} />
            <h3 className="font-semibold mt-2">Ledger</h3>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {reportType === 'ledger' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Select Account *</label>
              <select
                value={selectedAccount}
                onChange={(e) => setSelectedAccount(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
              >
                <option value="">Select Account</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.type})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div className="flex items-end">
            <button
              onClick={generateReport}
              className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
            >
              Generate Report
            </button>
          </div>
        </div>
      </div>

      {/* Report Display */}
      {renderReport()}
    </div>
  );
}

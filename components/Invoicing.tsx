'use client';

import React, { useState, useEffect } from 'react';
import { getDB, Invoice, Party, InventoryItem, Settings, generateId } from '@/lib/db';
import { createJournalEntry } from '@/lib/accounting';
import { formatCurrency } from '@/lib/accounting';
import { generateInvoicePDF } from '@/lib/pdf';
import { Plus, Search, FileText, Download, X } from 'lucide-react';

export default function Invoicing() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [filteredInvoices, setFilteredInvoices] = useState<Invoice[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState({
    invoiceNumber: '',
    date: new Date().toISOString().split('T')[0],
    partyId: '',
    partyType: 'customer' as 'customer' | 'vendor',
    billingAddress: '',
    shippingAddress: '',
    items: [] as Array<{
      itemId: string;
      itemName: string;
      quantity: number;
      unitPrice: number;
      discount: number;
      gstRate: number;
    }>,
  });

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const filtered = invoices.filter(inv =>
      inv.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.partyName.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFilteredInvoices(filtered);
  }, [searchTerm, invoices]);

  const loadData = async () => {
    const db = await getDB();
    const invs = await db.getAll('invoices');
    const pts = await db.getAll('parties');
    const items = await db.getAll('inventory');
    const sett = await db.get('settings', 'settings-1');

    setInvoices(invs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
    setParties(pts);
    setInventory(items);
    setSettings(sett || null);

    // Generate next invoice number
    const nextNum = invs.length + 1;
    setForm(prev => ({
      ...prev,
      invoiceNumber: `INV-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`,
    }));
  };

  const handlePartyChange = (partyId: string) => {
    const party = parties.find(p => p.id === partyId);
    if (party) {
      setForm({
        ...form,
        partyId,
        partyType: party.type,
        billingAddress: `${party.address}, ${party.city}, ${party.state} - ${party.pincode}`,
        shippingAddress: `${party.address}, ${party.city}, ${party.state} - ${party.pincode}`,
      });
    }
  };

  const handleAddItem = () => {
    setForm({
      ...form,
      items: [
        ...form.items,
        { itemId: '', itemName: '', quantity: 1, unitPrice: 0, discount: 0, gstRate: 18 },
      ],
    });
  };

  const handleRemoveItem = (index: number) => {
    setForm({
      ...form,
      items: form.items.filter((_, i) => i !== index),
    });
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    const newItems = [...form.items];

    if (field === 'itemId') {
      const item = inventory.find(i => i.id === value);
      if (item) {
        newItems[index] = {
          ...newItems[index],
          itemId: value,
          itemName: item.name,
          unitPrice: item.unitPrice,
          gstRate: item.gstRate,
        };
      }
    } else {
      newItems[index] = { ...newItems[index], [field]: value };
    }

    setForm({ ...form, items: newItems });
  };

  const calculateInvoice = () => {
    let subtotal = 0;
    let totalDiscount = 0;
    let totalGst = 0;

    const itemsWithAmount = form.items.map(item => {
      const itemSubtotal = item.quantity * item.unitPrice;
      const discountAmount = (itemSubtotal * item.discount) / 100;
      const afterDiscount = itemSubtotal - discountAmount;
      const gstAmount = (afterDiscount * item.gstRate) / 100;
      const amount = afterDiscount + gstAmount;

      subtotal += itemSubtotal;
      totalDiscount += discountAmount;
      totalGst += gstAmount;

      return { ...item, amount };
    });

    const total = subtotal - totalDiscount + totalGst;

    return { itemsWithAmount, subtotal, totalDiscount, totalGst, total };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (form.items.length === 0) {
      alert('Please add at least one item');
      return;
    }

    const party = parties.find(p => p.id === form.partyId);
    if (!party) {
      alert('Please select a party');
      return;
    }

    const db = await getDB();
    const { itemsWithAmount, subtotal, totalDiscount, totalGst, total } = calculateInvoice();

    // Create invoice
    const invoice: Invoice = {
      id: await generateId('inv'),
      invoiceNumber: form.invoiceNumber,
      date: form.date,
      partyId: form.partyId,
      partyName: party.name,
      partyType: form.partyType,
      billingAddress: form.billingAddress,
      shippingAddress: form.shippingAddress,
      items: itemsWithAmount,
      subtotal,
      totalDiscount,
      totalGst,
      total,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Update inventory quantities
    for (const item of itemsWithAmount) {
      const invItem = await db.get('inventory', item.itemId);
      if (invItem) {
        invItem.quantity -= item.quantity;
        invItem.updatedAt = new Date().toISOString();
        await db.put('inventory', invItem);
      }
    }

    // Create journal entry
    const journalEntries = [];

    if (form.partyType === 'customer') {
      // Debit: Accounts Receivable
      journalEntries.push({
        accountId: 'acc-ar',
        debit: total,
        credit: 0,
      });
      // Credit: Sales Revenue
      journalEntries.push({
        accountId: 'acc-sales',
        debit: 0,
        credit: subtotal - totalDiscount,
      });
    } else {
      // Debit: Inventory/Purchases
      journalEntries.push({
        accountId: 'acc-inventory',
        debit: subtotal - totalDiscount,
        credit: 0,
      });
      // Credit: Accounts Payable
      journalEntries.push({
        accountId: 'acc-ap',
        debit: 0,
        credit: total,
      });
    }

    const journalEntry = await createJournalEntry(
      form.date,
      `Invoice ${form.invoiceNumber} - ${party.name}`,
      journalEntries
    );

    invoice.journalEntryId = journalEntry.id;
    await db.add('invoices', invoice);

    setShowForm(false);
    resetForm();
    loadData();
  };

  const resetForm = () => {
    const nextNum = invoices.length + 2;
    setForm({
      invoiceNumber: `INV-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}`,
      date: new Date().toISOString().split('T')[0],
      partyId: '',
      partyType: 'customer',
      billingAddress: '',
      shippingAddress: '',
      items: [],
    });
  };

  const handleDownloadPDF = async (invoice: Invoice) => {
    if (!settings) {
      alert('Please configure settings first');
      return;
    }

    const pdf = generateInvoicePDF(invoice, settings);
    pdf.save(`${invoice.invoiceNumber}.pdf`);
  };

  const { itemsWithAmount, subtotal, totalDiscount, totalGst, total } = calculateInvoice();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-gray-900">Invoicing</h1>
        <button
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
          className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
        >
          <Plus size={20} />
          <span>New Invoice</span>
        </button>
      </div>

      {/* Search */}
      <div className="bg-white rounded-xl shadow-md p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Search invoices..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
      </div>

      {/* Invoices Grid */}
      <div className="grid grid-cols-1 gap-6">
        {filteredInvoices.length === 0 ? (
          <div className="bg-white rounded-xl shadow-md p-12 text-center">
            <FileText size={48} className="mx-auto text-gray-400 mb-4" />
            <p className="text-gray-500">No invoices found</p>
          </div>
        ) : (
          filteredInvoices.map((invoice) => (
            <div key={invoice.id} className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-xl font-bold text-gray-900">{invoice.invoiceNumber}</h3>
                  <p className="text-sm text-gray-600 mt-1">
                    {new Date(invoice.date).toLocaleDateString()} • {invoice.partyName}
                  </p>
                  <span className={`inline-block mt-2 px-3 py-1 text-xs font-semibold rounded-full ${
                    invoice.partyType === 'customer'
                      ? 'bg-success-100 text-success-700'
                      : 'bg-warning-100 text-warning-700'
                  }`}>
                    {invoice.partyType === 'customer' ? 'Sales Invoice' : 'Purchase Invoice'}
                  </span>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-gray-900">{formatCurrency(invoice.total)}</p>
                  <button
                    onClick={() => handleDownloadPDF(invoice)}
                    className="mt-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center space-x-2"
                  >
                    <Download size={16} />
                    <span>Download PDF</span>
                  </button>
                </div>
              </div>

              <div className="border-t pt-4">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left">Item</th>
                      <th className="px-4 py-2 text-center">Qty</th>
                      <th className="px-4 py-2 text-right">Unit Price</th>
                      <th className="px-4 py-2 text-center">Discount</th>
                      <th className="px-4 py-2 text-center">GST</th>
                      <th className="px-4 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.items.map((item, idx) => (
                      <tr key={idx} className="border-t border-gray-100">
                        <td className="px-4 py-2">{item.itemName}</td>
                        <td className="px-4 py-2 text-center">{item.quantity}</td>
                        <td className="px-4 py-2 text-right">{formatCurrency(item.unitPrice)}</td>
                        <td className="px-4 py-2 text-center">{item.discount}%</td>
                        <td className="px-4 py-2 text-center">{item.gstRate}%</td>
                        <td className="px-4 py-2 text-right font-medium">{formatCurrency(item.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="mt-4 flex justify-end">
                  <div className="w-64 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span>{formatCurrency(invoice.subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Discount:</span>
                      <span>-{formatCurrency(invoice.totalDiscount)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>GST:</span>
                      <span>{formatCurrency(invoice.totalGst)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-base border-t pt-2">
                      <span>Total:</span>
                      <span>{formatCurrency(invoice.total)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-2xl font-bold text-gray-900">New Invoice</h2>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Invoice Number *</label>
                  <input
                    type="text"
                    value={form.invoiceNumber}
                    onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Date *</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Party *</label>
                  <select
                    value={form.partyId}
                    onChange={(e) => handlePartyChange(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    required
                  >
                    <option value="">Select Party</option>
                    {parties.map((party) => (
                      <option key={party.id} value={party.id}>
                        {party.name} ({party.type})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Billing Address</label>
                  <textarea
                    value={form.billingAddress}
                    onChange={(e) => setForm({ ...form, billingAddress: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    rows={2}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Shipping Address</label>
                  <textarea
                    value={form.shippingAddress}
                    onChange={(e) => setForm({ ...form, shippingAddress: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500"
                    rows={2}
                  />
                </div>
              </div>

              <div className="border-t pt-4">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold">Items</h3>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="px-4 py-2 bg-success-600 text-white rounded-lg hover:bg-success-700 flex items-center space-x-2"
                  >
                    <Plus size={16} />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {form.items.map((item, index) => (
                    <div key={index} className="grid grid-cols-12 gap-3 items-center bg-gray-50 p-3 rounded-lg">
                      <div className="col-span-4">
                        <select
                          value={item.itemId}
                          onChange={(e) => handleItemChange(index, 'itemId', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
                          required
                        >
                          <option value="">Select Item</option>
                          {inventory.map((inv) => (
                            <option key={inv.id} value={inv.id}>
                              {inv.name} - Stock: {inv.quantity}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-1">
                        <input
                          type="number"
                          min="1"
                          placeholder="Qty"
                          value={item.quantity || ''}
                          onChange={(e) => handleItemChange(index, 'quantity', parseInt(e.target.value) || 1)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
                          required
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Price"
                          value={item.unitPrice || ''}
                          onChange={(e) => handleItemChange(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
                          required
                        />
                      </div>
                      <div className="col-span-1">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          placeholder="Disc%"
                          value={item.discount || ''}
                          onChange={(e) => handleItemChange(index, 'discount', parseFloat(e.target.value) || 0)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
                        />
                      </div>
                      <div className="col-span-1">
                        <input
                          type="number"
                          placeholder="GST%"
                          value={item.gstRate || ''}
                          onChange={(e) => handleItemChange(index, 'gstRate', parseFloat(e.target.value) || 0)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 text-sm"
                        />
                      </div>
                      <div className="col-span-2 text-right font-medium text-sm">
                        {formatCurrency(itemsWithAmount[index]?.amount || 0)}
                      </div>
                      <div className="col-span-1 text-right">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(index)}
                          className="text-danger-600 hover:text-danger-800"
                        >
                          <X size={20} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex justify-end">
                  <div className="w-64 space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Subtotal:</span>
                      <span>{formatCurrency(subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>Discount:</span>
                      <span>-{formatCurrency(totalDiscount)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>GST:</span>
                      <span>{formatCurrency(totalGst)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-lg border-t pt-2">
                      <span>Total:</span>
                      <span>{formatCurrency(total)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                >
                  Create Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

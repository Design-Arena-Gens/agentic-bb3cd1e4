'use client';

import React from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Users,
  Package,
  FileText,
  BarChart3,
  Settings as SettingsIcon,
} from 'lucide-react';

interface SidebarProps {
  currentView: string;
  onNavigate: (view: string) => void;
}

const menuItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'parties', label: 'Parties', icon: Users },
  { id: 'inventory', label: 'Inventory', icon: Package },
  { id: 'invoicing', label: 'Invoicing', icon: FileText },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export default function Sidebar({ currentView, onNavigate }: SidebarProps) {
  return (
    <aside className="fixed left-0 top-0 h-screen w-64 bg-gradient-to-b from-primary-800 to-primary-900 text-white shadow-2xl">
      <div className="p-6 border-b border-primary-700">
        <h1 className="text-2xl font-bold">YOUREKA</h1>
        <p className="text-primary-200 text-sm mt-1">by QUAZENTA</p>
      </div>
      <nav className="p-4 space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                isActive
                  ? 'bg-white text-primary-900 shadow-lg'
                  : 'text-primary-100 hover:bg-primary-700 hover:text-white'
              }`}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={20} />
              <span className="font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-primary-700">
        <p className="text-xs text-primary-300 text-center">
          © 2024 QUAZENTA
        </p>
      </div>
    </aside>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { initializeDefaultData } from '@/lib/db';
import Sidebar from '@/components/Sidebar';
import Dashboard from '@/components/Dashboard';
import Journal from '@/components/Journal';
import PartyManagement from '@/components/PartyManagement';
import Inventory from '@/components/Inventory';
import Invoicing from '@/components/Invoicing';
import Reports from '@/components/Reports';
import Settings from '@/components/Settings';

export default function Home() {
  const [currentView, setCurrentView] = useState('dashboard');
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        await initializeDefaultData();
        setIsInitialized(true);
      } catch (error) {
        console.error('Failed to initialize database:', error);
      }
    };
    init();
  }, []);

  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 to-primary-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <h2 className="text-xl font-semibold text-primary-900">Initializing YOUREKA...</h2>
        </div>
      </div>
    );
  }

  const renderView = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard />;
      case 'journal':
        return <Journal />;
      case 'parties':
        return <PartyManagement />;
      case 'inventory':
        return <Inventory />;
      case 'invoicing':
        return <Invoicing />;
      case 'reports':
        return <Reports />;
      case 'settings':
        return <Settings />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <Sidebar currentView={currentView} onNavigate={setCurrentView} />
      <main className="flex-1 p-8 ml-64">
        <div className="max-w-7xl mx-auto">
          {renderView()}
        </div>
      </main>
    </div>
  );
}

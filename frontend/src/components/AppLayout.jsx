import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import { cn } from "@/lib/utils";

const Layout = () => {
  const [collapsed,  setCollapsed]  = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const isAssistant = location.pathname.startsWith('/assistant');

  return (
    <div className="flex h-screen bg-[#fffdf5] dark:bg-[#121110] overflow-hidden">

      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      {/* Main content */}
      <main className={cn(
        'flex-1 transition-all duration-300 relative min-w-0',
        'pt-14 md:pt-0',
        isAssistant ? 'overflow-hidden' : 'overflow-y-auto'
      )}>
        <div className={cn(
          'h-full w-full',
          isAssistant
            ? 'max-w-none px-0 py-0'
            : 'max-w-screen-xl mx-auto px-4 md:px-8 pt-6 md:pt-8 pb-24 md:pb-32'
        )}>
          <Outlet />
          
        </div>
      </main>

    </div>
  );
};

export default Layout;
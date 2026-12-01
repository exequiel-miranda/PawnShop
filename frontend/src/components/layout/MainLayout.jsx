import React from 'react';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { useTheme } from '../../context/ThemeContext';

export const MainLayout = ({ children, onLogout }) => {
  const { mode } = useTheme();
  return (
    <div className='relative min-h-screen w-full overflow-x-hidden'>
      <div className="flex relative w-full z-10 px-4 md:px-6 lg:px-10">
        <Sidebar onLogout={onLogout} />
        <div className="flex flex-col flex-1 justify-start items-start min-w-0 w-full">
          <Navbar />
          <main className="p-4 md:p-6 lg:p-8 w-full flex-1 min-w-0">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
};

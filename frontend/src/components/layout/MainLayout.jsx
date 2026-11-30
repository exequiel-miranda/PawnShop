import React from 'react';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';
import { useTheme } from '../../context/ThemeContext';

export const MainLayout = ({ children, onLogout }) => {
  const { mode } = useTheme();
  return (
    <div className='relative min-h-screen w-screen overflow-x-auto'>
      <div className="flex relative w-full z-10 px-10" style={{ minWidth: '820px' }}>
        <Sidebar onLogout={onLogout} />
        <div className="flex flex-col flex-1 justify-start items-start min-w-0 w-full">
          <Navbar />
          <main className="p-8 w-full flex-1 max-[992px]:p-5 overflow-x-hidden">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
};

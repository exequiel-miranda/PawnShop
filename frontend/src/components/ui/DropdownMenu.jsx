import React, { useState, useRef, useEffect } from 'react';

export const DropdownMenu = ({ items }) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={menuRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="bg-transparent border border-transparent rounded-md py-1 px-2 cursor-pointer text-[#64748b] text-xl leading-none font-bold [transition:all_0.15s_ease]"
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = '#f1f5f9';
          e.currentTarget.style.color = '#0f172a';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = 'transparent';
          e.currentTarget.style.color = '#64748b';
        }}
        title="Acciones"
      >
        •••
      </button>

      {isOpen && (
        <div
          className="absolute right-0 top-full mt-1 bg-white border border-slate-200 rounded-lg shadow-[0_10px_15px_-3px_rgba(0,0,0,0.1),0_4px_6px_-2px_rgba(0,0,0,0.05)] z-100 min-w-40 py-1 animate-[fadeIn_0.15s_ease]"
        >
          {items.map((item, index) => {
            if (item.divider) {
              return <div key={index} className="border-t border-slate-100 my-1" />;
            }

            return (
              <button
                key={index}
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  if (item.onClick) item.onClick();
                }}
                className={`w-full text-left py-2 px-3.5 text-[0.85rem] font-medium bg-transparent border-none cursor-pointer flex items-center gap-2 transition-colors duration-150 ${item.danger ? 'text-[#e11d48] hover:bg-[#fff1f2]' : 'text-[#334155] hover:bg-[#f8fafc]'}`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

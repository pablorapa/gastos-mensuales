'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';

/**
 * Botón de hamburguesa que abre un sidebar desde la derecha.
 *
 * El sidebar se cierra:
 * - deslizándolo hacia la derecha (touch o mouse)
 * - clickeando fuera de él
 * - con la tecla Escape
 */
export function MenuLateral() {
  const { data: session } = useSession();
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [arrastre, setArrastre] = useState(0); // px desplazados hacia la derecha
  const inicioX = useRef<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const cerrar = () => {
    setAbierto(false);
    setArrastre(0);
    inicioX.current = null;
  };

  // Cerrar con Escape y bloquear scroll del body mientras está abierto
  useEffect(() => {
    if (!abierto) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cerrar();
    document.addEventListener('keydown', onKey);
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflowPrevio;
    };
  }, [abierto]);

  // Cerrar al navegar
  useEffect(() => {
    cerrar();
  }, [pathname]);

  const empezarArrastre = (x: number) => {
    inicioX.current = x;
  };

  const moverArrastre = (x: number) => {
    if (inicioX.current === null) return;
    setArrastre(Math.max(0, x - inicioX.current));
  };

  const terminarArrastre = () => {
    if (inicioX.current === null) return;
    const ancho = panelRef.current?.offsetWidth ?? 300;
    if (arrastre > Math.min(80, ancho * 0.25)) {
      cerrar();
    } else {
      setArrastre(0);
      inicioX.current = null;
    }
  };

  const arrastrando = inicioX.current !== null && arrastre > 0;
  const nombre = session?.user?.name || session?.user?.email || 'Usuario';

  const enlaces = [
    { href: '/dashboard', label: 'Inicio' },
    { href: '/cuenta-mensual', label: 'Cuenta del mes' },
  ];

  return (
    <>
      <button
        onClick={() => setAbierto(true)}
        aria-label="Abrir menú"
        aria-expanded={abierto}
        className="p-2 rounded-lg text-gray-700 hover:bg-gray-100 transition-colors"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Fondo: click afuera cierra */}
      <div
        onClick={cerrar}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 ${
          abierto ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Panel */}
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Menú"
        onTouchStart={e => empezarArrastre(e.touches[0].clientX)}
        onTouchMove={e => moverArrastre(e.touches[0].clientX)}
        onTouchEnd={terminarArrastre}
        onTouchCancel={terminarArrastre}
        onPointerDown={e => e.pointerType === 'mouse' && empezarArrastre(e.clientX)}
        onPointerMove={e => e.pointerType === 'mouse' && moverArrastre(e.clientX)}
        onPointerUp={e => e.pointerType === 'mouse' && terminarArrastre()}
        onPointerLeave={e => e.pointerType === 'mouse' && terminarArrastre()}
        style={{
          transform: abierto ? `translateX(${arrastre}px)` : 'translateX(100%)',
          transition: arrastrando ? 'none' : 'transform 300ms ease',
        }}
        className="fixed top-0 right-0 z-50 h-full w-72 max-w-[85vw] bg-white shadow-2xl flex flex-col select-none touch-pan-y"
      >
        <div className="px-6 pt-8 pb-6 border-b border-gray-200">
          <div className="w-12 h-12 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center text-lg font-bold mb-3">
            {nombre.charAt(0).toUpperCase()}
          </div>
          <p className="font-semibold text-gray-900 truncate">{nombre}</p>
          {session?.user?.name && session.user.email && (
            <p className="text-sm text-gray-500 truncate">{session.user.email}</p>
          )}
        </div>

        <nav className="flex-1 py-4">
          {enlaces.map(enlace => (
            <Link
              key={enlace.href}
              href={enlace.href}
              onClick={cerrar}
              className={`block px-6 py-3 font-medium transition-colors ${
                pathname === enlace.href
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-gray-700 hover:bg-gray-50'
              }`}
            >
              {enlace.label}
            </Link>
          ))}
        </nav>

        <div className="p-6 border-t border-gray-200">
          <button
            onClick={() => signOut()}
            className="w-full py-2.5 rounded-lg border-2 border-red-500 text-red-600 font-medium hover:bg-red-50 transition-colors"
          >
            Cerrar sesión
          </button>
        </div>
      </aside>
    </>
  );
}

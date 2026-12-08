'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Loading } from '@/components/ui/Loading';
import { Toast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { MenuLateral } from '@/components/layout/MenuLateral';
import { CuotaMensual, GastoCuentaMensual, Persona } from '@/types';
import {
  formatCurrency,
  formatDate,
  formatNumberInput,
  getCurrentMonth,
  parseNumberInput,
} from '@/lib/utils';

const nombreCorto = (p: Persona) => (p === 'Manuel' ? 'Manu' : p);
const otra = (p: Persona): Persona => (p === 'Manuel' ? 'Pablo' : 'Manuel');

/**
 * Cuenta de cierre del mes.
 *
 * Se cargan gastos que no están en la app (alquiler, expensas, etc.) y se
 * suman a las cuotas del mes. El total se divide al 50% para saber quién le
 * tiene que transferir cuánto a quién.
 */
export default function CuentaMensualPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const personaActual: Persona = session?.user?.email?.toLowerCase().includes('pablo')
    ? 'Pablo'
    : 'Manuel';

  const [mes, setMes] = useState(getCurrentMonth());
  const [gastos, setGastos] = useState<GastoCuentaMensual[]>([]);
  const [cuotas, setCuotas] = useState<CuotaMensual[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const monthInputRef = useRef<HTMLInputElement>(null);

  // Formulario
  const [persona, setPersona] = useState<Persona>('Pablo');
  const [concepto, setConcepto] = useState('');
  const [monto, setMonto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/');
  }, [status, router]);

  useEffect(() => {
    if (status === 'authenticated') setPersona(personaActual);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const cargarDatos = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/cuenta-mensual?mes=${mes}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setGastos(data.gastos || []);
      setCuotas(data.cuotas || []);
    } catch {
      setToast({ message: 'Error al cargar la cuenta del mes', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  }, [mes]);

  useEffect(() => {
    if (status === 'authenticated') cargarDatos();
  }, [status, cargarDatos]);

  if (status === 'loading' || status === 'unauthenticated') {
    return <Loading />;
  }

  const cambiarMes = (delta: number) => {
    const [year, month] = mes.split('-').map(Number);
    const fecha = new Date(year, month - 1 + delta, 1);
    setMes(`${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`);
  };

  const agregar = async (e: FormEvent) => {
    e.preventDefault();
    const montoNum = parseNumberInput(monto);
    if (!concepto.trim() || montoNum <= 0) {
      setToast({ message: 'Completá concepto y monto', type: 'error' });
      return;
    }
    setGuardando(true);
    try {
      const res = await fetch('/api/cuenta-mensual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mes, persona, concepto: concepto.trim(), monto: montoNum }),
      });
      if (!res.ok) throw new Error();
      setConcepto('');
      setMonto('');
      await cargarDatos();
    } catch {
      setToast({ message: 'Error al agregar el gasto', type: 'error' });
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (id: string) => {
    if (!confirm('¿Eliminar este gasto?')) return;
    setEliminandoId(id);
    try {
      const res = await fetch(`/api/cuenta-mensual?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      setGastos(prev => prev.filter(g => g.id !== id));
    } catch {
      setToast({ message: 'Error al eliminar el gasto', type: 'error' });
    } finally {
      setEliminandoId(null);
    }
  };

  // --- Cálculo ---
  // Gastos cargados a mano + cuotas del mes, todo en una misma lista
  const items = [
    ...gastos.map(g => ({
      key: g.id ?? '',
      id: g.id,
      persona: g.persona,
      concepto: g.concepto,
      monto: g.monto,
      detalle: null as string | null,
    })),
    ...cuotas.map(c => ({
      key: c.id ?? `${c.gastoId}-${c.numeroCuota}`,
      id: undefined,
      persona: c.persona,
      concepto: c.concepto,
      monto: c.montoCuota,
      detalle: `Cuota ${c.numeroCuota}`,
    })),
  ];

  const totalManuel = items.filter(i => i.persona === 'Manuel').reduce((s, i) => s + i.monto, 0);
  const totalPablo = items.filter(i => i.persona === 'Pablo').reduce((s, i) => s + i.monto, 0);
  const total = totalManuel + totalPablo;

  // Positivo = Manu le debe a Pablo; negativo = Pablo le debe a Manu
  const saldoFinal = (totalPablo - totalManuel) / 2;
  const deudorFinal: Persona | null = saldoFinal > 0 ? 'Manuel' : saldoFinal < 0 ? 'Pablo' : null;
  const montoFinal = Math.abs(saldoFinal);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Cuenta del mes</h1>
            <p className="text-sm text-gray-600">Alquiler, expensas y cuotas</p>
          </div>
          <MenuLateral />
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

        {/* Selector de mes */}
        <div className="flex items-center justify-center gap-3 bg-white rounded-lg shadow-md p-3">
          <button onClick={() => cambiarMes(-1)} className="p-2 hover:bg-gray-100 rounded-lg" title="Mes anterior">
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <p className="text-lg font-semibold text-gray-900 min-w-fit">{formatDate(mes, 'month')}</p>
          <button onClick={() => monthInputRef.current?.showPicker()} className="p-2 hover:bg-gray-100 rounded-lg" title="Seleccionar mes">
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </button>
          <button onClick={() => cambiarMes(1)} className="p-2 hover:bg-gray-100 rounded-lg" title="Mes siguiente">
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <input
            ref={monthInputRef}
            type="month"
            value={mes}
            onChange={e => e.target.value && setMes(e.target.value)}
            className="hidden"
          />
        </div>

        {/* Formulario */}
        <Card title="Agregar gasto">
          <form onSubmit={agregar} className="space-y-4">
            <Select
              label="Quién pagó"
              value={persona}
              onChange={e => setPersona(e.target.value as Persona)}
              options={[
                { value: 'Manuel', label: 'Manu' },
                { value: 'Pablo', label: 'Pablo' },
              ]}
            />
            <Input
              label="Concepto"
              placeholder="Ej: Alquiler"
              value={concepto}
              onChange={e => setConcepto(e.target.value)}
            />
            <Input
              label="Monto"
              inputMode="numeric"
              placeholder="0"
              value={monto}
              onChange={e => {
                const limpio = e.target.value.replace(/\D/g, '');
                setMonto(limpio ? formatNumberInput(limpio) : '');
              }}
            />
            <Button type="submit" className="w-full h-12" isLoading={guardando}>
              + Agregar
            </Button>
          </form>
        </Card>

        {/* Lista + resultado */}
        <Card title="Gastos del mes" subtitle={formatDate(mes, 'month')}>
          {isLoading ? (
            <Loading />
          ) : (
            <div className="space-y-4">
              {items.length === 0 ? (
                <p className="text-center text-gray-500 py-4">Todavía no hay gastos ni cuotas este mes</p>
              ) : (
                <ul className="divide-y divide-gray-100">
                  {items.map(g => (
                    <li key={g.key} className="flex items-center gap-3 py-3">
                      <span
                        className={`text-xs font-semibold px-2 py-1 rounded-full flex-shrink-0 ${
                          g.persona === 'Pablo' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {nombreCorto(g.persona)}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block truncate text-gray-900">{g.concepto}</span>
                        {g.detalle && <span className="block text-xs text-gray-500">{g.detalle}</span>}
                      </span>
                      <span className="font-semibold text-gray-900 flex-shrink-0">{formatCurrency(g.monto)}</span>
                      {g.id ? (
                        <button
                          onClick={() => g.id && eliminar(g.id)}
                          disabled={eliminandoId === g.id}
                          title="Eliminar"
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      ) : (
                        <span className="w-7 flex-shrink-0" />
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {/* Resumen */}
              <div className="border-t-2 border-gray-200 pt-4 space-y-2 text-sm">
                <div className="flex justify-between text-gray-600">
                  <span>Pagó Manu</span>
                  <span>{formatCurrency(totalManuel)}</span>
                </div>
                <div className="flex justify-between text-gray-600">
                  <span>Pagó Pablo</span>
                  <span>{formatCurrency(totalPablo)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-gray-900">
                  <span>Total</span>
                  <span>{formatCurrency(total)}</span>
                </div>
              </div>

              {deudorFinal ? (
                <div className="p-4 bg-orange-50 rounded-lg border border-orange-200">
                  <p className="text-sm font-semibold text-orange-900 mb-1">Para quedar iguales</p>
                  <p className="text-lg text-orange-800">
                    <span className="font-bold">{nombreCorto(deudorFinal)}</span> le transfiere{' '}
                    <span className="font-bold">{formatCurrency(montoFinal)}</span> a{' '}
                    <span className="font-bold">{nombreCorto(otra(deudorFinal))}</span>
                  </p>
                </div>
              ) : (
                <div className="p-4 bg-green-50 rounded-lg border border-green-200 text-center">
                  <p className="text-sm text-green-700">Están iguales, no hace falta transferir</p>
                </div>
              )}
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}

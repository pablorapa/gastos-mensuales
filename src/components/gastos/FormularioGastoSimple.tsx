'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { getCurrentDate, formatNumberInput, parseNumberInput } from '@/lib/utils';
import { GastoSimple, Persona } from '@/types';

interface FormularioGastoSimpleProps {
  onSuccess?: () => void;
  /** Si se pasa, el formulario edita este gasto en lugar de crear uno nuevo */
  gasto?: GastoSimple;
}

/**
 * Formulario para registrar un gasto simple
 * 
 * @param onSuccess - Callback ejecutado al guardar exitosamente
 * 
 * @example
 * <FormularioGastoSimple onSuccess={() => refetch()} />
 * <FormularioGastoSimple gasto={gastoAEditar} onSuccess={() => refetch()} />
 */
export function FormularioGastoSimple({ onSuccess, gasto }: FormularioGastoSimpleProps) {
  const { data: session } = useSession();
  const esEdicion = Boolean(gasto?.id);
  const [concepto, setConcepto] = useState(gasto?.concepto ?? '');
  const [monto, setMonto] = useState(gasto ? formatNumberInput(gasto.monto) : '');
  const [persona, setPersona] = useState<Persona>(gasto?.persona ?? 'Manuel');
  const [fecha, setFecha] = useState(getCurrentDate());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Detectar si el email del usuario contiene 'pablo' y establecer default
  useEffect(() => {
    if (!esEdicion && session?.user?.email?.toLowerCase().includes('pablo')) {
      setPersona('Pablo');
    }
  }, [session, esEdicion]);

  const handleMontoChange = (value: string) => {
    // Extraer solo dígitos del input
    const onlyNumbers = value.replace(/\D/g, '');
    
    if (onlyNumbers === '') {
      setMonto('');
      return;
    }
    
    // Formatear como número entero con separadores de miles
    const numValue = parseInt(onlyNumbers, 10);
    const formatted = formatNumberInput(numValue);
    setMonto(formatted);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/gastos/simple', {
        method: esEdicion ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          esEdicion
            ? { id: gasto!.id, concepto, monto: parseNumberInput(monto), persona }
            : { concepto, monto: parseNumberInput(monto), persona, fecha }
        ),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Error al guardar gasto');
      }

      // Limpiar formulario (solo al crear)
      if (!esEdicion) {
        setConcepto('');
        setMonto('');
        setFecha(getCurrentDate());
      }
      
      onSuccess?.();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="Concepto"
        value={concepto}
        onChange={e => setConcepto(e.target.value)}
        placeholder="Ej: Supermercado"
        required
      />

      <Input
        label="Monto"
        type="text"
        value={monto}
        onChange={e => handleMontoChange(e.target.value)}
        placeholder="0"
        required
      />

      <Select
        label="Persona que pagó"
        value={persona}
        onChange={e => setPersona(e.target.value as Persona)}
        options={[
          { value: 'Manuel', label: 'Manu' },
          { value: 'Pablo', label: 'Pablo' },
        ]}
      />

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {error}
        </div>
      )}

      <Button type="submit" isLoading={isLoading} className="w-full">
        {esEdicion ? 'Guardar cambios' : 'Guardar Gasto'}
      </Button>
    </form>
  );
}

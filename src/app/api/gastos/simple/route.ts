import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { actualizarGastoSimple, agregarGastoSimple } from '@/lib/googleSheets';
import { GastoSimple } from '@/types';

/**
 * POST /api/gastos/simple
 * Crea un nuevo gasto simple
 * 
 * @body {GastoSimple} gasto - Datos del gasto
 * @returns {Object} { success: true, id: string } | { error: string }
 */
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();

    // Validar datos requeridos
    if (!body.concepto || !body.monto || !body.persona || !body.fecha) {
      return NextResponse.json(
        { error: 'Faltan datos requeridos: concepto, monto, persona, fecha' },
        { status: 400 }
      );
    }

    const gasto: GastoSimple = {
      concepto: body.concepto,
      monto: parseFloat(body.monto),
      persona: body.persona,
      fecha: body.fecha,
    };

    const id = await agregarGastoSimple(gasto);

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error('Error al crear gasto simple:', error);
    return NextResponse.json(
      { error: 'Error al crear gasto simple', details: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/gastos/simple
 * Edita concepto, monto y persona de un gasto simple existente
 *
 * @body { id, concepto, monto, persona }
 */
export async function PUT(request: Request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const monto = Number(body.monto);
    const concepto = typeof body.concepto === 'string' ? body.concepto.trim() : '';

    if (
      typeof body.id !== 'string' ||
      !body.id.startsWith('GS-') ||
      !concepto ||
      !Number.isFinite(monto) ||
      monto <= 0 ||
      !['Manuel', 'Pablo'].includes(body.persona)
    ) {
      return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 });
    }

    const actualizado = await actualizarGastoSimple(body.id, {
      concepto,
      monto,
      persona: body.persona,
    });

    if (!actualizado) {
      return NextResponse.json({ error: 'Gasto no encontrado' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error al editar gasto simple:', error);
    return NextResponse.json({ error: 'Error al editar gasto' }, { status: 500 });
  }
}

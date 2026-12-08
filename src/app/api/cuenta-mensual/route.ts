import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import {
  agregarGastoCuentaMensual,
  eliminarGastoCuentaMensual,
  obtenerCuotasMensuales,
  obtenerGastosCuentaMensual,
} from '@/lib/googleSheets';

const MES_REGEX = /^\d{4}-\d{2}$/;

/**
 * GET /api/cuenta-mensual?mes=YYYY-MM
 * Devuelve los gastos de la cuenta mensual y las cuotas de ese mes
 */
export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const mes = new URL(request.url).searchParams.get('mes');
    if (!mes || !MES_REGEX.test(mes)) {
      return NextResponse.json({ error: 'Parámetro mes requerido (YYYY-MM)' }, { status: 400 });
    }

    const [gastos, cuotas] = await Promise.all([
      obtenerGastosCuentaMensual(mes),
      obtenerCuotasMensuales(mes),
    ]);

    return NextResponse.json({ mes, gastos, cuotas });
  } catch (error) {
    console.error('Error al obtener cuenta mensual:', error);
    return NextResponse.json({ error: 'Error al obtener cuenta mensual' }, { status: 500 });
  }
}

/**
 * POST /api/cuenta-mensual
 * Body: { mes, persona, concepto, monto }
 */
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const monto = Number(body.monto);
    const concepto = typeof body.concepto === 'string' ? body.concepto.trim() : '';

    if (
      !MES_REGEX.test(body.mes ?? '') ||
      !['Manuel', 'Pablo'].includes(body.persona) ||
      !concepto ||
      !Number.isFinite(monto) ||
      monto <= 0
    ) {
      return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 });
    }

    const id = await agregarGastoCuentaMensual({
      mes: body.mes,
      persona: body.persona,
      concepto,
      monto,
    });

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error('Error al agregar gasto a la cuenta mensual:', error);
    return NextResponse.json({ error: 'Error al agregar gasto' }, { status: 500 });
  }
}

/**
 * DELETE /api/cuenta-mensual?id=CU-...
 */
export async function DELETE(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const id = new URL(request.url).searchParams.get('id');
    if (!id || !id.startsWith('CU-')) {
      return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
    }

    const eliminado = await eliminarGastoCuentaMensual(id);
    if (!eliminado) {
      return NextResponse.json({ error: 'Gasto no encontrado' }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error al eliminar gasto de la cuenta mensual:', error);
    return NextResponse.json({ error: 'Error al eliminar gasto' }, { status: 500 });
  }
}

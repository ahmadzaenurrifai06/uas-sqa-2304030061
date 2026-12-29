import { NextResponse } from 'next/server';
import { AppError } from './errors';

export async function run(fn) {
  try {
    const data = await fn();
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof AppError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server.' }, { status: 500 });
  }
}

export async function readBody(req) {
  try {
    return await req.json();
  } catch {
    throw new AppError('Data yang dikirim tidak valid.', 400);
  }
}

import { run } from '@/lib/http';
import { AppError } from '@/lib/errors';
import { getBoard, getTicketStatus } from '@/lib/queue';

export const dynamic = 'force-dynamic';

// Satu endpoint untuk papan antrean dan kartu pasien (PRD bagian 8). Tambahkan ?code=XXXXXX untuk tiket.
export async function GET(req) {
  return run(async () => {
    const code = new URL(req.url).searchParams.get('code');
    const board = await getBoard();
    if (!code) return board;
    const ticket = await getTicketStatus(code, board.avgMinutes);
    if (!ticket) throw new AppError('Kode tiket tidak ditemukan. Periksa kembali kode di kartu antrean Anda.', 404);
    return { ...board, ticket };
  });
}

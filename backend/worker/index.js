require('dotenv').config({ path: '../backend/.env' });
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const POLL_INTERVAL_MS = 3000;
const OUTPUT_DIR = path.join(__dirname, 'exports');

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

async function processNextJob() {
  const job = await prisma.job.findFirst({
    where: { status: 'PENDING' },
    orderBy: { createdAt: 'asc' }
  });

  if (!job) return;

  await prisma.job.update({
    where: { id: job.id },
    data: { status: 'PROCESSING' }
  });

  try {
    const items = await prisma.item.findMany({
      select: { id: true, name: true, categoryId: true, createdAt: true },
      orderBy: { id: 'asc' }
    });

    const ext = job.format === 'CSV' ? 'csv' : 'json';
    const filename = `catalog-job-${job.id}.${ext}`;
    const fullPath = path.join(OUTPUT_DIR, filename);

    if (ext === 'csv') {
      const header = 'id,name,categoryId,createdAt';
      const lines = items.map(
        (i) => `${i.id},"${String(i.name).replace(/"/g, '""')}",${i.categoryId},${i.createdAt.toISOString()}`
      );
      fs.writeFileSync(fullPath, [header, ...lines].join('\n'), 'utf8');
    } else {
      fs.writeFileSync(fullPath, JSON.stringify(items, null, 2), 'utf8');
    }

    await prisma.job.update({
      where: { id: job.id },
      data: {
        status: 'DONE',
        resultCount: items.length,
        artifact: `worker/exports/${filename}`
      }
    });

    console.log(`[worker] Job #${job.id} concluído (${items.length} itens -> ${filename})`);
  } catch (err) {
    await prisma.job.update({
      where: { id: job.id },
      data: {
        status: 'FAILED',
        errorMsg: err.message || 'Falha ao exportar catálogo.'
      }
    });
    console.error(`[worker] Job #${job.id} falhou:`, err.message);
  }
}

console.log('[worker] Iniciado. A aguardar jobs PENDING...');
setInterval(processNextJob, POLL_INTERVAL_MS);

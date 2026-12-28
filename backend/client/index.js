const API_URL = (process.env.API_URL || 'http://localhost:3000').replace(/\/$/, '');

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i += 2) {
    const key = argv[i]?.replace(/^--/, '');
    const val = argv[i + 1];
    if (key) args[key] = val;
  }
  return args;
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const { email, password, format = 'JSON' } = parseArgs(process.argv);
  if (!email || !password) {
    console.error('Uso: node client/index.js --email <email> --password <pass> [--format JSON|CSV]');
    process.exit(1);
  }

  // 1. Login REST
  let loginRes;
  try {
    loginRes = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
  } catch {
    console.error(`[cliente] API indisponível em ${API_URL}. Verifique se o backend está a correr.`);
    process.exit(1);
  }

  const loginData = await loginRes.json().catch(() => ({}));
  if (!loginRes.ok || !loginData.token) {
    console.error(`[cliente] Falha de autenticação (${loginRes.status}): ${loginData.detail || 'Credenciais inválidas'}`);
    process.exit(1);
  }

  const token = loginData.token;
  console.log(`[cliente] Autenticado como ${loginData.user.email} (${loginData.user.role}).`);

  // 2. Consulta GraphQL
  const gqlQuery = `
    query {
      catalog(limit: 10) {
        totalItems
        items { id name category { name } }
      }
    }
  `;
  const gqlRes = await fetch(`${API_URL}/graphql`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ query: gqlQuery })
  });
  const gqlJson = await gqlRes.json();
  if (gqlJson.errors) {
    console.error('[cliente] Erro GraphQL:', gqlJson.errors.map((e) => e.message).join('; '));
    process.exit(1);
  }
  console.log(`[cliente] Catálogo (GraphQL): ${gqlJson.data.catalog.totalItems} itens totais.`);

  // 3. Mutação GraphQL para enfileirar exportação assíncrona
  const mutation = `
    mutation($format: ExportFormat) {
      requestExportJob(format: $format) { id status format }
    }
  `;
  const jobRes = await fetch(`${API_URL}/graphql`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ query: mutation, variables: { format } })
  });
  const jobJson = await jobRes.json();
  if (jobJson.errors) {
    console.error('[cliente] Erro ao criar job:', jobJson.errors.map((e) => e.message).join('; '));
    process.exit(1);
  }

  const jobId = jobJson.data.requestExportJob.id;
  console.log(`[cliente] Job #${jobId} enfileirado (${format}). A aguardar worker...`);

  // 4. Polling REST até DONE / FAILED
  for (let i = 0; i < 10; i++) {
    await sleep(1500);
    const statusRes = await fetch(`${API_URL}/api/jobs/${jobId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (statusRes.status === 401 || statusRes.status === 403) {
      console.error(`[cliente] Acesso recusado ao consultar job (${statusRes.status}).`);
      process.exit(1);
    }
    const job = await statusRes.json();
    if (job.status === 'DONE' || job.status === 'FAILED') {
      console.log('[cliente] Resultado final do job:', JSON.stringify(job));
      return;
    }
  }

  console.log('[cliente] Job ainda em processamento; verifique GET /api/jobs/' + jobId);
}

main();

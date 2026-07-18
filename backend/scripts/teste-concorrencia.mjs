const API = process.env.API_URL ?? 'http://localhost:3000';

const data =
  process.argv[2] ?? new Date(Date.now() + 86400000).toISOString().slice(0, 10);
const horario = process.argv[3] ?? '09:00';
const tentativas = Number(process.argv[4] ?? 20);

const requisicoes = Array.from({ length: tentativas }, (_, i) =>
  fetch(`${API}/agendamentos/trancar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      agendaId: 1,
      data,
      horario,
      atendenteId: `atendente-simulado-${i}`,
    }),
  }).then(async (resposta) => ({
    status: resposta.status,
    corpo: await resposta.json(),
  })),
);

const resultados = await Promise.all(requisicoes);
const sucessos = resultados.filter((r) => r.status === 201);
const conflitos = resultados.filter((r) => r.status === 409);
const outros = resultados.filter((r) => r.status !== 201 && r.status !== 409);

console.log(
  `${tentativas} tentativas simultâneas de trancar a agenda 1 em ${data} às ${horario}`,
);
console.log(`Sucessos (201): ${sucessos.length}`);
console.log(`Conflitos (409): ${conflitos.length}`);
if (outros.length > 0) {
  console.log(`Outros status:`, outros);
}

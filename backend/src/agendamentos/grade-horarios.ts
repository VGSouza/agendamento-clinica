function paraMinutos(horario: string): number {
  const [hora, minuto] = horario.split(':').map(Number);
  return hora * 60 + minuto;
}

function gerarIntervalo(inicio: string, fim: string): string[] {
  const horarios: string[] = [];
  for (let m = paraMinutos(inicio); m <= paraMinutos(fim); m += 30) {
    const hora = String(Math.floor(m / 60)).padStart(2, '0');
    const minuto = String(m % 60).padStart(2, '0');
    horarios.push(`${hora}:${minuto}`);
  }
  return horarios;
}

export const GRADE_HORARIOS: string[] = [
  ...gerarIntervalo('07:00', '11:30'),
  ...gerarIntervalo('13:00', '17:30'),
];

export interface Agenda {
  id: number;
  nome: string;
  medico: string;
}

export type StatusSlot = 'LIVRE' | 'TRANCADO' | 'AGENDADO';

export interface Slot {
  horario: string;
  status: StatusSlot;
  agendamentoId: number | null;
  atendenteId: string | null;
  expiraEm: string | null;
}

export interface Grade {
  agendaId: number;
  agendaNome: string;
  data: string;
  horarios: Slot[];
}

export interface Tranca {
  id: number;
  agendaId: number;
  agendaNome: string;
  data: string;
  horario: string;
  expiraEm: string;
}

export interface SlotAtualizado {
  agendaId: number;
  data: string;
  horario: string;
  status: StatusSlot;
  agendamentoId: number | null;
  atendenteId: string | null;
  expiraEm: string | null;
}

export interface ResultadoConfirmacao {
  confirmados: number[];
  falhas: { id: number; motivo: string }[];
}

export interface ItemAgendamento {
  id: number;
  agendaId: number;
  agendaNome: string;
  data: string;
  horario: string;
}

export interface PaginaAgendamentos {
  pagina: number;
  tamanhoPagina: number;
  total: number;
  totalPaginas: number;
  itens: ItemAgendamento[];
}

import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { AtendenteService } from '../../core/atendente.service';
import { DataBrasileiraPipe } from '../../core/data-brasileira.pipe';
import { hojeIso } from '../../core/datas';
import {
  Agenda,
  Grade,
  Slot,
  SlotAtualizado,
  Tranca,
} from '../../core/modelos';
import { TempoRealService } from '../../core/tempo-real.service';

interface Aviso {
  tipo: 'sucesso' | 'erro';
  texto: string;
}

@Component({
  selector: 'app-agendamento',
  imports: [FormsModule, DataBrasileiraPipe],
  templateUrl: './agendamento.html',
  styleUrl: './agendamento.scss',
})
export class Agendamento implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly tempoReal = inject(TempoRealService);
  private readonly destroyRef = inject(DestroyRef);

  readonly atendenteId = inject(AtendenteService).id;
  readonly hoje = hojeIso();

  readonly agendas = signal<Agenda[]>([]);
  readonly grade = signal<Grade | null>(null);
  readonly selecionados = signal<Tranca[]>([]);
  readonly carregando = signal(false);
  readonly confirmando = signal(false);
  readonly aviso = signal<Aviso | null>(null);
  readonly agora = signal(Date.now());

  agendaSelecionada: number | null = null;
  dataSelecionada = this.hoje;

  private relogio: ReturnType<typeof setInterval> | null = null;
  private avisoTimeout: ReturnType<typeof setTimeout> | null = null;

  ngOnInit() {
    this.api.buscarAgendas().subscribe((agendas) => this.agendas.set(agendas));

    this.tempoReal.slotAtualizado$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((evento) => this.aplicarEvento(evento));

    this.tempoReal.reconectado$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.grade()) {
          this.buscar();
        }
      });

    this.relogio = setInterval(() => this.aCadaSegundo(), 1000);
  }

  ngOnDestroy() {
    if (this.relogio) {
      clearInterval(this.relogio);
    }
    if (this.avisoTimeout) {
      clearTimeout(this.avisoTimeout);
    }
  }

  buscar() {
    if (!this.agendaSelecionada || !this.dataSelecionada) {
      this.mostrarAviso('erro', 'Selecione uma agenda e uma data para buscar');
      return;
    }
    this.carregando.set(true);
    this.api.buscarGrade(this.agendaSelecionada, this.dataSelecionada).subscribe({
      next: (grade) => {
        this.grade.set(grade);
        this.tempoReal.entrarSala(grade.agendaId, grade.data);
        this.carregando.set(false);
      },
      error: (erro: HttpErrorResponse) => {
        this.carregando.set(false);
        this.mostrarAviso('erro', this.mensagemDeErro(erro));
      },
    });
  }

  aoClicarSlot(slot: Slot) {
    if (slot.status === 'LIVRE') {
      this.trancar(slot);
      return;
    }
    if (this.ehMeu(slot) && slot.agendamentoId !== null) {
      this.destrancar(slot.agendamentoId);
    }
  }

  removerSelecao(tranca: Tranca) {
    this.destrancar(tranca.id);
  }

  confirmarAgendamentos() {
    const ids = this.selecionados().map((s) => s.id);
    if (ids.length === 0) {
      return;
    }
    this.confirmando.set(true);
    this.api.confirmarAgendamentos(ids, this.atendenteId).subscribe({
      next: ({ confirmados, falhas }) => {
        this.confirmando.set(false);
        this.selecionados.set([]);
        this.marcarAgendadosLocalmente(confirmados);
        if (falhas.length === 0) {
          this.mostrarAviso(
            'sucesso',
            `${confirmados.length} horário(s) agendado(s) com sucesso`,
          );
        } else {
          this.mostrarAviso(
            'erro',
            `${confirmados.length} horário(s) agendado(s); ${falhas.length} tranca(s) expiraram antes da confirmação`,
          );
          if (this.grade()) {
            this.buscar();
          }
        }
      },
      error: (erro: HttpErrorResponse) => {
        this.confirmando.set(false);
        this.mostrarAviso('erro', this.mensagemDeErro(erro));
      },
    });
  }

  ehMeu(slot: Slot): boolean {
    return slot.status === 'TRANCADO' && slot.atendenteId === this.atendenteId;
  }

  rotuloSlot(slot: Slot): string {
    if (slot.status === 'LIVRE') {
      return 'Livre';
    }
    if (slot.status === 'AGENDADO') {
      return 'Agendado';
    }
    return this.ehMeu(slot) ? 'Selecionado' : 'Trancado';
  }

  tempoRestante(expiraEm: string): string {
    const restante = Math.max(0, new Date(expiraEm).getTime() - this.agora());
    const minutos = Math.floor(restante / 60000);
    const segundos = Math.floor((restante % 60000) / 1000);
    return `${minutos}:${String(segundos).padStart(2, '0')}`;
  }

  private trancar(slot: Slot) {
    const grade = this.grade();
    if (!grade) {
      return;
    }
    this.api
      .trancarHorario(grade.agendaId, grade.data, slot.horario, this.atendenteId)
      .subscribe({
        next: (tranca) => {
          this.selecionados.update((lista) => [...lista, tranca]);
          this.atualizarSlot(slot.horario, {
            status: 'TRANCADO',
            agendamentoId: tranca.id,
            atendenteId: this.atendenteId,
            expiraEm: tranca.expiraEm,
          });
        },
        error: (erro: HttpErrorResponse) => {
          if (erro.status === 409) {
            this.mostrarAviso(
              'erro',
              'Este horário acabou de ser ocupado por outro atendente',
            );
            this.buscar();
          } else {
            this.mostrarAviso('erro', this.mensagemDeErro(erro));
          }
        },
      });
  }

  private destrancar(agendamentoId: number) {
    this.api.destrancarHorario(agendamentoId, this.atendenteId).subscribe({
      next: () => {
        this.selecionados.update((lista) =>
          lista.filter((s) => s.id !== agendamentoId),
        );
        this.liberarSlotLocal(agendamentoId);
      },
      error: () => {
        this.selecionados.update((lista) =>
          lista.filter((s) => s.id !== agendamentoId),
        );
        if (this.grade()) {
          this.buscar();
        }
      },
    });
  }

  private aplicarEvento(evento: SlotAtualizado) {
    const grade = this.grade();
    if (grade && evento.agendaId === grade.agendaId && evento.data === grade.data) {
      this.atualizarSlot(evento.horario, {
        status: evento.status,
        agendamentoId: evento.status === 'LIVRE' ? null : evento.agendamentoId,
        atendenteId: evento.status === 'LIVRE' ? null : evento.atendenteId,
        expiraEm: evento.expiraEm,
      });
    }

    if (evento.status === 'LIVRE' && evento.agendamentoId !== null) {
      const estavaSelecionado = this.selecionados().some(
        (s) => s.id === evento.agendamentoId,
      );
      if (estavaSelecionado) {
        this.selecionados.update((lista) =>
          lista.filter((s) => s.id !== evento.agendamentoId),
        );
        this.mostrarAviso(
          'erro',
          `A tranca das ${evento.horario} expirou e o horário foi liberado`,
        );
      }
    }
  }

  private aCadaSegundo() {
    this.agora.set(Date.now());
    const agora = Date.now();

    const expiradas = this.selecionados().filter(
      (s) => new Date(s.expiraEm).getTime() <= agora,
    );
    if (expiradas.length > 0) {
      this.selecionados.update((lista) =>
        lista.filter((s) => !expiradas.includes(s)),
      );
      this.mostrarAviso(
        'erro',
        'Uma ou mais trancas expiraram e os horários foram liberados',
      );
    }

    const grade = this.grade();
    if (grade) {
      const slotExpirado = (h: Slot) =>
        h.status === 'TRANCADO' &&
        h.expiraEm !== null &&
        new Date(h.expiraEm).getTime() <= agora;
      if (grade.horarios.some(slotExpirado)) {
        this.grade.set({
          ...grade,
          horarios: grade.horarios.map((h) =>
            slotExpirado(h)
              ? {
                  ...h,
                  status: 'LIVRE',
                  agendamentoId: null,
                  atendenteId: null,
                  expiraEm: null,
                }
              : h,
          ),
        });
      }
    }
  }

  private atualizarSlot(horario: string, mudancas: Partial<Slot>) {
    const grade = this.grade();
    if (!grade) {
      return;
    }
    this.grade.set({
      ...grade,
      horarios: grade.horarios.map((h) =>
        h.horario === horario ? { ...h, ...mudancas } : h,
      ),
    });
  }

  private marcarAgendadosLocalmente(ids: number[]) {
    const grade = this.grade();
    if (!grade) {
      return;
    }
    this.grade.set({
      ...grade,
      horarios: grade.horarios.map((h) =>
        h.agendamentoId !== null && ids.includes(h.agendamentoId)
          ? { ...h, status: 'AGENDADO', expiraEm: null }
          : h,
      ),
    });
  }

  private liberarSlotLocal(agendamentoId: number) {
    const grade = this.grade();
    if (!grade) {
      return;
    }
    this.grade.set({
      ...grade,
      horarios: grade.horarios.map((h) =>
        h.agendamentoId === agendamentoId
          ? {
              ...h,
              status: 'LIVRE',
              agendamentoId: null,
              atendenteId: null,
              expiraEm: null,
            }
          : h,
      ),
    });
  }

  private mostrarAviso(tipo: Aviso['tipo'], texto: string) {
    this.aviso.set({ tipo, texto });
    if (this.avisoTimeout) {
      clearTimeout(this.avisoTimeout);
    }
    this.avisoTimeout = setTimeout(() => this.aviso.set(null), 5000);
  }

  private mensagemDeErro(erro: HttpErrorResponse): string {
    const mensagem: unknown = erro.error?.message;
    if (Array.isArray(mensagem)) {
      return mensagem.join('; ');
    }
    if (typeof mensagem === 'string') {
      return mensagem;
    }
    return 'Não foi possível completar a operação';
  }
}

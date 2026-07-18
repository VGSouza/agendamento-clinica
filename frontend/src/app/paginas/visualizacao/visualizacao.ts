import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../core/api.service';
import { DataBrasileiraPipe } from '../../core/data-brasileira.pipe';
import { Agenda, PaginaAgendamentos } from '../../core/modelos';

@Component({
  selector: 'app-visualizacao',
  imports: [FormsModule, DataBrasileiraPipe],
  templateUrl: './visualizacao.html',
  styleUrl: './visualizacao.scss',
})
export class Visualizacao implements OnInit {
  private readonly api = inject(ApiService);

  readonly agendas = signal<Agenda[]>([]);
  readonly resultado = signal<PaginaAgendamentos | null>(null);
  readonly carregando = signal(false);
  readonly erro = signal<string | null>(null);

  agendaSelecionada: number | null = null;

  ngOnInit() {
    this.api.buscarAgendas().subscribe((agendas) => this.agendas.set(agendas));
    this.buscar();
  }

  buscar(pagina = 1) {
    this.carregando.set(true);
    this.erro.set(null);
    this.api.listarAgendados(this.agendaSelecionada, pagina, 10).subscribe({
      next: (resultado) => {
        this.resultado.set(resultado);
        this.carregando.set(false);
      },
      error: (erro: HttpErrorResponse) => {
        this.carregando.set(false);
        this.erro.set(
          typeof erro.error?.message === 'string'
            ? erro.error.message
            : 'Não foi possível carregar os agendamentos',
        );
      },
    });
  }

  paginaAnterior() {
    const atual = this.resultado();
    if (atual && atual.pagina > 1) {
      this.buscar(atual.pagina - 1);
    }
  }

  proximaPagina() {
    const atual = this.resultado();
    if (atual && atual.pagina < atual.totalPaginas) {
      this.buscar(atual.pagina + 1);
    }
  }
}

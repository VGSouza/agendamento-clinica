import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from './configuracao';
import {
  Agenda,
  Grade,
  PaginaAgendamentos,
  ResultadoConfirmacao,
  Tranca,
} from './modelos';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  buscarAgendas(): Observable<Agenda[]> {
    return this.http.get<Agenda[]>(`${API_URL}/agendas`);
  }

  buscarGrade(agendaId: number, data: string): Observable<Grade> {
    return this.http.get<Grade>(`${API_URL}/agendamentos/grade`, {
      params: { agendaId, data },
    });
  }

  trancarHorario(
    agendaId: number,
    data: string,
    horario: string,
    atendenteId: string,
  ): Observable<Tranca> {
    return this.http.post<Tranca>(`${API_URL}/agendamentos/trancar`, {
      agendaId,
      data,
      horario,
      atendenteId,
    });
  }

  destrancarHorario(id: number, atendenteId: string): Observable<void> {
    return this.http.delete<void>(`${API_URL}/agendamentos/trancar/${id}`, {
      params: { atendenteId },
    });
  }

  confirmarAgendamentos(
    ids: number[],
    atendenteId: string,
  ): Observable<ResultadoConfirmacao> {
    return this.http.post<ResultadoConfirmacao>(
      `${API_URL}/agendamentos/confirmar`,
      { ids, atendenteId },
    );
  }

  listarAgendados(
    agendaId: number | null,
    pagina: number,
    tamanhoPagina: number,
  ): Observable<PaginaAgendamentos> {
    let params = new HttpParams()
      .set('pagina', pagina)
      .set('tamanhoPagina', tamanhoPagina);
    if (agendaId) {
      params = params.set('agendaId', agendaId);
    }
    return this.http.get<PaginaAgendamentos>(`${API_URL}/agendamentos`, {
      params,
    });
  }
}

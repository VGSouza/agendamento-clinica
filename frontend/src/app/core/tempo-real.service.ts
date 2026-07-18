import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { Socket, io } from 'socket.io-client';
import { API_URL } from './configuracao';
import { SlotAtualizado } from './modelos';

interface Sala {
  agendaId: number;
  data: string;
}

@Injectable({ providedIn: 'root' })
export class TempoRealService {
  private readonly socket: Socket = io(API_URL, { transports: ['websocket'] });
  private salaAtual: Sala | null = null;

  private readonly slotAtualizadoSubject = new Subject<SlotAtualizado>();
  private readonly reconectadoSubject = new Subject<void>();

  readonly slotAtualizado$: Observable<SlotAtualizado> =
    this.slotAtualizadoSubject.asObservable();
  readonly reconectado$: Observable<void> =
    this.reconectadoSubject.asObservable();

  constructor() {
    this.socket.on('slotAtualizado', (evento: SlotAtualizado) => {
      this.slotAtualizadoSubject.next(evento);
    });
    this.socket.io.on('reconnect', () => {
      if (this.salaAtual) {
        this.socket.emit('entrarSala', this.salaAtual);
      }
      this.reconectadoSubject.next();
    });
  }

  entrarSala(agendaId: number, data: string) {
    if (this.salaAtual) {
      this.socket.emit('sairSala', this.salaAtual);
    }
    this.salaAtual = { agendaId, data };
    this.socket.emit('entrarSala', this.salaAtual);
  }
}

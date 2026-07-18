import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

export interface SlotAtualizado {
  agendaId: number;
  data: string;
  horario: string;
  status: 'LIVRE' | 'TRANCADO' | 'AGENDADO';
  agendamentoId: number | null;
  atendenteId: string | null;
  expiraEm: Date | null;
}

interface DadosSala {
  agendaId: number;
  data: string;
}

@WebSocketGateway({ cors: { origin: '*' } })
export class AgendamentosGateway {
  @WebSocketServer()
  server: Server;

  @SubscribeMessage('entrarSala')
  entrarSala(@ConnectedSocket() cliente: Socket, @MessageBody() dados: DadosSala) {
    cliente.join(this.nomeSala(dados.agendaId, dados.data));
  }

  @SubscribeMessage('sairSala')
  sairSala(@ConnectedSocket() cliente: Socket, @MessageBody() dados: DadosSala) {
    cliente.leave(this.nomeSala(dados.agendaId, dados.data));
  }

  emitirSlotAtualizado(evento: SlotAtualizado) {
    this.server
      .to(this.nomeSala(evento.agendaId, evento.data))
      .emit('slotAtualizado', evento);
  }

  private nomeSala(agendaId: number, data: string): string {
    return `agenda-${agendaId}-${data}`;
  }
}

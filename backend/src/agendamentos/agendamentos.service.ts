import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, MoreThan, QueryFailedError, Repository } from 'typeorm';
import { Agenda } from '../agendas/agenda.entity';
import { AgendasService } from '../agendas/agendas.service';
import { hojeIso, normalizarHorario } from '../comum/datas';
import { Agendamento, StatusAgendamento } from './agendamento.entity';
import { AgendamentosGateway } from './agendamentos.gateway';
import { ConfirmarAgendamentosDto } from './dto/confirmar-agendamentos.dto';
import { TrancarHorarioDto } from './dto/trancar-horario.dto';
import { GRADE_HORARIOS } from './grade-horarios';

@Injectable()
export class AgendamentosService {
  private readonly tempoTrancaSegundos: number;

  constructor(
    @InjectRepository(Agendamento)
    private readonly agendamentosRepository: Repository<Agendamento>,
    private readonly agendasService: AgendasService,
    private readonly gateway: AgendamentosGateway,
    config: ConfigService,
  ) {
    this.tempoTrancaSegundos = Number(config.get('TEMPO_TRANCA_SEGUNDOS', 120));
  }

  async buscarGrade(agendaId: number, data: string) {
    const agenda = await this.buscarAgenda(agendaId);

    await this.liberarTrancasExpiradas();

    const ocupados = await this.agendamentosRepository.find({
      where: { agendaId, data },
    });
    const porHorario = new Map(
      ocupados.map((item) => [normalizarHorario(item.horario), item]),
    );

    return {
      agendaId,
      agendaNome: this.rotuloAgenda(agenda),
      data,
      horarios: GRADE_HORARIOS.map((horario) => {
        const ocupado = porHorario.get(horario);
        if (!ocupado) {
          return {
            horario,
            status: 'LIVRE' as const,
            agendamentoId: null,
            atendenteId: null,
            expiraEm: null,
          };
        }
        return {
          horario,
          status: ocupado.status,
          agendamentoId: ocupado.id,
          atendenteId: ocupado.atendenteId,
          expiraEm: ocupado.expiraEm,
        };
      }),
    };
  }

  async trancar(dto: TrancarHorarioDto) {
    const { agendaId, data, horario, atendenteId } = dto;

    if (!GRADE_HORARIOS.includes(horario)) {
      throw new BadRequestException('Horário fora da grade de atendimento');
    }
    if (data < hojeIso()) {
      throw new BadRequestException('Não é possível agendar em datas passadas');
    }

    const agenda = await this.buscarAgenda(agendaId);

    await this.liberarTrancasExpiradas();

    const expiraEm = new Date(Date.now() + this.tempoTrancaSegundos * 1000);
    const tranca = this.agendamentosRepository.create({
      agendaId,
      data,
      horario,
      status: StatusAgendamento.TRANCADO,
      atendenteId,
      expiraEm,
    });

    try {
      await this.agendamentosRepository.insert(tranca);
    } catch (erro) {
      if (this.ehChaveDuplicada(erro)) {
        throw new ConflictException(
          'Este horário acabou de ser trancado ou agendado por outro atendente',
        );
      }
      throw erro;
    }

    this.gateway.emitirSlotAtualizado({
      agendaId,
      data,
      horario,
      status: 'TRANCADO',
      agendamentoId: tranca.id,
      atendenteId,
      expiraEm,
    });

    return {
      id: tranca.id,
      agendaId,
      agendaNome: this.rotuloAgenda(agenda),
      data,
      horario,
      expiraEm,
    };
  }

  async destrancar(id: number, atendenteId: string) {
    const tranca = await this.agendamentosRepository.findOneBy({ id });
    if (!tranca || tranca.status !== StatusAgendamento.TRANCADO) {
      throw new NotFoundException('Tranca não encontrada');
    }
    if (tranca.atendenteId !== atendenteId) {
      throw new ForbiddenException('Esta tranca pertence a outro atendente');
    }

    const resultado = await this.agendamentosRepository.delete({
      id,
      status: StatusAgendamento.TRANCADO,
      atendenteId,
    });

    if (resultado.affected) {
      this.gateway.emitirSlotAtualizado({
        agendaId: tranca.agendaId,
        data: tranca.data,
        horario: normalizarHorario(tranca.horario),
        status: 'LIVRE',
        agendamentoId: id,
        atendenteId: null,
        expiraEm: null,
      });
    }
  }

  async confirmar(dto: ConfirmarAgendamentosDto) {
    const confirmados: number[] = [];
    const falhas: { id: number; motivo: string }[] = [];

    for (const id of dto.ids) {
      const resultado = await this.agendamentosRepository.update(
        {
          id,
          status: StatusAgendamento.TRANCADO,
          atendenteId: dto.atendenteId,
          expiraEm: MoreThan(new Date()),
        },
        { status: StatusAgendamento.AGENDADO, expiraEm: null },
      );

      if (!resultado.affected) {
        falhas.push({
          id,
          motivo: 'A tranca expirou ou o horário não pertence mais a este atendente',
        });
        continue;
      }

      confirmados.push(id);

      const agendamento = await this.agendamentosRepository.findOneBy({ id });
      if (agendamento) {
        this.gateway.emitirSlotAtualizado({
          agendaId: agendamento.agendaId,
          data: agendamento.data,
          horario: normalizarHorario(agendamento.horario),
          status: 'AGENDADO',
          agendamentoId: id,
          atendenteId: agendamento.atendenteId,
          expiraEm: null,
        });
      }
    }

    return { confirmados, falhas };
  }

  async listarAgendados(
    agendaId: number | undefined,
    pagina: number,
    tamanhoPagina: number,
  ) {
    const consulta = this.agendamentosRepository
      .createQueryBuilder('agendamento')
      .innerJoinAndSelect('agendamento.agenda', 'agenda')
      .where('agendamento.status = :status', {
        status: StatusAgendamento.AGENDADO,
      })
      .andWhere('agendamento.data >= :hoje', { hoje: hojeIso() })
      .orderBy('agendamento.data', 'ASC')
      .addOrderBy('agendamento.horario', 'ASC')
      .skip((pagina - 1) * tamanhoPagina)
      .take(tamanhoPagina);

    if (agendaId) {
      consulta.andWhere('agendamento.agendaId = :agendaId', { agendaId });
    }

    const [itens, total] = await consulta.getManyAndCount();

    return {
      pagina,
      tamanhoPagina,
      total,
      totalPaginas: Math.max(1, Math.ceil(total / tamanhoPagina)),
      itens: itens.map((item) => ({
        id: item.id,
        agendaId: item.agendaId,
        agendaNome: this.rotuloAgenda(item.agenda),
        data: item.data,
        horario: normalizarHorario(item.horario),
      })),
    };
  }

  @Interval(30000)
  async liberarTrancasExpiradas() {
    const expiradas = await this.agendamentosRepository.find({
      where: {
        status: StatusAgendamento.TRANCADO,
        expiraEm: LessThan(new Date()),
      },
    });

    for (const tranca of expiradas) {
      const resultado = await this.agendamentosRepository.delete({
        id: tranca.id,
        status: StatusAgendamento.TRANCADO,
        expiraEm: LessThan(new Date()),
      });

      if (resultado.affected) {
        this.gateway.emitirSlotAtualizado({
          agendaId: tranca.agendaId,
          data: tranca.data,
          horario: normalizarHorario(tranca.horario),
          status: 'LIVRE',
          agendamentoId: tranca.id,
          atendenteId: null,
          expiraEm: null,
        });
      }
    }
  }

  private async buscarAgenda(agendaId: number): Promise<Agenda> {
    const agenda = await this.agendasService.buscarPorId(agendaId);
    if (!agenda) {
      throw new NotFoundException('Agenda não encontrada');
    }
    return agenda;
  }

  private rotuloAgenda(agenda: Agenda): string {
    return `${agenda.nome} - ${agenda.medico}`;
  }

  private ehChaveDuplicada(erro: unknown): boolean {
    return (
      erro instanceof QueryFailedError &&
      (erro.driverError as { code?: string })?.code === 'ER_DUP_ENTRY'
    );
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { AgendamentosService } from './agendamentos.service';
import { BuscarGradeDto } from './dto/buscar-grade.dto';
import { ConfirmarAgendamentosDto } from './dto/confirmar-agendamentos.dto';
import { ListarAgendamentosDto } from './dto/listar-agendamentos.dto';
import { TrancarHorarioDto } from './dto/trancar-horario.dto';

@Controller('agendamentos')
export class AgendamentosController {
  constructor(private readonly agendamentosService: AgendamentosService) {}

  @Get('grade')
  buscarGrade(@Query() consulta: BuscarGradeDto) {
    return this.agendamentosService.buscarGrade(consulta.agendaId, consulta.data);
  }

  @Post('trancar')
  trancar(@Body() dto: TrancarHorarioDto) {
    return this.agendamentosService.trancar(dto);
  }

  @Delete('trancar/:id')
  destrancar(
    @Param('id', ParseIntPipe) id: number,
    @Query('atendenteId') atendenteId: string,
  ) {
    return this.agendamentosService.destrancar(id, atendenteId);
  }

  @Post('confirmar')
  confirmar(@Body() dto: ConfirmarAgendamentosDto) {
    return this.agendamentosService.confirmar(dto);
  }

  @Get()
  listar(@Query() consulta: ListarAgendamentosDto) {
    return this.agendamentosService.listarAgendados(
      consulta.agendaId,
      consulta.pagina ?? 1,
      consulta.tamanhoPagina ?? 10,
    );
  }
}

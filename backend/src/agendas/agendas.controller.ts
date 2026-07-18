import { Controller, Get } from '@nestjs/common';
import { AgendasService } from './agendas.service';

@Controller('agendas')
export class AgendasController {
  constructor(private readonly agendasService: AgendasService) {}

  @Get()
  buscarTodas() {
    return this.agendasService.buscarTodas();
  }
}

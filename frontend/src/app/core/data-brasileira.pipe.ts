import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'dataBrasileira' })
export class DataBrasileiraPipe implements PipeTransform {
  transform(dataIso: string): string {
    const [ano, mes, dia] = dataIso.split('-');
    return `${dia}/${mes}/${ano}`;
  }
}

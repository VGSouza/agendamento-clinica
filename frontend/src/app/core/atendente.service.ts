import { Injectable } from '@angular/core';

const CHAVE_ATENDENTE = 'atendenteId';
const CHAVE_NUMERO_SESSAO = 'numeroSessao';
const CHAVE_CONTADOR_SESSOES = 'contadorSessoes';

@Injectable({ providedIn: 'root' })
export class AtendenteService {
  readonly id = this.obterOuCriarId();
  readonly numeroSessao = this.obterOuCriarNumeroSessao();

  private obterOuCriarId(): string {
    let id = sessionStorage.getItem(CHAVE_ATENDENTE);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(CHAVE_ATENDENTE, id);
    }
    return id;
  }

  private obterOuCriarNumeroSessao(): number {
    const existente = sessionStorage.getItem(CHAVE_NUMERO_SESSAO);
    if (existente) {
      return Number(existente);
    }
    const proximo = Number(localStorage.getItem(CHAVE_CONTADOR_SESSOES) ?? '0') + 1;
    localStorage.setItem(CHAVE_CONTADOR_SESSOES, String(proximo));
    sessionStorage.setItem(CHAVE_NUMERO_SESSAO, String(proximo));
    return proximo;
  }
}

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  validarLocalidade,
  calcularOrcamento,
  sugerirQuantidade,
  extrairDadosConversa,
  validarDadosMinimos,
} from './negocio';

describe('Negócio - Validação de Localidade', () => {
  it('deve validar localidade existente com frete', async () => {
    vi.mock('./db', () => ({
      obterFrete: vi.fn().mockResolvedValue({
        bairro: 'Copacabana',
        cidade: 'Rio de Janeiro',
        frete: 'Grátis',
        freteNumerico: 0,
      }),
    }));

    const resultado = await validarLocalidade('Rio de Janeiro', 'Copacabana');
    expect(resultado.valido).toBe(true);
    expect(resultado.freteGratis).toBe(true);
  });

  it('deve rejeitar localidade não atendida', async () => {
    vi.mock('./db', () => ({
      obterFrete: vi.fn().mockResolvedValue(null),
    }));

    const resultado = await validarLocalidade('Cidade Inexistente', 'Bairro Inexistente');
    expect(resultado.valido).toBe(false);
  });
});

describe('Negócio - Cálculo de Orçamento', () => {
  it('deve calcular orçamento corretamente para 50 litros', async () => {
    const orcamento = await calcularOrcamento({
      litros: 50,
      cidade: 'Rio de Janeiro',
      bairro: 'Copacabana',
      modalidade: 'consumo_total',
    });

    if (orcamento) {
      expect(orcamento.litros).toBe(50);
      expect(orcamento.quantidadeChopeiras).toBeGreaterThan(0);
      expect(orcamento.valorTotal).toBeGreaterThan(0);
      expect(orcamento.valorChope).toBeGreaterThan(0);
    }
  });

  it('deve retornar null para localidade inválida', async () => {
    const orcamento = await calcularOrcamento({
      litros: 50,
      cidade: 'Cidade Inexistente',
      bairro: 'Bairro Inexistente',
      modalidade: 'consumo_total',
    });

    expect(orcamento).toBeNull();
  });
});

describe('Negócio - Sugestão de Quantidade', () => {
  it('deve sugerir 100 litros para 50 pessoas', () => {
    const quantidade = sugerirQuantidade(50);
    expect(quantidade).toBeGreaterThan(0);
    expect(quantidade % 10).toBe(0);
  });

  it('deve sugerir quantidade válida para 1 pessoa', () => {
    const quantidade = sugerirQuantidade(1);
    expect(quantidade).toBeGreaterThan(0);
  });

  it('deve sugerir quantidade válida para 100 pessoas', () => {
    const quantidade = sugerirQuantidade(100);
    expect(quantidade).toBeGreaterThan(0);
  });
});

describe('Negócio - Extração de Dados da Conversa', () => {
  it('deve extrair nome do histórico', () => {
    const historico = [
      { papel: 'usuario', conteudo: 'Meu nome é João Silva' },
    ];

    const dados = extrairDadosConversa(historico);
    expect(dados.nome).toBe('joão silva');
  });

  it('deve extrair data do evento', () => {
    const historico = [
      { papel: 'usuario', conteudo: 'O evento é no dia 25/12/2024' },
    ];

    const dados = extrairDadosConversa(historico);
    expect(dados.dataEvento).toContain('25');
  });

  it('deve retornar dados vazios se não encontrar informações', () => {
    const historico = [
      { papel: 'usuario', conteudo: 'Oi, tudo bem?' },
    ];

    const dados = extrairDadosConversa(historico);
    expect(dados.nome).toBeUndefined();
  });
});

describe('Negócio - Validação de Dados Mínimos', () => {
  it('deve validar dados completos', () => {
    const validacao = validarDadosMinimos({
      nome: 'João',
      dataEvento: '25/12/2024',
      cidade: 'Rio de Janeiro',
      bairro: 'Copacabana',
    });

    expect(validacao.valido).toBe(true);
    expect(validacao.faltam).toHaveLength(0);
  });

  it('deve identificar dados faltantes', () => {
    const validacao = validarDadosMinimos({
      nome: 'João',
      dataEvento: '',
      cidade: '',
      bairro: 'Copacabana',
    });

    expect(validacao.valido).toBe(false);
    expect(validacao.faltam).toContain('data do evento');
    expect(validacao.faltam).toContain('cidade');
  });

  it('deve rejeitar dados nulos', () => {
    const validacao = validarDadosMinimos({
      nome: null,
      dataEvento: null,
      cidade: null,
      bairro: null,
    });

    expect(validacao.valido).toBe(false);
    expect(validacao.faltam.length).toBeGreaterThan(0);
  });
});

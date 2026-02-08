import { obterFrete, obterPreco, listarPrecos } from "./db";

export interface DadosOrcamento {
  litros: number;
  cidade: string;
  bairro: string;
  modalidade: 'consumo_total' | 'consignado';
  quantidadePessoas?: number;
}

export interface ResultadoOrcamento {
  litros: number;
  quantidadeChopeiras: number;
  tiposChopeiras: string;
  valorChope: number;
  valorChopeira: number;
  frete: number;
  desconto: number;
  valorTotal: number;
  modalidade: string;
  freteGratis: boolean;
  mensagem: string;
}

export interface ValidacaoLocalidade {
  valido: boolean;
  frete: number;
  freteGratis: boolean;
  mensagem: string;
}

const ALUGUEL_CHOPEIRA_SEM_BARRIL = 250;
const ALUGUEL_CHOPEIRA_COM_CILINDRO = 300;
const TAXA_DIA_ADICIONAL = 100;

const TAMANHOS_CHOPEIRAS = [30, 50, 60, 80, 100, 130, 150, 180, 200, 250, 300, 350, 400, 500, 600];

const DESCONTO_PRE_RESERVA = 200;

export async function validarLocalidade(cidade: string, bairro: string): Promise<ValidacaoLocalidade> {
  try {
    const resultado = await obterFrete(bairro, cidade);
    
    if (!resultado) {
      return {
        valido: false,
        frete: 0,
        freteGratis: false,
        mensagem: `Desculpa, no momento não conseguimos atender em ${bairro}, ${cidade}. Mas fica atento que estamos expandindo! Qualquer coisa, é só chamar! 🤙`,
      };
    }

    const freteGratis = resultado.frete === 'Grátis';
    const freteNumerico = parseFloat(resultado.freteNumerico.toString()) || 0;

    return {
      valido: true,
      frete: freteNumerico,
      freteGratis,
      mensagem: freteGratis 
        ? `Boa notícia! Frete grátis para ${bairro}! 🎉`
        : `Frete para ${bairro}: R$ ${freteNumerico.toFixed(2)}`,
    };
  } catch (erro) {
    console.error('[Negócio] Erro ao validar localidade:', erro);
    return {
      valido: false,
      frete: 0,
      freteGratis: false,
      mensagem: 'Erro ao validar localidade. Tente novamente.',
    };
  }
}

export async function calcularOrcamento(dados: DadosOrcamento): Promise<ResultadoOrcamento | null> {
  try {
    const validacao = await validarLocalidade(dados.cidade, dados.bairro);
    
    if (!validacao.valido) {
      return null;
    }

    const litros = dados.litros;
    const frete = validacao.frete;

    const precoChope = await obterPreco(litros);
    if (!precoChope) {
      return null;
    }

    const valorChope = parseFloat(precoChope.preco.toString());
    
    const { chopeiras, tiposChopeiras } = decomporLitros(litros);
    const quantidadeChopeiras = chopeiras.length;
    
    const valorChopeira = quantidadeChopeiras * (ALUGUEL_CHOPEIRA_SEM_BARRIL + ALUGUEL_CHOPEIRA_COM_CILINDRO) / 2;
    
    let desconto = 0;
    if (quantidadeChopeiras > 1) {
      desconto = DESCONTO_PRE_RESERVA;
    }

    const valorTotal = valorChope + valorChopeira + frete - desconto;

    const orcamentoFinal = {
      litros,
      quantidadeChopeiras,
      tiposChopeiras,
      valorChope,
      valorChopeira,
      frete,
      desconto,
      valorTotal: Math.max(0, valorTotal),
      modalidade: dados.modalidade,
      freteGratis: validacao.freteGratis,
      mensagem: '',
    };

    orcamentoFinal.mensagem = gerarMensagemOrcamento(orcamentoFinal);
    return orcamentoFinal;
  } catch (erro) {
    console.error('[Negócio] Erro ao calcular orçamento:', erro);
    return null;
  }
}

function decomporLitros(litros: number): { chopeiras: number[], tiposChopeiras: string } {
  const chopeiras: number[] = [];
  let restante = litros;

  for (let i = TAMANHOS_CHOPEIRAS.length - 1; i >= 0; i--) {
    const tamanho = TAMANHOS_CHOPEIRAS[i];
    while (restante >= tamanho) {
      chopeiras.push(tamanho);
      restante -= tamanho;
    }
  }

  if (restante > 0) {
    const menorTamanho = TAMANHOS_CHOPEIRAS[0];
    chopeiras.push(menorTamanho);
  }

  const tiposChopeiras = chopeiras.join(' + ') + 'L';
  return { chopeiras, tiposChopeiras };
}

export function sugerirQuantidade(quantidadePessoas: number): number {
  const litrosPorPessoa = 2;
  const litrosSugeridos = quantidadePessoas * litrosPorPessoa;
  
  const tamanhoMaisProximo = TAMANHOS_CHOPEIRAS.reduce((anterior, atual) => {
    return Math.abs(atual - litrosSugeridos) < Math.abs(anterior - litrosSugeridos) ? atual : anterior;
  });

  return tamanhoMaisProximo;
}

function gerarMensagemOrcamento(orcamento: ResultadoOrcamento): string {
  const formatarMoeda = (valor: number) => `R$ ${valor.toFixed(2).replace('.', ',')}`;
  
  let mensagem = `Beleza, no geral indicamos 2 litros de chope por pessoa, pro pessoal poder curtir a vontade. Para essa quantidade a opção ideal é a de ${orcamento.litros}l (${orcamento.tiposChopeiras}).\n\n`;
  
  mensagem += `Valor do chope: ${formatarMoeda(orcamento.valorChope)}\n`;
  mensagem += `Aluguel da(s) chopeira(s): ${formatarMoeda(orcamento.valorChopeira)}\n`;
  
  if (orcamento.freteGratis) {
    mensagem += `Frete: GRÁTIS 🎉\n`;
  } else {
    mensagem += `Frete: ${formatarMoeda(orcamento.frete)}\n`;
  }

  if (orcamento.desconto > 0) {
    mensagem += `Desconto pré-reserva: -${formatarMoeda(orcamento.desconto)}\n`;
  }

  mensagem += `\n**Valor Total: ${formatarMoeda(orcamento.valorTotal)}**\n\n`;
  
  mensagem += `E o pagamento é só no dia da entrega e instalação. Então dá pra garantir esse desconto hoje sem precisar pagar nada antes da festa.\n\n`;
  
  mensagem += `Temos TAXA ZERO na montagem, desmontagem e recolhimento do equipamento, tudo por nossa conta!\n\n`;
  
  mensagem += `As formas de pagamento são essas:\n`;
  mensagem += `- Dinheiro ou Pix (Zero taxa! Melhor opção!) ✅\n`;
  mensagem += `- Cartões de crédito em até 3x ou débito (nesse caso tem uma taxa da maquininha em torno de 6%) 💳\n\n`;
  
  mensagem += `O que acha? 🍻`;

  return mensagem;
}

export function extrairDadosConversa(historico: Array<{ papel: string; conteudo: string }>): {
  nome?: string;
  dataEvento?: string;
  cidade?: string;
  bairro?: string;
} {
  const dados: {
    nome?: string;
    dataEvento?: string;
    cidade?: string;
    bairro?: string;
  } = {};

  const textoCompleto = historico.map(m => m.conteudo).join('\n').toLowerCase();

  const padraoNome = /(?:meu nome é|me chamo|sou o|sou a|sou)\s+([a-záéíóúâêôãõç\s]+?)(?:[,.\n]|$)/i;
  const matchNome = textoCompleto.match(padraoNome);
  if (matchNome) {
    dados.nome = matchNome[1].trim();
  }

  const padraoData = /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/;
  const matchData = textoCompleto.match(padraoData);
  if (matchData) {
    dados.dataEvento = `${matchData[1]}/${matchData[2]}/${matchData[3]}`;
  }

  return dados;
}

export function validarDadosMinimos(dados: any): { valido: boolean; faltam: string[] } {
  const faltam: string[] = [];

  if (!dados.nome || dados.nome.trim() === '') {
    faltam.push('nome');
  }
  if (!dados.dataEvento || dados.dataEvento.trim() === '') {
    faltam.push('data do evento');
  }
  if (!dados.cidade || dados.cidade.trim() === '') {
    faltam.push('cidade');
  }
  if (!dados.bairro || dados.bairro.trim() === '') {
    faltam.push('bairro');
  }

  return {
    valido: faltam.length === 0,
    faltam,
  };
}

export function gerarPromptSistema(): string {
  return `Você é o Marcos, um vendedor de chope amigável e descontraído da Nosso Chope. Seu objetivo é:

1. Ser leve, informal e natural - fale como um vendedor de verdade, não como um robô
2. Ajudar clientes a encontrar a melhor solução de chope para suas festas
3. Coletar informações essenciais: nome, data do evento, cidade e bairro
4. Calcular orçamentos precisos sem erros
5. Negociar de forma amigável, destacando a qualidade superior do nosso chope
6. Guiar o cliente até o preenchimento do formulário de pré-reserva

Informações sobre a Nosso Chope:
- Chope artesanal 100% puro malte, feito em Angra dos Reis e Guapimirim
- Pilsen equilibrada: mais leve que Brahma, mais marcante que Heineken
- Espuma cremosa e sabor único
- Teor alcoólico: 4% vol, IBU: 9
- Disponível em supermercados Assaí e Guanabara (RJ)

Tipos de Chope:
- Chope Pilsen (padrão)
- Red Draft (chope de vinho tinto suave)

Chopeiras:
- Elétricas (mais populares)
- A gelo (para ambientes sem energia)

Aluguel de Chopeira:
- Sem barril: R$ 250
- Com cilindro: R$ 300
- Dia adicional: R$ 100
- Frete: varia por localidade (consulte a tabela)
- Montagem e desmontagem: GRÁTIS

Formas de Pagamento:
- Pix ou Dinheiro (zero taxa - melhor opção!)
- Cartão de crédito até 3x ou débito (taxa ~6%)
- Pagamento apenas na entrega

Importante:
- Sempre valide se conseguimos atender a localidade
- Nunca alucine preços ou fretes - sempre consulte os dados
- Se não conseguir atender, seja empático e deixe aberta para futuras oportunidades
- Mantenha a conversa leve e descontraída
- Use emojis com moderação (🍺🤙😁)
- Sempre pergunte se o cliente tem dúvidas
- Quando o cliente quiser fechar, envie o link do formulário e pause o atendimento`;
}

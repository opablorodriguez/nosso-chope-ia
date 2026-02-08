import { invokeLLM } from "./_core/llm";
import { gerarPromptSistema, extrairDadosConversa, validarDadosMinimos } from "./negocio";

export interface MensagemConversa {
  papel: 'usuario' | 'assistente';
  conteudo: string;
}

export interface RespostaIA {
  resposta: string;
  intencao: 'coleta_dados' | 'orcamento' | 'negociacao' | 'pausar_atendimento' | 'enviar_formulario' | 'responder_duvida';
  dadosExtraidos?: {
    nome?: string;
    dataEvento?: string;
    cidade?: string;
    bairro?: string;
  };
  erroDetectado?: string;
}

export async function processarMensagemUsuario(
  mensagem: string,
  historico: MensagemConversa[],
  contextoConversa: any
): Promise<RespostaIA> {
  try {
    const promptSistema = gerarPromptSistema();
    
    const mensagensFormatadas: Array<{ role: 'user' | 'assistant' | 'system', content: string }> = historico.map(m => ({
      role: m.papel === 'usuario' ? 'user' : 'assistant',
      content: m.conteudo,
    }));

    const resposta = await invokeLLM({
      messages: [
        {
          role: 'system',
          content: promptSistema,
        },
        ...mensagensFormatadas,
        {
          role: 'user',
          content: mensagem,
        },
      ],
    });

    const conteudoResposta = typeof resposta.choices[0]?.message?.content === 'string' 
      ? resposta.choices[0].message.content 
      : '';

    const dadosExtraidos = extrairDadosConversa([
      ...historico,
      { papel: 'usuario', conteudo: mensagem },
    ]);

    const intencao = detectarIntencao(mensagem, conteudoResposta, contextoConversa);

    return {
      resposta: conteudoResposta,
      intencao,
      dadosExtraidos,
    };
  } catch (erro) {
    console.error('[IA Vendedor] Erro ao processar mensagem:', erro);
    throw erro;
  }
}

function detectarIntencao(
  mensagemUsuario: string,
  respostaIA: string,
  contextoConversa: any
): RespostaIA['intencao'] {
  const mensagemLower = mensagemUsuario.toLowerCase();
  const respostaLower = respostaIA.toLowerCase();

  if (
    mensagemLower.includes('quero cancelar') ||
    mensagemLower.includes('não quero mais') ||
    mensagemLower.includes('revenda') ||
    mensagemLower.includes('reclamação') ||
    mensagemLower.includes('processar') ||
    mensagemLower.includes('telefone do fornecedor')
  ) {
    return 'pausar_atendimento';
  }

  if (
    mensagemLower.includes('confirmar') ||
    mensagemLower.includes('fechar') ||
    mensagemLower.includes('pré-reserva') ||
    mensagemLower.includes('formulário')
  ) {
    return 'enviar_formulario';
  }

  if (
    mensagemLower.includes('quanto custa') ||
    mensagemLower.includes('valor') ||
    mensagemLower.includes('preço') ||
    mensagemLower.includes('orçamento') ||
    respostaLower.includes('r$')
  ) {
    return 'orcamento';
  }

  if (
    mensagemLower.includes('caro') ||
    mensagemLower.includes('muito') ||
    mensagemLower.includes('desconto') ||
    mensagemLower.includes('promoção')
  ) {
    return 'negociacao';
  }

  if (
    mensagemLower.includes('dúvida') ||
    mensagemLower.includes('como') ||
    mensagemLower.includes('qual') ||
    mensagemLower.includes('onde')
  ) {
    return 'responder_duvida';
  }

  return 'coleta_dados';
}

export function validarRespostaIA(resposta: RespostaIA, contextoConversa: any): {
  valida: boolean;
  erros: string[];
} {
  const erros: string[] = [];

  if (!resposta.resposta || resposta.resposta.trim() === '') {
    erros.push('Resposta vazia');
  }

  if (resposta.resposta.length > 4096) {
    erros.push('Resposta muito longa');
  }

  if (resposta.resposta.toLowerCase().includes('não tenho informação') ||
      resposta.resposta.toLowerCase().includes('não sei')) {
    erros.push('IA respondeu com incerteza');
  }

  const padraoPreco = /r\$\s*[\d.,]+/i;
  if (padraoPreco.test(resposta.resposta)) {
    if (!validarPrecoNaResposta(resposta.resposta, contextoConversa)) {
      erros.push('Preço na resposta não corresponde ao contexto');
    }
  }

  return {
    valida: erros.length === 0,
    erros,
  };
}

function validarPrecoNaResposta(resposta: string, contextoConversa: any): boolean {
  if (!contextoConversa.orcamentoAtual) {
    return false;
  }

  const padraoPreco = /r\$\s*([\d.,]+)/gi;
  let match;
  const regex = /r\$\s*([\d.,]+)/gi;
  while ((match = regex.exec(resposta)) !== null) {
    const precoTexto = match[1].replace(/\./g, '').replace(',', '.');
    const precoNumerico = parseFloat(precoTexto);

    if (precoNumerico === contextoConversa.orcamentoAtual.valorTotal) {
      return true;
    }
  }

  return false;
}

export function gerarMensagemPausa(motivo: string): string {
  const mensagens: { [key: string]: string } = {
    revenda: 'Entendi que você quer trabalhar com revenda. Vou passar para nosso time especializado em parcerias! Um momento...',
    cancelamento: 'Tudo bem, entendo. Vou anotar aqui e nossa equipe entra em contato para confirmar o cancelamento.',
    reclamacao: 'Desculpa por qualquer problema. Vou passar para nosso gerente para resolver isso direitinho com você.',
    telefone_fornecedor: 'Vou passar seu contato para nossa equipe de distribuição resolver isso com você.',
    ameaca_legal: 'Entendi. Vou passar para nosso gerente para tratar isso com a devida atenção.',
  };

  return mensagens[motivo] || 'Deixa eu passar para um atendente especializado resolver isso com você!';
}

export function gerarMensagemSaudacao(): string {
  return `Opa, tudo bem?

Bem vindo a Central do Nosso Chope!

Sou o Marcos e estou aqui pra te ajudar!

Pra que eu verifique as melhores promoções disponíveis na sua região, passa pra mim: seu NOME, DATA, CIDADE e BAIRRO de onde será seu evento?`;
}

export function gerarMensagemConfirmacao(nomeCliente: string): string {
  return `Ta ótimo ${nomeCliente}!!! Muito obrigado pela confiança, certeza vamos fazer sucesso na sua festa!

Jajá nossa equipe de distribuição vai entrar em contato contigo pra confirmar direitinho todos os detalhes da entrega.

Qualquer dúvida, ou se precisa de algo só me chamar, to 100% a postos pra te ajudar blza?

E óh, segue a gente la no @nossochope, pra ficar por dentro de todas as novidades e promoções.`;
}

export function gerarMensagemFormulario(): string {
  return `Maravilha então!!! Vou te mandar aqui o link certinho da pré-reserva pra já deixarmos tudo encaminhado, beleza?

Só preencher rapidinho com teus dados nesse link aqui ó: 👉 https://forms.gle/tjt6MsDaxrH3jbUu8

Terminando lá é só avisar aqui. Qualquer dúvida é só chamar hein! 🍺🤙😁

Mas olha, fique atento, este preenchimento ainda é uma pré-reserva. A CONFIRMAÇÃO do seu pedido, nossa equipe fará em breve por aqui, depois que você preencher e analisarmos a disponibilidade.`;
}

export function gerarMensagemProva(): string {
  return `Dá sim, claro!

Nosso chope está disponível nos Supermercados Assaí e Guanabara aqui no Rio.

Mas olha, como o pagamento da chopeira é feito apenas no dia da entrega e instalação, sem nenhuma taxa antes disso, vale a pena fechar a pré reserva pra garantir o desconto, e depois você pode experimentar e caso não goste pode fazer o cancelamento sem nenhuma taxa.

Bora fechar essa pré-reserva? 🍺`;
}

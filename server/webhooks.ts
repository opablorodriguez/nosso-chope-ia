import { Router, Request, Response } from 'express';
import {
  obterConversaPorNumero,
  criarConversa,
  adicionarMensagem,
  atualizarConversa,
  obterHistoricoConversa,
} from './db';
import { processarMensagemUsuario } from './ia-vendedor';
import { enviarMensagemWhatsApp, marcarComoLidoWhatsApp } from './whatsapp';
import { atualizarLeadKommo, adicionarNotaKommo } from './kommo';

const rotasWebhooks = Router();

/**
 * Webhook para receber mensagens do WhatsApp via Evolution API
 * POST /api/webhooks/whatsapp
 */
rotasWebhooks.post('/whatsapp', async (req: Request, res: Response) => {
  try {
    const { data } = req.body;

    if (!data) {
      return res.status(400).json({ erro: 'Dados não fornecidos' });
    }

    const {
      key,
      pushName,
      message,
      senderNumber,
      instanceId,
      messageTimestamp,
    } = data;

    // Validar dados obrigatórios
    if (!senderNumber || !message) {
      return res.status(400).json({ erro: 'Número ou mensagem não fornecidos' });
    }

    console.log(`[Webhook WhatsApp] Mensagem recebida de ${senderNumber}: ${message.text}`);

    // Formatar número
    const numeroWhatsapp = senderNumber.replace(/\D/g, '');

    // Obter ou criar conversa
    let conversa = await obterConversaPorNumero(numeroWhatsapp);

    if (!conversa) {
      const resultado = await criarConversa({
        numeroWhatsapp,
        status: 'ativa',
        nomeCliente: pushName || null,
        dataEvento: null,
        cidade: null,
        bairro: null,
        emailCliente: null,
        motivoPausa: null,
        pausadoPor: null,
        orcamentoAtual: null,
        tokens: 0,
        conversaoRealizada: false,
        formularioPreenchido: false,
        linkFormulario: null,
      });

      conversa = await obterConversaPorNumero(numeroWhatsapp);
    }

    if (!conversa) {
      return res.status(500).json({ erro: 'Erro ao criar/obter conversa' });
    }

    // Marcar como lido
    try {
      await marcarComoLidoWhatsApp(numeroWhatsapp, key.id);
    } catch (erro) {
      console.warn('[Webhook WhatsApp] Erro ao marcar como lido:', erro);
    }

    // Adicionar mensagem do usuário
    await adicionarMensagem(conversa.id as any, 'usuario', message.text);

    // Se conversa está pausada, não processar
    if (conversa.status === 'pausada') {
      console.log(`[Webhook WhatsApp] Conversa ${conversa.id} está pausada`);
      await enviarMensagemWhatsApp(
        numeroWhatsapp,
        '⏸️ Esta conversa está pausada. Um atendente entrará em contato em breve!'
      );
      return res.json({ sucesso: true, pausada: true });
    }

    // Obter histórico
    const historico = await obterHistoricoConversa(conversa.id as any, 50);
    const historicoFormatado = historico.reverse().map(m => ({
      papel: m.papel,
      conteudo: m.conteudo,
    }));

    // Processar com IA
    const resposta = await processarMensagemUsuario(
      message.text,
      historicoFormatado,
      { orcamentoAtual: conversa }
    );

    // Adicionar resposta do assistente
    await adicionarMensagem(conversa.id as any, 'assistente', resposta.resposta);

    // Atualizar dados extraídos
    if (resposta.dadosExtraidos) {
      await atualizarConversa(conversa.id as any, {
        nomeCliente: resposta.dadosExtraidos.nome || conversa.nomeCliente,
        dataEvento: resposta.dadosExtraidos.dataEvento || conversa.dataEvento,
        cidade: resposta.dadosExtraidos.cidade || conversa.cidade,
        bairro: resposta.dadosExtraidos.bairro || conversa.bairro,
      });

      // Sincronizar com Kommo se temos dados
      try {
        await atualizarLeadKommo(parseInt(conversa.id.toString()), {
          nome: resposta.dadosExtraidos.nome || conversa.nomeCliente || 'Cliente',
          email: (resposta.dadosExtraidos as any).email,
          cidade: resposta.dadosExtraidos.cidade || conversa.cidade || undefined,
          bairro: resposta.dadosExtraidos.bairro || conversa.bairro || undefined,
        });
      } catch (erro) {
        console.warn('[Webhook WhatsApp] Erro ao sincronizar com Kommo:', erro);
      }
    }

    // Se intenção é pausar, pausar conversa
    if (resposta.intencao === 'pausar_atendimento') {
      await atualizarConversa(conversa.id, {
        status: 'pausada',
        motivoPausa: 'Situação requer atendimento humano',
      });
    }

    // Enviar resposta via WhatsApp
    await enviarMensagemWhatsApp(numeroWhatsapp, resposta.resposta);

    console.log(`[Webhook WhatsApp] Resposta enviada para ${numeroWhatsapp}`);

    return res.json({
      sucesso: true,
      conversaId: conversa.id,
      intencao: resposta.intencao,
    });
  } catch (erro) {
    console.error('[Webhook WhatsApp] Erro:', erro);
    return res.status(500).json({
      erro: 'Erro ao processar mensagem',
      detalhes: String(erro),
    });
  }
});

/**
 * Webhook para atualizar status de mensagens
 * POST /api/webhooks/whatsapp/status
 */
rotasWebhooks.post('/whatsapp/status', async (req: Request, res: Response) => {
  try {
    const { data } = req.body;

    if (!data) {
      return res.status(400).json({ erro: 'Dados não fornecidos' });
    }

    const { messageId, status, senderNumber } = data as any;

    console.log(
      `[Webhook Status] Mensagem ${messageId} para ${senderNumber} agora está: ${status}`
    );

    // Aqui você pode atualizar o status da mensagem no banco de dados se necessário
    // Por enquanto, apenas logamos

    return res.json({ sucesso: true });
  } catch (erro) {
    console.error('[Webhook Status] Erro:', erro);
    return res.status(500).json({
      erro: 'Erro ao processar status',
      detalhes: String(erro),
    });
  }
});

/**
 * Webhook para sincronização com Kommo CRM
 * POST /api/webhooks/kommo
 */
rotasWebhooks.post('/kommo', async (req: Request, res: Response) => {
  try {
    const { event, data } = req.body;

    if (!event || !data) {
      return res.status(400).json({ erro: 'Evento ou dados não fornecidos' });
    }

    console.log(`[Webhook Kommo] Evento recebido: ${event}`);

    // Processar diferentes tipos de eventos
    switch (event) {
      case 'lead.created':
        console.log(`[Webhook Kommo] Novo lead criado: ${data.leadId}`);
        break;

      case 'lead.updated':
        console.log(`[Webhook Kommo] Lead atualizado: ${data.leadId}`);
        break;

      case 'task.completed':
        console.log(`[Webhook Kommo] Tarefa completada: ${data.taskId}`);
        break;

      default:
        console.log(`[Webhook Kommo] Evento desconhecido: ${event}`);
    }

    return res.json({ sucesso: true });
  } catch (erro) {
    console.error('[Webhook Kommo] Erro:', erro);
    return res.status(500).json({
      erro: 'Erro ao processar webhook Kommo',
      detalhes: String(erro),
    });
  }
});

/**
 * Webhook para verificação (GET)
 * GET /api/webhooks/whatsapp
 */
rotasWebhooks.get('/whatsapp', (req: Request, res: Response) => {
  const token = req.query.token as string;
  const desafio = req.query.challenge as string;

  // Verificar token (você deve configurar isso em variáveis de ambiente)
  const tokenEsperado = process.env.WEBHOOK_TOKEN || 'seu-token-secreto';

  if (token === tokenEsperado && desafio) {
    return res.status(200).send(desafio);
  }

  return res.status(403).json({ erro: 'Token inválido' });
});

export default rotasWebhooks;

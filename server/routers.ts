import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import {
  criarConversa,
  obterConversa,
  obterConversaPorNumero,
  atualizarConversa,
  listarConversasAtivas,
  listarConversasPausadas,
  adicionarMensagem,
  obterHistoricoConversa,
  criarOrcamento,
  obterOrcamentosConversa,
  desativarOrcamentosAntigos,
  obterFrete,
  registrarLog,
  criarIntegracaoKommo,
  obterIntegracaoKommo,
  atualizarIntegracaoKommo,
  registrarSubmissaoFormulario,
  criarNotificacaoEmail,
  registrarMetrica,
  obterMetricasHoje,
} from "./db";
import {
  calcularOrcamento,
  sugerirQuantidade,
  validarLocalidade,
  extrairDadosConversa,
  validarDadosMinimos,
} from "./negocio";
import {
  processarMensagemUsuario,
  gerarMensagemSaudacao,
  gerarMensagemFormulario,
  gerarMensagemConfirmacao,
  gerarMensagemProva,
} from "./ia-vendedor";
import {
  enviarMensagemWhatsApp,
  obterStatusMensagemWhatsApp,
  marcarComoLidoWhatsApp,
  enviarIndicadorDigitandoWhatsApp,
} from "./whatsapp";
import {
  criarLeadKommo,
  atualizarLeadKommo,
  adicionarNotaKommo,
} from "./kommo";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  // Conversas
  conversa: router({
    criarOuObter: publicProcedure
      .input(z.object({
        numeroWhatsapp: z.string(),
      }))
      .mutation(async ({ input }) => {
        try {
          let conversa = await obterConversaPorNumero(input.numeroWhatsapp);

          if (!conversa) {
            await criarConversa({
              numeroWhatsapp: input.numeroWhatsapp,
              status: 'ativa',
              nomeCliente: null,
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

            conversa = await obterConversaPorNumero(input.numeroWhatsapp);
          }

          return conversa;
        } catch (erro) {
          console.error('[Router] Erro ao criar/obter conversa:', erro);
          throw erro;
        }
      }),

    obter: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return obterConversa(input.id);
      }),

    listarAtivas: protectedProcedure.query(async () => {
      return listarConversasAtivas();
    }),

    listarPausadas: protectedProcedure.query(async () => {
      return listarConversasPausadas();
    }),

    pausar: protectedProcedure
      .input(z.object({
        conversaId: z.number(),
        motivo: z.string(),
      }))
      .mutation(async ({ input, ctx }) => {
        await atualizarConversa(input.conversaId, {
          status: 'pausada',
          motivoPausa: input.motivo,
          pausadoPor: ctx.user?.name || 'Sistema',
        });

        await criarNotificacaoEmail({
          conversaId: input.conversaId,
          tipo: 'pausa_atendimento',
          destinatario: 'vendedor@nossochope.com',
          assunto: 'Atendimento pausado - Ação requerida',
          corpo: `Conversa pausada. Motivo: ${input.motivo}`,
        });

        return { sucesso: true };
      }),

    retomar: protectedProcedure
      .input(z.object({ conversaId: z.number() }))
      .mutation(async ({ input }) => {
        await atualizarConversa(input.conversaId, {
          status: 'ativa',
          motivoPausa: null,
          pausadoPor: null,
        });

        return { sucesso: true };
      }),

    atualizar: publicProcedure
      .input(z.object({
        id: z.number(),
        nomeCliente: z.string().optional(),
        dataEvento: z.string().optional(),
        cidade: z.string().optional(),
        bairro: z.string().optional(),
        emailCliente: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const { id, ...dados } = input;
        await atualizarConversa(id, dados);
        return { sucesso: true };
      }),
  }),

  // Mensagens
  mensagem: router({
    adicionar: publicProcedure
      .input(z.object({
        conversaId: z.number(),
        papel: z.enum(['usuario', 'assistente']),
        conteudo: z.string(),
      }))
      .mutation(async ({ input }) => {
        return adicionarMensagem(input.conversaId, input.papel, input.conteudo);
      }),

    obterHistorico: publicProcedure
      .input(z.object({
        conversaId: z.number(),
        limite: z.number().default(50),
      }))
      .query(async ({ input }) => {
        return obterHistoricoConversa(input.conversaId, input.limite);
      }),

    processar: publicProcedure
      .input(z.object({
        conversaId: z.number(),
        numeroWhatsapp: z.string(),
        mensagem: z.string(),
      }))
      .mutation(async ({ input }) => {
        try {
          const conversa = await obterConversa(input.conversaId);
          if (!conversa) throw new Error('Conversa não encontrada');

          const historico = await obterHistoricoConversa(input.conversaId);
          const historicoFormatado = historico.reverse().map(m => ({
            papel: m.papel,
            conteudo: m.conteudo,
          }));

          await enviarIndicadorDigitandoWhatsApp(input.numeroWhatsapp);

          const resposta = await processarMensagemUsuario(
            input.mensagem,
            historicoFormatado,
            { orcamentoAtual: conversa }
          );

          await adicionarMensagem(input.conversaId, 'usuario', input.mensagem);
          await adicionarMensagem(input.conversaId, 'assistente', resposta.resposta);

          if (resposta.dadosExtraidos) {
            await atualizarConversa(input.conversaId, {
              nomeCliente: resposta.dadosExtraidos.nome || conversa.nomeCliente,
              dataEvento: resposta.dadosExtraidos.dataEvento || conversa.dataEvento,
              cidade: resposta.dadosExtraidos.cidade || conversa.cidade,
              bairro: resposta.dadosExtraidos.bairro || conversa.bairro,
            });
          }

          if (resposta.intencao === 'pausar_atendimento') {
            await atualizarConversa(input.conversaId, {
              status: 'pausada',
              motivoPausa: resposta.intencao,
            });
          }

          await enviarMensagemWhatsApp(input.numeroWhatsapp, resposta.resposta);

          return {
            resposta: resposta.resposta,
            intencao: resposta.intencao,
          };
        } catch (erro) {
          console.error('[Router] Erro ao processar mensagem:', erro);
          throw erro;
        }
      }),
  }),

  // Orçamentos
  orcamento: router({
    calcular: publicProcedure
      .input(z.object({
        conversaId: z.number(),
        litros: z.number(),
        cidade: z.string(),
        bairro: z.string(),
        modalidade: z.enum(['consumo_total', 'consignado']),
      }))
      .mutation(async ({ input }) => {
        try {
          const orcamento = await calcularOrcamento({
            litros: input.litros,
            cidade: input.cidade,
            bairro: input.bairro,
            modalidade: input.modalidade,
          });

          if (!orcamento) {
            return { sucesso: false, erro: 'Não conseguimos calcular o orçamento' };
          }

          await desativarOrcamentosAntigos(input.conversaId);

          await criarOrcamento({
            conversaId: input.conversaId,
            sequencia: 1,
            litros: input.litros,
            quantidadeChopeiras: orcamento.quantidadeChopeiras,
            tiposChopeiras: orcamento.tiposChopeiras || null,
            valorChope: orcamento.valorChope as any,
            valorChopeira: orcamento.valorChopeira as any,
            frete: orcamento.frete as any,
            desconto: orcamento.desconto as any,
            valorTotal: orcamento.valorTotal as any,
            modalidade: input.modalidade,
            formaPagamento: null,
            ativo: true,
          });

          return {
            sucesso: true,
            orcamento,
          };
        } catch (erro) {
          console.error('[Router] Erro ao calcular orçamento:', erro);
          throw erro;
        }
      }),

    obter: publicProcedure
      .input(z.object({ conversaId: z.number() }))
      .query(async ({ input }) => {
        return obterOrcamentosConversa(input.conversaId);
      }),

    sugerirQuantidade: publicProcedure
      .input(z.object({ quantidadePessoas: z.number() }))
      .query(({ input }) => {
        return sugerirQuantidade(input.quantidadePessoas);
      }),
  }),

  // Localidades e Fretes
  localidade: router({
    validar: publicProcedure
      .input(z.object({
        cidade: z.string(),
        bairro: z.string(),
      }))
      .query(async ({ input }) => {
        return validarLocalidade(input.cidade, input.bairro);
      }),

    obterFrete: publicProcedure
      .input(z.object({
        cidade: z.string(),
        bairro: z.string(),
      }))
      .query(async ({ input }) => {
        return obterFrete(input.bairro, input.cidade);
      }),
  }),

  // Formulário
  formulario: router({
    registrarSubmissao: publicProcedure
      .input(z.object({
        conversaId: z.number(),
        nomeCliente: z.string(),
        emailCliente: z.string(),
        telefone1: z.string(),
        telefone2: z.string().optional(),
        dataEvento: z.string(),
        cidade: z.string(),
        bairro: z.string(),
        litros: z.number().optional(),
        quantidadePessoas: z.number().optional(),
        observacoes: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        try {
          const { conversaId, ...dados } = input;

          await registrarSubmissaoFormulario({
            conversaId,
            ...dados,
          });

          await atualizarConversa(conversaId, {
            formularioPreenchido: true,
            nomeCliente: dados.nomeCliente,
            emailCliente: dados.emailCliente,
            dataEvento: dados.dataEvento,
            cidade: dados.cidade,
            bairro: dados.bairro,
            conversaoRealizada: true,
          });

          await criarNotificacaoEmail({
            conversaId,
            tipo: 'formulario_preenchido',
            destinatario: 'vendedor@nossochope.com',
            assunto: 'Novo formulário preenchido',
            corpo: `Cliente: ${dados.nomeCliente}\nEmail: ${dados.emailCliente}\nTelefone: ${dados.telefone1}`,
          });

          return { sucesso: true };
        } catch (erro) {
          console.error('[Router] Erro ao registrar submissão:', erro);
          throw erro;
        }
      }),
  }),

  // Métricas
  metricas: router({
    obterHoje: protectedProcedure.query(async () => {
      return obterMetricasHoje();
    }),

    registrar: protectedProcedure
      .input(z.object({
        totalAtendimentos: z.number().optional(),
        totalConversoes: z.number().optional(),
        totalPerdas: z.number().optional(),
        totalTokens: z.number().optional(),
        custoPorConversa: z.number().optional(),
        receitaTotal: z.number().optional(),
      }))
      .mutation(async ({ input }) => {
        const dados = {
          totalAtendimentos: input.totalAtendimentos || 0,
          totalConversoes: input.totalConversoes || 0,
          totalPerdas: input.totalPerdas || 0,
          totalTokens: input.totalTokens || 0,
        };
        return registrarMetrica(dados);
      }),
  }),

  // Integração Kommo
  kommo: router({
    sincronizarLead: publicProcedure
      .input(z.object({
        conversaId: z.number(),
        nomeCliente: z.string(),
        emailCliente: z.string().optional(),
        telefone: z.string().optional(),
        cidade: z.string().optional(),
        bairro: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        try {
          const integracao = await obterIntegracaoKommo(input.conversaId);

          let leadIdKommo = integracao?.leadIdKommo;

          if (!leadIdKommo) {
            const lead = await criarLeadKommo({
              nome: input.nomeCliente,
              email: input.emailCliente,
              telefone: input.telefone,
              cidade: input.cidade,
              bairro: input.bairro,
            });

            leadIdKommo = (lead.id || 0).toString();

            await criarIntegracaoKommo({
              conversaId: input.conversaId,
              leadIdKommo,
              status: 'sincronizado',
            });
          } else {
            const leadId = parseInt(leadIdKommo || '0');
            if (leadId > 0) {
              await atualizarLeadKommo(leadId, {
                nome: input.nomeCliente,
                email: input.emailCliente,
                telefone: input.telefone,
                cidade: input.cidade,
                bairro: input.bairro,
              });
            }

            await atualizarIntegracaoKommo(input.conversaId, {
              ultimaSincronizacao: new Date(),
              status: 'sincronizado',
            });
          }

          return { sucesso: true, leadIdKommo };
        } catch (erro) {
          console.error('[Router] Erro ao sincronizar com Kommo:', erro);
          await atualizarIntegracaoKommo(input.conversaId, {
            status: 'erro',
            erroMensagem: String(erro),
          });
          throw erro;
        }
      }),
  }),
});

export type AppRouter = typeof appRouter;

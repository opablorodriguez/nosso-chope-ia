import { eq, and, desc, gte, lte, like } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { 
  InsertUser, 
  users,
  conversas,
  Conversa,
  mensagens,
  InsertMensagem,
  orcamentos,
  InsertOrcamento,
  Orcamento,
  localidades,
  InsertLocalidade,
  tabelaPrecos,
  InsertTabelaPreco,
  metricas,
  InsertMetrica,
  integracaoKommo,
  InsertIntegracaoKommo,
  logs,
  InsertLog,
  formularioSubmissoes,
  InsertFormularioSubmissao,
  notificacoesEmail,
  InsertNotificacaoEmail,
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// Conversas
export async function criarConversa(dados: Omit<Conversa, 'id' | 'criadoEm' | 'atualizadoEm'>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(conversas).values(dados);
  return result;
}

export async function obterConversa(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select().from(conversas).where(eq(conversas.id, id)).limit(1);
  return result[0];
}

export async function obterConversaPorNumero(numeroWhatsapp: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select().from(conversas)
    .where(eq(conversas.numeroWhatsapp, numeroWhatsapp))
    .orderBy(desc(conversas.criadoEm))
    .limit(1);
  return result[0];
}

export async function atualizarConversa(id: number, dados: Partial<Conversa>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const { id: _, criadoEm, atualizadoEm, ...updateData } = dados;
  return db.update(conversas).set(updateData).where(eq(conversas.id, id));
}

export async function listarConversasAtivas() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(conversas)
    .where(eq(conversas.status, 'ativa'))
    .orderBy(desc(conversas.atualizadoEm));
}

export async function listarConversasPausadas() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(conversas)
    .where(eq(conversas.status, 'pausada'))
    .orderBy(desc(conversas.atualizadoEm));
}

// Mensagens
export async function adicionarMensagem(conversaId: number, papel: 'usuario' | 'assistente', conteudo: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.insert(mensagens).values({
    conversaId,
    papel,
    conteudo,
  });
}

export async function obterHistoricoConversa(conversaId: number, limite: number = 50) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(mensagens)
    .where(eq(mensagens.conversaId, conversaId))
    .orderBy(desc(mensagens.timestamp))
    .limit(limite);
}

// Orçamentos
export async function criarOrcamento(dados: Omit<Orcamento, 'id' | 'criadoEm'>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.insert(orcamentos).values(dados);
}

export async function obterOrcamentosConversa(conversaId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(orcamentos)
    .where(eq(orcamentos.conversaId, conversaId))
    .orderBy(desc(orcamentos.criadoEm));
}

export async function obterOrcamentoAtivo(conversaId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select().from(orcamentos)
    .where(and(
      eq(orcamentos.conversaId, conversaId),
      eq(orcamentos.ativo, true)
    ))
    .limit(1);
  return result[0];
}

export async function desativarOrcamentosAntigos(conversaId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.update(orcamentos)
    .set({ ativo: false })
    .where(and(
      eq(orcamentos.conversaId, conversaId),
      eq(orcamentos.ativo, true)
    ));
}

// Localidades e Fretes
export async function obterFrete(bairro: string, cidade: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select().from(localidades)
    .where(and(
      eq(localidades.bairro, bairro),
      eq(localidades.cidade, cidade)
    ))
    .limit(1);
  return result[0];
}

export async function buscarLocalidades(termo: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(localidades)
    .where(like(localidades.bairro, `%${termo}%`))
    .limit(20);
}

export async function importarLocalidades(dados: InsertLocalidade[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.insert(localidades).values(dados).onDuplicateKeyUpdate({
    set: {
      frete: dados[0]?.frete,
      freteNumerico: dados[0]?.freteNumerico,
    }
  });
}

// Tabela de Preços
export async function obterPreco(litros: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select().from(tabelaPrecos)
    .where(eq(tabelaPrecos.litros, litros))
    .limit(1);
  return result[0];
}

export async function listarPrecos() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(tabelaPrecos).orderBy(tabelaPrecos.litros);
}

export async function importarPrecos(dados: InsertTabelaPreco[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.insert(tabelaPrecos).values(dados).onDuplicateKeyUpdate({
    set: {
      preco: dados[0]?.preco,
      precoConsignado: dados[0]?.precoConsignado,
    }
  });
}

// Métricas
export async function registrarMetrica(dados: InsertMetrica) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.insert(metricas).values(dados);
}

export async function obterMetricasHoje() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  
  const result = await db.select().from(metricas)
    .where(gte(metricas.data, hoje))
    .orderBy(desc(metricas.data))
    .limit(1);
  return result[0];
}

// Integração Kommo
export async function criarIntegracaoKommo(dados: InsertIntegracaoKommo) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.insert(integracaoKommo).values(dados);
}

export async function obterIntegracaoKommo(conversaId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.select().from(integracaoKommo)
    .where(eq(integracaoKommo.conversaId, conversaId))
    .limit(1);
  return result[0];
}

export async function atualizarIntegracaoKommo(conversaId: number, dados: Partial<InsertIntegracaoKommo>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.update(integracaoKommo)
    .set(dados)
    .where(eq(integracaoKommo.conversaId, conversaId));
}

// Logs
export async function registrarLog(dados: InsertLog) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.insert(logs).values(dados);
}

export async function obterLogsConversa(conversaId: number, limite: number = 100) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(logs)
    .where(eq(logs.conversaId, conversaId))
    .orderBy(desc(logs.criadoEm))
    .limit(limite);
}

// Formulário
export async function registrarSubmissaoFormulario(dados: InsertFormularioSubmissao) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.insert(formularioSubmissoes).values(dados);
}

export async function obterSubmissoesNaoProcessadas() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(formularioSubmissoes)
    .where(eq(formularioSubmissoes.processado, false))
    .orderBy(formularioSubmissoes.submissaoEm);
}

export async function marcarFormularioProcessado(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.update(formularioSubmissoes)
    .set({ processado: true })
    .where(eq(formularioSubmissoes.id, id));
}

// Notificações Email
export async function criarNotificacaoEmail(dados: InsertNotificacaoEmail) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.insert(notificacoesEmail).values(dados);
}

export async function obterNotificacoesNaoEnviadas() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.select().from(notificacoesEmail)
    .where(eq(notificacoesEmail.enviado, false))
    .orderBy(notificacoesEmail.criadoEm);
}

export async function marcarNotificacaoEnviada(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  return db.update(notificacoesEmail)
    .set({ 
      enviado: true,
      dataEnvio: new Date()
    })
    .where(eq(notificacoesEmail.id, id));
}

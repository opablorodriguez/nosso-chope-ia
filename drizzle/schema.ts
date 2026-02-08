import { 
  int, 
  mysqlEnum, 
  mysqlTable, 
  text, 
  timestamp, 
  varchar,
  decimal,
  boolean,
  json,
  longtext,
  index,
  unique
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const conversas = mysqlTable("conversas", {
  id: int("id").autoincrement().primaryKey(),
  numeroWhatsapp: varchar("numeroWhatsapp", { length: 20 }).notNull(),
  nomeCliente: varchar("nomeCliente", { length: 255 }),
  emailCliente: varchar("emailCliente", { length: 320 }),
  dataEvento: varchar("dataEvento", { length: 20 }),
  cidade: varchar("cidade", { length: 100 }),
  bairro: varchar("bairro", { length: 100 }),
  status: mysqlEnum("status", ["ativa", "pausada", "finalizada", "cancelada"]).default("ativa").notNull(),
  motivoPausa: text("motivoPausa"),
  pausadoPor: varchar("pausadoPor", { length: 255 }),
  orcamentoAtual: int("orcamentoAtual"),
  tokens: int("tokens").default(0),
  conversaoRealizada: boolean("conversaoRealizada").default(false),
  formularioPreenchido: boolean("formularioPreenchido").default(false),
  linkFormulario: varchar("linkFormulario", { length: 500 }),
  criadoEm: timestamp("criadoEm").defaultNow().notNull(),
  atualizadoEm: timestamp("atualizadoEm").defaultNow().onUpdateNow().notNull(),
}, (table) => ({
  numeroIdx: index("numero_whatsapp_idx").on(table.numeroWhatsapp),
  statusIdx: index("status_idx").on(table.status),
}));

export type Conversa = typeof conversas.$inferSelect;
export type InsertConversa = typeof conversas.$inferInsert;

export const mensagens = mysqlTable("mensagens", {
  id: int("id").autoincrement().primaryKey(),
  conversaId: int("conversaId").notNull(),
  papel: mysqlEnum("papel", ["usuario", "assistente"]).notNull(),
  conteudo: longtext("conteudo").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
}, (table) => ({
  conversaIdx: index("conversa_id_idx").on(table.conversaId),
}));

export type Mensagem = typeof mensagens.$inferSelect;
export type InsertMensagem = typeof mensagens.$inferInsert;

export const orcamentos = mysqlTable("orcamentos", {
  id: int("id").autoincrement().primaryKey(),
  conversaId: int("conversaId").notNull(),
  sequencia: int("sequencia").notNull(),
  litros: int("litros").notNull(),
  quantidadeChopeiras: int("quantidadeChopeiras").notNull(),
  tiposChopeiras: varchar("tiposChopeiras", { length: 255 }),
  valorChope: decimal("valorChope", { precision: 10, scale: 2 }).notNull(),
  valorChopeira: decimal("valorChopeira", { precision: 10, scale: 2 }).notNull(),
  frete: decimal("frete", { precision: 10, scale: 2 }).notNull(),
  desconto: decimal("desconto", { precision: 10, scale: 2 }).default("0"),
  valorTotal: decimal("valorTotal", { precision: 10, scale: 2 }).notNull(),
  modalidade: mysqlEnum("modalidade", ["consumo_total", "consignado"]).default("consumo_total"),
  formaPagamento: varchar("formaPagamento", { length: 100 }),
  ativo: boolean("ativo").default(true),
  criadoEm: timestamp("criadoEm").defaultNow().notNull(),
}, (table) => ({
  conversaIdx: index("conversa_id_orcamentos_idx").on(table.conversaId),
}));

export type Orcamento = typeof orcamentos.$inferSelect;
export type InsertOrcamento = typeof orcamentos.$inferInsert;

export const localidades = mysqlTable("localidades", {
  id: int("id").autoincrement().primaryKey(),
  bairro: varchar("bairro", { length: 100 }).notNull(),
  cidade: varchar("cidade", { length: 100 }).notNull(),
  frete: varchar("frete", { length: 50 }).notNull(),
  freteNumerico: decimal("freteNumerico", { precision: 10, scale: 2 }).notNull(),
}, (table) => ({
  bairroIdx: index("bairro_cidade_idx").on(table.bairro, table.cidade),
  unique: unique("unique_bairro_cidade").on(table.bairro, table.cidade),
}));

export type Localidade = typeof localidades.$inferSelect;
export type InsertLocalidade = typeof localidades.$inferInsert;

export const tabelaPrecos = mysqlTable("tabelaPrecos", {
  id: int("id").autoincrement().primaryKey(),
  litros: int("litros").notNull().unique(),
  preco: decimal("preco", { precision: 10, scale: 2 }).notNull(),
  precoConsignado: decimal("precoConsignado", { precision: 10, scale: 2 }),
});

export type TabelaPreco = typeof tabelaPrecos.$inferSelect;
export type InsertTabelaPreco = typeof tabelaPrecos.$inferInsert;

export const metricas = mysqlTable("metricas", {
  id: int("id").autoincrement().primaryKey(),
  data: timestamp("data").defaultNow().notNull(),
  totalAtendimentos: int("totalAtendimentos").default(0),
  totalConversoes: int("totalConversoes").default(0),
  totalPerdas: int("totalPerdas").default(0),
  totalTokens: int("totalTokens").default(0),
  custoPorConversa: decimal("custoPorConversa", { precision: 10, scale: 4 }).default("0"),
  receitaTotal: decimal("receitaTotal", { precision: 12, scale: 2 }).default("0"),
  tempoMedioAtendimento: int("tempoMedioAtendimento").default(0),
}, (table) => ({
  dataIdx: index("data_idx").on(table.data),
}));

export type Metrica = typeof metricas.$inferSelect;
export type InsertMetrica = typeof metricas.$inferInsert;

export const integracaoKommo = mysqlTable("integracaoKommo", {
  id: int("id").autoincrement().primaryKey(),
  conversaId: int("conversaId").notNull(),
  leadIdKommo: varchar("leadIdKommo", { length: 100 }),
  ultimaSincronizacao: timestamp("ultimaSincronizacao").defaultNow(),
  status: mysqlEnum("status", ["sincronizado", "pendente", "erro"]).default("pendente"),
  erroMensagem: text("erroMensagem"),
}, (table) => ({
  conversaIdx: index("conversa_id_kommo_idx").on(table.conversaId),
  leadIdx: index("lead_id_kommo_idx").on(table.leadIdKommo),
}));

export type IntegracaoKommo = typeof integracaoKommo.$inferSelect;
export type InsertIntegracaoKommo = typeof integracaoKommo.$inferInsert;

export const logs = mysqlTable("logs", {
  id: int("id").autoincrement().primaryKey(),
  conversaId: int("conversaId"),
  tipo: varchar("tipo", { length: 50 }).notNull(),
  mensagem: longtext("mensagem").notNull(),
  dados: json("dados"),
  criadoEm: timestamp("criadoEm").defaultNow().notNull(),
}, (table) => ({
  conversaIdx: index("conversa_id_logs_idx").on(table.conversaId),
  tipoIdx: index("tipo_idx").on(table.tipo),
}));

export type Log = typeof logs.$inferSelect;
export type InsertLog = typeof logs.$inferInsert;

export const formularioSubmissoes = mysqlTable("formularioSubmissoes", {
  id: int("id").autoincrement().primaryKey(),
  conversaId: int("conversaId"),
  nomeCliente: varchar("nomeCliente", { length: 255 }),
  emailCliente: varchar("emailCliente", { length: 320 }),
  telefone1: varchar("telefone1", { length: 20 }),
  telefone2: varchar("telefone2", { length: 20 }),
  dataEvento: varchar("dataEvento", { length: 20 }),
  cidade: varchar("cidade", { length: 100 }),
  bairro: varchar("bairro", { length: 100 }),
  litros: int("litros"),
  quantidadePessoas: int("quantidadePessoas"),
  observacoes: text("observacoes"),
  submissaoEm: timestamp("submissaoEm").defaultNow().notNull(),
  processado: boolean("processado").default(false),
}, (table) => ({
  conversaIdx: index("conversa_id_form_idx").on(table.conversaId),
}));

export type FormularioSubmissao = typeof formularioSubmissoes.$inferSelect;
export type InsertFormularioSubmissao = typeof formularioSubmissoes.$inferInsert;

export const notificacoesEmail = mysqlTable("notificacoesEmail", {
  id: int("id").autoincrement().primaryKey(),
  conversaId: int("conversaId"),
  tipo: mysqlEnum("tipo", ["pausa_atendimento", "formulario_preenchido", "erro_critico", "alerta_vendedor"]).notNull(),
  destinatario: varchar("destinatario", { length: 320 }).notNull(),
  assunto: varchar("assunto", { length: 255 }).notNull(),
  corpo: longtext("corpo").notNull(),
  enviado: boolean("enviado").default(false),
  dataEnvio: timestamp("dataEnvio"),
  criadoEm: timestamp("criadoEm").defaultNow().notNull(),
}, (table) => ({
  conversaIdx: index("conversa_id_notif_idx").on(table.conversaId),
  tipoIdx: index("tipo_notif_idx").on(table.tipo),
}));

export type NotificacaoEmail = typeof notificacoesEmail.$inferSelect;
export type InsertNotificacaoEmail = typeof notificacoesEmail.$inferInsert;

CREATE TABLE `conversas` (
	`id` int AUTO_INCREMENT NOT NULL,
	`numeroWhatsapp` varchar(20) NOT NULL,
	`nomeCliente` varchar(255),
	`emailCliente` varchar(320),
	`dataEvento` varchar(20),
	`cidade` varchar(100),
	`bairro` varchar(100),
	`status` enum('ativa','pausada','finalizada','cancelada') NOT NULL DEFAULT 'ativa',
	`motivoPausa` text,
	`pausadoPor` varchar(255),
	`orcamentoAtual` int,
	`tokens` int DEFAULT 0,
	`conversaoRealizada` boolean DEFAULT false,
	`formularioPreenchido` boolean DEFAULT false,
	`linkFormulario` varchar(500),
	`criadoEm` timestamp NOT NULL DEFAULT (now()),
	`atualizadoEm` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `conversas_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `formularioSubmissoes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`conversaId` int,
	`nomeCliente` varchar(255),
	`emailCliente` varchar(320),
	`telefone1` varchar(20),
	`telefone2` varchar(20),
	`dataEvento` varchar(20),
	`cidade` varchar(100),
	`bairro` varchar(100),
	`litros` int,
	`quantidadePessoas` int,
	`observacoes` text,
	`submissaoEm` timestamp NOT NULL DEFAULT (now()),
	`processado` boolean DEFAULT false,
	CONSTRAINT `formularioSubmissoes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `integracaoKommo` (
	`id` int AUTO_INCREMENT NOT NULL,
	`conversaId` int NOT NULL,
	`leadIdKommo` varchar(100),
	`ultimaSincronizacao` timestamp DEFAULT (now()),
	`status` enum('sincronizado','pendente','erro') DEFAULT 'pendente',
	`erroMensagem` text,
	CONSTRAINT `integracaoKommo_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `localidades` (
	`id` int AUTO_INCREMENT NOT NULL,
	`bairro` varchar(100) NOT NULL,
	`cidade` varchar(100) NOT NULL,
	`frete` varchar(50) NOT NULL,
	`freteNumerico` decimal(10,2) NOT NULL,
	CONSTRAINT `localidades_id` PRIMARY KEY(`id`),
	CONSTRAINT `unique_bairro_cidade` UNIQUE(`bairro`,`cidade`)
);
--> statement-breakpoint
CREATE TABLE `logs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`conversaId` int,
	`tipo` varchar(50) NOT NULL,
	`mensagem` longtext NOT NULL,
	`dados` json,
	`criadoEm` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `mensagens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`conversaId` int NOT NULL,
	`papel` enum('usuario','assistente') NOT NULL,
	`conteudo` longtext NOT NULL,
	`timestamp` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `mensagens_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `metricas` (
	`id` int AUTO_INCREMENT NOT NULL,
	`data` timestamp NOT NULL DEFAULT (now()),
	`totalAtendimentos` int DEFAULT 0,
	`totalConversoes` int DEFAULT 0,
	`totalPerdas` int DEFAULT 0,
	`totalTokens` int DEFAULT 0,
	`custoPorConversa` decimal(10,4) DEFAULT '0',
	`receitaTotal` decimal(12,2) DEFAULT '0',
	`tempoMedioAtendimento` int DEFAULT 0,
	CONSTRAINT `metricas_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `notificacoesEmail` (
	`id` int AUTO_INCREMENT NOT NULL,
	`conversaId` int,
	`tipo` enum('pausa_atendimento','formulario_preenchido','erro_critico','alerta_vendedor') NOT NULL,
	`destinatario` varchar(320) NOT NULL,
	`assunto` varchar(255) NOT NULL,
	`corpo` longtext NOT NULL,
	`enviado` boolean DEFAULT false,
	`dataEnvio` timestamp,
	`criadoEm` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `notificacoesEmail_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `orcamentos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`conversaId` int NOT NULL,
	`sequencia` int NOT NULL,
	`litros` int NOT NULL,
	`quantidadeChopeiras` int NOT NULL,
	`tiposChopeiras` varchar(255),
	`valorChope` decimal(10,2) NOT NULL,
	`valorChopeira` decimal(10,2) NOT NULL,
	`frete` decimal(10,2) NOT NULL,
	`desconto` decimal(10,2) DEFAULT '0',
	`valorTotal` decimal(10,2) NOT NULL,
	`modalidade` enum('consumo_total','consignado') DEFAULT 'consumo_total',
	`formaPagamento` varchar(100),
	`ativo` boolean DEFAULT true,
	`criadoEm` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `orcamentos_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `tabelaPrecos` (
	`id` int AUTO_INCREMENT NOT NULL,
	`litros` int NOT NULL,
	`preco` decimal(10,2) NOT NULL,
	`precoConsignado` decimal(10,2),
	CONSTRAINT `tabelaPrecos_id` PRIMARY KEY(`id`),
	CONSTRAINT `tabelaPrecos_litros_unique` UNIQUE(`litros`)
);
--> statement-breakpoint
CREATE INDEX `numero_whatsapp_idx` ON `conversas` (`numeroWhatsapp`);--> statement-breakpoint
CREATE INDEX `status_idx` ON `conversas` (`status`);--> statement-breakpoint
CREATE INDEX `conversa_id_form_idx` ON `formularioSubmissoes` (`conversaId`);--> statement-breakpoint
CREATE INDEX `conversa_id_kommo_idx` ON `integracaoKommo` (`conversaId`);--> statement-breakpoint
CREATE INDEX `lead_id_kommo_idx` ON `integracaoKommo` (`leadIdKommo`);--> statement-breakpoint
CREATE INDEX `bairro_cidade_idx` ON `localidades` (`bairro`,`cidade`);--> statement-breakpoint
CREATE INDEX `conversa_id_logs_idx` ON `logs` (`conversaId`);--> statement-breakpoint
CREATE INDEX `tipo_idx` ON `logs` (`tipo`);--> statement-breakpoint
CREATE INDEX `conversa_id_idx` ON `mensagens` (`conversaId`);--> statement-breakpoint
CREATE INDEX `data_idx` ON `metricas` (`data`);--> statement-breakpoint
CREATE INDEX `conversa_id_notif_idx` ON `notificacoesEmail` (`conversaId`);--> statement-breakpoint
CREATE INDEX `tipo_notif_idx` ON `notificacoesEmail` (`tipo`);--> statement-breakpoint
CREATE INDEX `conversa_id_orcamentos_idx` ON `orcamentos` (`conversaId`);
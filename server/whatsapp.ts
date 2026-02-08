import axios, { AxiosInstance } from 'axios';

export interface ConfiguracaoWhatsApp {
  apiUrl: string;
  apiKey: string;
  instanceName: string;
}

export interface MensagemWhatsApp {
  numero: string;
  conteudo: string;
  tipo?: 'texto' | 'imagem' | 'documento';
  mediaUrl?: string;
}

export interface MensagemRecebida {
  id: string;
  numero: string;
  conteudo: string;
  timestamp: number;
  tipo: string;
}

export interface StatusMensagem {
  id: string;
  status: 'enviada' | 'entregue' | 'lida' | 'erro';
  timestamp: number;
}

class ClienteWhatsApp {
  private client: AxiosInstance;
  private config: ConfiguracaoWhatsApp;

  constructor(config: ConfiguracaoWhatsApp) {
    this.config = config;
    this.client = axios.create({
      baseURL: config.apiUrl,
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });
  }

  async enviarMensagem(mensagem: MensagemWhatsApp): Promise<{ id: string; status: string }> {
    try {
      const payload = {
        number: mensagem.numero.replace(/\D/g, ''),
        textMessage: {
          text: mensagem.conteudo,
        },
      };

      const resposta = await this.client.post(
        `/message/sendText/${this.config.instanceName}`,
        payload
      );

      return {
        id: resposta.data?.key?.id || '',
        status: 'enviada',
      };
    } catch (erro) {
      console.error('[WhatsApp] Erro ao enviar mensagem:', erro);
      throw erro;
    }
  }

  async enviarMensagemComMidia(mensagem: MensagemWhatsApp): Promise<{ id: string; status: string }> {
    try {
      let payload: any = {
        number: mensagem.numero.replace(/\D/g, ''),
      };

      if (mensagem.tipo === 'imagem' && mensagem.mediaUrl) {
        payload.mediaMessage = {
          mediatype: 'image',
          media: mensagem.mediaUrl,
          caption: mensagem.conteudo,
        };
      } else if (mensagem.tipo === 'documento' && mensagem.mediaUrl) {
        payload.mediaMessage = {
          mediatype: 'document',
          media: mensagem.mediaUrl,
          caption: mensagem.conteudo,
        };
      }

      const resposta = await this.client.post(
        `/message/sendMedia/${this.config.instanceName}`,
        payload
      );

      return {
        id: resposta.data?.key?.id || '',
        status: 'enviada',
      };
    } catch (erro) {
      console.error('[WhatsApp] Erro ao enviar mídia:', erro);
      throw erro;
    }
  }

  async obterStatusMensagem(idMensagem: string): Promise<StatusMensagem> {
    try {
      const resposta = await this.client.get(
        `/message/getMessageStatus/${this.config.instanceName}/${idMensagem}`
      );

      return {
        id: idMensagem,
        status: resposta.data?.status || 'erro',
        timestamp: Date.now(),
      };
    } catch (erro) {
      console.error('[WhatsApp] Erro ao obter status:', erro);
      throw erro;
    }
  }

  async obterContatoInfo(numero: string): Promise<any> {
    try {
      const resposta = await this.client.get(
        `/chat/getContact/${this.config.instanceName}/${numero.replace(/\D/g, '')}`
      );

      return resposta.data;
    } catch (erro) {
      console.error('[WhatsApp] Erro ao obter informações do contato:', erro);
      throw erro;
    }
  }

  async listarMensagensChat(numero: string, limite: number = 50): Promise<MensagemRecebida[]> {
    try {
      const resposta = await this.client.get(
        `/chat/getMessages/${this.config.instanceName}/${numero.replace(/\D/g, '')}`,
        { params: { limit: limite } }
      );

      return resposta.data?.messages || [];
    } catch (erro) {
      console.error('[WhatsApp] Erro ao listar mensagens:', erro);
      throw erro;
    }
  }

  async marcarMensagemComoLida(numero: string, idMensagem: string): Promise<boolean> {
    try {
      await this.client.put(
        `/chat/markMessageAsRead/${this.config.instanceName}`,
        {
          number: numero.replace(/\D/g, ''),
          messageId: idMensagem,
        }
      );

      return true;
    } catch (erro) {
      console.error('[WhatsApp] Erro ao marcar como lida:', erro);
      throw erro;
    }
  }

  async digitando(numero: string, duracao: number = 3000): Promise<boolean> {
    try {
      await this.client.post(
        `/chat/typing/${this.config.instanceName}`,
        {
          number: numero.replace(/\D/g, ''),
          typing: true,
        }
      );

      if (duracao > 0) {
        setTimeout(() => {
          this.client.post(`/chat/typing/${this.config.instanceName}`, {
            number: numero.replace(/\D/g, ''),
            typing: false,
          });
        }, duracao);
      }

      return true;
    } catch (erro) {
      console.error('[WhatsApp] Erro ao enviar digitando:', erro);
      return false;
    }
  }

  async obterInstancia(): Promise<any> {
    try {
      const resposta = await this.client.get(
        `/instance/fetchInstances/${this.config.instanceName}`
      );

      return resposta.data;
    } catch (erro) {
      console.error('[WhatsApp] Erro ao obter instância:', erro);
      throw erro;
    }
  }
}

let clienteWhatsApp: ClienteWhatsApp | null = null;

export function inicializarWhatsApp(config: ConfiguracaoWhatsApp): ClienteWhatsApp {
  clienteWhatsApp = new ClienteWhatsApp(config);
  return clienteWhatsApp;
}

export function obterClienteWhatsApp(): ClienteWhatsApp {
  if (!clienteWhatsApp) {
    throw new Error('WhatsApp não foi inicializado. Chame inicializarWhatsApp() primeiro.');
  }
  return clienteWhatsApp;
}

export async function enviarMensagemWhatsApp(
  numero: string,
  conteudo: string,
  tipo: 'texto' | 'imagem' | 'documento' = 'texto',
  mediaUrl?: string
): Promise<{ id: string; status: string }> {
  const cliente = obterClienteWhatsApp();

  const mensagem: MensagemWhatsApp = {
    numero,
    conteudo,
    tipo,
    mediaUrl,
  };

  if (tipo === 'texto') {
    return cliente.enviarMensagem(mensagem);
  } else {
    return cliente.enviarMensagemComMidia(mensagem);
  }
}

export async function obterStatusMensagemWhatsApp(idMensagem: string): Promise<StatusMensagem> {
  const cliente = obterClienteWhatsApp();
  return cliente.obterStatusMensagem(idMensagem);
}

export async function marcarComoLidoWhatsApp(numero: string, idMensagem: string): Promise<boolean> {
  const cliente = obterClienteWhatsApp();
  return cliente.marcarMensagemComoLida(numero, idMensagem);
}

export async function enviarIndicadorDigitandoWhatsApp(numero: string): Promise<boolean> {
  const cliente = obterClienteWhatsApp();
  return cliente.digitando(numero);
}

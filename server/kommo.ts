import axios, { AxiosInstance } from 'axios';

export interface ConfiguracaoKommo {
  subdomain: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  accessToken?: string;
  refreshToken?: string;
}

export interface DadosLead {
  nome: string;
  email?: string;
  telefone?: string;
  cidade?: string;
  bairro?: string;
  dataEvento?: string;
  quantidadePessoas?: number;
  orcamento?: number;
  status?: string;
  customFields?: Record<string, any>;
}

export interface LeadKommo {
  id: number;
  name: string;
  responsible_user_id: number;
  group_id: number;
  status_id: number;
  pipeline_id: number;
  loss_reason_id?: number;
  created_at: number;
  updated_at: number;
  closest_task_at?: number;
  custom_fields_values?: Array<{
    field_id: number;
    values: Array<{ value: string | number }>;
  }>;
  _embedded?: {
    tags?: Array<{ id: number; name: string }>;
    companies?: Array<{ id: number; name: string }>;
  };
}

class ClienteKommo {
  private client: AxiosInstance;
  private config: ConfiguracaoKommo;
  private baseUrl: string;

  constructor(config: ConfiguracaoKommo) {
    this.config = config;
    this.baseUrl = `https://${config.subdomain}.kommo.com/api/v4`;
    
    this.client = axios.create({
      baseURL: this.baseUrl,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    if (config.accessToken) {
      this.client.defaults.headers.common['Authorization'] = `Bearer ${config.accessToken}`;
    }
  }

  async autenticar(): Promise<{ accessToken: string; refreshToken: string }> {
    try {
      const resposta = await axios.post(
        `https://${this.config.subdomain}.kommo.com/oauth2/access_token`,
        {
          client_id: this.config.clientId,
          client_secret: this.config.clientSecret,
          grant_type: 'authorization_code',
          code: this.config.redirectUri,
          redirect_uri: this.config.redirectUri,
        }
      );

      const { access_token, refresh_token } = resposta.data;

      this.config.accessToken = access_token;
      this.config.refreshToken = refresh_token;

      this.client.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;

      return {
        accessToken: access_token,
        refreshToken: refresh_token,
      };
    } catch (erro) {
      console.error('[Kommo] Erro ao autenticar:', erro);
      throw erro;
    }
  }

  async criarLead(dados: DadosLead): Promise<LeadKommo> {
    try {
      const payload = {
        name: dados.nome,
        custom_fields_values: this.montarCamposCustomizados(dados),
      };

      const resposta = await this.client.post('/leads', payload);
      return resposta.data._embedded?.leads?.[0] || resposta.data;
    } catch (erro) {
      console.error('[Kommo] Erro ao criar lead:', erro);
      throw erro;
    }
  }

  async atualizarLead(idLead: number, dados: DadosLead): Promise<LeadKommo> {
    try {
      const payload = {
        id: idLead,
        name: dados.nome,
        custom_fields_values: this.montarCamposCustomizados(dados),
      };

      const resposta = await this.client.patch(`/leads/${idLead}`, payload);
      return resposta.data._embedded?.leads?.[0] || resposta.data;
    } catch (erro) {
      console.error('[Kommo] Erro ao atualizar lead:', erro);
      throw erro;
    }
  }

  async obterLead(idLead: number): Promise<LeadKommo> {
    try {
      const resposta = await this.client.get(`/leads/${idLead}`);
      return resposta.data;
    } catch (erro) {
      console.error('[Kommo] Erro ao obter lead:', erro);
      throw erro;
    }
  }

  async buscarLeadsPorEmail(email: string): Promise<LeadKommo[]> {
    try {
      const resposta = await this.client.get('/leads', {
        params: {
          query: email,
        },
      });

      return resposta.data._embedded?.leads || [];
    } catch (erro) {
      console.error('[Kommo] Erro ao buscar leads:', erro);
      throw erro;
    }
  }

  async adicionarTarefa(idLead: number, titulo: string, descricao: string, dataVencimento?: Date): Promise<any> {
    try {
      const payload = {
        entity_id: idLead,
        entity_type: 'lead',
        text: titulo,
        description: descricao,
        complete_till: dataVencimento ? Math.floor(dataVencimento.getTime() / 1000) : undefined,
      };

      const resposta = await this.client.post('/tasks', payload);
      return resposta.data;
    } catch (erro) {
      console.error('[Kommo] Erro ao adicionar tarefa:', erro);
      throw erro;
    }
  }

  async adicionarNota(idLead: number, conteudo: string): Promise<any> {
    try {
      const payload = {
        entity_id: idLead,
        entity_type: 'lead',
        note_type: 'common',
        params: {
          text: conteudo,
        },
      };

      const resposta = await this.client.post('/notes', payload);
      return resposta.data;
    } catch (erro) {
      console.error('[Kommo] Erro ao adicionar nota:', erro);
      throw erro;
    }
  }

  async obterCamposCustomizados(): Promise<any[]> {
    try {
      const resposta = await this.client.get('/leads/custom_fields');
      return resposta.data._embedded?.custom_fields || [];
    } catch (erro) {
      console.error('[Kommo] Erro ao obter campos customizados:', erro);
      throw erro;
    }
  }

  private montarCamposCustomizados(dados: DadosLead): any[] {
    const campos: any[] = [];

    if (dados.email) {
      campos.push({
        field_id: 1, // ID do campo de email (pode variar)
        values: [{ value: dados.email }],
      });
    }

    if (dados.telefone) {
      campos.push({
        field_id: 2, // ID do campo de telefone (pode variar)
        values: [{ value: dados.telefone }],
      });
    }

    if (dados.cidade) {
      campos.push({
        field_id: 3, // ID do campo de cidade (pode variar)
        values: [{ value: dados.cidade }],
      });
    }

    if (dados.bairro) {
      campos.push({
        field_id: 4, // ID do campo de bairro (pode variar)
        values: [{ value: dados.bairro }],
      });
    }

    if (dados.dataEvento) {
      campos.push({
        field_id: 5, // ID do campo de data do evento (pode variar)
        values: [{ value: dados.dataEvento }],
      });
    }

    if (dados.quantidadePessoas) {
      campos.push({
        field_id: 6, // ID do campo de quantidade de pessoas (pode variar)
        values: [{ value: dados.quantidadePessoas }],
      });
    }

    if (dados.orcamento) {
      campos.push({
        field_id: 7, // ID do campo de orçamento (pode variar)
        values: [{ value: dados.orcamento }],
      });
    }

    return campos;
  }
}

let clienteKommo: ClienteKommo | null = null;

export function inicializarKommo(config: ConfiguracaoKommo): ClienteKommo {
  clienteKommo = new ClienteKommo(config);
  return clienteKommo;
}

export function obterClienteKommo(): ClienteKommo {
  if (!clienteKommo) {
    throw new Error('Kommo não foi inicializado. Chame inicializarKommo() primeiro.');
  }
  return clienteKommo;
}

export async function criarLeadKommo(dados: DadosLead): Promise<LeadKommo> {
  const cliente = obterClienteKommo();
  return cliente.criarLead(dados);
}

export async function atualizarLeadKommo(idLead: number, dados: DadosLead): Promise<LeadKommo> {
  const cliente = obterClienteKommo();
  return cliente.atualizarLead(idLead, dados);
}

export async function obterLeadKommo(idLead: number): Promise<LeadKommo> {
  const cliente = obterClienteKommo();
  return cliente.obterLead(idLead);
}

export async function buscarLeadsKommo(email: string): Promise<LeadKommo[]> {
  const cliente = obterClienteKommo();
  return cliente.buscarLeadsPorEmail(email);
}

export async function adicionarNotaKommo(idLead: number, conteudo: string): Promise<any> {
  const cliente = obterClienteKommo();
  return cliente.adicionarNota(idLead, conteudo);
}

export async function adicionarTarefaKommo(idLead: number, titulo: string, descricao: string, dataVencimento?: Date): Promise<any> {
  const cliente = obterClienteKommo();
  return cliente.adicionarTarefa(idLead, titulo, descricao, dataVencimento);
}

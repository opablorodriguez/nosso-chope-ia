import { useAuth } from '@/_core/hooks/useAuth';
import DashboardLayout from '@/components/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { trpc } from '@/lib/trpc';
import { MessageCircle, TrendingUp, Users, Zap, AlertCircle, CheckCircle2, Pause, Play } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

export default function Dashboard() {
  const { user, isAuthenticated } = useAuth();
  const [filtroStatus, setFiltroStatus] = useState<'ativa' | 'pausada' | 'todas'>('ativa');

  // Queries
  const { data: metricas, isLoading: carregandoMetricas } = trpc.metricas.obterHoje.useQuery();
  const { data: conversasAtivas } = trpc.conversa.listarAtivas.useQuery();
  const { data: conversasPausadas } = trpc.conversa.listarPausadas.useQuery();

  // Mutations
  const pausarConversa = trpc.conversa.pausar.useMutation({
    onSuccess: () => {
      toast.success('Conversa pausada com sucesso');
    },
    onError: (erro) => {
      toast.error(`Erro ao pausar: ${erro.message}`);
    },
  });

  const retomarConversa = trpc.conversa.retomar.useMutation({
    onSuccess: () => {
      toast.success('Conversa retomada com sucesso');
    },
    onError: (erro) => {
      toast.error(`Erro ao retomar: ${erro.message}`);
    },
  });

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Acesso Restrito</CardTitle>
            <CardDescription>Você precisa estar autenticado para acessar o dashboard</CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const totalConversas = (conversasAtivas?.length || 0) + (conversasPausadas?.length || 0);
  const totalAtendimentos = metricas?.totalAtendimentos || 0;
  const totalConversoes = metricas?.totalConversoes || 0;
  const taxaConversao = totalAtendimentos > 0
    ? ((totalConversoes / totalAtendimentos) * 100).toFixed(1)
    : '0';
  const custoPorConversa = typeof metricas?.custoPorConversa === 'string' 
    ? parseFloat(metricas.custoPorConversa) 
    : (metricas?.custoPorConversa || 0);
  const receitaTotal = typeof metricas?.receitaTotal === 'string'
    ? parseFloat(metricas.receitaTotal)
    : (metricas?.receitaTotal || 0);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-2">
            Bem-vindo, {user?.name}! Aqui você gerencia todos os atendimentos.
          </p>
        </div>

        {/* Métricas Principais */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Atendimentos Hoje</CardTitle>
              <MessageCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalAtendimentos}</div>
              <p className="text-xs text-muted-foreground">Total de conversas iniciadas</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Conversões</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalConversoes}</div>
              <p className="text-xs text-muted-foreground">Taxa: {taxaConversao}%</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Perdas</CardTitle>
              <AlertCircle className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{metricas?.totalPerdas || 0}</div>
              <p className="text-xs text-muted-foreground">Conversas não convertidas</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Custo/Conversa</CardTitle>
              <Zap className="h-4 w-4 text-yellow-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">R$ {custoPorConversa.toFixed(2)}</div>
              <p className="text-xs text-muted-foreground">Baseado em tokens IA</p>
            </CardContent>
          </Card>
        </div>

        {/* Abas de Conversas */}
        <Tabs defaultValue="ativas" className="w-full">
          <TabsList>
            <TabsTrigger value="ativas">
              Conversas Ativas ({conversasAtivas?.length || 0})
            </TabsTrigger>
            <TabsTrigger value="pausadas">
              Pausadas ({conversasPausadas?.length || 0})
            </TabsTrigger>
          </TabsList>

          {/* Conversas Ativas */}
          <TabsContent value="ativas" className="space-y-4">
            {conversasAtivas && conversasAtivas.length > 0 ? (
              <div className="grid gap-4">
                {conversasAtivas.map((conversa) => (
                  <Card key={conversa.id}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <CardTitle className="text-lg">
                            {conversa.nomeCliente || conversa.numeroWhatsapp}
                          </CardTitle>
                          <CardDescription>
                            {conversa.numeroWhatsapp} • {conversa.cidade && conversa.bairro
                              ? `${conversa.bairro}, ${conversa.cidade}`
                              : 'Localização não informada'}
                          </CardDescription>
                        </div>
                        <Badge variant="default">Ativa</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Data do Evento</p>
                          <p className="font-medium">{conversa.dataEvento || 'Não informada'}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Tokens Usados</p>
                          <p className="font-medium">{conversa.tokens}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Email</p>
                          <p className="font-medium">{conversa.emailCliente || 'Não informado'}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Status</p>
                          <p className="font-medium">
                            {conversa.conversaoRealizada ? '✅ Convertido' : '⏳ Em progresso'}
                          </p>
                        </div>
                      </div>

                      <div className="flex gap-2 pt-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            pausarConversa.mutate({
                              conversaId: conversa.id,
                              motivo: 'Pausado manualmente pelo atendente',
                            });
                          }}
                          disabled={pausarConversa.isPending}
                        >
                          <Pause className="h-4 w-4 mr-2" />
                          Pausar
                        </Button>
                        <Button size="sm" variant="outline">
                          Ver Histórico
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="pt-6">
                  <p className="text-center text-muted-foreground">Nenhuma conversa ativa no momento</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Conversas Pausadas */}
          <TabsContent value="pausadas" className="space-y-4">
            {conversasPausadas && conversasPausadas.length > 0 ? (
              <div className="grid gap-4">
                {conversasPausadas.map((conversa) => (
                  <Card key={conversa.id}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <CardTitle className="text-lg">
                            {conversa.nomeCliente || conversa.numeroWhatsapp}
                          </CardTitle>
                          <CardDescription>
                            {conversa.numeroWhatsapp} • {conversa.cidade && conversa.bairro
                              ? `${conversa.bairro}, ${conversa.cidade}`
                              : 'Localização não informada'}
                          </CardDescription>
                        </div>
                        <Badge variant="secondary">Pausada</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Motivo da Pausa</p>
                          <p className="font-medium">{conversa.motivoPausa || 'Não especificado'}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Pausado por</p>
                          <p className="font-medium">{conversa.pausadoPor || 'Sistema'}</p>
                        </div>
                      </div>

                      <div className="flex gap-2 pt-2">
                        <Button
                          size="sm"
                          onClick={() => {
                            retomarConversa.mutate({ conversaId: conversa.id });
                          }}
                          disabled={retomarConversa.isPending}
                        >
                          <Play className="h-4 w-4 mr-2" />
                          Retomar
                        </Button>
                        <Button size="sm" variant="outline">
                          Ver Histórico
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="pt-6">
                  <p className="text-center text-muted-foreground">Nenhuma conversa pausada</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        {/* Estatísticas Adicionais */}
        <Card>
          <CardHeader>
            <CardTitle>Estatísticas Detalhadas</CardTitle>
            <CardDescription>Dados de performance do sistema hoje</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Total de Tokens</p>
                <p className="text-2xl font-bold">{metricas?.totalTokens || 0}</p>
                <p className="text-xs text-muted-foreground">Consumo de IA</p>
              </div>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Receita Total</p>
                <p className="text-2xl font-bold">R$ {receitaTotal.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">Orçamentos gerados</p>
              </div>
              <div className="space-y-2">
                <p className="text-sm text-muted-foreground">Total de Conversas</p>
                <p className="text-2xl font-bold">{totalConversas}</p>
                <p className="text-xs text-muted-foreground">Ativas + Pausadas</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

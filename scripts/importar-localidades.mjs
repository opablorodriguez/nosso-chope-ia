import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

// Dados de exemplo - em produção, isso viria de um arquivo CSV ou API
const LOCALIDADES = [
  // Rio de Janeiro
  { bairro: 'Copacabana', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Ipanema', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Leblon', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Botafogo', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Flamengo', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Centro', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Lapa', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Santa Teresa', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Glória', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Catete', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Laranjeiras', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Cosme Velho', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Humaitá', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Urca', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Praia Vermelha', cidade: 'Rio de Janeiro', frete: 'Grátis', freteNumerico: 0 },
  { bairro: 'Vidigal', cidade: 'Rio de Janeiro', frete: 'R$ 50,00', freteNumerico: 50 },
  { bairro: 'Rocinha', cidade: 'Rio de Janeiro', frete: 'R$ 50,00', freteNumerico: 50 },
  { bairro: 'Jacarepaguá', cidade: 'Rio de Janeiro', frete: 'R$ 75,00', freteNumerico: 75 },
  { bairro: 'Barra da Tijuca', cidade: 'Rio de Janeiro', frete: 'R$ 100,00', freteNumerico: 100 },
  { bairro: 'Recreio', cidade: 'Rio de Janeiro', frete: 'R$ 100,00', freteNumerico: 100 },
  { bairro: 'Madureira', cidade: 'Rio de Janeiro', frete: 'R$ 75,00', freteNumerico: 75 },
  { bairro: 'Méier', cidade: 'Rio de Janeiro', frete: 'R$ 75,00', freteNumerico: 75 },
  { bairro: 'Engenho de Dentro', cidade: 'Rio de Janeiro', frete: 'R$ 75,00', freteNumerico: 75 },
  { bairro: 'Engenho Novo', cidade: 'Rio de Janeiro', frete: 'R$ 75,00', freteNumerico: 75 },
  { bairro: 'Ramos', cidade: 'Rio de Janeiro', frete: 'R$ 75,00', freteNumerico: 75 },
  { bairro: 'Penha', cidade: 'Rio de Janeiro', frete: 'R$ 75,00', freteNumerico: 75 },
  { bairro: 'Irajá', cidade: 'Rio de Janeiro', frete: 'R$ 100,00', freteNumerico: 100 },
  { bairro: 'Pavuna', cidade: 'Rio de Janeiro', frete: 'R$ 100,00', freteNumerico: 100 },
  { bairro: 'Realengo', cidade: 'Rio de Janeiro', frete: 'R$ 100,00', freteNumerico: 100 },
  { bairro: 'Bangu', cidade: 'Rio de Janeiro', frete: 'R$ 100,00', freteNumerico: 100 },
  
  // Niterói
  { bairro: 'Centro', cidade: 'Niterói', frete: 'R$ 50,00', freteNumerico: 50 },
  { bairro: 'Icaraí', cidade: 'Niterói', frete: 'R$ 50,00', freteNumerico: 50 },
  { bairro: 'São Gonçalo', cidade: 'Niterói', frete: 'R$ 75,00', freteNumerico: 75 },
  { bairro: 'Charitas', cidade: 'Niterói', frete: 'R$ 50,00', freteNumerico: 50 },
  
  // Duque de Caxias
  { bairro: 'Centro', cidade: 'Duque de Caxias', frete: 'R$ 100,00', freteNumerico: 100 },
  { bairro: 'Parque Duque', cidade: 'Duque de Caxias', frete: 'R$ 100,00', freteNumerico: 100 },
  
  // São Gonçalo
  { bairro: 'Centro', cidade: 'São Gonçalo', frete: 'R$ 100,00', freteNumerico: 100 },
  { bairro: 'Alcântara', cidade: 'São Gonçalo', frete: 'R$ 100,00', freteNumerico: 100 },
];

async function importarLocalidades() {
  let conexao;

  try {
    console.log('🔌 Conectando ao banco de dados...');
    
    conexao = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'chope_user',
      password: process.env.DB_PASSWORD || 'senha_segura',
      database: process.env.DB_NAME || 'nosso_chope_bot',
    });

    console.log('✅ Conectado com sucesso!');

    // Limpar tabela existente
    console.log('🗑️  Limpando tabela de localidades...');
    await conexao.execute('DELETE FROM localidades');

    // Inserir dados
    console.log(`📥 Importando ${LOCALIDADES.length} localidades...`);

    for (const localidade of LOCALIDADES) {
      await conexao.execute(
        'INSERT INTO localidades (bairro, cidade, frete, freteNumerico) VALUES (?, ?, ?, ?)',
        [localidade.bairro, localidade.cidade, localidade.frete, localidade.freteNumerico]
      );
    }

    console.log('✅ Importação concluída com sucesso!');

    // Verificar dados
    const [resultado] = await conexao.execute('SELECT COUNT(*) as total FROM localidades');
    console.log(`📊 Total de localidades no banco: ${resultado[0].total}`);

  } catch (erro) {
    console.error('❌ Erro durante importação:', erro);
    process.exit(1);
  } finally {
    if (conexao) {
      await conexao.end();
      console.log('🔌 Conexão fechada');
    }
  }
}

// Executar
importarLocalidades();

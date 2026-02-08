import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

// Tabela de preços - em litros
const TABELA_PRECOS = [
  { litros: 10, precoConsumTotal: 133, precoConsignado: 80 },
  { litros: 20, precoConsumTotal: 266, precoConsignado: 160 },
  { litros: 30, precoConsumTotal: 399, precoConsignado: 240 },
  { litros: 40, precoConsumTotal: 532, precoConsignado: 320 },
  { litros: 50, precoConsumTotal: 665, precoConsignado: 400 },
  { litros: 60, precoConsumTotal: 798, precoConsignado: 480 },
  { litros: 70, precoConsumTotal: 931, precoConsignado: 560 },
  { litros: 80, precoConsumTotal: 1064, precoConsignado: 640 },
  { litros: 90, precoConsumTotal: 1197, precoConsignado: 720 },
  { litros: 100, precoConsumTotal: 1330, precoConsignado: 800 },
  { litros: 110, precoConsumTotal: 1463, precoConsignado: 880 },
  { litros: 120, precoConsumTotal: 1596, precoConsignado: 960 },
  { litros: 130, precoConsumTotal: 1729, precoConsignado: 1040 },
  { litros: 140, precoConsumTotal: 1862, precoConsignado: 1120 },
  { litros: 150, precoConsumTotal: 1995, precoConsignado: 1200 },
  { litros: 160, precoConsumTotal: 2128, precoConsignado: 1280 },
  { litros: 170, precoConsumTotal: 2261, precoConsignado: 1360 },
  { litros: 180, precoConsumTotal: 2394, precoConsignado: 1440 },
  { litros: 190, precoConsumTotal: 2527, precoConsignado: 1520 },
  { litros: 200, precoConsumTotal: 2660, precoConsignado: 1600 },
];

// Tabela de aluguel de chopeiras
const TABELA_CHOPEIRAS = [
  { quantidade: 1, preco: 275 },
  { quantidade: 2, preco: 500 },
  { quantidade: 3, preco: 700 },
  { quantidade: 4, preco: 850 },
  { quantidade: 5, preco: 1000 },
  { quantidade: 6, preco: 1100 },
];

async function importarPrecos() {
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

    // Limpar tabelas existentes
    console.log('🗑️  Limpando tabelas de preços...');
    await conexao.execute('DELETE FROM tabelaPrecos');
    await conexao.execute('DELETE FROM tabelaChopeiras');

    // Importar tabela de preços
    console.log(`📥 Importando ${TABELA_PRECOS.length} faixas de preço...`);

    for (const preco of TABELA_PRECOS) {
      await conexao.execute(
        'INSERT INTO tabelaPrecos (litros, precoConsumTotal, precoConsignado) VALUES (?, ?, ?)',
        [preco.litros, preco.precoConsumTotal, preco.precoConsignado]
      );
    }

    console.log('✅ Tabela de preços importada!');

    // Importar tabela de chopeiras
    console.log(`📥 Importando ${TABELA_CHOPEIRAS.length} faixas de chopeiras...`);

    for (const chopeira of TABELA_CHOPEIRAS) {
      await conexao.execute(
        'INSERT INTO tabelaChopeiras (quantidade, preco) VALUES (?, ?)',
        [chopeira.quantidade, chopeira.preco]
      );
    }

    console.log('✅ Tabela de chopeiras importada!');

    // Verificar dados
    const [resultadoPrecos] = await conexao.execute('SELECT COUNT(*) as total FROM tabelaPrecos');
    const [resultadoChopeiras] = await conexao.execute('SELECT COUNT(*) as total FROM tabelaChopeiras');
    
    console.log(`📊 Total de preços: ${resultadoPrecos[0].total}`);
    console.log(`📊 Total de chopeiras: ${resultadoChopeiras[0].total}`);
    console.log('✅ Importação concluída com sucesso!');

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
importarPrecos();

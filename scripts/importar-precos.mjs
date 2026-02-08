import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_USER = process.env.DB_USER || 'chope_user';
const DB_PASSWORD = process.env.DB_PASSWORD || '';
const DB_NAME = process.env.DB_NAME || 'nosso_chope_bot';

// Função para parsear CSV simples
function parseCSV(conteudo) {
  const linhas = conteudo.split('\n').filter(l => l.trim());
  const [cabecalho, ...dados] = linhas;
  
  const colunas = cabecalho.split(',').map(c => c.trim());
  
  return dados.map(linha => {
    const valores = linha.split(',').map(v => v.trim());
    const obj = {};
    colunas.forEach((col, idx) => {
      obj[col] = valores[idx] || '';
    });
    return obj;
  });
}

// Função para converter "R$ 1.330,00" para número
function converterParaNumero(valor) {
  if (!valor || valor === 'não tem desconto') return null;
  return parseFloat(valor.replace('R$', '').replace('.', '').replace(',', '.').trim());
}

async function importarPrecos() {
  let conexao;

  try {
    console.log('🔌 Conectando ao banco de dados...');
    conexao = await mysql.createConnection({
      host: DB_HOST,
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
    });
    console.log('✅ Conectado com sucesso!');

    // Ler arquivo CSV
    const caminhoCSV = path.join(__dirname, '../ValoresNossoChope-Página1.csv');
    
    if (!fs.existsSync(caminhoCSV)) {
      console.error(`❌ Arquivo CSV não encontrado: ${caminhoCSV}`);
      process.exit(1);
    }

    console.log(`📂 Lendo arquivo: ${caminhoCSV}`);
    const conteudoCSV = fs.readFileSync(caminhoCSV, 'utf-8');
    
    // Parse CSV
    const registros = parseCSV(conteudoCSV);

    // Limpar tabelas
    console.log('🗑️  Limpando tabelas de preços...');
    await conexao.execute('DELETE FROM tabelaPrecos');
    await conexao.execute('DELETE FROM tabelaChopeiras');

    // Importar tabela de preços
    console.log(`📥 Importando tabela de preços...`);
    let precosInseridos = 0;

    for (const registro of registros) {
      try {
        const local = registro.Local?.trim() || 'Padrão';
        const litragem = registro.Litragem?.trim();
        const valor = registro.Valor?.trim();
        const valorComDesconto = registro['Valor com desconto']?.trim();

        if (litragem && valor) {
          const litrosNum = parseFloat(litragem.replace('R$', '').trim());
          const valorNum = converterParaNumero(valor);
          const valorDescontoNum = converterParaNumero(valorComDesconto);

          await conexao.execute(
            'INSERT INTO tabelaPrecos (litragem, precoSemDesconto, precoComDesconto, local) VALUES (?, ?, ?, ?)',
            [litrosNum, valorNum, valorDescontoNum, local]
          );
          precosInseridos++;
        }
      } catch (erro) {
        // Silenciosamente ignorar erros
      }
    }

    console.log(`✅ Tabela de preços importada!`);
    console.log(`📊 Total de preços: ${precosInseridos}`);

    // Inserir tabela de chopeiras padrão
    console.log(`📥 Importando tabela de chopeiras...`);
    const chopeiras = [
      { nome: 'Chopeira Pequena', litros: 30, aluguel: 100 },
      { nome: 'Chopeira Média', litros: 50, aluguel: 150 },
      { nome: 'Chopeira Grande', litros: 100, aluguel: 200 },
      { nome: 'Chopeira Extra Grande', litros: 150, aluguel: 250 },
      { nome: 'Chopeira Premium', litros: 200, aluguel: 300 },
      { nome: 'Chopeira Profissional', litros: 300, aluguel: 400 },
    ];

    for (const chopeira of chopeiras) {
      await conexao.execute(
        'INSERT INTO tabelaChopeiras (nome, litros, aluguel) VALUES (?, ?, ?)',
        [chopeira.nome, chopeira.litros, chopeira.aluguel]
      );
    }

    console.log(`✅ Tabela de chopeiras importada!`);
    console.log(`📊 Total de chopeiras: ${chopeiras.length}`);

    console.log(`\n✅ Importação concluída com sucesso!`);

  } catch (erro) {
    console.error('❌ Erro:', erro.message);
    process.exit(1);
  } finally {
    if (conexao) {
      console.log('🔌 Conexão fechada');
      await conexao.end();
    }
  }
}

importarPrecos();
